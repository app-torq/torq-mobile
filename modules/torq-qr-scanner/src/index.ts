import { requireNativeViewManager, requireOptionalNativeModule } from 'expo-modules-core';
import { useCallback, useEffect, useState } from 'react';
import { PermissionsAndroid, Platform, type StyleProp, type ViewStyle } from 'react-native';

export interface QrScannedEvent {
  nativeEvent: {
    data: string;
  };
}

export interface QrScannerViewProps {
  style?: StyleProp<ViewStyle>;
  enableTorch?: boolean;
  scanningEnabled?: boolean;
  onQrScanned?: (event: QrScannedEvent) => void;
}

interface NativeTorqQrScanner {
  getCameraPermissionGranted: () => Promise<boolean>;
  requestCameraPermission?: () => Promise<boolean>;
}

const nativeModule = requireOptionalNativeModule<NativeTorqQrScanner>('TorqQrScanner');

export const QrScannerView = requireNativeViewManager<QrScannerViewProps>('TorqQrScanner');

export interface CameraPermissionState {
  granted: boolean;
}

export function useCameraPermission(): [CameraPermissionState | null, () => Promise<CameraPermissionState>] {
  const [state, setState] = useState<CameraPermissionState | null>(null);

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!nativeModule) {
        if (active) setState({ granted: false });
        return;
      }
      const granted = await nativeModule.getCameraPermissionGranted();
      if (active) setState({ granted });
    };
    void check();
    return () => {
      active = false;
    };
  }, []);

  const requestPermission = useCallback(async (): Promise<CameraPermissionState> => {
    if (Platform.OS === 'android') {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
      const next = { granted: result === PermissionsAndroid.RESULTS.GRANTED };
      setState(next);
      return next;
    }
    if (nativeModule?.requestCameraPermission) {
      const granted = await nativeModule.requestCameraPermission();
      const next = { granted };
      setState(next);
      return next;
    }
    const fallback = { granted: false };
    setState(fallback);
    return fallback;
  }, []);

  return [state, requestPermission];
}
