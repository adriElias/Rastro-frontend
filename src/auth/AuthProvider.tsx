import {
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AuthContext } from "@/auth/AuthContext";
import {
  clearAccessToken,
  getAccessToken,
  getAccessTokenVersion,
  initializeAccessToken,
  setAccessToken,
  subscribeToAccessToken,
} from "@/auth/authTokenStore";

export function AuthProvider({ children }: { children: ReactNode }) {
  const initializedRef = useRef(false);
  const getInitializedToken = () => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      initializeAccessToken();
    }
    return getAccessToken();
  };
  const accessToken = useSyncExternalStore(
    subscribeToAccessToken,
    getInitializedToken,
    () => null,
  );
  const sessionVersion = useSyncExternalStore(
    subscribeToAccessToken,
    getAccessTokenVersion,
    () => 0,
  );

  const value = useMemo(
    () => ({
      hasAccessToken: accessToken !== null,
      sessionVersion,
      setAccessToken,
      logout: clearAccessToken,
    }),
    [accessToken, sessionVersion],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
