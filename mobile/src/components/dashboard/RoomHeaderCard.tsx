import React, { memo } from 'react';
import { Text, View } from 'react-native';

import type { RoomListItem } from '@/types/room';

type Props = {
  room: RoomListItem | null;
  deviceCount: number;
  error?: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
};

export const RoomHeaderCard = memo(function RoomHeaderCard(props: Props) {
  const { room, deviceCount, error } = props;

  return (
    <View className="rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-5 dark:border-[#1E2A2E] dark:bg-[#10181B]">
      <View className="self-start rounded-full border border-[#D8E2E3] bg-[#F8FBFB] px-3 py-1.5 dark:border-[#223136] dark:bg-[#0D1417]">
        <Text className="text-[12px] font-semibold tracking-wide text-[#476067] dark:text-[#A8C0C4]">
          Room Details
        </Text>
      </View>

      <View className="mt-4 flex-row items-start justify-between gap-3">
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          className="flex-1 text-[22px] leading-[28px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]"
        >
          {room?.name ?? 'Selected room'}
        </Text>

        <Text className="shrink-0 text-[14px] font-semibold text-[#476067] dark:text-[#A8C0C4]">
          Devices: {deviceCount}
        </Text>
      </View>

      <Text
        numberOfLines={2}
        ellipsizeMode="tail"
        className="mt-2 text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]"
      >
        {room?.description ??
          'Review connected devices, monitor telemetry, and manage room climate controls.'}
      </Text>

      {error ? (
        <View className="mt-4 rounded-2xl border border-[#F0C7C7] bg-[#FFF5F5] px-4 py-3 dark:border-[#5A2B2B] dark:bg-[#2A1515]">
          <Text className="text-[13px] font-semibold text-[#A33A3A] dark:text-[#FFB4B4]">
            Warning
          </Text>
          <Text className="mt-1 text-[13px] leading-5 text-[#A33A3A] dark:text-[#FFB4B4]">
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
});