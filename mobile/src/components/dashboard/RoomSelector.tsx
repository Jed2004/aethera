import React, { memo, useCallback } from 'react';
import { FlatList, Text, View } from 'react-native';

import type { RoomListItem } from '@/types/room';
import { RoomPickerCard } from './RoomPickerCard';

type Props = {
  rooms: RoomListItem[];
  selectedRoomId: string | null;
  onSelectRoom: (roomId: string) => void;
};

export const RoomSelector = memo(function RoomSelector({
  rooms,
  selectedRoomId,
  onSelectRoom,
}: Props) {
  const keyExtractor = useCallback(
    (item: RoomListItem) => item.documentId ?? String(item.id ?? item.name),
    []
  );

  const renderItem = useCallback(
    ({ item }: { item: RoomListItem }) => {
      const roomId = item.documentId ?? '';
      const isSelected = selectedRoomId === roomId;

      return (
        <RoomPickerCard
          room={item}
          isSelected={isSelected}
          onPress={() => onSelectRoom(roomId)}
        />
      );
    },
    [onSelectRoom, selectedRoomId]
  );

  return (
    <View className="pb-2">

      <FlatList
        data={rooms}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 4,
        }}
        ItemSeparatorComponent={() => <View className="w-3" />}
        extraData={selectedRoomId}
      />
    </View>
  );
});