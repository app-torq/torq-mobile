import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { hasUserPermission, useAuth } from '@/auth';
import { formatFileSize } from '@/features/export/downloadAttachment';
import { downloadAndShareLibraryPdf } from '@/features/library/downloadLibraryPdf';
import {
  documentSourceLabel,
  documentStatusLabel,
  documentStatusTone,
  type LibraryBookmark,
  pageTextSourceLabel,
  writableLibraryVehicles,
} from '@/features/library/helpers';
import {
  useLibraryBookmarks,
  useLibraryDocument,
  useLibraryPage,
  useLibraryPages,
  useLibrarySearch,
} from '@/features/library/hooks';
import {
  useCreateLibraryBookmark,
  useDeleteLibraryBookmark,
  useDeleteLibraryDocument,
  useReindexLibraryDocument,
  useUpdateLibraryBookmark,
  useUpdateLibraryDocument,
  useUpdateLibraryPageCaption,
} from '@/features/library/mutations';
import { useVehicles } from '@/features/read/hooks';
import { translateError, translateErrorCode } from '@/i18n/translateError';
import { useFormatter, vehicleTitle } from '@/lib/useFormatter';
import {
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  OfflineBanner,
  radius,
  RichText,
  ScreenScrollView,
  SelectModal,
  spacing,
  touchTarget,
  type SelectOption,
  typography,
} from '@/theme';

type DetailTab = 'pages' | 'bookmarks' | 'search';
const GENERAL_OPTION_VALUE = '__general__';
const SEARCH_DEBOUNCE_MS = 300;
const CAPTION_MAX_LENGTH = 500;

export default function LibraryDocumentDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; page?: string }>();
  const documentId = Number(params.id);
  const initialPage = params.page ? Math.max(1, Number(params.page) || 1) : 1;

  const { user, serverUrl, token, userAgent, instance } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();

  const docQuery = useLibraryDocument(documentId);
  const doc = docQuery.data;
  const vehiclesQuery = useVehicles();
  const vehicles = useMemo(() => vehiclesQuery.data ?? [], [vehiclesQuery.data]);

  const [activeTab, setActiveTab] = useState<DetailTab>('pages');
  const [selectedPage, setSelectedPage] = useState<number>(initialPage);
  const [actionError, setActionError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Edit document metadata state
  const [editingDoc, setEditingDoc] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editScope, setEditScope] = useState<string>(GENERAL_OPTION_VALUE);

  // Caption edit state
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');

  // Bookmark form state
  const [bookmarkPageInput, setBookmarkPageInput] = useState(String(initialPage));
  const [bookmarkLabelInput, setBookmarkLabelInput] = useState('');
  const [editingBookmarkId, setEditingBookmarkId] = useState<number | null>(null);
  const [editingBookmarkLabel, setEditingBookmarkLabel] = useState('');

  // In-document search state
  const [rawSearch, setRawSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(rawSearch.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [rawSearch]);

  const currentPage =
    doc && doc.page_count > 0 ? Math.min(selectedPage, doc.page_count) : selectedPage;

  const hasPages = Boolean(doc && doc.page_count > 0);
  const pagesQuery = useLibraryPages(documentId, hasPages);
  const pageTextQuery = useLibraryPage(
    documentId,
    currentPage,
    hasPages && activeTab === 'pages',
  );
  const bookmarksQuery = useLibraryBookmarks(documentId, Boolean(doc));
  const docSearchQuery = useLibrarySearch(debouncedSearch, {
    documentIds: Number.isFinite(documentId) ? [documentId] : undefined,
    enabled: !isOffline && activeTab === 'search' && debouncedSearch.length >= 2,
  });

  const updateDocMutation = useUpdateLibraryDocument();
  const deleteDocMutation = useDeleteLibraryDocument();
  const reindexMutation = useReindexLibraryDocument();
  const updateCaptionMutation = useUpdateLibraryPageCaption();
  const createBookmarkMutation = useCreateLibraryBookmark();
  const updateBookmarkMutation = useUpdateLibraryBookmark();
  const deleteBookmarkMutation = useDeleteLibraryBookmark();

  const vehicleName = useMemo(() => {
    if (!doc) return '';
    if (doc.vehicle_id === null) return t('library.allVehicles');
    const found = vehicles.find((v) => v.id === doc.vehicle_id);
    return found ? vehicleTitle(found) : `#${doc.vehicle_id}`;
  }, [doc, vehicles, t]);

  const editScopeOptions: SelectOption<string>[] = useMemo(() => {
    const opts: SelectOption<string>[] = [];
    if (hasUserPermission(user, 'library.manage') || doc?.vehicle_id === null) {
      opts.push({ value: GENERAL_OPTION_VALUE, label: t('library.allVehicles') });
    }
    for (const v of writableLibraryVehicles(user, vehicles)) {
      opts.push({ value: String(v.id), label: vehicleTitle(v) });
    }
    if (
      doc?.vehicle_id !== null &&
      doc?.vehicle_id !== undefined &&
      !opts.some((o) => o.value === String(doc.vehicle_id))
    ) {
      opts.push({ value: String(doc.vehicle_id), label: vehicleName });
    }
    return opts;
  }, [user, vehicles, doc, vehicleName, t]);

  const pageOptions: SelectOption<string>[] = useMemo(() => {
    const items = pagesQuery.data ?? [];
    if (items.length > 0) {
      return items.map((p) => ({
        value: String(p.page),
        label: p.caption
          ? `${t('library.viewer.pageLabel', { page: p.page })} · ${p.caption}`
          : t('library.viewer.pageLabel', { page: p.page }),
      }));
    }
    const count = doc?.page_count ?? 0;
    return Array.from({ length: count }, (_, idx) => ({
      value: String(idx + 1),
      label: t('library.viewer.pageLabel', { page: idx + 1 }),
    }));
  }, [pagesQuery.data, doc?.page_count, t]);

  const currentPageSummary = useMemo(
    () => (pagesQuery.data ?? []).find((p) => p.page === currentPage),
    [pagesQuery.data, currentPage],
  );
  const currentCaption = pageTextQuery.data?.caption ?? currentPageSummary?.caption ?? '';

  const bookmarks = useMemo(
    () => [...(bookmarksQuery.data ?? [])].sort((a, b) => a.page - b.page),
    [bookmarksQuery.data],
  );
  const bookmarkOnSelectedPage = useMemo(
    () => bookmarks.find((b) => b.page === currentPage),
    [bookmarks, currentPage],
  );

  const openEditDoc = () => {
    if (!doc) return;
    setEditTitle(doc.title);
    setEditNote(doc.note);
    setEditScope(doc.vehicle_id === null ? GENERAL_OPTION_VALUE : String(doc.vehicle_id));
    setActionError(null);
    setEditingDoc(true);
  };

  const handleSaveDoc = async () => {
    if (!doc) return;
    setActionError(null);
    const vehicle_id = editScope === GENERAL_OPTION_VALUE ? null : Number(editScope);
    try {
      await updateDocMutation.mutateAsync({
        id: doc.id,
        title: editTitle.trim(),
        note: editNote,
        vehicle_id: vehicle_id !== null && Number.isFinite(vehicle_id) ? vehicle_id : null,
      });
      setEditingDoc(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleDeleteDoc = () => {
    if (!doc) return;
    Alert.alert(
      t('library.delete.title'),
      t('library.delete.body', { title: doc.title }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('library.delete.confirm'),
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setActionError(null);
              try {
                await deleteDocMutation.mutateAsync(doc.id);
                router.back();
              } catch (err) {
                setActionError(translateError(err));
              }
            })();
          },
        },
      ],
    );
  };

  const handleReindex = async () => {
    if (!doc || isOffline) return;
    setActionError(null);
    try {
      await reindexMutation.mutateAsync(doc.id);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleDownloadPdf = async () => {
    if (!doc || !serverUrl || !token || isOffline) return;
    setActionError(null);
    setDownloading(true);
    try {
      await downloadAndShareLibraryPdf({
        serverUrl,
        token,
        userAgent,
        documentId: doc.id,
        fileName: doc.file_name || `${doc.title}.pdf`,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'SHARING_UNAVAILABLE') {
        setActionError(t('write.export.sharingUnavailable'));
      } else {
        setActionError(translateError(err));
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveCaption = async () => {
    if (!doc) return;
    setActionError(null);
    try {
      await updateCaptionMutation.mutateAsync({
        documentId: doc.id,
        page: currentPage,
        caption: captionDraft.trim(),
      });
      setEditingCaption(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleQuickToggleBookmark = async () => {
    if (!doc || isOffline) return;
    setActionError(null);
    try {
      if (bookmarkOnSelectedPage) {
        await deleteBookmarkMutation.mutateAsync({
          bookmarkId: bookmarkOnSelectedPage.id,
          documentId: doc.id,
        });
      } else {
        await createBookmarkMutation.mutateAsync({
          documentId: doc.id,
          page: currentPage,
        });
      }
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleAddBookmark = async () => {
    if (!doc) return;
    const pageNum = Number(bookmarkPageInput);
    if (!Number.isInteger(pageNum) || pageNum < 1) return;
    setActionError(null);
    try {
      await createBookmarkMutation.mutateAsync({
        documentId: doc.id,
        page: pageNum,
        label: bookmarkLabelInput.trim() || undefined,
      });
      setBookmarkLabelInput('');
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleSaveBookmarkEdit = async (bookmark: LibraryBookmark) => {
    if (!doc) return;
    setActionError(null);
    try {
      await updateBookmarkMutation.mutateAsync({
        bookmarkId: bookmark.id,
        documentId: doc.id,
        label: editingBookmarkLabel.trim(),
      });
      setEditingBookmarkId(null);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleDeleteBookmark = async (bookmark: LibraryBookmark) => {
    if (!doc) return;
    setActionError(null);
    try {
      await deleteBookmarkMutation.mutateAsync({
        bookmarkId: bookmark.id,
        documentId: doc.id,
      });
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const jumpToPage = (page: number) => {
    setSelectedPage(page);
    setBookmarkPageInput(String(page));
    setEditingCaption(false);
    setActiveTab('pages');
  };

  if (docQuery.isPending && !doc) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: '' }} />
        <LoadingState />
      </View>
    );
  }

  const failureText =
    doc && doc.status === 'failed' && doc.failure
      ? translateErrorCode(doc.failure)
      : null;

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={docQuery.isRefetching}
          onRefresh={() => {
            void docQuery.refetch();
            if (hasPages) void pagesQuery.refetch();
            void bookmarksQuery.refetch();
          }}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: doc?.title ?? t('library.title') }} />
      <OfflineBanner onRetry={() => void docQuery.refetch()} />

      {docQuery.isError && !doc ? (
        <ErrorState error={docQuery.error} onRetry={() => void docQuery.refetch()} />
      ) : null}

      {doc ? (
        <>
          <Card style={styles.card}>
            <View style={styles.headerRow}>
              <Text style={styles.title}>{doc.title}</Text>
              <Badge
                label={documentStatusLabel(doc.status, t)}
                tone={documentStatusTone(doc.status)}
              />
            </View>

            <View style={styles.metaRow}>
              <Badge
                label={vehicleName}
                tone={doc.vehicle_id === null ? 'info' : 'neutral'}
              />
              <Text style={styles.metaText}>{formatFileSize(doc.size_bytes)}</Text>
              {doc.page_count > 0 ? (
                <Text style={styles.metaText}>
                  {t('library.document.pages', {
                    count: doc.page_count,
                    formatted: fmt.number(doc.page_count, { decimals: 0 }),
                  })}
                </Text>
              ) : null}
              <Text style={styles.metaText}>{documentSourceLabel(doc.source, t)}</Text>
            </View>

            <Text style={styles.captionText}>
              {t('library.document.addedOn', { date: fmt.date(doc.created_at) })}
            </Text>

            {failureText ? (
              <Text style={styles.errorText} accessibilityRole="alert">
                {failureText}
              </Text>
            ) : null}

            {doc.pages_without_text > 0 && doc.page_count > 0 ? (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>
                  {t('library.document.withoutText', {
                    count: doc.pages_without_text,
                    total: doc.page_count,
                  })}
                </Text>
                <Text style={styles.captionText}>
                  {instance?.ocr
                    ? t('library.ocr.available')
                    : t('library.ocr.unavailable')}
                </Text>
              </View>
            ) : null}

            {doc.note ? (
              <View style={styles.noteBox}>
                <RichText text={doc.note} markdown={Boolean(instance?.markdown)} />
              </View>
            ) : null}

            {actionError ? (
              <Text style={styles.errorText} accessibilityRole="alert">
                {actionError}
              </Text>
            ) : null}

            <View style={styles.actionsRow}>
              <Button
                label={
                  downloading
                    ? t('library.actions.downloading')
                    : t('library.actions.openPdf')
                }
                loading={downloading}
                disabled={isOffline || downloading}
                onPress={() => void handleDownloadPdf()}
                style={styles.actionBtn}
                testID="library-open-pdf-button"
              />
              {doc.can_edit ? (
                <Button
                  label={t('library.actions.edit')}
                  variant="secondary"
                  disabled={isOffline}
                  onPress={openEditDoc}
                  style={styles.actionBtn}
                  testID="library-edit-doc-button"
                />
              ) : null}
              {doc.can_edit ? (
                <Button
                  label={t('library.actions.reindex')}
                  variant="secondary"
                  loading={reindexMutation.isPending}
                  disabled={isOffline || reindexMutation.isPending}
                  onPress={() => void handleReindex()}
                  style={styles.actionBtn}
                  testID="library-reindex-button"
                />
              ) : null}
              {doc.can_delete ? (
                <Button
                  label={t('library.actions.delete')}
                  variant="danger"
                  loading={deleteDocMutation.isPending}
                  disabled={isOffline || deleteDocMutation.isPending}
                  onPress={handleDeleteDoc}
                  style={styles.actionBtn}
                  testID="library-delete-doc-button"
                />
              ) : null}
            </View>
          </Card>

          {editingDoc ? (
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>{t('library.edit.title')}</Text>
              <Field
                label={t('library.form.title')}
                value={editTitle}
                onChangeText={setEditTitle}
                maxLength={200}
                testID="library-edit-title-input"
              />
              <SelectModal
                label={t('library.form.vehicle')}
                placeholder={t('library.form.vehicle')}
                value={editScope}
                options={editScopeOptions}
                onSelect={setEditScope}
                disabled={editScopeOptions.length <= 1}
              />
              <Field
                label={t('library.form.note')}
                value={editNote}
                onChangeText={setEditNote}
                multiline
                numberOfLines={3}
                maxLength={2000}
                style={styles.multilineInput}
                testID="library-edit-note-input"
              />
              <View style={styles.actionsRow}>
                <Button
                  label={t('library.edit.submit')}
                  loading={updateDocMutation.isPending}
                  disabled={isOffline || !editTitle.trim() || updateDocMutation.isPending}
                  onPress={() => void handleSaveDoc()}
                  style={styles.actionBtn}
                  testID="library-edit-save-button"
                />
                <Button
                  label={t('common.cancel')}
                  variant="secondary"
                  onPress={() => setEditingDoc(false)}
                  style={styles.actionBtn}
                />
              </View>
            </Card>
          ) : null}

          <View style={styles.tabBar}>
            {(
              [
                { key: 'pages', label: t('library.tabs.pages') },
                {
                  key: 'bookmarks',
                  label: `${t('library.bookmarks.title')} (${bookmarks.length})`,
                },
                { key: 'search', label: t('library.tabs.search') },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setActiveTab(tab.key)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                  testID={`library-tab-${tab.key}`}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {activeTab === 'pages' ? (
            !hasPages ? (
              <EmptyState title={t('library.caption.notIndexed')} />
            ) : (
              <View style={styles.sectionGap}>
                <Card style={styles.card}>
                  <View style={styles.pageNavRow}>
                    <Button
                      label={t('library.viewer.prev')}
                      variant="secondary"
                      disabled={currentPage <= 1}
                      onPress={() => jumpToPage(Math.max(1, currentPage - 1))}
                      style={styles.navBtn}
                      testID="library-page-prev"
                    />
                    <Text style={styles.pageIndicator}>
                      {t('library.viewer.pageLabel', { page: currentPage })}{' '}
                      {t('library.viewer.of', { total: doc.page_count })}
                    </Text>
                    <Button
                      label={t('library.viewer.next')}
                      variant="secondary"
                      disabled={currentPage >= doc.page_count}
                      onPress={() => jumpToPage(Math.min(doc.page_count, currentPage + 1))}
                      style={styles.navBtn}
                      testID="library-page-next"
                    />
                  </View>

                  <SelectModal
                    label={t('library.viewer.pageNumber')}
                    placeholder={t('library.viewer.pageNumber')}
                    value={String(currentPage)}
                    options={pageOptions}
                    onSelect={(val) => jumpToPage(Number(val))}
                  />
                </Card>

                <Card style={styles.card}>
                  <View style={styles.headerRow}>
                    <View style={styles.metaRow}>
                      <Text style={styles.sectionTitle}>
                        {t('library.viewer.pageLabel', { page: currentPage })}
                      </Text>
                      {pageTextQuery.data?.text_source || currentPageSummary?.text_source ? (
                        <Badge
                          label={pageTextSourceLabel(
                            pageTextQuery.data?.text_source ??
                              currentPageSummary?.text_source ??
                              'none',
                            t,
                          )}
                          tone="neutral"
                        />
                      ) : null}
                    </View>
                    {doc.can_edit ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          bookmarkOnSelectedPage
                            ? t('library.bookmarks.remove')
                            : t('library.bookmarks.add')
                        }
                        disabled={isOffline}
                        onPress={() => void handleQuickToggleBookmark()}
                        style={styles.iconBtn}
                        testID="library-toggle-page-bookmark"
                      >
                        <Ionicons
                          name={bookmarkOnSelectedPage ? 'bookmark' : 'bookmark-outline'}
                          size={22}
                          color={bookmarkOnSelectedPage ? colors.accent : colors.textSecondary}
                        />
                      </Pressable>
                    ) : null}
                  </View>

                  <View style={styles.captionBlock}>
                    <View style={styles.headerRow}>
                      <Text style={styles.subLabel}>
                        {t('library.caption.title', { page: currentPage })}
                      </Text>
                      {doc.can_edit && !editingCaption ? (
                        <Pressable
                          accessibilityRole="button"
                          disabled={isOffline}
                          onPress={() => {
                            setCaptionDraft(currentCaption);
                            setEditingCaption(true);
                          }}
                          testID="library-edit-caption-button"
                        >
                          <Text style={styles.linkText}>{t('library.actions.edit')}</Text>
                        </Pressable>
                      ) : null}
                    </View>

                    {editingCaption ? (
                      <View style={styles.sectionGap}>
                        <Field
                          label={t('library.caption.label')}
                          value={captionDraft}
                          onChangeText={setCaptionDraft}
                          placeholder={t('library.caption.placeholder')}
                          multiline
                          maxLength={CAPTION_MAX_LENGTH}
                          style={styles.multilineInput}
                          testID="library-caption-input"
                        />
                        <Text style={styles.captionText}>
                          {t('library.caption.count', {
                            count: captionDraft.length,
                            max: CAPTION_MAX_LENGTH,
                          })}{' '}
                          · {t('library.caption.hint')}
                        </Text>
                        <View style={styles.actionsRow}>
                          <Button
                            label={t('library.edit.submit')}
                            loading={updateCaptionMutation.isPending}
                            disabled={isOffline || updateCaptionMutation.isPending}
                            onPress={() => void handleSaveCaption()}
                            style={styles.actionBtn}
                            testID="library-caption-save-button"
                          />
                          <Button
                            label={t('common.cancel')}
                            variant="secondary"
                            onPress={() => setEditingCaption(false)}
                            style={styles.actionBtn}
                          />
                        </View>
                      </View>
                    ) : (
                      <Text style={currentCaption ? styles.bodyText : styles.captionText}>
                        {currentCaption || t('library.caption.none')}
                      </Text>
                    )}
                  </View>

                  <View style={styles.pageTextBlock}>
                    <Text style={styles.subLabel}>{t('library.viewer.pageText')}</Text>
                    {pageTextQuery.isPending && !pageTextQuery.data ? (
                      <ActivityIndicator size="small" color={colors.accent} />
                    ) : pageTextQuery.isError ? (
                      <ErrorState
                        error={pageTextQuery.error}
                        onRetry={() => void pageTextQuery.refetch()}
                      />
                    ) : pageTextQuery.data?.has_text && pageTextQuery.data.text ? (
                      <Text selectable style={styles.pageText}>
                        {pageTextQuery.data.text}
                      </Text>
                    ) : (
                      <Text style={styles.captionText}>{t('library.viewer.noTextHint')}</Text>
                    )}
                  </View>
                </Card>
              </View>
            )
          ) : activeTab === 'bookmarks' ? (
            <View style={styles.sectionGap}>
              {doc.can_edit && hasPages ? (
                <Card style={styles.card}>
                  <Text style={styles.sectionTitle}>{t('library.bookmarks.add')}</Text>
                  <View style={styles.bookmarkFormRow}>
                    <View style={styles.bookmarkPageField}>
                      <Field
                        label={t('library.viewer.pageNumber')}
                        value={bookmarkPageInput}
                        onChangeText={setBookmarkPageInput}
                        keyboardType="number-pad"
                        testID="library-bookmark-page-input"
                      />
                    </View>
                    <View style={styles.bookmarkLabelField}>
                      <Field
                        label={t('library.bookmarks.label')}
                        value={bookmarkLabelInput}
                        onChangeText={setBookmarkLabelInput}
                        placeholder={t('library.bookmarks.labelPlaceholder')}
                        maxLength={200}
                        testID="library-bookmark-label-input"
                      />
                    </View>
                  </View>
                  <Button
                    label={t('library.bookmarks.save')}
                    loading={createBookmarkMutation.isPending}
                    disabled={isOffline || createBookmarkMutation.isPending}
                    onPress={() => void handleAddBookmark()}
                    testID="library-bookmark-add-button"
                  />
                </Card>
              ) : null}

              {bookmarksQuery.isPending && !bookmarksQuery.data ? (
                <LoadingState />
              ) : bookmarks.length === 0 ? (
                <EmptyState title={t('library.bookmarks.empty')} />
              ) : (
                bookmarks.map((bm) => (
                  <Card key={bm.id} style={styles.card}>
                    {editingBookmarkId === bm.id ? (
                      <View style={styles.sectionGap}>
                        <Field
                          label={t('library.bookmarks.labelFor', { page: bm.page })}
                          value={editingBookmarkLabel}
                          onChangeText={setEditingBookmarkLabel}
                          maxLength={200}
                          testID={`library-bookmark-edit-input-${bm.id}`}
                        />
                        <View style={styles.actionsRow}>
                          <Button
                            label={t('library.edit.submit')}
                            loading={updateBookmarkMutation.isPending}
                            disabled={isOffline || updateBookmarkMutation.isPending}
                            onPress={() => void handleSaveBookmarkEdit(bm)}
                            style={styles.actionBtn}
                            testID={`library-bookmark-save-${bm.id}`}
                          />
                          <Button
                            label={t('common.cancel')}
                            variant="secondary"
                            onPress={() => setEditingBookmarkId(null)}
                            style={styles.actionBtn}
                          />
                        </View>
                      </View>
                    ) : (
                      <View style={styles.bookmarkRow}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => jumpToPage(bm.page)}
                          style={styles.bookmarkMain}
                          testID={`library-bookmark-${bm.id}`}
                        >
                          <Badge
                            label={t('library.search.page', { page: bm.page })}
                            tone="info"
                          />
                          <Text style={styles.bodyText} numberOfLines={2}>
                            {bm.label || t('library.viewer.pageLabel', { page: bm.page })}
                          </Text>
                        </Pressable>
                        {doc.can_edit ? (
                          <View style={styles.bookmarkActions}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={t('library.bookmarks.edit', {
                                page: bm.page,
                              })}
                              disabled={isOffline}
                              onPress={() => {
                                setEditingBookmarkId(bm.id);
                                setEditingBookmarkLabel(bm.label);
                              }}
                              style={styles.iconBtn}
                              testID={`library-bookmark-edit-${bm.id}`}
                            >
                              <Ionicons
                                name="pencil-outline"
                                size={18}
                                color={colors.textSecondary}
                              />
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={t('library.bookmarks.delete', {
                                page: bm.page,
                              })}
                              disabled={isOffline}
                              onPress={() => void handleDeleteBookmark(bm)}
                              style={styles.iconBtn}
                              testID={`library-bookmark-delete-${bm.id}`}
                            >
                              <Ionicons
                                name="trash-outline"
                                size={18}
                                color={colors.danger}
                              />
                            </Pressable>
                          </View>
                        ) : null}
                      </View>
                    )}
                  </Card>
                ))
              )}
            </View>
          ) : (
            <View style={styles.sectionGap}>
              <View style={styles.searchBar}>
                <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
                <TextInput
                  value={rawSearch}
                  onChangeText={setRawSearch}
                  placeholder={t('library.search.placeholder')}
                  placeholderTextColor={colors.textMuted}
                  selectionColor={colors.accent}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.searchInput}
                  testID="library-doc-search-input"
                />
                {rawSearch.length > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('library.search.clear')}
                    onPress={() => {
                      setRawSearch('');
                      setDebouncedSearch('');
                    }}
                    style={styles.iconBtn}
                  >
                    <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                  </Pressable>
                ) : null}
              </View>

              {isOffline ? (
                <EmptyState
                  title={t('search.offlineTitle')}
                  subtitle={t('search.offlineSubtitle')}
                />
              ) : debouncedSearch.length < 2 ? (
                <EmptyState title={t('library.search.minChars')} />
              ) : docSearchQuery.isPending && !docSearchQuery.data ? (
                <ActivityIndicator size="large" color={colors.accent} />
              ) : docSearchQuery.isError ? (
                <ErrorState
                  error={docSearchQuery.error}
                  onRetry={() => void docSearchQuery.refetch()}
                />
              ) : (docSearchQuery.data?.items ?? []).length === 0 ? (
                <EmptyState title={t('library.search.noResults')} />
              ) : (
                (docSearchQuery.data?.items ?? []).map((hit, idx) => (
                  <Pressable
                    key={`${hit.page}-${hit.match}-${idx}`}
                    accessibilityRole="button"
                    onPress={() => jumpToPage(hit.page)}
                    testID={`library-doc-search-hit-${hit.page}`}
                  >
                    <Card style={styles.card}>
                      <View style={styles.metaRow}>
                        <Badge
                          label={t('library.search.page', { page: hit.page })}
                          tone="info"
                        />
                        {hit.match === 'caption' ? (
                          <Badge label={t('library.search.inCaption')} tone="neutral" />
                        ) : null}
                      </View>
                      {hit.excerpt ? (
                        <Text style={styles.bodyText}>{hit.excerpt}</Text>
                      ) : null}
                    </Card>
                  </Pressable>
                ))
              )}
            </View>
          )}
        </>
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
    gap: spacing.md,
  },
  sectionGap: {
    gap: spacing.sm,
  },
  card: {
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
    color: colors.text,
    flex: 1,
  },
  sectionTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  subLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  captionText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  bodyText: {
    ...typography.body,
    color: colors.text,
  },
  linkText: {
    ...typography.caption,
    color: colors.accent,
    fontWeight: '600',
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  infoBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    gap: 4,
  },
  infoText: {
    ...typography.caption,
    color: colors.warning,
    fontWeight: '600',
  },
  noteBox: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  actionBtn: {
    flex: 1,
    minWidth: 120,
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  tabBar: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  tabBtn: {
    flex: 1,
    minHeight: touchTarget.min,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  tabBtnActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  tabText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.accentText,
  },
  pageNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  navBtn: {
    minWidth: 88,
  },
  pageIndicator: {
    ...typography.bodyStrong,
    color: colors.text,
    textAlign: 'center',
    flex: 1,
  },
  captionBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  pageTextBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  pageText: {
    ...typography.body,
    color: colors.text,
    lineHeight: 22,
  },
  iconBtn: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkFormRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  bookmarkPageField: {
    width: 96,
  },
  bookmarkLabelField: {
    flex: 1,
  },
  bookmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  bookmarkMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget.min,
  },
  bookmarkActions: {
    flexDirection: 'row',
    alignItems: 'center',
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
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.text,
    paddingVertical: spacing.xs,
  },
});
