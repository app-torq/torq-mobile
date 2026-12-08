import '@/i18n';

import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { QrScannerOverlay, type QrScannerOverlayProps } from './QrScannerOverlay';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderOverlay(overrides: Partial<QrScannerOverlayProps> = {}) {
  const props: QrScannerOverlayProps = {
    title: 'Scan torq QR code',
    torchOn: false,
    onToggleTorch: jest.fn(),
    onClose: jest.fn(),
    error: null,
    onScanAgain: jest.fn(),
    paused: false,
    reduceMotion: false,
    ...overrides,
  };

  const rendered = await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <QrScannerOverlay {...props} />
    </SafeAreaProvider>,
  );

  return { props, ...rendered };
}

describe('QrScannerOverlay', () => {
  it('renders viewfinder, animated scan line, close button, and torch toggle', async () => {
    const { props, getByTestId } = await renderOverlay();

    expect(getByTestId('qr-viewfinder')).toBeTruthy();
    expect(getByTestId('qr-scan-line')).toBeTruthy();

    await fireEvent.press(getByTestId('qr-torch-toggle'));
    expect(props.onToggleTorch).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('qr-close-button'));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('hides the scan line animation when reduceMotion is enabled or paused', async () => {
    const reduced = await renderOverlay({ reduceMotion: true });
    expect(reduced.queryByTestId('qr-scan-line')).toBeNull();

    const paused = await renderOverlay({ paused: true });
    expect(paused.queryByTestId('qr-scan-line')).toBeNull();
  });

  it('reflects active torch state in accessibility and label', async () => {
    const { getByTestId, getByText } = await renderOverlay({ torchOn: true });
    const toggle = getByTestId('qr-torch-toggle');
    expect(toggle.props.accessibilityState).toEqual({ selected: true });
    expect(getByText('Flashlight on')).toBeTruthy();
  });

  it('renders error recovery card and calls onScanAgain', async () => {
    const { props, getByTestId, getByText, queryByTestId } = await renderOverlay({
      error: 'This QR code is not a recognized torq link.',
      paused: true,
    });

    expect(getByTestId('qr-error-card')).toBeTruthy();
    expect(getByText('This QR code is not a recognized torq link.')).toBeTruthy();
    expect(queryByTestId('qr-scan-line')).toBeNull();

    await fireEvent.press(getByTestId('qr-scan-again-button'));
    expect(props.onScanAgain).toHaveBeenCalledTimes(1);
  });
});
