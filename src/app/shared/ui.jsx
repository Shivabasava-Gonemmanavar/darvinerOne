import React, { useEffect, useRef } from "react";

export function Button({ children, variant = "primary", ...props }) {
  return (
    <button className={`btn btn-${variant}`} {...props}>
      {children}
    </button>
  );
}

export function Badge({ value }) {
  const tone = ["Active", "Approved", "Present", "Resolved"].includes(value)
    ? "success"
    : ["Pending", "Open", "Late"].includes(value)
      ? "warning"
      : "neutral";
  return <span className={`badge badge-${tone}`}>{value}</span>;
}

export function Table({ headers, rows }) {
  if (!rows.length) return <div className="empty">No records found.</div>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Card({ title, action, children }) {
  return (
    <div className="card">
      <div className="section-head">
        <h3>{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

export function Field({
  label,
  name,
  type = "text",
  value,
  required = true,
  children,
  ...props
}) {
  return (
    <label className="form-group">
      <span>{label}</span>
      {children ? (
        <select name={name} defaultValue={value} required={required} {...props}>
          {children}
        </select>
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value}
          required={required}
          {...props}
        />
      )}
    </label>
  );
}

export function Modal({ title, close, children }) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const handler = (event) => {
      if (event.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", handler);
    const previous = document.activeElement;
    document
      .querySelector('[role="dialog"] input')
      ?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="section-head">
          <h2>{title}</h2>
          <Button
            variant="secondary"
            type="button"
            onClick={close}
            aria-label="Close dialog"
          >
            ×
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ProfileCard({ employee }) {
  return (
    <Card title={employee.name}>
      <div className="profile-summary">
        {[
          "id",
          "department",
          "manager_name",
          "role",
          "email",
          "status",
          "balance",
          "phone",
          "bloodGroup",
          "address",
        ].map((key) => (
          <div key={key}>
            <span>
              {key === "bloodGroup"
                ? "Blood Group"
                : key === "manager_name"
                  ? "Manager"
                  : key}
            </span>
            <strong>
              {employee[key] ||
                (key === "manager_name" ? "Not assigned" : "Not added")}
            </strong>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function PageTools({ search, onSearch, month, onMonth }) {
  return (
    <div className="toolbar">
      <input
        aria-label="Search records"
        placeholder="Search records…"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
      />
      {onMonth && (
        <input
          aria-label="Filter by month"
          type="month"
          value={month}
          onChange={(event) => onMonth(event.target.value)}
        />
      )}
    </div>
  );
}
