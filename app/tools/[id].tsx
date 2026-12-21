import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { repairStatusLabel, repairStatusTone } from '@/features/read/labels';
import {
  formatToolPlace,
  formatToolSizeOrNull,
  formatToolStatusDetail,
  powerSourceLabel,
  standardLabel,
  toolStatusTone,
} from '@/features/tools/helpers';
import { useTool } from '@/features/tools/hooks';
import { useDeleteTool } from '@/features/tools/mutations';
import { translateError } from '@/i18n/translateError';
import { useFormatter } from '@/lib/useFormatter';
import type { UnitKey } from '@/lib/units';
import {
  Badge,
  Button,
  Card,
  colors,
  ErrorState,
  ListRow,
  LoadingState,
  OfflineBanner,
  RichText,
  ScreenScrollView,
  spacing,
  typography,
} from '@/theme';

export default function ToolDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const toolId = Number(params.id);

  const toolQuery = useTool(toolId);
  const deleteMutation = useDeleteTool();
  const [actionError, setActionError] = useState<string | null>(null);

  const canWrite = hasUserPermission(user, 'tools.write');
  const canDelete = hasUserPermission(user, 'tools.delete');
  const showRepairs = canSeeArea(user, 'repairs.view');

  const sizeFmt = useMemo(
    () => ({
      number: fmt.number,
      unit: (u: UnitKey) => t(`units.${u}`),
    }),
    [fmt.number, t],
  );

  if (toolQuery.isPending && !toolQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tools.title') }} />
        <LoadingState />
      </View>
    );
  }

  const tool = toolQuery.data?.tool;
  const repairs = toolQuery.data?.repairs ?? [];

  const handleDelete = () => {
    if (!tool || isOffline) return;
    Alert.alert(
      t('tools.delete.tool'),
      t('tools.delete.toolBody', { name: tool.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            setActionError(null);
            void deleteMutation
              .mutateAsync(tool.id)
              .then(() => {
                router.back();
              })
              .catch((err) => {
                setActionError(translateError(err));
              });
          },
        },
      ],
    );
  };

  const sizeDisplay = tool
    ? formatToolSizeOrNull(tool.size_mm, tool.standard, sizeFmt)
    : null;

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={toolQuery.isRefetching}
          onRefresh={() => void toolQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: tool?.name ?? t('tools.title') }} />
      <OfflineBanner onRetry={() => void toolQuery.refetch()} />

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      {toolQuery.isError && !tool ? (
        <ErrorState error={toolQuery.error} onRetry={() => void toolQuery.refetch()} />
      ) : null}

      {tool ? (
        <>
          <Card style={styles.heroCard}>
            <View style={styles.heroHeader}>
              <Text style={styles.title}>{tool.name}</Text>
              <Badge
                label={formatToolStatusDetail(tool, t, fmt.date)}
                tone={toolStatusTone(tool.status)}
              />
            </View>
            {tool.category ? <Text style={styles.subtitle}>{tool.category}</Text> : null}
          </Card>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('tools.fields.place')}</Text>
            <Card style={styles.listCard}>
              {tool.place.location ? (
                <>
                  <ListRow
                    title={tool.place.location.name}
                    subtitle={t('tools.fields.location')}
                    onPress={() =>
                      router.push({
                        pathname: '/tools/locations/[id]',
                        params: { id: String(tool.place.location!.id) },
                      })
                    }
                  />
                  {tool.place.unit ? (
                    <ListRow
                      title={tool.place.unit.name}
                      subtitle={t('tools.fields.unit')}
                      onPress={() =>
                        router.push({
                          pathname: '/tools/units/[id]',
                          params: { id: String(tool.place.unit!.id) },
                        })
                      }
                    />
                  ) : null}
                  {tool.place.compartment ? (
                    <ListRow
                      title={tool.place.compartment.name}
                      subtitle={t('tools.fields.compartment')}
                      onPress={() =>
                        router.push({
                          pathname: '/tools/compartments/[id]',
                          params: { id: String(tool.place.compartment!.id) },
                        })
                      }
                    />
                  ) : null}
                </>
              ) : (
                <ListRow
                  title={formatToolPlace(tool.place, t('tools.notStored'))}
                  subtitle={t('tools.notStoredIntro')}
                />
              )}
            </Card>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('tools.sections.details')}</Text>
            <Card style={styles.detailsCard}>
              <DetailRow label={t('tools.fields.size')} value={sizeDisplay ?? t('common.none')} />
              <DetailRow
                label={t('tools.fields.standard')}
                value={tool.standard ? standardLabel(tool.standard, t) : t('common.none')}
              />
              <DetailRow
                label={t('tools.fields.powerSource')}
                value={
                  tool.power_source ? powerSourceLabel(tool.power_source, t) : t('common.none')
                }
              />
              {tool.brand ? (
                <DetailRow label={t('tools.fields.brand')} value={tool.brand} />
              ) : null}
              {tool.model_number ? (
                <DetailRow label={t('tools.fields.modelNumber')} value={tool.model_number} />
              ) : null}
              {tool.voltage_v !== null ? (
                <DetailRow
                  label={t('tools.fields.voltage')}
                  value={`${fmt.number(tool.voltage_v, { maxDecimals: 1 })} ${t('tools.units.volt')}`}
                />
              ) : null}
              {tool.material ? (
                <DetailRow label={t('tools.fields.material')} value={tool.material} />
              ) : null}
              {tool.notes ? (
                <View style={styles.notesBlock}>
                  <Text style={styles.detailLabel}>{t('tools.fields.notes')}</Text>
                  <RichText text={tool.notes} style={styles.body} />
                </View>
              ) : null}
            </Card>
          </View>

          {showRepairs && repairs.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('tools.sections.repairs')}</Text>
              <Card style={styles.listCard}>
                {repairs.map((rep) => (
                  <ListRow
                    key={rep.id}
                    title={rep.title}
                    trailing={
                      <Badge
                        label={repairStatusLabel(rep.status, t)}
                        tone={repairStatusTone(rep.status)}
                      />
                    }
                    onPress={() =>
                      router.push({
                        pathname: '/repairs/[id]',
                        params: { id: String(rep.id) },
                      })
                    }
                  />
                ))}
              </Card>
            </View>
          ) : null}

          {canWrite || canDelete ? (
            <View style={styles.actionRow}>
              {canWrite ? (
                <Button
                  label={t('tools.actions.editTool')}
                  disabled={isOffline}
                  onPress={() =>
                    router.push({
                      pathname: '/tools/form',
                      params: { id: String(tool.id) },
                    })
                  }
                  style={styles.flexBtn}
                  testID="tool-edit-button"
                />
              ) : null}
              {canDelete ? (
                <Button
                  label={t('common.delete')}
                  variant="danger"
                  loading={deleteMutation.isPending}
                  disabled={isOffline}
                  onPress={handleDelete}
                  style={styles.flexBtn}
                  testID="tool-delete-button"
                />
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}
    </ScreenScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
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
  errorCard: {
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  heroCard: {
    gap: spacing.xs,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  title: {
    ...typography.heading,
    color: colors.text,
    flexShrink: 1,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  section: {
    gap: spacing.xs,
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
  detailsCard: {
    gap: spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  detailLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  detailValue: {
    ...typography.body,
    color: colors.text,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
  notesBlock: {
    gap: 4,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
});
