import { apiRequest } from './api';

type AuthUser = {
  id: number;
  username: string;
  email: string;
};

type AuthResponse = {
  jwt: string;
  user: AuthUser;
};

/**
 * Register a new user
 */
export async function signUp(
  username: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  return apiRequest('/auth/local/register', {
    method: 'POST',
    body: JSON.stringify({
      username: username.trim(),
      email: email.trim(),
      password,
    }),
  });
}

/**
 * Login an existing user
 */
export async function login(
  identifier: string,
  password: string
): Promise<AuthResponse> {
  return apiRequest('/auth/local', {
    method: 'POST',
    body: JSON.stringify({
      identifier: identifier.trim(), // email or username
      password,
    }),
  });
}
