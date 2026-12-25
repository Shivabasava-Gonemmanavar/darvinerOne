import React from "react";
import { Field } from "../../shared/ui.jsx";

export default function PayslipFields({ employees }) {
  return (
    <>
      <Field label="Employee" name="employee_id">
        {employees.map((employee) => (
          <option value={employee.id} key={employee.id}>
            {employee.name}
          </option>
        ))}
      </Field>
      <Field label="Month" name="month" type="month" />
      <Field
        label="PDF (maximum 5 MB)"
        name="file"
        type="file"
        accept="application/pdf"
      />
    </>
  );
}
