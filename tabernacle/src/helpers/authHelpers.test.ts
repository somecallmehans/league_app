import { afterEach, describe, expect, it } from "vitest";

import auth, {
  decodeToken,
  getTokenRaw,
  isTokenExpired,
} from "./authHelpers";

function encode(payload: Record<string, unknown>) {
  return btoa(JSON.stringify(payload))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function makeJwt(payload: Record<string, unknown>) {
  return `${encode({ alg: "none", typ: "JWT" })}.${encode(payload)}.sig`;
}

afterEach(() => {
  localStorage.clear();
});

describe("authHelpers", () => {
  it("treats malformed tokens as expired", () => {
    expect(isTokenExpired("not-a-jwt")).toBe(true);
    expect(decodeToken("not-a-jwt")).toBeNull();
  });

  it("detects expired access tokens with skew", () => {
    const expired = makeJwt({ exp: Math.floor(Date.now() / 1000) - 5 });
    const fresh = makeJwt({ exp: Math.floor(Date.now() / 1000) + 3600 });

    expect(isTokenExpired(expired)).toBe(true);
    expect(isTokenExpired(fresh)).toBe(false);
  });

  it("keeps a session usable when only the refresh token is valid", () => {
    const expiredAccess = makeJwt({ exp: Math.floor(Date.now() / 1000) - 10 });
    const validRefresh = makeJwt({ exp: Math.floor(Date.now() / 1000) + 3600 });

    auth.setToken(expiredAccess, validRefresh);

    expect(auth.hasUsableSession()).toBe(true);
    expect(auth.isAccessExpired()).toBe(true);
  });

  it("discards a session when both tokens are expired", () => {
    const expired = makeJwt({ exp: Math.floor(Date.now() / 1000) - 10 });
    auth.setToken(expired, expired);

    auth.discardExpiredSession();

    expect(getTokenRaw()).toBeNull();
    expect(auth.hasUsableSession()).toBe(false);
  });
});
