import '@/i18n';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { OfflineProvider } from '@/api/OfflineContext';
import { AuthProvider, useAuth } from '@/auth';
import { defineReminderRefreshTask, NotificationsSync } from '@/notifications';
import { colors } from '@/theme';

defineReminderRefreshTask();

const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'torq.queryCache.v1',
});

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
      if (
        topSegment !== '(onboarding)' ||
        (secondSegment !== 'server' && secondSegment !== 'pair-qr')
      ) {
        router.replace('/(onboarding)/server');
      }
      return;
    }

    if (status === 'signed_out') {
      const target = serverInfo?.setup_required ? 'setup' : 'sign-in';
      if (
        topSegment !== '(onboarding)' ||
        (secondSegment !== target && secondSegment !== 'pair-qr')
      ) {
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
            gcTime: CACHE_MAX_AGE_MS,
          },
        },
      }),
  );

  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister: asyncStoragePersister,
          maxAge: CACHE_MAX_AGE_MS,
        }}
      >
        <OfflineProvider>
          <AuthProvider>
            <NotificationsSync />
            <StatusBar style="light" />
            <AuthGate>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.bg },
                }}
              >
                <Stack.Screen name="index" />
                <Stack.Screen name="(onboarding)" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen
                  name="vehicles/[id]/index"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/specs"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/logbook"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/reminders"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/accessories"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="accessories/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/odometer"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/hours"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/sale"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/handover"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/spare-wheel"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/fuel"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/fill-up-form"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/condition"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/damage-map"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/condition-form"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="condition-reports/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/inspections"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/inspection-type-form"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="vehicles/[id]/inspection-form"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="inspections/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="library/index"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="library/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="library/upload"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="library/webdav"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="tools/index"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="tools/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="tools/form"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="tools/locations/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="tools/units/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="tools/compartments/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="webdav"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="search"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="scan-qr"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="service-logs/new"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="service-logs/edit"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="service-logs/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="repairs/new"
                  options={{
                    headerShown: true,
                    presentation: 'modal',
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="repairs/[id]"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="about"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="change-password"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
                <Stack.Screen
                  name="passkeys"
                  options={{
                    headerShown: true,
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                  }}
                />
              </Stack>
            </AuthGate>
          </AuthProvider>
        </OfflineProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}
