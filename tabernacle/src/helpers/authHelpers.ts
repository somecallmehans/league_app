import { jwtDecode } from "jwt-decode";

type JwtPayload = {
  exp?: number;
  user_id?: number;
  is_superuser?: boolean;
  is_staff?: boolean;
  [key: string]: unknown;
};

const ACCESS_KEY = "access_token";
const REFRESH_KEY = "refresh_token";
const EXPIRY_SKEW_SECONDS = 30;

export const AUTH_CHANGE_EVENT = "league-auth-change";

export const getTokenRaw = () => localStorage.getItem(ACCESS_KEY);

const notifyAuthChange = () => {
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
};

export const decodeToken = (token: string | null | undefined): JwtPayload | null => {
  if (!token) return null;
  try {
    return jwtDecode(token);
  } catch {
    return null;
  }
};

export const isTokenExpired = (
  token: string | null | undefined,
  skewSeconds = EXPIRY_SKEW_SECONDS,
): boolean => {
  const decoded = decodeToken(token);
  if (!decoded?.exp) return true;
  return decoded.exp * 1000 <= Date.now() + skewSeconds * 1000;
};

const auth = {
  setToken: (access?: string, refresh?: string): void => {
    if (access && refresh) {
      localStorage.setItem(ACCESS_KEY, access);
      localStorage.setItem(REFRESH_KEY, refresh);
      notifyAuthChange();
    }
  },

  isSuperuser: (): boolean => {
    const token = getTokenRaw();
    if (!token || isTokenExpired(token, 0)) return false;
    return decodeToken(token)?.is_superuser === true;
  },

  getToken: (): JwtPayload | null => decodeToken(getTokenRaw()),

  getRefreshToken: (): string | undefined =>
    localStorage.getItem(REFRESH_KEY) || undefined,

  isAccessExpired: (): boolean => isTokenExpired(getTokenRaw()),

  isRefreshExpired: (): boolean => isTokenExpired(auth.getRefreshToken()),

  hasUsableSession: (): boolean => {
    const access = getTokenRaw();
    if (access && !isTokenExpired(access)) return true;
    const refresh = auth.getRefreshToken();
    return !!refresh && !isTokenExpired(refresh);
  },

  discardExpiredSession: (): void => {
    if (!auth.hasUsableSession() && (getTokenRaw() || auth.getRefreshToken())) {
      auth.removeToken();
    }
  },

  removeToken: (): void => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    notifyAuthChange();
  },
};

export default auth;
