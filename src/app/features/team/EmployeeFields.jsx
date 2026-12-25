import React from "react";
import { Field } from "../../shared/ui.jsx";

export default function EmployeeFields({ employee, isAdmin, managers = [] }) {
  return (
    <>
      {!employee && <Field label="Employee ID" name="id" maxLength={32} />}
      <Field label="Name" name="name" value={employee?.name} maxLength={120} />
      <Field label="Email" name="email" type="email" value={employee?.email} />
      {!employee && (
        <Field
          label="Initial password (12+ characters)"
          name="password"
          type="password"
          minLength={12}
          maxLength={72}
        />
      )}
      <Field
        label="Department"
        name="department"
        value={employee?.department}
        readOnly={!isAdmin}
      />
      <Field label="Role" name="role" value={employee?.role || "Employee"}>
        {(isAdmin ? ["Employee", "Manager", "Admin"] : [employee?.role]).map(
          (role) => (
            <option key={role}>{role}</option>
          ),
        )}
      </Field>
      {isAdmin && (
        <>
          <Field
            label="Direct manager (same department)"
            name="manager_id"
            value={employee?.manager_id || ""}
            required={false}
          >
            <option value="">No manager assigned</option>
            {managers.map((manager) => (
              <option value={manager.id} key={manager.id}>
                {manager.name} — {manager.department}
              </option>
            ))}
          </Field>
          <p className="help full">
            Employee accounts need an active manager in the same department.
            Manager and Admin accounts may be left unassigned.
          </p>
        </>
      )}
      <Field
        label="Leave balance"
        name="balance"
        type="number"
        min="0"
        max="9999"
        step="0.5"
        value={employee?.balance ?? 18}
        readOnly={!isAdmin}
      />
      <Field label="Status" name="status" value={employee?.status || "Active"}>
        {(isAdmin ? ["Active", "Inactive"] : [employee?.status]).map(
          (status) => (
            <option key={status}>{status}</option>
          ),
        )}
      </Field>
      <Field
        label="Phone"
        name="phone"
        value={employee?.phone}
        maxLength={32}
        required={false}
      />
      <Field
        label="Blood group"
        name="bloodGroup"
        value={employee?.bloodGroup}
        maxLength={8}
        required={false}
      />
      <Field
        label="Address"
        name="address"
        value={employee?.address}
        maxLength={500}
        required={false}
      />
    </>
  );
}
