import React from "react";
import { services, uploadPdf } from "../../../api/client.js";
import { Button, Modal, ProfileCard } from "../../shared/ui.jsx";
import { readFormData } from "../../shared/formData.js";
import HolidayFields from "../holidays/HolidayFields.jsx";
import LeaveRequestFields from "../leave/LeaveRequestFields.jsx";
import PayslipFields from "../payslips/PayslipFields.jsx";
import PasswordResetFields from "../team/PasswordResetFields.jsx";
import EmployeeFields from "../team/EmployeeFields.jsx";
import TicketFields from "../tickets/TicketFields.jsx";

function titleFor(modal) {
  if (modal.type === "employee")
    return modal.employee ? "Edit Employee" : "Add Employee";
  if (modal.type === "profile") return "Employee Profile";
  if (modal.type === "delete") return "Delete Employee";
  if (modal.type === "password")
    return `Reset Password: ${modal.employee.name}`;
  const labels = {
    payslip: "Salary Slip",
    leave: "Leave Request",
    holiday: "Holiday",
    ticket: "Ticket",
  };
  return `Add ${labels[modal.type] || "Record"}`;
}

export default function ModalHost({
  modal,
  close,
  error,
  busy,
  isAdmin,
  user,
  employees,
  runAction,
}) {
  if (!modal) return null;

  async function submit(event) {
    event.preventDefault();
    const values = readFormData(event);
    const message =
      modal.type === "password" ? "Password reset successfully" : undefined;
    return runAction(async () => {
      if (modal.type === "employee")
        return services.saveEmployee(values, modal.employee?.id);
      if (modal.type === "password") {
        if (values.password !== values.confirmPassword)
          throw new Error("The passwords do not match");
        return services.resetEmployeePassword(modal.employee.id, {
          password: values.password,
        });
      }
      if (modal.type === "holiday") return services.addHoliday(values);
      if (modal.type === "ticket") return services.addTicket(values);
      if (modal.type === "payslip") {
        const uploadId = await uploadPdf(values.file, "payslip");
        return services.uploadPayslip({
          employee_id: values.employee_id,
          month: values.month,
          uploadId,
        });
      }
      if (modal.type === "leave") {
        const documentUploadId = values.document?.size
          ? await uploadPdf(values.document, "leave")
          : undefined;
        return services.applyLeave({
          type: values.type,
          from: values.from,
          to: values.to,
          reason: values.reason,
          ...(documentUploadId ? { documentUploadId } : {}),
        });
      }
    }, message);
  }

  return (
    <Modal title={titleFor(modal)} close={close}>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      {modal.type === "profile" ? (
        <ProfileCard employee={modal.employee} />
      ) : modal.type === "delete" ? (
        <>
          <p>
            Delete {modal.employee.name} and their attendance, leave requests,
            salary slips, and tickets? This cannot be undone.
          </p>
          <div className="modal-actions">
            <Button
              variant="danger"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => services.deleteEmployee(modal.employee.id),
                  "Employee deleted",
                )
              }
            >
              Delete Employee
            </Button>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          <div className="form-grid">
            {modal.type === "employee" && (
              <EmployeeFields
                employee={modal.employee}
                isAdmin={isAdmin}
                managers={employees.filter(
                  (employee) =>
                    employee.role === "Manager" && employee.status === "Active",
                )}
              />
            )}
            {modal.type === "password" && (
              <PasswordResetFields employeeName={modal.employee.name} />
            )}
            {modal.type === "holiday" && <HolidayFields />}
            {modal.type === "ticket" && <TicketFields />}
            {modal.type === "leave" && (
              <LeaveRequestFields balance={user.balance} />
            )}
            {modal.type === "payslip" && (
              <PayslipFields employees={employees} />
            )}
          </div>
          <div className="modal-actions">
            <Button
              variant="secondary"
              type="button"
              disabled={busy}
              onClick={close}
            >
              Cancel
            </Button>
            <Button disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
