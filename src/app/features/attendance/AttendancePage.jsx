import React from "react";
import { Badge, Button, Card, Table, PageTools } from "../../shared/ui.jsx";

export default function AttendancePage({
  attendance,
  todayAttendance,
  busy,
  act,
  search,
  setSearch,
  month,
  setMonth,
  filterRows,
}) {
  const rows = filterRows(attendance)
    .filter((record) => !month || record.date.startsWith(month))
    .map((record) => [
      record.employee,
      record.date,
      <Badge value={record.status} />,
      record.checkIn,
      record.checkOut,
    ]);

  return (
    <Card
      title="Attendance records"
      action={
        <div className="actions">
          <Button
            disabled={busy || Boolean(todayAttendance)}
            onClick={() => act("checkIn", "Checked in")}
          >
            Check In
          </Button>
          <Button
            variant="secondary"
            disabled={
              busy || !todayAttendance || todayAttendance.checkOut !== "--"
            }
            onClick={() => act("checkOut", "Checked out")}
          >
            Check Out
          </Button>
        </div>
      }
    >
      <PageTools
        search={search}
        onSearch={setSearch}
        month={month}
        onMonth={setMonth}
      />
      <Table
        headers={["Employee", "Date", "Status", "Check In", "Check Out"]}
        rows={rows}
      />
    </Card>
  );
}
