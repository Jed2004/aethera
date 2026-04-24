import React, { memo, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { NotificationItem } from '@/types/notification';

type NotificationCardProps = {
  item: NotificationItem;
  isBusy: boolean;
  onPress: (item: NotificationItem) => void;
};

const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return 'Unknown time';

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;

  return parsed.toLocaleString();
};

type SeverityTone = {
  label: string;
  symbol: string;
  chipClassName: string;
  chipTextClassName: string;
  iconWrapClassName: string;
  iconTextClassName: string;
  borderClassName: string;
};

const getSeverityTone = (
  severity: NotificationItem['severity']
): SeverityTone => {
  switch (severity) {
    case 'critical':
      return {
        label: 'Critical',
        symbol: '!',
        chipClassName:
          'border-[#F0C7C7] bg-[#FFF5F5] dark:border-[#5A2B2B] dark:bg-[#2A1515]',
        chipTextClassName: 'text-[#A33A3A] dark:text-[#FFB4B4]',
        iconWrapClassName:
          'border-[#F0C7C7] bg-[#FFF7F7] dark:border-[#5A2B2B] dark:bg-[#221416]',
        iconTextClassName: 'text-[#A33A3A] dark:text-[#FFB4B4]',
        borderClassName:
          'border-[#E8D0D0] dark:border-[#3B2326]',
      };

    case 'warning':
      return {
        label: 'Warning',
        symbol: '▲',
        chipClassName:
          'border-[#EAD9B1] bg-[#FFF8E8] dark:border-[#5A4725] dark:bg-[#241C10]',
        chipTextClassName: 'text-[#9B6A10] dark:text-[#F3C76A]',
        iconWrapClassName:
          'border-[#EAD9B1] bg-[#FFF9EC] dark:border-[#5A4725] dark:bg-[#231D12]',
        iconTextClassName: 'text-[#9B6A10] dark:text-[#F3C76A]',
        borderClassName:
          'border-[#E5DBC3] dark:border-[#3A3120]',
      };

    case 'info':
    default:
      return {
        label: 'Info',
        symbol: 'i',
        chipClassName:
          'border-[#CFE1E5] bg-[#EFF6F7] dark:border-[#29434A] dark:bg-[#112227]',
        chipTextClassName: 'text-[#29545C] dark:text-[#B6D7DC]',
        iconWrapClassName:
          'border-[#D6E0E2] bg-[#F8FBFB] dark:border-[#223136] dark:bg-[#0D1417]',
        iconTextClassName: 'text-[#1C7C8C] dark:text-[#7FD6E3]',
        borderClassName:
          'border-[#DCE5E7] dark:border-[#1E2A2E]',
      };
  }
};

/**
 * Best-effort “more specific” formatter (safe fallback).
 * If your API already returns a good message, we keep it.
 */
const buildSpecificMessage = (item: NotificationItem): string => {
  const baseMessage =
    typeof item.message === 'string' && item.message.trim().length > 0
      ? item.message.trim()
      : '';

  if (baseMessage) return baseMessage;

  const anyItem = item as any;

  const oldName =
    anyItem?.metadata?.oldName ??
    anyItem?.metadata?.previousName ??
    anyItem?.data?.oldName ??
    anyItem?.data?.previousName ??
    anyItem?.payload?.oldName ??
    anyItem?.payload?.previousName ??
    anyItem?.changes?.displayName?.from ??
    anyItem?.changes?.deviceName?.from ??
    anyItem?.changes?.name?.from;

  const newName =
    anyItem?.metadata?.newName ??
    anyItem?.metadata?.updatedName ??
    anyItem?.data?.newName ??
    anyItem?.data?.updatedName ??
    anyItem?.payload?.newName ??
    anyItem?.payload?.updatedName ??
    anyItem?.changes?.displayName?.to ??
    anyItem?.changes?.deviceName?.to ??
    anyItem?.changes?.name?.to;

  const type = typeof item.type === 'string' ? item.type.toLowerCase() : '';
  const title = typeof item.title === 'string' ? item.title.toLowerCase() : '';

  const looksLikeDeviceRename =
    (type.includes('device') &&
      (type.includes('rename') ||
        type.includes('update') ||
        type.includes('name'))) ||
    (title.includes('device') &&
      (title.includes('rename') || title.includes('name')));

  if (looksLikeDeviceRename && oldName && newName) {
    return `Changed device name from ${oldName} to ${newName}`;
  }

  return 'You have a new notification.';
};

const NotificationCard = memo(function NotificationCard({
  item,
  isBusy,
  onPress,
}: NotificationCardProps) {
  const severityTone = useMemo(() => getSeverityTone(item.severity), [item.severity]);

  const timeLabel = useMemo(
    () => formatDateTime(item.triggeredAt || item.createdAt),
    [item.triggeredAt, item.createdAt]
  );

  const message = useMemo(() => buildSpecificMessage(item), [item]);

  const deviceLabel = useMemo(() => {
    return item.device?.displayName || item.device?.deviceUid || '';
  }, [item.device?.displayName, item.device?.deviceUid]);

  const isUnread = !item.isRead;

  const readStatusLabel = useMemo(() => {
    if (isBusy) return 'Syncing';
    return item.isRead ? 'Read' : 'Unread';
  }, [isBusy, item.isRead]);

  const readStatusSymbol = useMemo(() => {
    if (isBusy) return '↻';
    return item.isRead ? '✓' : '•';
  }, [isBusy, item.isRead]);

  return (
    <Pressable
      onPress={() => onPress(item)}
      disabled={isBusy}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${isUnread ? 'Unread' : 'Read'}. ${severityTone.label} notification.`}
      className={`relative overflow-hidden rounded-[24px] border bg-white px-4 py-4 dark:bg-[#10181B] ${
        isUnread
          ? `${severityTone.borderClassName} shadow-sm`
          : 'border-[#DCE5E7] dark:border-[#1E2A2E]'
      } ${isBusy ? 'opacity-80' : ''}`}
      style={({ pressed }) => [
        {
          opacity: pressed ? 0.97 : 1,
          transform: [{ scale: pressed ? 0.995 : 1 }],
        },
      ]}
    >
      {/* Unread rail */}
      {isUnread ? (
        <View
          className={`absolute left-0 top-0 bottom-0 w-[4px] ${
            item.severity === 'critical'
              ? 'bg-[#D77E7E] dark:bg-[#B66161]'
              : item.severity === 'warning'
                ? 'bg-[#D2A44B] dark:bg-[#B98A32]'
                : 'bg-[#5FA9B5] dark:bg-[#4C98A4]'
          }`}
        />
      ) : null}

      {/* Top row */}
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-2">
            <View
              className={`h-9 w-9 items-center justify-center rounded-[14px] border ${severityTone.iconWrapClassName}`}
            >
              <Text
                className={`text-[15px] font-semibold ${severityTone.iconTextClassName}`}
              >
                {severityTone.symbol}
              </Text>
            </View>

            <View className="min-w-0 flex-1">
              <View className="flex-row flex-wrap items-center gap-2">
                <Text
                  numberOfLines={2}
                  className="min-w-0 flex-1 text-[16px] leading-[22px] font-semibold text-[#0F1C20] dark:text-[#F2F7F7]"
                >
                  {item.title}
                </Text>

                {isUnread ? (
                  <View className="rounded-full border border-[#CFE1E5] bg-[#EFF6F7] px-2.5 py-1 dark:border-[#29434A] dark:bg-[#112227]">
                    <Text className="text-[11px] font-semibold text-[#29545C] dark:text-[#B6D7DC]">
                      New
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text className="mt-1 text-[12px] text-[#708388] dark:text-[#8FA4A9]">
                {timeLabel}
              </Text>
            </View>
          </View>
        </View>

        <View
          className={`rounded-full border px-3 py-1.5 ${severityTone.chipClassName}`}
          accessibilityRole="text"
          accessibilityLabel={`${severityTone.label} severity`}
        >
          <Text
            className={`text-[11px] font-semibold tracking-[0.3px] ${severityTone.chipTextClassName}`}
          >
            {severityTone.label.toUpperCase()}
          </Text>
        </View>
      </View>

      {/* Message */}
      <Text className="mt-4 text-[14px] leading-6 text-[#44585E] dark:text-[#B2C2C6]">
        {message}
      </Text>

      {/* Meta block */}
      {(item.room?.name || deviceLabel) ? (
        <View className="mt-4 rounded-[20px] border border-[#D6E0E2] bg-[#F8FBFB] px-4 py-3 dark:border-[#223136] dark:bg-[#0D1417]">
          {item.room?.name ? (
            <View className="flex-row items-start gap-2">
              <Text className="mt-[1px] text-[13px] font-semibold text-[#1C7C8C] dark:text-[#7FD6E3]">
                □
              </Text>
              <Text className="flex-1 text-[13px] leading-5 text-[#5E7278] dark:text-[#9CB0B5]">
                Room:{' '}
                <Text className="font-semibold text-[#21353A] dark:text-[#E1ECEE]">
                  {item.room.name}
                </Text>
              </Text>
            </View>
          ) : null}

          {deviceLabel ? (
            <View className={`${item.room?.name ? 'mt-2' : ''} flex-row items-start gap-2`}>
              <Text className="mt-[1px] text-[13px] font-semibold text-[#1C7C8C] dark:text-[#7FD6E3]">
                ◇
              </Text>
              <Text className="flex-1 text-[13px] leading-5 text-[#5E7278] dark:text-[#9CB0B5]">
                Device:{' '}
                <Text className="font-semibold text-[#21353A] dark:text-[#E1ECEE]">
                  {deviceLabel}
                </Text>
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Footer state */}
      <View className="mt-4 flex-row items-center justify-between gap-3">
        <View
          className={`flex-row items-center rounded-full border px-3 py-2 ${
            isBusy
              ? 'border-[#CFE1E5] bg-[#EFF6F7] dark:border-[#29434A] dark:bg-[#112227]'
              : item.isRead
                ? 'border-[#D8E2E3] bg-white/90 dark:border-[#223136] dark:bg-[#111A1D]'
                : 'border-[#CFE1E5] bg-[#EFF6F7] dark:border-[#29434A] dark:bg-[#112227]'
          }`}
        >
          <Text
            className={`text-[12px] font-semibold ${
              isBusy
                ? 'text-[#29545C] dark:text-[#B6D7DC]'
                : item.isRead
                  ? 'text-[#61787E] dark:text-[#9CB0B5]'
                  : 'text-[#29545C] dark:text-[#B6D7DC]'
            }`}
          >
            {readStatusSymbol}
          </Text>

          <Text
            className={`ml-2 text-[12px] font-semibold ${
              isBusy
                ? 'text-[#29545C] dark:text-[#B6D7DC]'
                : item.isRead
                  ? 'text-[#61787E] dark:text-[#9CB0B5]'
                  : 'text-[#29545C] dark:text-[#B6D7DC]'
            }`}
          >
            {readStatusLabel}
          </Text>
        </View>

        {isBusy ? (
          <Text className="text-[12px] font-medium text-[#708388] dark:text-[#8FA4A9]">
            Updating…
          </Text>
        ) : (
          <Text className="text-[12px] font-medium text-[#708388] dark:text-[#8FA4A9]">
            Tap to mark as read
          </Text>
        )}
      </View>
    </Pressable>
  );
});

export default NotificationCard;