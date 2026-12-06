import '@/i18n';

import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import * as offlineModule from '@/api/OfflineContext';

import { OfflineBanner } from './OfflineBanner';

describe('OfflineBanner', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders nothing when online', async () => {
    jest.spyOn(offlineModule, 'useOffline').mockReturnValue({
      isOffline: false,
      lastSyncAt: null,
      markOnline: jest.fn(),
      markOffline: jest.fn(),
    });

    const { queryByTestId } = await render(<OfflineBanner />);
    expect(queryByTestId('offline-banner')).toBeNull();
  });

  it('renders offline notice and triggers retry when offline', async () => {
    jest.spyOn(offlineModule, 'useOffline').mockReturnValue({
      isOffline: true,
      lastSyncAt: new Date('2026-12-06T12:30:00Z'),
      markOnline: jest.fn(),
      markOffline: jest.fn(),
    });

    const onRetry = jest.fn();
    const { getByTestId } = await render(<OfflineBanner onRetry={onRetry} />);
    expect(getByTestId('offline-banner')).toBeTruthy();

    fireEvent.press(getByTestId('offline-retry-button'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
