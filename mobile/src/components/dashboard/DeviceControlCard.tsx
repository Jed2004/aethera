import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { type UpdateDeviceInput } from '@/services/deviceService';
import { useDeviceControlDraft } from '@/hooks/useDeviceControlDraft';
import type {
  RoomDashboardDevice,
  RoomDashboardTelemetryItem,
} from '@/types/room';
import {
  buildUpdateInput,
  createDeviceDraft,
  parseOptionalNumber,
  type DeviceDraft,
  toDisplayNumber,
} from '@/utils/roomDashboard.utils';

type Props = {
  device: RoomDashboardDevice;
  latestTelemetry?: RoomDashboardTelemetryItem;
  isSubmitting: boolean;
  isConnecting?: boolean;
  onSave: (deviceId: string, input: UpdateDeviceInput) => Promise<void>;
};

type StatusTone =
  | 'normal'
  | 'dry'
  | 'humid'
  | 'cold'
  | 'hot'
  | 'warning'
  | 'critical'
  | 'offline'
  | 'syncing';

type ThresholdField = 'temperatureThreshold' | 'humidityThreshold';

function sanitizeNumericInput(value: string) {
  const normalized = value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const firstDotIndex = normalized.indexOf('.');

  if (firstDotIndex === -1) {
    return normalized;
  }

  const integerPart = normalized.slice(0, firstDotIndex);
  const decimalPart = normalized.slice(firstDotIndex + 1).replace(/\./g, '');

  return `${integerPart}.${decimalPart}`;
}

function parseNumericThreshold(value?: string | number | null) {
  if (value === null || value === undefined) {
    return null;
  }

  const parsed =
    typeof value === 'number' ? value : Number(String(value).trim());

  return Number.isFinite(parsed) ? parsed : null;
}

function getConnectionMeta(
  connectionStatus: string | null | undefined,
  isSubmitting: boolean,
  isConnecting: boolean
) {
  if (isSubmitting || isConnecting) {
    return {
      label: 'Syncing',
      icon: '↻',
      badgeClassName:
        'border-[#B8DCE2] bg-[#EAF7F8] dark:border-[#24505A] dark:bg-[#11272D]',
      textClassName: 'text-[#155866] dark:text-[#9EDDE7]',
    };
  }

  if (connectionStatus === 'online') {
    return {
      label: 'Online',
      icon: '●',
      badgeClassName:
        'border-[#CFE9DD] bg-[#F2FBF6] dark:border-[#214236] dark:bg-[#102018]',
      textClassName: 'text-[#256B4A] dark:text-[#9FE3BC]',
    };
  }

  if (connectionStatus === 'offline') {
    return {
      label: 'Offline',
      icon: '◌',
      badgeClassName:
        'border-[#F0C7C7] bg-[#FFF5F5] dark:border-[#5A2B2B] dark:bg-[#2A1515]',
      textClassName: 'text-[#A33A3A] dark:text-[#FFB4B4]',
    };
  }

  return {
    label: 'Unknown',
    icon: '–',
    badgeClassName:
      'border-[#DCE5E7] bg-[#F8FBFB] dark:border-[#223136] dark:bg-[#0D1417]',
    textClassName: 'text-[#5E7278] dark:text-[#9CB0B5]',
  };
}

function getClimateMeta(params: {
  temperature: number | null;
  humidity: number | null;
  temperatureThreshold: string | null | undefined;
  humidityThreshold: string | null | undefined;
  connectionStatus: string | null | undefined;
  isSubmitting: boolean;
  isConnecting: boolean;
}): {
  tone: StatusTone;
  label: string;
  icon: string;
  containerClassName: string;
  textClassName: string;
} {
  const {
    temperature,
    humidity,
    temperatureThreshold,
    humidityThreshold,
    connectionStatus,
    isSubmitting,
    isConnecting,
  } = params;

  if (connectionStatus === 'offline') {
    return {
      tone: 'offline',
      label: 'Offline',
      icon: '◌',
      containerClassName:
        'border-[#F0C7C7] bg-[#FFF5F5] dark:border-[#5A2B2B] dark:bg-[#2A1515]',
      textClassName: 'text-[#A33A3A] dark:text-[#FFB4B4]',
    };
  }

  if (isSubmitting || isConnecting) {
    return {
      tone: 'syncing',
      label: 'Syncing',
      icon: '↻',
      containerClassName:
        'border-[#B8DCE2] bg-[#EAF7F8] dark:border-[#24505A] dark:bg-[#11272D]',
      textClassName: 'text-[#155866] dark:text-[#9EDDE7]',
    };
  }

  if (temperature === null || humidity === null) {
    return {
      tone: 'warning',
      label: 'No data',
      icon: '!',
      containerClassName:
        'border-[#F2DEC1] bg-[#FFF8EE] dark:border-[#5B4320] dark:bg-[#261C0E]',
      textClassName: 'text-[#8A5A16] dark:text-[#F4C98A]',
    };
  }

  const tempThreshold = parseNumericThreshold(temperatureThreshold);
  const humidThreshold = parseNumericThreshold(humidityThreshold);

  const temperatureDelta =
    tempThreshold !== null ? temperature - tempThreshold : 0;
  const humidityDelta = humidThreshold !== null ? humidity - humidThreshold : 0;

  const isCriticalHot = tempThreshold !== null && temperatureDelta >= 4;
  const isCriticalHumid = humidThreshold !== null && humidityDelta >= 12;

  if (isCriticalHot || isCriticalHumid) {
    return {
      tone: 'critical',
      label: 'Critical',
      icon: '‼',
      containerClassName:
        'border-[#E9B9B9] bg-[#FFF1F1] dark:border-[#6B2E2E] dark:bg-[#2C1414]',
      textClassName: 'text-[#992F2F] dark:text-[#FFB3B3]',
    };
  }

  if (tempThreshold !== null && temperature > tempThreshold) {
    return {
      tone: 'hot',
      label: 'Hot',
      icon: '↑',
      containerClassName:
        'border-[#F2D3C1] bg-[#FFF6F0] dark:border-[#5B3620] dark:bg-[#26170F]',
      textClassName: 'text-[#A55A1C] dark:text-[#F2BD92]',
    };
  }

  if (humidThreshold !== null && humidity > humidThreshold) {
    return {
      tone: 'humid',
      label: 'Humid',
      icon: '≈',
      containerClassName:
        'border-[#C9DDF1] bg-[#F2F8FF] dark:border-[#27435D] dark:bg-[#111C28]',
      textClassName: 'text-[#2F648D] dark:text-[#A9D4FF]',
    };
  }

  if (humidity < 35) {
    return {
      tone: 'dry',
      label: 'Dry',
      icon: '◇',
      containerClassName:
        'border-[#D8D1F2] bg-[#F8F6FF] dark:border-[#40315E] dark:bg-[#171224]',
      textClassName: 'text-[#5D4699] dark:text-[#C9B8FF]',
    };
  }

  if (temperature < 20) {
    return {
      tone: 'cold',
      label: 'Cold',
      icon: '↓',
      containerClassName:
        'border-[#C9DDF1] bg-[#F2F8FF] dark:border-[#27435D] dark:bg-[#111C28]',
      textClassName: 'text-[#2F648D] dark:text-[#A9D4FF]',
    };
  }

  return {
    tone: 'normal',
    label: 'Normal',
    icon: '✓',
    containerClassName:
      'border-[#CFE9DD] bg-[#F2FBF6] dark:border-[#214236] dark:bg-[#102018]',
    textClassName: 'text-[#256B4A] dark:text-[#9FE3BC]',
  };
}

type MetricCardProps = {
  label: string;
  value: string;
};

const MetricCard = memo(function MetricCard({
  label,
  value,
}: MetricCardProps) {
  return (
    <View className="flex-1 rounded-[20px] border border-[#DCE5E7] bg-[#F8FBFB] px-4 py-4 dark:border-[#223136] dark:bg-[#0D1417]">
      <Text className="text-[12px] font-medium text-[#708388] dark:text-[#8FA4A9]">
        {label}
      </Text>
      <Text className="mt-2 text-[28px] leading-[32px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
        {value}
      </Text>
    </View>
  );
});

type ThresholdInputProps = {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  editable: boolean;
};

const ThresholdInput = memo(function ThresholdInput({
  label,
  value,
  placeholder,
  onChangeText,
  editable,
}: ThresholdInputProps) {
  return (
    <View className="flex-1">
      <Text className="mb-2 text-[12px] font-medium text-[#5E7278] dark:text-[#9CB0B5]">
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType="numeric"
        placeholder={placeholder}
        placeholderTextColor="#8EA0A5"
        editable={editable}
        className="rounded-2xl border border-[#D6E0E2] bg-white px-4 py-3.5 text-[15px] text-[#0F1C20] dark:border-[#223136] dark:bg-[#10181B] dark:text-[#F2F7F7]"
      />
    </View>
  );
});

type ControlTileProps = {
  label: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
};

const ControlTile = memo(function ControlTile({
  label,
  value,
  disabled,
  onValueChange,
}: ControlTileProps) {
  return (
    <View
      className={`rounded-[20px] border px-4 py-4 ${
        disabled
          ? 'border-[#E3EAEC] bg-[#F3F7F8] dark:border-[#1D292D] dark:bg-[#0F1518]'
          : 'border-[#DCE5E7] bg-white dark:border-[#223136] dark:bg-[#10181B]'
      }`}
    >
      <View className="flex-row items-center justify-between">
        <Text
          className={`text-[14px] font-semibold ${
            disabled
              ? 'text-[#8EA0A5] dark:text-[#6F858A]'
              : 'text-[#0F1C20] dark:text-[#F2F7F7]'
          }`}
        >
          {label}
        </Text>

        <Switch
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
          trackColor={{ false: '#C9D5D8', true: '#78AEB6' }}
          thumbColor={value ? '#1C7C8C' : '#F8FBFB'}
          ios_backgroundColor="#C9D5D8"
        />
      </View>
    </View>
  );
});

export const DeviceControlCard = memo(function DeviceControlCard({
  device,
  latestTelemetry,
  isSubmitting,
  isConnecting = false,
  onSave,
}: Props) {
  const { draft, handleQuickUpdate } = useDeviceControlDraft({
    device,
    isSubmitting,
    onSave,
  });

  const initialThresholds = useMemo(() => {
    const baseDraft = createDeviceDraft(device);

    return {
      temperatureThreshold: baseDraft.temperatureThreshold,
      humidityThreshold: baseDraft.humidityThreshold,
    };
  }, [device]);

  const [thresholdDraft, setThresholdDraft] = useState<{
    temperatureThreshold: string;
    humidityThreshold: string;
  }>(initialThresholds);

  const [isThresholdSaving, setIsThresholdSaving] = useState(false);
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  useEffect(() => {
    setThresholdDraft(initialThresholds);
    setThresholdError(null);
  }, [initialThresholds]);

  const temperature = latestTelemetry?.temperature ?? null;
  const humidity = latestTelemetry?.humidity ?? null;

  const connectionMeta = useMemo(
    () =>
      getConnectionMeta(
        device.connectionStatus,
        isThresholdSaving,
        isConnecting
      ),
    [device.connectionStatus, isConnecting, isThresholdSaving]
  );

  const climateMeta = useMemo(
    () =>
      getClimateMeta({
        temperature,
        humidity,
        temperatureThreshold: thresholdDraft.temperatureThreshold,
        humidityThreshold: thresholdDraft.humidityThreshold,
        connectionStatus: device.connectionStatus,
        isSubmitting: isThresholdSaving,
        isConnecting,
      }),
    [
      device.connectionStatus,
      humidity,
      isConnecting,
      isThresholdSaving,
      temperature,
      thresholdDraft.humidityThreshold,
      thresholdDraft.temperatureThreshold,
    ]
  );

  const hasPendingThresholdChanges = useMemo(() => {
    return (
      thresholdDraft.temperatureThreshold !==
        initialThresholds.temperatureThreshold ||
      thresholdDraft.humidityThreshold !== initialThresholds.humidityThreshold
    );
  }, [initialThresholds, thresholdDraft]);

  const hasInvalidThresholds = useMemo(() => {
    const parsedTemperature = parseOptionalNumber(
      thresholdDraft.temperatureThreshold
    );
    const parsedHumidity = parseOptionalNumber(
      thresholdDraft.humidityThreshold
    );

    const invalidTemperature =
      thresholdDraft.temperatureThreshold.trim() !== '' &&
      parsedTemperature === null;

    const invalidHumidity =
      thresholdDraft.humidityThreshold.trim() !== '' &&
      parsedHumidity === null;

    return invalidTemperature || invalidHumidity;
  }, [thresholdDraft]);

  const isThresholdActionDisabled =
    isSubmitting ||
    isConnecting ||
    isThresholdSaving ||
    !hasPendingThresholdChanges ||
    hasInvalidThresholds;

  /**
   * Keep controls responsive during optimistic save cycles.
   * Only block when the device is connecting or while an explicit
   * threshold save is in flight to avoid overlapping save conflicts.
   */
  const controlsBusy = isConnecting || isThresholdSaving;
  const thresholdInputsEditable =
    !isConnecting && !isSubmitting && !isThresholdSaving;

  const handleThresholdInputChange = useCallback(
    (field: ThresholdField, value: string) => {
      setThresholdError(null);
      setThresholdDraft((prev) => ({
        ...prev,
        [field]: sanitizeNumericInput(value),
      }));
    },
    []
  );

  const handleTemperatureThresholdChange = useCallback(
    (value: string) => {
      handleThresholdInputChange('temperatureThreshold', value);
    },
    [handleThresholdInputChange]
  );

  const handleHumidityThresholdChange = useCallback(
    (value: string) => {
      handleThresholdInputChange('humidityThreshold', value);
    },
    [handleThresholdInputChange]
  );

  const handleConfirmThresholds = useCallback(async () => {
    if (isThresholdActionDisabled) {
      return;
    }

    const nextDraft: DeviceDraft = {
      ...draft,
      temperatureThreshold: thresholdDraft.temperatureThreshold,
      humidityThreshold: thresholdDraft.humidityThreshold,
    };

    setThresholdError(null);
    setIsThresholdSaving(true);

    try {
      await onSave(device.documentId, buildUpdateInput(device, nextDraft));
    } catch {
      setThresholdError('Update failed. Try again.');
    } finally {
      setIsThresholdSaving(false);
    }
  }, [device, draft, isThresholdActionDisabled, onSave, thresholdDraft]);

  const handleManualToggle = useCallback(
    (value: boolean) => {
      void handleQuickUpdate({ manual: value });
    },
    [handleQuickUpdate]
  );

  const handleFanToggle = useCallback(
    (value: boolean) => {
      void handleQuickUpdate({ fanOn: value });
    },
    [handleQuickUpdate]
  );

  const handleHumidifierToggle = useCallback(
    (value: boolean) => {
      void handleQuickUpdate({ humidifierOn: value });
    },
    [handleQuickUpdate]
  );

  return (
    <View className="rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-5 dark:border-[#1E2A2E] dark:bg-[#10181B]">
      {/* Header */}
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="text-[22px] leading-[27px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
            {device.displayName ?? 'Unnamed device'}
          </Text>
          <Text className="mt-1 text-[12px] text-[#708388] dark:text-[#8FA4A9]">
            {device.deviceUid}
          </Text>
        </View>

        <View
          className={`rounded-full border px-3 py-2 ${connectionMeta.badgeClassName}`}
        >
          <Text
            className={`text-[12px] font-semibold ${connectionMeta.textClassName}`}
          >
            {connectionMeta.icon} {connectionMeta.label}
          </Text>
        </View>
      </View>

      {/* Status + Metrics */}
      <View className="mt-5 flex-row gap-3">
        <MetricCard
          label="Temperature"
          value={toDisplayNumber(temperature, '°C')}
        />
        <MetricCard label="Humidity" value={toDisplayNumber(humidity, '%')} />
      </View>

      {climateMeta.tone !== 'offline' ? (
        <View
          className={`mt-4 rounded-[18px] border px-4 py-3 ${climateMeta.containerClassName}`}
        >
          <Text
            className={`text-[13px] font-semibold ${climateMeta.textClassName}`}
          >
            {climateMeta.icon} {climateMeta.label}
          </Text>
        </View>
      ) : null}

      {/* Thresholds */}
      <View className="mt-5 rounded-[24px] border border-[#DCE5E7] bg-[#F8FBFB] px-4 py-4 dark:border-[#223136] dark:bg-[#0D1417]">
        <View className="flex-row items-center justify-between">
          <Text className="text-[16px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
            Thresholds
          </Text>

          {isThresholdSaving ? (
            <ActivityIndicator size="small" color="#1C7C8C" />
          ) : null}
        </View>

        <View className="mt-4 flex-row gap-3">
          <ThresholdInput
            label="Temp"
            value={thresholdDraft.temperatureThreshold}
            onChangeText={handleTemperatureThresholdChange}
            placeholder="28"
            editable={thresholdInputsEditable}
          />
          <ThresholdInput
            label="Humidity"
            value={thresholdDraft.humidityThreshold}
            onChangeText={handleHumidityThresholdChange}
            placeholder="65"
            editable={thresholdInputsEditable}
          />
        </View>

        <View className="mt-4 flex-row items-center justify-between gap-3">
          <Text className="flex-1 text-[12px] text-[#708388] dark:text-[#8FA4A9]">
            Leave empty to clear
          </Text>

          <Pressable
            onPress={() => {
              void handleConfirmThresholds();
            }}
            disabled={isThresholdActionDisabled}
            className={`min-w-[96px] rounded-2xl px-4 py-3 ${
              isThresholdActionDisabled
                ? 'bg-[#D6E0E2] dark:bg-[#223136]'
                : 'bg-[#1C7C8C]'
            }`}
          >
            <Text
              className={`text-center text-[13px] font-semibold ${
                isThresholdActionDisabled
                  ? 'text-[#708388] dark:text-[#8FA4A9]'
                  : 'text-white'
              }`}
            >
              Update
            </Text>
          </Pressable>
        </View>

        {thresholdError ? (
          <Text className="mt-3 text-[12px] text-[#A33A3A] dark:text-[#FFB4B4]">
            {thresholdError}
          </Text>
        ) : null}
      </View>

      {/* Controls */}
      <View className="mt-5 rounded-[24px] border border-[#DCE5E7] bg-[#F8FBFB] px-4 py-4 dark:border-[#223136] dark:bg-[#0D1417]">
        <Text className="text-[16px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
          Controls
        </Text>

        <View className="mt-4">
          <ControlTile
            label="Manual control"
            value={draft.manual}
            disabled={controlsBusy}
            onValueChange={handleManualToggle}
          />
        </View>

        <View className="mt-3 gap-3">
          <ControlTile
            label="Fan"
            value={draft.fanOn}
            disabled={!draft.manual || controlsBusy}
            onValueChange={handleFanToggle}
          />

          <ControlTile
            label="Humidifier"
            value={draft.humidifierOn}
            disabled={!draft.manual || controlsBusy}
            onValueChange={handleHumidifierToggle}
          />
        </View>

        {!draft.manual ? (
          <Text className="mt-3 text-[12px] text-[#708388] dark:text-[#8FA4A9]">
            Enable manual control to use switches
          </Text>
        ) : null}
      </View>
    </View>
  );
});