import React from "react";
import { Badge, Button, Card, PageTools, Table } from "../../shared/ui.jsx";

export default function TeamPage({
  employees,
  isAdmin,
  isManager,
  search,
  setSearch,
  filterRows,
  openModal,
  currentUserId,
}) {
  const rows = filterRows(employees).map((employee) => [
    <div>
      {employee.name}
      <small className="subtext">{employee.email}</small>
    </div>,
    employee.id,
    employee.department,
    employee.manager_name || "Not assigned",
    employee.role,
    employee.balance,
    <Badge value={employee.status} />,
    <div className="actions">
      <Button
        variant="secondary"
        onClick={() => openModal("profile", employee)}
      >
        Profile
      </Button>
      {isAdmin && (
        <Button
          variant="secondary"
          onClick={() => openModal("password", employee)}
        >
          Reset Password
        </Button>
      )}
      {(isAdmin || (isManager && employee.role === "Employee")) && (
        <Button
          variant="secondary"
          onClick={() => openModal("employee", employee)}
        >
          Edit
        </Button>
      )}
      {isAdmin && employee.id !== currentUserId && (
        <Button variant="danger" onClick={() => openModal("delete", employee)}>
          Delete
        </Button>
      )}
    </div>,
  ]);

  return (
    <Card
      title="Team"
      action={
        isAdmin && (
          <Button onClick={() => openModal("employee")}>Add Employee</Button>
        )
      }
    >
      <PageTools search={search} onSearch={setSearch} />
      <Table
        headers={[
          "Name",
          "ID",
          "Department",
          "Manager",
          "Role",
          "Balance",
          "Status",
          "Actions",
        ]}
        rows={rows}
      />
    </Card>
  );
}
