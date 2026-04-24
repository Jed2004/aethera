import React, { memo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import PasswordField from '@/components/settings/PasswordField';

type SecurityCardProps = {
  isChangingPassword: boolean;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  onChangeCurrentPassword: (value: string) => void;
  onChangeNewPassword: (value: string) => void;
  onChangeConfirmPassword: (value: string) => void;
  onOpenChangePassword: () => void;
  onCancelChangePassword: () => void;
  onSavePassword: () => void;
  canSubmitPassword: boolean;
  isSavingPassword: boolean;
};

const SecurityCard = memo(function SecurityCard({
  isChangingPassword,
  currentPassword,
  newPassword,
  confirmPassword,
  onChangeCurrentPassword,
  onChangeNewPassword,
  onChangeConfirmPassword,
  onOpenChangePassword,
  onCancelChangePassword,
  onSavePassword,
  canSubmitPassword,
  isSavingPassword,
}: SecurityCardProps) {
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
        panelBg: '#0E1518',
        panelBorder: '#223136',
        helperBg: '#111A1D',
        helperBorder: '#223136',
        helperText: '#B7C8CC',
        primaryButtonBg: '#1C7C8C',
        primaryButtonPressed: '#166977',
        primaryButtonText: '#FFFFFF',
        secondaryButtonBg: '#161F23',
        secondaryButtonBorder: '#26353A',
        secondaryButtonText: '#D7E4E7',
        disabledBg: '#36565C',
      }
    : {
        cardBg: '#FFFFFF',
        cardBorder: '#DCE5E7',
        title: '#0F1C20',
        subtitle: '#5E7278',
        pillBg: '#FFFFFFE6',
        pillBorder: '#D8E2E3',
        pillText: '#476067',
        panelBg: '#F8FBFB',
        panelBorder: '#D6E0E2',
        helperBg: '#F8FBFB',
        helperBorder: '#D6E0E2',
        helperText: '#476067',
        primaryButtonBg: '#1C7C8C',
        primaryButtonPressed: '#166977',
        primaryButtonText: '#FFFFFF',
        secondaryButtonBg: '#FFFFFF',
        secondaryButtonBorder: '#D6E0E2',
        secondaryButtonText: '#33464B',
        disabledBg: '#78AEB6',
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
        <Text style={[styles.sectionTitle, { color: theme.title }]}>Password</Text>
      </View>

      {!isChangingPassword ? (
        <View
          style={[
            styles.panel,
            {
              backgroundColor: theme.panelBg,
              borderColor: theme.panelBorder,
            },
          ]}
        >
          <Pressable
            onPress={onOpenChangePassword}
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
              Change Password
            </Text>
          </Pressable>
        </View>
      ) : (
        <View
          style={[
            styles.panel,
            {
              backgroundColor: theme.panelBg,
              borderColor: theme.panelBorder,
            },
          ]}
        >
          <View
            style={[
              styles.helperBox,
              {
                backgroundColor: theme.helperBg,
                borderColor: theme.helperBorder,
              },
            ]}
          >
            <Text style={[styles.helperBoxText, { color: theme.helperText }]}>
              Enter your current and new password.
            </Text>
          </View>

          <PasswordField
            label="Current Password"
            value={currentPassword}
            onChangeText={onChangeCurrentPassword}
            placeholder="Current password"
          />

          <PasswordField
            label="New Password"
            value={newPassword}
            onChangeText={onChangeNewPassword}
            placeholder="New password"
          />

          <PasswordField
            label="Confirm Password"
            value={confirmPassword}
            onChangeText={onChangeConfirmPassword}
            placeholder="Confirm password"
          />

          <View style={styles.inlineActionRow}>
            <Pressable
              onPress={onSavePassword}
              disabled={!canSubmitPassword}
              style={({ pressed }) => [
                styles.primaryButtonSmall,
                {
                  backgroundColor: !canSubmitPassword
                    ? theme.disabledBg
                    : pressed
                    ? theme.primaryButtonPressed
                    : theme.primaryButtonBg,
                  opacity: !canSubmitPassword ? 0.9 : 1,
                },
              ]}
            >
              {isSavingPassword ? (
                <View style={styles.loadingContent}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text
                    style={[
                      styles.primaryButtonText,
                      styles.loadingButtonText,
                      { color: theme.primaryButtonText },
                    ]}
                  >
                    Saving...
                  </Text>
                </View>
              ) : (
                <Text
                  style={[
                    styles.primaryButtonText,
                    { color: theme.primaryButtonText },
                  ]}
                >
                  Save
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={onCancelChangePassword}
              disabled={isSavingPassword}
              style={({ pressed }) => [
                styles.secondaryButtonSmall,
                {
                  backgroundColor: theme.secondaryButtonBg,
                  borderColor: theme.secondaryButtonBorder,
                  opacity: isSavingPassword ? 0.6 : pressed ? 0.86 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.secondaryButtonText,
                  { color: theme.secondaryButtonText },
                ]}
              >
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
});

export default SecurityCard;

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
  panel: {
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  helperBox: {
    marginBottom: 4,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  helperBoxText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonSmall: {
    flex: 1.15,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  loadingContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadingButtonText: {
    marginLeft: 8,
  },
  secondaryButtonSmall: {
    flex: 0.85,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  inlineActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
});
