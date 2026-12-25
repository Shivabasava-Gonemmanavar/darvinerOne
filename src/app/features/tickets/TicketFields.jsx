import React from "react";
import { Field } from "../../shared/ui.jsx";

export default function TicketFields() {
  return (
    <>
      <Field label="Subject" name="subject" maxLength={200} />
      <Field label="Priority" name="priority" value="Normal">
        {["Low", "High", "Medium", "Normal"].map((priority) => (
          <option key={priority}>{priority}</option>
        ))}
      </Field>
      <label className="form-group full">
        <span>Description</span>
        <textarea name="description" maxLength={2000} required />
      </label>
    </>
  );
}
