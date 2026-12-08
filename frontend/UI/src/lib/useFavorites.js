import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";

const base = (import.meta.env.VITE_API_BASE_URL || "http://localhost:3001").replace(/\/$/, "");
const endpoint = `${base}/api/v1/users/me/favorites`;

async function requestFavorites(token, { method = "GET", songId, signal } = {}) {
  const response = await fetch(method === "DELETE" ? `${endpoint}/${encodeURIComponent(songId)}` : endpoint, {
    method,
    signal,
    headers: { Authorization: `Bearer ${token}`, ...(method === "POST" ? { "Content-Type": "application/json" } : {}) },
    ...(method === "POST" ? { body: JSON.stringify({ songId }) } : {}),
  });
  if (!response.ok && !(method === "DELETE" && response.status === 404)) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Favorites request failed (HTTP ${response.status})`);
  }
  if (method === "GET") return (await response.json()).songs;
}

export function useFavorites() {
  const [session, setSession] = useState(undefined);
  const [snapshot, setSnapshot] = useState({ token: null, songs: [], error: "", ready: false });
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const mutation = useRef(null);
  const token = session?.access_token;

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    requestFavorites(token, { signal: controller.signal }).then((songs) => {
      if (!controller.signal.aborted) setSnapshot({ token, songs, error: "", ready: true });
    }).catch((error) => {
      if (!controller.signal.aborted) setSnapshot({ token, songs: [], error: error.message, ready: false });
    });
    return () => controller.abort();
  }, [token, reload]);

  useEffect(() => () => mutation.current?.abort(), [token]);

  const current = snapshot.token === token ? snapshot : null;
  const songs = current?.songs || [];
  const loading = session === undefined || Boolean(token && !current);
  const error = session === null ? "Sign in to save your favorite songs." : current?.error || "";
  const ready = Boolean(token && current?.ready);

  async function toggleLike(songId) {
    if (!ready || mutation.current) return;
    const id = String(songId);
    const controller = new AbortController();
    mutation.current = controller;
    setBusy(true);
    try {
      const method = songs.some((song) => String(song.id) === id) ? "DELETE" : "POST";
      await requestFavorites(token, { method, songId: id, signal: controller.signal });
      const updated = await requestFavorites(token, { signal: controller.signal });
      if (!controller.signal.aborted) setSnapshot({ token, songs: updated, error: "", ready: true });
    } catch (err) {
      if (!controller.signal.aborted) setSnapshot({ token, songs, error: err.message, ready: false });
    } finally {
      if (mutation.current === controller) {
        mutation.current = null;
        setBusy(false);
      }
    }
  }

  return { songs, likedIds: songs.map((song) => String(song.id)), loading, error, disabled: !ready || busy, toggleLike, retry: () => setReload((n) => n + 1) };
}
