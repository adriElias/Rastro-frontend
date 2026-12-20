import { createContext } from "react";

export interface AuthContextValue {
  /** Indicates an in-memory token is present; it is not server verification. */
  hasAccessToken: boolean;
  /** Opaque in-memory session generation used to invalidate account-scoped UI state. */
  sessionVersion?: number;
  setAccessToken: (token: string) => boolean;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
