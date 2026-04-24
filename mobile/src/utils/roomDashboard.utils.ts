import { type UpdateDeviceInput } from '@/services/deviceService';
import type { RoomDashboardDevice } from '@/types/room';

export type DeviceDraft = {
  temperatureThreshold: string;
  humidityThreshold: string;
  fanOn: boolean;
  humidifierOn: boolean;
  manual: boolean;
};

export function toDisplayNumber(value: number | null | undefined, suffix = '') {
  if (typeof value !== 'number' || Number.isNaN(value)) return '-';
  return `${value}${suffix}`;
}

export function toInputNumber(value: number | null | undefined) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '';
  return String(value);
}

export function parseOptionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const parsed = Number(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function createDeviceDraft(device: RoomDashboardDevice): DeviceDraft {
  return {
    temperatureThreshold: toInputNumber(device.temperatureThreshold),
    humidityThreshold: toInputNumber(device.humidityThreshold),
    fanOn: device.fanOn,
    humidifierOn: device.humidifierOn,
    manual: device.manual,
  };
}

export function buildUpdateInput(
  device: RoomDashboardDevice,
  draft: DeviceDraft
): UpdateDeviceInput {
  return {
    temperatureThreshold: parseOptionalNumber(draft.temperatureThreshold),
    humidityThreshold: parseOptionalNumber(draft.humidityThreshold),
    manual: draft.manual,
    fanOn: draft.fanOn,
    humidifierOn: draft.humidifierOn,
    connectionStatus: device.connectionStatus,
  };
}