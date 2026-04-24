import React, { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

type LogoutCardProps = {
  onLogout: () => void;
};

const LogoutCard = memo(function LogoutCard({ onLogout }: LogoutCardProps) {
  return (
    <View className="rounded-[28px] border border-[#DCE5E7] bg-white px-5 py-5 shadow-sm dark:border-[#1E2A2E] dark:bg-[#10181B]">
      <Text className="text-[18px] font-semibold tracking-tight text-[#0F1C20] dark:text-[#F2F7F7]">
        Account
      </Text>

      <Pressable
        onPress={onLogout}
        className="mt-5 items-center justify-center rounded-2xl border border-[#F0C7C7] bg-[#FFF5F5] py-4 active:bg-[#FDEBEC] dark:border-[#5A2B2B] dark:bg-[#2A1515] dark:active:bg-[#351B1B]"
      >
        <Text className="text-[15px] font-semibold text-[#A33A3A] dark:text-[#FFB4B4]">
          Logout
        </Text>
      </Pressable>
    </View>
  );
});

export default LogoutCard;