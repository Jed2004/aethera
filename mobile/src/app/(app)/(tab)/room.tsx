import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import RoomFormFields from '@/components/rooms/RoomFormFields';
import RoomOverview from '@/components/rooms/RoomOverview';
import RoomSelector from '@/components/rooms/RoomSelector';

import {
  createRoom,
  deleteRoom,
  getRoomDashboard,
  getRooms,
  updateRoom,
} from '@/services/roomServices';

import type {
  RoomDashboardData,
  RoomListItem,
  RoomMutationItem,
} from '@/types/room';

type LoadDashboardOptions = {
  force?: boolean;
};

function toRoomListItem(
  room: RoomMutationItem,
  fallback?: RoomListItem | null
): RoomListItem {
  return {
    ...(fallback ?? {}),
    documentId: room.documentId,
    name: room.name,
    description: room.description ?? null,
  } as RoomListItem;
}

function upsertRoomList(
  rooms: RoomListItem[],
  nextRoom: RoomListItem
): RoomListItem[] {
  const index = rooms.findIndex((room) => room.documentId === nextRoom.documentId);

  if (index === -1) {
    return [...rooms, nextRoom];
  }

  const updated = [...rooms];
  updated[index] = {
    ...updated[index],
    ...nextRoom,
  };

  return updated;
}

function getNextRoomIdAfterDelete(
  rooms: RoomListItem[],
  deletedRoomId: string
): string {
  const deletedIndex = rooms.findIndex((room) => room.documentId === deletedRoomId);

  if (deletedIndex === -1) {
    return rooms[0]?.documentId ?? '';
  }

  const remaining = rooms.filter((room) => room.documentId !== deletedRoomId);

  if (remaining.length === 0) {
    return '';
  }

  return (
    remaining[deletedIndex]?.documentId ??
    remaining[deletedIndex - 1]?.documentId ??
    remaining[0]?.documentId ??
    ''
  );
}

export default function RoomScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [rooms, setRooms] = useState<RoomListItem[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [pendingRoomId, setPendingRoomId] = useState<string | null>(null);
  const [dashboardData, setDashboardData] = useState<RoomDashboardData | null>(null);

  const [isLoadingRooms, setIsLoadingRooms] = useState(true);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [isEditingRoom, setIsEditingRoom] = useState(false);

  const [createName, setCreateName] = useState('');
  const [createDescription, setCreateDescription] = useState('');

  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const isMountedRef = useRef(true);
  const dashboardRequestRef = useRef(0);

  /**
   * In-memory dashboard cache for the current screen lifetime.
   * Key = room documentId
   * Value = dashboard response
   */
  const dashboardCacheRef = useRef<Record<string, RoomDashboardData>>({});

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadRooms = useCallback(async (): Promise<RoomListItem[]> => {
    const roomItems = await getRooms();

    if (isMountedRef.current) {
      setRooms(roomItems);
    }

    return roomItems;
  }, []);

  const loadDashboard = useCallback(
    async (
      roomId: string,
      options: LoadDashboardOptions = {}
    ): Promise<RoomDashboardData | null> => {
      const { force = false } = options;

      if (!roomId) {
        if (isMountedRef.current) {
          setDashboardData(null);
          setIsLoadingDashboard(false);
          setPendingRoomId(null);
        }
        return null;
      }

      const cachedDashboard = dashboardCacheRef.current[roomId];

      if (!force && cachedDashboard) {
        if (isMountedRef.current) {
          setDashboardData(cachedDashboard);
          setIsLoadingDashboard(false);
          setPendingRoomId(null);
        }
        return cachedDashboard;
      }

      const requestId = ++dashboardRequestRef.current;

      if (isMountedRef.current) {
        setIsLoadingDashboard(true);
        setPendingRoomId(roomId);
      }

      try {
        const dashboard = await getRoomDashboard(roomId);

        dashboardCacheRef.current[roomId] = dashboard;

        if (
          isMountedRef.current &&
          dashboardRequestRef.current === requestId
        ) {
          setDashboardData(dashboard);
        }

        return dashboard;
      } finally {
        if (
          isMountedRef.current &&
          dashboardRequestRef.current === requestId
        ) {
          setIsLoadingDashboard(false);
          setPendingRoomId(null);
        }
      }
    },
    []
  );

  const initializeScreen = useCallback(async () => {
    try {
      setErrorMessage(null);
      setIsLoadingRooms(true);

      const roomItems = await loadRooms();

      const initialRoomId =
        roomItems.length > 0 && typeof roomItems[0]?.documentId === 'string'
          ? roomItems[0].documentId
          : '';

      setSelectedRoomId(initialRoomId);

      if (initialRoomId) {
        await loadDashboard(initialRoomId);
      } else {
        setDashboardData(null);
      }
    } catch (error: any) {
      console.error('Room screen initialization failed:', error);
      setErrorMessage(
        error?.message || 'Unable to load room data right now. Please try again.'
      );
      setDashboardData(null);
    } finally {
      if (isMountedRef.current) {
        setIsLoadingRooms(false);
      }
    }
  }, [loadDashboard, loadRooms]);

  useEffect(() => {
    void initializeScreen();
  }, [initializeScreen]);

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
          : roomItems[0]?.documentId ?? '';

      setSelectedRoomId(nextRoomId);

      if (nextRoomId) {
        await loadDashboard(nextRoomId, { force: true });
      } else {
        setDashboardData(null);
      }
    } catch (error: any) {
      console.error('Room screen refresh failed:', error);
      setErrorMessage(
        error?.message || 'Unable to load room data right now. Please try again.'
      );
    } finally {
      if (isMountedRef.current) {
        setIsLoadingRooms(false);
        setIsRefreshing(false);
      }
    }
  }, [loadDashboard, loadRooms, selectedRoomId]);

  const handleSelectRoom = useCallback(
    async (roomId: string) => {
      try {
        if (!roomId || roomId === selectedRoomId) {
          return;
        }

        setSelectedRoomId(roomId);
        setErrorMessage(null);
        setIsEditingRoom(false);

        await loadDashboard(roomId);
      } catch (error: any) {
        console.error('Room selection failed:', error);
        setErrorMessage(
          error?.message || 'Unable to load selected room right now. Please try again.'
        );
      }
    },
    [loadDashboard, selectedRoomId]
  );

  const selectedRoom = useMemo(() => {
    return rooms.find((room) => room.documentId === selectedRoomId) ?? null;
  }, [rooms, selectedRoomId]);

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
        name: createName,
        description: createDescription,
      });

      const createdRoom = toRoomListItem(created);

      setRooms((prev) => upsertRoomList(prev, createdRoom));
      setSelectedRoomId(created.documentId);
      setDashboardData(null);

      setCreateName('');
      setCreateDescription('');
      setIsCreatingRoom(false);
      setIsEditingRoom(false);
      setErrorMessage(null);

      await loadDashboard(created.documentId, { force: true });

      Alert.alert('Success', 'Room created successfully.');
    } catch (error: any) {
      console.error('Create room failed:', error);
      Alert.alert(
        'Create failed',
        error?.message || 'Unable to create the room right now.'
      );
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  }, [createDescription, createName, loadDashboard]);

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

      const updated = await updateRoom(selectedRoomId, {
        name: editName,
        description: editDescription,
      });

      const fallbackRoom =
        rooms.find((room) => room.documentId === selectedRoomId) ?? null;

      const updatedRoom = toRoomListItem(updated, fallbackRoom);

      setRooms((prev) => upsertRoomList(prev, updatedRoom));

      setEditName('');
      setEditDescription('');
      setIsEditingRoom(false);
      setErrorMessage(null);

      await loadDashboard(selectedRoomId, { force: true });

      Alert.alert('Success', 'Room updated successfully.');
    } catch (error: any) {
      console.error('Update room failed:', error);
      Alert.alert(
        'Update failed',
        error?.message || 'Unable to update the room right now.'
      );
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  }, [editDescription, editName, loadDashboard, rooms, selectedRoomId]);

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

      const deletingRoomId = selectedRoomId;
      await deleteRoom(deletingRoomId);

      delete dashboardCacheRef.current[deletingRoomId];

      const nextRoomId = getNextRoomIdAfterDelete(rooms, deletingRoomId);
      const remainingRooms = rooms.filter(
        (room) => room.documentId !== deletingRoomId
      );

      setRooms(remainingRooms);
      setSelectedRoomId(nextRoomId);
      setIsEditingRoom(false);
      setErrorMessage(null);

      if (nextRoomId) {
        await loadDashboard(nextRoomId);
      } else {
        setDashboardData(null);
      }

      Alert.alert('Success', 'Room deleted successfully.');
    } catch (error: any) {
      console.error('Delete room failed:', error);
      Alert.alert(
        'Delete failed',
        error?.message || 'Unable to delete the room right now.'
      );
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  }, [loadDashboard, rooms, selectedRoomId]);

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

  const refreshControl = (
    <RefreshControl
      refreshing={isRefreshing}
      onRefresh={refreshAll}
      tintColor={isDark ? '#7FD6E3' : '#1C7C8C'}
      colors={['#1C7C8C']}
      progressBackgroundColor={isDark ? '#10181B' : '#FFFFFF'}
    />
  );

  if (isLoadingRooms) {
    return (
      <SafeAreaView
        edges={['top', 'left', 'right']}
        className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]"
      >
        <View className="flex-1 items-center justify-center px-5">
          <View className="w-full max-w-md rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-6 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]">
            <View className="items-center">
              <ActivityIndicator color={isDark ? '#7FD6E3' : '#1C7C8C'} />
              <Text className="mt-4 text-[18px] font-semibold text-[#0F1C20] dark:text-[#F2F7F7]">
                Syncing rooms
              </Text>
              <Text className="mt-2 text-center text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                Preparing your climate dashboard and room data.
              </Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (errorMessage && rooms.length === 0) {
    return (
      <SafeAreaView
        edges={['top', 'left', 'right']}
        className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]"
      >
        <View className="flex-1 items-center justify-center px-5">
          <View className="w-full max-w-md rounded-[28px] border border-[#F0C7C7] bg-white px-5 py-6 shadow-sm dark:border-[#5A2B2B] dark:bg-[#10181B]">
            <View className="rounded-2xl border border-[#F0C7C7] bg-[#FFF5F5] px-4 py-3 dark:border-[#5A2B2B] dark:bg-[#2A1515]">
              <Text className="text-[13px] font-semibold text-[#A33A3A] dark:text-[#FFB4B4]">
                Warning • {errorMessage}
              </Text>
            </View>

            <Text className="mt-4 text-[18px] font-semibold text-[#0F1C20] dark:text-[#F2F7F7]">
              Room data unavailable
            </Text>

            <Text className="mt-2 text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
              We couldn&apos;t load your room list right now. Try syncing again.
            </Text>

            <Pressable
              onPress={refreshAll}
              className="mt-5 items-center justify-center rounded-2xl bg-[#1C7C8C] py-4 active:bg-[#166977]"
            >
              <Text className="text-[15px] font-semibold text-white">Try again</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]"
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-1 px-5 pt-3 pb-8">
          <View className="w-full max-w-md self-center">
            {/* Header */}
            <View className="mb-6">
              <View className="self-start rounded-full border border-[#D8E2E3] bg-white/90 px-4 py-2 dark:border-[#223136] dark:bg-[#111A1D]">
                <Text className="text-[13px] font-bold tracking-[2px] text-[#476067] dark:text-[#A8C0C4]">
                  ROOMS
                </Text>
              </View>

              <Text className="mt-5 text-[34px] leading-[40px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
                Room control
              </Text>

              <Text className="mt-2 text-[15px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                Manage spaces and monitor temperature, humidity, and room device
                conditions.
              </Text>
            </View>

            {errorMessage ? (
              <View className="mb-4 rounded-2xl border border-[#F0C7C7] bg-[#FFF5F5] px-4 py-3 dark:border-[#5A2B2B] dark:bg-[#2A1515]">
                <Text className="text-[13px] font-semibold text-[#A33A3A] dark:text-[#FFB4B4]">
                  Warning • {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Create room */}
            <View className="rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-5 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-[20px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
                    Create room
                  </Text>
                  <Text className="mt-2 text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                    Add a new climate monitoring space for sensors and controls.
                  </Text>
                </View>

                <View className="rounded-full border border-[#D8E2E3] bg-[#F8FBFB] px-3 py-1.5 dark:border-[#223136] dark:bg-[#0D1417]">
                  <Text className="text-[12px] font-medium text-[#476067] dark:text-[#A8C0C4]">
                    {rooms.length} room{rooms.length === 1 ? '' : 's'}
                  </Text>
                </View>
              </View>

              {!isCreatingRoom ? (
                <Pressable
                  onPress={openCreateRoom}
                  disabled={isSubmitting}
                  className={`mt-5 items-center justify-center rounded-2xl py-4 ${
                    isSubmitting
                      ? 'bg-[#78AEB6]'
                      : 'bg-[#1C7C8C] active:bg-[#166977]'
                  }`}
                >
                  <Text className="text-[15px] font-semibold text-white">
                    Add room
                  </Text>
                </Pressable>
              ) : (
                <View className="mt-5 rounded-[24px] border border-[#DCE5E7] bg-[#FAFCFC] px-4 py-4 dark:border-[#1B272B] dark:bg-[#0D1417]">
                  <Text className="mb-1 text-[13px] font-medium text-[#476067] dark:text-[#A8C0C4]">
                    New room details
                  </Text>
                  <RoomFormFields
                    name={createName}
                    description={createDescription}
                    onChangeName={setCreateName}
                    onChangeDescription={setCreateDescription}
                    onSubmit={confirmCreateRoom}
                    onCancel={cancelCreateRoom}
                    submitLabel="Create"
                    isSubmitting={isSubmitting}
                  />
                </View>
              )}
            </View>

            {/* Room selector */}
            <View className="mt-5">
              <Text className="text-[20px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
                Select room
              </Text>
              <Text className="mt-2 text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                Choose a room to review and manage its details.
              </Text>

              <View className="mt-4">
                <RoomSelector
                  rooms={rooms}
                  selectedRoomId={selectedRoomId}
                  onSelect={handleSelectRoom}
                  disabled={isSubmitting}
                  pendingRoomId={pendingRoomId}
                />
              </View>
            </View>

            {isLoadingDashboard ? (
              <View className="mt-5 rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-6 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]">
                <View className="items-center">
                  <ActivityIndicator color={isDark ? '#7FD6E3' : '#1C7C8C'} />
                  <Text className="mt-4 text-[18px] font-semibold text-[#0F1C20] dark:text-[#F2F7F7]">
                    Loading room details
                  </Text>
                  <Text className="mt-2 text-center text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                    Syncing the selected room information.
                  </Text>
                </View>
              </View>
            ) : !selectedRoomId || !dashboardData?.room ? (
              <View className="mt-5 rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-6 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]">
                <View className="self-start rounded-full border border-[#D8E2E3] bg-[#F8FBFB] px-3 py-1.5 dark:border-[#223136] dark:bg-[#0D1417]">
                  <Text className="text-[12px] font-medium text-[#476067] dark:text-[#A8C0C4]">
                    No selection
                  </Text>
                </View>

                <Text className="mt-4 text-[22px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
                  No room selected
                </Text>

                <Text className="mt-2 text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                  Select a room above to view and manage its details.
                </Text>
              </View>
            ) : (
              <>
                <View className="mt-5 rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-5 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]">
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-3">
                      <View className="self-start rounded-full border border-[#D8E2E3] bg-[#F8FBFB] px-3 py-1.5 dark:border-[#223136] dark:bg-[#0D1417]">
                        <Text className="text-[12px] font-medium text-[#476067] dark:text-[#A8C0C4]">
                          Selected room
                        </Text>
                      </View>

                      <Text className="mt-4 text-[28px] leading-[34px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
                        {dashboardData.room.name || selectedRoom?.name || 'Room'}
                      </Text>

                      <Text className="mt-2 text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                        {dashboardData.room.description ||
                          'No description provided for this room.'}
                      </Text>
                    </View>
                  </View>

                  {!isEditingRoom ? (
                    <View className="mt-5 flex-row">
                      <Pressable
                        onPress={openEditRoom}
                        disabled={isSubmitting}
                        className={`mr-3 flex-1 items-center justify-center rounded-2xl py-3.5 ${
                          isSubmitting
                            ? 'bg-[#A7B8BC]'
                            : 'bg-[#0F1C20] active:bg-[#1B2A2F]'
                        }`}
                      >
                        <Text className="text-[14px] font-semibold text-white">
                          Edit room
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={confirmDeleteRoom}
                        disabled={isSubmitting}
                        className={`flex-1 items-center justify-center rounded-2xl py-3.5 ${
                          isSubmitting
                            ? 'bg-[#E7B4B4]'
                            : 'bg-[#B64343] active:bg-[#9C3838]'
                        }`}
                      >
                        <Text className="text-[14px] font-semibold text-white">
                          Delete room
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {isEditingRoom ? (
                    <View className="mt-5 rounded-[24px] border border-[#DCE5E7] bg-[#FAFCFC] px-4 py-4 dark:border-[#1B272B] dark:bg-[#0D1417]">
                      <Text className="mb-1 text-[13px] font-medium text-[#476067] dark:text-[#A8C0C4]">
                        Edit room details
                      </Text>
                      <RoomFormFields
                        name={editName}
                        description={editDescription}
                        onChangeName={setEditName}
                        onChangeDescription={setEditDescription}
                        onSubmit={confirmUpdateRoom}
                        onCancel={cancelEditRoom}
                        submitLabel="Save"
                        isSubmitting={isSubmitting}
                      />
                    </View>
                  ) : null}
                </View>

                <RoomOverview
                  summary={dashboardData?.summary}
                  environment={dashboardData?.aggregatedEnvironment}
                />
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
