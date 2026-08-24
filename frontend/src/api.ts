import { storage } from "@/src/utils/storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;
export const API = `${BASE}/api`;
export const TOKEN_KEY = "arkwork_session_token";

let memToken: string | null = null;

export function setToken(token: string | null) {
  memToken = token;
}

export async function getToken(): Promise<string | null> {
  if (memToken) return memToken;
  const t = await storage.secureGet<string>(TOKEN_KEY, "");
  memToken = t || null;
  return memToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, { ...options, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail = (data && (data.detail || data.message)) || `Request failed (${res.status})`;
    throw new Error(typeof detail === "string" ? detail : "Request failed");
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: any) =>
    request<T>(path, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
};

export function fileUrl(path: string, token: string | null): string {
  return `${API}/files/${path}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
}

// Multipart upload of a before/after job photo. Handles web vs native body shapes.
export async function uploadJobPhoto(
  jobId: string,
  phase: "before" | "after",
  asset: { uri: string; name?: string; mimeType?: string }
): Promise<any> {
  const { Platform } = require("react-native");
  const token = await getToken();
  const name = asset.name || `photo_${Date.now()}.jpg`;
  const type = asset.mimeType || "image/jpeg";

  const form = new FormData();
  form.append("phase", phase);
  if (Platform.OS === "web") {
    const blob = await (await fetch(asset.uri)).blob();
    form.append("file", blob, name);
  } else {
    form.append("file", { uri: asset.uri, name, type } as any);
  }

  const res = await fetch(`${API}/jobs/${jobId}/photos`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail = (data && data.detail) || `Upload failed (${res.status})`;
    throw new Error(typeof detail === "string" ? detail : "Upload failed");
  }
  return data;
}
