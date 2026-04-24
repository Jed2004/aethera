import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';

import type { RoomDashboardDevice } from '@/types/room';
import { useRoomsDashboard } from '@/hooks/useRoomsDashboard';
import { CenteredState } from '@/components/dashboard/CenteredState';
import { RoomSelector } from '@/components/dashboard/RoomSelector';
import { RoomHeaderCard } from '@/components/dashboard/RoomHeaderCard';
import { DeviceControlCard } from '@/components/dashboard/DeviceControlCard';

const CONNECT_NEW_DEVICE_SUBMIT_KEY = 'connect-new-device';

const SCREEN_HEIGHT = Dimensions.get('window').height;
const DEVICE_SHEET_MAX_HEIGHT = SCREEN_HEIGHT * 0.88;
const DEVICE_SHEET_HIDDEN_TRANSLATE_Y = SCREEN_HEIGHT;
const DEVICE_SHEET_CLOSE_THRESHOLD = 120;
const DEVICE_SHEET_BACKDROP_FADE_DISTANCE = 220;

function getDeviceConnectionMeta(connectionStatus: string | null | undefined) {
  if (connectionStatus === 'online') {
    return {
      label: 'Online',
      badgeClassName:
        'border-[#CFE9DD] bg-[#F2FBF6] dark:border-[#214236] dark:bg-[#102018]',
      textClassName: 'text-[#256B4A] dark:text-[#9FE3BC]',
      dotClassName: 'bg-[#2AA36B] dark:bg-[#9FE3BC]',
    };
  }

  if (connectionStatus === 'offline') {
    return {
      label: 'Offline',
      badgeClassName:
        'border-[#F0C7C7] bg-[#FFF5F5] dark:border-[#5A2B2B] dark:bg-[#2A1515]',
      textClassName: 'text-[#A33A3A] dark:text-[#FFB4B4]',
      dotClassName: 'bg-[#D85A5A] dark:bg-[#FFB4B4]',
    };
  }

  return {
    label: 'Unknown',
    badgeClassName:
      'border-[#DCE5E7] bg-[#F8FBFB] dark:border-[#223136] dark:bg-[#0D1417]',
    textClassName: 'text-[#5E7278] dark:text-[#9CB0B5]',
    dotClassName: 'bg-[#9CB0B5] dark:bg-[#5E7278]',
  };
}

function DevicePreviewCard({
  device,
  onPress,
}: {
  device: RoomDashboardDevice;
  onPress: () => void;
}) {
  const statusMeta = getDeviceConnectionMeta(device.connectionStatus);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="rounded-[24px] border border-[#DCE5E7] bg-white px-4 py-4 active:bg-[#F8FBFB] dark:border-[#1E2A2E] dark:bg-[#10181B] dark:active:bg-[#131D21]"
    >
      <View className="flex-row items-start justify-between gap-3">
        <Text
          numberOfLines={2}
          className="flex-1 text-[18px] leading-[22px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]"
        >
          {device.displayName ?? 'Unnamed device'}
        </Text>

        <View
          className={`rounded-full border px-3 py-1.5 ${statusMeta.badgeClassName}`}
        >
          <View className="flex-row items-center">
            <View
              className={`mr-2 h-2.5 w-2.5 rounded-full ${statusMeta.dotClassName}`}
            />
            <Text
              className={`text-[12px] font-semibold ${statusMeta.textClassName}`}
            >
              {statusMeta.label}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function HomeScreenContent() {
  const insets = useSafeAreaInsets();

  const {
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
    handleSelectRoom,
    handleRefreshAll,
    handleRefreshSelectedRoom,
    handleSaveDevice,
    handleRegisterOrConnectDevice,
    loadRooms,
  } = useRoomsDashboard();

  const [isConnectModalVisible, setIsConnectModalVisible] = useState(false);
  const [deviceUidInput, setDeviceUidInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [firmwareVersionInput, setFirmwareVersionInput] = useState('1.0.0');

  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [isDeviceSheetMounted, setIsDeviceSheetMounted] = useState(false);

  const sheetTranslateY = useRef(
    new Animated.Value(DEVICE_SHEET_HIDDEN_TRANSLATE_Y)
  ).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  const isConnectingNewDevice =
    deviceConnectionSubmittingKey === CONNECT_NEW_DEVICE_SUBMIT_KEY;

  const selectedDevice = useMemo(
    () =>
      selectedRoomDevices.find((device) => device.documentId === selectedDeviceId) ??
      null,
    [selectedDeviceId, selectedRoomDevices]
  );

  const resetConnectForm = useCallback(() => {
    setDeviceUidInput('');
    setDisplayNameInput('');
    setFirmwareVersionInput('1.0.0');
  }, []);

  const openConnectDeviceModal = useCallback(() => {
    if (!selectedRoomId) {
      return;
    }

    setIsConnectModalVisible(true);
  }, [selectedRoomId]);

  const closeConnectDeviceModal = useCallback(() => {
    if (isConnectingNewDevice) {
      return;
    }

    setIsConnectModalVisible(false);
    resetConnectForm();
  }, [isConnectingNewDevice, resetConnectForm]);

  const handleSubmitConnectDevice = useCallback(async () => {
    const normalizedDeviceUid = deviceUidInput.trim();
    const normalizedDisplayName = displayNameInput.trim();
    const normalizedFirmwareVersion = firmwareVersionInput.trim();

    if (!normalizedDeviceUid) {
      return;
    }

    try {
      await handleRegisterOrConnectDevice(
        {
          deviceUid: normalizedDeviceUid,
          displayName: normalizedDisplayName || null,
          firmwareVersion: normalizedFirmwareVersion || null,
        },
        {
          submitKey: CONNECT_NEW_DEVICE_SUBMIT_KEY,
        }
      );

      setIsConnectModalVisible(false);
      resetConnectForm();
    } catch {
      /**
       * Alert handling already happens inside useRoomsDashboard.
       */
    }
  }, [
    deviceUidInput,
    displayNameInput,
    firmwareVersionInput,
    handleRegisterOrConnectDevice,
    resetConnectForm,
  ]);

  const openDeviceSheet = useCallback((deviceId: string) => {
    setSelectedDeviceId(deviceId);
    setIsDeviceSheetMounted(true);
  }, []);

  const closeDeviceSheet = useCallback(() => {
    Animated.parallel([
      Animated.timing(sheetTranslateY, {
        toValue: DEVICE_SHEET_HIDDEN_TRANSLATE_Y,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsDeviceSheetMounted(false);
      setSelectedDeviceId(null);
      sheetTranslateY.setValue(DEVICE_SHEET_HIDDEN_TRANSLATE_Y);
      backdropOpacity.setValue(0);
    });
  }, [backdropOpacity, sheetTranslateY]);

  useEffect(() => {
    if (!isDeviceSheetMounted) {
      return;
    }

    sheetTranslateY.setValue(DEVICE_SHEET_HIDDEN_TRANSLATE_Y);
    backdropOpacity.setValue(0);

    Animated.parallel([
      Animated.timing(sheetTranslateY, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, isDeviceSheetMounted, sheetTranslateY]);

  useEffect(() => {
    if (isDeviceSheetMounted && selectedDeviceId && !selectedDevice) {
      setIsDeviceSheetMounted(false);
      setSelectedDeviceId(null);
      sheetTranslateY.setValue(DEVICE_SHEET_HIDDEN_TRANSLATE_Y);
      backdropOpacity.setValue(0);
    }
  }, [
    backdropOpacity,
    isDeviceSheetMounted,
    selectedDevice,
    selectedDeviceId,
    sheetTranslateY,
  ]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.abs(gestureState.dy) > 6 &&
          Math.abs(gestureState.dy) > Math.abs(gestureState.dx),
        onPanResponderMove: (_, gestureState) => {
          const nextTranslateY = gestureState.dy > 0 ? gestureState.dy : 0;

          sheetTranslateY.setValue(nextTranslateY);
          backdropOpacity.setValue(
            Math.max(
              0,
              1 - nextTranslateY / DEVICE_SHEET_BACKDROP_FADE_DISTANCE
            )
          );
        },
        onPanResponderRelease: (_, gestureState) => {
          const shouldClose =
            gestureState.dy > DEVICE_SHEET_CLOSE_THRESHOLD ||
            gestureState.vy > 1.15;

          if (shouldClose) {
            closeDeviceSheet();
            return;
          }

          Animated.parallel([
            Animated.timing(sheetTranslateY, {
              toValue: 0,
              duration: 180,
              useNativeDriver: true,
            }),
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 180,
              useNativeDriver: true,
            }),
          ]).start();
        },
        onPanResponderTerminate: () => {
          Animated.parallel([
            Animated.timing(sheetTranslateY, {
              toValue: 0,
              duration: 180,
              useNativeDriver: true,
            }),
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 180,
              useNativeDriver: true,
            }),
          ]).start();
        },
      }),
    [backdropOpacity, closeDeviceSheet, sheetTranslateY]
  );

  const deviceKeyExtractor = useCallback(
    (item: RoomDashboardDevice) => item.documentId,
    []
  );

  const renderDeviceItem = useCallback(
    ({ item }: { item: RoomDashboardDevice }) => (
      <DevicePreviewCard
        device={item}
        onPress={() => openDeviceSheet(item.documentId)}
      />
    ),
    [openDeviceSheet]
  );

  const refreshControl = useMemo(
    () => (
      <RefreshControl
        refreshing={isRefreshing}
        onRefresh={handleRefreshAll}
        tintColor="#1C7C8C"
      />
    ),
    [handleRefreshAll, isRefreshing]
  );

  if (isLoadingRooms) {
    return (
      <SafeAreaView
        edges={['top', 'left', 'right']}
        className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]"
      >
        <View className="flex-1 pt-2">
          <CenteredState
            title="Loading rooms..."
            description="Please wait a moment."
          />
        </View>
      </SafeAreaView>
    );
  }

  if (errorMessage) {
    return (
      <SafeAreaView
        edges={['top', 'left', 'right']}
        className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]"
      >
        <View className="flex-1 pt-2">
          <CenteredState
            title={errorMessage}
            actionLabel="Try again"
            onActionPress={() => {
              void loadRooms();
            }}
            isError
          />
        </View>
      </SafeAreaView>
    );
  }

  if (rooms.length === 0) {
    return (
      <SafeAreaView
        edges={['top', 'left', 'right']}
        className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]"
      >
        <View className="flex-1 pt-2">
          <CenteredState
            title="No rooms yet"
            description="Add your first room in the Room tab to start monitoring devices."
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <>
      <SafeAreaView
        edges={['top', 'left', 'right']}
        className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]"
      >
        <View className="flex-1 pt-2">
          <View className="px-5 pb-3">
            <View className="self-start rounded-full border border-[#D8E2E3] bg-white/90 px-4 py-2 dark:border-[#223136] dark:bg-[#111A1D]">
              <Text className="text-[18px] font-bold tracking-[0.22em] text-[#476067] dark:text-[#A8C0C4]">
                AETHERA
              </Text>
            </View>

            <Text className="mt-4 text-[30px] leading-[36px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
              Climate dashboard
            </Text>

            <Text className="mt-2 text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
              Monitor room conditions, refresh telemetry, and manage connected
              devices with calm clarity.
            </Text>
          </View>

          <View className="flex-1">
            <RoomSelector
              rooms={rooms}
              selectedRoomId={selectedRoomId}
              onSelectRoom={handleSelectRoom}
            />

            {!selectedRoomId ? (
              <View className="flex-1 px-5 pb-8 pt-3">
                <View className="flex-1 overflow-hidden rounded-[28px] border border-[#DCE5E7] bg-white dark:border-[#1E2A2E] dark:bg-[#10181B]">
                  <CenteredState
                    title="Select a room"
                    description="Choose a room above to see all devices inside it."
                  />
                </View>
              </View>
            ) : selectedRoomState?.loading && !selectedRoomState?.data ? (
              <View className="flex-1 px-5 pb-8 pt-3">
                <View className="flex-1 overflow-hidden rounded-[28px] border border-[#DCE5E7] bg-white dark:border-[#1E2A2E] dark:bg-[#10181B]">
                  <CenteredState
                    title="Loading room devices..."
                    description="Fetching devices and telemetry."
                  />
                </View>
              </View>
            ) : selectedRoomState?.error && !selectedRoomState?.data ? (
              <View className="flex-1 px-5 pb-8 pt-3">
                <View className="flex-1 overflow-hidden rounded-[28px] border border-[#DCE5E7] bg-white dark:border-[#1E2A2E] dark:bg-[#10181B]">
                  <CenteredState
                    title={selectedRoomState.error}
                    actionLabel="Retry"
                    onActionPress={() => {
                      void handleRefreshSelectedRoom();
                    }}
                    isError
                  />
                </View>
              </View>
            ) : (
              <FlatList
                data={selectedRoomDevices}
                keyExtractor={deviceKeyExtractor}
                renderItem={renderDeviceItem}
                refreshControl={refreshControl}
                contentContainerStyle={styles.deviceListContent}
                ItemSeparatorComponent={() => <View style={styles.deviceListSeparator} />}
                ListHeaderComponent={
                  <View style={styles.listHeader}>
                    <RoomHeaderCard
                      room={selectedRoom}
                      deviceCount={selectedRoomDevices.length}
                      error={selectedRoomState?.error}
                      isRefreshing={isRoomButtonLoading}
                      onRefresh={() => {
                        void handleRefreshSelectedRoom();
                      }}
                    />

                    <Pressable
                      accessibilityRole="button"
                      onPress={openConnectDeviceModal}
                      disabled={isConnectingNewDevice}
                      className={`mt-3 mb-4 min-h-[56px] items-center justify-center rounded-[20px] border px-4 ${
                        isConnectingNewDevice
                          ? 'border-[#78AEB6] bg-[#78AEB6]'
                          : 'border-[#1C7C8C] bg-[#1C7C8C] active:bg-[#166977]'
                      }`}
                    >
                      {isConnectingNewDevice ? (
                        <View className="flex-row items-center">
                          <ActivityIndicator color="#FFFFFF" />
                          <Text className="ml-2 text-[15px] font-semibold text-white">
                            Syncing device...
                          </Text>
                        </View>
                      ) : (
                        <Text className="text-[15px] font-semibold text-white">
                          Connect New Device
                        </Text>
                      )}
                    </Pressable>
                  </View>
                }
                ListEmptyComponent={
                  <View className="mt-4 rounded-[24px] border border-[#DCE5E7] bg-white px-5 py-5 dark:border-[#1E2A2E] dark:bg-[#10181B]">
                    <Text className="text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                      No devices are assigned to this room yet.
                    </Text>
                  </View>
                }
                showsVerticalScrollIndicator={false}
              />
            )}
          </View>
        </View>
      </SafeAreaView>

      <Modal
        visible={isDeviceSheetMounted}
        transparent
        animationType="none"
        onRequestClose={closeDeviceSheet}
      >
        <View style={styles.deviceSheetRoot}>
          <Animated.View
            pointerEvents="none"
            style={[styles.deviceSheetBackdrop, { opacity: backdropOpacity }]}
          />

          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeDeviceSheet}
          />

          <Animated.View
            style={[
              styles.deviceSheetContainer,
              {
                transform: [{ translateY: sheetTranslateY }],
              },
            ]}
          >
            <View
              className="max-h-full rounded-t-[32px] border border-b-0 border-[#DCE5E7] bg-[#F4F7F7] dark:border-[#1E2A2E] dark:bg-[#0B1214]"
              style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            >
              <View
                {...panResponder.panHandlers}
                className="items-center px-5 pb-2 pt-3"
              >
                <View className="h-1.5 w-14 rounded-full bg-[#CCD8DA] dark:bg-[#314347]" />
              </View>

              <View style={styles.deviceSheetContent}>
                {selectedDevice ? (
                  <DeviceControlCard
                    device={selectedDevice}
                    latestTelemetry={latestTelemetryByDeviceId.get(
                      selectedDevice.documentId
                    )}
                    isSubmitting={deviceSubmittingId === selectedDevice.documentId}
                    onSave={(innerDeviceId, input) =>
                      handleSaveDevice(selectedRoomId ?? '', innerDeviceId, input)
                    }
                  />
                ) : null}
              </View>
            </View>
          </Animated.View>
        </View>
      </Modal>

      <Modal
        visible={isConnectModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeConnectDeviceModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalKeyboardAvoiding}
        >
          <View style={styles.modalBackdrop}>
            <View
              style={styles.modalCard}
              className="border border-[#DCE5E7] bg-white dark:border-[#1E2A2E] dark:bg-[#10181B]"
            >
              <View style={styles.modalHeader}>
                <Text className="text-[22px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
                  Connect New Device
                </Text>

                <Text className="text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                  Enter the device information for{' '}
                  <Text className="font-semibold text-[#0F1C20] dark:text-[#F2F7F7]">
                    {selectedRoom?.name ?? 'the selected room'}
                  </Text>
                  .
                </Text>
              </View>

              <View style={styles.modalForm}>
                <View style={styles.inputGroup}>
                  <Text className="text-[13px] font-medium text-[#33464B] dark:text-[#B7C8CC]">
                    Device UID
                  </Text>
                  <TextInput
                    value={deviceUidInput}
                    onChangeText={setDeviceUidInput}
                    placeholder="esp32-notify-a1b2c3d4e5f6"
                    placeholderTextColor="#8EA0A5"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isConnectingNewDevice}
                    className="rounded-2xl border border-[#D6E0E2] bg-[#F8FBFB] px-4 py-4 text-[15px] text-[#0F1C20] dark:border-[#223136] dark:bg-[#0D1417] dark:text-[#F2F7F7]"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text className="text-[13px] font-medium text-[#33464B] dark:text-[#B7C8CC]">
                    Display Name
                  </Text>
                  <TextInput
                    value={displayNameInput}
                    onChangeText={setDisplayNameInput}
                    placeholder="ESP32 A1B2C3D4E5F6"
                    placeholderTextColor="#8EA0A5"
                    autoCapitalize="words"
                    autoCorrect={false}
                    editable={!isConnectingNewDevice}
                    className="rounded-2xl border border-[#D6E0E2] bg-[#F8FBFB] px-4 py-4 text-[15px] text-[#0F1C20] dark:border-[#223136] dark:bg-[#0D1417] dark:text-[#F2F7F7]"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text className="text-[13px] font-medium text-[#33464B] dark:text-[#B7C8CC]">
                    Firmware Version
                  </Text>
                  <TextInput
                    value={firmwareVersionInput}
                    onChangeText={setFirmwareVersionInput}
                    placeholder="1.0.0"
                    placeholderTextColor="#8EA0A5"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isConnectingNewDevice}
                    className="rounded-2xl border border-[#D6E0E2] bg-[#F8FBFB] px-4 py-4 text-[15px] text-[#0F1C20] dark:border-[#223136] dark:bg-[#0D1417] dark:text-[#F2F7F7]"
                  />
                </View>
              </View>

              <View style={styles.modalActions}>
                <Pressable
                  onPress={closeConnectDeviceModal}
                  disabled={isConnectingNewDevice}
                  className={`min-w-[96px] items-center justify-center rounded-2xl px-4 py-3 ${
                    isConnectingNewDevice
                      ? 'bg-[#E4ECEE] dark:bg-[#182225]'
                      : 'bg-[#EDF3F4] active:bg-[#E4ECEE] dark:bg-[#172124] dark:active:bg-[#1B282C]'
                  }`}
                >
                  <Text className="text-[14px] font-semibold text-[#0F1C20] dark:text-[#F2F7F7]">
                    Cancel
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    void handleSubmitConnectDevice();
                  }}
                  disabled={!deviceUidInput.trim() || isConnectingNewDevice}
                  className={`min-w-[112px] items-center justify-center rounded-2xl px-4 py-3 ${
                    !deviceUidInput.trim() || isConnectingNewDevice
                      ? 'bg-[#78AEB6]'
                      : 'bg-[#1C7C8C] active:bg-[#166977]'
                  }`}
                >
                  {isConnectingNewDevice ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text className="text-[14px] font-semibold text-white">
                      Connect
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

export default function HomeScreen() {
  const isFocused = useIsFocused();

  /**
   * When Home is not focused, unmount the dashboard content entirely.
   * This stops useRoomsDashboard() from staying active in the background,
   * so API calls / polling / refresh side-effects won't keep running.
   */
  if (!isFocused) {
    return null;
  }

  return <HomeScreenContent />;
}

const styles = StyleSheet.create({
  deviceListContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 132,
  },
  deviceListSeparator: {
    height: 16,
  },
  listHeader: {
    paddingTop: 8,
    paddingBottom: 4,
    rowGap: 12,
  },
  deviceSheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  deviceSheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(9, 16, 19, 0.48)',
  },
  deviceSheetContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: DEVICE_SHEET_MAX_HEIGHT,
  },
  deviceSheetContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 4,
  },
  modalKeyboardAvoiding: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 16, 19, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  modalHeader: {
    rowGap: 8,
  },
  modalForm: {
    marginTop: 24,
    rowGap: 16,
  },
  inputGroup: {
    rowGap: 8,
  },
  modalActions: {
    marginTop: 24,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    columnGap: 12,
  },
});