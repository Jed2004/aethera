import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';

import {
  createRoom,
  deleteRoom,
  getRoomDashboard,
  getRooms,
  updateRoom,
} from '@/services/roomServices';

import type { RoomDashboardData, RoomListItem } from '@/types/room';

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getFirstRoomId(rooms: RoomListItem[]): string {
  const firstRoom = rooms[0];
  return typeof firstRoom?.documentId === 'string' ? firstRoom.documentId : '';
}

type LoadDashboardOptions = {
  force?: boolean;
  showLoader?: boolean;
};

type UseRoomManagementReturn = {
  rooms: RoomListItem[];
  selectedRoomId: string;
  selectedRoom: RoomListItem | null;
  dashboardData: RoomDashboardData | null;

  isLoadingRooms: boolean;
  isLoadingDashboard: boolean;
  isRefreshing: boolean;
  isSubmitting: boolean;

  isSelectingRoom: boolean;
  pendingRoomId: string | null;

  errorMessage: string | null;

  isCreatingRoom: boolean;
  isEditingRoom: boolean;

  createName: string;
  createDescription: string;
  editName: string;
  editDescription: string;

  summary: RoomDashboardData['summary'] | undefined;
  environment: RoomDashboardData['aggregatedEnvironment'] | undefined;

  setCreateName: (value: string) => void;
  setCreateDescription: (value: string) => void;
  setEditName: (value: string) => void;
  setEditDescription: (value: string) => void;

  refreshAll: () => Promise<void>;
  handleSelectRoom: (roomId: string) => Promise<void>;

  openCreateRoom: () => void;
  cancelCreateRoom: () => void;
  confirmCreateRoom: () => void;

  openEditRoom: () => void;
  cancelEditRoom: () => void;
  confirmUpdateRoom: () => void;

  confirmDeleteRoom: () => void;
};

export function useRoomManagement(): UseRoomManagementReturn {
  const [rooms, setRooms] = useState<RoomListItem[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState('');

  /**
   * Cache dashboards by roomId
   */
  const [roomDashboardMap, setRoomDashboardMap] = useState<Record<string, RoomDashboardData>>({});
  const roomDashboardMapRef = useRef<Record<string, RoomDashboardData>>({});

  const updateDashboardCache = useCallback((roomId: string, dashboard: RoomDashboardData) => {
    roomDashboardMapRef.current = {
      ...roomDashboardMapRef.current,
      [roomId]: dashboard,
    };

    setRoomDashboardMap((prev) => ({
      ...prev,
      [roomId]: dashboard,
    }));
  }, []);

  const removeDashboardCache = useCallback((roomId: string) => {
    const next = { ...roomDashboardMapRef.current };
    delete next[roomId];
    roomDashboardMapRef.current = next;

    setRoomDashboardMap((prev) => {
      const copy = { ...prev };
      delete copy[roomId];
      return copy;
    });
  }, []);

  useEffect(() => {
    roomDashboardMapRef.current = roomDashboardMap;
  }, [roomDashboardMap]);

  const [isLoadingRooms, setIsLoadingRooms] = useState(true);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * Room switching state
   */
  const [pendingRoomId, setPendingRoomId] = useState<string | null>(null);

  /**
   * Synchronous guards against rapid multi-tap
   */
  const selectionLockRef = useRef(false);
  const pendingRoomIdRef = useRef<string | null>(null);
  const selectionRequestIdRef = useRef(0);

  useEffect(() => {
    pendingRoomIdRef.current = pendingRoomId;
  }, [pendingRoomId]);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [isEditingRoom, setIsEditingRoom] = useState(false);

  const [createName, setCreateName] = useState('');
  const [createDescription, setCreateDescription] = useState('');

  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const loadRooms = useCallback(async (): Promise<RoomListItem[]> => {
    const roomItems = await getRooms();
    setRooms(roomItems);
    return roomItems;
  }, []);

  const loadDashboard = useCallback(
    async (
      roomId: string,
      options: LoadDashboardOptions = {}
    ): Promise<RoomDashboardData | null> => {
      if (!roomId) return null;

      const { force = false, showLoader = true } = options;
      const cached = roomDashboardMapRef.current[roomId];

      if (cached && !force) {
        return cached;
      }

      if (showLoader) {
        setIsLoadingDashboard(true);
      }

      try {
        const dashboard = await getRoomDashboard(roomId);
        updateDashboardCache(roomId, dashboard);
        return dashboard;
      } finally {
        if (showLoader) {
          setIsLoadingDashboard(false);
        }
      }
    },
    [updateDashboardCache]
  );

  const refreshAll = useCallback(async () => {
    try {
      setIsRefreshing(true);
      setErrorMessage(null);

      const roomItems = await loadRooms();

      const currentSelectionStillExists = roomItems.some(
        (room) => room.documentId === selectedRoomId
      );

      const nextRoomId =
        currentSelectionStillExists && selectedRoomId
          ? selectedRoomId
          : getFirstRoomId(roomItems);

      setSelectedRoomId(nextRoomId);
      setIsEditingRoom(false);

      if (nextRoomId) {
        /**
         * Only show dashboard loader on first/empty load.
         * If this room already has cached data, refresh silently.
         */
        const hasVisibleCachedData = Boolean(roomDashboardMapRef.current[nextRoomId]);

        await loadDashboard(nextRoomId, {
          force: true,
          showLoader: !hasVisibleCachedData,
        });
      }
    } catch (error: unknown) {
      console.error('Room screen refresh failed:', error);
      setErrorMessage(
        getErrorMessage(
          error,
          'Unable to load room data right now. Please try again.'
        )
      );
    } finally {
      setIsLoadingRooms(false);
      setIsRefreshing(false);
    }
  }, [loadDashboard, loadRooms, selectedRoomId]);

  useFocusEffect(
    useCallback(() => {
      void refreshAll();
    }, [refreshAll])
  );

  const handleSelectRoom = useCallback(
    async (roomId: string) => {
      if (!roomId) return;
      if (roomId === selectedRoomId) return;

      /**
       * Hard synchronous lock:
       * blocks second tap immediately, even before re-render
       */
      if (selectionLockRef.current || pendingRoomIdRef.current) {
        return;
      }

      const cached = roomDashboardMapRef.current[roomId];

      /**
       * Cached room = switch instantly, no dashboard loader
       */
      if (cached) {
        setErrorMessage(null);
        setIsEditingRoom(false);
        setSelectedRoomId(roomId);
        return;
      }

      /**
       * Uncached room:
       * - keep current room visible
       * - show pending state only on selector
       * - preload dashboard silently
       * - switch only after success
       */
      selectionLockRef.current = true;
      setPendingRoomId(roomId);
      pendingRoomIdRef.current = roomId;

      const requestId = ++selectionRequestIdRef.current;

      try {
        setErrorMessage(null);
        setIsEditingRoom(false);

        await loadDashboard(roomId, {
          force: false,
          showLoader: false,
        });

        if (selectionRequestIdRef.current === requestId) {
          setSelectedRoomId(roomId);
        }
      } catch (error: unknown) {
        console.error('Room selection failed:', error);
        setErrorMessage(
          getErrorMessage(
            error,
            'Unable to load selected room right now. Please try again.'
          )
        );
      } finally {
        if (selectionRequestIdRef.current === requestId) {
          selectionLockRef.current = false;
          pendingRoomIdRef.current = null;
          setPendingRoomId(null);
        }
      }
    },
    [loadDashboard, selectedRoomId]
  );

  const selectedRoom = useMemo(() => {
    return rooms.find((room) => room.documentId === selectedRoomId) ?? null;
  }, [rooms, selectedRoomId]);

  const dashboardData = useMemo(() => {
    return selectedRoomId ? roomDashboardMap[selectedRoomId] ?? null : null;
  }, [roomDashboardMap, selectedRoomId]);

  const summary = dashboardData?.summary;
  const environment = dashboardData?.aggregatedEnvironment;

  const openCreateRoom = useCallback(() => {
    setCreateName('');
    setCreateDescription('');
    setIsEditingRoom(false);
    setIsCreatingRoom(true);
  }, []);

  const cancelCreateRoom = useCallback(() => {
    setCreateName('');
    setCreateDescription('');
    setIsCreatingRoom(false);
  }, []);

  const executeCreateRoom = useCallback(async () => {
    try {
      const trimmedName = createName.trim();

      if (!trimmedName) {
        Alert.alert('Invalid room name', 'Room name is required.');
        return;
      }

      setIsSubmitting(true);

      const created = await createRoom({
        name: trimmedName,
        description: createDescription.trim(),
      });

      setCreateName('');
      setCreateDescription('');
      setIsCreatingRoom(false);

      await loadRooms();

      selectionLockRef.current = true;
      pendingRoomIdRef.current = created.documentId;
      setPendingRoomId(created.documentId);

      /**
       * For create, loader is okay because this is a new room with no existing view
       */
      await loadDashboard(created.documentId, {
        force: true,
        showLoader: true,
      });

      setSelectedRoomId(created.documentId);

      Alert.alert('Success', 'Room created successfully.');
    } catch (error: unknown) {
      console.error('Create room failed:', error);
      Alert.alert(
        'Create failed',
        getErrorMessage(error, 'Unable to create the room right now.')
      );
    } finally {
      selectionLockRef.current = false;
      pendingRoomIdRef.current = null;
      setPendingRoomId(null);
      setIsSubmitting(false);
    }
  }, [createDescription, createName, loadDashboard, loadRooms]);

  const confirmCreateRoom = useCallback(() => {
    const trimmedName = createName.trim();

    if (!trimmedName) {
      Alert.alert('Invalid room name', 'Room name is required.');
      return;
    }

    Alert.alert('Create room', `Are you sure you want to create "${trimmedName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Yes, create',
        onPress: () => {
          void executeCreateRoom();
        },
      },
    ]);
  }, [createName, executeCreateRoom]);

  const openEditRoom = useCallback(() => {
    const room = dashboardData?.room;

    if (!room) return;

    setEditName(room.name || '');
    setEditDescription(room.description || '');
    setIsCreatingRoom(false);
    setIsEditingRoom(true);
  }, [dashboardData?.room]);

  const cancelEditRoom = useCallback(() => {
    setEditName('');
    setEditDescription('');
    setIsEditingRoom(false);
  }, []);

  const executeUpdateRoom = useCallback(async () => {
    try {
      if (!selectedRoomId) {
        Alert.alert('No room selected', 'Please select a room first.');
        return;
      }

      const trimmedName = editName.trim();

      if (!trimmedName) {
        Alert.alert('Invalid room name', 'Room name is required.');
        return;
      }

      setIsSubmitting(true);

      await updateRoom(selectedRoomId, {
        name: trimmedName,
        description: editDescription.trim(),
      });

      setEditName('');
      setEditDescription('');
      setIsEditingRoom(false);

      await loadRooms();

      /**
       * Refresh current selected room silently so content stays visible
       */
      await loadDashboard(selectedRoomId, {
        force: true,
        showLoader: false,
      });

      Alert.alert('Success', 'Room updated successfully.');
    } catch (error: unknown) {
      console.error('Update room failed:', error);
      Alert.alert(
        'Update failed',
        getErrorMessage(error, 'Unable to update the room right now.')
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [editDescription, editName, loadDashboard, loadRooms, selectedRoomId]);

  const confirmUpdateRoom = useCallback(() => {
    const trimmedName = editName.trim();

    if (!selectedRoomId) {
      Alert.alert('No room selected', 'Please select a room first.');
      return;
    }

    if (!trimmedName) {
      Alert.alert('Invalid room name', 'Room name is required.');
      return;
    }

    Alert.alert(
      'Update room',
      `Are you sure you want to update this room to "${trimmedName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, update',
          onPress: () => {
            void executeUpdateRoom();
          },
        },
      ]
    );
  }, [editName, executeUpdateRoom, selectedRoomId]);

  const executeDeleteRoom = useCallback(async () => {
    try {
      if (!selectedRoomId) {
        Alert.alert('No room selected', 'Please select a room first.');
        return;
      }

      setIsSubmitting(true);

      const deletedRoomId = selectedRoomId;

      await deleteRoom(deletedRoomId);
      removeDashboardCache(deletedRoomId);

      const remainingRooms = await loadRooms();
      const nextRoomId = getFirstRoomId(remainingRooms);

      setSelectedRoomId(nextRoomId);
      setIsEditingRoom(false);

      if (nextRoomId) {
        const hasCachedDashboard = Boolean(roomDashboardMapRef.current[nextRoomId]);

        await loadDashboard(nextRoomId, {
          force: !hasCachedDashboard,
          showLoader: !hasCachedDashboard,
        });
      }

      Alert.alert('Success', 'Room deleted successfully.');
    } catch (error: unknown) {
      console.error('Delete room failed:', error);
      Alert.alert(
        'Delete failed',
        getErrorMessage(error, 'Unable to delete the room right now.')
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [loadDashboard, loadRooms, removeDashboardCache, selectedRoomId]);

  const confirmDeleteRoom = useCallback(() => {
    if (!selectedRoomId || !dashboardData?.room?.name) {
      Alert.alert('No room selected', 'Please select a room first.');
      return;
    }

    Alert.alert(
      'Delete room',
      `Are you sure you want to delete "${dashboardData.room.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, delete',
          style: 'destructive',
          onPress: () => {
            void executeDeleteRoom();
          },
        },
      ]
    );
  }, [dashboardData?.room?.name, executeDeleteRoom, selectedRoomId]);

  return {
    rooms,
    selectedRoomId,
    selectedRoom,
    dashboardData,

    isLoadingRooms,
    isLoadingDashboard,
    isRefreshing,
    isSubmitting,

    isSelectingRoom: pendingRoomId !== null,
    pendingRoomId,

    errorMessage,

    isCreatingRoom,
    isEditingRoom,

    createName,
    createDescription,
    editName,
    editDescription,

    summary,
    environment,

    setCreateName,
    setCreateDescription,
    setEditName,
    setEditDescription,

    refreshAll,
    handleSelectRoom,

    openCreateRoom,
    cancelCreateRoom,
    confirmCreateRoom,

    openEditRoom,
    cancelEditRoom,
    confirmUpdateRoom,

    confirmDeleteRoom,
  };
}