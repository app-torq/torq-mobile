import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { hasUserPermission, useAuth } from '@/auth';
import {
  formatToolPlace,
  formatToolSizeOrNull,
  formatToolStatusDetail,
  moveItem,
  TOOL_STATUSES,
  toolStatusTone,
} from '@/features/tools/helpers';
import { useTools, useToolStorage } from '@/features/tools/hooks';
import { useCreateToolLocation, useReorderToolLocations } from '@/features/tools/mutations';
import { translateError } from '@/i18n/translateError';
import { useFormatter } from '@/lib/useFormatter';
import type { UnitKey } from '@/lib/units';
import {
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  Field,
  ListRow,
  LoadingState,
  OfflineBanner,
  radius,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

type StatusFilter = 'all' | (typeof TOOL_STATUSES)[number];

export default function ToolsIndexScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();

  const canWrite = hasUserPermission(user, 'tools.write');

  const [queryText, setQueryText] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [onlyUnstored, setOnlyUnstored] = useState(false);

  const [showAddLocation, setShowAddLocation] = useState(false);
  const [locationName, setLocationName] = useState('');
  const [locationNotes, setLocationNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const isSearchingTools =
    queryText.trim().length > 0 || statusFilter !== 'all' || onlyUnstored;

  const storageQuery = useToolStorage();
  const toolsQuery = useTools(
    {
      q: queryText.trim() || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      stored: onlyUnstored ? 'false' : undefined,
    },
    isSearchingTools,
  );

  const createLocationMutation = useCreateToolLocation();
  const reorderLocationsMutation = useReorderToolLocations();

  const sizeFmt = useMemo(
    () => ({
      number: fmt.number,
      unit: (u: UnitKey) => t(`units.${u}`),
    }),
    [fmt.number, t],
  );

  const handleCreateLocation = async () => {
    const trimmed = locationName.trim();
    if (!trimmed) {
      setActionError(t('tools.validation.nameRequired'));
      return;
    }
    setActionError(null);
    try {
      await createLocationMutation.mutateAsync({
        name: trimmed,
        notes: locationNotes.trim(),
      });
      setLocationName('');
      setLocationNotes('');
      setShowAddLocation(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleMoveLocation = async (index: number, delta: -1 | 1) => {
    const locs = storageQuery.data?.locations ?? [];
    const next = moveItem(locs, index, delta);
    setActionError(null);
    try {
      await reorderLocationsMutation.mutateAsync(next.map((l) => l.id));
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleRefresh = () => {
    void storageQuery.refetch();
    if (isSearchingTools) {
      void toolsQuery.refetch();
    }
  };

  const isRefetching = storageQuery.isRefetching || (isSearchingTools && toolsQuery.isRefetching);
  const locations = storageQuery.data?.locations ?? [];
  const unstoredCount = storageQuery.data?.unstored_count ?? 0;

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={handleRefresh}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: t('tools.title') }} />
      <OfflineBanner onRetry={handleRefresh} />

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={20} color={colors.textMuted} />
        <TextInput
          value={queryText}
          onChangeText={setQueryText}
          placeholder={t('tools.search.placeholder')}
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel={t('tools.search.label')}
          testID="tools-search-input"
        />
        {queryText.length > 0 ? (
          <Pressable
            onPress={() => setQueryText('')}
            accessibilityRole="button"
            accessibilityLabel={t('tools.search.clear')}
            hitSlop={8}
            style={styles.clearBtn}
          >
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {(['all', ...TOOL_STATUSES] as const).map((st) => {
          const active = statusFilter === st && !onlyUnstored;
          return (
            <Pressable
              key={st}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                setOnlyUnstored(false);
                setStatusFilter(st);
              }}
              style={[styles.chip, active && styles.chipActive]}
              testID={`tools-filter-${st}`}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {t(`tools.filter.${st}`)}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: onlyUnstored }}
          onPress={() => {
            setOnlyUnstored((prev) => {
              const next = !prev;
              if (next) setStatusFilter('all');
              return next;
            });
          }}
          style={[styles.chip, onlyUnstored && styles.chipActive]}
          testID="tools-filter-unstored"
        >
          <Text style={[styles.chipText, onlyUnstored && styles.chipTextActive]}>
            {unstoredCount > 0
              ? `${t('tools.notStored')} (${unstoredCount})`
              : t('tools.notStored')}
          </Text>
        </Pressable>
      </ScrollView>

      {canWrite ? (
        <View style={styles.actionRow}>
          <Button
            label={t('tools.actions.addTool')}
            disabled={isOffline}
            onPress={() => router.push('/tools/form')}
            style={styles.flexBtn}
            testID="tools-add-tool-button"
          />
          <Button
            label={t('tools.actions.addLocation')}
            variant="secondary"
            disabled={isOffline}
            onPress={() => {
              setActionError(null);
              setShowAddLocation((prev) => !prev);
            }}
            style={styles.flexBtn}
            testID="tools-add-location-button"
          />
        </View>
      ) : null}

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      {showAddLocation && canWrite ? (
        <Card style={styles.formCard} testID="tools-add-location-form">
          <Text style={styles.formTitle}>{t('tools.actions.addLocation')}</Text>
          <Field
            label={t('tools.fields.name')}
            value={locationName}
            onChangeText={setLocationName}
            editable={!isOffline && !createLocationMutation.isPending}
            testID="location-name-input"
          />
          <Field
            label={t('tools.fields.notes')}
            value={locationNotes}
            onChangeText={setLocationNotes}
            multiline
            numberOfLines={3}
            editable={!isOffline && !createLocationMutation.isPending}
          />
          <View style={styles.actionRow}>
            <Button
              label={t('common.cancel')}
              variant="secondary"
              onPress={() => setShowAddLocation(false)}
              style={styles.flexBtn}
            />
            <Button
              label={t('common.save')}
              loading={createLocationMutation.isPending}
              disabled={isOffline}
              onPress={() => void handleCreateLocation()}
              style={styles.flexBtn}
              testID="location-save-button"
            />
          </View>
        </Card>
      ) : null}

      {isSearchingTools ? (
        <View style={styles.section}>
          {toolsQuery.isPending && !toolsQuery.data ? (
            <LoadingState />
          ) : toolsQuery.isError && !toolsQuery.data ? (
            <ErrorState error={toolsQuery.error} onRetry={() => void toolsQuery.refetch()} />
          ) : (toolsQuery.data ?? []).length === 0 ? (
            <EmptyState
              title={t('tools.search.none')}
              subtitle={onlyUnstored ? t('tools.notStoredIntro') : undefined}
            />
          ) : (
            <>
              <Text style={styles.sectionTitle}>
                {t('tools.search.results', { count: toolsQuery.data!.length })}
              </Text>
              <Card style={styles.listCard}>
                {toolsQuery.data!.map((tool) => {
                  const sizeLabel = formatToolSizeOrNull(tool.size_mm, tool.standard, sizeFmt);
                  const subtitleParts = [
                    sizeLabel,
                    tool.category || null,
                    formatToolPlace(tool.place, t('tools.notStored')),
                  ].filter(Boolean);
                  return (
                    <ListRow
                      key={tool.id}
                      title={tool.name}
                      subtitle={subtitleParts.join(' · ')}
                      trailing={
                        <Badge
                          label={formatToolStatusDetail(tool, t)}
                          tone={toolStatusTone(tool.status)}
                        />
                      }
                      onPress={() =>
                        router.push({
                          pathname: '/tools/[id]',
                          params: { id: String(tool.id) },
                        })
                      }
                    />
                  );
                })}
              </Card>
            </>
          )}
        </View>
      ) : (
        <View style={styles.section}>
          {storageQuery.isPending && !storageQuery.data ? (
            <LoadingState />
          ) : storageQuery.isError && !storageQuery.data ? (
            <ErrorState error={storageQuery.error} onRetry={() => void storageQuery.refetch()} />
          ) : locations.length === 0 && unstoredCount === 0 ? (
            <EmptyState
              title={t('tools.title')}
              subtitle={canWrite ? t('tools.empty') : t('tools.emptyReadOnly')}
            />
          ) : (
            <>
              {unstoredCount > 0 ? (
                <Card style={styles.listCard}>
                  <ListRow
                    title={t('tools.notStored')}
                    subtitle={t('tools.notStoredCount', { count: unstoredCount })}
                    trailing={<Badge label={String(unstoredCount)} tone="warning" />}
                    onPress={() => {
                      setStatusFilter('all');
                      setOnlyUnstored(true);
                    }}
                    testID="tools-unstored-banner"
                  />
                </Card>
              ) : null}

              {locations.length > 0 ? (
                <>
                  <Text style={styles.sectionTitle}>{t('tools.sections.locations')}</Text>
                  <View style={styles.cardStack}>
                    {locations.map((loc, idx) => (
                      <Card key={loc.id} style={styles.locationCard}>
                        <View style={styles.locationRow}>
                          <Pressable
                            style={styles.locationMain}
                            onPress={() =>
                              router.push({
                                pathname: '/tools/locations/[id]',
                                params: { id: String(loc.id) },
                              })
                            }
                            accessibilityRole="button"
                            testID={`location-row-${loc.id}`}
                          >
                            <Text style={styles.locationName}>{loc.name}</Text>
                            <Text style={styles.locationMeta}>
                              {t('tools.unitCount', { count: loc.unit_count })} ·{' '}
                              {t('tools.toolCount', { count: loc.tool_count })}
                            </Text>
                            {loc.notes ? (
                              <Text style={styles.locationNotes} numberOfLines={2}>
                                {loc.notes}
                              </Text>
                            ) : null}
                          </Pressable>
                          {canWrite && locations.length > 1 ? (
                            <View style={styles.reorderCol}>
                              <Pressable
                                disabled={
                                  idx === 0 || isOffline || reorderLocationsMutation.isPending
                                }
                                onPress={() => void handleMoveLocation(idx, -1)}
                                accessibilityRole="button"
                                accessibilityLabel={t('tools.actions.moveUp', { name: loc.name })}
                                style={[
                                  styles.iconBtn,
                                  (idx === 0 || isOffline) && styles.iconBtnDisabled,
                                ]}
                              >
                                <Ionicons name="chevron-up" size={20} color={colors.text} />
                              </Pressable>
                              <Pressable
                                disabled={
                                  idx === locations.length - 1 ||
                                  isOffline ||
                                  reorderLocationsMutation.isPending
                                }
                                onPress={() => void handleMoveLocation(idx, 1)}
                                accessibilityRole="button"
                                accessibilityLabel={t('tools.actions.moveDown', { name: loc.name })}
                                style={[
                                  styles.iconBtn,
                                  (idx === locations.length - 1 || isOffline) &&
                                    styles.iconBtnDisabled,
                                ]}
                              >
                                <Ionicons name="chevron-down" size={20} color={colors.text} />
                              </Pressable>
                            </View>
                          ) : (
                            <Ionicons
                              name="chevron-forward"
                              size={20}
                              color={colors.textMuted}
                            />
                          )}
                        </View>
                      </Card>
                    ))}
                  </View>
                </>
              ) : null}
            </>
          )}
        </View>
      )}
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.min,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.text,
    paddingVertical: spacing.sm,
  },
  clearBtn: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  chip: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.accent,
  },
  chipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.accent,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  errorCard: {
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  formCard: {
    gap: spacing.sm,
  },
  formTitle: {
    ...typography.heading,
    color: colors.text,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  cardStack: {
    gap: spacing.sm,
  },
  locationCard: {
    padding: spacing.md,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  locationMain: {
    flex: 1,
    gap: 4,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  locationName: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  locationMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  locationNotes: {
    ...typography.caption,
    color: colors.textMuted,
  },
  reorderCol: {
    flexDirection: 'row',
    gap: 4,
  },
  iconBtn: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
  iconBtnDisabled: {
    opacity: 0.35,
  },
});
