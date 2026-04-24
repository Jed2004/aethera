import { apiRequest } from '@/lib/api';
import type {
  DeviceConnectionStatus,
  RoomDashboardData,
  RoomDashboardDevice,
  RoomDashboardResponse,
  RoomDashboardTelemetryItem,
  RoomListItem,
  RoomListResponse,
  RoomMutationItem,
  RoomMutationResponse,
} from '@/types/room';

type UnknownRecord = Record<string, any>;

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

const toNumberOrNull = (value: unknown): number | null => {
  return typeof value === 'number' && !Number.isNaN(value) ? value : null;
};

const toNumberOrZero = (value: unknown): number => {
  return typeof value === 'number' && !Number.isNaN(value) ? value : 0;
};

const toBoolean = (value: unknown): boolean => Boolean(value);

const normalizeRoom = (item: unknown): RoomListItem | null => {
  const raw = unwrapAttributes(item);
  if (!raw) return null;

  const name =
    typeof raw.name === 'string' && raw.name.trim().length > 0
      ? raw.name.trim()
      : '';

  if (!name) return null;

  return {
    id: raw.id,
    documentId:
      typeof raw.documentId === 'string' && raw.documentId.trim()
        ? raw.documentId
        : undefined,
    name,
    description: toNullableString(raw.description),
  };
};

const normalizeRoomMutationItem = (item: unknown): RoomMutationItem | null => {
  const raw = unwrapAttributes(item);

  if (!raw || typeof raw.documentId !== 'string' || typeof raw.name !== 'string') {
    return null;
  }

  return {
    documentId: raw.documentId,
    name: raw.name,
    description: toNullableString(raw.description),
    createdAt: toNullableString(raw.createdAt),
    updatedAt: toNullableString(raw.updatedAt),
  };
};

const normalizeDashboardDevice = (item: unknown): RoomDashboardDevice | null => {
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

const normalizeTelemetryDevice = (
  item: unknown
): RoomDashboardTelemetryItem['device'] | null => {
  const raw = unwrapAttributes(item);
  if (!raw || typeof raw.documentId !== 'string' || typeof raw.deviceUid !== 'string') {
    return null;
  }

  const roomRaw = isObject(raw.room) ? unwrapAttributes(raw.room) : null;

  return {
    documentId: raw.documentId,
    deviceUid: raw.deviceUid,
    displayName: toNullableString(raw.displayName),
    connectionStatus: toConnectionStatus(raw.connectionStatus),
    lastSeenAt: toNullableString(raw.lastSeenAt),
    lastTelemetryAt: toNullableString(raw.lastTelemetryAt),
    lastHeartbeatAt: toNullableString(raw.lastHeartbeatAt),
    isActive: toBoolean(raw.isActive),
    room:
      roomRaw && typeof roomRaw.documentId === 'string'
        ? {
            documentId: roomRaw.documentId,
            name: toNullableString(roomRaw.name),
          }
        : null,
  };
};

const normalizeTelemetryItem = (
  item: unknown
): RoomDashboardTelemetryItem | null => {
  const raw = unwrapAttributes(item);
  if (!raw || typeof raw.documentId !== 'string') return null;

  return {
    id: typeof raw.id === 'number' ? raw.id : null,
    documentId: raw.documentId,
    temperature: toNumberOrNull(raw.temperature),
    humidity: toNumberOrNull(raw.humidity),
    receivedAt: toNullableString(raw.receivedAt),
    createdAt: toNullableString(raw.createdAt),
    device: normalizeTelemetryDevice(raw.device),
  };
};

const normalizeRoomListResponse = (response: RoomListResponse): RoomListItem[] => {
  const data = response?.data;

  if (Array.isArray(data)) {
    return data.map(normalizeRoom).filter(Boolean) as RoomListItem[];
  }

  if (Array.isArray(response as unknown)) {
    return (response as unknown[]).map(normalizeRoom).filter(Boolean) as RoomListItem[];
  }

  return [];
};

const normalizeDashboardResponse = (
  response: RoomDashboardResponse
): RoomDashboardData | null => {
  const data = response?.data;
  if (!isObject(data)) return null;

  const roomRaw = isObject(data.room) ? unwrapAttributes(data.room) : null;
  const summaryRaw = isObject(data.summary) ? data.summary : undefined;
  const environmentRaw = isObject(data.aggregatedEnvironment)
    ? data.aggregatedEnvironment
    : undefined;

  const devices = Array.isArray(data.devices)
    ? data.devices
        .map(normalizeDashboardDevice)
        .filter(Boolean) as RoomDashboardDevice[]
    : [];

  const latestTelemetry = Array.isArray(data.latestTelemetry)
    ? data.latestTelemetry
        .map(normalizeTelemetryItem)
        .filter(Boolean) as RoomDashboardTelemetryItem[]
    : [];

  const room =
    roomRaw &&
    typeof roomRaw.documentId === 'string' &&
    typeof roomRaw.name === 'string'
      ? {
          documentId: roomRaw.documentId,
          name: roomRaw.name,
          description: toNullableString(roomRaw.description),
          createdAt: toNullableString(roomRaw.createdAt),
          updatedAt: toNullableString(roomRaw.updatedAt),
        }
      : undefined;

  return {
    room,
    summary: summaryRaw
      ? {
          totalDevices: toNumberOrZero(summaryRaw.totalDevices),
          onlineDevices: toNumberOrZero(summaryRaw.onlineDevices),
          offlineDevices: toNumberOrZero(summaryRaw.offlineDevices),
          staleDevices: toNumberOrZero(summaryRaw.staleDevices),
          disconnectedDevices: toNumberOrZero(summaryRaw.disconnectedDevices),
          manualDevices: toNumberOrZero(summaryRaw.manualDevices),
          automationDevices: toNumberOrZero(summaryRaw.automationDevices),
          mixedConnectionStates: toBoolean(summaryRaw.mixedConnectionStates),
          mixedControlModes: toBoolean(summaryRaw.mixedControlModes),
        }
      : undefined,
    aggregatedEnvironment: environmentRaw
      ? {
          temperature: toNumberOrNull(environmentRaw.temperature),
          humidity: toNumberOrNull(environmentRaw.humidity),
        }
      : undefined,
    devices,
    latestTelemetry,
  };
};

function getUniqueDeviceDocumentIds(devices: RoomDashboardDevice[] | undefined): string[] {
  if (!Array.isArray(devices) || devices.length === 0) {
    return [];
  }

  const seen = new Set<string>();
  const result: string[] = [];

  for (const device of devices) {
    const documentId =
      typeof device?.documentId === 'string' ? device.documentId.trim() : '';

    if (!documentId || seen.has(documentId)) {
      continue;
    }

    seen.add(documentId);
    result.push(documentId);
  }

  return result;
}

export async function getRooms(): Promise<RoomListItem[]> {
  const response = await apiRequest<RoomListResponse>('/rooms', {
    method: 'GET',
  });

  return normalizeRoomListResponse(response);
}

export async function getRoomDashboard(roomId: string): Promise<RoomDashboardData> {
  const response = await apiRequest<RoomDashboardResponse>(`/rooms/${roomId}/dashboard`, {
    method: 'GET',
  });

  const dashboard = normalizeDashboardResponse(response);

  if (!dashboard) {
    throw new Error('Unable to load room details right now. Please try again.');
  }

  return dashboard;
}

export async function createRoom(input: {
  name: string;
  description?: string;
}): Promise<RoomMutationItem> {
  const response = await apiRequest<RoomMutationResponse>('/rooms', {
    method: 'POST',
    body: JSON.stringify({
      data: {
        name: input.name.trim(),
        description: input.description?.trim() || null,
      },
    }),
  });

  const room = normalizeRoomMutationItem(response?.data);

  if (!room?.documentId) {
    throw new Error('Unable to create the room right now.');
  }

  return room;
}

export async function updateRoom(
  roomId: string,
  input: {
    name: string;
    description?: string;
  }
): Promise<RoomMutationItem> {
  const trimmedRoomId = roomId.trim();

  if (!trimmedRoomId) {
    throw new Error('Room ID is required.');
  }

  const currentDashboard = await getRoomDashboard(trimmedRoomId);
  const existingDeviceIds = getUniqueDeviceDocumentIds(currentDashboard.devices);

  const response = await apiRequest<RoomMutationResponse>(`/rooms/${trimmedRoomId}`, {
    method: 'PUT',
    body: JSON.stringify({
      data: {
        name: input.name.trim(),
        description: input.description?.trim() || null,
        devices: {
          set: existingDeviceIds,
        },
      },
    }),
  });

  const room = normalizeRoomMutationItem(response?.data);

  if (!room?.documentId) {
    throw new Error('Unable to update the room right now.');
  }

  return room;
}

export async function deleteRoom(roomId: string): Promise<void> {
  await apiRequest(`/rooms/${roomId}`, {
    method: 'DELETE',
  });
}