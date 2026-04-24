import React, { memo } from 'react';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';

type SummaryCardProps = {
  totalRooms: number;
  totalDevices: number;
};

const SummaryCard = memo(function SummaryCard({
  totalRooms,
  totalDevices,
}: SummaryCardProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const theme = isDark
    ? {
        cardBg: '#10181B',
        cardBorder: '#1E2A2E',
        title: '#F2F7F7',
        subtitle: '#9CB0B5',
        pillBg: '#111A1D',
        pillBorder: '#223136',
        pillText: '#A8C0C4',
        metricCardBg: '#0E1518',
        metricCardBorder: '#223136',
        metricValue: '#F2F7F7',
        metricLabel: '#A9BDC1',
      }
    : {
        cardBg: '#FFFFFF',
        cardBorder: '#DCE5E7',
        title: '#0F1C20',
        subtitle: '#5E7278',
        pillBg: '#FFFFFFE6',
        pillBorder: '#D8E2E3',
        pillText: '#476067',
        metricCardBg: '#F8FBFB',
        metricCardBorder: '#D6E0E2',
        metricValue: '#0F1C20',
        metricLabel: '#476067',
      };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.cardBg,
          borderColor: theme.cardBorder,
        },
      ]}
    >
      <View style={styles.header}>

        <Text style={[styles.sectionTitle, { color: theme.title }]}>Overview</Text>

        <Text style={[styles.sectionSubtitle, { color: theme.subtitle }]}>
          Rooms and devices.
        </Text>
      </View>

      <View style={styles.summaryGrid}>
        <View
          style={[
            styles.summaryItem,
            {
              backgroundColor: theme.metricCardBg,
              borderColor: theme.metricCardBorder,
            },
          ]}
        >
          <Text style={[styles.summaryValue, { color: theme.metricValue }]}>
            {totalRooms}
          </Text>
          <Text style={[styles.summaryLabel, { color: theme.metricLabel }]}>
            Rooms
          </Text>
        </View>

        <View
          style={[
            styles.summaryItem,
            {
              backgroundColor: theme.metricCardBg,
              borderColor: theme.metricCardBorder,
            },
          ]}
        >
          <Text style={[styles.summaryValue, { color: theme.metricValue }]}>
            {totalDevices}
          </Text>
          <Text style={[styles.summaryLabel, { color: theme.metricLabel }]}>
            Devices
          </Text>
        </View>
      </View>
    </View>
  );
});

export default SummaryCard;

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
    shadowColor: '#000000',
    shadowOpacity: 0.04,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: 8,
    },
    elevation: 2,
  },
  header: {
    marginBottom: 18,
  },
  pill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 16,
  },
  pillText: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  sectionTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  sectionSubtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryItem: {
    flex: 1,
    minHeight: 120,
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  summaryValue: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '600',
    letterSpacing: -1,
  },
  summaryLabel: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
});
