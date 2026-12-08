import { supabase } from "./supabase";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:3001";

// Returns the signed-in user's access token, or null for guests.
export async function getAccessToken() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    console.warn("Could not read Supabase session:", error.message);
    return null;
  }

  return data?.session?.access_token ?? null;
}

// fetch() against the MusicVault backend, adding the bearer token if given.
export function apiFetch(path, { token, headers = {}, ...options } = {}) {
  return fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: token
      ? { ...headers, Authorization: `Bearer ${token}` }
      : headers,
  });
}
