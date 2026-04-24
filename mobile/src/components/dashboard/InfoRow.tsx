import React, { memo } from 'react';
import { Text, View } from 'react-native';

type Props = {
  leftLabel: string;
  leftValue: string;
  rightLabel: string;
  rightValue: string;
};

function MetricCell({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View className="flex-1 rounded-[20px] border border-[#DCE5E7] bg-[#F8FBFB] px-4 py-4 dark:border-[#223136] dark:bg-[#0D1417]">
      <Text className="text-[12px] font-medium text-[#708388] dark:text-[#8FA4A9]">
        {label}
      </Text>

      <Text className="mt-2 text-[24px] leading-[28px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
        {value}
      </Text>
    </View>
  );
}

export const InfoRow = memo(function InfoRow({
  leftLabel,
  leftValue,
  rightLabel,
  rightValue,
}: Props) {
  return (
    <View className="mb-4 flex-row gap-3">
      <MetricCell label={leftLabel} value={leftValue} />
      <MetricCell label={rightLabel} value={rightValue} />
    </View>
  );
});
``