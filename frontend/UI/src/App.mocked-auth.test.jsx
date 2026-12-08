import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

import App from "./App";

// Mock the module BEFORE App and Login use it. This prevents the real
// Supabase client from initializing and requires no .env configuration.
const { mockSignInWithPassword } = vi.hoisted(() => ({
  mockSignInWithPassword: vi.fn(),
}));

vi.mock("./lib/supabase", () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn(() => ({
        data: {
          subscription: { unsubscribe: vi.fn() },
        },
      })),
      signInWithPassword: mockSignInWithPassword,
    },
  },
}));

beforeEach(() => {
  // App chooses the initial page based on window.location.hash.
  window.history.replaceState(null, "", "/");
  mockSignInWithPassword.mockReset();
  mockSignInWithPassword.mockResolvedValue({
    data: { user: { id: "fake-user-id", email: "demo@example.test" } },
    error: null,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("App navigation with mocked Supabase auth", () => {
  it("opens the Dashboard after a simulated successful login", async () => {
    render(<App />);

    fireEvent.click(
      screen.getByRole("button", { name: "Continue with Music Vault" })
    );

    fireEvent.change(screen.getByPlaceholderText("Email"), {
      target: { value: "demo@example.test" },
    });
    fireEvent.change(screen.getByPlaceholderText("Password"), {
      target: { value: "not-a-real-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    expect(
      await screen.findByRole("heading", { name: "Recently Played" })
    ).toBeInTheDocument();

    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: "demo@example.test",
      password: "not-a-real-password",
    });
  });

  it("keeps the user on Login if mocked Supabase rejects the credentials", async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid login credentials" },
    });

    render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: "Continue with Music Vault" })
    );
    fireEvent.change(screen.getByPlaceholderText("Email"), {
      target: { value: "demo@example.test" },
    });
    fireEvent.change(screen.getByPlaceholderText("Password"), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid login credentials"
    );
    expect(
      screen.queryByRole("heading", { name: "Recently Played" })
    ).not.toBeInTheDocument();
  });
});
