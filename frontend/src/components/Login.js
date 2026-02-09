import React, { useState } from "react";

const API = process.env.REACT_APP_API_URL || "http://localhost:4000";

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (isRegistering) return register();
    // login
    try {
      const res = await fetch(`${API}/users/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        window.alert("Invalid username/password");
        return;
      }
      const data = await res.json();
      localStorage.setItem("token", data.token);
      localStorage.setItem("username", username);
      onLogin();
    } catch (err) {
      console.error(err);
      window.alert("Login failed");
    }
  }

  async function register() {
    try {
      const res = await fetch(`${API}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg = err.error || "Registration failed";
        window.alert(msg);
        return;
      }
      // auto-login after successful registration
      const loginRes = await fetch(`${API}/users/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!loginRes.ok) {
        window.alert("Registered but auto-login failed");
        return;
      }
      const data = await loginRes.json();
      localStorage.setItem("token", data.token);
      localStorage.setItem("username", username);
      onLogin();
    } catch (err) {
      console.error(err);
      window.alert("Registration failed");
    }
  }

  return (
    <div className="login-page">
      <form className="login-form" onSubmit={submit}>
        <h2>{isRegistering ? "Register" : "Sign In"}</h2>
        <input
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <input
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button type="submit">
          {isRegistering ? "Create account" : "Login"}
        </button>
        <div style={{ marginTop: 8 }}>
          {isRegistering ? (
            <>
              <small>Already have an account? </small>
              <button type="button" onClick={() => setIsRegistering(false)}>
                Login
              </button>
            </>
          ) : (
            <>
              <small>Don't have an account? </small>
              <button type="button" onClick={() => setIsRegistering(true)}>
                Register
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
