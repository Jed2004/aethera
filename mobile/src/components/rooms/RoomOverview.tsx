import React, { memo, useMemo } from 'react';
import { Text, View } from 'react-native';

import type { AggregatedEnvironment, RoomSummary } from '@/types/room';

type Props = {
  summary?: RoomSummary;
  environment?: AggregatedEnvironment;
};

type MetricCardProps = {
  value: string | number;
  label: string;
};

const MetricCard = memo(function MetricCard({
  value,
  label,
}: MetricCardProps) {
  return (
    <View className="flex-1 rounded-[24px] border border-[#DCE5E7] bg-white px-4 py-4 dark:border-[#1E2A2E] dark:bg-[#10181B]">
      <Text className="text-[24px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
        {value}
      </Text>

      <Text className="mt-2 text-[13px] font-medium text-[#33464B] dark:text-[#B7C8CC]">
        {label}
      </Text>
    </View>
  );
});

function RoomOverviewComponent({ summary }: Props) {
  const overviewValues = useMemo(
    () => ({
      totalDevices: summary?.totalDevices ?? 0,
      onlineDevices: summary?.onlineDevices ?? 0,
      offlineDevices: summary?.offlineDevices ?? 0,
      hasAnySummary: Boolean(summary),
    }),
    [summary]
  );

  return (
    <View className="mt-5">
      <View className="rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-5 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]">
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-[20px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
              Device summary
            </Text>
            <Text className="mt-2 text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
              Review total devices and current online or offline status.
            </Text>
          </View>

          <View className="rounded-full border border-[#D8E2E3] bg-[#F8FBFB] px-3 py-1.5 dark:border-[#223136] dark:bg-[#0D1417]">
            <Text className="text-[12px] font-medium text-[#476067] dark:text-[#A8C0C4]">
              Devices
            </Text>
          </View>
        </View>

        <View className="mt-5 flex-row">
          <View className="mr-3 flex-1">
            <MetricCard
              value={overviewValues.totalDevices}
              label="Total devices"
            />
          </View>

          <View className="mr-3 flex-1">
            <MetricCard value={overviewValues.onlineDevices} label="Online" />
          </View>

          <View className="flex-1">
            <MetricCard value={overviewValues.offlineDevices} label="Offline" />
          </View>
        </View>

        {!overviewValues.hasAnySummary ? (
          <View className="mt-4 rounded-2xl border border-[#DCE5E7] bg-[#FAFCFC] px-4 py-3 dark:border-[#1B272B] dark:bg-[#0D1417]">
            <Text className="text-[13px] font-medium text-[#476067] dark:text-[#A8C0C4]">
              Monitoring • Summary information is not available yet for this room.
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const RoomOverview = memo(RoomOverviewComponent);

export default RoomOverview;