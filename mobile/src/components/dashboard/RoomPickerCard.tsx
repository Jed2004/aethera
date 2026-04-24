import React, { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { RoomListItem } from '@/types/room';

type Props = {
  room: RoomListItem;
  isSelected: boolean;
  onPress: () => void;
};

export const RoomPickerCard = memo(function RoomPickerCard({
  room,
  isSelected,
  onPress,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      className={`w-[188px] min-h-[124px] rounded-[24px] border px-4 py-4 ${
        isSelected
          ? 'border-[#1C7C8C] bg-[#1C7C8C] dark:border-[#7FD6E3] dark:bg-[#123A42]'
          : 'border-[#DCE5E7] bg-white active:bg-[#F8FBFB] dark:border-[#1E2A2E] dark:bg-[#10181B] dark:active:bg-[#131D21]'
      }`}
    >
      <View className="flex-row items-start justify-between gap-3">
        <View
          className={`rounded-full border px-3 py-1.5 ${
            isSelected
              ? 'border-white/20 bg-white/10 dark:border-white/15 dark:bg-white/10'
              : 'border-[#D8E2E3] bg-[#F8FBFB] dark:border-[#223136] dark:bg-[#0D1417]'
          }`}
        >
          <Text
            className={`text-[11px] font-semibold tracking-wide ${
              isSelected
                ? 'text-white dark:text-[#EAF7F8]'
                : 'text-[#476067] dark:text-[#A8C0C4]'
            }`}
          >
            {isSelected ? '✓ Selected' : 'Room'}
          </Text>
        </View>

        <View
          className={`h-2.5 w-2.5 rounded-full ${
            isSelected
              ? 'bg-white dark:bg-[#DDF6F9]'
              : 'bg-[#C8D5D8] dark:bg-[#294047]'
          }`}
        />
      </View>

      <View className="mt-4 flex-1">
        <Text
          numberOfLines={2}
          className={`text-[16px] leading-[21px] font-semibold tracking-tight ${
            isSelected
              ? 'text-white dark:text-[#F2F7F7]'
              : 'text-[#0F1C20] dark:text-[#F2F7F7]'
          }`}
        >
          {room.name}
        </Text>
      </View>

      <View className="mt-4 flex-row items-center justify-between">
        <Text
          className={`text-[12px] font-medium ${
            isSelected
              ? 'text-white/90 dark:text-[#DDF6F9]'
              : 'text-[#708388] dark:text-[#8FA4A9]'
          }`}
        >
          {isSelected ? 'Currently active' : 'Tap to open'}
        </Text>

        <Text
          className={`text-[13px] font-semibold ${
            isSelected
              ? 'text-white dark:text-[#F2F7F7]'
              : 'text-[#1C7C8C] dark:text-[#7FD6E3]'
          }`}
        >
          View
        </Text>
      </View>
    </Pressable>
  );
});