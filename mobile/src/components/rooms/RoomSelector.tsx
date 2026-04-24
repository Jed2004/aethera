import React, { memo, useCallback } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import type { RoomListItem } from '@/types/room';

type Props = {
  rooms: RoomListItem[];
  selectedRoomId: string;
  onSelect: (roomId: string) => void;
  disabled?: boolean;
  pendingRoomId?: string | null;
};

type RoomChipItemProps = {
  room: RoomListItem;
  isSelected: boolean;
  isPending: boolean;
  isDisabled: boolean;
  onPress: () => void;
};

function getRoomKey(item: RoomListItem): string {
  return item.documentId ?? String(item.id ?? item.name);
}

const ChipSeparator = memo(function ChipSeparator() {
  return <View className="w-3" />;
});

const RoomChipItem = memo(function RoomChipItem({
  room,
  isSelected,
  isPending,
  isDisabled,
  onPress,
}: RoomChipItemProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={`Select room ${room.name}`}
      accessibilityState={{
        selected: isSelected,
        disabled: isDisabled,
        busy: isPending,
      }}
      className={`max-w-[220px] rounded-full border px-4 py-3 ${
        isSelected
          ? 'border-[#1C7C8C] bg-[#EAF7F9] dark:border-[#4FAFBE] dark:bg-[#102126]'
          : 'border-[#D6E0E2] bg-white dark:border-[#223136] dark:bg-[#10181B]'
      } ${isDisabled || isPending ? 'opacity-70' : ''}`}
      style={({ pressed }) => [
        {
          opacity: pressed && !isDisabled ? 0.92 : undefined,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        className={`text-[14px] font-semibold tracking-tight ${
          isSelected
            ? 'text-[#0F1C20] dark:text-[#F2F7F7]'
            : 'text-[#1C2C30] dark:text-[#E4F0F1]'
        }`}
      >
        {room.name}
      </Text>
    </Pressable>
  );
});

const EmptyState = memo(function EmptyState() {
  return (
    <View className="rounded-[24px] border border-[#DCE5E7] bg-white px-4 py-4 dark:border-[#1E2A2E] dark:bg-[#10181B]">
      <Text className="text-[16px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
        No rooms available
      </Text>

      <Text className="mt-2 text-[14px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
        Add a room to get started.
      </Text>
    </View>
  );
});

export default memo(function RoomSelector({
  rooms,
  selectedRoomId,
  onSelect,
  disabled = false,
  pendingRoomId = null,
}: Props) {
  const keyExtractor = useCallback((item: RoomListItem) => getRoomKey(item), []);

  const renderItem = useCallback(
    ({ item }: { item: RoomListItem }) => {
      const roomId = item.documentId ?? '';
      const isSelected = selectedRoomId === roomId;
      const isPending = pendingRoomId === roomId;
      const isDisabled = disabled || !roomId;

      const handlePress = () => {
        if (!roomId || isDisabled) return;
        onSelect(roomId);
      };

      return (
        <RoomChipItem
          room={item}
          isSelected={isSelected}
          isPending={isPending}
          isDisabled={isDisabled}
          onPress={handlePress}
        />
      );
    },
    [disabled, onSelect, pendingRoomId, selectedRoomId]
  );

  if (rooms.length === 0) {
    return <EmptyState />;
  }

  return (
    <View className="pb-1">
      <FlatList
        data={rooms}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingVertical: 2 }}
        ItemSeparatorComponent={ChipSeparator}
        extraData={`${selectedRoomId}-${pendingRoomId}-${disabled}`}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
});
