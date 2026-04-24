import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { apiRequest, isApiRequestCancelledError } from '@/lib/api';

import SettingsHeader from '@/components/settings/SettingsHeader';
import SettingsState from '@/components/settings/SettingsState';
import AccountInfoCard from '@/components/settings/AccountInfoCard';
import SummaryCard from '@/components/settings/SummaryCard';
import SecurityCard from '@/components/settings/SecurityCard';
import LogoutCard from '@/components/settings/LogoutCard';

import type {
  AccountMeResponse,
  ChangePasswordResponse,
  UpdateProfileResponse,
} from '@/types/settings';

type SettingsProfile = {
  username: string;
  email: string;
};

type SettingsSummary = {
  totalRooms: number;
  totalDevices: number;
};

type SettingsCache = {
  profile: SettingsProfile;
  summary: SettingsSummary;
  timestamp: number;
};

const SETTINGS_CACHE_TTL = 1000 * 60 * 5; // 5 minutes

const EMPTY_PROFILE: SettingsProfile = {
  username: '',
  email: '',
};

const EMPTY_SUMMARY: SettingsSummary = {
  totalRooms: 0,
  totalDevices: 0,
};

let settingsCache: SettingsCache | null = null;

const getValidSettingsCache = (): SettingsCache | null => {
  if (!settingsCache) {
    return null;
  }

  const isExpired = Date.now() - settingsCache.timestamp > SETTINGS_CACHE_TTL;

  if (isExpired) {
    settingsCache = null;
    return null;
  }

  return settingsCache;
};

const saveSettingsCache = (
  profile: SettingsProfile,
  summary: SettingsSummary
) => {
  settingsCache = {
    profile,
    summary,
    timestamp: Date.now(),
  };
};

const clearSettingsCache = () => {
  settingsCache = null;
};

const createInitialState = () => {
  const cache = getValidSettingsCache();

  return {
    cache,
    isLoading: !cache,
    profile: cache?.profile ?? EMPTY_PROFILE,
    summary: cache?.summary ?? EMPTY_SUMMARY,
  };
};

export default function SettingsScreen() {
  const { clearAuth } = useAuth();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  /**
   * Important:
   * Build initial state per component mount instead of using a module-level
   * `initialCache` constant. This prevents old user data from persisting
   * across logout/login cycles in the same app session.
   */
  const initialStateRef = useRef(createInitialState());
  const hasLoadedOnceRef = useRef(Boolean(initialStateRef.current.cache));
  const isLoggingOutRef = useRef(false);

  const theme = isDark
    ? {
        screenBg: '#0B1214',
        refreshBg: '#111A1D',
        refreshBorder: '#223136',
        refreshText: '#A8C0C4',
      }
    : {
        screenBg: '#F4F7F7',
        refreshBg: '#FFFFFFE6',
        refreshBorder: '#D8E2E3',
        refreshText: '#476067',
      };

  const [isLoading, setIsLoading] = useState(initialStateRef.current.isLoading);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [profile, setProfile] = useState<SettingsProfile>(
    initialStateRef.current.profile
  );

  const [summary, setSummary] = useState<SettingsSummary>(
    initialStateRef.current.summary
  );

  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [username, setUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const resetLocalSettingsState = useCallback(() => {
    clearSettingsCache();
    hasLoadedOnceRef.current = false;

    setErrorMessage(null);
    setProfile(EMPTY_PROFILE);
    setSummary(EMPTY_SUMMARY);

    setIsEditingUsername(false);
    setIsChangingPassword(false);

    setUsername('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');

    setIsSavingUsername(false);
    setIsSavingPassword(false);
    setIsRefreshing(false);
    setIsLoading(false);
  }, []);

  const applyCachedSettings = useCallback((cache: SettingsCache) => {
    if (isLoggingOutRef.current) {
      return;
    }

    setProfile(cache.profile);
    setSummary(cache.summary);
    setErrorMessage(null);
    setIsLoading(false);
    setIsRefreshing(false);
    hasLoadedOnceRef.current = true;
  }, []);

  const canSubmitUsername = useMemo(() => {
    const trimmed = username.trim();

    return (
      trimmed.length > 0 &&
      trimmed !== profile.username &&
      !isSavingUsername &&
      !isLoggingOutRef.current
    );
  }, [username, profile.username, isSavingUsername]);

  const canSubmitPassword = useMemo(() => {
    return (
      currentPassword.trim().length > 0 &&
      newPassword.trim().length > 0 &&
      confirmPassword.trim().length > 0 &&
      !isSavingPassword &&
      !isLoggingOutRef.current
    );
  }, [currentPassword, newPassword, confirmPassword, isSavingPassword]);

  const loadSettings = useCallback(
    async ({
      force = false,
      isRefresh = false,
      showLoader = true,
    }: {
      force?: boolean;
      isRefresh?: boolean;
      showLoader?: boolean;
    } = {}) => {
      if (isLoggingOutRef.current) {
        return;
      }

      const cached = getValidSettingsCache();

      if (!force && cached) {
        applyCachedSettings(cached);
        return;
      }

      try {
        if (isRefresh) {
          setIsRefreshing(true);
        } else if (showLoader) {
          setIsLoading(true);
        }

        setErrorMessage(null);

        const response = await apiRequest<AccountMeResponse>('/account/me', {
          method: 'GET',
        });

        if (isLoggingOutRef.current) {
          return;
        }

        const responseProfile = response?.data?.profile;
        const responseSummary = response?.data?.summary;

        if (!responseProfile || !responseSummary) {
          console.error('Invalid account summary response:', response);
          throw new Error('Unable to load your settings right now. Please try again.');
        }

        const nextProfile: SettingsProfile = {
          username:
            typeof responseProfile.username === 'string'
              ? responseProfile.username
              : '',
          email:
            typeof responseProfile.email === 'string'
              ? responseProfile.email
              : '',
        };

        const nextSummary: SettingsSummary = {
          totalRooms:
            typeof responseSummary.totalRooms === 'number'
              ? responseSummary.totalRooms
              : 0,
          totalDevices:
            typeof responseSummary.totalDevices === 'number'
              ? responseSummary.totalDevices
              : 0,
        };

        setProfile(nextProfile);
        setSummary(nextSummary);

        saveSettingsCache(nextProfile, nextSummary);
        hasLoadedOnceRef.current = true;
      } catch (error: any) {
        if (isApiRequestCancelledError(error) || isLoggingOutRef.current) {
          return;
        }

        console.error('Settings loading failed:', error);

        const message =
          error?.message ||
          'Unable to load your settings right now. Please try again.';

        // If we already have data on screen, avoid replacing the screen with an error state.
        if (!hasLoadedOnceRef.current) {
          setErrorMessage(message);
        }
      } finally {
        if (!isLoggingOutRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [applyCachedSettings]
  );

  useFocusEffect(
    useCallback(() => {
      if (isLoggingOutRef.current) {
        return;
      }

      const cached = getValidSettingsCache();

      if (cached) {
        applyCachedSettings(cached);
        return;
      }

      // If screen already loaded before, refresh silently in background
      // instead of showing the full loading state again.
      loadSettings({
        force: true,
        showLoader: !hasLoadedOnceRef.current,
      });
    }, [applyCachedSettings, loadSettings])
  );

  const performLogout = useCallback(async () => {
    if (isLoggingOutRef.current) {
      return;
    }

    isLoggingOutRef.current = true;

    try {
      /**
       * Clear everything on this screen immediately so no old user data
       * remains visible while logout/navigation is happening.
       */
      resetLocalSettingsState();

      await clearAuth();

      console.log('JWT removed and settings state cleared');
    } catch (error) {
      console.error('Logout failed:', error);
      isLoggingOutRef.current = false;

      Alert.alert('Logout failed', 'Unable to log out right now. Please try again.');

      /**
       * Recover screen data if logout fails and the user is still authenticated.
       */
      loadSettings({
        force: true,
        showLoader: true,
      });

      return;
    }
  }, [clearAuth, loadSettings, resetLocalSettingsState]);

  const handleLogout = useCallback(() => {
    if (isLoggingOutRef.current) {
      return;
    }

    Alert.alert(
      'Confirm logout',
      'Are you sure you want to log out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: () => {
            void performLogout();
          },
        },
      ]
    );
  }, [performLogout]);

  const handleOpenEditUsername = useCallback(() => {
    if (isLoggingOutRef.current) {
      return;
    }

    setUsername(profile.username);
    setIsEditingUsername(true);
  }, [profile.username]);

  const handleCancelEditUsername = useCallback(() => {
    setUsername('');
    setIsEditingUsername(false);
  }, []);

  const performSaveUsername = useCallback(async () => {
    try {
      const trimmedUsername = username.trim();

      if (!trimmedUsername) {
        Alert.alert('Invalid username', 'Please enter a valid username.');
        return;
      }

      setIsSavingUsername(true);

      const response = await apiRequest<UpdateProfileResponse>('/account/me', {
        method: 'PUT',
        body: JSON.stringify({
          data: {
            username: trimmedUsername,
          },
        }),
      });

      if (isLoggingOutRef.current) {
        return;
      }

      const updatedProfile = response?.data?.profile;

      if (!updatedProfile) {
        console.error('Invalid update profile response:', response);
        throw new Error('Unable to update your username right now.');
      }

      const nextProfile: SettingsProfile = {
        username:
          typeof updatedProfile.username === 'string'
            ? updatedProfile.username
            : profile.username,
        email: profile.email,
      };

      setProfile(nextProfile);

      // Keep cache in sync so returning to the screen does not show old data.
      saveSettingsCache(nextProfile, summary);

      setUsername('');
      setIsEditingUsername(false);

      Alert.alert('Success', 'Your username has been updated.');
    } catch (error: any) {
      if (isApiRequestCancelledError(error) || isLoggingOutRef.current) {
        return;
      }

      console.error('Username update failed:', error);
      Alert.alert(
        'Update failed',
        error?.message || 'Unable to update your username right now.'
      );
    } finally {
      if (!isLoggingOutRef.current) {
        setIsSavingUsername(false);
      }
    }
  }, [username, profile, summary]);

  const handleSaveUsername = useCallback(() => {
    const trimmedUsername = username.trim();

    if (!trimmedUsername) {
      Alert.alert('Invalid username', 'Please enter a valid username.');
      return;
    }

    Alert.alert(
      'Confirm username change',
      `Are you sure you want to change your username to "${trimmedUsername}"?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Yes, update',
          onPress: performSaveUsername,
        },
      ]
    );
  }, [performSaveUsername, username]);

  const handleOpenChangePassword = useCallback(() => {
    if (isLoggingOutRef.current) {
      return;
    }

    setIsChangingPassword(true);
  }, []);

  const handleCancelChangePassword = useCallback(() => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setIsChangingPassword(false);
  }, []);

  const performChangePassword = useCallback(async () => {
    try {
      if (newPassword !== confirmPassword) {
        Alert.alert(
          'Password mismatch',
          'New password and confirm password do not match.'
        );
        return;
      }

      setIsSavingPassword(true);

      const response = await apiRequest<ChangePasswordResponse>(
        '/account/change-password',
        {
          method: 'POST',
          body: JSON.stringify({
            data: {
              currentPassword,
              newPassword,
              confirmPassword,
            },
          }),
        }
      );

      if (isLoggingOutRef.current) {
        return;
      }

      if (!response?.data?.success) {
        console.error('Invalid change password response:', response);
        throw new Error('Unable to change your password right now.');
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setIsChangingPassword(false);

      Alert.alert('Success', 'Your password has been changed successfully.');
    } catch (error: any) {
      if (isApiRequestCancelledError(error) || isLoggingOutRef.current) {
        return;
      }

      console.error('Password change failed:', error);
      Alert.alert(
        'Change password failed',
        error?.message || 'Unable to change your password right now.'
      );
    } finally {
      if (!isLoggingOutRef.current) {
        setIsSavingPassword(false);
      }
    }
  }, [currentPassword, newPassword, confirmPassword]);

  const handleChangePassword = useCallback(() => {
    if (newPassword !== confirmPassword) {
      Alert.alert(
        'Password mismatch',
        'New password and confirm password do not match.'
      );
      return;
    }

    Alert.alert(
      'Confirm password change',
      'Are you sure you want to change your password?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Yes, change it',
          onPress: performChangePassword,
        },
      ]
    );
  }, [newPassword, confirmPassword, performChangePassword]);

  if (isLoading) {
    return (
      <SettingsState
        mode="loading"
        title="Loading settings..."
        description="Please wait a moment."
      />
    );
  }

  if (errorMessage) {
    return (
      <SettingsState
        mode="error"
        title={errorMessage}
        actionLabel="Try again"
        onActionPress={() =>
          loadSettings({
            force: true,
            showLoader: true,
          })
        }
        secondaryActionLabel="Logout"
        onSecondaryActionPress={handleLogout}
      />
    );
  }

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[
        styles.safeArea,
        {
          backgroundColor: theme.screenBg,
        },
      ]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.container,
          {
            backgroundColor: theme.screenBg,
          },
        ]}
      >
        <SettingsHeader />

        <AccountInfoCard
          profile={profile}
          isEditingUsername={isEditingUsername}
          username={username}
          onChangeUsername={setUsername}
          onOpenEditUsername={handleOpenEditUsername}
          onCancelEditUsername={handleCancelEditUsername}
          onSaveUsername={handleSaveUsername}
          canSubmitUsername={canSubmitUsername}
          isSavingUsername={isSavingUsername}
        />

        <SummaryCard
          totalRooms={summary.totalRooms}
          totalDevices={summary.totalDevices}
        />

        <SecurityCard
          isChangingPassword={isChangingPassword}
          currentPassword={currentPassword}
          newPassword={newPassword}
          confirmPassword={confirmPassword}
          onChangeCurrentPassword={setCurrentPassword}
          onChangeNewPassword={setNewPassword}
          onChangeConfirmPassword={setConfirmPassword}
          onOpenChangePassword={handleOpenChangePassword}
          onCancelChangePassword={handleCancelChangePassword}
          onSavePassword={handleChangePassword}
          canSubmitPassword={canSubmitPassword}
          isSavingPassword={isSavingPassword}
        />

        <LogoutCard onLogout={handleLogout} />

        {isRefreshing ? (
          <View
            style={[
              styles.refreshHintWrap,
              {
                backgroundColor: theme.refreshBg,
                borderColor: theme.refreshBorder,
              },
            ]}
          >
            <Text style={[styles.refreshHint, { color: theme.refreshText }]}>
              Syncing • Refreshing settings...
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingBottom: 120,
    gap: 16,
  },
  refreshHintWrap: {
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 4,
  },
  refreshHint: {
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});