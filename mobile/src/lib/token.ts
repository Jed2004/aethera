import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'auth_jwt';

/**
 * Save JWT securely
 */
export async function saveToken(token: string) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

/**
 * Retrieve JWT
 */
export async function getToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

/**
 * Remove JWT (logout later)
 */
export async function removeToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}
``