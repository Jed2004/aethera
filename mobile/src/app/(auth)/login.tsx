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
import { login } from '@/lib/auth';
import { useAuth } from '@/context/AuthContext';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { setAuthToken } = useAuth();

  async function handleLogin() {
    const normalizedEmail = email.trim();

    if (!normalizedEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }

    try {
      setError('');
      setIsSubmitting(true);

      const res = await login(normalizedEmail, password);

      console.log('JWT:', res.jwt);
      console.log(`Authorization: Bearer ${res.jwt}`);

      await setAuthToken(res.jwt);
    } catch (err: any) {
      setError(err?.message || 'Login failed. Please try again.');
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
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-1 px-5 pt-4 pb-8 justify-center">
            <View className="w-full max-w-md self-center">
              {/* Header */}
              <View className="mb-6">
                <View className="self-start rounded-full border border-[#D8E2E3] bg-white/90 px-4 py-2 dark:border-[#223136] dark:bg-[#111A1D]">
                  <Text className="text-[20px] font-bold tracking-wider text-[#476067] dark:text-[#A8C0C4]">
                    AETHERA
                  </Text>
                </View>

                <Text className="mt-5 text-[34px] leading-[40px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
                  Welcome back
                </Text>

                <Text className="mt-2 text-[15px] leading-6 text-[#5E7278] dark:text-[#9CB0B5]">
                  Sign in to monitor temperature, humidity, and room conditions.
                </Text>
              </View>

              {/* Login Card */}
              <View className="rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-5 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]">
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
                    returnKeyType="next"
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
                    placeholder="Enter your password"
                    placeholderTextColor="#8EA0A5"
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="password"
                    textContentType="password"
                    returnKeyType="done"
                    value={password}
                    onChangeText={setPassword}
                    editable={!isSubmitting}
                    onSubmitEditing={handleLogin}
                    className="rounded-2xl border border-[#D6E0E2] bg-[#F8FBFB] px-4 py-4 text-[15px] text-[#0F1C20] dark:border-[#223136] dark:bg-[#0D1417] dark:text-[#F2F7F7]"
                  />
                </View>

                {/* Helper / status message */}
                <View className="mb-5 min-h-[22px] justify-center">
                  {error ? (
                    <View className="rounded-2xl border border-[#F0C7C7] bg-[#FFF5F5] px-3 py-2 dark:border-[#5A2B2B] dark:bg-[#2A1515]">
                      <Text className="text-[13px] font-medium text-[#A33A3A] dark:text-[#FFB4B4]">
                        Warning • {error}
                      </Text>
                    </View>
                  ) : (
                    <Text className="text-[13px] text-[#708388] dark:text-[#8FA4A9]">
                      Secure sign-in for climate monitoring access.
                    </Text>
                  )}
                </View>

                {/* Login button */}
                <Pressable
                  onPress={handleLogin}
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
                        Syncing access...
                      </Text>
                    </View>
                  ) : (
                    <Text className="text-[15px] font-semibold text-white">
                      Login
                    </Text>
                  )}
                </Pressable>

                {/* Register link */}
                <View className="mt-5 items-center">
                  <Link href="/register" asChild>
                    <Pressable disabled={isSubmitting} className="px-2 py-1">
                      <Text className="text-[14px] font-medium text-[#1C7C8C] dark:text-[#7FD6E3]">
                        Don&apos;t have an account? Register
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