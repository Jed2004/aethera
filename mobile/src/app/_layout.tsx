import '../../global.css';

import React, { useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  AppState,
  AppStateStatus,
  View,
  useColorScheme,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack } from 'expo-router';
import { ThemeProvider, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import type {
  NotificationItem,
  NotificationsResponse,
  NotificationType,
} from '@/types/notification';

type NotificationsCache = {
  notifications: NotificationItem[];
  unreadCount: number;
  fetchedAt: number;
};

type DeviceUpdatedPayload = {
  deviceUid?: string | null;
  previousDisplayName?: string | null;
  newDisplayName?: string | null;
  previousRoomName?: string | null;
  newRoomName?: string | null;
  previousFirmwareVersion?: string | null;
  newFirmwareVersion?: string | null;
};

type RoomUpdatedPayload = {
  previousName?: string | null;
  newName?: string | null;
  previousDescription?: string | null;
  newDescription?: string | null;
};

type RoomCreatedPayload = {
  name?: string | null;
  description?: string | null;
};

type RoomDeletedPayload = {
  name?: string | null;
};

type ThresholdPayload = {
  metric?: 'temperature' | 'humidity' | string;
  actualValue?: number;
  threshold?: number;
  roomName?: string | null;
  deviceUid?: string | null;
};

const STORAGE_KEY = 'notifications:me:v2';
const POLL_INTERVAL_MS = 30_000;

const shouldIgnoreNotification = (item: NotificationItem) => {
  // Explicitly disregard device update notifications globally.
  return item.type === 'device_updated';
};

const computeUnreadCount = (items: NotificationItem[]) => {
  return items.reduce((count, item) => (item.isRead ? count : count + 1), 0);
};

const enhanceMessage = (item: NotificationItem): string => {
  const original = typeof item.message === 'string' ? item.message.trim() : '';
  const type: NotificationType = item.type;

  const deviceLabel =
    item.device?.displayName ||
    item.device?.deviceUid ||
    (item.payload as any)?.deviceUid ||
    'Device';

  const roomLabel =
    item.room?.name ||
    (item.payload as any)?.roomName ||
    (item.payload as any)?.newRoomName ||
    (item.payload as any)?.previousRoomName ||
    'Room';

  const payload = (item.payload ?? {}) as Record<string, unknown>;

  if (type === 'device_created') {
    return original || `Device ${deviceLabel} was added successfully to ${roomLabel}.`;
  }

  if (type === 'device_deleted') {
    return original || `Device ${deviceLabel} was removed.`;
  }

  if (type === 'room_updated') {
    const p = payload as RoomUpdatedPayload;
    const parts: string[] = [];

    const prevName = p.previousName ?? null;
    const newName = p.newName ?? null;
    if (prevName && newName && prevName !== newName) {
      parts.push(`Changed room name from ${prevName} to ${newName}`);
    }

    const prevDesc = p.previousDescription ?? null;
    const newDesc = p.newDescription ?? null;
    if ((prevDesc ?? '') !== (newDesc ?? '')) {
      parts.push('Updated room description');
    }

    if (parts.length > 0) return `${parts.join('. ')}.`;
    return original || `Updated ${roomLabel}.`;
  }

  if (type === 'room_created') {
    const p = payload as RoomCreatedPayload;
    const name = p.name ?? item.room?.name ?? 'Room';
    return original || `Room "${name}" was created successfully.`;
  }

  if (type === 'room_deleted') {
    const p = payload as RoomDeletedPayload;
    const name = p.name ?? 'Room';
    return original || `Room "${name}" was removed.`;
  }

  if (type === 'temperature_exceeded' || type === 'humidity_exceeded') {
    if (original) return original;

    const p = payload as ThresholdPayload;
    const metric = p.metric ?? (type === 'temperature_exceeded' ? 'temperature' : 'humidity');
    const actual = p.actualValue;
    const threshold = p.threshold;

    if (typeof actual === 'number' && typeof threshold === 'number') {
      const unit = metric === 'temperature' ? '°C' : metric === 'humidity' ? '%' : '';
      return `${deviceLabel} in ${roomLabel} reported ${actual}${unit}, exceeding the threshold of ${threshold}${unit}.`;
    }

    return `Threshold exceeded for ${deviceLabel} in ${roomLabel}.`;
  }

  // device_updated is intentionally ignored before this gets used,
  // but we still keep a safe fallback here.
  if (type === 'device_updated') {
    const p = payload as DeviceUpdatedPayload;
    const parts: string[] = [];

    const prevName = p.previousDisplayName ?? null;
    const newName = p.newDisplayName ?? null;
    if (prevName && newName && prevName !== newName) {
      parts.push(`Changed device name from ${prevName} to ${newName}`);
    }

    const prevRoom = p.previousRoomName ?? null;
    const newRoom = p.newRoomName ?? null;
    if (prevRoom !== newRoom) {
      if (prevRoom && newRoom) parts.push(`Moved ${deviceLabel} from ${prevRoom} to ${newRoom}`);
      else if (!prevRoom && newRoom) parts.push(`Added ${deviceLabel} to ${newRoom}`);
      else if (prevRoom && !newRoom) parts.push(`Removed ${deviceLabel} from ${prevRoom}`);
    }

    const prevFw = p.previousFirmwareVersion ?? null;
    const newFw = p.newFirmwareVersion ?? null;
    if (prevFw && newFw && prevFw !== newFw) {
      parts.push(`Updated firmware for ${deviceLabel} from ${prevFw} to ${newFw}`);
    }

    if (parts.length > 0) return `${parts.join('. ')}.`;
    return original || `Updated ${deviceLabel}.`;
  }

  return original || 'You have a new notification.';
};

const normalizeNotifications = (items: NotificationItem[]) => {
  return items
    .filter((item) => !shouldIgnoreNotification(item))
    .map((item) => ({
      ...item,
      message: enhanceMessage(item),
    }));
};

const buildCache = (items: NotificationItem[]): NotificationsCache => {
  return {
    notifications: items,
    unreadCount: computeUnreadCount(items),
    fetchedAt: Date.now(),
  };
};

const persistCache = async (cache: NotificationsCache) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch (error) {
    console.warn('Failed to persist notifications cache:', error);
  }
};

const clearCache = async () => {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn('Failed to clear notifications cache:', error);
  }
};

function GlobalNotificationsBootstrap({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const inFlightRef = useRef<Promise<void> | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) return;

    try {
      if (!inFlightRef.current) {
        inFlightRef.current = (async () => {
          const response = await apiRequest<NotificationsResponse>('/notifications/me', {
            method: 'GET',
          });

          const items = response?.data?.notifications;

          if (!Array.isArray(items)) {
            console.warn('Invalid notifications response in global refresh:', response);
            return;
          }

          const normalizedItems = normalizeNotifications(items);
          const cache = buildCache(normalizedItems);

          await persistCache(cache);
        })().finally(() => {
          inFlightRef.current = null;
        });
      }

      await inFlightRef.current;
    } catch (error) {
      console.warn('Global notification refresh failed:', error);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      void clearCache();
      return;
    }

    void refreshNotifications();

    const intervalId = setInterval(() => {
      if (appStateRef.current === 'active') {
        void refreshNotifications();
      }
    }, POLL_INTERVAL_MS);

    const subscription = AppState.addEventListener('change', (nextState) => {
      const previousState = appStateRef.current;
      appStateRef.current = nextState;

      const cameToForeground =
        (previousState === 'inactive' || previousState === 'background') &&
        nextState === 'active';

      if (cameToForeground) {
        void refreshNotifications();
      }
    });

    return () => {
      clearInterval(intervalId);
      subscription.remove();
    };
  }, [isAuthenticated, refreshNotifications]);

  return <>{children}</>;
}

function AppNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-slate-950">
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(app)/(tab)" />
      </Stack.Protected>

      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen name="(auth)/register" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <AuthProvider>
        <GlobalNotificationsBootstrap>
          <AppNavigator />
        </GlobalNotificationsBootstrap>
      </AuthProvider>
    </ThemeProvider>
  );
}
``