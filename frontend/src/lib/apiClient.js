/**
 * VALMEDLS User Web — RESTful API Client (Pure JavaScript)
 * Connects to NestJS Backend (http://localhost:4000/api) with Bearer JWT for
 * authenticated user sessions & private rolling-10 history.
 */

import { loadUserAuth, saveUserAuth } from "./storage";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api"
).replace(/\/+$/, "");

export class ApiClientError extends Error {
  constructor(
    message,
    { status = 0, code = null, isNetworkError = false, isAuthExpired = false, details = null } = {}
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.isNetworkError = isNetworkError;
    this.isAuthExpired = isAuthExpired;
    this.details = details;
  }
}

function extractErrorMessage(payload, fallback) {
  if (!payload) return fallback;
  if (typeof payload.message === "string" && payload.message.trim()) {
    return payload.message;
  }
  if (Array.isArray(payload.message) && payload.message.length > 0) {
    return payload.message.join(" ");
  }
  if (typeof payload.error === "string" && payload.error.trim()) {
    return payload.error;
  }
  return fallback;
}

export async function apiRequest(
  path,
  { method = "GET", body = undefined, auth = false, token = null, timeoutMs = 12000 } = {}
) {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    Accept: "application/json",
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth || token) {
    const activeToken = token || loadUserAuth()?.accessToken;
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (err) {
    clearTimeout(timer);
    const isAbort = err && err.name === "AbortError";
    throw new ApiClientError(
      isAbort
        ? "Koneksi ke API backend VALMEDLS melebihi batas waktu (timeout)."
        : "API backend VALMEDLS tidak dapat dijangkau. Pastikan server NestJS berjalan di port 4000.",
      { status: 0, isNetworkError: true }
    );
  }

  clearTimeout(timer);

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && (auth || token)) {
      saveUserAuth(null);
      throw new ApiClientError(
        "Sesi login Anda telah berakhir. Silakan masuk kembali.",
        { status: 401, isAuthExpired: true, details: data }
      );
    }
    const msg = extractErrorMessage(
      data,
      `Permintaan API gagal dengan status HTTP ${response.status}.`
    );
    throw new ApiClientError(msg, {
      status: response.status,
      code: data?.code || null,
      isNetworkError: false,
      details: data,
    });
  }

  return data;
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "" && v !== "ALL") {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

/* --- Auth --- */
export function fetchAuthConfigApi() {
  return apiRequest("/auth/config", { method: "GET" });
}

export function loginUserApi({ email, password }) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function registerUserApi({ name, email, password }) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: { name, email, password },
  });
}

export function googleLoginApi({ credential }) {
  return apiRequest("/auth/google", {
    method: "POST",
    body: { credential },
  });
}

export function fetchAuthMeApi(token = null) {
  return apiRequest("/auth/me", {
    method: "GET",
    auth: true,
    token,
  });
}

/* --- Public Knowledge Base (Read-Only for User Web) --- */
export function fetchProfilesApi() {
  return apiRequest("/profiles", { method: "GET" });
}

export function fetchRulesApi(params = {}) {
  return apiRequest(`/rules${buildQuery(params)}`, { method: "GET" });
}

/* --- Authenticated User Private History (Rolling Limit 10) --- */
export function fetchSessionsApi(params = {}) {
  return apiRequest(`/sessions${buildQuery(params)}`, {
    method: "GET",
    auth: true,
  });
}

export function fetchSessionByIdApi(id) {
  return apiRequest(`/sessions/${encodeURIComponent(id)}`, {
    method: "GET",
    auth: true,
  });
}

export function createSessionApi(sessionPayload) {
  return apiRequest("/sessions", {
    method: "POST",
    body: sessionPayload,
    auth: true,
    timeoutMs: 20000,
  });
}
