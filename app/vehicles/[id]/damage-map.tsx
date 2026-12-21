import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { areaLabel } from '@/features/condition/helpers';
import {
  DamageMarkModal,
  type NewMarkDraft,
} from '@/features/damageMap/DamageMarkModal';
import {
  countOpenMarksByView,
  type DamageMark,
  defaultKindForArea,
  filterDamageMarks,
  isOutlineView,
  MARK_KINDS,
  type MarkKind,
  markKindLabel,
  markKindTone,
  OUTLINE_VIEWS,
  type OutlineView,
  viewLabel,
} from '@/features/damageMap/helpers';
import {
  useConditionFindings,
  useDamageMapAccess,
  useDamageMarks,
} from '@/features/damageMap/hooks';
import { useReplaceDamageMark } from '@/features/damageMap/mutations';
import {
  InteractiveDamageOutline,
  MarkSymbol,
} from '@/features/damageMap/VehicleOutline';
import { useVehicle } from '@/features/read/hooks';
import { translateError } from '@/i18n/translateError';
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

export default function VehicleDamageMapScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{
    id: string;
    mark?: string;
    finding?: string;
  }>();
  const vehicleId = Number(params.id);
  const initialMarkId = params.mark ? Number(params.mark) : null;
  const initialFindingId = params.finding ? Number(params.finding) : null;

  const { supported, canView } = useDamageMapAccess();
  const vehicleQuery = useVehicle(vehicleId);
  const marksQuery = useDamageMarks(vehicleId);
  const findingsQuery = useConditionFindings(vehicleId);
  const replaceMutation = useReplaceDamageMark(vehicleId);

  const v = vehicleQuery.data;
  const canWrite = hasUserPermission(user, 'condition_reports.write', v);
  const canDelete = hasUserPermission(user, 'condition_reports.delete', v);
  const canViewAttachments = canSeeArea(user, 'attachments.view');

  const [userView, setUserView] = useState<OutlineView | null>(null);
  const [kindFilter, setKindFilter] = useState<MarkKind | 'all'>('all');
  const [userShowFixed, setUserShowFixed] = useState<boolean | null>(null);

  const [selectedMarkId, setSelectedMarkId] = useState<number | null>(null);
  const [selectedMarkFallback, setSelectedMarkFallback] = useState<DamageMark | null>(null);
  const [dismissedInitialMark, setDismissedInitialMark] = useState(false);
  const [draft, setDraft] = useState<NewMarkDraft | null>(null);
  const [movingMark, setMovingMark] = useState<DamageMark | null>(null);
  const [placingFindingId, setPlacingFindingId] = useState<number | null>(
    initialFindingId && Number.isFinite(initialFindingId) ? initialFindingId : null,
  );
  const [moveError, setMoveError] = useState<string | null>(null);

  const marks = useMemo(() => marksQuery.data ?? [], [marksQuery.data]);
  const findings = useMemo(() => findingsQuery.data ?? [], [findingsQuery.data]);

  const initialMark = useMemo(
    () => (initialMarkId ? (marks.find((m) => m.id === initialMarkId) ?? null) : null),
    [initialMarkId, marks],
  );

  const view: OutlineView =
    userView ?? (initialMark && isOutlineView(initialMark.view) ? initialMark.view : 'top');
  const showFixed = userShowFixed ?? Boolean(initialMark?.fixed);

  const selectedMark: DamageMark | null = useMemo(() => {
    if (selectedMarkId !== null) {
      return marks.find((m) => m.id === selectedMarkId) ?? selectedMarkFallback;
    }
    if (!dismissedInitialMark && !draft && !movingMark && initialMark) {
      return initialMark;
    }
    return null;
  }, [
    selectedMarkId,
    marks,
    selectedMarkFallback,
    dismissedInitialMark,
    draft,
    movingMark,
    initialMark,
  ]);

  const openCounts = useMemo(() => countOpenMarksByView(marks), [marks]);

  const visibleMarks = useMemo(
    () =>
      filterDamageMarks(marks, {
        view,
        kind: kindFilter,
        showFixed,
        alwaysIncludeId: selectedMark?.id ?? movingMark?.id ?? null,
      }),
    [marks, view, kindFilter, showFixed, selectedMark?.id, movingMark?.id],
  );

  const placingFinding = useMemo(
    () =>
      placingFindingId !== null
        ? (findings.find((f) => f.id === placingFindingId) ?? null)
        : null,
    [findings, placingFindingId],
  );

  const headerTitle = v
    ? `${vehicleTitle(v)} · ${t('damageMap.title')}`
    : t('damageMap.title');

  if (!canView || !supported) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('damageMap.title') }} />
        <EmptyState
          title={t('damageMap.title')}
          subtitle={t('condition.noAccess')}
        />
      </View>
    );
  }

  if (marksQuery.isPending && !marksQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: headerTitle }} />
        <LoadingState />
      </View>
    );
  }

  const handleTapOutline = async (point: { x: number; y: number }) => {
    if (!canWrite || isOffline) return;
    setMoveError(null);

    if (movingMark) {
      try {
        const updated = await replaceMutation.mutateAsync({
          markId: movingMark.id,
          body: {
            view: movingMark.view,
            x: point.x,
            y: point.y,
            kind: movingMark.kind,
            note: movingMark.note,
            fixed: movingMark.fixed,
            finding_id: movingMark.finding_id,
          },
        });
        setMovingMark(null);
        setSelectedMarkId(updated.id);
        setSelectedMarkFallback(updated);
      } catch (err) {
        setMoveError(translateError(err));
      }
      return;
    }

    setDismissedInitialMark(true);
    setSelectedMarkId(null);
    setSelectedMarkFallback(null);
    setDraft({
      view,
      x: point.x,
      y: point.y,
      kind: placingFinding ? defaultKindForArea(placingFinding.area) : 'damage',
      note: placingFinding ? placingFinding.description : '',
      findingId: placingFinding ? placingFinding.id : null,
    });
  };

  const handleSelectMark = (mark: DamageMark) => {
    if (movingMark) return;
    setDraft(null);
    setSelectedMarkId(mark.id);
    setSelectedMarkFallback(mark);
  };

  const handleStartMove = (mark: DamageMark) => {
    setDismissedInitialMark(true);
    setSelectedMarkId(null);
    setSelectedMarkFallback(null);
    setDraft(null);
    setMoveError(null);
    if (isOutlineView(mark.view)) {
      setUserView(mark.view);
    }
    setMovingMark(mark);
  };

  const handleCloseModal = () => {
    setDismissedInitialMark(true);
    setSelectedMarkId(null);
    setSelectedMarkFallback(null);
    setDraft(null);
  };

  const handleCreated = (created: DamageMark) => {
    setDraft(null);
    setPlacingFindingId(null);
    setSelectedMarkId(created.id);
    setSelectedMarkFallback(created);
  };

  const canTapOutline = canWrite && !isOffline && !replaceMutation.isPending;

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={marksQuery.isRefetching}
          onRefresh={() => {
            void marksQuery.refetch();
            void findingsQuery.refetch();
          }}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: headerTitle }} />
      <OfflineBanner
        onRetry={() => {
          void marksQuery.refetch();
          void findingsQuery.refetch();
        }}
      />

      {marksQuery.isError && marks.length === 0 ? (
        <ErrorState error={marksQuery.error} onRetry={() => void marksQuery.refetch()} />
      ) : (
        <>
          <Text style={styles.intro}>{t('damageMap.intro')}</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.viewTabs}
          >
            {OUTLINE_VIEWS.map((vKey) => {
              const active = view === vKey;
              const openCount = openCounts[vKey];
              const locked = movingMark !== null && movingMark.view !== vKey;
              return (
                <Pressable
                  key={vKey}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active, disabled: locked }}
                  disabled={locked}
                  onPress={() => setUserView(vKey)}
                  style={[
                    styles.viewTab,
                    active && styles.viewTabActive,
                    locked && styles.viewTabLocked,
                  ]}
                  testID={`damage-map-view-${vKey}`}
                >
                  <Text
                    style={[
                      styles.viewTabText,
                      active && styles.viewTabTextActive,
                    ]}
                  >
                    {viewLabel(vKey, t)}
                  </Text>
                  {openCount > 0 ? (
                    <Badge label={String(openCount)} tone="warning" />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          {movingMark ? (
            <Card style={styles.modeBanner} testID="damage-map-move-banner">
              <Text style={styles.modeBannerText}>{t('damageMap.moveHint')}</Text>
              <Button
                label={t('common.cancel')}
                variant="secondary"
                onPress={() => setMovingMark(null)}
                testID="damage-map-cancel-move"
              />
            </Card>
          ) : placingFinding ? (
            <Card style={styles.modeBanner} testID="damage-map-finding-banner">
              <Text style={styles.modeBannerText}>
                {t('damageMap.findingHint', {
                  description: placingFinding.description,
                })}
              </Text>
              <Button
                label={t('common.cancel')}
                variant="secondary"
                onPress={() => setPlacingFindingId(null)}
                testID="damage-map-cancel-finding"
              />
            </Card>
          ) : canWrite && !isOffline ? (
            <Text style={styles.hint}>{t('damageMap.addHint')}</Text>
          ) : null}

          {moveError ? (
            <View style={styles.errorBanner} testID="damage-map-move-error">
              <Text style={styles.errorText}>{moveError}</Text>
            </View>
          ) : null}

          <InteractiveDamageOutline
            vehicleType={v?.vehicle_type}
            view={view}
            marks={visibleMarks}
            selectedMarkId={selectedMark?.id ?? movingMark?.id ?? null}
            canTap={canTapOutline}
            highlightStage={movingMark !== null || placingFinding !== null}
            onTapOutline={(pt) => void handleTapOutline(pt)}
            onSelectMark={handleSelectMark}
          />

          <View style={styles.filterBlock}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChips}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => setKindFilter('all')}
                style={[
                  styles.filterChip,
                  kindFilter === 'all' && styles.filterChipActive,
                ]}
                testID="damage-map-filter-all"
              >
                <Text
                  style={[
                    styles.filterChipText,
                    kindFilter === 'all' && styles.filterChipTextActive,
                  ]}
                >
                  {t('damageMap.allKinds')}
                </Text>
              </Pressable>
              {MARK_KINDS.map((k) => {
                const active = kindFilter === k;
                return (
                  <Pressable
                    key={k}
                    accessibilityRole="button"
                    onPress={() => setKindFilter(k)}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                    testID={`damage-map-filter-${k}`}
                  >
                    <MarkSymbol kind={k} size={16} />
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {markKindLabel(k, t)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.showFixedRow}>
              <Text style={styles.showFixedLabel}>{t('damageMap.showFixed')}</Text>
              <Switch
                value={showFixed}
                onValueChange={setUserShowFixed}
                trackColor={{ false: colors.border, true: colors.accent }}
                thumbColor={colors.text}
                testID="damage-map-show-fixed-switch"
              />
            </View>
          </View>

          <View style={styles.listSection}>
            <Text style={styles.listTitle}>
              {t('damageMap.marksOn', { view: viewLabel(view, t) })}
            </Text>
            {visibleMarks.length === 0 ? (
              <Card>
                <Text style={styles.emptyText}>
                  {marks.some((m) => m.view === view)
                    ? t('damageMap.noneMatch')
                    : t('damageMap.empty')}
                </Text>
              </Card>
            ) : (
              <View style={styles.list}>
                {visibleMarks.map((mark) => (
                  <Pressable
                    key={mark.id}
                    accessibilityRole="button"
                    onPress={() => handleSelectMark(mark)}
                    style={({ pressed }) => [
                      styles.markRow,
                      mark.fixed && styles.markRowFixed,
                      pressed && styles.markRowPressed,
                    ]}
                    testID={`damage-map-list-item-${mark.id}`}
                  >
                    <View style={styles.markRowHeader}>
                      <View style={styles.markRowKind}>
                        <MarkSymbol kind={mark.kind} size={18} />
                        <Badge
                          label={markKindLabel(mark.kind, t)}
                          tone={markKindTone(mark.kind)}
                        />
                        <Badge
                          label={
                            mark.fixed
                              ? t('damageMap.fixed')
                              : t('damageMap.open')
                          }
                          tone={mark.fixed ? 'success' : 'warning'}
                        />
                      </View>
                      {canViewAttachments && mark.attachments.length > 0 ? (
                        <Text style={styles.markRowMeta}>
                          {t('damageMap.photoCount', {
                            count: mark.attachments.length,
                          })}
                        </Text>
                      ) : null}
                    </View>
                    {mark.note.trim() ? (
                      <Text style={styles.markRowNote} numberOfLines={2}>
                        {mark.note}
                      </Text>
                    ) : null}
                    {mark.finding ? (
                      <Text style={styles.markRowMeta} numberOfLines={1}>
                        {t('damageMap.findingRef', {
                          date: fmt.date(mark.finding.report_date),
                          area: areaLabel(mark.finding.area, t),
                        })}
                      </Text>
                    ) : null}
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </>
      )}

      <DamageMarkModal
        visible={selectedMark !== null || draft !== null}
        vehicleId={vehicleId}
        mark={selectedMark}
        draft={draft}
        findings={findings}
        canWrite={canWrite}
        canDelete={canDelete}
        canViewAttachments={canViewAttachments}
        onClose={handleCloseModal}
        onCreated={handleCreated}
        onStartMove={handleStartMove}
        onPhotosChanged={() => {
          void marksQuery.refetch();
        }}
      />
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  intro: {
    ...typography.body,
    color: colors.textSecondary,
  },
  viewTabs: {
    gap: spacing.sm,
  },
  viewTab: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  viewTabActive: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceElevated,
  },
  viewTabLocked: {
    opacity: 0.4,
  },
  viewTabText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  viewTabTextActive: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  modeBanner: {
    borderColor: colors.accent,
    gap: spacing.sm,
  },
  modeBannerText: {
    ...typography.body,
    color: colors.text,
  },
  hint: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  filterBlock: {
    gap: spacing.sm,
  },
  filterChips: {
    gap: spacing.sm,
  },
  filterChip: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  filterChipActive: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceElevated,
  },
  filterChipText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  showFixedRow: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  showFixedLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  listSection: {
    gap: spacing.sm,
  },
  listTitle: {
    ...typography.heading,
    color: colors.text,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  list: {
    gap: spacing.sm,
  },
  markRow: {
    minHeight: touchTarget.min,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: spacing.xs,
  },
  markRowFixed: {
    opacity: 0.7,
  },
  markRowPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  markRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  markRowKind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  markRowNote: {
    ...typography.body,
    color: colors.text,
  },
  markRowMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
