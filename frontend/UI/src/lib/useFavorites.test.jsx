import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import Dashboard from "../pages/Dashboard";

const auth = vi.hoisted(() => ({ listener: null }));
vi.mock("./supabase", () => ({ supabase: { auth: {
  onAuthStateChange: (listener) => {
    auth.listener = listener;
    listener("INITIAL_SESSION", { access_token: "user-a" });
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  },
} } }));

const song = { id: "5", title: "Blue Evening", artist: "Tomas Reyes Trio", album: "After Hours", rank: 1 };
const json = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
let saved;
beforeEach(() => {
  saved = { "Bearer user-a": [], "Bearer user-b": [] };
  vi.stubGlobal("fetch", vi.fn(async (url, options = {}) => {
    if (url.includes("/favorites")) {
      const key = options.headers.Authorization;
      if (options.method === "POST") {
        saved[key] = [song];
        return json({}, 201);
      }
      if (options.method === "DELETE") {
        saved[key] = [];
        return json(null, 204);
      }
      return json({ songs: saved[key], total: saved[key].length });
    }
    return json({ songs: [song], total: 1, pagination: { total: 1, totalPages: 1 } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function openTop() {
  fireEvent.click(screen.getByRole("button", { name: "Top Songs" }));
  const heart = await screen.findByRole("button", { name: /^(Like|Unlike) Blue Evening$/ });
  await waitFor(() => expect(heart).toBeEnabled());
  return heart;
}

describe("Persistent favorites UI", () => {
  it("saves from Top Songs, restores on remount, and removes from playlist", async () => {
    const first = render(<Dashboard />);
    fireEvent.click(await openTop());
    await screen.findByRole("button", { name: "Unlike Blue Evening" });
    fireEvent.click(screen.getByRole("button", { name: "Liked Songs" }));
    expect(screen.getByText("Blue Evening")).toBeInTheDocument();
    first.unmount();
    render(<Dashboard />);
    fireEvent.click(screen.getByRole("button", { name: "Liked Songs" }));
    const unlike = await screen.findByRole("button", { name: "Unlike Blue Evening" });
    fireEvent.click(unlike);
    expect(await screen.findByText("No liked songs found.")).toBeInTheDocument();
    expect(await openTop()).toHaveAccessibleName("Like Blue Evening");
  });
  it("clears the prior account playlist when the session changes", async () => {
    saved["Bearer user-a"] = [song];
    render(<Dashboard />);
    fireEvent.click(screen.getByRole("button", { name: "Liked Songs" }));
    expect(await screen.findByText("Blue Evening")).toBeInTheDocument();
    act(() => auth.listener("SIGNED_IN", { access_token: "user-b" }));
    expect(await screen.findByText("No liked songs found.")).toBeInTheDocument();
    expect(screen.queryByText("Blue Evening")).not.toBeInTheDocument();
  });
  it("reports failed writes instead of showing an unsaved like", async () => {
    render(<Dashboard />);
    const heart = await openTop();
    fetch.mockResolvedValueOnce(json({ error: "Database unavailable" }, 500));
    fireEvent.click(heart);
    expect(await screen.findByRole("alert")).toHaveTextContent("Database unavailable");
    expect(screen.getByRole("button", { name: "Like Blue Evening" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Retry favorites" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Like Blue Evening" })).toBeEnabled());
  });
});
