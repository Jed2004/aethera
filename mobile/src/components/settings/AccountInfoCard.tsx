import React, { memo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';

type AccountInfoCardProps = {
  profile: {
    username: string;
    email: string;
  };
  isEditingUsername: boolean;
  username: string;
  onChangeUsername: (value: string) => void;
  onOpenEditUsername: () => void;
  onCancelEditUsername: () => void;
  onSaveUsername: () => void;
  canSubmitUsername: boolean;
  isSavingUsername: boolean;
};

const AccountInfoCard = memo(function AccountInfoCard({
  profile,
  isEditingUsername,
  username,
  onChangeUsername,
  onOpenEditUsername,
  onCancelEditUsername,
  onSaveUsername,
  canSubmitUsername,
  isSavingUsername,
}: AccountInfoCardProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const theme = isDark
    ? {
        cardBg: '#10181B',
        cardBorder: '#1E2A2E',
        title: '#F2F7F7',
        subtitle: '#9CB0B5',
        label: '#8FA4A9',
        value: '#E7F0F1',
        rowBorder: '#1C2A2E',
        pillBg: '#111A1D',
        pillBorder: '#223136',
        pillText: '#A8C0C4',
        inputBg: '#0D1417',
        inputBorder: '#223136',
        inputText: '#F2F7F7',
        inputPlaceholder: '#7E9499',
        primaryButtonBg: '#1C7C8C',
        primaryButtonPressed: '#166977',
        primaryButtonText: '#FFFFFF',
        secondaryButtonBg: '#161F23',
        secondaryButtonBorder: '#26353A',
        secondaryButtonText: '#D7E4E7',
        tertiaryButtonBg: '#111A1D',
        tertiaryButtonBorder: '#223136',
        tertiaryButtonText: '#C5D5D8',
        disabledBg: '#36565C',
      }
    : {
        cardBg: '#FFFFFF',
        cardBorder: '#DCE5E7',
        title: '#0F1C20',
        subtitle: '#5E7278',
        label: '#708388',
        value: '#163036',
        rowBorder: '#ECF1F2',
        pillBg: '#FFFFFFE6',
        pillBorder: '#D8E2E3',
        pillText: '#476067',
        inputBg: '#F8FBFB',
        inputBorder: '#D6E0E2',
        inputText: '#0F1C20',
        inputPlaceholder: '#8EA0A5',
        primaryButtonBg: '#1C7C8C',
        primaryButtonPressed: '#166977',
        primaryButtonText: '#FFFFFF',
        secondaryButtonBg: '#FFFFFF',
        secondaryButtonBorder: '#D6E0E2',
        secondaryButtonText: '#33464B',
        tertiaryButtonBg: '#F8FBFB',
        tertiaryButtonBorder: '#D6E0E2',
        tertiaryButtonText: '#33464B',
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
            Account
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: theme.title }]}>
          Profile
        </Text>

        <Text style={[styles.sectionSubtitle, { color: theme.subtitle }]}>
          Username and email.
        </Text>
      </View>

      <View
        style={[
          styles.infoRow,
          {
            borderBottomColor: theme.rowBorder,
          },
        ]}
      >
        <View style={styles.labelRow}>
          <Text style={[styles.infoLabel, { color: theme.label }]}>Username</Text>
          <Text style={[styles.metaText, { color: theme.subtitle }]}>Edit</Text>
        </View>

        <View style={styles.inlineValueRow}>
          <Text
            style={[styles.infoValue, { color: theme.value }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {profile.username || '-'}
          </Text>

          {!isEditingUsername ? (
            <Pressable
              onPress={onOpenEditUsername}
              style={({ pressed }) => [
                styles.inlineEditButton,
                {
                  backgroundColor: theme.tertiaryButtonBg,
                  borderColor: theme.tertiaryButtonBorder,
                  opacity: pressed ? 0.86 : 1,
                },
              ]}
            >
              <Text
                style={[styles.inlineEditButtonText, { color: theme.tertiaryButtonText }]}
              >
                Edit
              </Text>
            </Pressable>
          ) : null}
        </View>

        {isEditingUsername ? (
          <View style={styles.inlineEditorBox}>
            <TextInput
              value={username}
              onChangeText={onChangeUsername}
              placeholder="New username"
              placeholderTextColor={theme.inputPlaceholder}
              style={[
                styles.input,
                {
                  backgroundColor: theme.inputBg,
                  borderColor: theme.inputBorder,
                  color: theme.inputText,
                },
              ]}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isSavingUsername}
              returnKeyType="done"
              onSubmitEditing={canSubmitUsername ? onSaveUsername : undefined}
            />

            <View style={styles.inlineActionRow}>
              <Pressable
                onPress={onSaveUsername}
                disabled={!canSubmitUsername}
                style={({ pressed }) => [
                  styles.primaryButtonSmall,
                  {
                    backgroundColor: !canSubmitUsername
                      ? theme.disabledBg
                      : pressed
                      ? theme.primaryButtonPressed
                      : theme.primaryButtonBg,
                    opacity: !canSubmitUsername ? 0.9 : 1,
                  },
                ]}
              >
                {isSavingUsername ? (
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
                      {
                        color: theme.primaryButtonText,
                      },
                    ]}
                  >
                    Save
                  </Text>
                )}
              </Pressable>

              <Pressable
                onPress={onCancelEditUsername}
                disabled={isSavingUsername}
                style={({ pressed }) => [
                  styles.secondaryButtonSmall,
                  {
                    backgroundColor: theme.secondaryButtonBg,
                    borderColor: theme.secondaryButtonBorder,
                    opacity: isSavingUsername ? 0.6 : pressed ? 0.86 : 1,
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
        ) : null}
      </View>

      <View style={styles.infoRowLast}>
        <View style={styles.labelRow}>
          <Text style={[styles.infoLabel, { color: theme.label }]}>Email</Text>
        </View>

        <Text style={[styles.infoValue, { color: theme.value }]}>
          {profile.email || '-'}
        </Text>
      </View>
    </View>
  );
});

export default AccountInfoCard;

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 8,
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
    marginBottom: 8,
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
  infoRow: {
    paddingTop: 16,
    paddingBottom: 18,
    borderBottomWidth: 1,
  },
  infoRowLast: {
    paddingTop: 16,
    paddingBottom: 12,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  metaText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  inlineValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  infoValue: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  inlineEditButton: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineEditButtonText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  inlineEditorBox: {
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '400',
  },
  inlineActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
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
});
``