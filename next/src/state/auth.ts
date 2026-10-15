import { createContext, useContext } from 'react';

export type AuthResult = { error?: string; message?: string };
export type AuthValue = {
  authenticated: boolean;
  loading: boolean;
  email: string | null;
  isDemo: boolean;
  backendConnected: boolean;
  signInDemo: () => void;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string, storeName: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
};
export const AuthContext = createContext<AuthValue | null>(null);
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('useAuth must be used inside AuthContext'); return value; }
