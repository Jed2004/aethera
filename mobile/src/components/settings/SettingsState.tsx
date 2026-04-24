import React, { memo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type SettingsStateProps = {
  mode: 'loading' | 'error';
  title: string;
  description?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  secondaryActionLabel?: string;
  onSecondaryActionPress?: () => void;
};

const SettingsState = memo(function SettingsState({
  mode,
  title,
  description,
  actionLabel,
  onActionPress,
  secondaryActionLabel,
  onSecondaryActionPress,
}: SettingsStateProps) {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const theme = isDark
    ? {
        screenBg: '#0B1214',
        cardBg: '#10181B',
        cardBorder: '#1E2A2E',
        title: '#F2F7F7',
        body: '#9CB0B5',
        muted: '#8FA4A9',
        pillBg: mode === 'error' ? '#2A1515' : '#111A1D',
        pillBorder: mode === 'error' ? '#5A2B2B' : '#223136',
        pillText: mode === 'error' ? '#FFB4B4' : '#A8C0C4',
        primaryButtonBg: '#1C7C8C',
        primaryButtonPressed: '#166977',
        primaryButtonText: '#FFFFFF',
        secondaryButtonBg: '#161F23',
        secondaryButtonBorder: '#26353A',
        secondaryButtonText: '#D7E4E7',
        loader: '#7FD6E3',
      }
    : {
        screenBg: '#F4F7F7',
        cardBg: '#FFFFFF',
        cardBorder: '#DCE5E7',
        title: '#0F1C20',
        body: '#5E7278',
        muted: '#708388',
        pillBg: mode === 'error' ? '#FFF5F5' : '#FFFFFFE6',
        pillBorder: mode === 'error' ? '#F0C7C7' : '#D8E2E3',
        pillText: mode === 'error' ? '#A33A3A' : '#476067',
        primaryButtonBg: '#1C7C8C',
        primaryButtonPressed: '#166977',
        primaryButtonText: '#FFFFFF',
        secondaryButtonBg: '#FFFFFF',
        secondaryButtonBorder: '#D6E0E2',
        secondaryButtonText: '#33464B',
        loader: '#1C7C8C',
      };

  const badgeLabel =
    mode === 'loading' ? 'Syncing • Settings' : 'Warning • Settings unavailable';

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safeArea, { backgroundColor: theme.screenBg }]}
    >
      <View
        style={[
          styles.root,
          {
            paddingTop: Math.max(insets.top + 8, 20),
            backgroundColor: theme.screenBg,
          },
        ]}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.cardBg,
              borderColor: theme.cardBorder,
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
              {badgeLabel}
            </Text>
          </View>

          <View style={styles.iconWrap}>
            {mode === 'loading' ? (
              <ActivityIndicator size="small" color={theme.loader} />
            ) : (
              <Text style={[styles.statusGlyph, { color: theme.pillText }]}>!</Text>
            )}
          </View>

          <Text style={[styles.title, { color: theme.title }]}>{title}</Text>

          <Text style={[styles.description, { color: theme.body }]}>
            {description ||
              (mode === 'loading'
                ? 'Please wait a moment while we prepare your account settings.'
                : 'Something went wrong while loading your account settings.')}
          </Text>

          {mode === 'loading' ? (
            <Text style={[styles.helperText, { color: theme.muted }]}>
              Securely retrieving your profile, account summary, and security options.
            </Text>
          ) : null}

          {actionLabel && onActionPress ? (
            <Pressable
              onPress={onActionPress}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: pressed
                    ? theme.primaryButtonPressed
                    : theme.primaryButtonBg,
                },
              ]}
            >
              <Text
                style={[styles.primaryButtonText, { color: theme.primaryButtonText }]}
              >
                {actionLabel}
              </Text>
            </Pressable>
          ) : null}

          {secondaryActionLabel && onSecondaryActionPress ? (
            <Pressable
              onPress={onSecondaryActionPress}
              style={({ pressed }) => [
                styles.secondaryButton,
                {
                  backgroundColor: theme.secondaryButtonBg,
                  borderColor: theme.secondaryButtonBorder,
                  opacity: pressed ? 0.86 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.secondaryButtonText,
                  { color: theme.secondaryButtonText },
                ]}
              >
                {secondaryActionLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
});

export default SettingsState;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  root: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 24,
    justifyContent: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 18,
    alignSelf: 'stretch',
    shadowColor: '#000000',
    shadowOpacity: 0.04,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: 8,
    },
    elevation: 2,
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
    letterSpacing: 0.5,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  statusGlyph: {
    fontSize: 24,
    lineHeight: 24,
    fontWeight: '700',
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '600',
    letterSpacing: -0.6,
  },
  description: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 24,
    fontWeight: '400',
  },
  helperText: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '400',
  },
  primaryButton: {
    marginTop: 22,
    minHeight: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  secondaryButton: {
    marginTop: 12,
    minHeight: 54,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
});