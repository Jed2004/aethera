import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { apiRequest } from '@/lib/api';
import NotificationCard from '@/components/notification/NotificationCard';
import NotificationHeader from '@/components/notification/NotificationHeader';
import NotificationState from '@/components/notification/NotificationState';
import type {
  MarkAllReadResponse,
  MarkOneReadResponse,
  NotificationItem,
  NotificationsResponse,
  NotificationType,
} from '@/types/notification';

/**
 * Caching strategy:
 * - Memory cache: fastest for navigation back/forth
 * - AsyncStorage cache: persists across app restarts
 * - TTL freshness + stale-while-revalidate
 */
type NotificationsCache = {
  notifications: NotificationItem[];
  unreadCount: number;
  fetchedAt: number;
};

type NotificationFilter = 'all' | 'info' | 'warning';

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

let NOTIFICATIONS_CACHE: NotificationsCache | null = null;
let INFLIGHT_FETCH: Promise<NotificationsCache> | null = null;

const CACHE_TTL_MS = 60_000; // 1 minute
const POLL_INTERVAL_MS = 30_000; // 30 seconds while mounted
const STORAGE_KEY = 'notifications:me:v2';

const FILTER_OPTIONS: Array<{ key: NotificationFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'info', label: 'Information' },
  { key: 'warning', label: 'Warning' },
];

const isCacheFresh = (cache: NotificationsCache | null) => {
  if (!cache) return false;
  return Date.now() - cache.fetchedAt < CACHE_TTL_MS;
};

const computeUnreadCount = (items: NotificationItem[]) => {
  return items.reduce((count, item) => (item.isRead ? count : count + 1), 0);
};

const shouldIgnoreNotification = (item: NotificationItem) => {
  // User requested to disregard device update notifications.
  return item.type === 'device_updated';
};

const matchesFilter = (item: NotificationItem, filter: NotificationFilter) => {
  if (filter === 'all') return true;
  if (filter === 'info') return item.severity === 'info';

  // Warning bucket includes warning + critical
  return item.severity === 'warning' || item.severity === 'critical';
};

const buildCache = (
  notifications: NotificationItem[],
  fetchedAt = Date.now()
): NotificationsCache => ({
  notifications,
  unreadCount: computeUnreadCount(notifications),
  fetchedAt,
});

/**
 * Build a more specific message using the known payload fields.
 * Falls back to original message when nothing better is available.
 */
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

  return original || 'You have a new notification.';
};

const normalizeNotifications = (items: NotificationItem[]): NotificationItem[] => {
  return items
    .filter((item) => !shouldIgnoreNotification(item))
    .map((item) => ({
      ...item,
      message: enhanceMessage(item),
    }));
};

const normalizeCache = (cache: NotificationsCache): NotificationsCache => {
  const notifications = normalizeNotifications(cache.notifications ?? []);
  return {
    notifications,
    unreadCount: computeUnreadCount(notifications),
    fetchedAt: cache.fetchedAt,
  };
};

const persistCache = async (cache: NotificationsCache) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch (e) {
    // non-fatal cache write
    console.warn('Failed to persist notifications cache:', e);
  }
};

const readPersistedCache = async (): Promise<NotificationsCache | null> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as NotificationsCache;

    if (
      !parsed ||
      typeof parsed.fetchedAt !== 'number' ||
      typeof parsed.unreadCount !== 'number' ||
      !Array.isArray(parsed.notifications)
    ) {
      return null;
    }

    return normalizeCache(parsed);
  } catch (e) {
    console.warn('Failed to read notifications cache:', e);
    return null;
  }
};

export default function NotificationScreen() {
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    NOTIFICATIONS_CACHE?.notifications ?? []
  );
  const [unreadCount, setUnreadCount] = useState<number>(
    NOTIFICATIONS_CACHE?.unreadCount ?? 0
  );

  const [selectedFilter, setSelectedFilter] = useState<NotificationFilter>('all');

  const [isLoading, setIsLoading] = useState<boolean>(() => !NOTIFICATIONS_CACHE);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [markingIds, setMarkingIds] = useState<Record<string, boolean>>({});

  const didBootstrapRef = useRef(false);
  const didHydrateOnFocusRef = useRef(false);

  const commitToCache = useCallback(async (next: NotificationsCache) => {
    const normalized = normalizeCache(next);
    NOTIFICATIONS_CACHE = normalized;
    await persistCache(normalized);
  }, []);

  const syncCacheAfterLocalUpdate = useCallback((nextNotifications: NotificationItem[]) => {
    const nextCache = buildCache(
      nextNotifications,
      NOTIFICATIONS_CACHE?.fetchedAt ?? Date.now()
    );

    NOTIFICATIONS_CACHE = nextCache;
    void persistCache(nextCache);
  }, []);

  const hydrateFromMemory = useCallback(() => {
    if (!NOTIFICATIONS_CACHE) return false;

    const normalized = normalizeCache(NOTIFICATIONS_CACHE);
    NOTIFICATIONS_CACHE = normalized;

    setNotifications(normalized.notifications);
    setUnreadCount(normalized.unreadCount);
    setIsLoading(false);
    setErrorMessage(null);

    return true;
  }, []);

  const hydrateFromStorage = useCallback(async () => {
    const stored = await readPersistedCache();
    if (!stored) return false;

    NOTIFICATIONS_CACHE = stored;

    setNotifications(stored.notifications);
    setUnreadCount(stored.unreadCount);
    setIsLoading(false);
    setErrorMessage(null);

    return true;
  }, []);

  const fetchNotifications = useCallback(async (): Promise<NotificationsCache> => {
    const response = await apiRequest<NotificationsResponse>('/notifications/me', {
      method: 'GET',
    });

    const items = response?.data?.notifications;

    if (!Array.isArray(items)) {
      console.error('Invalid notifications response:', response);
      throw new Error('Unable to load notifications right now. Please try again.');
    }

    const normalizedItems = normalizeNotifications(items);

    return buildCache(normalizedItems, Date.now());
  }, []);

  const loadNotifications = useCallback(
    async (
      mode: 'initial' | 'refresh' | 'background' | 'poll' = 'initial'
    ) => {
      const hasCache = !!NOTIFICATIONS_CACHE;

      if (mode !== 'refresh' && mode !== 'poll' && isCacheFresh(NOTIFICATIONS_CACHE)) {
        hydrateFromMemory();
        return;
      }

      if (mode === 'initial' && hasCache) {
        hydrateFromMemory();
        mode = 'background';
      }

      if (mode === 'refresh') setIsRefreshing(true);
      else if (mode === 'initial') setIsLoading(true);

      setErrorMessage(null);

      try {
        if (!INFLIGHT_FETCH) {
          INFLIGHT_FETCH = fetchNotifications().finally(() => {
            INFLIGHT_FETCH = null;
          }) as Promise<NotificationsCache>;
        }

        const next = await INFLIGHT_FETCH;

        await commitToCache(next);
        setNotifications(next.notifications);
        setUnreadCount(next.unreadCount);
      } catch (error: any) {
        console.error('Notification loading failed:', error);

        const kept = hydrateFromMemory();
        if (!kept) {
          setErrorMessage(
            error?.message || 'Unable to load notifications right now. Please try again.'
          );
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [commitToCache, fetchNotifications, hydrateFromMemory]
  );

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const bootstrap = async () => {
        if (!didBootstrapRef.current) {
          didBootstrapRef.current = true;

          const hydratedMemory = hydrateFromMemory();
          if (!hydratedMemory) {
            await hydrateFromStorage();
          }
        }

        if (!isActive) return;

        if (!didHydrateOnFocusRef.current) {
          didHydrateOnFocusRef.current = true;

          const hydrated = hydrateFromMemory() || (await hydrateFromStorage());
          if (!hydrated) {
            loadNotifications('initial');
            return;
          }
        }

        if (!isActive) return;

        // Always do a silent refresh on focus so new notifications appear quickly
        loadNotifications('poll');
      };

      void bootstrap();

      return () => {
        isActive = false;
      };
    }, [hydrateFromMemory, hydrateFromStorage, loadNotifications])
  );

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (intervalId) return;

      intervalId = setInterval(() => {
        loadNotifications('poll');
      }, POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (!intervalId) return;
      clearInterval(intervalId);
      intervalId = null;
    };

    startPolling();

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void loadNotifications('poll');
        startPolling();
        return;
      }

      stopPolling();
    });

    return () => {
      stopPolling();
      subscription.remove();
    };
  }, [loadNotifications]);

  const hasUnread = useMemo(() => unreadCount > 0, [unreadCount]);

  const infoCount = useMemo(
    () => notifications.filter((item) => item.severity === 'info').length,
    [notifications]
  );

  const warningCount = useMemo(
    () =>
      notifications.filter(
        (item) => item.severity === 'warning' || item.severity === 'critical'
      ).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => matchesFilter(item, selectedFilter));
  }, [notifications, selectedFilter]);

  const handleMarkAsRead = useCallback(
    async (item: NotificationItem) => {
      const id = item.documentId;
      if (!id || item.isRead) return;
      if (markingIds[id]) return;

      const nowIso = new Date().toISOString();
      const previousNotifications = notifications;

      setMarkingIds((prev) => ({ ...prev, [id]: true }));

      const optimisticNotifications = previousNotifications.map((notification) =>
        notification.documentId === id
          ? {
              ...notification,
              isRead: true,
              readAt: notification.readAt ?? nowIso,
            }
          : notification
      );

      setNotifications(optimisticNotifications);
      setUnreadCount(computeUnreadCount(optimisticNotifications));
      syncCacheAfterLocalUpdate(optimisticNotifications);

      try {
        const response = await apiRequest<MarkOneReadResponse>(`/notifications/${id}/read`, {
          method: 'POST',
        });

        const updatedIsRead = response?.data?.isRead;
        const updatedReadAt = response?.data?.readAt ?? nowIso;

        if (typeof updatedIsRead === 'boolean') {
          const serverNotifications = optimisticNotifications.map((notification) =>
            notification.documentId === id
              ? {
                  ...notification,
                  isRead: updatedIsRead,
                  readAt: updatedReadAt,
                }
              : notification
          );

          setNotifications(serverNotifications);
          setUnreadCount(computeUnreadCount(serverNotifications));
          syncCacheAfterLocalUpdate(serverNotifications);
        }
      } catch (error) {
        console.error('Mark notification as read failed:', error);

        setNotifications(previousNotifications);
        setUnreadCount(computeUnreadCount(previousNotifications));
        syncCacheAfterLocalUpdate(previousNotifications);
      } finally {
        setMarkingIds((prev) => ({ ...prev, [id]: false }));
      }
    },
    [markingIds, notifications, syncCacheAfterLocalUpdate]
  );

  const handleMarkAllAsRead = useCallback(async () => {
    if (isMarkingAll) return;

    setIsMarkingAll(true);

    const nowIso = new Date().toISOString();
    const previousNotifications = notifications;
    const previousUnreadCount = unreadCount;

    if (previousUnreadCount > 0) {
      const optimisticNotifications = previousNotifications.map((notification) => ({
        ...notification,
        isRead: true,
        readAt: notification.readAt ?? nowIso,
      }));

      setNotifications(optimisticNotifications);
      setUnreadCount(0);
      syncCacheAfterLocalUpdate(optimisticNotifications);
    }

    try {
      const response = await apiRequest<MarkAllReadResponse>('/notifications/read-all', {
        method: 'POST',
      });

      const updatedCount = response?.data?.updatedCount ?? 0;

      if (updatedCount === 0 && previousUnreadCount > 0) {
        setNotifications(previousNotifications);
        setUnreadCount(previousUnreadCount);
        syncCacheAfterLocalUpdate(previousNotifications);
      }
    } catch (error) {
      console.error('Mark all notifications as read failed:', error);

      setNotifications(previousNotifications);
      setUnreadCount(previousUnreadCount);
      syncCacheAfterLocalUpdate(previousNotifications);
    } finally {
      setIsMarkingAll(false);
    }
  }, [isMarkingAll, notifications, unreadCount, syncCacheAfterLocalUpdate]);

  const renderNotification = useCallback(
    ({ item }: { item: NotificationItem }) => {
      const id = item.documentId;
      const isBusy = id ? markingIds[id] === true : false;

      return <NotificationCard item={item} isBusy={isBusy} onPress={handleMarkAsRead} />;
    },
    [handleMarkAsRead, markingIds]
  );

  const keyExtractor = useCallback((item: NotificationItem) => item.documentId, []);

  if (isLoading) {
    return (
      <NotificationState
        mode="loading"
        title="Loading notifications..."
        description="Please wait a moment."
      />
    );
  }

  if (errorMessage) {
    return (
      <NotificationState
        mode="error"
        title={errorMessage}
        actionLabel="Try again"
        onActionPress={() => loadNotifications('initial')}
      />
    );
  }

  if (notifications.length === 0) {
    return (
      <NotificationState
        mode="empty"
        title="Notifications"
        description="You do not have any notifications yet."
      />
    );
  }

  return (
    <View className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]">
      <NotificationHeader
        unreadCount={unreadCount}
        hasUnread={hasUnread}
        isMarkingAll={isMarkingAll}
        onMarkAllAsRead={handleMarkAllAsRead}
      />

      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 }}>
        <View style={{ flexDirection: 'row' }}>
          {FILTER_OPTIONS.map((option, index) => {
            const isSelected = selectedFilter === option.key;
            const count =
              option.key === 'all'
                ? notifications.length
                : option.key === 'info'
                  ? infoCount
                  : warningCount;

            return (
              <Pressable
                key={option.key}
                onPress={() => setSelectedFilter(option.key)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 999,
                  backgroundColor: isSelected ? '#1C7C8C' : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: isSelected ? '#1C7C8C' : '#D7E5E8',
                  marginRight: index < FILTER_OPTIONS.length - 1 ? 10 : 0,
                }}
              >
                <Text
                  style={{
                    color: isSelected ? '#FFFFFF' : '#2F4B53',
                    fontSize: 13,
                    fontWeight: '700',
                  }}
                >
                  {option.label} ({count})
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={filteredNotifications}
        keyExtractor={keyExtractor}
        renderItem={renderNotification}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListEmptyComponent={
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingTop: 56,
              paddingHorizontal: 24,
            }}
          >
            <Text
              style={{
                fontSize: 18,
                fontWeight: '700',
                color: '#18343B',
                textAlign: 'center',
              }}
            >
              {selectedFilter === 'info'
                ? 'No information notifications'
                : 'No warning notifications'}
            </Text>

            <Text
              style={{
                marginTop: 8,
                fontSize: 14,
                lineHeight: 20,
                color: '#5A737A',
                textAlign: 'center',
                maxWidth: 320,
              }}
            >
              {selectedFilter === 'info'
                ? 'There are no informational notifications right now.'
                : 'There are no warning notifications right now.'}
            </Text>
          </View>
        }
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 6,
          paddingBottom: 120,
          flexGrow: filteredNotifications.length === 0 ? 1 : 0,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadNotifications('refresh')}
            tintColor="#1C7C8C"
            colors={['#1C7C8C']}
            progressBackgroundColor="#F8FBFB"
          />
        }
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={8}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews
      />
    </View>
  );
}