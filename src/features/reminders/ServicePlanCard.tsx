import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { canSeeArea, useAuth } from '@/auth';
import { useServiceCategories, useServicePlan } from '@/features/read/hooks';
import { categoryName, reminderStateLabel, reminderStateTone } from '@/features/read/labels';
import type { DistanceUnit } from '@/lib/units';
import { useFormatter } from '@/lib/useFormatter';
import { Badge, Card, colors, spacing, touchTarget, typography } from '@/theme';

import {
  formatPlanInterval,
  formatPlanLastDone,
  formatPlanParts,
  formatPlanRemaining,
} from './servicePlanHelpers';

export interface ServicePlanCardProps {
  vehicleId: number;
  unit: DistanceUnit;
}

/**
 * Expandable Service Plan card on the vehicle's Reminders screen (API level 22+,
 * with planned parts on 25+ and last_done / next_due at a glance on 30+).
 */
export function ServicePlanCard({ vehicleId, unit }: ServicePlanCardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const fmt = useFormatter();

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const supported = apiVersion >= 22;
  const showServiceLogs = canSeeArea(user, 'service_logs.view');

  const planQuery = useServicePlan(vehicleId, supported);
  const categoriesQuery = useServiceCategories();
  const [expanded, setExpanded] = useState(false);

  if (!supported || planQuery.isError) return null;
  if (planQuery.isPending && !planQuery.data) return null;

  const items = planQuery.data ?? [];
  const count = items.length;

  return (
    <Card style={styles.card} testID="service-plan-card">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={
          expanded ? t('reminders.plan.hide') : t('reminders.plan.show')
        }
        disabled={count === 0}
        onPress={() => setExpanded((prev) => !prev)}
        style={({ pressed }) => [styles.header, pressed && count > 0 && styles.pressed]}
        testID="service-plan-toggle"
      >
        <Ionicons name="clipboard-outline" size={20} color={colors.textSecondary} />
        <View style={styles.headerText}>
          <Text style={styles.title}>{t('reminders.plan.title')}</Text>
          <Text style={styles.subtitle}>
            {count === 0
              ? t('reminders.plan.empty')
              : t('reminders.plan.count', { count })}
          </Text>
        </View>
        {count > 0 ? (
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={colors.textSecondary}
          />
        ) : null}
      </Pressable>

      {count > 0 && expanded ? (
        <View style={styles.list} testID="service-plan-items">
          {items.map((item) => {
            const catTitle = categoryName(item.service_category_id, categoriesQuery.data, t);
            const interval = formatPlanInterval(item, fmt, unit, t);
            const partsLine = formatPlanParts(item.parts, fmt);
            const hasAtAGlance = apiVersion >= 30 || item.last_done !== undefined || item.next_due !== undefined;
            const lastDoneLine = hasAtAGlance
              ? formatPlanLastDone(item.last_done, fmt, unit, t)
              : null;
            const nextDue = item.next_due ?? null;
            const remainingLine = nextDue
              ? formatPlanRemaining(nextDue, fmt, unit, t)
              : null;
            const flagged =
              nextDue && (nextDue.state === 'due_soon' || nextDue.state === 'overdue');
            const canOpenLastDone = showServiceLogs && item.last_done != null;

            return (
              <View key={item.id} style={styles.itemRow} testID={`service-plan-item-${item.id}`}>
                <View style={styles.itemHeader}>
                  <Text style={styles.itemTitle}>{catTitle}</Text>
                  {flagged && nextDue ? (
                    <Badge
                      label={reminderStateLabel(nextDue.state, false, t)}
                      tone={reminderStateTone(nextDue.state, false)}
                    />
                  ) : null}
                </View>

                {interval ? <Text style={styles.itemMeta}>{interval}</Text> : null}

                {lastDoneLine ? (
                  canOpenLastDone && item.last_done ? (
                    <Pressable
                      accessibilityRole="link"
                      onPress={() =>
                        router.push({
                          pathname: '/service-logs/[id]',
                          params: { id: String(item.last_done!.service_log_id) },
                        })
                      }
                      style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
                      testID={`service-plan-last-done-${item.id}`}
                    >
                      <Text style={styles.linkText}>{lastDoneLine}</Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.accent} />
                    </Pressable>
                  ) : (
                    <Text style={styles.itemMeta}>{lastDoneLine}</Text>
                  )
                ) : null}

                {remainingLine ? (
                  <Text style={styles.remainingText}>{remainingLine}</Text>
                ) : null}

                {partsLine ? <Text style={styles.partsText}>{partsLine}</Text> : null}
                {item.note ? <Text style={styles.noteText}>{item.note}</Text> : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 0,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  list: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  itemRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: 3,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemTitle: {
    ...typography.bodyStrong,
    color: colors.text,
    flex: 1,
  },
  itemMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: 2,
  },
  linkText: {
    ...typography.caption,
    color: colors.accent,
    fontWeight: '600',
  },
  remainingText: {
    ...typography.caption,
    color: colors.text,
  },
  partsText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  noteText: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
