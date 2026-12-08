import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';

import { isApiError } from '@/api/errors';
import { translateError, translateErrorCode } from '@/i18n/translateError';
import { Button, Card, colors, radius, spacing, touchTarget, typography } from '@/theme';

import type { ChangePasswordInput } from './hooks';

interface PasswordFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  visible: boolean;
  onToggleVisible: () => void;
  error?: string | null;
  hint?: string | null;
  editable?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  inputTestID: string;
  toggleTestID: string;
}

function PasswordField({
  label,
  value,
  onChangeText,
  visible,
  onToggleVisible,
  error,
  hint,
  editable = true,
  autoComplete,
  textContentType,
  returnKeyType,
  onSubmitEditing,
  inputTestID,
  toggleTestID,
}: PasswordFieldProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, error ? styles.inputRowError : null]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={autoComplete}
          textContentType={textContentType}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          editable={editable}
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          style={styles.input}
          testID={inputTestID}
        />
        <Pressable
          onPress={onToggleVisible}
          accessibilityRole="button"
          accessibilityLabel={
            visible
              ? t('passwordChange.hidePassword', { field: label })
              : t('passwordChange.showPassword', { field: label })
          }
          style={styles.eyeButton}
          testID={toggleTestID}
        >
          <Ionicons
            name={visible ? 'eye-off-outline' : 'eye-outline'}
            size={22}
            color={colors.textSecondary}
          />
        </Pressable>
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.fieldError}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export interface ChangePasswordFormProps {
  onSubmit: (input: ChangePasswordInput) => Promise<void>;
  onDone?: () => void;
  disabled?: boolean;
}

export function ChangePasswordForm({
  onSubmit,
  onDone,
  disabled = false,
}: ChangePasswordFormProps) {
  const { t } = useTranslation();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [newError, setNewError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const clearErrors = () => {
    setFormError(null);
    setCurrentError(null);
    setNewError(null);
    setConfirmError(null);
  };

  const handleSubmit = async () => {
    if (disabled || submitting) return;
    clearErrors();

    let hasClientError = false;
    if (!currentPassword) {
      setCurrentError(translateErrorCode('validation.required'));
      hasClientError = true;
    }
    if (!newPassword) {
      setNewError(translateErrorCode('validation.required'));
      hasClientError = true;
    }
    if (!confirmPassword) {
      setConfirmError(translateErrorCode('validation.required'));
      hasClientError = true;
    } else if (newPassword && newPassword !== confirmPassword) {
      setConfirmError(t('passwordChange.mismatch'));
      hasClientError = true;
    }
    if (hasClientError) return;

    setSubmitting(true);
    try {
      await onSubmit({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSucceeded(true);
    } catch (err) {
      if (isApiError(err) && err.code === 'validation.failed' && err.fields) {
        const curCode = err.fields.current_password;
        const newCode = err.fields.new_password;
        if (curCode) setCurrentError(translateErrorCode(curCode));
        if (newCode) setNewError(translateErrorCode(newCode));
        if (!curCode && !newCode) {
          setFormError(translateError(err));
        }
      } else {
        setFormError(translateError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (succeeded) {
    return (
      <Card style={styles.successCard} testID="password-change-success-card">
        <View style={styles.successHeader}>
          <Ionicons name="checkmark-circle" size={24} color={colors.success} />
          <Text style={styles.successTitle}>{t('passwordChange.successTitle')}</Text>
        </View>
        <Text style={styles.successBody}>{t('passwordChange.changed')}</Text>
        {onDone ? (
          <Button
            label={t('common.done')}
            onPress={onDone}
            testID="password-change-done-button"
          />
        ) : null}
      </Card>
    );
  }

  return (
    <View style={styles.form}>
      <Card style={styles.noticeCard}>
        <Ionicons
          name="information-circle-outline"
          size={20}
          color={colors.textSecondary}
          style={styles.noticeIcon}
        />
        <Text style={styles.noticeText}>{t('passwordChange.intro')}</Text>
      </Card>

      {formError ? (
        <Card style={styles.errorCard}>
          <Text
            style={styles.errorText}
            accessibilityRole="alert"
            testID="password-change-form-error"
          >
            {formError}
          </Text>
        </Card>
      ) : null}

      <PasswordField
        label={t('passwordChange.currentPassword')}
        value={currentPassword}
        onChangeText={(text) => {
          setCurrentPassword(text);
          if (currentError) setCurrentError(null);
          if (formError) setFormError(null);
        }}
        visible={showCurrent}
        onToggleVisible={() => setShowCurrent((v) => !v)}
        error={currentError}
        editable={!disabled && !submitting}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
        inputTestID="password-current-input"
        toggleTestID="password-current-toggle"
      />

      <PasswordField
        label={t('passwordChange.newPassword')}
        value={newPassword}
        onChangeText={(text) => {
          setNewPassword(text);
          if (newError) setNewError(null);
          if (confirmError) setConfirmError(null);
          if (formError) setFormError(null);
        }}
        visible={showNew}
        onToggleVisible={() => setShowNew((v) => !v)}
        error={newError}
        hint={t('passwordChange.passwordHint')}
        editable={!disabled && !submitting}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        inputTestID="password-new-input"
        toggleTestID="password-new-toggle"
      />

      <PasswordField
        label={t('passwordChange.confirmPassword')}
        value={confirmPassword}
        onChangeText={(text) => {
          setConfirmPassword(text);
          if (confirmError) setConfirmError(null);
          if (formError) setFormError(null);
        }}
        visible={showConfirm}
        onToggleVisible={() => setShowConfirm((v) => !v)}
        error={confirmError}
        editable={!disabled && !submitting}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={() => void handleSubmit()}
        inputTestID="password-confirm-input"
        toggleTestID="password-confirm-toggle"
      />

      <Button
        label={submitting ? t('passwordChange.submitting') : t('passwordChange.submit')}
        loading={submitting}
        disabled={disabled || submitting}
        onPress={() => void handleSubmit()}
        testID="password-change-submit-button"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  noticeIcon: {
    marginTop: 2,
  },
  noticeText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  errorCard: {
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  fieldContainer: {
    gap: spacing.xs,
  },
  label: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  inputRow: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingLeft: spacing.md,
  },
  inputRowError: {
    borderColor: colors.danger,
  },
  input: {
    ...typography.body,
    flex: 1,
    minHeight: touchTarget.min,
    color: colors.text,
    paddingVertical: spacing.sm,
  },
  eyeButton: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldError: {
    ...typography.caption,
    color: colors.danger,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
  },
  successCard: {
    gap: spacing.md,
    borderColor: colors.success,
  },
  successHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  successTitle: {
    ...typography.heading,
    color: colors.text,
    flex: 1,
  },
  successBody: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
