import { getToken } from './token';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error('EXPO_PUBLIC_API_URL is not defined');
}

export class ApiRequestCancelledError extends Error {
  constructor(message = 'Request cancelled because the active session changed.') {
    super(message);
    this.name = 'ApiRequestCancelledError';
  }
}

export function isApiRequestCancelledError(
  error: unknown
): error is ApiRequestCancelledError {
  return (
    error instanceof ApiRequestCancelledError ||
    (error instanceof Error && error.name === 'ApiRequestCancelledError')
  );
}

function getUserFriendlyErrorMessage(status?: number) {
  if (status === 401) {
    return 'Your session has expired. Please sign in again.';
  }

  if (status === 403) {
    return 'You do not have permission to perform this action.';
  }

  if (status === 404) {
    return 'The requested resource could not be found.';
  }

  if (status && status >= 500) {
    return 'The server is currently unavailable. Please try again shortly.';
  }

  return 'Unable to complete the request right now. Please try again.';
}

function normalizeHeaders(headers?: HeadersInit): Record<string, string> {
  if (!headers) {
    return {};
  }

  if (headers instanceof Headers) {
    const normalized: Record<string, string> = {};

    headers.forEach((value, key) => {
      normalized[key] = value;
    });

    return normalized;
  }

  if (Array.isArray(headers)) {
    return headers.reduce<Record<string, string>>((acc, [key, value]) => {
      acc[key] = value;
      return acc;
    }, {});
  }

  return { ...(headers as Record<string, string>) };
}

function shouldSetJsonContentType(
  body: RequestInit['body'],
  headers: Record<string, string>
) {
  const hasExplicitContentType = Object.keys(headers).some(
    (key) => key.toLowerCase() === 'content-type'
  );

  return !hasExplicitContentType && !(body instanceof FormData);
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === 'AbortError';
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const { headers, ...restOptions } = options;
  const normalizedHeaders = normalizeHeaders(headers);
  const method = restOptions.method || 'GET';

  try {
    /**
     * Capture the token used for this specific request.
     * If the token changes before the response is processed
     * (logout/login as another user), this response is discarded.
     */
    const requestToken = await getToken();

    const res = await fetch(`${API_URL}${endpoint}`, {
      ...restOptions,
      headers: {
        ...(shouldSetJsonContentType(restOptions.body, normalizedHeaders)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(requestToken ? { Authorization: `Bearer ${requestToken}` } : {}),
        ...normalizedHeaders,
      },
    });

    let data: any = null;
    const rawText = await res.text();

    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = rawText;
      }
    }

    /**
     * Re-check the latest token after the response returns.
     * If the session changed while this request was in flight,
     * never allow stale user data to continue upward.
     */
    const latestToken = await getToken();

    if ((requestToken ?? null) !== (latestToken ?? null)) {
      console.warn('Discarded stale API response because auth session changed:', {
        endpoint,
        method,
      });

      throw new ApiRequestCancelledError();
    }

    if (!res.ok) {
      console.error('API request failed:', {
        endpoint,
        method,
        status: res.status,
        response: data,
      });

      throw new Error(getUserFriendlyErrorMessage(res.status));
    }

    return data as T;
  } catch (error: any) {
    if (isAbortError(error) || isApiRequestCancelledError(error)) {
      console.warn('API request cancelled:', {
        endpoint,
        method,
        message: error?.message,
      });

      throw error instanceof Error
        ? error
        : new ApiRequestCancelledError();
    }

    console.error('apiRequest error:', {
      endpoint,
      method,
      message: error?.message,
      rawError: error,
    });

    // Do not leak raw technical errors upward
    throw new Error(
      error?.message || 'Unable to complete the request right now. Please try again.'
    );
  }
}