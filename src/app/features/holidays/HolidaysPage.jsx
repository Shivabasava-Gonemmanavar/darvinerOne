import React from "react";
import { Button, Card, Table } from "../../shared/ui.jsx";

export default function HolidaysPage({ holidays, isAdmin, openModal }) {
  return (
    <Card
      title="Company holiday calendar"
      action={
        isAdmin && (
          <Button onClick={() => openModal("holiday")}>Add Holiday</Button>
        )
      }
    >
      <Table
        headers={["Date", "Holiday", "Day"]}
        rows={holidays.map((holiday) => [
          holiday.date,
          holiday.name,
          new Date(`${holiday.date}T00:00:00`).toLocaleDateString("en-IN", {
            weekday: "long",
          }),
        ])}
      />
    </Card>
  );
}
