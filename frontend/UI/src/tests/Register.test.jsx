import "@testing-library/jest-dom/vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
} from "@testing-library/react";

import {
  describe,
  test,
  expect,
  vi,
  afterEach,
} from "vitest";

import Register from "../pages/Register.jsx";
import { supabase } from "../lib/supabase";

vi.mock("../lib/supabase", () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
    },
    from: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function fillForm({
  username = "testuser",
  email = "test@example.com",
  password = "Password123",
  confirmPassword = password,
} = {}) {
  fireEvent.change(screen.getByPlaceholderText("Username"), {
    target: { value: username },
  });
  fireEvent.change(screen.getByPlaceholderText("Email"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByPlaceholderText("Password"), {
    target: { value: password },
  });
  fireEvent.change(screen.getByPlaceholderText("Confirm Password"), {
    target: { value: confirmPassword },
  });
}

function clickCreateAccount() {
  fireEvent.click(screen.getByRole("button", { name: /create account/i }));
}

describe("Register page", () => {
  test("shows an error when fields are empty", () => {
    render(<Register goToLogin={() => {}} />);

    clickCreateAccount();

    expect(screen.getByText("Please fill out all fields.")).toBeInTheDocument();
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  test("treats whitespace-only username and email as empty", () => {
    render(<Register goToLogin={() => {}} />);

    fillForm({ username: "   ", email: "   " });
    clickCreateAccount();

    expect(screen.getByText("Please fill out all fields.")).toBeInTheDocument();
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  test("shows an error when passwords do not match", () => {
    render(<Register goToLogin={() => {}} />);

    fillForm({ password: "Password123", confirmPassword: "Different123" });
    clickCreateAccount();

    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  test("shows an error and skips Supabase when the password is shorter than 6 characters", () => {
    render(<Register goToLogin={() => {}} />);

    fillForm({ password: "abc12" });
    clickCreateAccount();

    expect(
      screen.getByText("Password must be at least 6 characters.")
    ).toBeInTheDocument();
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  test("signs up with the trimmed username in metadata and no client-side profile insert", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: {
        user: { id: "123e4567-e89b-42d3-a456-426614174000" },
        session: { access_token: "mock-token" },
      },
      error: null,
    });

    render(<Register goToLogin={() => {}} />);

    fillForm({ username: "  testuser  ", email: " test@example.com " });
    clickCreateAccount();

    expect(
      await screen.findByText("Account created successfully!")
    ).toBeInTheDocument();

    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: "test@example.com",
      password: "Password123",
      options: { data: { username: "testuser" } },
    });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  test("asks the user to confirm their email when sign-up returns no session", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: { user: { id: "user-1" }, session: null },
      error: null,
    });

    render(<Register goToLogin={() => {}} />);

    fillForm();
    clickCreateAccount();

    expect(
      await screen.findByText(
        "Account created! Check your email to confirm your account, then log in."
      )
    ).toBeInTheDocument();
  });

  test("disables the button while the sign-up request is in flight", async () => {
    let resolveSignUp;
    vi.mocked(supabase.auth.signUp).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSignUp = resolve;
      })
    );

    render(<Register goToLogin={() => {}} />);

    fillForm();
    clickCreateAccount();

    const button = screen.getByRole("button", { name: /creating account/i });
    expect(button).toBeDisabled();

    fireEvent.click(button);
    expect(supabase.auth.signUp).toHaveBeenCalledTimes(1);

    resolveSignUp({
      data: { user: { id: "user-1" }, session: { access_token: "t" } },
      error: null,
    });

    expect(
      await screen.findByRole("button", { name: /^create account$/i })
    ).toBeEnabled();
  });

  test("shows the Supabase error message when registration fails", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { name: "AuthApiError", message: "Registration failed" },
    });

    render(<Register goToLogin={() => {}} />);

    fillForm();
    clickCreateAccount();

    expect(await screen.findByText("Registration failed")).toBeInTheDocument();
  });

  test("explains a taken username when the profile trigger fails", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { name: "AuthApiError", message: "Database error saving new user" },
    });

    render(<Register goToLogin={() => {}} />);

    fillForm();
    clickCreateAccount();

    expect(
      await screen.findByText(
        "That username is already taken. Please choose another."
      )
    ).toBeInTheDocument();
  });

  test("shows a connection message when Supabase cannot be reached", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { name: "AuthRetryableFetchError", message: "Failed to fetch" },
    });

    render(<Register goToLogin={() => {}} />);

    fillForm();
    clickCreateAccount();

    expect(
      await screen.findByText(
        "Can't reach the server. Check your connection and try again."
      )
    ).toBeInTheDocument();
  });

  test("recovers with a generic message when sign-up throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(supabase.auth.signUp).mockRejectedValueOnce(new Error("boom"));

    render(<Register goToLogin={() => {}} />);

    fillForm();
    clickCreateAccount();

    expect(
      await screen.findByText("Unable to create account. Please try again.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^create account$/i })
    ).toBeEnabled();
  });
});
