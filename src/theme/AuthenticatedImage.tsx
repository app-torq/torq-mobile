import React from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';

import { useAuth } from '@/auth';

export interface AuthenticatedImageProps {
  path: string;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'center';
}

export function AuthenticatedImage({
  path,
  style,
  accessibilityLabel,
  resizeMode = 'cover',
}: AuthenticatedImageProps) {
  const { serverUrl, token, userAgent } = useAuth();
  if (!serverUrl || !path) return null;

  const uri = /^https?:\/\//i.test(path)
    ? path
    : `${serverUrl.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;

  const headers: Record<string, string> = {
    'User-Agent': userAgent,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return (
    <Image
      source={{ uri, headers }}
      style={style}
      resizeMode={resizeMode}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
