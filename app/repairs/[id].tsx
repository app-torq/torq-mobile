import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { canSeeArea, useAuth } from '@/auth';
import { useRepair, useVehicle } from '@/features/read/hooks';
import {
  partStatusLabel,
  partStatusTone,
  repairStatusLabel,
  repairStatusTone,
} from '@/features/read/labels';
import { useFormatter, vehicleTitle } from '@/lib/useFormatter';
import {
  AuthenticatedImage,
  Badge,
  Card,
  colors,
  ErrorState,
  ListRow,
  LoadingState,
  OfflineBanner,
  radius,
  spacing,
  typography,
} from '@/theme';

export default function RepairDetailScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const repairId = Number(params.id);

  const repairQuery = useRepair(repairId);
  const rep = repairQuery.data;
  const vehicleQuery = useVehicle(rep?.vehicle_id ?? Number.NaN);
  const showAttachments = canSeeArea(user, 'attachments.view');

  if (repairQuery.isPending && !rep) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('repairs.title') }} />
        <LoadingState />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={repairQuery.isRefetching}
          onRefresh={() => void repairQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: rep?.title ?? t('repairs.title') }} />
      <OfflineBanner onRetry={() => void repairQuery.refetch()} />

      {repairQuery.isError && !rep ? (
        <ErrorState error={repairQuery.error} onRetry={() => void repairQuery.refetch()} />
      ) : null}

      {rep ? (
        <>
          <Card style={styles.heroCard}>
            <View style={styles.heroHeader}>
              <Text style={styles.title}>{rep.title}</Text>
              <Badge
                label={repairStatusLabel(rep.status, t)}
                tone={repairStatusTone(rep.status)}
              />
            </View>
            {vehicleQuery.data ? (
              <Text style={styles.subtitle}>{vehicleTitle(vehicleQuery.data)}</Text>
            ) : null}
            <View style={styles.metaRow}>
              {rep.parts_total_cents > 0 ? (
                <Text style={styles.metaText}>
                  {t('repairs.partsTotal')}: {fmt.money(rep.parts_total_cents)}
                </Text>
              ) : null}
              {rep.total_minutes > 0 ? (
                <Text style={styles.metaText}>
                  {t('repairs.timeLogged')}: {fmt.duration(rep.total_minutes)}
                </Text>
              ) : null}
            </View>
            {rep.fault_codes.length > 0 ? (
              <View style={styles.tagRow}>
                {rep.fault_codes.map((code) => (
                  <Badge key={code} label={code} tone="danger" />
                ))}
              </View>
            ) : null}
            {rep.tags.length > 0 ? (
              <View style={styles.tagRow}>
                {rep.tags.map((tag) => (
                  <Badge key={tag} label={tag} tone="neutral" />
                ))}
              </View>
            ) : null}
          </Card>

          {rep.symptom || rep.root_cause || rep.special_tools || rep.procedure_notes ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('repairs.detailsSection')}</Text>
              <Card style={styles.detailsCard}>
                {rep.symptom ? (
                  <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>{t('repairs.symptom')}</Text>
                    <Text style={styles.body}>{rep.symptom}</Text>
                  </View>
                ) : null}
                {rep.root_cause ? (
                  <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>{t('repairs.rootCause')}</Text>
                    <Text style={styles.body}>{rep.root_cause}</Text>
                  </View>
                ) : null}
                {rep.special_tools ? (
                  <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>{t('repairs.specialTools')}</Text>
                    <Text style={styles.body}>{rep.special_tools}</Text>
                  </View>
                ) : null}
                {rep.procedure_notes ? (
                  <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>{t('repairs.procedureNotes')}</Text>
                    <Text style={styles.body}>{rep.procedure_notes}</Text>
                  </View>
                ) : null}
              </Card>
            </View>
          ) : null}

          {rep.torque_specs.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('repairs.torqueSpecsSection')}</Text>
              <Card style={styles.listCard}>
                {rep.torque_specs.map((ts, idx) => (
                  <ListRow
                    key={`${ts.label}-${idx}`}
                    title={ts.label}
                    subtitle={ts.note || undefined}
                    trailing={<Badge label={fmt.torque(ts.value_nm)} tone="info" />}
                  />
                ))}
              </Card>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('repairs.partsSection')}</Text>
            {rep.parts.length === 0 ? (
              <Card>
                <Text style={styles.subtitle}>{t('repairs.noParts')}</Text>
              </Card>
            ) : (
              <Card style={styles.listCard}>
                {rep.parts.map((part) => {
                  const sub = [
                    part.quantity > 1 ? `×${part.quantity}` : null,
                    part.oem_part_number || null,
                    part.aftermarket_brand || null,
                    part.line_total_cents > 0 ? fmt.money(part.line_total_cents) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <ListRow
                      key={part.id}
                      title={part.name}
                      subtitle={sub || undefined}
                      trailing={
                        <Badge
                          label={partStatusLabel(part.status, t)}
                          tone={partStatusTone(part.status)}
                        />
                      }
                    />
                  );
                })}
              </Card>
            )}
          </View>

          {rep.work_log.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('repairs.workLogSection')}</Text>
              <Card style={styles.listCard}>
                {rep.work_log.map((entry) => (
                  <ListRow
                    key={entry.id}
                    title={fmt.date(entry.logged_on)}
                    subtitle={entry.note || undefined}
                    trailing={
                      entry.duration_minutes ? (
                        <Badge label={fmt.duration(entry.duration_minutes)} tone="neutral" />
                      ) : undefined
                    }
                  />
                ))}
              </Card>
            </View>
          ) : null}

          {showAttachments && rep.attachments.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('repairs.attachmentsSection')}</Text>
              <View style={styles.photoRow}>
                {rep.attachments
                  .filter((a) => a.mime_type.startsWith('image/'))
                  .map((att) => (
                    <AuthenticatedImage
                      key={att.id}
                      path={att.url}
                      style={styles.photo}
                      accessibilityLabel={att.caption || att.original_name}
                    />
                  ))}
              </View>
            </View>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
  },
  heroCard: {
    gap: spacing.sm,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
    color: colors.text,
    flex: 1,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  detailsCard: {
    gap: spacing.md,
  },
  detailBlock: {
    gap: 2,
  },
  detailLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  photoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photo: {
    width: 108,
    height: 108,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
});
