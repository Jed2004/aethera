export type RoomListItem = {
  id?: number | string;
  documentId?: string;
  name: string;
  description?: string | null;
};

export type RoomListResponse = {
  data?: RoomListItem[];
};

export type RoomDashboardDevice = {
  documentId: string;
  deviceUid: string;
  displayName: string | null;
  connectionStatus: string | null;
  lastSeenAt?: string | null;
  lastTelemetryAt?: string | null;
};

export type RoomDashboardResponse = {
  data?: {
    room?: {
      documentId: string;
      name: string;
    };
    devices?: RoomDashboardDevice[];
  };
};

export type HistoryPoint = {
  timestamp: string;
  avgTemperature: number | null;
  minTemperature: number | null;
  maxTemperature: number | null;
  avgHumidity: number | null;
  minHumidity: number | null;
  maxHumidity: number | null;
  sampleCount: number;
};

export type DeviceHistoryResponse = {
  data?: {
    device?: {
      documentId: string;
      deviceUid: string;
      displayName: string | null;
      connectionStatus: string | null;
      lastSeenAt: string | null;
      lastTelemetryAt: string | null;
      lastHeartbeatAt: string | null;
      isActive: boolean | null;
      room: {
        id: string | number | null;
        documentId: string | null;
        name: string | null;
      } | null;
    };
    range?: '1h' | '24h';
    bucket?: '1m' | '5m' | '15m';
    from?: string;
    to?: string;
    hasDataInRange?: boolean;
    pointsWithData?: number;
    latestDataTimestamp?: string | null;
    emptyReason?: string | null;
    points?: HistoryPoint[];
  };
};