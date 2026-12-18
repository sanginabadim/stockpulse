export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem("stockpulse-token");
  } catch {
    return null;
  }
}

export function getStoredUser(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem("stockpulse-user");
  } catch {
    return null;
  }
}

export function clearAuthStorage() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("stockpulse-token");
    localStorage.removeItem("stockpulse-user");
  } catch {
    // ignore storage errors
  }
}

export function authHeaders(extra?: Record<string, string>): HeadersInit {
  const token = getStoredToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Token ${token}` } : {}),
    ...extra,
  };
}