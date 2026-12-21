import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { useGarageSearch } from '@/features/read/hooks';
import {
  searchHitRoute,
  searchKindIcon,
  searchKindLabel,
  visibleSearchKinds,
  type SearchKind,
} from '@/features/search/helpers';
import { useFormatter } from '@/lib/useFormatter';
import {
  Badge,
  Card,
  colors,
  EmptyState,
  ErrorState,
  OfflineBanner,
  radius,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

const DEBOUNCE_MS = 300;

export default function GarageSearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const availableKinds = useMemo(
    () => visibleSearchKinds(user, apiVersion),
    [user, apiVersion],
  );
  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedKind, setSelectedKind] = useState<SearchKind | 'all'>('all');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [rawQuery]);

  // API level 34+: library hits are only returned when explicitly named in `kinds`.
  const kindsParam =
    selectedKind === 'all'
      ? availableKinds.includes('library')
        ? availableKinds.join(',')
        : undefined
      : selectedKind;
  const searchQuery = useGarageSearch(debouncedQuery, kindsParam, undefined, !isOffline);
  const hits = searchQuery.data?.items ?? [];
  const truncated = searchQuery.data?.truncated === true;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t('search.title') }} />
      <View style={styles.searchBarWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
          <TextInput
            value={rawQuery}
            onChangeText={setRawQuery}
            placeholder={t('search.placeholder')}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.accent}
            autoFocus
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
            accessibilityLabel={t('search.title')}
            testID="garage-search-input"
          />
          {rawQuery.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('search.clear')}
              onPress={() => {
                setRawQuery('');
                setDebouncedQuery('');
              }}
              style={styles.clearButton}
              testID="garage-search-clear"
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
            accessibilityState={{ selected: selectedKind === 'all' }}
            onPress={() => setSelectedKind('all')}
            style={[styles.chip, selectedKind === 'all' && styles.chipActive]}
          >
            <Text style={[styles.chipText, selectedKind === 'all' && styles.chipTextActive]}>
              {t('search.filterAll')}
            </Text>
          </Pressable>
          {availableKinds.map((kind) => {
            const active = selectedKind === kind;
            return (
              <Pressable
                key={kind}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSelectedKind(kind)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {searchKindLabel(kind, t)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScreenScrollView
        style={styles.resultsScroll}
        contentContainerStyle={styles.resultsContent}
        keyboardShouldPersistTaps="handled"
      >
        <OfflineBanner />

        {isOffline ? (
          <EmptyState title={t('search.offlineTitle')} subtitle={t('search.offlineSubtitle')} />
        ) : debouncedQuery.length < 2 ? (
          <EmptyState title={t('search.promptTitle')} subtitle={t('search.promptSubtitle')} />
        ) : searchQuery.isPending && !searchQuery.data ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        ) : searchQuery.isError ? (
          <ErrorState error={searchQuery.error} onRetry={() => void searchQuery.refetch()} />
        ) : hits.length === 0 ? (
          <EmptyState title={t('search.emptyTitle')} subtitle={t('search.emptySubtitle')} />
        ) : (
          <View style={styles.hitList}>
            {hits.map((hit, idx) => {
              const dest = searchHitRoute(hit);
              return (
                <Pressable
                  key={`${hit.kind}-${hit.id}-${idx}`}
                  accessibilityRole="button"
                  disabled={!dest}
                  onPress={() => {
                    if (dest) router.push(dest);
                  }}
                  style={({ pressed }) => [pressed && dest && styles.pressed]}
                  testID={`search-hit-${hit.kind}-${hit.id}`}
                >
                  <Card style={styles.hitCard}>
                    <View style={styles.hitHeader}>
                      <View style={styles.hitKindRow}>
                        <Ionicons
                          name={searchKindIcon(hit.kind)}
                          size={16}
                          color={colors.accent}
                        />
                        <Badge label={searchKindLabel(hit.kind, t)} tone="neutral" />
                        {hit.kind === 'library' && hit.page !== undefined ? (
                          <Badge
                            label={t('library.search.page', { page: hit.page })}
                            tone="info"
                          />
                        ) : null}
                      </View>
                      {hit.date ? (
                        <Text style={styles.hitDate}>{fmt.date(hit.date)}</Text>
                      ) : null}
                    </View>
                    <Text style={styles.hitTitle} numberOfLines={2}>
                      {hit.title}
                    </Text>
                    {hit.vehicle?.name && hit.kind !== 'vehicle' ? (
                      <Text style={styles.hitVehicle} numberOfLines={1}>
                        {hit.vehicle.name}
                      </Text>
                    ) : hit.kind === 'library' && hit.vehicle === null ? (
                      <Text style={styles.hitVehicle} numberOfLines={1}>
                        {t('library.allVehicles')}
                      </Text>
                    ) : null}
                    {hit.excerpt ? (
                      <Text style={styles.hitExcerpt} numberOfLines={3}>
                        {hit.excerpt}
                      </Text>
                    ) : null}
                  </Card>
                </Pressable>
              );
            })}
            {truncated ? (
              <Text style={styles.truncatedNote}>{t('search.truncated')}</Text>
            ) : null}
          </View>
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
  searchBarWrap: {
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
  clearButton: {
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
  resultsScroll: {
    flex: 1,
  },
  resultsContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  loadingWrap: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  hitList: {
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.78,
  },
  hitCard: {
    gap: spacing.xs,
  },
  hitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  hitKindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  hitDate: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  hitTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  hitVehicle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  hitExcerpt: {
    ...typography.caption,
    color: colors.textMuted,
  },
  truncatedNote: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.sm,
  },
});
