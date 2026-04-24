import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import RoomFormFields from '@/components/rooms/RoomFormFields';

type Props = {
  isCreatingRoom: boolean;
  isSubmitting: boolean;
  createName: string;
  createDescription: string;
  onChangeCreateName: (value: string) => void;
  onChangeCreateDescription: (value: string) => void;
  onOpenCreate: () => void;
  onCancelCreate: () => void;
  onSubmitCreate: () => void;
};

function CreateRoomCardComponent({
  isCreatingRoom,
  isSubmitting,
  createName,
  createDescription,
  onChangeCreateName,
  onChangeCreateDescription,
  onOpenCreate,
  onCancelCreate,
  onSubmitCreate,
}: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Create Room</Text>

      {!isCreatingRoom ? (
        <Pressable
          style={[styles.primaryButton, isSubmitting && styles.buttonDisabled]}
          onPress={onOpenCreate}
          disabled={isSubmitting}
        >
          <Text style={styles.primaryButtonText}>Add Room</Text>
        </Pressable>
      ) : (
        <RoomFormFields
          name={createName}
          description={createDescription}
          onChangeName={onChangeCreateName}
          onChangeDescription={onChangeCreateDescription}
          onSubmit={onSubmitCreate}
          onCancel={onCancelCreate}
          submitLabel="Create"
          isSubmitting={isSubmitting}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  primaryButton: {
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#111827',
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
});

const CreateRoomCard = memo(CreateRoomCardComponent);

export default CreateRoomCard;