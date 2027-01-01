import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { formatFileSize } from '@/features/export/downloadAttachment';
import {
  groupHandoverDocuments,
  type HandoverDocument,
  handoverDocumentKey,
} from '@/features/export/exportHandover';
import { translateError } from '@/i18n/translateError';
import { useFormatter } from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  ErrorState,
  LoadingState,
  radius,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

export interface HandoverDownloadSelection {
  includeCosts: boolean;
  includeNotes: boolean;
  includePhoto: boolean;
  attachmentIds: number[];
  libraryDocumentIds: number[];
}

export interface HandoverContentProps {
  documents: HandoverDocument[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  canViewCosts: boolean;
  canViewNotes: boolean;
  hasPhoto: boolean;
  isOffline: boolean;
  onDownload: (selection: HandoverDownloadSelection) => Promise<void>;
}

export function HandoverContent({
  documents,
  isLoading,
  isError,
  error,
  onRetry,
  canViewCosts,
  canViewNotes,
  hasPhoto,
  isOffline,
  onDownload,
}: HandoverContentProps) {
  const { t } = useTranslation();
  const fmt = useFormatter();

  const [includeCosts, setIncludeCosts] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [includePhoto, setIncludePhoto] = useState(true);
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const groups = useMemo(() => groupHandoverDocuments(documents), [documents]);
  const chosenDocs = useMemo(
    () => documents.filter((d) => selectedKeys.has(handoverDocumentKey(d))),
    [documents, selectedKeys],
  );
  const totalBytes = useMemo(
    () => chosenDocs.reduce((sum, d) => sum + d.size_bytes, 0),
    [chosenDocs],
  );

  const setMany = (list: readonly HandoverDocument[], on: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const doc of list) {
        const key = handoverDocumentKey(doc);
        if (on) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  };

  const handleDownload = async () => {
    if (isOffline || downloading || isLoading || isError) return;
    setDownloadError(null);
    setDownloading(true);
    try {
      const attachmentIds = chosenDocs
        .filter((d) => d.kind === 'attachment')
        .map((d) => d.id);
      const libraryDocumentIds = chosenDocs
        .filter((d) => d.kind === 'library')
        .map((d) => d.id);

      await onDownload({
        includeCosts: canViewCosts && includeCosts,
        includeNotes: canViewNotes && includeNotes,
        includePhoto: hasPhoto && includePhoto,
        attachmentIds,
        libraryDocumentIds,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'SHARING_UNAVAILABLE') {
        setDownloadError(t('write.export.sharingUnavailable'));
      } else {
        setDownloadError(translateError(err));
      }
    } finally {
      setDownloading(false);
    }
  };

  const showOptions = canViewCosts || canViewNotes || hasPhoto;

  return (
    <View style={styles.container}>
      <Text style={styles.hintText}>{t('vehicles.handover.hint')}</Text>

      {isOffline ? (
        <Card style={styles.warningCard}>
          <Text style={styles.warningText}>{t('offline.writeDisabled')}</Text>
        </Card>
      ) : null}

      {downloadError ? (
        <Card style={styles.errorCard} accessibilityRole="alert" testID="handover-error-card">
          <Text style={styles.errorText}>{downloadError}</Text>
        </Card>
      ) : null}

      {showOptions ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('vehicles.handover.options')}</Text>
          <Card style={styles.optionsCard}>
            {canViewCosts ? (
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>{t('vehicles.handover.includeCosts')}</Text>
                <Switch
                  value={includeCosts}
                  onValueChange={setIncludeCosts}
                  disabled={downloading}
                  trackColor={{ false: colors.border, true: colors.accent }}
                  thumbColor={colors.text}
                  accessibilityLabel={t('vehicles.handover.includeCosts')}
                  testID="handover-include-costs-switch"
                />
              </View>
            ) : null}
            {canViewNotes ? (
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>{t('vehicles.handover.includeNotes')}</Text>
                <Switch
                  value={includeNotes}
                  onValueChange={setIncludeNotes}
                  disabled={downloading}
                  trackColor={{ false: colors.border, true: colors.accent }}
                  thumbColor={colors.text}
                  accessibilityLabel={t('vehicles.handover.includeNotes')}
                  testID="handover-include-notes-switch"
                />
              </View>
            ) : null}
            {hasPhoto ? (
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>{t('vehicles.handover.includePhoto')}</Text>
                <Switch
                  value={includePhoto}
                  onValueChange={setIncludePhoto}
                  disabled={downloading}
                  trackColor={{ false: colors.border, true: colors.accent }}
                  thumbColor={colors.text}
                  accessibilityLabel={t('vehicles.handover.includePhoto')}
                  testID="handover-include-photo-switch"
                />
              </View>
            ) : null}
          </Card>
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.documentsHeader}>
          <Text style={styles.sectionTitle}>{t('vehicles.handover.documents')}</Text>
          {documents.length > 0 ? (
            <View style={styles.bulkActions}>
              <Button
                label={t('vehicles.handover.selectAll')}
                variant="ghost"
                disabled={downloading}
                onPress={() => setMany(documents, true)}
                testID="handover-select-all-button"
              />
              <Button
                label={t('vehicles.handover.selectNone')}
                variant="ghost"
                disabled={downloading}
                onPress={() => setMany(documents, false)}
                testID="handover-select-none-button"
              />
            </View>
          ) : null}
        </View>

        {isLoading ? (
          <LoadingState />
        ) : isError ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : documents.length === 0 ? (
          <Card>
            <Text style={styles.hintText}>{t('vehicles.handover.empty')}</Text>
          </Card>
        ) : (
          <View style={styles.groups}>
            {groups.map((group) => {
              const groupLabel = group.labelKey ? t(group.labelKey) : group.key;
              const allSelected = group.documents.every((d) =>
                selectedKeys.has(handoverDocumentKey(d)),
              );
              return (
                <Card key={group.key} style={styles.groupCard}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.groupHeaderRow,
                      pressed && styles.rowPressed,
                    ]}
                    onPress={() => setMany(group.documents, !allSelected)}
                    disabled={downloading}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: allSelected }}
                    accessibilityLabel={groupLabel}
                    testID={`handover-group-${group.key}`}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        allSelected && styles.checkboxChecked,
                      ]}
                    >
                      {allSelected ? <Text style={styles.checkmark}>✓</Text> : null}
                    </View>
                    <Text style={styles.groupTitle}>{groupLabel}</Text>
                  </Pressable>

                  {group.documents.map((doc) => {
                    const key = handoverDocumentKey(doc);
                    const checked = selectedKeys.has(key);
                    const entryMeta = [
                      doc.entry_date ? fmt.date(doc.entry_date) : '',
                      doc.entry_title,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <Pressable
                        key={key}
                        style={({ pressed }) => [
                          styles.docRow,
                          pressed && styles.rowPressed,
                        ]}
                        onPress={() => setMany([doc], !checked)}
                        disabled={downloading}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                        accessibilityLabel={doc.file_name}
                        testID={`handover-doc-${doc.kind}-${doc.id}`}
                      >
                        <View
                          style={[
                            styles.checkbox,
                            checked && styles.checkboxChecked,
                          ]}
                        >
                          {checked ? <Text style={styles.checkmark}>✓</Text> : null}
                        </View>
                        <View style={styles.docInfo}>
                          <Text style={styles.docName} numberOfLines={1}>
                            {doc.file_name}
                          </Text>
                          {entryMeta ? (
                            <Text style={styles.docMeta} numberOfLines={1}>
                              {entryMeta}
                            </Text>
                          ) : null}
                        </View>
                        <Text style={styles.docSize}>
                          {formatFileSize(doc.size_bytes)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </Card>
              );
            })}
          </View>
        )}

        {!isLoading && !isError && documents.length > 0 ? (
          <Text style={styles.selectionSummary} testID="handover-selection-summary">
            {chosenDocs.length === 0
              ? t('vehicles.handover.selectionNone')
              : t('vehicles.handover.selection', {
                  count: chosenDocs.length,
                  size: formatFileSize(totalBytes),
                })}
          </Text>
        ) : null}
      </View>

      <Button
        label={
          downloading ? t('write.export.exporting') : t('vehicles.handover.download')
        }
        loading={downloading}
        disabled={isOffline || isLoading || isError || downloading}
        onPress={() => void handleDownload()}
        testID="handover-download-button"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  hintText: {
    ...typography.body,
    color: colors.textSecondary,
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
  optionsCard: {
    gap: spacing.xs,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: touchTarget.min,
    gap: spacing.md,
  },
  toggleLabel: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  documentsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  bulkActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  groups: {
    gap: spacing.md,
  },
  groupCard: {
    padding: 0,
    overflow: 'hidden',
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  groupTitle: {
    ...typography.bodyStrong,
    color: colors.text,
    flex: 1,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  rowPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  checkmark: {
    color: colors.accentText,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 16,
  },
  docInfo: {
    flex: 1,
    gap: 2,
  },
  docName: {
    ...typography.body,
    color: colors.text,
  },
  docMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  docSize: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  selectionSummary: {
    ...typography.body,
    color: colors.textSecondary,
  },
  warningCard: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.warning,
  },
  warningText: {
    ...typography.body,
    color: colors.warning,
  },
  errorCard: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
});
