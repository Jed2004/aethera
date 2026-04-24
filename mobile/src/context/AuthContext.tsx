import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { getToken, saveToken, removeToken } from '@/lib/token';

type AuthContextType = {
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuthToken: (token: string) => Promise<void>;
  clearAuth: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  /**
   * Prevent stale async operations from overwriting newer auth state.
   *
   * Example problem this solves:
   * 1. app starts restoring token
   * 2. user logs out before restore finishes
   * 3. restore resolves late and sets the old token back into state
   */
  const authActionIdRef = useRef(0);

  useEffect(() => {
    let isActive = true;
    const currentActionId = ++authActionIdRef.current;

    async function restore() {
      try {
        const storedToken = await getToken();

        if (!isActive || authActionIdRef.current !== currentActionId) {
          return;
        }

        setToken(storedToken);
      } catch (error) {
        console.error('Failed to restore auth token:', error);

        if (!isActive || authActionIdRef.current !== currentActionId) {
          return;
        }

        setToken(null);
      } finally {
        if (!isActive || authActionIdRef.current !== currentActionId) {
          return;
        }

        setIsLoading(false);
      }
    }

    restore();

    return () => {
      isActive = false;
    };
  }, []);

  const setAuthToken = useCallback(async (newToken: string) => {
    const currentActionId = ++authActionIdRef.current;
    setIsLoading(true);

    try {
      await saveToken(newToken);

      if (authActionIdRef.current !== currentActionId) {
        return;
      }

      setToken(newToken);
    } catch (error) {
      console.error('Failed to save auth token:', error);
      throw error;
    } finally {
      if (authActionIdRef.current === currentActionId) {
        setIsLoading(false);
      }
    }
  }, []);

  const clearAuth = useCallback(async () => {
    const currentActionId = ++authActionIdRef.current;
    setIsLoading(true);

    try {
      await removeToken();

      if (authActionIdRef.current !== currentActionId) {
        return;
      }

      setToken(null);
    } catch (error) {
      console.error('Failed to clear auth token:', error);
      throw error;
    } finally {
      if (authActionIdRef.current === currentActionId) {
        setIsLoading(false);
      }
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        isAuthenticated: Boolean(token),
        isLoading,
        setAuthToken,
        clearAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return ctx;
}
