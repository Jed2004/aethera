import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import HistoryLineChart from '@/components/history/HistoryLineChart';
import { apiRequest } from '@/lib/api';
import type {
  DeviceHistoryResponse,
  HistoryPoint,
  RoomDashboardDevice,
  RoomListItem,
  RoomListResponse,
} from '@/types/history';

type RangeOption = '1h' | '24h';

type RoomDevicesResponse = {
  data?: {
    room?: {
      documentId: string;
      name: string;
    };
    devices?: RoomDashboardDevice[];
  };
};

const HISTORY_CACHE_TTL_MS = 60 * 1000;

type HistoryScreenCache = {
  rooms: RoomListItem[];
  roomsFetchedAt: number;

  devicesByRoom: Record<string, RoomDashboardDevice[]>;
  devicesFetchedAt: Record<string, number>;

  historyByKey: Record<string, DeviceHistoryResponse['data']>;
  historyFetchedAt: Record<string, number>;

  selectedRange: RangeOption;
};

const historyScreenCache: HistoryScreenCache = {
  rooms: [],
  roomsFetchedAt: 0,

  devicesByRoom: {},
  devicesFetchedAt: {},

  historyByKey: {},
  historyFetchedAt: {},

  selectedRange: '1h',
};

const isCacheFresh = (timestamp: number) => {
  if (!timestamp) return false;
  return Date.now() - timestamp < HISTORY_CACHE_TTL_MS;
};

const getRoomId = (room: RoomListItem): string =>
  typeof room.documentId === 'string' ? room.documentId : '';

const getDeviceUid = (device: Partial<RoomDashboardDevice> | null | undefined): string =>
  typeof device?.deviceUid === 'string' ? device.deviceUid : '';

const makeHistoryCacheKey = (deviceUid: string, range: RangeOption) =>
  `${deviceUid}::${range}`;

const lightColors = {
  screen: '#F4F7F7',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FBFB',
  border: '#DCE5E7',
  borderStrong: '#D6E0E2',
  text: '#0F1C20',
  textMuted: '#5E7278',
  textSoft: '#708388',
  primary: '#1C7C8C',
  primaryPressed: '#166977',
  primarySoft: '#E7F4F6',
  selectedText: '#FFFFFF',
  disabledSurface: '#E8EEEF',
  disabledText: '#91A0A5',
  error: '#A33A3A',
  errorSurface: '#FFF5F5',
  errorBorder: '#F0C7C7',
  loadingBadgeBg: '#FFFFFFE6',
  loadingBadgeBorder: '#D8E2E3',
  loadingBadgeText: '#476067',
  loadingBlock: '#EAF0F1',
};

const darkColors = {
  screen: '#0B1214',
  surface: '#10181B',
  surfaceMuted: '#0D1417',
  border: '#1E2A2E',
  borderStrong: '#223136',
  text: '#F2F7F7',
  textMuted: '#9CB0B5',
  textSoft: '#8FA4A9',
  primary: '#1C7C8C',
  primaryPressed: '#166977',
  primarySoft: '#16363D',
  selectedText: '#FFFFFF',
  disabledSurface: '#182125',
  disabledText: '#6F858B',
  error: '#FFB4B4',
  errorSurface: '#2A1515',
  errorBorder: '#5A2B2B',
  loadingBadgeBg: '#111A1D',
  loadingBadgeBorder: '#223136',
  loadingBadgeText: '#A8C0C4',
  loadingBlock: '#162125',
};

type Palette = typeof lightColors;

function LoadingSurface({
  colors,
  title,
  description,
}: {
  colors: Palette;
  title: string;
  description: string;
}) {
  return (
    <View
      style={[
        styles.loadingStatusCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <View
        style={[
          styles.loadingStatusIconWrap,
          {
            backgroundColor: colors.primarySoft,
            borderColor: colors.border,
          },
        ]}
      >
        <ActivityIndicator color={colors.primary} />
      </View>

      <View style={styles.loadingStatusContent}>
        <Text style={[styles.loadingStatusTitle, { color: colors.text }]}>
          {title}
        </Text>
        <Text style={[styles.loadingStatusText, { color: colors.textMuted }]}>
          {description}
        </Text>
      </View>
    </View>
  );
}

function LoadingSectionCard({
  colors,
  title,
  chipCount = 3,
}: {
  colors: Palette;
  title: string;
  chipCount?: number;
}) {
  return (
    <View
      style={[
        styles.sectionCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>

      <View style={styles.loadingChipRow}>
        {Array.from({ length: chipCount }).map((_, index) => (
          <View
            key={`${title}-${index}`}
            style={[
              styles.loadingChip,
              {
                backgroundColor: colors.loadingBlock,
                borderColor: colors.border,
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

function LoadingTrendCard({
  colors,
  title = 'Loading history',
  description = 'Preparing temperature and humidity trends for the selected device.',
}: {
  colors: Palette;
  title?: string;
  description?: string;
}) {
  return (
    <View
      style={[
        styles.loadingTrendCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.loadingTrendHeader}>
        <View>
          <Text style={[styles.loadingTrendTitle, { color: colors.text }]}>
            {title}
          </Text>
          <Text style={[styles.loadingTrendSubtitle, { color: colors.textMuted }]}>
            {description}
          </Text>
        </View>

        <View
          style={[
            styles.loadingTrendSpinnerWrap,
            {
              backgroundColor: colors.primarySoft,
              borderColor: colors.border,
            },
          ]}
        >
          <ActivityIndicator color={colors.primary} />
        </View>
      </View>

      <View
        style={[
          styles.loadingChartFrame,
          {
            backgroundColor: colors.surfaceMuted,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.loadingChartGrid}>
          <View
            style={[
              styles.loadingChartLine,
              { backgroundColor: colors.loadingBlock, width: '92%' },
            ]}
          />
          <View
            style={[
              styles.loadingChartLine,
              { backgroundColor: colors.loadingBlock, width: '86%' },
            ]}
          />
          <View
            style={[
              styles.loadingChartLine,
              { backgroundColor: colors.loadingBlock, width: '96%' },
            ]}
          />
          <View
            style={[
              styles.loadingChartLine,
              { backgroundColor: colors.loadingBlock, width: '74%' },
            ]}
          />
        </View>

        <View style={styles.loadingChartBars}>
          <View
            style={[
              styles.loadingChartBar,
              { backgroundColor: colors.loadingBlock, height: 44 },
            ]}
          />
          <View
            style={[
              styles.loadingChartBar,
              { backgroundColor: colors.loadingBlock, height: 70 },
            ]}
          />
          <View
            style={[
              styles.loadingChartBar,
              { backgroundColor: colors.loadingBlock, height: 56 },
            ]}
          />
          <View
            style={[
              styles.loadingChartBar,
              { backgroundColor: colors.loadingBlock, height: 88 },
            ]}
          />
          <View
            style={[
              styles.loadingChartBar,
              { backgroundColor: colors.loadingBlock, height: 62 },
            ]}
          />
          <View
            style={[
              styles.loadingChartBar,
              { backgroundColor: colors.loadingBlock, height: 80 },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

export default function HistoryScreen() {
  const colorScheme = useColorScheme();
  const colors = colorScheme === 'dark' ? darkColors : lightColors;

  const [rooms, setRooms] = useState<RoomListItem[]>(historyScreenCache.rooms);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [devices, setDevices] = useState<RoomDashboardDevice[]>([]);
  const [selectedDeviceUid, setSelectedDeviceUid] = useState<string>('');
  const [selectedRange, setSelectedRange] = useState<RangeOption>(
    historyScreenCache.selectedRange
  );
  const [pendingRange, setPendingRange] = useState<RangeOption | null>(null);
  const [historyData, setHistoryData] = useState<DeviceHistoryResponse['data'] | null>(null);

  const [isLoadingRooms, setIsLoadingRooms] = useState(historyScreenCache.rooms.length === 0);
  const [isLoadingDevices, setIsLoadingDevices] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isScreenActiveRef = useRef(false);

  const roomsRequestRef = useRef(0);
  const devicesRequestRef = useRef(0);
  const historyRequestRef = useRef(0);

  const roomsCacheRef = useRef<RoomListItem[]>(historyScreenCache.rooms);
  const devicesCacheRef = useRef<Record<string, RoomDashboardDevice[]>>(
    historyScreenCache.devicesByRoom
  );
  const historyCacheRef = useRef<Record<string, DeviceHistoryResponse['data']>>(
    historyScreenCache.historyByKey
  );

  const roomsFetchedAtRef = useRef(historyScreenCache.roomsFetchedAt);
  const devicesFetchedAtRef = useRef<Record<string, number>>(
    historyScreenCache.devicesFetchedAt
  );
  const historyFetchedAtRef = useRef<Record<string, number>>(
    historyScreenCache.historyFetchedAt
  );

  const syncRangeCache = useCallback((range: RangeOption) => {
    historyScreenCache.selectedRange = range;
  }, []);

  const clearDeviceAndHistoryState = useCallback(() => {
    setDevices([]);
    setSelectedDeviceUid('');
    setHistoryData(null);
  }, []);

  const loadRooms = useCallback(async (force = false): Promise<RoomListItem[]> => {
    const requestId = ++roomsRequestRef.current;

    const cachedRooms = roomsCacheRef.current;
    const hasFreshCache = Array.isArray(cachedRooms) && isCacheFresh(roomsFetchedAtRef.current);

    if (Array.isArray(cachedRooms) && isScreenActiveRef.current) {
      setRooms(cachedRooms);
    }

    if (!force && hasFreshCache) {
      return cachedRooms ?? [];
    }

    const response = await apiRequest<RoomListResponse>('/rooms', {
      method: 'GET',
    });

    const roomItems = response?.data;

    if (!Array.isArray(roomItems)) {
      console.error('Invalid room list response for history screen:', response);
      throw new Error('Unable to load rooms right now.');
    }

    roomsCacheRef.current = roomItems;
    roomsFetchedAtRef.current = Date.now();

    historyScreenCache.rooms = roomItems;
    historyScreenCache.roomsFetchedAt = roomsFetchedAtRef.current;

    if (!isScreenActiveRef.current || requestId !== roomsRequestRef.current) {
      return roomItems;
    }

    setRooms(roomItems);
    return roomItems;
  }, []);

  const loadDevicesForRoom = useCallback(
    async (roomId: string, force = false): Promise<RoomDashboardDevice[]> => {
      const requestId = ++devicesRequestRef.current;

      if (!roomId) {
        if (isScreenActiveRef.current && requestId === devicesRequestRef.current) {
          setDevices([]);
        }
        return [];
      }

      const cachedDevices = devicesCacheRef.current[roomId];
      const cachedAt = devicesFetchedAtRef.current[roomId] ?? 0;
      const hasFreshCache = Array.isArray(cachedDevices) && isCacheFresh(cachedAt);

      if (Array.isArray(cachedDevices) && isScreenActiveRef.current) {
        setDevices(cachedDevices);
      }

      if (!force && hasFreshCache) {
        return cachedDevices;
      }

      setIsLoadingDevices(true);

      try {
        const response = await apiRequest<RoomDevicesResponse>(`/rooms/${roomId}/devices`, {
          method: 'GET',
        });

        const roomDevices = response?.data?.devices;

        if (!Array.isArray(roomDevices)) {
          console.error('Invalid room devices response for history screen:', response);
          throw new Error('Unable to load devices right now.');
        }

        devicesCacheRef.current[roomId] = roomDevices;
        devicesFetchedAtRef.current[roomId] = Date.now();

        historyScreenCache.devicesByRoom = devicesCacheRef.current;
        historyScreenCache.devicesFetchedAt = devicesFetchedAtRef.current;

        if (!isScreenActiveRef.current || requestId !== devicesRequestRef.current) {
          return roomDevices;
        }

        setDevices(roomDevices);
        return roomDevices;
      } finally {
        if (isScreenActiveRef.current && requestId === devicesRequestRef.current) {
          setIsLoadingDevices(false);
        }
      }
    },
    []
  );

  const loadHistory = useCallback(
    async (
      deviceUid: string,
      range: RangeOption,
      force = false
    ): Promise<DeviceHistoryResponse['data'] | null> => {
      const requestId = ++historyRequestRef.current;

      if (!deviceUid) {
        if (isScreenActiveRef.current && requestId === historyRequestRef.current) {
          setHistoryData(null);
        }
        return null;
      }

      const cacheKey = makeHistoryCacheKey(deviceUid, range);
      const cachedHistory = historyCacheRef.current[cacheKey];
      const cachedAt = historyFetchedAtRef.current[cacheKey] ?? 0;
      const hasFreshCache = !!cachedHistory && isCacheFresh(cachedAt);

      if (cachedHistory && isScreenActiveRef.current) {
        setHistoryData(cachedHistory);
      } else if (isScreenActiveRef.current && requestId === historyRequestRef.current) {
        setHistoryData(null);
      }

      if (!force && hasFreshCache) {
        return cachedHistory;
      }

      setIsLoadingHistory(true);

      try {
        const response = await apiRequest<DeviceHistoryResponse>(
          `/telemetries/history/by-device/${deviceUid}?range=${range}`,
          {
            method: 'GET',
          }
        );

        if (!response?.data) {
          console.error('Invalid history response for history screen:', response);
          throw new Error('Unable to load history right now.');
        }

        historyCacheRef.current[cacheKey] = response.data;
        historyFetchedAtRef.current[cacheKey] = Date.now();

        historyScreenCache.historyByKey = historyCacheRef.current;
        historyScreenCache.historyFetchedAt = historyFetchedAtRef.current;

        if (!isScreenActiveRef.current || requestId !== historyRequestRef.current) {
          return response.data;
        }

        setHistoryData(response.data);
        return response.data;
      } finally {
        if (isScreenActiveRef.current && requestId === historyRequestRef.current) {
          setIsLoadingHistory(false);
        }
      }
    },
    []
  );

  const refreshAll = useCallback(
    async (force = false) => {
      try {
        setErrorMessage(null);
        setPendingRange(null);

        const roomItems = await loadRooms(force);

        if (!isScreenActiveRef.current) {
          return;
        }

        if (!selectedRoomId) {
          clearDeviceAndHistoryState();
          return;
        }

        const roomStillExists = roomItems.some((room) => getRoomId(room) === selectedRoomId);

        if (!roomStillExists) {
          setSelectedRoomId('');
          clearDeviceAndHistoryState();
          return;
        }

        const roomDevices = await loadDevicesForRoom(selectedRoomId, force);

        if (!isScreenActiveRef.current) {
          return;
        }

        setDevices(roomDevices);

        if (!selectedDeviceUid) {
          setHistoryData(null);
          return;
        }

        const deviceStillExists = roomDevices.some(
          (device) => getDeviceUid(device) === selectedDeviceUid
        );

        if (!deviceStillExists) {
          setSelectedDeviceUid('');
          setHistoryData(null);
          return;
        }

        await loadHistory(selectedDeviceUid, selectedRange, force);
      } catch (error: any) {
        console.error('History refresh failed:', error);

        if (isScreenActiveRef.current) {
          setErrorMessage(error?.message || 'Unable to load history right now.');
        }
      } finally {
        if (isScreenActiveRef.current) {
          setIsLoadingRooms(false);
          setIsRefreshing(false);
        }
      }
    },
    [
      clearDeviceAndHistoryState,
      loadDevicesForRoom,
      loadHistory,
      loadRooms,
      selectedDeviceUid,
      selectedRange,
      selectedRoomId,
    ]
  );

  useFocusEffect(
    useCallback(() => {
      isScreenActiveRef.current = true;

      setPendingRange(null);
      setErrorMessage(null);
      setSelectedRange(historyScreenCache.selectedRange);
      setRooms(historyScreenCache.rooms);

      if (selectedRoomId) {
        const cachedDevices = historyScreenCache.devicesByRoom[selectedRoomId] ?? [];
        setDevices(cachedDevices);
      } else {
        setDevices([]);
      }

      if (selectedDeviceUid) {
        const cacheKey = makeHistoryCacheKey(selectedDeviceUid, historyScreenCache.selectedRange);
        setHistoryData(historyScreenCache.historyByKey[cacheKey] ?? null);
      } else {
        setHistoryData(null);
      }

      setIsLoadingRooms(historyScreenCache.rooms.length === 0);

      void refreshAll(false);

      return () => {
        isScreenActiveRef.current = false;
      };
    }, [refreshAll, selectedDeviceUid, selectedRoomId])
  );

  const handleRefresh = useCallback(async () => {
    setPendingRange(null);
    setIsRefreshing(true);
    await refreshAll(true);
  }, [refreshAll]);

  const handleSelectRoom = useCallback(
    async (roomId: string) => {
      try {
        setErrorMessage(null);
        setPendingRange(null);

        if (!roomId) {
          setSelectedRoomId('');
          clearDeviceAndHistoryState();
          return;
        }

        setSelectedRoomId(roomId);
        setDevices([]);
        setSelectedDeviceUid('');
        setHistoryData(null);

        await loadDevicesForRoom(roomId, false);
      } catch (error: any) {
        console.error('Room selection failed:', error);

        if (isScreenActiveRef.current) {
          setErrorMessage(error?.message || 'Unable to load room devices.');
        }
      }
    },
    [clearDeviceAndHistoryState, loadDevicesForRoom]
  );

  const handleSelectDevice = useCallback(
    async (deviceUid: string) => {
      try {
        setErrorMessage(null);
        setPendingRange(null);

        if (!deviceUid) {
          setSelectedDeviceUid('');
          setHistoryData(null);
          return;
        }

        setSelectedDeviceUid(deviceUid);
        setHistoryData(null);

        await loadHistory(deviceUid, selectedRange, false);
      } catch (error: any) {
        console.error('Device selection failed:', error);

        if (isScreenActiveRef.current) {
          setErrorMessage(error?.message || 'Unable to load device history.');
        }
      }
    },
    [loadHistory, selectedRange]
  );

  const handleSelectRange = useCallback(
    async (range: RangeOption) => {
      const previousRange = selectedRange;

      try {
        setErrorMessage(null);

        if (!selectedDeviceUid || pendingRange || isLoadingHistory || range === selectedRange) {
          return;
        }

        setSelectedRange(range);
        syncRangeCache(range);
        setPendingRange(range);

        await loadHistory(selectedDeviceUid, range, false);
      } catch (error: any) {
        console.error('Range selection failed:', error);

        if (isScreenActiveRef.current) {
          setSelectedRange(previousRange);
          syncRangeCache(previousRange);
          setErrorMessage(error?.message || 'Unable to switch range.');
        }
      } finally {
        if (isScreenActiveRef.current) {
          setPendingRange(null);
        }
      }
    },
    [isLoadingHistory, loadHistory, pendingRange, selectedDeviceUid, selectedRange, syncRangeCache]
  );

  const populatedPoints = useMemo(() => {
    return (historyData?.points ?? []).filter((point) => point.sampleCount > 0);
  }, [historyData?.points]);

  const temperaturePoints = useMemo(() => {
    return populatedPoints.filter(
      (point): point is HistoryPoint =>
        typeof point.avgTemperature === 'number' && !Number.isNaN(point.avgTemperature)
    );
  }, [populatedPoints]);

  const humidityPoints = useMemo(() => {
    return populatedPoints.filter(
      (point): point is HistoryPoint =>
        typeof point.avgHumidity === 'number' && !Number.isNaN(point.avgHumidity)
    );
  }, [populatedPoints]);

  const hasAnyGraphData = useMemo(() => {
    return (
      Boolean(historyData?.hasDataInRange) &&
      (temperaturePoints.length > 0 || humidityPoints.length > 0)
    );
  }, [historyData?.hasDataInRange, humidityPoints.length, temperaturePoints.length]);

  const isRangeDisabled =
    !selectedDeviceUid || isLoadingDevices || isLoadingHistory || pendingRange !== null;

  const rangeStatusText =
    !selectedDeviceUid
      ? 'Choose a device first to enable range selection.'
      : isLoadingHistory && pendingRange
        ? `Loading ${pendingRange === '1h' ? '1 Hour' : '24 Hours'} data...`
        : null;

  if (isLoadingRooms) {
    return (
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={[styles.safeArea, { backgroundColor: colors.screen }]}
      >
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.container,
            styles.loadingScreenContainer,
            { backgroundColor: colors.screen },
          ]}
        >
          <View style={styles.loadingHero}>
            <View
              style={[
                styles.loadingBadge,
                {
                  backgroundColor: colors.loadingBadgeBg,
                  borderColor: colors.loadingBadgeBorder,
                },
              ]}
            >
              <Text style={[styles.loadingBadgeText, { color: colors.loadingBadgeText }]}>
                HISTORY
              </Text>
            </View>

            <Text style={[styles.loadingHeroTitle, { color: colors.text }]}>
              Loading history
            </Text>

            <Text style={[styles.loadingHeroSubtitle, { color: colors.textMuted }]}>
              Preparing temperature and humidity trends for your rooms and devices.
            </Text>
          </View>

          <LoadingSurface
            colors={colors}
            title="Syncing climate records"
            description="Fetching rooms, devices, and recent telemetry for your dashboard."
          />

          <LoadingSectionCard colors={colors} title="Room" chipCount={3} />
          <LoadingSectionCard colors={colors} title="Device" chipCount={3} />
          <LoadingSectionCard colors={colors} title="Range" chipCount={2} />

          <Text style={[styles.trendsTitle, { color: colors.text }]}>Trends</Text>

          <LoadingTrendCard
            colors={colors}
            title="Loading trends"
            description="Building your chart view with the latest available history."
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (errorMessage && rooms.length === 0) {
    return (
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={[styles.safeArea, { backgroundColor: colors.screen }]}
      >
        <View style={[styles.centered, { backgroundColor: colors.screen }]}>
          <Text style={[styles.errorText, { color: colors.error }]}>{errorMessage}</Text>

          <Pressable
            style={[styles.retryButton, { backgroundColor: colors.primary }]}
            onPress={handleRefresh}
          >
            <Text style={[styles.retryButtonText, { color: colors.selectedText }]}>
              Try again
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: colors.screen }]}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.screen }}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        bounces={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>History</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Temperature and humidity trends.
          </Text>
        </View>

        {errorMessage ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.errorSurface,
                borderColor: colors.errorBorder,
              },
            ]}
          >
            <Text style={[styles.errorBannerText, { color: colors.error }]}>
              Warning • {errorMessage}
            </Text>
          </View>
        ) : null}

        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Room</Text>

          {rooms.length === 0 ? (
            <View
              style={[
                styles.emptyInlineBox,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.emptyInlineText, { color: colors.textMuted }]}>
                No rooms yet. Add a room first to view device history.
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {rooms.map((room) => {
                const roomId = getRoomId(room);
                const isSelected = roomId === selectedRoomId;
                const isDisabled = !roomId;

                return (
                  <Pressable
                    key={roomId || `${room.name}-${String(room.id ?? Math.random())}`}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surface,
                        borderColor: isSelected ? colors.primary : colors.borderStrong,
                      },
                      isDisabled && {
                        backgroundColor: colors.disabledSurface,
                        borderColor: colors.border,
                        opacity: 0.72,
                      },
                    ]}
                    onPress={() => handleSelectRoom(roomId)}
                    disabled={isDisabled}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: isSelected ? colors.selectedText : colors.text,
                        },
                        isDisabled && {
                          color: colors.disabledText,
                        },
                      ]}
                    >
                      {room.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Device</Text>

          {rooms.length === 0 ? (
            <View
              style={[
                styles.emptyInlineBox,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.emptyInlineText, { color: colors.textMuted }]}>
                Add a room first to load devices.
              </Text>
            </View>
          ) : !selectedRoomId ? (
            <View
              style={[
                styles.emptyInlineBox,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.emptyInlineText, { color: colors.textMuted }]}>
                Choose a room to load its devices.
              </Text>
            </View>
          ) : isLoadingDevices ? (
            <View
              style={[
                styles.inlineLoadingCard,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.inlineLoadingIconWrap,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.border,
                  },
                ]}
              >
                <ActivityIndicator size="small" color={colors.primary} />
              </View>

              <View style={styles.inlineLoadingContent}>
                <Text style={[styles.inlineLoadingTitle, { color: colors.text }]}>
                  Loading devices
                </Text>
                <Text style={[styles.inlineLoadingText, { color: colors.textMuted }]}>
                  Fetching available sensors for the selected room.
                </Text>
              </View>
            </View>
          ) : devices.length === 0 ? (
            <View
              style={[
                styles.emptyInlineBox,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.emptyInlineText, { color: colors.textMuted }]}>
                No devices in this room yet.
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {devices.map((device) => {
                const deviceUid = getDeviceUid(device);
                const isSelected = deviceUid === selectedDeviceUid;
                const isDisabled = !deviceUid;
                const label = device.displayName || deviceUid || 'Unnamed device';

                return (
                  <Pressable
                    key={device.documentId || deviceUid || label}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surface,
                        borderColor: isSelected ? colors.primary : colors.borderStrong,
                      },
                      isDisabled && {
                        backgroundColor: colors.disabledSurface,
                        borderColor: colors.border,
                        opacity: 0.72,
                      },
                    ]}
                    onPress={() => handleSelectDevice(deviceUid)}
                    disabled={isDisabled}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: isSelected ? colors.selectedText : colors.text,
                        },
                        isDisabled && {
                          color: colors.disabledText,
                        },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Range</Text>

          <View style={styles.rangeRow}>
            <Pressable
              style={[
                styles.rangeButton,
                {
                  backgroundColor: selectedRange === '1h' ? colors.primary : colors.surfaceMuted,
                  borderColor: selectedRange === '1h' ? colors.primary : colors.borderStrong,
                },
                isRangeDisabled && {
                  backgroundColor: colors.disabledSurface,
                  borderColor: colors.border,
                  opacity: 0.72,
                },
              ]}
              onPress={() => handleSelectRange('1h')}
              disabled={isRangeDisabled}
            >
              <Text
                style={[
                  styles.rangeButtonText,
                  {
                    color: selectedRange === '1h' ? colors.selectedText : colors.text,
                  },
                  isRangeDisabled && {
                    color: colors.disabledText,
                  },
                ]}
              >
                1 Hour
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.rangeButton,
                {
                  backgroundColor: selectedRange === '24h' ? colors.primary : colors.surfaceMuted,
                  borderColor: selectedRange === '24h' ? colors.primary : colors.borderStrong,
                },
                isRangeDisabled && {
                  backgroundColor: colors.disabledSurface,
                  borderColor: colors.border,
                  opacity: 0.72,
                },
              ]}
              onPress={() => handleSelectRange('24h')}
              disabled={isRangeDisabled}
            >
              <Text
                style={[
                  styles.rangeButtonText,
                  {
                    color: selectedRange === '24h' ? colors.selectedText : colors.text,
                  },
                  isRangeDisabled && {
                    color: colors.disabledText,
                  },
                ]}
              >
                24 Hours
              </Text>
            </Pressable>
          </View>

          {rangeStatusText ? (
            <Text style={[styles.rangeHelperText, { color: colors.textSoft }]}>
              {rangeStatusText}
            </Text>
          ) : null}
        </View>

        <Text style={[styles.trendsTitle, { color: colors.text }]}>Trends</Text>

        {isLoadingHistory ? (
          <LoadingTrendCard
            colors={colors}
            title="Loading history"
            description={
              pendingRange
                ? `Preparing ${pendingRange === '1h' ? '1 Hour' : '24 Hours'} trend data for the selected device.`
                : 'Preparing temperature and humidity trends for the selected device.'
            }
          />
        ) : rooms.length === 0 ? (
          <View
            style={[
              styles.emptyStateCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
              No rooms available
            </Text>
            <Text style={[styles.emptyStateText, { color: colors.textMuted }]}>
              Add a room first to start viewing history.
            </Text>
          </View>
        ) : !selectedRoomId ? (
          <View
            style={[
              styles.emptyStateCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
              No room selected
            </Text>
            <Text style={[styles.emptyStateText, { color: colors.textMuted }]}>
              Choose a room to list its devices.
            </Text>
          </View>
        ) : devices.length === 0 ? (
          <View
            style={[
              styles.emptyStateCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
              No devices available
            </Text>
            <Text style={[styles.emptyStateText, { color: colors.textMuted }]}>
              This room does not have any devices yet.
            </Text>
          </View>
        ) : !selectedDeviceUid ? (
          <View
            style={[
              styles.emptyStateCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
              No device selected
            </Text>
            <Text style={[styles.emptyStateText, { color: colors.textMuted }]}>
              Choose a device to view trends for the selected range.
            </Text>
          </View>
        ) : historyData?.hasDataInRange === false || !hasAnyGraphData ? (
          <View
            style={[
              styles.emptyStateCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.emptyStateTitle, { color: colors.text }]}>No data</Text>
            <Text style={[styles.emptyStateText, { color: colors.textMuted }]}>
              No telemetry for this range.
            </Text>
          </View>
        ) : (
          <>
            {temperaturePoints.length > 0 ? (
              <HistoryLineChart
                title="Average Temperature"
                points={temperaturePoints}
                color="#DC2626"
                valueAccessor={(point) => point.avgTemperature}
                unit="°C"
                range={selectedRange}
              />
            ) : (
              <View
                style={[
                  styles.emptyStateCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
                  Temperature unavailable
                </Text>
                <Text style={[styles.emptyStateText, { color: colors.textMuted }]}>
                  No temperature data for this range.
                </Text>
              </View>
            )}

            {humidityPoints.length > 0 ? (
              <HistoryLineChart
                title="Average Humidity"
                points={humidityPoints}
                color="#2563EB"
                valueAccessor={(point) => point.avgHumidity}
                unit="%"
                range={selectedRange}
              />
            ) : (
              <View
                style={[
                  styles.emptyStateCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
                  Humidity unavailable
                </Text>
                <Text style={[styles.emptyStateText, { color: colors.textMuted }]}>
                  No humidity data for this range.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 120,
  },
  loadingScreenContainer: {
    flexGrow: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  header: {
    marginBottom: 6,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
  },
  helperText: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 13.5,
  },

  loadingHero: {
    marginBottom: 14,
  },
  loadingBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  loadingBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  loadingHeroTitle: {
    marginTop: 18,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '600',
    letterSpacing: -0.9,
  },
  loadingHeroSubtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
  },
  loadingStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 28,
    padding: 16,
    marginTop: 4,
    marginBottom: 12,
  },
  loadingStatusIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingStatusContent: {
    flex: 1,
    marginLeft: 14,
  },
  loadingStatusTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  loadingStatusText: {
    marginTop: 4,
    fontSize: 13.5,
    lineHeight: 19,
  },

  sectionCard: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 28,
    padding: 16,
  },
  sectionTitle: {
    marginBottom: 12,
    fontSize: 15,
    fontWeight: '700',
  },

  loadingChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  loadingChip: {
    height: 42,
    minWidth: 88,
    borderRadius: 999,
    borderWidth: 1,
  },

  chipRow: {
    paddingBottom: 2,
    gap: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },

  rangeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  rangeButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  rangeButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  rangeHelperText: {
    marginTop: 10,
    fontSize: 12.5,
    lineHeight: 18,
  },

  emptyInlineBox: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
  },
  emptyInlineText: {
    fontSize: 13,
    lineHeight: 18,
  },

  inlineLoadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  inlineLoadingIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineLoadingContent: {
    flex: 1,
    marginLeft: 12,
  },
  inlineLoadingTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  inlineLoadingText: {
    marginTop: 3,
    fontSize: 13.5,
    lineHeight: 19,
  },

  inlineLoadingLarge: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 20,
  },

  trendsTitle: {
    marginTop: 18,
    marginBottom: 10,
    fontSize: 16,
    fontWeight: '700',
  },

  loadingTrendCard: {
    marginTop: 2,
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
  },
  loadingTrendHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  loadingTrendTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  loadingTrendSubtitle: {
    marginTop: 6,
    fontSize: 13.5,
    lineHeight: 19,
    maxWidth: 260,
  },
  loadingTrendSpinnerWrap: {
    width: 44,
    height: 44,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingChartFrame: {
    marginTop: 16,
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
  },
  loadingChartGrid: {
    gap: 10,
  },
  loadingChartLine: {
    height: 8,
    borderRadius: 999,
    opacity: 0.9,
  },
  loadingChartBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 22,
    height: 92,
  },
  loadingChartBar: {
    flex: 1,
    borderRadius: 999,
    opacity: 0.95,
  },

  emptyStateCard: {
    marginTop: 2,
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyStateText: {
    marginTop: 6,
    fontSize: 13.5,
    lineHeight: 19,
  },

  errorText: {
    marginBottom: 14,
    textAlign: 'center',
    fontSize: 13.5,
    lineHeight: 20,
  },
  errorBanner: {
    marginTop: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '600',
  },

  retryButton: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});