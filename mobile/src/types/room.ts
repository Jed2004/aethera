export type NullableString = string | null;
export type RoomIdentifier = string;

export type RoomListItem = {
  id?: number | string;
  documentId?: RoomIdentifier;
  name: string;
  description?: NullableString;
};

export type RoomMutationItem = {
  documentId: RoomIdentifier;
  name: string;
  description: NullableString;
  createdAt?: NullableString;
  updatedAt?: NullableString;
};

export type RoomSummary = {
  totalDevices: number;
  onlineDevices: number;
  offlineDevices: number;
  staleDevices: number;
  disconnectedDevices: number;
  manualDevices: number;
  automationDevices: number;
  mixedConnectionStates: boolean;
  mixedControlModes: boolean;
};

export type AggregatedEnvironment = {
  temperature: number | null;
  humidity: number | null;
};

export type DeviceConnectionStatus =
  | 'online'
  | 'offline'
  | 'stale'
  | 'disconnected';

export type RoomDashboardRoom = {
  documentId: RoomIdentifier;
  name: string;
  description: NullableString;
  createdAt: NullableString;
  updatedAt: NullableString;
};

export type RoomDashboardDevice = {
  documentId: RoomIdentifier;
  deviceUid: string;
  displayName: NullableString;
  manual: boolean;
  temperatureThreshold: number;
  humidityThreshold: number;
  fanOn: boolean;
  humidifierOn: boolean;
  connectionStatus: DeviceConnectionStatus;
  lastSeenAt: NullableString;
  lastTelemetryAt: NullableString;
  lastHeartbeatAt: NullableString;
  firmwareVersion: NullableString;
  isActive: boolean;
};

export type RoomTelemetryRoomRef = {
  documentId: RoomIdentifier;
  name: NullableString;
};

export type RoomTelemetryDeviceRef = {
  documentId: RoomIdentifier;
  deviceUid: string;
  displayName: NullableString;
  connectionStatus: DeviceConnectionStatus;
  lastSeenAt: NullableString;
  lastTelemetryAt: NullableString;
  lastHeartbeatAt: NullableString;
  isActive: boolean;
  room: RoomTelemetryRoomRef | null;
};

export type RoomDashboardTelemetryItem = {
  id: number | null;
  documentId: RoomIdentifier;
  temperature: number | null;
  humidity: number | null;
  receivedAt: NullableString;
  createdAt: NullableString;
  device: RoomTelemetryDeviceRef | null;
};

export type RoomDashboardData = {
  room?: RoomDashboardRoom;
  summary?: RoomSummary;
  aggregatedEnvironment?: AggregatedEnvironment;
  devices?: RoomDashboardDevice[];
  latestTelemetry?: RoomDashboardTelemetryItem[];
};

export type RoomListResponse = {
  data?: unknown;
};

export type RoomMutationResponse = {
  data?: unknown;
};

export type RoomDashboardResponse = {
  data?: unknown;
};