import React, { useState } from "react";
import { services } from "../api/client.js";
import { readFormData } from "./shared/formData.js";
import { Button, Field } from "./shared/ui.jsx";

export default function Login({ onLogin }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onLogin(await services.login(readFormData(event)));
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="brand-center">
          <div className="brand-logo">D</div>
          <h1>Darviner One</h1>
          <p>Leave &amp; Attendance Management</p>
        </div>
        <form onSubmit={submit}>
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
          />
          <Button className="btn btn-primary login-btn" disabled={busy}>
            {busy ? "Signing in…" : "Sign In"}
          </Button>
        </form>
        <p className="error-text" role="alert">
          {error}
        </p>
        <p className="login-note">
          Use your employee account. Contact your administrator for access.
        </p>
      </div>
    </div>
  );
}
