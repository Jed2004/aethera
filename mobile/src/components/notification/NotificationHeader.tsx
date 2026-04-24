import React, { memo, useMemo } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type NotificationHeaderProps = {
  unreadCount: number;
  hasUnread: boolean;
  isMarkingAll: boolean;
  onMarkAllAsRead: () => void;
};

const NotificationHeader = memo(function NotificationHeader({
  unreadCount,
  hasUnread,
  isMarkingAll,
  onMarkAllAsRead,
}: NotificationHeaderProps) {
  const insets = useSafeAreaInsets();

  const unreadLabel = useMemo(() => {
    if (!hasUnread) return 'All notifications are read';

    const plural = unreadCount === 1 ? '' : 's';
    return `${unreadCount} unread notification${plural}`;
  }, [hasUnread, unreadCount]);

  const badgeText = useMemo(() => {
    if (!hasUnread) return '';
    if (unreadCount > 99) return '99+';
    return String(unreadCount);
  }, [hasUnread, unreadCount]);

  return (
    <View
      style={{ paddingTop: Math.max(insets.top + 8, 18) }}
      className="bg-[#F4F7F7] px-4 pb-3 dark:bg-[#0B1214]"
    >
      {/* Section label */}
      <View className="self-start rounded-full border border-[#D8E2E3] bg-white/90 px-4 py-2 dark:border-[#223136] dark:bg-[#111A1D]">
        <Text className="text-[11px] font-semibold tracking-[1.4px] text-[#476067] dark:text-[#A8C0C4]">
          ACTIVITY
        </Text>
      </View>

      <View className="mt-4 flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1">
          <View className="flex-row flex-wrap items-center gap-2.5">
            <Text className="text-[30px] leading-[36px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
              Notifications
            </Text>

            {hasUnread ? (
              <View
                accessibilityRole="text"
                accessibilityLabel={`${unreadCount} unread notifications`}
                className="flex-row items-center rounded-full border border-[#C8D9DC] bg-[#EFF6F7] px-2.5 py-1.5 dark:border-[#274148] dark:bg-[#112227]"
              >
                <View className="mr-2 h-2.5 w-2.5 rounded-full border border-[#1C7C8C] bg-[#1C7C8C]/15 dark:border-[#7FD6E3] dark:bg-[#7FD6E3]/20" />
                <Text className="text-[12px] font-semibold text-[#29545C] dark:text-[#B6D7DC]">
                  Unread
                </Text>

                <View className="ml-2 min-w-[28px] items-center justify-center rounded-full bg-[#1C7C8C] px-2 py-1 dark:bg-[#2A97A8]">
                  <Text className="text-[11px] font-bold tracking-[0.2px] text-white">
                    {badgeText}
                  </Text>
                </View>
              </View>
            ) : (
              <View className="rounded-full border border-[#D8E2E3] bg-white/90 px-3 py-1.5 dark:border-[#223136] dark:bg-[#111A1D]">
                <Text className="text-[12px] font-medium text-[#61787E] dark:text-[#9CB0B5]">
                  All read
                </Text>
              </View>
            )}
          </View>

          <Text className="mt-2 text-[15px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
            {unreadLabel}
          </Text>
        </View>

        {hasUnread ? (
          <Pressable
            onPress={onMarkAllAsRead}
            disabled={isMarkingAll}
            accessibilityRole="button"
            accessibilityLabel={
              isMarkingAll
                ? 'Updating notifications'
                : 'Mark all notifications as read'
            }
            className={`self-start rounded-2xl border px-4 py-3 ${
              isMarkingAll
                ? 'border-[#BFD7DB] bg-[#E8F3F4] dark:border-[#2B4A51] dark:bg-[#102429]'
                : 'border-[#D6E0E2] bg-white/95 dark:border-[#223136] dark:bg-[#111A1D]'
            }`}
            style={({ pressed }) => [
              {
                opacity: pressed || isMarkingAll ? 0.92 : 1,
                transform: [{ scale: pressed ? 0.99 : 1 }],
              },
            ]}
          >
            <View className="flex-row items-center">
              {isMarkingAll ? (
                <ActivityIndicator size="small" color="#1C7C8C" />
              ) : (
                <Text className="text-[13px] font-semibold text-[#1C7C8C] dark:text-[#7FD6E3]">
                  ✓
                </Text>
              )}

              <Text className="ml-2 text-[13px] font-semibold text-[#1C7C8C] dark:text-[#7FD6E3]">
                {isMarkingAll ? 'Syncing...' : 'Read all'}
              </Text>
            </View>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

export default NotificationHeader;
