import '@/i18n';

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import { ApiError } from '@/api/errors';

import { ChangePasswordForm } from './ChangePasswordForm';
import { canChangePassword } from './hooks';

describe('canChangePassword', () => {
  it('allows local password accounts on non-demo servers', () => {
    expect(canChangePassword({ has_password: true }, false)).toBe(true);
    expect(canChangePassword({ has_password: undefined }, false)).toBe(true);
  });

  it('hides password change for OIDC-only accounts, demo mode, or signed-out state', () => {
    expect(canChangePassword({ has_password: false }, false)).toBe(false);
    expect(canChangePassword({ has_password: true }, true)).toBe(false);
    expect(canChangePassword(null, false)).toBe(false);
  });
});

describe('ChangePasswordForm', () => {
  it('blocks submission when new passwords do not match', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const { getByTestId, getByText } = await render(
      <ChangePasswordForm onSubmit={onSubmit} />,
    );

    await fireEvent.changeText(getByTestId('password-current-input'), 'old-password');
    await fireEvent.changeText(getByTestId('password-new-input'), 'new-password-123');
    await fireEvent.changeText(getByTestId('password-confirm-input'), 'different-123');
    await fireEvent.press(getByTestId('password-change-submit-button'));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(getByText('The passwords do not match.')).toBeTruthy();
  });

  it('toggles password visibility for inputs', async () => {
    const { getByTestId } = await render(
      <ChangePasswordForm onSubmit={jest.fn().mockResolvedValue(undefined)} />,
    );

    expect(getByTestId('password-new-input').props.secureTextEntry).toBe(true);
    await fireEvent.press(getByTestId('password-new-toggle'));
    expect(getByTestId('password-new-input').props.secureTextEntry).toBe(false);
  });

  it('submits passwords and shows the session-ended confirmation', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const onDone = jest.fn();
    const { getByTestId } = await render(
      <ChangePasswordForm onSubmit={onSubmit} onDone={onDone} />,
    );

    await fireEvent.changeText(getByTestId('password-current-input'), 'old-password');
    await fireEvent.changeText(getByTestId('password-new-input'), 'new-password-123');
    await fireEvent.changeText(getByTestId('password-confirm-input'), 'new-password-123');
    await fireEvent.press(getByTestId('password-change-submit-button'));

    await waitFor(() => expect(getByTestId('password-change-success-card')).toBeTruthy());
    expect(onSubmit).toHaveBeenCalledWith({
      current_password: 'old-password',
      new_password: 'new-password-123',
    });

    await fireEvent.press(getByTestId('password-change-done-button'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('translates server error codes and validation field errors', async () => {
    const onSubmit = jest
      .fn()
      .mockRejectedValueOnce(new ApiError({ status: 401, code: 'auth.invalid_credentials' }))
      .mockRejectedValueOnce(
        new ApiError({ status: 422, code: 'validation.password_too_long' }),
      )
      .mockRejectedValueOnce(new ApiError({ status: 403, code: 'demo.accounts_locked' }))
      .mockRejectedValueOnce(
        new ApiError({
          status: 422,
          code: 'validation.failed',
          fields: { new_password: 'validation.password_too_short' },
        }),
      );

    const { getByTestId, getByText } = await render(
      <ChangePasswordForm onSubmit={onSubmit} />,
    );

    await fireEvent.changeText(getByTestId('password-current-input'), 'wrong');
    await fireEvent.changeText(getByTestId('password-new-input'), 'short');
    await fireEvent.changeText(getByTestId('password-confirm-input'), 'short');
    await fireEvent.press(getByTestId('password-change-submit-button'));

    await waitFor(() =>
      expect(getByTestId('password-change-form-error')).toBeTruthy(),
    );
    expect(getByText('Wrong username or password.')).toBeTruthy();

    await fireEvent.press(getByTestId('password-change-submit-button'));
    await waitFor(() => expect(getByText('Too long.')).toBeTruthy());

    await fireEvent.press(getByTestId('password-change-submit-button'));
    await waitFor(() =>
      expect(getByText('Accounts cannot be changed in the demo.')).toBeTruthy(),
    );

    await fireEvent.press(getByTestId('password-change-submit-button'));
    await waitFor(() => expect(getByText('At least 10 characters.')).toBeTruthy());
  });
});
