import React from "react";
import { Badge, Button, Card, PageTools, Table } from "../../shared/ui.jsx";

export default function TicketsPage({
  tickets,
  isStaff,
  busy,
  search,
  setSearch,
  filterRows,
  openModal,
  resolveTicket,
}) {
  const rows = filterRows(tickets).map((ticket) => [
    ticket.employee,
    ticket.subject,
    ticket.description,
    ticket.priority || "Normal",
    <Badge value={ticket.status} />,
    isStaff && (
      <Button
        variant="secondary"
        disabled={busy}
        onClick={() => resolveTicket(ticket)}
      >
        {ticket.status === "Open" ? "Resolve" : "Reopen"}
      </Button>
    ),
  ]);

  return (
    <Card
      title="Workplace issues"
      action={<Button onClick={() => openModal("ticket")}>Raise Ticket</Button>}
    >
      <PageTools search={search} onSearch={setSearch} />
      <Table
        headers={[
          "Employee",
          "Subject",
          "Description",
          "Priority",
          "Status",
          "Actions",
        ]}
        rows={rows}
      />
    </Card>
  );
}
