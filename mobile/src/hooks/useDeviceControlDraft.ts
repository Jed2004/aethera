import { useCallback, useEffect, useRef, useState } from 'react';

import { type UpdateDeviceInput } from '@/services/deviceService';
import type { RoomDashboardDevice } from '@/types/room';
import {
  buildUpdateInput,
  createDeviceDraft,
  parseOptionalNumber,
  type DeviceDraft,
} from '@/utils/roomDashboard.utils';

type UseDeviceControlDraftParams = {
  device: RoomDashboardDevice;
  isSubmitting: boolean;
  onSave: (deviceId: string, input: UpdateDeviceInput) => Promise<void>;
};

type ThresholdField = 'temperatureThreshold' | 'humidityThreshold';

type PendingThresholdDraft = Pick<
  DeviceDraft,
  'temperatureThreshold' | 'humidityThreshold'
>;

type ControlDraft = Pick<DeviceDraft, 'manual' | 'fanOn' | 'humidifierOn'>;

const THRESHOLD_AUTOSAVE_DELAY_MS = 500;

function sanitizeNumericInput(value: string) {
  const normalized = value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const firstDotIndex = normalized.indexOf('.');

  if (firstDotIndex === -1) {
    return normalized;
  }

  const integerPart = normalized.slice(0, firstDotIndex);
  const decimalPart = normalized
    .slice(firstDotIndex + 1)
    .replace(/\./g, '');

  return `${integerPart}.${decimalPart}`;
}

function pickControls(draft: DeviceDraft): ControlDraft {
  return {
    manual: draft.manual,
    fanOn: draft.fanOn,
    humidifierOn: draft.humidifierOn,
  };
}

export function useDeviceControlDraft({
  device,
  isSubmitting,
  onSave,
}: UseDeviceControlDraftParams) {
  const [draft, setDraft] = useState<DeviceDraft>(() => createDeviceDraft(device));

  const mountedRef = useRef(true);
  const activeDeviceIdRef = useRef(device.documentId);

  const draftRef = useRef(draft);
  const latestDeviceRef = useRef(device);
  const serverDraftRef = useRef<DeviceDraft>(createDeviceDraft(device));
  const isSubmittingRef = useRef(isSubmitting);

  const debounceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pendingThresholdsRef = useRef<PendingThresholdDraft | null>(null);
  const isThresholdSaveInFlightRef = useRef(false);
  const thresholdSaveGenerationRef = useRef(0);

  const queuedControlDraftRef = useRef<ControlDraft | null>(null);
  const isControlSaveInFlightRef = useRef(false);
  const controlSaveGenerationRef = useRef(0);

  const applyDraft = useCallback((nextDraft: DeviceDraft) => {
    draftRef.current = nextDraft;

    if (mountedRef.current) {
      setDraft(nextDraft);
    }
  }, []);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
  }, [isSubmitting]);

  const flushThresholdSave = useCallback(async () => {
    if (isSubmittingRef.current || isThresholdSaveInFlightRef.current) {
      return;
    }

    const pendingThresholds = pendingThresholdsRef.current;
    if (!pendingThresholds) {
      return;
    }

    const saveGeneration = thresholdSaveGenerationRef.current;

    const nextDraft: DeviceDraft = {
      ...draftRef.current,
      temperatureThreshold: pendingThresholds.temperatureThreshold,
      humidityThreshold: pendingThresholds.humidityThreshold,
    };

    const nextTemperature = parseOptionalNumber(nextDraft.temperatureThreshold);
    const nextHumidity = parseOptionalNumber(nextDraft.humidityThreshold);

    const hasInvalidTemperature =
      nextDraft.temperatureThreshold.trim() !== '' && nextTemperature === null;
    const hasInvalidHumidity =
      nextDraft.humidityThreshold.trim() !== '' && nextHumidity === null;

    if (hasInvalidTemperature || hasInvalidHumidity) {
      return;
    }

    pendingThresholdsRef.current = null;
    isThresholdSaveInFlightRef.current = true;

    try {
      await onSave(
        latestDeviceRef.current.documentId,
        buildUpdateInput(latestDeviceRef.current, nextDraft)
      );

      if (
        !mountedRef.current ||
        saveGeneration !== thresholdSaveGenerationRef.current
      ) {
        return;
      }

      serverDraftRef.current = {
        ...serverDraftRef.current,
        temperatureThreshold: nextDraft.temperatureThreshold,
        humidityThreshold: nextDraft.humidityThreshold,
      };
    } catch {
      if (
        !mountedRef.current ||
        saveGeneration !== thresholdSaveGenerationRef.current
      ) {
        return;
      }

      if (!pendingThresholdsRef.current && debounceTimeoutRef.current === null) {
        applyDraft({
          ...draftRef.current,
          temperatureThreshold: serverDraftRef.current.temperatureThreshold,
          humidityThreshold: serverDraftRef.current.humidityThreshold,
        });
      }
    } finally {
      if (
        !mountedRef.current ||
        saveGeneration !== thresholdSaveGenerationRef.current
      ) {
        return;
      }

      isThresholdSaveInFlightRef.current = false;

      if (pendingThresholdsRef.current && !isSubmittingRef.current) {
        void flushThresholdSave();
      }
    }
  }, [applyDraft, onSave]);

  const flushControlSave = useCallback(async () => {
    if (isControlSaveInFlightRef.current || !queuedControlDraftRef.current) {
      return;
    }

    const saveGeneration = controlSaveGenerationRef.current;
    isControlSaveInFlightRef.current = true;

    try {
      while (queuedControlDraftRef.current) {
        const nextControls = queuedControlDraftRef.current;
        queuedControlDraftRef.current = null;

        try {
          await onSave(
            latestDeviceRef.current.documentId,
            buildUpdateInput(latestDeviceRef.current, {
              ...draftRef.current,
              ...nextControls,
              temperatureThreshold: serverDraftRef.current.temperatureThreshold,
              humidityThreshold: serverDraftRef.current.humidityThreshold,
            })
          );

          if (
            !mountedRef.current ||
            saveGeneration !== controlSaveGenerationRef.current
          ) {
            return;
          }

          serverDraftRef.current = {
            ...serverDraftRef.current,
            ...nextControls,
          };
        } catch {
          if (
            !mountedRef.current ||
            saveGeneration !== controlSaveGenerationRef.current
          ) {
            return;
          }

          /**
           * If a newer control state is already queued, do not rollback yet.
           * The latest user intent should win.
           */
          if (queuedControlDraftRef.current) {
            continue;
          }

          applyDraft({
            ...draftRef.current,
            ...pickControls(serverDraftRef.current),
          });
        }
      }
    } finally {
      if (
        !mountedRef.current ||
        saveGeneration !== controlSaveGenerationRef.current
      ) {
        return;
      }

      isControlSaveInFlightRef.current = false;

      if (queuedControlDraftRef.current) {
        void flushControlSave();
      }
    }
  }, [applyDraft, onSave]);

  useEffect(() => {
    const isDeviceSwapped = activeDeviceIdRef.current !== device.documentId;

    activeDeviceIdRef.current = device.documentId;
    latestDeviceRef.current = device;

    const nextServerDraft = createDeviceDraft(device);
    serverDraftRef.current = nextServerDraft;

    if (isDeviceSwapped) {
      thresholdSaveGenerationRef.current += 1;
      controlSaveGenerationRef.current += 1;

      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
        debounceTimeoutRef.current = null;
      }

      pendingThresholdsRef.current = null;
      queuedControlDraftRef.current = null;
      isThresholdSaveInFlightRef.current = false;
      isControlSaveInFlightRef.current = false;

      applyDraft(nextServerDraft);
      return;
    }

    const hasPendingThresholdSync =
      debounceTimeoutRef.current !== null ||
      isThresholdSaveInFlightRef.current ||
      pendingThresholdsRef.current !== null;

    const hasPendingControlSync =
      isControlSaveInFlightRef.current || queuedControlDraftRef.current !== null;

    if (!hasPendingThresholdSync && !hasPendingControlSync) {
      applyDraft(nextServerDraft);
      return;
    }

    const previousDraft = draftRef.current;

    applyDraft({
      ...nextServerDraft,
      manual: hasPendingControlSync ? previousDraft.manual : nextServerDraft.manual,
      fanOn: hasPendingControlSync ? previousDraft.fanOn : nextServerDraft.fanOn,
      humidifierOn: hasPendingControlSync
        ? previousDraft.humidifierOn
        : nextServerDraft.humidifierOn,
      temperatureThreshold: hasPendingThresholdSync
        ? previousDraft.temperatureThreshold
        : nextServerDraft.temperatureThreshold,
      humidityThreshold: hasPendingThresholdSync
        ? previousDraft.humidityThreshold
        : nextServerDraft.humidityThreshold,
    });
  }, [applyDraft, device]);

  useEffect(() => {
    if (
      !isSubmitting &&
      pendingThresholdsRef.current &&
      debounceTimeoutRef.current === null &&
      !isThresholdSaveInFlightRef.current
    ) {
      void flushThresholdSave();
    }
  }, [flushThresholdSave, isSubmitting]);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      thresholdSaveGenerationRef.current += 1;
      controlSaveGenerationRef.current += 1;

      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  const scheduleThresholdSave = useCallback(
    (nextDraft: DeviceDraft) => {
      pendingThresholdsRef.current = {
        temperatureThreshold: nextDraft.temperatureThreshold,
        humidityThreshold: nextDraft.humidityThreshold,
      };

      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }

      debounceTimeoutRef.current = setTimeout(() => {
        debounceTimeoutRef.current = null;
        void flushThresholdSave();
      }, THRESHOLD_AUTOSAVE_DELAY_MS);
    },
    [flushThresholdSave]
  );

  const handleQuickUpdate = useCallback(
    (patch: Partial<DeviceDraft>) => {
      const previousDraft = draftRef.current;

      const nextDraft: DeviceDraft = {
        ...previousDraft,
        ...patch,
      };

      const controlsChanged =
        nextDraft.manual !== previousDraft.manual ||
        nextDraft.fanOn !== previousDraft.fanOn ||
        nextDraft.humidifierOn !== previousDraft.humidifierOn;

      if (!controlsChanged) {
        return;
      }

      applyDraft(nextDraft);

      queuedControlDraftRef.current = pickControls(nextDraft);
      void flushControlSave();
    },
    [applyDraft, flushControlSave]
  );

  const handleThresholdChange = useCallback(
    (field: ThresholdField, value: string) => {
      const sanitizedValue = sanitizeNumericInput(value);

      if (draftRef.current[field] === sanitizedValue) {
        return;
      }

      const nextDraft: DeviceDraft = {
        ...draftRef.current,
        [field]: sanitizedValue,
      };

      applyDraft(nextDraft);
      scheduleThresholdSave(nextDraft);
    },
    [applyDraft, scheduleThresholdSave]
  );

  return {
    draft,
    handleQuickUpdate,
    handleThresholdChange,
    isSubmitting,
  };
}