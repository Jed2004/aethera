import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, useColorScheme, View } from 'react-native';
import { Tabs } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Clock3,
  LayoutGrid,
  House,
  Bell,
  Settings,
} from 'lucide-react-native';

import { apiRequest } from '@/lib/api';
import type { NotificationItem, NotificationsResponse } from '@/types/notification';

type NotificationsCache = {
  notifications: NotificationItem[];
  unreadCount: number;
  fetchedAt: number;
};

type IconComponentType = React.ComponentType<{
  color?: string;
  size?: number;
  strokeWidth?: number;
}>;

const STORAGE_KEY = 'notifications:me:v2';
const POLL_INTERVAL_MS = 30_000;

const shouldIgnoreNotification = (item: NotificationItem) => {
  return item.type === 'device_updated';
};

const computeVisibleUnreadCount = (items: NotificationItem[]) => {
  return items.reduce((count, item) => {
    if (shouldIgnoreNotification(item)) return count;
    return item.isRead ? count : count + 1;
  }, 0);
};

const readCachedUnreadCount = async (): Promise<number> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;

    const parsed = JSON.parse(raw) as NotificationsCache;

    if (!parsed || !Array.isArray(parsed.notifications)) {
      return 0;
    }

    return computeVisibleUnreadCount(parsed.notifications);
  } catch (error) {
    console.warn('Failed to read cached notification badge state:', error);
    return 0;
  }
};

export default function AppTabsLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const inFlightRef = useRef<Promise<number> | null>(null);

  const activeColor = '#1C7C8C';
  const inactiveColor = isDark ? '#94A3B8' : '#64748B';
  const tabBg = isDark ? '#10181B' : '#FFFFFF';
  const tabBorder = isDark ? '#1E293B' : '#E2E8F0';

  const fetchUnreadNotificationCount = useCallback(async (): Promise<number> => {
    const response = await apiRequest<NotificationsResponse>('/notifications/me', {
      method: 'GET',
    });

    const items = response?.data?.notifications;

    if (!Array.isArray(items)) {
      throw new Error('Invalid notifications response');
    }

    const visibleUnreadCount = computeVisibleUnreadCount(items);

    const cacheToPersist: NotificationsCache = {
      notifications: items,
      unreadCount: visibleUnreadCount,
      fetchedAt: Date.now(),
    };

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cacheToPersist));

    return visibleUnreadCount;
  }, []);

  const loadUnreadNotificationCount = useCallback(async () => {
    try {
      const cachedCount = await readCachedUnreadCount();
      setUnreadNotificationCount(cachedCount);

      if (!inFlightRef.current) {
        inFlightRef.current = fetchUnreadNotificationCount().finally(() => {
          inFlightRef.current = null;
        });
      }

      const freshCount = await inFlightRef.current;
      setUnreadNotificationCount(freshCount);
    } catch (error) {
      console.warn('Failed to refresh notification badge:', error);
    }
  }, [fetchUnreadNotificationCount]);

  useEffect(() => {
    void loadUnreadNotificationCount();

    const intervalId = setInterval(() => {
      void loadUnreadNotificationCount();
    }, POLL_INTERVAL_MS);

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void loadUnreadNotificationCount();
      }
    });

    return () => {
      clearInterval(intervalId);
      subscription.remove();
    };
  }, [loadUnreadNotificationCount]);

  const renderIcon = (
    IconComponent: IconComponentType,
    color: string,
    size: number,
    focused: boolean,
    showNotificationMark = false
  ) => (
    <View
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: -6,
        paddingTop: 8,
      }}
    >
      {focused && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            width: 24,
            height: 3,
            borderRadius: 999,
            backgroundColor: activeColor,
          }}
        />
      )}

      <View style={{ position: 'relative' }}>
        <IconComponent
          color={focused ? activeColor : color}
          size={focused ? size + 2 : size}
          strokeWidth={focused ? 2.5 : 2}
        />

        {showNotificationMark && unreadNotificationCount > 0 && (
          <View
            style={{
              position: 'absolute',
              top: -3,
              right: -5,
              width: 10,
              height: 10,
              borderRadius: 999,
              backgroundColor: '#EF4444',
              borderWidth: 1.5,
              borderColor: tabBg,
            }}
          />
        )}
      </View>
    </View>
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: inactiveColor,
        tabBarStyle: {
          backgroundColor: tabBg,
          borderTopColor: tabBorder,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color, size, focused }) =>
            renderIcon(Clock3, color, size, focused),
        }}
      />

      <Tabs.Screen
        name="room"
        options={{
          title: 'Room',
          tabBarIcon: ({ color, size, focused }) =>
            renderIcon(LayoutGrid, color, size, focused),
        }}
      />

      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size, focused }) =>
            renderIcon(House, color, size, focused),
        }}
      />

      <Tabs.Screen
        name="notification"
        options={{
          title: 'Alerts',
          tabBarIcon: ({ color, size, focused }) =>
            renderIcon(Bell, color, size, focused, true),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size, focused }) =>
            renderIcon(Settings, color, size, focused),
        }}
      />
    </Tabs>
  );
}
