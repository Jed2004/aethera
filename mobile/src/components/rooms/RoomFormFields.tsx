import React, { memo, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';

type Props = {
  name: string;
  description: string;
  onChangeName: (value: string) => void;
  onChangeDescription: (value: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  submitLabel: string;
  isSubmitting?: boolean;
};

const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 500;

function RoomFormFieldsComponent({
  name,
  description,
  onChangeName,
  onChangeDescription,
  onSubmit,
  onCancel,
  submitLabel,
  isSubmitting = false,
}: Props) {
  const trimmedName = useMemo(() => name.trim(), [name]);
  const isNameValid = trimmedName.length > 0;
  const shouldShowNameError = name.length > 0 && !isNameValid;
  const isSubmitDisabled = isSubmitting || !isNameValid;

  const submitButtonText = useMemo(() => {
    return isSubmitting ? `${submitLabel}...` : submitLabel;
  }, [isSubmitting, submitLabel]);

  const descriptionCountText = useMemo(() => {
    return `${description.length}/${MAX_DESCRIPTION_LENGTH}`;
  }, [description.length]);

  const handleSubmit = () => {
    if (isSubmitDisabled) return;
    onSubmit();
  };

  return (
    <View className="w-full">
      {/* Room name */}
      <View className="mt-3">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-[13px] font-medium text-[#33464B] dark:text-[#B7C8CC]">
            Room name
          </Text>

          <View className="rounded-full border border-[#D8E2E3] bg-white/90 px-2.5 py-1 dark:border-[#223136] dark:bg-[#111A1D]">
            <Text className="text-[11px] font-medium text-[#708388] dark:text-[#8FA4A9]">
              {name.length}/{MAX_NAME_LENGTH}
            </Text>
          </View>
        </View>

        <TextInput
          value={name}
          onChangeText={onChangeName}
          placeholder="Enter room name"
          placeholderTextColor="#8EA0A5"
          editable={!isSubmitting}
          returnKeyType="next"
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={MAX_NAME_LENGTH}
          accessibilityLabel="Room name"
          className={`rounded-2xl border px-4 py-4 text-[15px] text-[#0F1C20] dark:text-[#F2F7F7] ${
            shouldShowNameError
              ? 'border-[#E0A0A0] bg-[#FFF8F8] dark:border-[#6B3A3A] dark:bg-[#1C1212]'
              : 'border-[#D6E0E2] bg-[#F8FBFB] dark:border-[#223136] dark:bg-[#0D1417]'
          } ${isSubmitting ? 'opacity-70' : ''}`}
        />

        {shouldShowNameError ? (
          <View className="mt-2 rounded-2xl border border-[#F0C7C7] bg-[#FFF5F5] px-3 py-2 dark:border-[#5A2B2B] dark:bg-[#2A1515]">
            <Text className="text-[12px] font-medium text-[#A33A3A] dark:text-[#FFB4B4]">
              Warning • Room name is required.
            </Text>
          </View>
        ) : (
          <Text className="mt-2 text-[12px] leading-5 text-[#708388] dark:text-[#8FA4A9]">
            Use a clear name so this monitored space is easy to identify.
          </Text>
        )}
      </View>

      {/* Description */}
      <View className="mt-4">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-[13px] font-medium text-[#33464B] dark:text-[#B7C8CC]">
            Description
          </Text>

          <View className="rounded-full border border-[#D8E2E3] bg-white/90 px-2.5 py-1 dark:border-[#223136] dark:bg-[#111A1D]">
            <Text className="text-[11px] font-medium text-[#708388] dark:text-[#8FA4A9]">
              {descriptionCountText}
            </Text>
          </View>
        </View>

        <TextInput
          value={description}
          onChangeText={onChangeDescription}
          placeholder="Enter room description"
          placeholderTextColor="#8EA0A5"
          editable={!isSubmitting}
          multiline
          textAlignVertical="top"
          autoCapitalize="sentences"
          autoCorrect
          maxLength={MAX_DESCRIPTION_LENGTH}
          accessibilityLabel="Room description"
          onSubmitEditing={handleSubmit}
          blurOnSubmit={false}
          className={`min-h-[112px] rounded-2xl border border-[#D6E0E2] bg-[#F8FBFB] px-4 py-4 text-[15px] text-[#0F1C20] dark:border-[#223136] dark:bg-[#0D1417] dark:text-[#F2F7F7] ${
            isSubmitting ? 'opacity-70' : ''
          }`}
        />

        <Text className="mt-2 text-[12px] leading-5 text-[#708388] dark:text-[#8FA4A9]">
          Optional details like location, floor, room purpose, or sensor notes.
        </Text>
      </View>

      {/* Actions */}
      <View className="mt-5 flex-row">
        <Pressable
          onPress={handleSubmit}
          disabled={isSubmitDisabled}
          accessibilityRole="button"
          accessibilityLabel={submitLabel}
          accessibilityState={{
            disabled: isSubmitDisabled,
            busy: isSubmitting,
          }}
          className={`flex-1 items-center justify-center rounded-2xl py-4 ${
            isSubmitDisabled
              ? 'bg-[#78AEB6]'
              : 'bg-[#1C7C8C] active:bg-[#166977]'
          }`}
          style={({ pressed }) => [
            {
              opacity: pressed && !isSubmitDisabled ? 0.92 : 1,
            },
          ]}
        >
          {isSubmitting ? (
            <View className="flex-row items-center">
              <ActivityIndicator color="#FFFFFF" />
              <Text className="ml-2 text-[15px] font-semibold text-white">
                {submitButtonText}
              </Text>
            </View>
          ) : (
            <Text className="text-[15px] font-semibold text-white">
              {submitButtonText}
            </Text>
          )}
        </Pressable>

        {onCancel ? (
          <Pressable
            onPress={onCancel}
            disabled={isSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            accessibilityState={{ disabled: isSubmitting }}
            className={`ml-3 flex-1 items-center justify-center rounded-2xl border border-[#D6E0E2] bg-white py-4 dark:border-[#223136] dark:bg-[#10181B] ${
              isSubmitting ? 'opacity-70' : ''
            }`}
            style={({ pressed }) => [
              {
                opacity: pressed && !isSubmitting ? 0.9 : 1,
              },
            ]}
          >
            <Text className="text-[15px] font-semibold text-[#1C2C30] dark:text-[#D6E6E8]">
              Cancel
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const RoomFormFields = memo(RoomFormFieldsComponent);

export default RoomFormFields;
``