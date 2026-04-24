import { useState } from 'react';
import {
  TextInput,
  Text,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  View,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { signUp } from '@/lib/auth';
import { useAuth } from '@/context/AuthContext';

export default function RegisterScreen() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { setAuthToken } = useAuth();

  async function handleRegister() {
    const normalizedUsername = username.trim();
    const normalizedEmail = email.trim();

    if (!normalizedUsername || !normalizedEmail || !password) {
      setError('Please enter your username, email, and password.');
      return;
    }

    try {
      setError('');
      setIsSubmitting(true);

      const res = await signUp(normalizedUsername, normalizedEmail, password);
      await setAuthToken(res.jwt);

      // Route guard should redirect automatically after auth state updates.
    } catch (err: any) {
      setError(err?.message || 'Registration failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      className="flex-1 bg-[#F4F7F7] dark:bg-[#0B1214]"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          <View className="flex-1 justify-center px-5 pt-4 pb-8">
            <View className="w-full max-w-md self-center">
              {/* Header */}
              <View className="mb-6">
                <View className="self-start rounded-full border border-[#D8E2E3] bg-white/90 px-3 py-1.5 dark:border-[#223136] dark:bg-[#111A1D]">
                  <Text className="text-[20px] font-bold tracking-wider text-[#476067] dark:text-[#A8C0C4]">
                    AETHERA
                  </Text>
                </View>

                <Text className="mt-5 text-[34px] leading-[40px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
                  Create account
                </Text>

              </View>

              {/* Form Card */}
              <View className="rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-5 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]">
                {/* Username */}
                <View className="mb-4">
                  <Text className="mb-2 text-[13px] font-medium text-[#33464B] dark:text-[#B7C8CC]">
                    Username
                  </Text>
                  <TextInput
                    placeholder="Choose a username"
                    placeholderTextColor="#8EA0A5"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={username}
                    onChangeText={setUsername}
                    editable={!isSubmitting}
                    className="rounded-2xl border border-[#D6E0E2] bg-[#F8FBFB] px-4 py-4 text-[15px] text-[#0F1C20] dark:border-[#223136] dark:bg-[#0D1417] dark:text-[#F2F7F7]"
                  />
                </View>

                {/* Email */}
                <View className="mb-4">
                  <Text className="mb-2 text-[13px] font-medium text-[#33464B] dark:text-[#B7C8CC]">
                    Email
                  </Text>
                  <TextInput
                    placeholder="name@example.com"
                    placeholderTextColor="#8EA0A5"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    autoComplete="email"
                    textContentType="emailAddress"
                    value={email}
                    onChangeText={setEmail}
                    editable={!isSubmitting}
                    className="rounded-2xl border border-[#D6E0E2] bg-[#F8FBFB] px-4 py-4 text-[15px] text-[#0F1C20] dark:border-[#223136] dark:bg-[#0D1417] dark:text-[#F2F7F7]"
                  />
                </View>

                {/* Password */}
                <View className="mb-4">
                  <Text className="mb-2 text-[13px] font-medium text-[#33464B] dark:text-[#B7C8CC]">
                    Password
                  </Text>
                  <TextInput
                    placeholder="Create a secure password"
                    placeholderTextColor="#8EA0A5"
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="password"
                    textContentType="newPassword"
                    value={password}
                    onChangeText={setPassword}
                    editable={!isSubmitting}
                    onSubmitEditing={handleRegister}
                    className="rounded-2xl border border-[#D6E0E2] bg-[#F8FBFB] px-4 py-4 text-[15px] text-[#0F1C20] dark:border-[#223136] dark:bg-[#0D1417] dark:text-[#F2F7F7]"
                  />
                </View>

                {/* Status / helper */}
                <View className="mb-5 min-h-[22px] justify-center">
                  {error ? (
                    <View className="rounded-2xl border border-[#F0C7C7] bg-[#FFF5F5] px-3 py-2 dark:border-[#5A2B2B] dark:bg-[#2A1515]">
                      <Text className="text-[13px] font-medium text-[#A33A3A] dark:text-[#FFB4B4]">
                        Warning • {error}
                      </Text>
                    </View>
                  ) : (
                    <Text className="text-[13px] text-[#708388] dark:text-[#8FA4A9]">
                      Your account will be used for secure climate data access.
                    </Text>
                  )}
                </View>

                {/* Register button */}
                <Pressable
                  onPress={handleRegister}
                  disabled={isSubmitting}
                  className={`items-center justify-center rounded-2xl py-4 ${
                    isSubmitting
                      ? 'bg-[#78AEB6]'
                      : 'bg-[#1C7C8C] active:bg-[#166977]'
                  }`}
                >
                  {isSubmitting ? (
                    <View className="flex-row items-center">
                      <ActivityIndicator color="#FFFFFF" />
                      <Text className="ml-2 text-[15px] font-semibold text-white">
                        Creating account...
                      </Text>
                    </View>
                  ) : (
                    <Text className="text-[15px] font-semibold text-white">
                      Register
                    </Text>
                  )}
                </Pressable>

                {/* Login link */}
                <View className="mt-5 items-center">
                  <Link href="/login" asChild>
                    <Pressable disabled={isSubmitting} className="px-2 py-1">
                      <Text className="text-[14px] font-medium text-[#1C7C8C] dark:text-[#7FD6E3]">
                        Already have an account? Login
                      </Text>
                    </Pressable>
                  </Link>
                </View>
              </View>

            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}