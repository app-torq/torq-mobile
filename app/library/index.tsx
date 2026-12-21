import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { formatFileSize } from '@/features/export/downloadAttachment';
import {
  canUploadLibraryDocuments,
  documentSourceLabel,
  documentStatusLabel,
  documentStatusTone,
  type LibraryDocument,
} from '@/features/library/helpers';
import { useLibraryDocuments, useLibrarySearch } from '@/features/library/hooks';
import { useVehicles } from '@/features/read/hooks';
import { translateErrorCode } from '@/i18n/translateError';
import { useFormatter, vehicleTitle } from '@/lib/useFormatter';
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
  spacing,
  touchTarget,
  typography,
} from '@/theme';

const SEARCH_DEBOUNCE_MS = 300;

type ScopeFilter =
  | { kind: 'all' }
  | { kind: 'general' }
  | { kind: 'vehicle'; vehicleId: number };

export default function LibraryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const { user, instance } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();

  const initialVehicleId = params.vehicleId ? Number(params.vehicleId) : undefined;
  const [filter, setFilter] = useState<ScopeFilter>(() =>
    initialVehicleId && Number.isFinite(initialVehicleId)
      ? { kind: 'vehicle', vehicleId: initialVehicleId }
      : { kind: 'all' },
  );
  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [rawQuery]);

  const vehiclesQuery = useVehicles();
  const vehicles = useMemo(() => vehiclesQuery.data ?? [], [vehiclesQuery.data]);
  const activeVehicles = useMemo(
    () => vehicles.filter((v) => !v.archived),
    [vehicles],
  );
  const vehicleNames = useMemo(() => {
    const map = new Map<number, string>();
    for (const v of vehicles) {
      map.set(v.id, vehicleTitle(v));
    }
    return map;
  }, [vehicles]);

  const queryFilter = useMemo(() => {
    if (filter.kind === 'general') return { general: true };
    if (filter.kind === 'vehicle') return { vehicleId: filter.vehicleId };
    return undefined;
  }, [filter]);

  const docsQuery = useLibraryDocuments(queryFilter);
  const isSearching = debouncedQuery.length >= 2;
  const searchQuery = useLibrarySearch(debouncedQuery, {
    vehicleId: filter.kind === 'vehicle' ? filter.vehicleId : undefined,
    general: filter.kind === 'general' ? true : undefined,
    enabled: !isOffline && isSearching,
  });

  const canUpload = canUploadLibraryDocuments({ user, vehicles, instance });
  const webdavLabel = instance?.webdav?.label ?? null;
  const docs = docsQuery.data ?? [];
  const searchHits = searchQuery.data?.items ?? [];

  const screenTitle =
    filter.kind === 'vehicle' && vehicleNames.has(filter.vehicleId)
      ? `${t('library.title')} · ${vehicleNames.get(filter.vehicleId)}`
      : t('library.title');

  const renderDocumentCard = (doc: LibraryDocument) => {
    const vehicleLabel =
      doc.vehicle_id === null
        ? t('library.allVehicles')
        : (vehicleNames.get(doc.vehicle_id) ?? `#${doc.vehicle_id}`);
    const failureText =
      doc.status === 'failed' && doc.failure ? translateErrorCode(doc.failure) : null;

    return (
      <Pressable
        key={doc.id}
        accessibilityRole="button"
        onPress={() =>
          router.push({ pathname: '/library/[id]', params: { id: String(doc.id) } })
        }
        style={({ pressed }) => [pressed && styles.pressed]}
        testID={`library-doc-${doc.id}`}
      >
        <Card style={styles.docCard}>
          <View style={styles.docHeader}>
            <Text style={styles.docTitle} numberOfLines={2}>
              {doc.title}
            </Text>
            <Badge
              label={documentStatusLabel(doc.status, t)}
              tone={documentStatusTone(doc.status)}
            />
          </View>

          <View style={styles.docMetaRow}>
            <Badge label={vehicleLabel} tone={doc.vehicle_id === null ? 'info' : 'neutral'} />
            <Text style={styles.metaText}>{formatFileSize(doc.size_bytes)}</Text>
            {doc.page_count > 0 ? (
              <Text style={styles.metaText}>
                {t('library.document.pages', {
                  count: doc.page_count,
                  formatted: fmt.number(doc.page_count, { decimals: 0 }),
                })}
              </Text>
            ) : null}
            {doc.bookmark_count > 0 ? (
              <View style={styles.bookmarkPill}>
                <Ionicons name="bookmark" size={12} color={colors.accent} />
                <Text style={styles.metaText}>{doc.bookmark_count}</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.sourceText}>
            {documentSourceLabel(doc.source, t)}
            {doc.pages_without_text > 0 && doc.page_count > 0
              ? ` · ${t('library.document.withoutText', {
                  count: doc.pages_without_text,
                  total: doc.page_count,
                })}`
              : ''}
          </Text>

          {failureText ? (
            <Text style={styles.failureText} accessibilityRole="alert">
              {failureText}
            </Text>
          ) : null}
        </Card>
      </Pressable>
    );
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: screenTitle }} />

      <View style={styles.controlsWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
          <TextInput
            value={rawQuery}
            onChangeText={setRawQuery}
            placeholder={t('library.search.placeholder')}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.accent}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
            accessibilityLabel={t('library.search.label')}
            testID="library-search-input"
          />
          {rawQuery.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('library.search.clear')}
              onPress={() => {
                setRawQuery('');
                setDebouncedQuery('');
              }}
              style={styles.clearBtn}
              testID="library-search-clear"
            >
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: filter.kind === 'all' }}
            onPress={() => setFilter({ kind: 'all' })}
            style={[styles.chip, filter.kind === 'all' && styles.chipActive]}
            testID="library-filter-all"
          >
            <Text style={[styles.chipText, filter.kind === 'all' && styles.chipTextActive]}>
              {t('library.filter.all')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: filter.kind === 'general' }}
            onPress={() => setFilter({ kind: 'general' })}
            style={[styles.chip, filter.kind === 'general' && styles.chipActive]}
            testID="library-filter-general"
          >
            <Text style={[styles.chipText, filter.kind === 'general' && styles.chipTextActive]}>
              {t('library.filter.general')}
            </Text>
          </Pressable>
          {activeVehicles.map((v) => {
            const active = filter.kind === 'vehicle' && filter.vehicleId === v.id;
            return (
              <Pressable
                key={v.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setFilter({ kind: 'vehicle', vehicleId: v.id })}
                style={[styles.chip, active && styles.chipActive]}
                testID={`library-filter-vehicle-${v.id}`}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {vehicleTitle(v)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {canUpload ? (
          <View style={styles.actionsRow}>
            <Button
              label={t('library.actions.upload')}
              disabled={isOffline}
              onPress={() =>
                router.push({
                  pathname: '/library/upload',
                  params:
                    filter.kind === 'vehicle'
                      ? { vehicleId: String(filter.vehicleId) }
                      : {},
                })
              }
              style={styles.actionBtn}
              testID="library-upload-button"
            />
            {webdavLabel ? (
              <Button
                label={t('library.webdav.open', { name: webdavLabel })}
                variant="secondary"
                disabled={isOffline}
                onPress={() =>
                  router.push({
                    pathname: '/library/webdav',
                    params:
                      filter.kind === 'vehicle'
                        ? { vehicleId: String(filter.vehicleId) }
                        : {},
                  })
                }
                style={styles.actionBtn}
                testID="library-webdav-button"
              />
            ) : null}
          </View>
        ) : null}
      </View>

      <ScreenScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={docsQuery.isRefetching}
            onRefresh={() => void docsQuery.refetch()}
            tintColor={colors.accent}
          />
        }
      >
        <OfflineBanner onRetry={() => void docsQuery.refetch()} />

        {rawQuery.trim().length === 1 ? (
          <Text style={styles.hintText}>{t('library.search.minChars')}</Text>
        ) : null}

        {isSearching ? (
          isOffline ? (
            <EmptyState
              title={t('search.offlineTitle')}
              subtitle={t('search.offlineSubtitle')}
            />
          ) : searchQuery.isPending && !searchQuery.data ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={colors.accent} />
            </View>
          ) : searchQuery.isError ? (
            <ErrorState
              error={searchQuery.error}
              onRetry={() => void searchQuery.refetch()}
            />
          ) : searchHits.length === 0 ? (
            <EmptyState title={t('library.search.noResults')} />
          ) : (
            <View style={styles.listGap}>
              {searchHits.map((hit, idx) => (
                <Pressable
                  key={`${hit.document_id}-${hit.page}-${hit.match}-${idx}`}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/library/[id]',
                      params: { id: String(hit.document_id), page: String(hit.page) },
                    })
                  }
                  style={({ pressed }) => [pressed && styles.pressed]}
                  testID={`library-search-hit-${hit.document_id}-${hit.page}`}
                >
                  <Card style={styles.docCard}>
                    <View style={styles.docHeader}>
                      <Text style={styles.docTitle} numberOfLines={2}>
                        {hit.document_title}
                      </Text>
                      <Badge
                        label={t('library.search.page', { page: hit.page })}
                        tone="info"
                      />
                    </View>
                    <View style={styles.docMetaRow}>
                      <Text style={styles.metaText}>
                        {hit.vehicle_id === null
                          ? t('library.allVehicles')
                          : (vehicleNames.get(hit.vehicle_id) ?? `#${hit.vehicle_id}`)}
                      </Text>
                      {hit.match === 'caption' ? (
                        <Badge label={t('library.search.inCaption')} tone="neutral" />
                      ) : null}
                    </View>
                    {hit.excerpt ? (
                      <Text style={styles.excerptText} numberOfLines={3}>
                        {hit.excerpt}
                      </Text>
                    ) : null}
                  </Card>
                </Pressable>
              ))}
              {searchQuery.data?.truncated ? (
                <Text style={styles.hintText}>{t('library.search.truncated')}</Text>
              ) : null}
            </View>
          )
        ) : docsQuery.isPending && !docsQuery.data ? (
          <LoadingState />
        ) : docsQuery.isError && !docsQuery.data ? (
          <ErrorState error={docsQuery.error} onRetry={() => void docsQuery.refetch()} />
        ) : docs.length === 0 ? (
          <EmptyState
            title={
              filter.kind === 'all' ? t('library.title') : t('library.emptyFiltered')
            }
            subtitle={filter.kind === 'all' ? t('library.empty') : undefined}
          />
        ) : (
          <View style={styles.listGap}>{docs.map(renderDocumentCard)}</View>
        )}
      </ScreenScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  controlsWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.surface,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.text,
    paddingVertical: spacing.xs,
  },
  clearBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.accentText,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
    minWidth: 140,
  },
  listScroll: {
    flex: 1,
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  listGap: {
    gap: spacing.sm,
  },
  loadingWrap: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
  docCard: {
    gap: spacing.xs,
  },
  docHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  docTitle: {
    ...typography.bodyStrong,
    color: colors.text,
    flex: 1,
  },
  docMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  bookmarkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  sourceText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  failureText: {
    ...typography.caption,
    color: colors.danger,
  },
  excerptText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  hintText: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
