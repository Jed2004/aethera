import React, { memo, useMemo } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type NotificationStateProps = {
  mode: 'loading' | 'error' | 'empty';
  title?: string;
  description?: string;
  actionLabel?: string;
  onActionPress?: () => void;
};

const NotificationState = memo(function NotificationState({
  mode,
  title,
  description,
  actionLabel,
  onActionPress,
}: NotificationStateProps) {
  const stateCopy = useMemo(() => {
    switch (mode) {
      case 'loading':
        return {
          badgeLabel: 'SYNCING',
          fallbackTitle: 'Loading notifications...',
          fallbackDescription:
            'Please wait a moment while we refresh your latest climate activity.',
          symbol: null as string | null,
        };

      case 'error':
        return {
          badgeLabel: 'WARNING',
          fallbackTitle: 'Unable to load notifications',
          fallbackDescription:
            'There was a problem retrieving your notifications. Please try again.',
          symbol: '!',
        };

      case 'empty':
      default:
        return {
          badgeLabel: 'ALL CLEAR',
          fallbackTitle: 'Notifications',
          fallbackDescription: 'You do not have any notifications yet.',
          symbol: '✓',
        };
    }
  }, [mode]);

  const resolvedTitle = title || stateCopy.fallbackTitle;
  const resolvedDescription = description || stateCopy.fallbackDescription;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]"
    >
      <View className="flex-1 px-5 pt-4 pb-8 justify-center">
        <View className="w-full max-w-md self-center">
          <View
            accessibilityRole={mode === 'error' ? 'alert' : undefined}
            className="rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-6 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]"
          >
            {/* State label */}
            <View
              className={`self-start rounded-full border px-4 py-2 ${
                mode === 'error'
                  ? 'border-[#F0C7C7] bg-[#FFF5F5] dark:border-[#5A2B2B] dark:bg-[#2A1515]'
                  : 'border-[#D8E2E3] bg-white/90 dark:border-[#223136] dark:bg-[#111A1D]'
              }`}
            >
              <Text
                className={`text-[12px] font-semibold tracking-[1.4px] ${
                  mode === 'error'
                    ? 'text-[#A33A3A] dark:text-[#FFB4B4]'
                    : 'text-[#476067] dark:text-[#A8C0C4]'
                }`}
              >
                {stateCopy.badgeLabel}
              </Text>
            </View>

            {/* State visual */}
            {mode === 'loading' ? (
              <View className="mt-5 h-14 w-14 items-center justify-center rounded-[20px] border border-[#D6E0E2] bg-[#F8FBFB] dark:border-[#223136] dark:bg-[#0D1417]">
                <ActivityIndicator color="#1C7C8C" />
              </View>
            ) : (
              <View
                className={`mt-5 h-14 w-14 items-center justify-center rounded-[20px] border ${
                  mode === 'error'
                    ? 'border-[#F0C7C7] bg-[#FFF7F7] dark:border-[#5A2B2B] dark:bg-[#221416]'
                    : 'border-[#D6E0E2] bg-[#F8FBFB] dark:border-[#223136] dark:bg-[#0D1417]'
                }`}
              >
                <Text
                  className={`text-[24px] font-semibold ${
                    mode === 'error'
                      ? 'text-[#A33A3A] dark:text-[#FFB4B4]'
                      : 'text-[#1C7C8C] dark:text-[#7FD6E3]'
                  }`}
                >
                  {stateCopy.symbol}
                </Text>
              </View>
            )}

            {/* Title */}
            <Text
              className={`mt-5 text-[30px] leading-[36px] font-semibold tracking-tight ${
                mode === 'error'
                  ? 'text-[#172326] dark:text-[#F2F7F7]'
                  : 'text-[#0F1C20] dark:text-[#F2F7F7]'
              }`}
            >
              {resolvedTitle}
            </Text>

            {/* Description */}
            <Text
              className={`mt-2 text-[15px] leading-6 ${
                mode === 'error'
                  ? 'text-[#667A80] dark:text-[#9CB0B5]'
                  : 'text-[#5E7278] dark:text-[#9CB0B5]'
              }`}
            >
              {resolvedDescription}
            </Text>

            {/* Action */}
            {actionLabel && onActionPress ? (
              <Pressable
                onPress={onActionPress}
                className="mt-6 items-center justify-center rounded-2xl bg-[#1C7C8C] py-4 active:bg-[#166977]"
                accessibilityRole="button"
              >
                <Text className="text-[15px] font-semibold text-white">
                  {actionLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
});

export default NotificationState;