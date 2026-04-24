import React, { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

type Props = {
  title: string;
  description?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  isError?: boolean;
};

export const CenteredState = memo(function CenteredState({
  title,
  description,
  actionLabel,
  onActionPress,
  isError = false,
}: Props) {
  return (
    <View className="flex-1 items-center justify-center px-6 py-10 bg-[#F4F7F7] dark:bg-[#0B1214]">
      <View
        className={`w-full max-w-md rounded-[28px] border px-6 py-6 ${
          isError
            ? 'border-[#F0C7C7] bg-[#FFF5F5] dark:border-[#5A2B2B] dark:bg-[#2A1515]'
            : 'border-[#DCE5E7] bg-white dark:border-[#1E2A2E] dark:bg-[#10181B]'
        }`}
      >
        <View
          className={`self-center rounded-full border px-4 py-2 ${
            isError
              ? 'border-[#F0C7C7] bg-white/80 dark:border-[#744040] dark:bg-[#341B1B]'
              : 'border-[#D8E2E3] bg-[#F8FBFB] dark:border-[#223136] dark:bg-[#0D1417]'
          }`}
        >
          <Text
            className={`text-[13px] font-semibold tracking-wide ${
              isError
                ? 'text-[#A33A3A] dark:text-[#FFB4B4]'
                : 'text-[#476067] dark:text-[#A8C0C4]'
            }`}
          >
            {isError ? 'Warning state' : 'Climate dashboard'}
          </Text>
        </View>

        <Text
          className={`mt-5 text-center text-[24px] leading-[30px] font-semibold tracking-tight ${
            isError
              ? 'text-[#8E2F2F] dark:text-[#FFB4B4]'
              : 'text-[#0F1C20] dark:text-[#F2F7F7]'
          }`}
        >
          {title}
        </Text>

        {description ? (
          <Text
            className={`mt-3 text-center text-[14px] leading-6 ${
              isError
                ? 'text-[#A33A3A] dark:text-[#F0C5C5]'
                : 'text-[#5E7278] dark:text-[#9CB0B5]'
            }`}
          >
            {description}
          </Text>
        ) : null}

        {actionLabel && onActionPress ? (
          <Pressable
            onPress={onActionPress}
            accessibilityRole="button"
            className={`mt-6 min-h-[52px] items-center justify-center rounded-[20px] px-5 ${
              isError
                ? 'bg-[#A33A3A] active:bg-[#8F3232] dark:bg-[#C75454] dark:active:bg-[#B94848]'
                : 'bg-[#1C7C8C] active:bg-[#166977]'
            }`}
          >
            <Text className="text-[15px] font-semibold text-white">
              {actionLabel}
            </Text>
          </Pressable>
        ) : (
          <View className="mt-6 items-center">
            <Text
              className={`text-[12px] font-medium ${
                isError
                  ? 'text-[#A33A3A] dark:text-[#F0C5C5]'
                  : 'text-[#708388] dark:text-[#8FA4A9]'
              }`}
            >
              {isError
                ? 'Review the message above and try again.'
                : 'Everything will appear here once data is ready.'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
});
``