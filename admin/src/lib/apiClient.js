/**
 * VALMEDLS Admin Web — RESTful API Client (Pure JavaScript)
 * Runs on Origin http://localhost:3001; backend enforces AdminOriginGuard
 * without requiring an admin login form.
 */

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api"
).replace(/\/+$/, "");

export const USER_APP_URL = (
  process.env.NEXT_PUBLIC_USER_APP_URL || "http://localhost:3000"
).replace(/\/+$/, "");

export class AdminApiError extends Error {
  constructor(message, { status = 0, isNetworkError = false } = {}) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

function extractMessage(payload, fallback) {
  if (!payload) return fallback;
  if (typeof payload.message === "string" && payload.message.trim()) return payload.message;
  if (Array.isArray(payload.message) && payload.message.length > 0) {
    return payload.message.join(" ");
  }
  return fallback;
}

async function adminFetch(path, { method = "GET", body = undefined, timeoutMs = 15000 } = {}) {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = { Accept: "application/json" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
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
    throw new AdminApiError(
      err?.name === "AbortError"
        ? "Permintaan ke API backend VALMEDLS melebihi batas waktu."
        : "Backend API (http://localhost:4000/api) tidak dapat dijangkau. Pastikan server NestJS aktif.",
      { status: 0, isNetworkError: true }
    );
  }

  clearTimeout(timer);

  let data = null;
  if ((response.headers.get("content-type") || "").includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new AdminApiError(
      extractMessage(data, `Permintaan API gagal dengan status HTTP ${response.status}.`),
      { status: response.status, isNetworkError: false }
    );
  }

  return data;
}

export function fetchProfilesApi() {
  return adminFetch("/profiles");
}

export function updateProfileApi(idOrCode, payload) {
  return adminFetch(`/profiles/${encodeURIComponent(idOrCode)}`, {
    method: "PATCH",
    body: payload,
  });
}

export function fetchRulesApi() {
  return adminFetch("/rules");
}

export function createRuleApi(payload) {
  return adminFetch("/rules", {
    method: "POST",
    body: payload,
  });
}

export function updateRuleApi(id, payload) {
  return adminFetch(`/rules/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: payload,
  });
}

export function deleteRuleApi(id) {
  return adminFetch(`/rules/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function resetRulesSeedApi() {
  return adminFetch("/rules/reset-seed", {
    method: "POST",
    timeoutMs: 20000,
  });
}
