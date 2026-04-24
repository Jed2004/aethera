import React, { memo } from 'react';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SettingsHeader = memo(function SettingsHeader() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const theme = isDark
    ? {
        title: '#F2F7F7',
        subtitle: '#9CB0B5',
        pillBg: '#111A1D',
        pillBorder: '#223136',
        pillText: '#A8C0C4',
      }
    : {
        title: '#0F1C20',
        subtitle: '#5E7278',
        pillBg: '#FFFFFFE6',
        pillBorder: '#D8E2E3',
        pillText: '#476067',
      };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top + 8, 20),
        },
      ]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: theme.pillBg,
            borderColor: theme.pillBorder,
          },
        ]}
      >
        <Text style={[styles.pillText, { color: theme.pillText }]}>
          AETHERA • Account
        </Text>
      </View>

      <Text style={[styles.screenTitle, { color: theme.title }]}>Settings</Text>

      <Text style={[styles.screenSubtitle, { color: theme.subtitle }]}>
        Manage your account, summary, and account security.
      </Text>
    </View>
  );
});

export default SettingsHeader;

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 2,
  },
  pill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 18,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  screenTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '600',
    letterSpacing: -0.8,
  },
  screenSubtitle: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 24,
    fontWeight: '400',
    maxWidth: 520,
  },
});