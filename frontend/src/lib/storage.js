import { useSyncExternalStore } from "react";

const USER_AUTH_KEY = "valmedls_user_auth_v1";
const listeners = new Set();

const cache = {
  authRaw: undefined,
  authVal: null,
};

function notify() {
  for (const fn of listeners) fn();
}

export function subscribeStorage(callback) {
  listeners.add(callback);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", callback);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", callback);
    }
  };
}

export function loadUserAuth() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_AUTH_KEY);
    if (raw === cache.authRaw) return cache.authVal;
    cache.authRaw = raw;
    if (!raw) {
      cache.authVal = null;
      return null;
    }
    const parsed = JSON.parse(raw);
    const valid = Boolean(
      parsed &&
        typeof parsed === "object" &&
        typeof parsed.accessToken === "string" &&
        parsed.accessToken.length > 10 &&
        parsed.user &&
        typeof parsed.user.email === "string"
    );
    cache.authVal = valid ? parsed : null;
    return cache.authVal;
  } catch {
    return null;
  }
}

export function saveUserAuth(authObj) {
  if (typeof window === "undefined") return;
  if (!authObj) {
    try {
      window.localStorage.removeItem(USER_AUTH_KEY);
    } catch {
      // ignore
    }
    cache.authRaw = null;
    cache.authVal = null;
    notify();
    return;
  }
  try {
    const serialized = JSON.stringify(authObj);
    window.localStorage.setItem(USER_AUTH_KEY, serialized);
    cache.authRaw = serialized;
    cache.authVal = authObj;
    notify();
  } catch {
    // ignore storage quota errors
  }
}

export function useStoredUserAuth() {
  return useSyncExternalStore(subscribeStorage, loadUserAuth, () => null);
}
