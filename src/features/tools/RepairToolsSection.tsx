import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { translateError } from '@/i18n/translateError';
import { useFormatter } from '@/lib/useFormatter';
import type { UnitKey } from '@/lib/units';
import {
  Badge,
  Button,
  Card,
  colors,
  radius,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

import {
  formatToolPlace,
  formatToolSizeOrNull,
  formatToolStatusDetail,
  moveItem,
  toolStatusTone,
  type ToolSummary,
} from './helpers';
import { useTools } from './hooks';
import { usePutRepairTools } from './mutations';

export interface RepairToolsSectionProps {
  repairId: number;
  tools: readonly ToolSummary[];
  canEdit: boolean;
  isOffline: boolean;
}

export function RepairToolsSection({
  repairId,
  tools,
  canEdit,
  isOffline,
}: RepairToolsSectionProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const fmt = useFormatter();

  const [showPicker, setShowPicker] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const putToolsMutation = usePutRepairTools(repairId);
  const candidateToolsQuery = useTools(
    { q: searchText.trim() || undefined },
    showPicker && canEdit,
  );

  const sizeFmt = useMemo(
    () => ({
      number: fmt.number,
      unit: (u: UnitKey) => t(`units.${u}`),
    }),
    [fmt.number, t],
  );

  const linkedIds = useMemo(() => new Set(tools.map((item) => item.id)), [tools]);
  const candidates = useMemo(
    () => (candidateToolsQuery.data ?? []).filter((item) => !linkedIds.has(item.id)),
    [candidateToolsQuery.data, linkedIds],
  );

  const saveIds = async (nextIds: number[]) => {
    if (isOffline) return;
    setError(null);
    try {
      await putToolsMutation.mutateAsync(nextIds);
    } catch (err) {
      setError(translateError(err));
    }
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const next = moveItem(tools, index, delta);
    void saveIds(next.map((item) => item.id));
  };

  const handleRemove = (toolId: number) => {
    void saveIds(tools.filter((item) => item.id !== toolId).map((item) => item.id));
  };

  const handleAdd = (toolId: number) => {
    void saveIds([...tools.map((item) => item.id), toolId]);
  };

  const busy = putToolsMutation.isPending;

  return (
    <View style={styles.section} testID="repair-inventory-tools-section">
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>{t('tools.inventoryTools.title')}</Text>
        {canEdit ? (
          <Button
            label={t('tools.inventoryTools.add')}
            variant="ghost"
            disabled={isOffline || busy}
            onPress={() => {
              setError(null);
              setShowPicker((prev) => !prev);
            }}
            testID="repair-tools-toggle-picker"
          />
        ) : null}
      </View>

      {error ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
        </Card>
      ) : null}

      {tools.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>{t('tools.inventoryTools.empty')}</Text>
        </Card>
      ) : (
        <View style={styles.list}>
          {tools.map((tool, idx) => {
            const sizeLabel = formatToolSizeOrNull(tool.size_mm, tool.standard, sizeFmt);
            const sub = [
              sizeLabel,
              formatToolPlace(tool.place, t('tools.notStored')),
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <Card key={tool.id} style={styles.toolCard}>
                <View style={styles.toolRow}>
                  <Pressable
                    style={styles.toolMain}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/tools/[id]',
                        params: { id: String(tool.id) },
                      })
                    }
                    testID={`repair-tool-row-${tool.id}`}
                  >
                    <View style={styles.toolTitleRow}>
                      <Text style={styles.toolName}>{tool.name}</Text>
                      <Badge
                        label={formatToolStatusDetail(tool, t)}
                        tone={toolStatusTone(tool.status)}
                      />
                    </View>
                    <Text style={styles.toolSub}>{sub}</Text>
                  </Pressable>

                  {canEdit ? (
                    <View style={styles.controls}>
                      {tools.length > 1 ? (
                        <>
                          <Pressable
                            disabled={idx === 0 || isOffline || busy}
                            onPress={() => handleMove(idx, -1)}
                            accessibilityRole="button"
                            accessibilityLabel={t('tools.actions.moveUp', { name: tool.name })}
                            style={[
                              styles.iconBtn,
                              (idx === 0 || isOffline || busy) && styles.iconBtnDisabled,
                            ]}
                          >
                            <Ionicons name="chevron-up" size={18} color={colors.text} />
                          </Pressable>
                          <Pressable
                            disabled={idx === tools.length - 1 || isOffline || busy}
                            onPress={() => handleMove(idx, 1)}
                            accessibilityRole="button"
                            accessibilityLabel={t('tools.actions.moveDown', { name: tool.name })}
                            style={[
                              styles.iconBtn,
                              (idx === tools.length - 1 || isOffline || busy) &&
                                styles.iconBtnDisabled,
                            ]}
                          >
                            <Ionicons name="chevron-down" size={18} color={colors.text} />
                          </Pressable>
                        </>
                      ) : null}
                      <Pressable
                        disabled={isOffline || busy}
                        onPress={() => handleRemove(tool.id)}
                        accessibilityRole="button"
                        accessibilityLabel={t('tools.inventoryTools.remove', { name: tool.name })}
                        style={[styles.iconBtn, (isOffline || busy) && styles.iconBtnDisabled]}
                        testID={`repair-tool-remove-${tool.id}`}
                      >
                        <Ionicons name="close" size={18} color={colors.danger} />
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {showPicker && canEdit ? (
        <Card style={styles.pickerCard} testID="repair-tools-picker">
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder={t('tools.inventoryTools.searchPlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
              autoCorrect={false}
              testID="repair-tools-search-input"
            />
          </View>

          {candidates.length === 0 ? (
            <Text style={styles.emptyText}>{t('tools.inventoryTools.noMatches')}</Text>
          ) : (
            <View style={styles.candidateList}>
              {candidates.slice(0, 12).map((item) => {
                const sizeLabel = formatToolSizeOrNull(item.size_mm, item.standard, sizeFmt);
                const sub = [
                  sizeLabel,
                  formatToolPlace(item.place, t('tools.notStored')),
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <Pressable
                    key={item.id}
                    disabled={isOffline || busy}
                    onPress={() => handleAdd(item.id)}
                    accessibilityRole="button"
                    accessibilityLabel={t('tools.inventoryTools.addTool', { name: item.name })}
                    style={styles.candidateRow}
                    testID={`repair-tool-add-${item.id}`}
                  >
                    <View style={styles.candidateMain}>
                      <Text style={styles.toolName}>{item.name}</Text>
                      <Text style={styles.toolSub}>{sub}</Text>
                    </View>
                    <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
                  </Pressable>
                );
              })}
            </View>
          )}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  errorCard: {
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  list: {
    gap: spacing.xs,
  },
  toolCard: {
    padding: spacing.sm,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  toolMain: {
    flex: 1,
    gap: 4,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  toolTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  toolName: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
  },
  toolSub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  controls: {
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
  pickerCard: {
    gap: spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    minHeight: touchTarget.min,
    gap: spacing.xs,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.text,
    paddingVertical: spacing.xs,
  },
  candidateList: {
    gap: spacing.xs,
  },
  candidateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget.min,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  candidateMain: {
    flex: 1,
    gap: 2,
  },
});
