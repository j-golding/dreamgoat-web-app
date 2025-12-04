import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, FamilyGroup, AuthState } from '../types/auth';

interface AuthStore extends AuthState {
  setUser: (user: User | null) => void;
  setFamilyGroup: (familyGroup: FamilyGroup | null) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  signOut: () => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      familyGroup: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      setUser: (user) =>
        set({
          user,
          isAuthenticated: !!user,
          error: null,
        }),

      setFamilyGroup: (familyGroup) =>
        set({ familyGroup }),

      setLoading: (isLoading) =>
        set({ isLoading }),

      setError: (error) =>
        set({ error }),

      signOut: () =>
        set({
          user: null,
          familyGroup: null,
          isAuthenticated: false,
          error: null,
        }),
    }),
    {
      name: 'dreamgoat-auth-storage',
      partialize: (state) => ({
        user: state.user,
        familyGroup: state.familyGroup,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
