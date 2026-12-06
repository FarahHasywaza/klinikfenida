/**
 * API client Klinik Fenida
 * Lokasi tujuan: frontend/src/lib/api-client.ts
 *
 * Backend Hono mengembalikan respons standar:
 *   { success: true, data: ... }
 *   { success: false, message: "..." }
 */

export type SessionUser = {
  id?: number;
  name?: string;
  username?: string;
  role?: string;
  doctorId?: number | null;
};

export type LoginSession = {
  token: string;
  user?: SessionUser;
};

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

const SESSION_KEY = "klinik-fenida-session";
const TOKEN_KEY = "klinik-fenida-token";
const USER_KEY = "klinik-fenida-user";

/**
 * NEXT_PUBLIC_API_URL boleh diisi salah satu:
 * http://localhost:8080
 * http://localhost:8080/api
 * http://localhost:8080/api/v1
 *
 * Jika tidak diisi, default ke http://localhost:8080/api/v1.
 */
function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  const rawBase = (configured || "http://localhost:8080").replace(/\/+$/, "");

  if (rawBase.endsWith("/api/v1")) return rawBase;
  if (rawBase.endsWith("/api")) return `${rawBase}/v1`;
  return `${rawBase}/api/v1`;
}

const API_BASE_URL = getApiBaseUrl();

function readStoredToken(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const directToken = window.localStorage.getItem(TOKEN_KEY);
    if (directToken) return directToken;

    // Mendukung sesi lama jika sebelumnya aplikasi menyimpan token
    // dengan salah satu nama key berikut.
    const legacyKeys = ["accessToken", "access_token", "authToken", "auth_token", "token"];
    for (const key of legacyKeys) {
      const value = window.localStorage.getItem(key);
      if (value) return value;
    }

    const rawSession = window.localStorage.getItem(SESSION_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as {
        token?: string;
        accessToken?: string;
        data?: { token?: string; accessToken?: string };
      };
      const token = parsed.token ?? parsed.accessToken ?? parsed.data?.token ?? parsed.data?.accessToken;
      if (token) return token;
    }
  } catch {
    // Storage dapat tidak tersedia pada mode privat atau pembatasan browser.
  }

  return null;
}

/** Simpan token dan data user setelah login berhasil. */
export function setSession(
  sessionOrToken: LoginSession | string,
  user?: SessionUser,
): void {
  if (typeof window === "undefined") return;

  const session: LoginSession = typeof sessionOrToken === "string"
    ? { token: sessionOrToken, user }
    : sessionOrToken;

  if (!session.token) {
    throw new Error("Token login tidak ditemukan.");
  }

  try {
    window.localStorage.setItem(TOKEN_KEY, session.token);
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    if (session.user) {
      window.localStorage.setItem(USER_KEY, JSON.stringify(session.user));
    } else {
      window.localStorage.removeItem(USER_KEY);
    }
  } catch {
    throw new Error("Browser tidak dapat menyimpan sesi login. Periksa pengaturan penyimpanan browser.");
  }
}

/** Hapus sesi lokal saat pengguna keluar atau sesi tidak berlaku. */
export function clearSession(): void {
  if (typeof window === "undefined") return;

  try {
    const keys = [
      SESSION_KEY,
      TOKEN_KEY,
      USER_KEY,
      "accessToken",
      "access_token",
      "authToken",
      "auth_token",
      "token",
    ];
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    // Tidak perlu melempar error ketika browser membatasi akses storage.
  }
}

export function getSession(): LoginSession | null {
  if (typeof window === "undefined") return null;

  const token = readStoredToken();
  if (!token) return null;

  try {
    const rawUser = window.localStorage.getItem(USER_KEY);
    const user = rawUser ? JSON.parse(rawUser) as SessionUser : undefined;
    return { token, user };
  } catch {
    return { token };
  }
}

function makeUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

function isBodyInit(body: unknown): body is BodyInit {
  if (typeof body === "string") return true;
  if (typeof FormData !== "undefined" && body instanceof FormData) return true;
  if (typeof Blob !== "undefined" && body instanceof Blob) return true;
  if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) return true;
  if (typeof ArrayBuffer !== "undefined" && body instanceof ArrayBuffer) return true;
  return false;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");

  const token = readStoredToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let body = init.body;
  if (body !== undefined && body !== null && !isBodyInit(body)) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(makeUrl(path), {
      ...init,
      body,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      "Tidak dapat terhubung ke server Klinik Fenida. Pastikan backend berjalan di http://localhost:8080.",
      0,
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  let payload: unknown = null;

  if (response.status !== 204) {
    if (contentType.includes("application/json")) {
      payload = await response.json().catch(() => null);
    } else {
      const text = await response.text().catch(() => "");
      payload = text ? { message: text } : null;
    }
  }

  if (!response.ok) {
    const message =
      typeof payload === "object" && payload !== null && "message" in payload
        ? String((payload as { message?: unknown }).message ?? `Permintaan gagal (${response.status}).`)
        : `Permintaan gagal (${response.status}).`;
    throw new ApiError(message, response.status, payload);
  }

  if (typeof payload === "object" && payload !== null && "success" in payload) {
    const envelope = payload as {
      success?: boolean;
      data?: unknown;
      message?: string;
    };

    if (envelope.success === false) {
      throw new ApiError(envelope.message || "Permintaan tidak berhasil.", response.status, payload);
    }

    const data = envelope.data;

    // Login backend mengembalikan { data: { token, user } }.
    // Simpan token otomatis agar permintaan berikutnya memakai Bearer token.
    if (
      typeof data === "object" &&
      data !== null &&
      "token" in data &&
      typeof (data as { token?: unknown }).token === "string"
    ) {
      const loginData = data as { token: string; user?: SessionUser };
      setSession({ token: loginData.token, user: loginData.user });
    }

    return data as T;
  }

  return payload as T;
}

/** GET: mengambil data dari backend. */
export function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  return request<T>(path, { ...options, method: "GET" });
}

/** POST: mengirim data baru ke backend. */
export function apiPost<T>(path: string, body?: unknown, options: RequestInit = {}): Promise<T> {
  return request<T>(path, { ...options, method: "POST", body: body as BodyInit | null | undefined });
}

/** PATCH: memperbarui data atau menjalankan aksi pengarsipan. */
export function apiPatch<T>(path: string, body?: unknown, options: RequestInit = {}): Promise<T> {
  return request<T>(path, { ...options, method: "PATCH", body: body as BodyInit | null | undefined });
}

/** DELETE: tersedia jika nanti ada endpoint penghapusan khusus. */
export function apiDelete<T>(path: string, options: RequestInit = {}): Promise<T> {
  return request<T>(path, { ...options, method: "DELETE" });
}

/** PUT: memperbarui seluruh resource jika diperlukan. */
export function apiPut<T>(path: string, body?: unknown, options: RequestInit = {}): Promise<T> {
  return request<T>(path, { ...options, method: "PUT", body: body as BodyInit | null | undefined });
}

/**
 * Rute dashboard berdasarkan role yang dipakai halaman login.
 * Sesuaikan hanya jika nama folder route dashboard di project berbeda.
 */
export type AppRole = "ADMIN" | "DOCTOR" | "MEDICAL_RECORDS" | "CLINIC_HEAD";

export const rolePaths: Record<AppRole, string> = {
  ADMIN: "/admin",
  DOCTOR: "/dokter",
  MEDICAL_RECORDS: "/rekam-medis",
  CLINIC_HEAD: "/kepala-klinik",
};

/**
 * Alias kompatibilitas untuk halaman login lama.
 * Halaman login mengimpor `saveSession`, sedangkan implementasi baru
 * menggunakan `setSession`. Keduanya melakukan penyimpanan sesi yang sama.
 */
export const saveSession = setSession;
