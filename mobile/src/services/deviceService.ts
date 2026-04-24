import { apiRequest } from '@/lib/api';
import type {
  DeviceConnectionStatus,
  RoomDashboardDevice,
} from '@/types/room';

type UnknownRecord = Record<string, any>;

export type UpdateDeviceInput = {
  temperatureThreshold: number | null;
  humidityThreshold: number | null;
  manual: boolean;
  fanOn: boolean;
  humidifierOn: boolean;
  connectionStatus?: DeviceConnectionStatus;
};

export type RegisterOrConnectDeviceInput = {
  roomId: string;
  deviceUid: string;
  displayName?: string | null;
  firmwareVersion?: string | null;
};

export type RegisterOrConnectAction = 'initialized' | 'existing';

export type RegisterOrConnectDeviceRoom = {
  documentId: string;
  name: string | null;
} | null;

export type RegisterOrConnectDeviceResult = {
  device: RoomDashboardDevice & {
    room: RegisterOrConnectDeviceRoom;
  };
  action: RegisterOrConnectAction;
  deviceApiKey: string | null;
};

type DeviceMutationResponse = {
  data?: unknown;
};

type RegisterOrConnectResponse = {
  data?: unknown;
  meta?: {
    action?: unknown;
    deviceApiKey?: unknown;
  };
};

const isObject = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null;

const unwrapAttributes = (item: unknown): UnknownRecord | null => {
  if (!isObject(item)) return null;

  if (isObject(item.attributes)) {
    return {
      ...item.attributes,
      id: item.id,
      documentId: item.documentId ?? item.attributes.documentId,
    };
  }

  return item;
};

const toNullableString = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const toConnectionStatus = (value: unknown): DeviceConnectionStatus => {
  switch (value) {
    case 'online':
    case 'offline':
    case 'stale':
    case 'disconnected':
      return value;
    default:
      return 'offline';
  }
};

const toNumberOrZero = (value: unknown): number => {
  return typeof value === 'number' && !Number.isNaN(value) ? value : 0;
};

const toBoolean = (value: unknown): boolean => Boolean(value);

const normalizeDevice = (item: unknown): RoomDashboardDevice | null => {
  const raw = unwrapAttributes(item);

  if (!raw || typeof raw.documentId !== 'string' || typeof raw.deviceUid !== 'string') {
    return null;
  }

  return {
    documentId: raw.documentId,
    deviceUid: raw.deviceUid,
    displayName: toNullableString(raw.displayName),
    manual: toBoolean(raw.manual),
    temperatureThreshold: toNumberOrZero(raw.temperatureThreshold),
    humidityThreshold: toNumberOrZero(raw.humidityThreshold),
    fanOn: toBoolean(raw.fanOn),
    humidifierOn: toBoolean(raw.humidifierOn),
    connectionStatus: toConnectionStatus(raw.connectionStatus),
    lastSeenAt: toNullableString(raw.lastSeenAt),
    lastTelemetryAt: toNullableString(raw.lastTelemetryAt),
    lastHeartbeatAt: toNullableString(raw.lastHeartbeatAt),
    firmwareVersion: toNullableString(raw.firmwareVersion),
    isActive: toBoolean(raw.isActive),
  };
};

const normalizeDeviceRoom = (value: unknown): RegisterOrConnectDeviceRoom => {
  const raw = unwrapAttributes(value);

  if (!raw || typeof raw.documentId !== 'string') {
    return null;
  }

  return {
    documentId: raw.documentId,
    name: toNullableString(raw.name),
  };
};

const normalizeRegisterOrConnectAction = (
  value: unknown
): RegisterOrConnectAction | null => {
  switch (value) {
    case 'initialized':
    case 'existing':
      return value;
    default:
      return null;
  }
};

const normalizeRegisterOrConnectResult = (
  response: RegisterOrConnectResponse
): RegisterOrConnectDeviceResult | null => {
  const normalizedDevice = normalizeDevice(response?.data);
  const rawDevice = unwrapAttributes(response?.data);
  const action = normalizeRegisterOrConnectAction(response?.meta?.action);

  if (!normalizedDevice || !rawDevice || !action) {
    return null;
  }

  return {
    device: {
      ...normalizedDevice,
      room: normalizeDeviceRoom(rawDevice.room),
    },
    action,
    deviceApiKey: toNullableString(response?.meta?.deviceApiKey),
  };
};

export async function updateDevice(
  deviceId: string,
  input: UpdateDeviceInput
): Promise<RoomDashboardDevice> {
  const data: Record<string, unknown> = {
    temperatureThreshold: input.temperatureThreshold,
    humidityThreshold: input.humidityThreshold,
    manual: input.manual,
    fanOn: input.fanOn,
    humidifierOn: input.humidifierOn,
  };

  if (input.connectionStatus) {
    data.connectionStatus = input.connectionStatus;
  }

  const response = await apiRequest<DeviceMutationResponse>(`/devices/${deviceId}`, {
    method: 'PUT',
    body: JSON.stringify({ data }),
  });

  const normalized = normalizeDevice(response?.data);

  if (!normalized) {
    throw new Error('Unable to update the device right now.');
  }

  return normalized;
}

export async function registerOrConnectDevice(
  input: RegisterOrConnectDeviceInput
): Promise<RegisterOrConnectDeviceResult> {
  const roomId = input.roomId.trim();
  const deviceUid = input.deviceUid.trim();
  const displayName = toNullableString(input.displayName);
  const firmwareVersion = toNullableString(input.firmwareVersion);

  if (!roomId) {
    throw new Error('A valid room is required.');
  }

  if (!deviceUid) {
    throw new Error('A valid device identifier is required.');
  }

  const data: Record<string, unknown> = {
    roomId,
    deviceUid,
  };

  if (displayName) {
    data.displayName = displayName;
  }

  if (firmwareVersion) {
    data.firmwareVersion = firmwareVersion;
  }

  const response = await apiRequest<RegisterOrConnectResponse>(
    '/devices/register-or-connect',
    {
      method: 'POST',
      body: JSON.stringify({ data }),
    }
  );

  const normalized = normalizeRegisterOrConnectResult(response);

  if (!normalized) {
    throw new Error('Unable to connect the device right now.');
  }

  return normalized;
}
