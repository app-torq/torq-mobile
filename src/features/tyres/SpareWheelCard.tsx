import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  spareWheelKindLabel,
  spareWheelLocationLabel,
  spareWheelTypeLabel,
  type TyreSpareWheel,
} from '@/features/tyres/helpers';
import type { Formatter } from '@/lib/format';
import type { DistanceUnit } from '@/lib/units';
import { Badge, Button, Card, colors, RichText, spacing, typography } from '@/theme';

export interface SpareWheelCardProps {
  spareWheel: TyreSpareWheel | null;
  distanceUnit: DistanceUnit;
  fmt: Formatter;
  showCosts: boolean;
  showNotes: boolean;
  canWrite: boolean;
  canDelete: boolean;
  isOffline: boolean;
  isDeleting?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export function SpareWheelCard({
  spareWheel,
  distanceUnit,
  fmt,
  showCosts,
  showNotes,
  canWrite,
  canDelete,
  isOffline,
  isDeleting = false,
  onEdit,
  onDelete,
}: SpareWheelCardProps) {
  const { t } = useTranslation();

  if (spareWheel === null) {
    return (
      <View style={styles.section} testID="spare-wheel-section">
        <Text style={styles.sectionTitle}>{t('tyres.spare.title')}</Text>
        <Card style={styles.card}>
          <Text style={styles.emptyText}>{t('tyres.spare.empty')}</Text>
          {canWrite ? (
            <Button
              label={t('tyres.spare.add')}
              variant="secondary"
              disabled={isOffline}
              onPress={onEdit}
              testID="spare-wheel-add-button"
            />
          ) : null}
        </Card>
      </View>
    );
  }

  const hasTyre = spareWheel.kind !== 'none';
  const brandModel = [spareWheel.brand, spareWheel.model].filter(Boolean).join(' ');
  const wheelText = [
    spareWheel.wheel_type ? spareWheelTypeLabel(spareWheel.wheel_type, t) : null,
    spareWheel.wheel_size || null,
  ]
    .filter(Boolean)
    .join(' ');

  const subtitleParts = hasTyre
    ? [brandModel || null, spareWheel.size || null].filter(Boolean)
    : [];

  const tyreDetails = hasTyre
    ? [
        spareWheel.dot ? `DOT ${spareWheel.dot}` : null,
        spareWheel.tread_mm !== null
          ? `${t('tyres.spare.fields.tread')}: ${fmt.lengthRange(spareWheel.tread_mm, null, 'sag')}`
          : null,
        wheelText ? `${t('tyres.spare.fields.wheel')}: ${wheelText}` : null,
        spareWheel.location
          ? `${t('tyres.spare.fields.location')}: ${spareWheelLocationLabel(spareWheel.location, t)}`
          : null,
        spareWheel.pressure_bar !== null
          ? `${t('tyres.spare.fields.pressure')}: ${fmt.pressure(spareWheel.pressure_bar)}`
          : null,
      ].filter(Boolean)
    : [];

  const metaDetails = [
    spareWheel.purchase_date
      ? `${t('tyres.fields.purchaseDate')}: ${fmt.date(spareWheel.purchase_date)}`
      : null,
    showCosts && spareWheel.purchase_cost_cents !== null
      ? `${t('tyres.spare.fields.purchaseCost')}: ${fmt.money(spareWheel.purchase_cost_cents)}`
      : null,
    spareWheel.last_checked_on
      ? `${t('tyres.spare.fields.lastChecked')}: ${fmt.date(spareWheel.last_checked_on)}`
      : null,
  ].filter(Boolean);

  return (
    <View style={styles.section} testID="spare-wheel-section">
      <Text style={styles.sectionTitle}>{t('tyres.spare.title')}</Text>
      <Card style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.title}>
            {hasTyre ? spareWheelKindLabel(spareWheel.kind, t) : t('tyres.spare.noneLine')}
          </Text>
          {spareWheel.kind === 'space_saver' && spareWheel.max_speed_kmh !== null ? (
            <Badge
              label={t('tyres.spare.maxSpeedValue', {
                speed: fmt.speed(spareWheel.max_speed_kmh, distanceUnit),
              })}
              tone="warning"
            />
          ) : null}
        </View>

        {subtitleParts.length > 0 ? (
          <Text style={styles.subtitle}>{subtitleParts.join(' · ')}</Text>
        ) : null}

        {tyreDetails.length > 0 ? (
          <Text style={styles.meta}>{tyreDetails.join(' · ')}</Text>
        ) : null}

        {metaDetails.length > 0 ? (
          <Text style={styles.meta}>{metaDetails.join(' · ')}</Text>
        ) : null}

        {showNotes && spareWheel.notes ? (
          <RichText text={spareWheel.notes} style={styles.notes} />
        ) : null}

        {canWrite || canDelete ? (
          <View style={styles.actions}>
            {canWrite ? (
              <Button
                label={t('tyres.spare.edit')}
                variant="secondary"
                disabled={isOffline || isDeleting}
                onPress={onEdit}
                style={styles.actionBtn}
                testID="spare-wheel-edit-button"
              />
            ) : null}
            {canDelete ? (
              <Button
                label={t('common.delete')}
                variant="danger"
                loading={isDeleting}
                disabled={isOffline || isDeleting}
                onPress={onDelete}
                style={styles.actionBtn}
                testID="spare-wheel-delete-button"
              />
            ) : null}
          </View>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: {
    gap: spacing.xs,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  title: {
    ...typography.bodyStrong,
    color: colors.text,
    flex: 1,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  notes: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  actionBtn: {
    flex: 1,
    minWidth: 120,
  },
});
