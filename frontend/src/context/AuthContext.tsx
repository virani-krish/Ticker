import React, { createContext, useContext, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/auth.api';
import { User } from '@/types';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (payload: { email: string; password: string }) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    timezone?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  updateSettings: (
    payload: Partial<Pick<User, 'name' | 'timezone' | 'theme' | 'pushNotificationsEnabled'>>
  ) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { setTheme } = useTheme();

  const { data: user, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: authApi.me,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (user?.theme) {
      setTheme(user.theme);
    }
  }, [user?.theme, setTheme]);

  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (u) => {
      queryClient.setQueryData(['auth', 'me'], u);
    },
  });

  const registerMutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: (u) => {
      queryClient.setQueryData(['auth', 'me'], u);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(['auth', 'me'], null);
    },
  });

  const settingsMutation = useMutation({
    mutationFn: authApi.updateSettings,
    onSuccess: (u) => {
      queryClient.setQueryData(['auth', 'me'], u);
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        login: loginMutation.mutateAsync,
        register: registerMutation.mutateAsync,
        logout: logoutMutation.mutateAsync,
        updateSettings: settingsMutation.mutateAsync,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
