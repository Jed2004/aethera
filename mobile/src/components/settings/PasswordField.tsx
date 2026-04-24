import React, { memo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';

type PasswordFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
};

const PasswordField = memo(function PasswordField({
  label,
  value,
  onChangeText,
  placeholder,
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const theme = isDark
    ? {
        label: '#B7C8CC',
        inputBg: '#0D1417',
        inputBorder: '#223136',
        inputBorderFocused: '#4A7A82',
        inputText: '#F2F7F7',
        placeholder: '#7E9499',
        toggleText: '#7FD6E3',
      }
    : {
        label: '#33464B',
        inputBg: '#F8FBFB',
        inputBorder: '#D6E0E2',
        inputBorderFocused: '#78AEB6',
        inputText: '#0F1C20',
        placeholder: '#8EA0A5',
        toggleText: '#1C7C8C',
      };

  return (
    <View style={styles.wrapper}>
      <View style={styles.labelRow}>
        <Text style={[styles.inputLabel, { color: theme.label }]}>{label}</Text>
      </View>

      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: theme.inputBg,
            borderColor: isFocused
              ? theme.inputBorderFocused
              : theme.inputBorder,
          },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.placeholder}
          style={[styles.input, { color: theme.inputText }]}
          secureTextEntry={!isVisible}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          returnKeyType="done"
        />

        <Pressable
          onPress={() => setIsVisible((prev) => !prev)}
          accessibilityRole="button"
          accessibilityLabel={`${isVisible ? 'Hide' : 'Show'} ${label}`}
          hitSlop={8}
          style={({ pressed }) => [
            styles.toggleButton,
            {
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Text style={[styles.toggleButtonText, { color: theme.toggleText }]}>
            {isVisible ? 'Hide' : 'Show'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
});

export default PasswordField;

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 12,
  },
  labelRow: {
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  inputLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  inputWrap: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 18,
    paddingLeft: 16,
    paddingRight: 16,
  },
  input: {
    flex: 1,
    paddingVertical: 16,
    paddingRight: 12,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '400',
  },
  toggleButton: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingLeft: 8,
    paddingVertical: 8,
  },
  toggleButtonText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
});
