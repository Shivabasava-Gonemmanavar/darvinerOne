import React from "react";
import { Button, Card, PageTools, Table } from "../../shared/ui.jsx";

export default function PayslipsPage({
  payslips,
  isAdmin,
  search,
  setSearch,
  month,
  setMonth,
  filterRows,
  download,
  openModal,
}) {
  const rows = filterRows(payslips)
    .filter((payslip) => !month || payslip.month === month)
    .map((payslip) => [
      payslip.employee,
      payslip.month,
      payslip.fileName,
      <Button
        variant="secondary"
        onClick={() => download(`/payslips/${payslip.id}`, "salary-slip")}
      >
        Download PDF
      </Button>,
    ]);

  return (
    <Card
      title="Salary slips"
      action={
        isAdmin && (
          <Button onClick={() => openModal("payslip")}>Upload PDF</Button>
        )
      }
    >
      <PageTools
        search={search}
        onSearch={setSearch}
        month={month}
        onMonth={setMonth}
      />
      <Table headers={["Employee", "Month", "File", "Download"]} rows={rows} />
    </Card>
  );
}
