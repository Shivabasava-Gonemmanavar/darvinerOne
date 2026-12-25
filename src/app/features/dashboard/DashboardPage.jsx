import React from "react";
import { Card, Table, Badge, Button } from "../../shared/ui.jsx";

export default function DashboardPage({
  user,
  today,
  todayAttendance,
  ownLeaves,
  data,
  busy,
  act,
  openModal,
}) {
  return (
    <>
      <div className="card hero">
        <div className="section-head">
          <div>
            <h2>Welcome, {user.name.split(" ")[0]}</h2>
            <p>
              {today} · {user.department}
              {user.role === "Employee" && (
                <> · Manager: {user.manager_name || "Not assigned"}</>
              )}
            </p>
          </div>
          <div className="actions">
            <Button
              disabled={busy || Boolean(todayAttendance)}
              onClick={() => act("checkIn", "Checked in")}
            >
              {todayAttendance
                ? `Checked in at ${todayAttendance.checkIn}`
                : "Check In"}
            </Button>
            {todayAttendance && (
              <Button
                disabled={busy || todayAttendance.checkOut !== "--"}
                onClick={() => act("checkOut", "Checked out")}
              >
                {todayAttendance.checkOut === "--"
                  ? "Check Out"
                  : `Checked out at ${todayAttendance.checkOut}`}
              </Button>
            )}
          </div>
        </div>
      </div>
      <div className="grid stats-grid">
        {[
          ["Leave Balance", `${user.balance} days`],
          [
            "Pending Requests",
            ownLeaves.filter((leave) => leave.status === "Pending").length,
          ],
          [
            "Attendance Records",
            data.attendance.filter((row) => row.employee_id === user.id).length,
          ],
          ["Team Members", data.employees.length],
        ].map(([label, value]) => (
          <div className="card stat" key={label}>
            <div>
              <p className="label">{label}</p>
              <h2>{value}</h2>
            </div>
          </div>
        ))}
      </div>
      <div className="grid two-col">
        <Card
          title="Recent leave requests"
          action={
            <Button onClick={() => openModal("leave")}>Apply Leave</Button>
          }
        >
          <Table
            headers={["Type", "From", "Days", "Status"]}
            rows={ownLeaves
              .slice(0, 5)
              .map((leave) => [
                leave.type,
                leave.from,
                leave.days,
                <Badge value={leave.status} />,
              ])}
          />
        </Card>
        <Card title="Company holidays">
          <Table
            headers={["Date", "Holiday"]}
            rows={data.holidays.map((holiday) => [holiday.date, holiday.name])}
          />
        </Card>
      </div>
    </>
  );
}
