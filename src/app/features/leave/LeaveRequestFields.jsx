import React from "react";
import { Field } from "../../shared/ui.jsx";

export default function LeaveRequestFields({ balance }) {
  return (
    <>
      <Field label="Leave type" name="type">
        {["Paid Leave", "Sick Leave", "Casual Leave"].map((type) => (
          <option key={type}>{type}</option>
        ))}
      </Field>
      <Field label="From" name="from" type="date" />
      <Field label="To" name="to" type="date" />
      <Field label="Reason" name="reason" maxLength={2000} />
      <Field
        label="Supporting PDF (maximum 5 MB; required for sick leave over 3 days)"
        name="document"
        type="file"
        accept="application/pdf"
        required={false}
      />
      <p className="help">
        Weekends and holidays are excluded. The monthly paid leave cap is 18
        working days; excess days count as loss of pay. Available balance:{" "}
        {balance}.
      </p>
    </>
  );
}
