export type NotificationType =
  | 'temperature_exceeded'
  | 'humidity_exceeded'
  | 'room_created'
  | 'room_updated'
  | 'room_deleted'
  | 'device_created'
  | 'device_updated'
  | 'device_deleted';

export type NotificationSeverity = 'info' | 'warning' | 'critical';

export type NotificationItem = {
  documentId: string;
  title: string;
  message: string;
  type: NotificationType;
  severity: NotificationSeverity;
  isRead: boolean;
  readAt: string | null;
  triggeredAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  payload: Record<string, unknown> | null;
  room: {
    documentId: string | null;
    name: string | null;
  } | null;
  device: {
    documentId: string | null;
    deviceUid: string | null;
    displayName: string | null;
  } | null;
};

export type NotificationsResponse = {
  data?: {
    unreadCount?: number;
    notifications?: NotificationItem[];
  };
};

export type MarkOneReadResponse = {
  data?: {
    documentId?: string;
    isRead?: boolean;
    readAt?: string | null;
  };
};

export type MarkAllReadResponse = {
  data?: {
    updatedCount?: number;
  };
};