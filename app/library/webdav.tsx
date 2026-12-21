import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { formatFileSize } from '@/features/export/downloadAttachment';
import {
  canUploadGeneralDocuments,
  parentWebDAVPath,
  webdavBreadcrumbs,
  type WebDAVEntry,
  writableLibraryVehicles,
} from '@/features/library/helpers';
import { useWebDAVCredentials, useWebDAVFiles } from '@/features/library/hooks';
import { useImportWebDAVFile } from '@/features/library/mutations';
import { useVehicles } from '@/features/read/hooks';
import { translateError } from '@/i18n/translateError';
import { vehicleTitle } from '@/lib/useFormatter';
import {
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  radius,
  ScreenScrollView,
  SelectModal,
  spacing,
  touchTarget,
  type SelectOption,
  typography,
} from '@/theme';

const GENERAL_OPTION_VALUE = '__general__';

type ImportItemState =
  | { status: 'pending' }
  | { status: 'importing' }
  | { status: 'done' }
  | { status: 'error'; message: string };

interface ImportResultRow {
  path: string;
  name: string;
  state: ImportItemState;
}

export default function WebDAVImportScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const { user, instance } = useAuth();
  const { isOffline } = useOffline();

  const serviceName = instance?.webdav?.label || 'WebDAV';
  const vehiclesQuery = useVehicles();
  const credsQuery = useWebDAVCredentials();
  const importMutation = useImportWebDAVFile();

  const canGeneral = canUploadGeneralDocuments(user, instance);
  const writableVehicles = useMemo(
    () => writableLibraryVehicles(user, vehiclesQuery.data),
    [user, vehiclesQuery.data],
  );

  const vehicleOptions: SelectOption<string>[] = useMemo(() => {
    const opts: SelectOption<string>[] = [];
    if (canGeneral) {
      opts.push({ value: GENERAL_OPTION_VALUE, label: t('library.allVehicles') });
    }
    for (const v of writableVehicles) {
      opts.push({ value: String(v.id), label: vehicleTitle(v) });
    }
    return opts;
  }, [canGeneral, writableVehicles, t]);

  const defaultScope = useMemo(() => {
    if (
      params.vehicleId &&
      writableVehicles.some((v) => String(v.id) === params.vehicleId)
    ) {
      return params.vehicleId;
    }
    if (canGeneral) return GENERAL_OPTION_VALUE;
    return writableVehicles[0] ? String(writableVehicles[0].id) : GENERAL_OPTION_VALUE;
  }, [params.vehicleId, writableVehicles, canGeneral]);

  const [currentPath, setCurrentPath] = useState('');
  const [scope, setScope] = useState<string>(defaultScope);
  const [selectedPaths, setSelectedPaths] = useState<Record<string, WebDAVEntry>>({});
  const [importing, setImporting] = useState(false);
  const [results, setResults] = useState<ImportResultRow[]>([]);

  const isConfigured = Boolean(credsQuery.data?.configured);
  const filesQuery = useWebDAVFiles(currentPath, isConfigured);
  const entries = filesQuery.data?.items ?? [];
  const breadcrumbs = useMemo(() => webdavBreadcrumbs(currentPath), [currentPath]);

  const selectedList = useMemo(() => Object.values(selectedPaths), [selectedPaths]);

  const toggleSelect = (entry: WebDAVEntry) => {
    setSelectedPaths((prev) => {
      const next = { ...prev };
      if (next[entry.path]) {
        delete next[entry.path];
      } else {
        next[entry.path] = entry;
      }
      return next;
    });
  };

  const handleImport = async () => {
    if (selectedList.length === 0 || importing || isOffline) return;
    setImporting(true);
    const vehicle_id = scope === GENERAL_OPTION_VALUE ? null : Number(scope);
    const initialRows: ImportResultRow[] = selectedList.map((entry) => ({
      path: entry.path,
      name: entry.name,
      state: { status: 'pending' },
    }));
    setResults(initialRows);

    for (let i = 0; i < selectedList.length; i++) {
      const entry = selectedList[i];
      if (!entry) continue;
      setResults((prev) =>
        prev.map((row, idx) =>
          idx === i ? { ...row, state: { status: 'importing' } } : row,
        ),
      );
      try {
        await importMutation.mutateAsync({
          path: entry.path,
          vehicle_id: vehicle_id !== null && Number.isFinite(vehicle_id) ? vehicle_id : null,
        });
        setResults((prev) =>
          prev.map((row, idx) =>
            idx === i ? { ...row, state: { status: 'done' } } : row,
          ),
        );
      } catch (err) {
        const message = translateError(err);
        setResults((prev) =>
          prev.map((row, idx) =>
            idx === i ? { ...row, state: { status: 'error', message } } : row,
          ),
        );
      }
    }

    setSelectedPaths({});
    setImporting(false);
  };

  const doneCount = results.filter((r) => r.state.status === 'done').length;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t('library.webdav.title', { name: serviceName }) }} />

      <ScreenScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={filesQuery.isRefetching}
            onRefresh={() => {
              void credsQuery.refetch();
              if (isConfigured) void filesQuery.refetch();
            }}
            tintColor={colors.accent}
          />
        }
      >
        <OfflineBanner onRetry={() => void filesQuery.refetch()} />

        {credsQuery.isPending && !credsQuery.data ? (
          <LoadingState />
        ) : credsQuery.isError && !credsQuery.data ? (
          <ErrorState
            error={credsQuery.error}
            onRetry={() => void credsQuery.refetch()}
          />
        ) : !isConfigured ? (
          <Card style={styles.card}>
            <Text style={styles.bodyText}>
              {t('library.webdav.notConfigured', { name: serviceName })}
            </Text>
            <Button
              label={t('library.webdav.openSettings')}
              onPress={() => router.push('/webdav')}
              testID="webdav-open-settings-button"
            />
          </Card>
        ) : (
          <>
            <Card style={styles.card}>
              <SelectModal
                label={t('library.form.vehicle')}
                placeholder={t('library.form.vehicle')}
                value={scope}
                options={vehicleOptions}
                onSelect={setScope}
                disabled={importing || vehicleOptions.length <= 1}
              />

              <View style={styles.pathRow}>
                {currentPath ? (
                  <Button
                    label={t('library.webdav.up')}
                    variant="secondary"
                    disabled={importing}
                    onPress={() => setCurrentPath(parentWebDAVPath(currentPath))}
                    style={styles.upBtn}
                    testID="webdav-up-button"
                  />
                ) : null}
                <Text style={styles.pathText} numberOfLines={2}>
                  /
                  {breadcrumbs.length > 0
                    ? breadcrumbs.map((b) => b.name).join(' / ')
                    : ''}
                </Text>
              </View>
            </Card>

            {results.length > 0 ? (
              <Card style={styles.card}>
                <Text style={styles.sectionTitle}>{t('library.webdav.results')}</Text>
                <Text style={styles.captionText}>
                  {t('library.webdav.summary', {
                    done: doneCount,
                    count: results.length,
                  })}
                </Text>
                {results.map((row) => (
                  <View key={row.path} style={styles.resultRow}>
                    <Text style={styles.bodyText} numberOfLines={1}>
                      {row.name}
                    </Text>
                    {row.state.status === 'error' ? (
                      <Text style={styles.errorText}>{row.state.message}</Text>
                    ) : (
                      <Badge
                        label={t(`library.webdav.state.${row.state.status}`)}
                        tone={
                          row.state.status === 'done'
                            ? 'success'
                            : row.state.status === 'importing'
                              ? 'info'
                              : 'neutral'
                        }
                      />
                    )}
                  </View>
                ))}
              </Card>
            ) : null}

            {filesQuery.isPending && !filesQuery.data ? (
              <LoadingState />
            ) : filesQuery.isError && !filesQuery.data ? (
              <ErrorState
                error={filesQuery.error}
                onRetry={() => void filesQuery.refetch()}
              />
            ) : entries.length === 0 ? (
              <EmptyState title={t('library.webdav.emptyFolder')} />
            ) : (
              <Card style={styles.listCard}>
                {entries.map((entry) => {
                  const isFolder = entry.type === 'folder';
                  const selected = Boolean(selectedPaths[entry.path]);
                  return (
                    <Pressable
                      key={entry.path}
                      accessibilityRole="button"
                      disabled={importing}
                      onPress={() => {
                        if (isFolder) {
                          setCurrentPath(entry.path);
                        } else {
                          toggleSelect(entry);
                        }
                      }}
                      style={({ pressed }) => [
                        styles.entryRow,
                        pressed && styles.pressed,
                      ]}
                      testID={`webdav-entry-${entry.path}`}
                    >
                      <Ionicons
                        name={
                          isFolder
                            ? 'folder-outline'
                            : selected
                              ? 'checkbox'
                              : 'square-outline'
                        }
                        size={22}
                        color={
                          isFolder || selected ? colors.accent : colors.textSecondary
                        }
                      />
                      <View style={styles.entryMeta}>
                        <Text style={styles.bodyText} numberOfLines={2}>
                          {entry.name}
                        </Text>
                        {!isFolder && entry.size_bytes !== undefined ? (
                          <Text style={styles.captionText}>
                            {formatFileSize(entry.size_bytes)}
                          </Text>
                        ) : null}
                      </View>
                      {isFolder ? (
                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={colors.textMuted}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </Card>
            )}
          </>
        )}
      </ScreenScrollView>

      {isConfigured && selectedList.length > 0 ? (
        <View style={styles.footerBar}>
          <Button
            label={t('library.webdav.import', { count: selectedList.length })}
            loading={importing}
            disabled={isOffline || importing}
            onPress={() => void handleImport()}
            testID="webdav-import-submit-button"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    gap: spacing.sm,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  sectionTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  bodyText: {
    ...typography.body,
    color: colors.text,
    flexShrink: 1,
  },
  captionText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  pathRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  upBtn: {
    minWidth: 80,
  },
  pathText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  entryMeta: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.78,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  footerBar: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
  },
});
