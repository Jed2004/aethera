import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, type AppStateStatus } from 'react-native';
import { useFocusEffect } from 'expo-router';

import {
  registerOrConnectDevice,
  updateDevice,
  type RegisterOrConnectDeviceInput,
  type RegisterOrConnectDeviceResult,
  type UpdateDeviceInput,
} from '@/services/deviceService';
import { getRoomDashboard, getRooms } from '@/services/roomServices';
import type {
  RoomDashboardData,
  RoomDashboardTelemetryItem,
  RoomListItem,
} from '@/types/room';

type RoomDetailsState = {
  loading: boolean;
  error: string | null;
  data: RoomDashboardData | null;
};

type LoadRoomDetailsOptions = {
  silent?: boolean;
  force?: boolean;
};

type LoadRoomsOptions = {
  silent?: boolean;
  force?: boolean;
};

type CachedRoomDetailsEntry = {
  state: RoomDetailsState;
  updatedAt: number;
};

const AUTO_REFRESH_INTERVAL = 5_000;
const ROOMS_CACHE_TTL = 60_000; // 1 minute
const ROOM_DETAILS_CACHE_TTL = 10_000; // 10 seconds
const ROOM_NOT_FOUND_MESSAGE = 'The requested resource could not be found.';

const dashboardCache: {
  rooms: RoomListItem[];
  roomsUpdatedAt: number;
  selectedRoomId: string | null;
  roomDetails: Record<string, CachedRoomDetailsEntry>;
} = {
  rooms: [],
  roomsUpdatedAt: 0,
  selectedRoomId: null,
  roomDetails: {},
};

function hasRoomsCache() {
  return dashboardCache.roomsUpdatedAt > 0;
}

function isRoomsCacheFresh() {
  if (!hasRoomsCache()) return false;
  return Date.now() - dashboardCache.roomsUpdatedAt < ROOMS_CACHE_TTL;
}

function isRoomDetailsCacheFresh(roomId: string) {
  const cached = dashboardCache.roomDetails[roomId];
  if (!cached?.state?.data) return false;
  return Date.now() - cached.updatedAt < ROOM_DETAILS_CACHE_TTL;
}

function getInitialRoomDetailsMap(): Record<string, RoomDetailsState> {
  const entries = Object.entries(dashboardCache.roomDetails).map(([roomId, value]) => [
    roomId,
    value.state,
  ]);

  return Object.fromEntries(entries);
}

function roomExistsInList(roomList: RoomListItem[], roomId: string | null | undefined) {
  if (!roomId) return false;
  return roomList.some((room) => room.documentId === roomId);
}

function removeRoomById(roomList: RoomListItem[], roomId: string) {
  return roomList.filter((room) => room.documentId !== roomId);
}

function getNormalizedSelectedRoomId(
  roomList: RoomListItem[],
  preferredRoomId?: string | null,
  excludedRoomId?: string | null
): string | null {
  const filteredRooms = excludedRoomId
    ? roomList.filter((room) => room.documentId !== excludedRoomId)
    : roomList;

  if (
    preferredRoomId &&
    preferredRoomId !== excludedRoomId &&
    roomExistsInList(filteredRooms, preferredRoomId)
  ) {
    return preferredRoomId;
  }

  if (
    dashboardCache.selectedRoomId &&
    dashboardCache.selectedRoomId !== excludedRoomId &&
    roomExistsInList(filteredRooms, dashboardCache.selectedRoomId)
  ) {
    return dashboardCache.selectedRoomId;
  }

  return filteredRooms[0]?.documentId ?? null;
}

function getSafeInitialSelectedRoomId() {
  return getNormalizedSelectedRoomId(dashboardCache.rooms, dashboardCache.selectedRoomId);
}

function isRoomNotFoundError(error: unknown) {
  if (!(error instanceof Error)) return false;
  return error.message === ROOM_NOT_FOUND_MESSAGE;
}

export function useRoomsDashboard() {
  const [rooms, setRooms] = useState<RoomListItem[]>(() => dashboardCache.rooms);
  const [isLoadingRooms, setIsLoadingRooms] = useState(() => !hasRoomsCache());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRefreshingSelectedRoom, setIsRefreshingSelectedRoom] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(() =>
    getSafeInitialSelectedRoomId()
  );
  const [roomDetailsMap, setRoomDetailsMap] = useState<Record<string, RoomDetailsState>>(
    () => getInitialRoomDetailsMap()
  );
  const [deviceSubmittingId, setDeviceSubmittingId] = useState<string | null>(null);
  const [deviceConnectionSubmittingKey, setDeviceConnectionSubmittingKey] = useState<
    string | null
  >(null);

  const [isAppActive, setIsAppActive] = useState(AppState.currentState === 'active');
  const [isScreenFocused, setIsScreenFocused] = useState(false);

  /**
   * Refs to avoid stale values inside listeners / intervals
   */
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const selectedRoomIdRef = useRef<string | null>(selectedRoomId);
  const isScreenFocusedRef = useRef(false);
  const isRefreshingSelectedRoomRef = useRef(false);

  /**
   * Hard gate for all automatic API work.
   * When Home is not focused, auto-fetch should stop.
   */
  const canAutoFetchRef = useRef(false);

  /**
   * Prevent overlapping refresh requests
   */
  const isSilentRefreshInFlightRef = useRef(false);
  const isRoomsRefreshInFlightRef = useRef(false);

  /**
   * Session-local blacklist of rooms that already failed dashboard lookup.
   * This prevents the same dead/unauthorized room from being reselected repeatedly
   * even if the room list endpoint still returns it temporarily/inconsistently.
   */
  const invalidRoomIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    selectedRoomIdRef.current = selectedRoomId;
    dashboardCache.selectedRoomId = selectedRoomId;
  }, [selectedRoomId]);

  useEffect(() => {
    isScreenFocusedRef.current = isScreenFocused;
    canAutoFetchRef.current = isScreenFocused && appStateRef.current === 'active';
  }, [isScreenFocused]);

  useEffect(() => {
    isRefreshingSelectedRoomRef.current = isRefreshingSelectedRoom;
  }, [isRefreshingSelectedRoom]);

  const sanitizeRooms = useCallback((roomList: RoomListItem[]) => {
    if (invalidRoomIdsRef.current.size === 0) {
      return roomList;
    }

    return roomList.filter((room) => {
      const roomId = room.documentId ?? '';
      return !roomId || !invalidRoomIdsRef.current.has(roomId);
    });
  }, []);

  const syncRoomsState = useCallback(
    (
      nextRooms: RoomListItem[],
      preferredRoomId?: string | null,
      excludedRoomId?: string | null
    ) => {
      const sanitizedRooms = sanitizeRooms(nextRooms);

      dashboardCache.rooms = sanitizedRooms;
      dashboardCache.roomsUpdatedAt = Date.now();

      const nextSelectedRoomId = getNormalizedSelectedRoomId(
        sanitizedRooms,
        preferredRoomId ?? selectedRoomIdRef.current,
        excludedRoomId
      );

      dashboardCache.selectedRoomId = nextSelectedRoomId;
      selectedRoomIdRef.current = nextSelectedRoomId;

      setRooms(sanitizedRooms);
      setSelectedRoomId(nextSelectedRoomId);

      return nextSelectedRoomId;
    },
    [sanitizeRooms]
  );

  const setAndCacheRoomState = useCallback((roomId: string, nextState: RoomDetailsState) => {
    dashboardCache.roomDetails[roomId] = {
      state: nextState,
      updatedAt: nextState.data
        ? Date.now()
        : dashboardCache.roomDetails[roomId]?.updatedAt ?? 0,
    };

    setRoomDetailsMap((prev) => ({
      ...prev,
      [roomId]: nextState,
    }));
  }, []);

  const normalizeSelectedRoomFromCurrentRooms = useCallback(
    (preferredRoomId?: string | null, excludedRoomId?: string | null) => {
      const sanitizedRooms = sanitizeRooms(dashboardCache.rooms);

      if (sanitizedRooms !== dashboardCache.rooms) {
        dashboardCache.rooms = sanitizedRooms;
      }

      const nextSelectedRoomId = getNormalizedSelectedRoomId(
        sanitizedRooms,
        preferredRoomId ?? selectedRoomIdRef.current,
        excludedRoomId
      );

      dashboardCache.selectedRoomId = nextSelectedRoomId;
      selectedRoomIdRef.current = nextSelectedRoomId;

      setRooms(sanitizedRooms);
      setSelectedRoomId(nextSelectedRoomId);

      return nextSelectedRoomId;
    },
    [sanitizeRooms]
  );

  const evictInvalidRoom = useCallback(
    (roomId: string) => {
      invalidRoomIdsRef.current.add(roomId);

      delete dashboardCache.roomDetails[roomId];

      setRoomDetailsMap((prev) => {
        if (!(roomId in prev)) return prev;

        const next = { ...prev };
        delete next[roomId];
        return next;
      });

      const nextRooms = removeRoomById(dashboardCache.rooms, roomId);
      syncRoomsState(nextRooms, null, roomId);
    },
    [syncRoomsState]
  );

  const loadRooms = useCallback(
    async (isRefresh = false, options: LoadRoomsOptions = {}): Promise<RoomListItem[]> => {
      const { silent = false, force = isRefresh } = options;

      /**
       * Reuse cache if still fresh and not forced.
       * IMPORTANT:
       * An empty room array is still a valid cached result.
       */
      if (!force && isRoomsCacheFresh()) {
        normalizeSelectedRoomFromCurrentRooms();
        setErrorMessage(null);
        setIsLoadingRooms(false);

        if (isRefresh) {
          setIsRefreshing(false);
        }

        return dashboardCache.rooms;
      }

      /**
       * Prevent overlapping room-list requests
       */
      if (isRoomsRefreshInFlightRef.current) {
        return dashboardCache.rooms;
      }

      try {
        isRoomsRefreshInFlightRef.current = true;

        if (!silent) {
          if (isRefresh) {
            setIsRefreshing(true);
          } else if (!hasRoomsCache()) {
            setIsLoadingRooms(true);
          }
        }

        setErrorMessage(null);

        const result = await getRooms();
        const nextSelectedRoomId = syncRoomsState(result);

        /**
         * If the currently selected room disappeared after a fresh room-list load,
         * clear any stale room-level error banner. The UI should now follow the new
         * normalized room (or no room at all).
         */
        if (!nextSelectedRoomId) {
          setErrorMessage(null);
        }

        return dashboardCache.rooms;
      } catch (error) {
        console.error('Home room loading failed:', error);

        /**
         * Only show a hard error if we truly have no cached rooms result yet.
         * A previously fetched empty room list is valid cache.
         */
        if (!hasRoomsCache()) {
          setErrorMessage('Unable to load your rooms right now. Please try again.');
        }

        return dashboardCache.rooms;
      } finally {
        isRoomsRefreshInFlightRef.current = false;
        setIsLoadingRooms(false);
        setIsRefreshing(false);
      }
    },
    [normalizeSelectedRoomFromCurrentRooms, syncRoomsState]
  );

  const loadRoomDetails = useCallback(
    async (
      roomId: string,
      options: LoadRoomDetailsOptions = {}
    ): Promise<RoomDashboardData | null> => {
      if (!roomId) return null;

      /**
       * Never request details for a room that is not in the current room list.
       * Normalize selection first.
       */
      if (hasRoomsCache() && !roomExistsInList(dashboardCache.rooms, roomId)) {
        normalizeSelectedRoomFromCurrentRooms(null, roomId);
        return null;
      }

      /**
       * Never request details for a room already marked invalid in this session.
       */
      if (invalidRoomIdsRef.current.has(roomId)) {
        normalizeSelectedRoomFromCurrentRooms(null, roomId);
        return null;
      }

      const { silent = false, force = false } = options;
      const cachedEntry = dashboardCache.roomDetails[roomId];

      /**
       * Reuse fresh cached room details immediately
       */
      if (!force && isRoomDetailsCacheFresh(roomId)) {
        if (cachedEntry?.state) {
          setRoomDetailsMap((prev) => {
            if (prev[roomId] === cachedEntry.state) {
              return prev;
            }

            return {
              ...prev,
              [roomId]: cachedEntry.state,
            };
          });
        }

        return cachedEntry?.state?.data ?? null;
      }

      /**
       * If we're not doing a silent refresh, show loading state.
       * Keep cached data visible if available.
       */
      if (!silent) {
        setRoomDetailsMap((prev) => ({
          ...prev,
          [roomId]: {
            loading: true,
            error: null,
            data: prev[roomId]?.data ?? cachedEntry?.state?.data ?? null,
          },
        }));
      }

      try {
        const dashboard = await getRoomDashboard(roomId);

        /**
         * If this room was previously marked invalid but now loads successfully,
         * allow it again in the current session.
         */
        if (invalidRoomIdsRef.current.has(roomId)) {
          invalidRoomIdsRef.current.delete(roomId);
        }

        const nextState: RoomDetailsState = {
          loading: false,
          error: null,
          data: dashboard,
        };

        setAndCacheRoomState(roomId, nextState);
        return dashboard;
      } catch (error: unknown) {
        console.error('Room details loading failed:', error);

        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load room details right now. Please try again.';

        const nextState: RoomDetailsState = {
          loading: false,
          error: message,
          data: cachedEntry?.state?.data ?? null,
        };

        setAndCacheRoomState(roomId, nextState);

        /**
         * If the selected room no longer exists / is no longer accessible,
         * immediately evict it locally so we stop retrying the dead room ID.
         * Then refresh rooms silently in the background and keep excluding that room.
         */
        if (isRoomNotFoundError(error)) {
          evictInvalidRoom(roomId);

          const refreshedRooms = await loadRooms(false, {
            silent: true,
            force: true,
          });

          syncRoomsState(
            refreshedRooms,
            selectedRoomIdRef.current === roomId ? null : selectedRoomIdRef.current,
            roomId
          );
        }

        /**
         * Do not rethrow here.
         * The hook already stores error state for the UI, and automatic callers
         * should not produce uncaught promise rejections.
         */
        return null;
      }
    },
    [
      evictInvalidRoom,
      loadRooms,
      normalizeSelectedRoomFromCurrentRooms,
      setAndCacheRoomState,
      syncRoomsState,
    ]
  );

  /**
   * Silent refresh for polling / resume-from-background / stale focus return
   * Does not trigger the manual loading button UI
   */
  const refreshSelectedRoomSilently = useCallback(
    async (roomId?: string | null, force = false) => {
      const targetRoomId = roomId ?? selectedRoomIdRef.current;
      if (!targetRoomId) return;
      if (invalidRoomIdsRef.current.has(targetRoomId)) return;

      /**
       * Never run automatic silent refresh while Home is not focused/active.
       */
      if (!canAutoFetchRef.current) {
        return;
      }

      if (isRefreshingSelectedRoomRef.current || isSilentRefreshInFlightRef.current) {
        return;
      }

      if (!force && isRoomDetailsCacheFresh(targetRoomId)) {
        return;
      }

      try {
        isSilentRefreshInFlightRef.current = true;
        await loadRoomDetails(targetRoomId, { silent: true, force });
      } finally {
        isSilentRefreshInFlightRef.current = false;
      }
    },
    [loadRoomDetails]
  );

  /**
   * Mount bootstrap fallback.
   *
   * This prevents the initial room load from depending only on useFocusEffect.
   * If cache already exists (including an empty cached result), hydrate immediately.
   * If cache does not exist yet, trigger the initial room load here as a fallback.
   */
  useEffect(() => {
    if (hasRoomsCache()) {
      normalizeSelectedRoomFromCurrentRooms();
      setIsLoadingRooms(false);
      setErrorMessage(null);
      return;
    }

    void loadRooms(false, { force: true });
  }, [loadRooms, normalizeSelectedRoomFromCurrentRooms]);

  /**
   * Track screen focus
   *
   * IMPORTANT:
   * - Do not reload every time the screen gets focus
   * - Use cache immediately
   * - Refresh only when cache is stale or missing
   * - Abort follow-up automatic fetches if Home is no longer focused
   */
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;

      setIsScreenFocused(true);
      isScreenFocusedRef.current = true;
      canAutoFetchRef.current = appStateRef.current === 'active';

      const isStillActive = () =>
        isMounted && isScreenFocusedRef.current && canAutoFetchRef.current;

      const hydrateAndRefreshIfNeeded = async () => {
        /**
         * 1) If we already have any cached rooms result (including empty),
         * show it instantly and avoid spinner.
         */
        if (hasRoomsCache() && isMounted) {
          normalizeSelectedRoomFromCurrentRooms();
          setIsLoadingRooms(false);
          setErrorMessage(null);
        }

        if (!isStillActive()) {
          return;
        }

        /**
         * 2) Refresh rooms only if cache is missing
         */
        if (!hasRoomsCache()) {
          const roomList = await loadRooms(false, { force: true });

          if (!isStillActive()) {
            return;
          }

          const targetRoomId = getNormalizedSelectedRoomId(
            roomList,
            selectedRoomIdRef.current
          );

          if (
            targetRoomId &&
            !invalidRoomIdsRef.current.has(targetRoomId) &&
            !isRoomDetailsCacheFresh(targetRoomId) &&
            isStillActive()
          ) {
            await loadRoomDetails(targetRoomId, {
              silent: Boolean(dashboardCache.roomDetails[targetRoomId]?.state?.data),
              force: true,
            });
          }

          return;
        }

        if (!isStillActive()) {
          return;
        }

        /**
         * 3) Refresh rooms silently if stale
         */
        if (!isRoomsCacheFresh()) {
          void loadRooms(false, { silent: true, force: true });
        }

        /**
         * 4) Refresh selected room details only if stale or missing
         */
        const targetRoomId = selectedRoomIdRef.current ?? getSafeInitialSelectedRoomId();

        if (
          targetRoomId &&
          roomExistsInList(dashboardCache.rooms, targetRoomId) &&
          !invalidRoomIdsRef.current.has(targetRoomId) &&
          isStillActive()
        ) {
          const hasCachedData = Boolean(dashboardCache.roomDetails[targetRoomId]?.state?.data);

          if (!hasCachedData) {
            void loadRoomDetails(targetRoomId, { silent: false, force: false });
          } else if (!isRoomDetailsCacheFresh(targetRoomId)) {
            void loadRoomDetails(targetRoomId, {
              silent: true,
              force: true,
            });
          }
        }
      };

      void hydrateAndRefreshIfNeeded();

      return () => {
        isMounted = false;
        setIsScreenFocused(false);
        isScreenFocusedRef.current = false;
        canAutoFetchRef.current = false;
      };
    }, [loadRoomDetails, loadRooms, normalizeSelectedRoomFromCurrentRooms])
  );

  /**
   * Initial room details fetch when selected room changes
   * - if not cached yet -> fetch normally
   * - if cached but stale -> keep showing cache and refresh silently
   *
   * IMPORTANT:
   * This should only auto-run while Home is actually focused.
   */
  useEffect(() => {
    if (!selectedRoomId) return;
    if (!isScreenFocusedRef.current) return;
    if (invalidRoomIdsRef.current.has(selectedRoomId)) {
      normalizeSelectedRoomFromCurrentRooms(null, selectedRoomId);
      return;
    }

    if (!roomExistsInList(dashboardCache.rooms, selectedRoomId)) {
      normalizeSelectedRoomFromCurrentRooms(null, selectedRoomId);
      return;
    }

    const cached = dashboardCache.roomDetails[selectedRoomId];

    if (!cached?.state?.data && !cached?.state?.loading) {
      void loadRoomDetails(selectedRoomId);
      return;
    }

    if (cached?.state?.data && !isRoomDetailsCacheFresh(selectedRoomId)) {
      void refreshSelectedRoomSilently(selectedRoomId);
    }
  }, [
    loadRoomDetails,
    normalizeSelectedRoomFromCurrentRooms,
    refreshSelectedRoomSilently,
    selectedRoomId,
  ]);

  const handleSelectRoom = useCallback(
    (roomId: string) => {
      if (!roomId) return;
      if (invalidRoomIdsRef.current.has(roomId)) {
        normalizeSelectedRoomFromCurrentRooms(null, roomId);
        return;
      }

      if (!roomExistsInList(dashboardCache.rooms, roomId)) {
        normalizeSelectedRoomFromCurrentRooms(null, roomId);
        return;
      }

      setSelectedRoomId(roomId);
      selectedRoomIdRef.current = roomId;
      dashboardCache.selectedRoomId = roomId;

      /**
       * If Home is not currently focused, do not auto-fetch.
       * Let focus hydration handle it when the screen becomes active again.
       */
      if (!isScreenFocusedRef.current) {
        return;
      }

      const cached = dashboardCache.roomDetails[roomId];

      if (!cached?.state?.data && !cached?.state?.loading) {
        void loadRoomDetails(roomId);
        return;
      }

      if (!isRoomDetailsCacheFresh(roomId)) {
        void refreshSelectedRoomSilently(roomId);
      }
    },
    [loadRoomDetails, normalizeSelectedRoomFromCurrentRooms, refreshSelectedRoomSilently]
  );

  const handleRefreshSelectedRoom = useCallback(async () => {
    if (
      !selectedRoomId ||
      invalidRoomIdsRef.current.has(selectedRoomId) ||
      !roomExistsInList(dashboardCache.rooms, selectedRoomId) ||
      isRefreshingSelectedRoomRef.current ||
      isSilentRefreshInFlightRef.current
    ) {
      return;
    }

    try {
      setIsRefreshingSelectedRoom(true);
      await loadRoomDetails(selectedRoomId, { force: true });
    } finally {
      setIsRefreshingSelectedRoom(false);
    }
  }, [loadRoomDetails, selectedRoomId]);

  const handleRefreshAll = useCallback(async () => {
    const roomList = await loadRooms(true, { force: true });

    const nextRoomId = getNormalizedSelectedRoomId(roomList, selectedRoomIdRef.current);

    if (nextRoomId && !invalidRoomIdsRef.current.has(nextRoomId)) {
      await loadRoomDetails(nextRoomId, { force: true });
    }
  }, [loadRoomDetails, loadRooms]);

  const handleSaveDevice = useCallback(
    async (roomId: string, deviceId: string, input: UpdateDeviceInput) => {
      if (!roomId || !deviceId) return;

      try {
        setDeviceSubmittingId(deviceId);

        const updatedDevice = await updateDevice(deviceId, input);

        setRoomDetailsMap((prev) => {
          const roomState = prev[roomId];
          if (!roomState?.data) return prev;

          const nextState: RoomDetailsState = {
            ...roomState,
            data: {
              ...roomState.data,
              devices: (roomState.data.devices ?? []).map((device) =>
                device.documentId === deviceId ? updatedDevice : device
              ),
            },
          };

          dashboardCache.roomDetails[roomId] = {
            state: nextState,
            updatedAt: Date.now(),
          };

          return {
            ...prev,
            [roomId]: nextState,
          };
        });

        /**
         * Intentionally no success alert here.
         * Controls and threshold updates should feel quiet and immediate.
         */
      } catch (error: unknown) {
        console.error('Device update failed:', error);

        const message =
          error instanceof Error
            ? error.message
            : 'Unable to update device right now.';

        Alert.alert('Update failed', message);
        throw error;
      } finally {
        setDeviceSubmittingId(null);
      }
    },
    []
  );

  /**
   * Derived data
   * Declared before handlers that use selectedRoom to avoid TS "used before declaration".
   */
  const selectedRoom = useMemo(
    () => rooms.find((room) => room.documentId === selectedRoomId) ?? null,
    [rooms, selectedRoomId]
  );

  const selectedRoomState = selectedRoomId ? roomDetailsMap[selectedRoomId] : undefined;
  const selectedRoomDevices = selectedRoomState?.data?.devices ?? [];
  const selectedRoomTelemetry = selectedRoomState?.data?.latestTelemetry ?? [];

  const latestTelemetryByDeviceId = useMemo(() => {
    const map = new Map<string, RoomDashboardTelemetryItem>();

    selectedRoomTelemetry.forEach((item) => {
      const deviceId = item.device?.documentId;
      if (deviceId && !map.has(deviceId)) {
        map.set(deviceId, item);
      }
    });

    return map;
  }, [selectedRoomTelemetry]);

  const handleRegisterOrConnectDevice = useCallback(
    async (
      input: Omit<RegisterOrConnectDeviceInput, 'roomId'>,
      options?: {
        submitKey?: string;
        showSuccessAlert?: boolean;
      }
    ): Promise<RegisterOrConnectDeviceResult> => {
      if (
        !selectedRoomId ||
        invalidRoomIdsRef.current.has(selectedRoomId) ||
        !roomExistsInList(dashboardCache.rooms, selectedRoomId)
      ) {
        throw new Error('Please select a valid room first.');
      }

      const submitKey = options?.submitKey ?? input.deviceUid;
      const showSuccessAlert = options?.showSuccessAlert ?? true;

      try {
        setDeviceConnectionSubmittingKey(submitKey);

        const result = await registerOrConnectDevice({
          roomId: selectedRoomId,
          deviceUid: input.deviceUid,
          displayName: input.displayName ?? null,
          firmwareVersion: input.firmwareVersion ?? null,
        });

        /**
         * Refresh selected room after successful connect/register
         * so UI reflects new assignment immediately.
         */
        await loadRoomDetails(selectedRoomId, { force: true });

        if (showSuccessAlert) {
          const roomName = result.device.room?.name ?? selectedRoom?.name ?? 'this room';

          if (result.action === 'initialized') {
            Alert.alert(
              'Device connected',
              `The device was added successfully to ${roomName}.`
            );
          } else {
            Alert.alert(
              'Device already connected',
              `This device is already assigned to ${roomName} and can only connect there.`
            );
          }
        }

        return result;
      } catch (error: unknown) {
        console.error('Device register/connect failed:', error);

        const message =
          error instanceof Error
            ? error.message
            : 'Unable to connect the device right now.';

        if (
          message.includes('already assigned to another room') ||
          message.includes('Move it first before connecting here')
        ) {
          Alert.alert(
            'Device already assigned',
            'This device is already assigned to another room. Move it first before connecting here.'
          );
        } else {
          Alert.alert('Connect device failed', message);
        }

        throw error;
      } finally {
        setDeviceConnectionSubmittingKey(null);
      }
    },
    [loadRoomDetails, selectedRoom?.name, selectedRoomId]
  );

  /**
   * AppState listener:
   * - update active/inactive state
   * - refresh selected room only when app returns to active AND Home is focused
   */
  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextAppState: AppStateStatus) => {
        const wasActive = appStateRef.current === 'active';
        const nowActive = nextAppState === 'active';

        appStateRef.current = nextAppState;
        setIsAppActive(nowActive);
        canAutoFetchRef.current = nowActive && isScreenFocusedRef.current;

        if (
          !wasActive &&
          nowActive &&
          isScreenFocusedRef.current &&
          selectedRoomIdRef.current &&
          !invalidRoomIdsRef.current.has(selectedRoomIdRef.current) &&
          roomExistsInList(dashboardCache.rooms, selectedRoomIdRef.current) &&
          !isRoomDetailsCacheFresh(selectedRoomIdRef.current)
        ) {
          void refreshSelectedRoomSilently(selectedRoomIdRef.current, true);
        }
      }
    );

    return () => {
      subscription.remove();
    };
  }, [refreshSelectedRoomSilently]);

  /**
   * Auto-refresh every 5 seconds while Home is visible and app is active
   * This keeps live telemetry updated, but it stops when you leave the screen.
   */
  useEffect(() => {
    if (!selectedRoomId) return;
    if (!isAppActive || !isScreenFocused) return;
    if (invalidRoomIdsRef.current.has(selectedRoomId)) return;
    if (!roomExistsInList(dashboardCache.rooms, selectedRoomId)) return;

    const interval = setInterval(() => {
      if (!canAutoFetchRef.current) return;
      if (invalidRoomIdsRef.current.has(selectedRoomId)) return;
      if (!roomExistsInList(dashboardCache.rooms, selectedRoomId)) return;

      void refreshSelectedRoomSilently(selectedRoomId, true);
    }, AUTO_REFRESH_INTERVAL);

    return () => {
      clearInterval(interval);
    };
  }, [selectedRoomId, isAppActive, isScreenFocused, refreshSelectedRoomSilently]);

  const isRoomButtonLoading =
    isRefreshingSelectedRoom ||
    Boolean(selectedRoomState?.loading && selectedRoomState?.data);

  return {
    rooms,
    isLoadingRooms,
    isRefreshing,
    errorMessage,
    selectedRoomId,
    selectedRoom,
    selectedRoomState,
    selectedRoomDevices,
    latestTelemetryByDeviceId,
    deviceSubmittingId,
    deviceConnectionSubmittingKey,
    isRoomButtonLoading,
    isAppActive,
    isScreenFocused,
    handleSelectRoom,
    handleRefreshAll,
    handleRefreshSelectedRoom,
    handleSaveDevice,
    handleRegisterOrConnectDevice,
    loadRooms,
  };
}