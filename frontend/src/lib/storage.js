import { useSyncExternalStore } from "react";
import { INITIAL_RULES, INITIAL_SESSIONS, SOFTWARE_PROFILES } from "@/mock/mockData";

const RULES_KEY = "valmedls_rules_v1";
const SESSIONS_KEY = "valmedls_sessions_v1";
const PROFILES_KEY = "valmedls_profiles_v1";
const ADMIN_AUTH_KEY = "valmedls_admin_auth_v1";

const listeners = new Set();

// Cached client snapshots so useSyncExternalStore gets referentially stable values
const cache = {
  rulesRaw: undefined,
  rulesVal: INITIAL_RULES,
  profilesRaw: undefined,
  profilesVal: SOFTWARE_PROFILES,
  sessionsRaw: undefined,
  sessionsVal: INITIAL_SESSIONS,
  adminRaw: undefined,
  adminVal: null,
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

function readCached(key, rawField, valField, fallback, validator) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === cache[rawField]) {
      return cache[valField];
    }
    cache[rawField] = raw;
    if (!raw) {
      cache[valField] = fallback;
      return fallback;
    }
    const parsed = JSON.parse(raw);
    cache[valField] = validator(parsed) ? parsed : fallback;
    return cache[valField];
  } catch {
    return fallback;
  }
}

function safeWrite(key, rawField, valField, value) {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(value);
    window.localStorage.setItem(key, serialized);
    cache[rawField] = serialized;
    cache[valField] = value;
    notify();
  } catch {
    // Ignore storage quota errors in Tahap 1 mock persistence
  }
}

export function loadRules() {
  return readCached(
    RULES_KEY,
    "rulesRaw",
    "rulesVal",
    INITIAL_RULES,
    (v) => Array.isArray(v) && v.length > 0
  );
}

export function saveRules(rules) {
  safeWrite(RULES_KEY, "rulesRaw", "rulesVal", rules);
}

export function resetRulesToSeed() {
  safeWrite(RULES_KEY, "rulesRaw", "rulesVal", INITIAL_RULES);
  return INITIAL_RULES;
}

export function loadProfiles() {
  return readCached(
    PROFILES_KEY,
    "profilesRaw",
    "profilesVal",
    SOFTWARE_PROFILES,
    (v) => Array.isArray(v) && v.length === 4
  );
}

export function saveProfiles(profiles) {
  safeWrite(PROFILES_KEY, "profilesRaw", "profilesVal", profiles);
}

export function loadSessions() {
  return readCached(
    SESSIONS_KEY,
    "sessionsRaw",
    "sessionsVal",
    INITIAL_SESSIONS,
    (v) => Array.isArray(v) && v.length > 0
  );
}

export function prependSession(newSession) {
  const current = loadSessions();
  const next = [newSession, ...current.filter((s) => s.id !== newSession.id)].slice(0, 40);
  safeWrite(SESSIONS_KEY, "sessionsRaw", "sessionsVal", next);
  return next;
}

export function getSessionById(id) {
  const sessions = loadSessions();
  return sessions.find((s) => s.id === id) || null;
}

export function loadAdminSession() {
  return readCached(
    ADMIN_AUTH_KEY,
    "adminRaw",
    "adminVal",
    null,
    (v) => Boolean(v && typeof v === "object" && v.email)
  );
}

export function saveAdminSession(adminObj) {
  if (typeof window === "undefined") return;
  if (!adminObj) {
    window.localStorage.removeItem(ADMIN_AUTH_KEY);
    cache.adminRaw = null;
    cache.adminVal = null;
    notify();
    return;
  }
  safeWrite(ADMIN_AUTH_KEY, "adminRaw", "adminVal", adminObj);
}

// React 19 SSR-safe hooks backed by useSyncExternalStore
export function useStoredRules() {
  return useSyncExternalStore(subscribeStorage, loadRules, () => INITIAL_RULES);
}

export function useStoredProfiles() {
  return useSyncExternalStore(subscribeStorage, loadProfiles, () => SOFTWARE_PROFILES);
}

export function useStoredSessions() {
  return useSyncExternalStore(subscribeStorage, loadSessions, () => INITIAL_SESSIONS);
}

export function useStoredAdminSession() {
  return useSyncExternalStore(subscribeStorage, loadAdminSession, () => null);
}
