import React from "react";
import { Field } from "../../shared/ui.jsx";

export default function HolidayFields() {
  return (
    <>
      <Field label="Date" name="date" type="date" />
      <Field label="Holiday name" name="name" maxLength={120} />
    </>
  );
}
