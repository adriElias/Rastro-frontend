import { createContext } from "react";
import type { AccountRole } from "@/auth/authTokenStore";

export interface AuthContextValue {
  /** Indicates an in-memory token is present; it is not server verification. */
  hasAccessToken: boolean;
  /** Unverified JWT role used only to tailor the client-side experience. */
  role?: AccountRole | null;
  /** JWT subject used only for account-specific interface decisions. */
  subject?: string | null;
  /** Opaque in-memory session generation used to invalidate account-scoped UI state. */
  sessionVersion?: number;
  setAccessToken: (token: string) => boolean;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
