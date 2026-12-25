import React from "react";
import { Badge, Button, Card, PageTools, Table } from "../../shared/ui.jsx";

export default function LeavePage({
  page,
  leaves,
  user,
  busy,
  onDecision,
  download,
  filterRows,
  search,
  setSearch,
  month,
  setMonth,
  openModal,
}) {
  const scopedLeaves =
    page === "approvals"
      ? leaves
      : leaves.filter((leave) => leave.employee_id === user.id);
  const rows = filterRows(scopedLeaves)
    .filter(
      (leave) =>
        !month ||
        (leave.from.slice(0, 7) <= month && leave.to.slice(0, 7) >= month),
    )
    .map((leave) => [
      leave.employee,
      leave.type,
      `${leave.from} — ${leave.to}`,
      `${leave.days} (${leave.lopDays} LOP)`,
      <Badge value={leave.status} />,
      leave.reason,
      <div className="actions">
        {leave.documentName && (
          <Button
            variant="secondary"
            onClick={() => download(`/leaves/${leave.id}/document`, "document")}
          >
            Document
          </Button>
        )}
        {page === "approvals" &&
          leave.status === "Pending" &&
          leave.employee_id !== user.id && (
            <>
              <Button
                variant="success"
                disabled={busy}
                onClick={() => onDecision(leave.id, "Approved")}
              >
                Approve
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => onDecision(leave.id, "Rejected")}
              >
                Reject
              </Button>
            </>
          )}
      </div>,
    ]);

  return (
    <Card
      title={page === "approvals" ? "Leave Approvals" : "Leave Management"}
      action={
        page === "leave" && (
          <Button onClick={() => openModal("leave")}>Apply Leave</Button>
        )
      }
    >
      <PageTools
        search={search}
        onSearch={setSearch}
        month={month}
        onMonth={setMonth}
      />
      <p className="help">
        Actions let managers approve or reject pending requests and let
        authorized users download an attached supporting PDF. Your own requests
        have no action unless a PDF was attached; submitted requests cannot
        currently be cancelled.
      </p>
      <Table
        headers={[
          "Employee",
          "Type",
          "Dates",
          "Working Days",
          "Status",
          "Reason",
          "Actions",
        ]}
        rows={rows}
      />
    </Card>
  );
}
