import { useState } from "react";
import { supabase } from "../lib/supabase";

// Matches Supabase Auth's default minimum password length.
const MIN_PASSWORD_LENGTH = 6;

function registrationErrorMessage(error) {
  if (error.name === "AuthRetryableFetchError") {
    return "Can't reach the server. Check your connection and try again.";
  }
  // Supabase reports any failure inside the profile trigger this way; the
  // usual cause is the unique username constraint.
  if (error.message === "Database error saving new user") {
    return "That username is already taken. Please choose another.";
  }
  return error.message;
}

function Register({ goToLogin }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUsername || !trimmedEmail || !password || !confirmPassword) {
      setMessage("Please fill out all fields.");
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      // The on_auth_user_created trigger (supabase/setup.sql) creates the
      // profile row from this metadata, so it works even before the user
      // has a session (email confirmation on).
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: { data: { username: trimmedUsername } },
      });

      if (error) {
        setMessage(registrationErrorMessage(error));
        return;
      }

      setMessage(
        data.session
          ? "Account created successfully!"
          : "Account created! Check your email to confirm your account, then log in."
      );
    } catch (error) {
      setMessage("Unable to create account. Please try again.");
      console.error("Registration error:", error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="login-card">

        <div className="logo">♫</div>

        <h1>Create Account</h1>
        <p className="subtitle">Join Music Vault</p>

        <div className="input-box">
          <span>👤</span>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </div>

        <div className="input-box">
          <span>✉</span>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="input-box">
          <span>🔒</span>
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        <div className="input-box">
          <span>🔒</span>
          <input
            type="password"
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </div>

        {message && <p className="form-message" role="alert">{message}</p>}

        <button
          className="login-button"
          onClick={handleRegister}
          disabled={loading}
        >
          {loading ? "Creating account..." : "Create Account"}
        </button>

        <button
          className="register-button"
          onClick={goToLogin}
        >
          Back to Login
        </button>

      </div>
    </div>
  );
}

export default Register;