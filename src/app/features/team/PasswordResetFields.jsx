import React from "react";
import { Field } from "../../shared/ui.jsx";

export default function PasswordResetFields({ employeeName }) {
  return (
    <>
      <p className="help full">
        Set a new password for {employeeName}. Their current password cannot be
        viewed, and active sessions will be signed out.
      </p>
      <Field
        label="New password (12+ characters)"
        name="password"
        type="password"
        minLength={12}
        maxLength={72}
        autoComplete="new-password"
      />
      <Field
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        minLength={12}
        maxLength={72}
        autoComplete="new-password"
      />
    </>
  );
}
