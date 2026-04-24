import { Redirect } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';

export default function Index() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50 px-6 dark:bg-slate-950">
        <View className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <View className="mb-5 h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 dark:bg-sky-500/15">
            <Ionicons
              name="cloud-outline"
              size={26}
              color="#0ea5e9"
            />
          </View>

          <Text className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Preparing your dashboard
          </Text>

          <Text className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
            Checking your session and loading the latest temperature and humidity
            data…
          </Text>

          <View className="mt-5 flex-row items-center">
            <ActivityIndicator size="small" color="#0ea5e9" />
            <Text className="ml-3 text-sm font-medium text-sky-600 dark:text-sky-400">
              Secure sync in progress
            </Text>
          </View>

          <View className="mt-5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <View className="h-full w-2/5 rounded-full bg-sky-500" />
          </View>
        </View>
      </View>
    );
  }

  return <Redirect href={isAuthenticated ? '/home' : '/login'} />;
}