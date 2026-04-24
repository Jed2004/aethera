import React, { memo, useMemo } from 'react';
import {
  Text,
  View,
  useColorScheme,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import type { HistoryPoint } from '@/types/history';

type HistoryLineChartProps = {
  title: string;
  points: HistoryPoint[];
  color: string;
  valueAccessor: (point: HistoryPoint) => number | null | undefined;
  unit: string;
  range: '1h' | '24h';
};

type NormalizedCircle = {
  x: number;
  y: number;
  key: string;
};

const CHART_HEIGHT = 196;
const CHART_PADDING_LEFT = 6;
const CHART_PADDING_RIGHT = 6;
const CHART_PADDING_TOP = 14;
const CHART_PADDING_BOTTOM = 22;
const CARD_HORIZONTAL_PADDING = 16;
const SCREEN_HORIZONTAL_MARGIN = 16 * 2;

const formatDisplayNumber = (value: number | null | undefined, suffix = '') => {
  if (typeof value !== 'number' || Number.isNaN(value)) return '-';
  return `${value.toFixed(1)}${suffix}`;
};

const formatAxisLabel = (value: string, range: '1h' | '24h') => {
  if (!value) return '-';

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  if (range === '1h') {
    return parsed.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  return parsed.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
  });
};

const HistoryLineChart = memo(function HistoryLineChart({
  title,
  points,
  color,
  valueAccessor,
  unit,
  range,
}: HistoryLineChartProps) {
  const { width: windowWidth } = useWindowDimensions();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const palette = useMemo(
    () => ({
      grid: isDark ? '#223136' : '#DCE5E7',
      axisText: isDark ? '#8FA4A9' : '#708388',
      statLabel: isDark ? '#A8BDC1' : '#5E7278',
      statValue: isDark ? '#F2F7F7' : '#0F1C20',
      latestText: isDark ? '#C6D7DA' : '#476067',
      dotStroke: isDark ? '#10181B' : '#FFFFFF',
    }),
    [isDark]
  );

  const chartWidth = useMemo(() => {
    const availableWidth =
      windowWidth - SCREEN_HORIZONTAL_MARGIN - CARD_HORIZONTAL_PADDING * 2;

    return Math.max(260, availableWidth);
  }, [windowWidth]);

  const normalized = useMemo(() => {
    const data = [...points]
      .map((point) => {
        const timestampValue = new Date(point.timestamp).getTime();
        const value = valueAccessor(point);

        return {
          point,
          value,
          timestampValue,
        };
      })
      .filter(
        (
          item
        ): item is {
          point: HistoryPoint;
          value: number;
          timestampValue: number;
        } =>
          typeof item.value === 'number' &&
          !Number.isNaN(item.value) &&
          !Number.isNaN(item.timestampValue)
      )
      .sort((a, b) => a.timestampValue - b.timestampValue);

    if (data.length === 0) {
      return {
        polylinePoints: '',
        circles: [] as NormalizedCircle[],
        min: null as number | null,
        max: null as number | null,
        latest: null as number | null,
        firstTimestamp: '',
        middleTimestamp: '',
        lastTimestamp: '',
      };
    }

    const values = data.map((item) => item.value);
    const min = Math.min(...values);
    const max = Math.max(...values);

    const usableHeight = CHART_HEIGHT - CHART_PADDING_TOP - CHART_PADDING_BOTTOM;
    const usableWidth = chartWidth - CHART_PADDING_LEFT - CHART_PADDING_RIGHT;
    const valueRange = max - min === 0 ? 1 : max - min;

    const hasSinglePoint = data.length === 1;
    const minTimestamp = data[0]?.timestampValue ?? 0;
    const maxTimestamp = data[data.length - 1]?.timestampValue ?? minTimestamp;
    const timestampRange = Math.max(1, maxTimestamp - minTimestamp);

    const circles = data.map((item, index) => {
      const x = hasSinglePoint
        ? CHART_PADDING_LEFT + usableWidth / 2
        : CHART_PADDING_LEFT +
          ((item.timestampValue - minTimestamp) / timestampRange) * usableWidth;

      const normalizedY = (item.value - min) / valueRange;
      const y = CHART_PADDING_TOP + usableHeight - normalizedY * usableHeight;

      return {
        x,
        y,
        key: `${item.point.timestamp}-${index}`,
      };
    });

    return {
      polylinePoints: circles.map((item) => `${item.x},${item.y}`).join(' '),
      circles,
      min,
      max,
      latest: values[values.length - 1] ?? null,
      firstTimestamp: data[0]?.point.timestamp ?? '',
      middleTimestamp: data[Math.floor(data.length / 2)]?.point.timestamp ?? '',
      lastTimestamp: data[data.length - 1]?.point.timestamp ?? '',
    };
  }, [chartWidth, points, valueAccessor]);

  const gridLines = useMemo(() => {
    const rows = 4;
    const usableHeight = CHART_HEIGHT - CHART_PADDING_TOP - CHART_PADDING_BOTTOM;
    const usableWidth = chartWidth - CHART_PADDING_LEFT - CHART_PADDING_RIGHT;

    return Array.from({ length: rows + 1 }, (_, index) => {
      const y = CHART_PADDING_TOP + (usableHeight * index) / rows;

      return (
        <Line
          key={`grid-${index}`}
          x1={CHART_PADDING_LEFT}
          y1={y}
          x2={CHART_PADDING_LEFT + usableWidth}
          y2={y}
          stroke={palette.grid}
          strokeWidth="1"
        />
      );
    });
  }, [chartWidth, palette.grid]);

  return (
    <View className="mt-3 rounded-[28px] border border-[#DCE5E7] bg-white px-4 py-4 dark:border-[#1E2A2E] dark:bg-[#10181B]">
      <View className="mb-3 flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <View className="self-start rounded-full border border-[#D8E2E3] bg-[#F8FBFB] px-3 py-1.5 dark:border-[#223136] dark:bg-[#0D1417]">
            <Text className="text-[11px] font-semibold tracking-[0.3px] text-[#5E7278] dark:text-[#A8BDC1]">
              LINE TREND
            </Text>
          </View>

          <Text className="mt-3 text-[17px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
            {title}
          </Text>

          <Text className="mt-1 text-[13px] leading-5 text-[#5E7278] dark:text-[#9CB0B5]">
            Readings across the selected {range === '1h' ? '1 hour' : '24 hours'} window.
          </Text>
        </View>

        <View className="min-w-[92px] items-end rounded-[20px] border border-[#DCE5E7] bg-[#F8FBFB] px-3 py-2.5 dark:border-[#223136] dark:bg-[#0D1417]">
          <Text className="text-[11px] font-medium text-[#708388] dark:text-[#8FA4A9]">
            Latest
          </Text>
          <Text className="mt-1 text-[18px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
            {formatDisplayNumber(normalized.latest, unit)}
          </Text>
        </View>
      </View>

      <View className="rounded-[24px] border border-[#E2EAEC] bg-[#FBFDFD] px-3 py-3 dark:border-[#1D2A2E] dark:bg-[#0C1316]">
        <Svg
          width={chartWidth}
          height={CHART_HEIGHT}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`${title} line chart`}
        >
          {gridLines}

          {normalized.polylinePoints ? (
            <Polyline
              points={normalized.polylinePoints}
              fill="none"
              stroke={color}
              strokeWidth="3.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null}

          {normalized.circles.map((circle) => (
            <React.Fragment key={circle.key}>
              <Circle
                cx={circle.x}
                cy={circle.y}
                r="4.5"
                fill={color}
                stroke={palette.dotStroke}
                strokeWidth="2"
              />
            </React.Fragment>
          ))}
        </Svg>

        <View className="mt-1 flex-row items-center justify-between gap-2">
          <Text
            className="flex-1 text-[11px] text-[#708388] dark:text-[#8FA4A9]"
            numberOfLines={1}
            style={{ color: palette.axisText }}
          >
            {formatAxisLabel(normalized.firstTimestamp, range)}
          </Text>

          <Text
            className="flex-1 text-center text-[11px] text-[#708388] dark:text-[#8FA4A9]"
            numberOfLines={1}
            style={{ color: palette.axisText }}
          >
            {formatAxisLabel(normalized.middleTimestamp, range)}
          </Text>

          <Text
            className="flex-1 text-right text-[11px] text-[#708388] dark:text-[#8FA4A9]"
            numberOfLines={1}
            style={{ color: palette.axisText }}
          >
            {formatAxisLabel(normalized.lastTimestamp, range)}
          </Text>
        </View>
      </View>

      <View className="mt-3 flex-row gap-3">
        <View className="flex-1 rounded-[20px] border border-[#DCE5E7] bg-[#F8FBFB] px-4 py-3 dark:border-[#223136] dark:bg-[#0D1417]">
          <Text className="text-[12px] font-medium text-[#5E7278] dark:text-[#A8BDC1]">
            Minimum
          </Text>
          <Text className="mt-1.5 text-[16px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
            {formatDisplayNumber(normalized.min, unit)}
          </Text>
        </View>

        <View className="flex-1 rounded-[20px] border border-[#DCE5E7] bg-[#F8FBFB] px-4 py-3 dark:border-[#223136] dark:bg-[#0D1417]">
          <Text className="text-[12px] font-medium text-[#5E7278] dark:text-[#A8BDC1]">
            Maximum
          </Text>
          <Text className="mt-1.5 text-[16px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
            {formatDisplayNumber(normalized.max, unit)}
          </Text>
        </View>
      </View>
    </View>
  );
});

export default HistoryLineChart;