import '@/i18n';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth';
import { colors } from '@/theme';

function AuthGate({ children }: { children: React.ReactNode }) {
  const { status, serverInfo } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (status === 'loading') return;

    const segs: readonly string[] = segments;
    const topSegment = segs[0];
    const secondSegment = segs[1];

    if (status === 'unconfigured') {
      if (topSegment !== '(onboarding)' || secondSegment !== 'server') {
        router.replace('/(onboarding)/server');
      }
      return;
    }

    if (status === 'signed_out') {
      const target = serverInfo?.setup_required ? 'setup' : 'sign-in';
      if (topSegment !== '(onboarding)' || secondSegment !== target) {
        router.replace(
          target === 'setup' ? '/(onboarding)/setup' : '/(onboarding)/sign-in',
        );
      }
      return;
    }

    if (status === 'mfa_setup_required') {
      if (topSegment !== '(onboarding)' || secondSegment !== 'mfa-setup') {
        router.replace('/(onboarding)/mfa-setup');
      }
      return;
    }

    if (status === 'authenticated') {
      if (topSegment === '(onboarding)' || !topSegment) {
        router.replace('/(tabs)');
      }
    }
  }, [status, serverInfo?.setup_required, segments, router]);

  return <>{children}</>;
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 30_000,
          },
        },
      }),
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="light" />
          <AuthGate>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.bg },
              }}
            />
          </AuthGate>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
