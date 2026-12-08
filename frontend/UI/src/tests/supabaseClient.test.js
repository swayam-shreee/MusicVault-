import { describe, test, expect, vi, afterEach } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

function loadClient() {
  return import("../lib/supabase.js");
}

describe("Supabase client config", () => {
  test("creates the client when both variables are set", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");

    const { supabase } = await loadClient();

    expect(supabase.auth).toBeDefined();
  });

  test("names the missing URL", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");

    await expect(loadClient()).rejects.toThrow(
      "Missing VITE_SUPABASE_URL. Add to frontend/UI/.env"
    );
  });

  test("names both variables when neither is set", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");

    await expect(loadClient()).rejects.toThrow(
      "Missing VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY."
    );
  });
});
