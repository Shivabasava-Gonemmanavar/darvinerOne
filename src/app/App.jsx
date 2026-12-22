import React, { useEffect, useRef, useState } from "react";
import {
  api,
  services,
  uploadPdf,
  downloadData,
  downloadCsv,
} from "../api/client.js";

const titles = {
  dashboard: "Dashboard",
  attendance: "Attendance",
  leave: "Leave Management",
  holidays: "Holidays",
  team: "Team",
  approvals: "Leave Approvals",
  reports: "Reports",
  payslips: "Salary Slips",
  profile: "My Profile",
  tickets: "Issue Tickets",
};
const initialData = {
  employees: [],
  attendance: [],
  leaves: [],
  holidays: [],
  payslips: [],
  tickets: [],
};
const formData = (event) =>
  Object.fromEntries(new FormData(event.currentTarget));
function Button({ children, variant = "primary", ...props }) {
  return (
    <button className={`btn btn-${variant}`} {...props}>
      {children}
    </button>
  );
}
function Badge({ value }) {
  return (
    <span
      className={`badge badge-${["Active", "Approved", "Present", "Resolved"].includes(value) ? "success" : ["Pending", "Open", "Late"].includes(value) ? "warning" : "neutral"}`}
    >
      {value}
    </span>
  );
}
function Table({ headers, rows }) {
  return rows.length ? (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="empty">No records found.</div>
  );
}
function Card({ title, action, children }) {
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
function Field({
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
function Modal({ title, close, children }) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", handler);
    const previous = document.activeElement;
    const input = document.querySelector('[role="dialog"] input');
    input?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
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
function Login({ onLogin }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onLogin(await services.login(formData(e)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="brand-center">
          <div className="brand-logo">D</div>
          <h1>Darviner One</h1>
          <p>Leave & Attendance Management</p>
        </div>
        <form onSubmit={submit}>
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
          />
          <Button className="btn btn-primary login-btn" disabled={busy}>
            {busy ? "Signing in…" : "Sign In"}
          </Button>
        </form>
        <p className="error-text" role="alert">
          {error}
        </p>
        <p className="login-note">
          Use your employee account. Contact your administrator for access.
        </p>
      </div>
    </div>
  );
}
export default function App() {
  const [user, setUser] = useState(null),
    [boot, setBoot] = useState(true),
    [data, setData] = useState(initialData),
    [page, setPage] = useState("dashboard"),
    [modal, setModal] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false),
    [open, setOpen] = useState(false),
    [notice, setNotice] = useState("");
  const [search, setSearch] = useState(""),
    [filterMonth, setFilterMonth] = useState(""),
    [reportMonth, setReportMonth] = useState(
      new Date()
        .toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
        .slice(0, 7),
    );
  const activeUser = useRef(null);
  activeUser.current = user?.id;
  useEffect(() => {
    services
      .me()
      .then(setUser)
      .catch((e) => {
        if (e.status !== 401) setError(e.message);
      })
      .finally(() => setBoot(false));
  }, []);
  async function refresh() {
    const employeeId = activeUser.current;
    setLoading(true);
    try {
      const keys = Object.keys(initialData);
      const values = await Promise.all(keys.map((key) => services[key]()));
      const currentUser = await services.me();
      if (activeUser.current !== employeeId) return;
      setData(Object.fromEntries(keys.map((key, i) => [key, values[i]])));
      setUser(currentUser);
    } catch (e) {
      if (e.status === 401) setUser(null);
      throw e;
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (user) refresh().catch((e) => setError(e.message));
  }, [user?.id]);
  useEffect(() => {
    if (!user || busy || loading || modal) return;
    const sync = () => {
      if (document.visibilityState === "visible")
        refresh().catch((e) => setError(e.message));
    };
    const timer = setInterval(sync, 10000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [user?.id, busy, loading, modal]);
  useEffect(() => {
    if (!user) return;
    let lastActivity = Date.now();
    let loggingOut = false;
    const signOutForInactivity = async () => {
      if (loggingOut) return;
      loggingOut = true;
      try {
        await services.logout();
      } catch {
        // Clear the client session even when the server cannot be reached.
      } finally {
        setUser(null);
        setData(initialData);
        setPage("dashboard");
        setError("");
      }
    };
    const markActivity = () => {
      lastActivity = Date.now();
    };
    const checkInactivity = () => {
      if (Date.now() - lastActivity >= 6 * 60 * 1000)
        signOutForInactivity();
    };
    const activityEvents = [
      "pointerdown",
      "pointermove",
      "keydown",
      "scroll",
      "touchstart",
    ];
    activityEvents.forEach((event) =>
      window.addEventListener(event, markActivity, { passive: true }),
    );
    const timer = setInterval(checkInactivity, 1000);
    return () => {
      clearInterval(timer);
      activityEvents.forEach((event) =>
        window.removeEventListener(event, markActivity),
      );
    };
  }, [user?.id]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  async function act(fn, message = "Saved successfully") {
    setBusy(true);
    setError("");
    try {
      await fn();
      setModal(null);
      await refresh();
      setNotice(message);
    } catch (e) {
      setError(e.message);
      if (e.status === 401) setUser(null);
    } finally {
      setBusy(false);
    }
  }
  function navigate(next) {
    setPage(next);
    setSearch("");
    setFilterMonth("");
    setOpen(false);
    setError("");
  }
  async function logout() {
    try {
      await services.logout();
    } catch (e) {
      setError(e.message);
    } finally {
      setUser(null);
      setData(initialData);
      setPage("dashboard");
    }
  }
  if (boot) return <div className="login-screen">Loading Darviner One…</div>;
  if (!user)
    return (
      <>
        {error && (
          <div className="global-error" role="alert">
            {error}
          </div>
        )}
        <Login
          onLogin={(u) => {
            setError("");
            setData(initialData);
            setPage("dashboard");
            setModal(null);
            setUser(u);
          }}
        />
      </>
    );
  const admin = user.role === "Admin",
    manager = user.role === "Manager",
    staff = admin || manager;
  const items = [
    "dashboard",
    "attendance",
    "payslips",
    "leave",
    "holidays",
    ...(staff ? ["team", "approvals"] : []),
    ...(staff ? ["reports"] : []),
    "tickets",
    "profile",
  ];
  const ownLeaves = data.leaves.filter((l) => l.employee_id === user.id);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const todayAttendance = data.attendance.find(
    (a) => a.employee_id === user.id && a.date === today,
  );
  const filter = (list) =>
    list.filter((row) =>
      Object.values(row).join(" ").toLowerCase().includes(search.toLowerCase()),
    );
  const tools = (
    <div className="toolbar">
      <input
        aria-label="Search records"
        placeholder="Search records…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {["attendance", "leave", "payslips"].includes(page) && (
        <input
          aria-label="Filter by month"
          type="month"
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
        />
      )}
    </div>
  );
  async function download(path, type) {
    setError("");
    try {
      const meta = await api(`${path}?chunk=meta`);
      const parts = await Promise.all(
        Array.from({ length: meta.totalChunks }, (_, chunk) =>
          api(`${path}?chunk=${chunk}`),
        ),
      );
      downloadData(
        `data:application/pdf;base64,${parts.map((part) => part.chunk).join("")}`,
        meta.fileName || `${type}.pdf`,
      );
    } catch (e) {
      setError(e.message);
    }
  }
  const leaveRows = (list) =>
    filter(list)
      .filter(
        (l) =>
          !filterMonth ||
          (l.from.slice(0, 7) <= filterMonth &&
            l.to.slice(0, 7) >= filterMonth),
      )
      .map((l) => [
        l.employee,
        l.type,
        `${l.from} — ${l.to}`,
        `${l.days} (${l.lopDays} LOP)`,
        <Badge value={l.status} />,
        l.reason,
        <div className="actions">
          {l.documentName && (
            <Button
              variant="secondary"
              onClick={() => download(`/leaves/${l.id}/document`, "document")}
            >
              Document
            </Button>
          )}
          {page === "approvals" &&
            l.status === "Pending" &&
            l.employee_id !== user.id && (
              <>
                <Button
                  disabled={busy}
                  variant="success"
                  onClick={() =>
                    act(
                      () => services.decide(l.id, "Approved"),
                      "Leave approved",
                    )
                  }
                >
                  Approve
                </Button>
                <Button
                  disabled={busy}
                  variant="danger"
                  onClick={() =>
                    act(
                      () => services.decide(l.id, "Rejected"),
                      "Leave rejected",
                    )
                  }
                >
                  Reject
                </Button>
              </>
            )}
        </div>,
      ]);
  let content;
  if (page === "dashboard")
    content = (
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
                onClick={() => act(services.checkIn, "Checked in")}
              >
                {todayAttendance
                  ? `Checked in at ${todayAttendance.checkIn}`
                  : "Check In"}
              </Button>
              {todayAttendance && (
                <Button
                  disabled={busy || todayAttendance.checkOut !== "--"}
                  onClick={() => act(services.checkOut, "Checked out")}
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
              ownLeaves.filter((l) => l.status === "Pending").length,
            ],
            [
              "Attendance Records",
              data.attendance.filter((a) => a.employee_id === user.id).length,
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
              <Button onClick={() => setModal({ type: "leave" })}>
                Apply Leave
              </Button>
            }
          >
            <Table
              headers={["Type", "From", "Days", "Status"]}
              rows={ownLeaves
                .slice(0, 5)
                .map((l) => [
                  l.type,
                  l.from,
                  l.days,
                  <Badge value={l.status} />,
                ])}
            />
          </Card>
          <Card title="Company holidays">
            <Table
              headers={["Date", "Holiday"]}
              rows={data.holidays.map((h) => [h.date, h.name])}
            />
          </Card>
        </div>
      </>
    );
  if (page === "attendance")
    content = (
      <Card
        title="Attendance records"
        action={
          <div className="actions">
            <Button
              disabled={busy || Boolean(todayAttendance)}
              onClick={() => act(services.checkIn, "Checked in")}
            >
              Check In
            </Button>
            <Button
              variant="secondary"
              disabled={
                busy || !todayAttendance || todayAttendance.checkOut !== "--"
              }
              onClick={() => act(services.checkOut, "Checked out")}
            >
              Check Out
            </Button>
          </div>
        }
      >
        {tools}
        <Table
          headers={["Employee", "Date", "Status", "Check In", "Check Out"]}
          rows={filter(data.attendance)
            .filter((a) => !filterMonth || a.date.startsWith(filterMonth))
            .map((a) => [
              a.employee,
              a.date,
              <Badge value={a.status} />,
              a.checkIn,
              a.checkOut,
            ])}
        />
      </Card>
    );
  if (page === "leave" || page === "approvals")
    content = (
      <Card
        title={titles[page]}
        action={
          page === "leave" && (
            <Button onClick={() => setModal({ type: "leave" })}>
              Apply Leave
            </Button>
          )
        }
      >
        {tools}
        <p className="help">
          Actions let managers approve or reject pending requests and let
          authorized users download an attached supporting PDF. Your own
          requests have no action unless a PDF was attached; submitted requests
          cannot currently be cancelled.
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
          rows={leaveRows(page === "approvals" ? data.leaves : ownLeaves)}
        />
      </Card>
    );
  if (page === "holidays")
    content = (
      <Card
        title="Company holiday calendar"
        action={
          admin && (
            <Button onClick={() => setModal({ type: "holiday" })}>
              Add Holiday
            </Button>
          )
        }
      >
        <Table
          headers={["Date", "Holiday", "Day"]}
          rows={data.holidays.map((h) => [
            h.date,
            h.name,
            new Date(`${h.date}T00:00:00`).toLocaleDateString("en-IN", {
              weekday: "long",
            }),
          ])}
        />
      </Card>
    );
  if (page === "team")
    content = (
      <Card
        title={titles[page]}
        action={
          admin && (
            <Button onClick={() => setModal({ type: "employee" })}>
              Add Employee
            </Button>
          )
        }
      >
        {tools}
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
          rows={filter(data.employees).map((e) => [
            <div>
              {e.name}
              <small className="subtext">{e.email}</small>
            </div>,
            e.id,
            e.department,
            e.manager_name || "Not assigned",
            e.role,
            e.balance,
            <Badge value={e.status} />,
            <div className="actions">
              <Button
                variant="secondary"
                onClick={() => setModal({ type: "profile", employee: e })}
              >
                Profile
              </Button>
              {admin && (
                <Button
                  variant="secondary"
                  onClick={() => setModal({ type: "password", employee: e })}
                >
                  Reset Password
                </Button>
              )}
              {(admin || (manager && e.role === "Employee")) && (
                <Button
                  variant="secondary"
                  onClick={() => setModal({ type: "employee", employee: e })}
                >
                  Edit
                </Button>
              )}
              {admin && e.id !== user.id && (
                <Button
                  variant="danger"
                  onClick={() => setModal({ type: "delete", employee: e })}
                >
                  Delete
                </Button>
              )}
            </div>,
          ])}
        />
      </Card>
    );
  if (page === "profile") content = <Profile employee={user} />;
  if (page === "payslips")
    content = (
      <Card
        title="Salary slips"
        action={
          admin && (
            <Button onClick={() => setModal({ type: "payslip" })}>
              Upload PDF
            </Button>
          )
        }
      >
        {tools}
        <Table
          headers={["Employee", "Month", "File", "Download"]}
          rows={filter(data.payslips)
            .filter((p) => !filterMonth || p.month === filterMonth)
            .map((p) => [
              p.employee,
              p.month,
              p.fileName,
              <Button
                variant="secondary"
                onClick={() => download(`/payslips/${p.id}`, "salary-slip")}
              >
                Download PDF
              </Button>,
            ])}
        />
      </Card>
    );
  if (page === "reports")
    content = (
      <Card title="Monthly reports">
        <p className="help">
          Reports include{" "}
          {admin ? "all employees" : "employees in your department"}. CSV files
          open in Excel.
        </p>
        <div className="actions">
          <input
            aria-label="Report month"
            type="month"
            value={reportMonth}
            onChange={(e) => setReportMonth(e.target.value)}
          />
          {["attendance", "leaves"].map((kind) => (
            <Button
              key={kind}
              disabled={busy || !reportMonth}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  const rows = await services.report(kind, reportMonth);
                  if (!rows.length)
                    setNotice("No records found for this month");
                  else downloadCsv(rows, `${kind}-${reportMonth}.csv`);
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Download {kind}
            </Button>
          ))}
        </div>
      </Card>
    );
  if (page === "tickets")
    content = (
      <Card
        title="Workplace issues"
        action={
          <Button onClick={() => setModal({ type: "ticket" })}>
            Raise Ticket
          </Button>
        }
      >
        {tools}
        <Table
          headers={[
            "Employee",
            "Subject",
            "Description",
            "Priority",
            "Status",
            "Actions",
          ]}
          rows={filter(data.tickets).map((t) => [
            t.employee,
            t.subject,
            t.description,
            t.priority || "Normal",
            <Badge value={t.status} />,
            staff && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  act(() =>
                    services.resolveTicket(
                      t.id,
                      t.status === "Open" ? "Resolved" : "Open",
                    ),
                  )
                }
              >
                {t.status === "Open" ? "Resolve" : "Reopen"}
              </Button>
            ),
          ])}
        />
      </Card>
    );
  function modalSubmit(fn, message) {
    return (e) => {
      e.preventDefault();
      const values = formData(e);
      act(() => fn(values), message);
    };
  }
  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-logo">D</div>
          <div>
            <h2>Darviner One</h2>
            <span>Leave & Attendance</span>
          </div>
        </div>
        <nav>
          {items.map((item) => (
            <button
              key={item}
              className={`nav-item ${page === item ? "active" : ""}`}
              onClick={() => navigate(item)}
            >
              {titles[item]}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={logout}>
            Logout
          </button>
          <div className="user-mini">
            <div className="avatar">
              {user.name
                .split(" ")
                .slice(0, 2)
                .map((n) => n[0])
                .join("")}
            </div>
            <div>
              <strong>{user.name}</strong>
              <small>{user.role}</small>
            </div>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <button
            className="menu-btn"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            ☰
          </button>
          <div className="top-title">
            <h1>{titles[page]}</h1>
            <p>
              {user.department} · {user.role}
            </p>
          </div>
          <button className="top-user" onClick={() => navigate("profile")}>
            {user.name}
          </button>
        </header>
        {loading && (
          <div role="status" className="refresh-status">
            Refreshing records…
          </div>
        )}
        <section className="content">
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          {content}
        </section>
      </main>
      {notice && (
        <div className="toast-container" role="status">
          <div className="toast">{notice}</div>
        </div>
      )}
      {modal && (
        <Modal
          title={
            modal.type === "employee"
              ? modal.employee
                ? "Edit Employee"
                : "Add Employee"
              : modal.type === "profile"
                ? "Employee Profile"
                : modal.type === "delete"
                  ? "Delete Employee"
                  : modal.type === "password"
                    ? `Reset Password: ${modal.employee.name}`
                  : `Add ${modal.type === "payslip" ? "Salary Slip" : modal.type === "leave" ? "Leave Request" : modal.type === "holiday" ? "Holiday" : "Ticket"}`
          }
          close={() => {
            if (!busy) setModal(null);
          }}
        >
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          {modal.type === "profile" ? (
            <Profile employee={modal.employee} />
          ) : modal.type === "delete" ? (
            <>
              <p>
                Delete {modal.employee.name} and their attendance, leave
                requests, salary slips, and tickets? This cannot be undone.
              </p>
              <div className="modal-actions">
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() =>
                    act(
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
            <form
              onSubmit={modalSubmit(async (values) => {
                if (modal.type === "employee")
                  return services.saveEmployee(values, modal.employee?.id);
                if (modal.type === "password") {
                  if (values.password !== values.confirmPassword)
                    throw new Error("The passwords do not match");
                  return services.resetEmployeePassword(modal.employee.id, {
                    password: values.password,
                  });
                }
                if (modal.type === "holiday")
                  return services.addHoliday(values);
                if (modal.type === "ticket") return services.addTicket(values);
                if (modal.type === "payslip") {
                  const file = values.file;
                  const uploadId = await uploadPdf(file, "payslip");
                  return services.uploadPayslip({
                    employee_id: values.employee_id,
                    month: values.month,
                    uploadId,
                  });
                }
                if (modal.type === "leave") {
                  const file = values.document;
                  const documentUploadId = file?.size
                    ? await uploadPdf(file, "leave")
                    : undefined;
                  return services.applyLeave({
                    type: values.type,
                    from: values.from,
                    to: values.to,
                    reason: values.reason,
                    ...(documentUploadId ? { documentUploadId } : {}),
                  });
                }
              }, modal.type === "password" ? "Password reset successfully" : undefined)}
            >
              <div className="form-grid">
                {modal.type === "employee" && (
                  <EmployeeFields
                    employee={modal.employee}
                    admin={admin}
                    managers={data.employees.filter(
                      (employee) =>
                        employee.role === "Manager" &&
                        employee.status === "Active",
                    )}
                  />
                )}{" "}
                {modal.type === "password" && (
                  <>
                    <p className="help full">
                      Set a new password for {modal.employee.name}. Their
                      current password cannot be viewed, and active sessions
                      will be signed out.
                    </p>
                    <Field
                      label="New password (12+ characters)"
                      name="password"
                      type="password"
                      minLength={12}
                      maxLength={72}
                      autoComplete="new-password"
                    />
                    <Field
                      label="Confirm new password"
                      name="confirmPassword"
                      type="password"
                      minLength={12}
                      maxLength={72}
                      autoComplete="new-password"
                    />
                  </>
                )}
                {modal.type === "holiday" && (
                  <>
                    <Field label="Date" name="date" type="date" />
                    <Field label="Holiday name" name="name" maxLength={120} />
                  </>
                )}
                {modal.type === "ticket" && (
                  <>
                    <Field label="Subject" name="subject" maxLength={200} />
                    <Field label="Priority" name="priority" value="Normal">
                      {["Low", "High", "Medium", "Normal"].map((priority) => (
                        <option key={priority}>{priority}</option>
                      ))}
                    </Field>
                    <label className="form-group full">
                      <span>Description</span>
                      <textarea name="description" maxLength={2000} required />
                    </label>
                  </>
                )}
                {modal.type === "leave" && (
                  <>
                    <Field label="Leave type" name="type">
                      {["Paid Leave", "Sick Leave", "Casual Leave"].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </Field>
                    <Field label="From" name="from" type="date" />
                    <Field label="To" name="to" type="date" />
                    <Field label="Reason" name="reason" maxLength={2000} />
                    <Field
                      label="Supporting PDF (maximum 5 MB; required for sick leave over 3 days)"
                      name="document"
                      type="file"
                      accept="application/pdf"
                      required={false}
                    />
                    <p className="help">
                      Weekends and holidays are excluded. The monthly paid leave
                      cap is 18 working days; excess days count as loss of pay.
                      Available balance: {user.balance}.
                    </p>
                  </>
                )}
                {modal.type === "payslip" && (
                  <>
                    <Field label="Employee" name="employee_id">
                      {data.employees.map((e) => (
                        <option value={e.id} key={e.id}>
                          {e.name}
                        </option>
                      ))}
                    </Field>
                    <Field label="Month" name="month" type="month" />
                    <Field
                      label="PDF (maximum 5 MB)"
                      name="file"
                      type="file"
                      accept="application/pdf"
                    />
                  </>
                )}
              </div>
              <div className="modal-actions">
                <Button
                  variant="secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => setModal(null)}
                >
                  Cancel
                </Button>
                <Button disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
function EmployeeFields({ employee: e, admin, managers = [] }) {
  return (
    <>
      {!e && <Field label="Employee ID" name="id" maxLength={32} />}
      <Field label="Name" name="name" value={e?.name} maxLength={120} />
      <Field label="Email" name="email" type="email" value={e?.email} />
      {!e && (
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
        value={e?.department}
        readOnly={!admin}
      />
      <Field label="Role" name="role" value={e?.role || "Employee"}>
        {(admin ? ["Employee", "Manager", "Admin"] : [e?.role]).map((r) => (
          <option key={r}>{r}</option>
        ))}
      </Field>
      {admin && (
        <>
          <Field
            label="Direct manager (same department)"
            name="manager_id"
            value={e?.manager_id || ""}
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
        value={e?.balance ?? 18}
        readOnly={!admin}
      />
      <Field label="Status" name="status" value={e?.status || "Active"}>
        {(admin ? ["Active", "Inactive"] : [e?.status]).map((s) => (
          <option key={s}>{s}</option>
        ))}
      </Field>
      <Field
        label="Phone"
        name="phone"
        value={e?.phone}
        maxLength={32}
        required={false}
      />
      <Field
        label="Blood group"
        name="bloodGroup"
        value={e?.bloodGroup}
        maxLength={8}
        required={false}
      />
      <Field
        label="Address"
        name="address"
        value={e?.address}
        maxLength={500}
        required={false}
      />
    </>
  );
}
function Profile({ employee }) {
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
