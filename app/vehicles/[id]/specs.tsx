import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { canSeeArea, useAuth } from '@/auth';
import {
  downloadAndShareAttachment,
  formatFileSize,
  isInlineImageMime,
  isZipAttachment,
} from '@/features/export/downloadAttachment';
import { useVehicle, useVehicleSpecs } from '@/features/read/hooks';
import { useFormatter } from '@/lib/useFormatter';
import {
  AuthenticatedImage,
  Card,
  colors,
  EmptyState,
  ErrorState,
  ListRow,
  LoadingState,
  OfflineBanner,
  radius,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

interface SpecRowItem {
  key: string;
  label: string;
  value: string;
  sourceName?: string;
  sourceUrl?: string;
}

export default function VehicleSpecsScreen() {
  const { t } = useTranslation();
  const { user, serverUrl, token, userAgent } = useAuth();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const vehicleQuery = useVehicle(vehicleId);
  const specsQuery = useVehicleSpecs(vehicleId);
  const showAttachments = canSeeArea(user, 'attachments.view');

  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleDownloadAttachment = async (att: {
    id: number;
    url: string;
    original_name: string;
    mime_type: string;
  }) => {
    if (!serverUrl || !token || downloadingId !== null) return;
    setDownloadError(null);
    setDownloadingId(att.id);
    try {
      await downloadAndShareAttachment({
        serverUrl,
        token,
        userAgent,
        path: att.url,
        attachmentId: att.id,
        originalName: att.original_name,
        mimeType: att.mime_type,
      });
    } catch {
      setDownloadError(t('specs.downloadFailed'));
    } finally {
      setDownloadingId(null);
    }
  };

  if (specsQuery.isPending && !specsQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('specs.title') }} />
        <LoadingState />
      </View>
    );
  }

  const specs = specsQuery.data?.specs;
  const entries = specsQuery.data?.entries ?? [];
  const meta = specs?.meta ?? {};

  const withMeta = (
    key: string,
    label: string,
    value: string | null,
    metaKey: string,
  ): SpecRowItem | null => {
    if (!value) return null;
    const m = meta[metaKey];
    return {
      key,
      label,
      value,
      sourceName: m?.source_name,
      sourceUrl: m?.source_url,
    };
  };

  const fluidRows: SpecRowItem[] = [];
  const chassisRows: SpecRowItem[] = [];
  const partsRows: SpecRowItem[] = [];
  const motoRows: SpecRowItem[] = [];

  if (specs) {
    const pushIf = (arr: SpecRowItem[], item: SpecRowItem | null) => {
      if (item) arr.push(item);
    };

    const oilVal = [
      specs.engine_oil_viscosity,
      specs.engine_oil_spec,
      specs.engine_oil_capacity_ml !== null ? fmt.volume(specs.engine_oil_capacity_ml) : null,
    ]
      .filter(Boolean)
      .join(' · ');
    pushIf(fluidRows, withMeta('oil', t('specs.engineOil'), oilVal || null, 'engine_oil_capacity_ml'));

    const coolantVal = [
      specs.coolant_spec,
      specs.coolant_capacity_ml !== null ? fmt.volume(specs.coolant_capacity_ml) : null,
    ]
      .filter(Boolean)
      .join(' · ');
    pushIf(fluidRows, withMeta('coolant', t('specs.coolant'), coolantVal || null, 'coolant_capacity_ml'));

    const brakeVal = [
      specs.brake_fluid_spec,
      specs.brake_fluid_capacity_ml !== null ? fmt.volume(specs.brake_fluid_capacity_ml) : null,
    ]
      .filter(Boolean)
      .join(' · ');
    pushIf(fluidRows, withMeta('brake', t('specs.brakeFluid'), brakeVal || null, 'brake_fluid_capacity_ml'));

    const transVal = [
      specs.transmission_fluid_spec,
      specs.transmission_fluid_capacity_ml !== null
        ? fmt.volume(specs.transmission_fluid_capacity_ml)
        : null,
    ]
      .filter(Boolean)
      .join(' · ');
    pushIf(
      fluidRows,
      withMeta('trans', t('specs.transmissionFluid'), transVal || null, 'transmission_fluid_capacity_ml'),
    );

    const diffVal = [
      specs.differential_fluid_spec,
      specs.differential_fluid_capacity_ml !== null
        ? fmt.volume(specs.differential_fluid_capacity_ml)
        : null,
    ]
      .filter(Boolean)
      .join(' · ');
    pushIf(
      fluidRows,
      withMeta('diff', t('specs.differentialFluid'), diffVal || null, 'differential_fluid_capacity_ml'),
    );

    if (specs.wheel_lug_torque_nm !== null) {
      pushIf(
        chassisRows,
        withMeta(
          'lug',
          t('specs.wheelLugTorque'),
          fmt.torque(specs.wheel_lug_torque_nm),
          'wheel_lug_torque_nm',
        ),
      );
    }
    if (specs.tire_pressure_front_bar !== null) {
      const frontStr =
        specs.tire_pressure_front_max_bar !== null
          ? `${fmt.pressure(specs.tire_pressure_front_bar)} – ${fmt.pressure(specs.tire_pressure_front_max_bar)}`
          : fmt.pressure(specs.tire_pressure_front_bar);
      pushIf(
        chassisRows,
        withMeta('tp_f', t('specs.tirePressureFront'), frontStr, 'tire_pressure_front_bar'),
      );
    }
    if (specs.tire_pressure_rear_bar !== null) {
      const rearStr =
        specs.tire_pressure_rear_max_bar !== null
          ? `${fmt.pressure(specs.tire_pressure_rear_bar)} – ${fmt.pressure(specs.tire_pressure_rear_max_bar)}`
          : fmt.pressure(specs.tire_pressure_rear_bar);
      pushIf(
        chassisRows,
        withMeta('tp_r', t('specs.tirePressureRear'), rearStr, 'tire_pressure_rear_bar'),
      );
    }

    if (specs.parts) {
      pushIf(
        partsRows,
        withMeta(
          'oil_filter',
          t('specs.oilFilter'),
          specs.parts.oil_filter_part_number || null,
          'oil_filter_part_number',
        ),
      );
      const plugs = [
        specs.parts.spark_plug_type,
        specs.parts.spark_plug_count ? `×${specs.parts.spark_plug_count}` : null,
        specs.parts.spark_plug_gap_min_mm !== null
          ? fmt.lengthRange(
              specs.parts.spark_plug_gap_min_mm,
              specs.parts.spark_plug_gap_max_mm,
              'fine',
            )
          : null,
      ]
        .filter(Boolean)
        .join(' · ');
      pushIf(
        partsRows,
        withMeta('spark_plugs', t('specs.sparkPlugs'), plugs || null, 'spark_plug_type'),
      );
      pushIf(
        partsRows,
        withMeta(
          'tire_f',
          t('specs.tireSizeFront'),
          specs.parts.tire_size_front || null,
          'tire_size_front',
        ),
      );
      pushIf(
        partsRows,
        withMeta(
          'tire_r',
          t('specs.tireSizeRear'),
          specs.parts.tire_size_rear || null,
          'tire_size_rear',
        ),
      );
    }

    const m = specs.motorcycle;
    if (m && (vehicleQuery.data?.vehicle_type === 'motorcycle' || m.final_drive || m.chain_size || m.fork_oil_capacity_ml !== null)) {
      pushIf(motoRows, withMeta('final_drive', t('specs.finalDrive'), m.final_drive, 'final_drive'));
      pushIf(motoRows, withMeta('chain_size', t('specs.chainSize'), m.chain_size || null, 'chain_size'));
      pushIf(
        motoRows,
        withMeta('chain_links', t('specs.chainLinks'), m.chain_links !== null ? String(m.chain_links) : null, 'chain_links'),
      );
      if (m.sprocket_front_teeth !== null || m.sprocket_rear_teeth !== null) {
        pushIf(
          motoRows,
          withMeta(
            'sprockets',
            t('specs.sprockets'),
            `${m.sprocket_front_teeth ?? '—'} / ${m.sprocket_rear_teeth ?? '—'}`,
            'sprocket_front_teeth',
          ),
        );
      }
      const forkVal = [
        m.fork_oil_spec,
        m.fork_oil_capacity_ml !== null ? fmt.volume(m.fork_oil_capacity_ml) : null,
      ]
        .filter(Boolean)
        .join(' · ');
      pushIf(motoRows, withMeta('fork', t('specs.forkOil'), forkVal || null, 'fork_oil_capacity_ml'));

      if (m.valve_clearance_intake_min_mm !== null) {
        const intake = fmt.lengthRange(
          m.valve_clearance_intake_min_mm,
          m.valve_clearance_intake_max_mm,
          'fine',
        );
        pushIf(motoRows, withMeta('valve_in', t('specs.valveIntake'), intake, 'valve_clearance_intake_min_mm'));
      }
      if (m.valve_clearance_exhaust_min_mm !== null) {
        const exhaust = fmt.lengthRange(
          m.valve_clearance_exhaust_min_mm,
          m.valve_clearance_exhaust_max_mm,
          'fine',
        );
        pushIf(motoRows, withMeta('valve_ex', t('specs.valveExhaust'), exhaust, 'valve_clearance_exhaust_min_mm'));
      }
    }
  }

  const hasAny =
    fluidRows.length > 0 ||
    chassisRows.length > 0 ||
    partsRows.length > 0 ||
    motoRows.length > 0 ||
    entries.length > 0;

  const renderSection = (title: string, rows: SpecRowItem[]) => {
    if (rows.length === 0) return null;
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Card style={styles.listCard}>
          {rows.map((r) => (
            <View key={r.key} style={styles.specItem}>
              <ListRow title={r.label} subtitle={r.value} />
              {r.sourceUrl ? (
                <Pressable
                  onPress={() => void Linking.openURL(r.sourceUrl!)}
                  accessibilityRole="link"
                  style={styles.sourceLink}
                >
                  <Text style={styles.sourceText}>
                    {t('specs.source', { name: r.sourceName || r.sourceUrl })}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </Card>
      </View>
    );
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={specsQuery.isRefetching}
          onRefresh={() => void specsQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: t('specs.title') }} />
      <OfflineBanner onRetry={() => void specsQuery.refetch()} />

      {specsQuery.isError && !specsQuery.data ? (
        <ErrorState error={specsQuery.error} onRetry={() => void specsQuery.refetch()} />
      ) : null}

      {specsQuery.data ? (
        !hasAny ? (
          <EmptyState
            title={t('specs.emptyTitle')}
            subtitle={t('specs.emptySubtitle')}
          />
        ) : (
          <>
            {renderSection(t('specs.fluidsSection'), fluidRows)}
            {renderSection(t('specs.chassisSection'), chassisRows)}
            {renderSection(t('specs.partsSection'), partsRows)}
            {renderSection(t('specs.motorcycleSection'), motoRows)}

            {entries.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('specs.customSection')}</Text>
                {downloadError ? (
                  <Text style={styles.downloadError} accessibilityRole="alert">
                    {downloadError}
                  </Text>
                ) : null}
                <View style={styles.customList}>
                  {entries.map((entry) => {
                    const imageAttachments = showAttachments
                      ? entry.attachments.filter((a) => isInlineImageMime(a.mime_type))
                      : [];
                    const fileAttachments = showAttachments
                      ? entry.attachments.filter((a) => !isInlineImageMime(a.mime_type))
                      : [];

                    return (
                      <Card key={entry.id} style={styles.customCard}>
                        <Text style={styles.customLabel}>{entry.label}</Text>
                        <Text style={styles.customValue}>{entry.value}</Text>
                        {imageAttachments.length > 0 ? (
                          <View style={styles.photoRow}>
                            {imageAttachments.map((att) => (
                              <AuthenticatedImage
                                key={att.id}
                                path={att.url}
                                style={styles.photo}
                                accessibilityLabel={att.caption || entry.label}
                              />
                            ))}
                          </View>
                        ) : null}
                        {fileAttachments.length > 0 ? (
                          <View style={styles.fileList}>
                            {fileAttachments.map((att) => {
                              const isZip = isZipAttachment(att.mime_type, att.original_name);
                              const displayName = att.original_name || att.caption || entry.label;
                              const isBusy = downloadingId === att.id;
                              const metaLine = [
                                att.caption && att.caption !== displayName ? att.caption : null,
                                att.size_bytes > 0 ? formatFileSize(att.size_bytes) : null,
                              ]
                                .filter(Boolean)
                                .join(' · ');

                              return (
                                <Pressable
                                  key={att.id}
                                  onPress={() => void handleDownloadAttachment(att)}
                                  disabled={downloadingId !== null}
                                  accessibilityRole="button"
                                  accessibilityLabel={t('specs.downloadAttachment', {
                                    name: displayName,
                                  })}
                                  style={({ pressed }) => [
                                    styles.fileRow,
                                    pressed && styles.fileRowPressed,
                                  ]}
                                >
                                  <Ionicons
                                    name={isZip ? 'archive-outline' : 'document-outline'}
                                    size={22}
                                    color={colors.accent}
                                  />
                                  <View style={styles.fileInfo}>
                                    <Text style={styles.fileName} numberOfLines={1}>
                                      {displayName}
                                    </Text>
                                    {metaLine ? (
                                      <Text style={styles.fileMeta} numberOfLines={1}>
                                        {metaLine}
                                      </Text>
                                    ) : null}
                                  </View>
                                  {isBusy ? (
                                    <ActivityIndicator size="small" color={colors.accent} />
                                  ) : (
                                    <Ionicons
                                      name="download-outline"
                                      size={20}
                                      color={colors.textSecondary}
                                    />
                                  )}
                                </Pressable>
                              );
                            })}
                          </View>
                        ) : null}
                      </Card>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        )
      ) : null}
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
    gap: spacing.xl,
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
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  specItem: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  sourceLink: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sourceText: {
    ...typography.caption,
    color: colors.info,
  },
  customList: {
    gap: spacing.md,
  },
  customCard: {
    gap: spacing.xs,
  },
  customLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  customValue: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  photoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  photo: {
    width: 96,
    height: 96,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
  fileList: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  fileRow: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  fileRowPressed: {
    opacity: 0.75,
  },
  fileInfo: {
    flex: 1,
    gap: 2,
  },
  fileName: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  fileMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  downloadError: {
    ...typography.caption,
    color: colors.danger,
  },
});
