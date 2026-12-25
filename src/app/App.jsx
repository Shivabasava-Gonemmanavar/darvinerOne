import React, { useEffect, useRef, useState } from "react";
import { api, downloadCsv, downloadData, services } from "../api/client.js";
import AttendancePage from "./features/attendance/AttendancePage.jsx";
import DashboardPage from "./features/dashboard/DashboardPage.jsx";
import HolidaysPage from "./features/holidays/HolidaysPage.jsx";
import LeavePage from "./features/leave/LeavePage.jsx";
import ModalHost from "./features/dialogs/ModalHost.jsx";
import PayslipsPage from "./features/payslips/PayslipsPage.jsx";
import ProfilePage from "./features/profile/ProfilePage.jsx";
import ReportsPage from "./features/reports/ReportsPage.jsx";
import TeamPage from "./features/team/TeamPage.jsx";
import TicketsPage from "./features/tickets/TicketsPage.jsx";
import Login from "./Login.jsx";
import AppShell from "./layout/AppShell.jsx";

const INITIAL_DATA = {
  employees: [],
  attendance: [],
  leaves: [],
  holidays: [],
  payslips: [],
  tickets: [],
};

const currentMonth = () =>
  new Date()
    .toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
    .slice(0, 7);

export default function App() {
  const [user, setUser] = useState(null);
  const [boot, setBoot] = useState(true);
  const [data, setData] = useState(INITIAL_DATA);
  const [page, setPage] = useState("dashboard");
  const [modal, setModal] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [reportMonth, setReportMonth] = useState(currentMonth);
  const activeUser = useRef(null);
  activeUser.current = user?.id;

  useEffect(() => {
    services
      .me()
      .then(setUser)
      .catch((requestError) => {
        if (requestError.status !== 401) setError(requestError.message);
      })
      .finally(() => setBoot(false));
  }, []);

  async function refresh() {
    const employeeId = activeUser.current;
    setLoading(true);
    try {
      const keys = Object.keys(INITIAL_DATA);
      const values = await Promise.all(keys.map((key) => services[key]()));
      const currentUser = await services.me();
      if (activeUser.current !== employeeId) return;
      setData(
        Object.fromEntries(keys.map((key, index) => [key, values[index]])),
      );
      setUser(currentUser);
    } catch (requestError) {
      if (requestError.status === 401) setUser(null);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) refresh().catch((requestError) => setError(requestError.message));
  }, [user?.id]);

  useEffect(() => {
    if (!user || busy || loading || modal) return;
    const sync = () => {
      if (document.visibilityState === "visible")
        refresh().catch((requestError) => setError(requestError.message));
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
        setData(INITIAL_DATA);
        setPage("dashboard");
        setError("");
      }
    };
    const markActivity = () => {
      lastActivity = Date.now();
    };
    const checkInactivity = () => {
      if (Date.now() - lastActivity >= 6 * 60 * 1000) signOutForInactivity();
    };
    const events = [
      "pointerdown",
      "pointermove",
      "keydown",
      "scroll",
      "touchstart",
    ];
    events.forEach((event) =>
      window.addEventListener(event, markActivity, { passive: true }),
    );
    const timer = setInterval(checkInactivity, 1000);
    return () => {
      clearInterval(timer);
      events.forEach((event) =>
        window.removeEventListener(event, markActivity),
      );
    };
  }, [user?.id]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function performAction(action, message = "Saved successfully") {
    setBusy(true);
    setError("");
    try {
      await action();
      setModal(null);
      await refresh();
      setNotice(message);
    } catch (actionError) {
      setError(actionError.message);
      if (actionError.status === 401) setUser(null);
    } finally {
      setBusy(false);
    }
  }

  function openModal(type, employee) {
    setModal({ type, ...(employee ? { employee } : {}) });
  }

  function navigate(nextPage) {
    setPage(nextPage);
    setSearch("");
    setFilterMonth("");
    setMenuOpen(false);
    setError("");
  }

  async function logout() {
    try {
      await services.logout();
    } catch (logoutError) {
      setError(logoutError.message);
    } finally {
      setUser(null);
      setData(INITIAL_DATA);
      setPage("dashboard");
    }
  }

  async function downloadPdf(path, type) {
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
    } catch (downloadError) {
      setError(downloadError.message);
    }
  }

  async function downloadReport(kind) {
    setBusy(true);
    setError("");
    try {
      const rows = await services.report(kind, reportMonth);
      if (!rows.length) setNotice("No records found for this month");
      else downloadCsv(rows, `${kind}-${reportMonth}.csv`);
    } catch (reportError) {
      setError(reportError.message);
    } finally {
      setBusy(false);
    }
  }

  const filterRows = (rows) =>
    rows.filter((row) =>
      Object.values(row).join(" ").toLowerCase().includes(search.toLowerCase()),
    );

  if (boot) return <div className="login-screen">Loading Darviner One…</div>;
  if (!user) {
    return (
      <>
        {error && (
          <div className="global-error" role="alert">
            {error}
          </div>
        )}
        <Login
          onLogin={(loggedInUser) => {
            setError("");
            setData(INITIAL_DATA);
            setPage("dashboard");
            setModal(null);
            setUser(loggedInUser);
          }}
        />
      </>
    );
  }

  const isAdmin = user.role === "Admin";
  const isManager = user.role === "Manager";
  const isStaff = isAdmin || isManager;
  const ownLeaves = data.leaves.filter(
    (leave) => leave.employee_id === user.id,
  );
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const todayAttendance = data.attendance.find(
    (record) => record.employee_id === user.id && record.date === today,
  );

  let pageContent;
  switch (page) {
    case "dashboard":
      pageContent = (
        <DashboardPage
          user={user}
          today={today}
          todayAttendance={todayAttendance}
          ownLeaves={ownLeaves}
          data={data}
          busy={busy}
          act={(name, message) =>
            performAction(() => services[name](), message)
          }
          openModal={openModal}
        />
      );
      break;
    case "attendance":
      pageContent = (
        <AttendancePage
          attendance={data.attendance}
          todayAttendance={todayAttendance}
          busy={busy}
          act={(name, message) =>
            performAction(() => services[name](), message)
          }
          search={search}
          setSearch={setSearch}
          month={filterMonth}
          setMonth={setFilterMonth}
          filterRows={filterRows}
        />
      );
      break;
    case "leave":
    case "approvals":
      pageContent = (
        <LeavePage
          page={page}
          leaves={data.leaves}
          user={user}
          busy={busy}
          download={downloadPdf}
          filterRows={filterRows}
          search={search}
          setSearch={setSearch}
          month={filterMonth}
          setMonth={setFilterMonth}
          openModal={openModal}
          onDecision={(id, status) =>
            performAction(
              () => services.decide(id, status),
              `Leave ${status.toLowerCase()}`,
            )
          }
        />
      );
      break;
    case "holidays":
      pageContent = (
        <HolidaysPage
          holidays={data.holidays}
          isAdmin={isAdmin}
          openModal={openModal}
        />
      );
      break;
    case "team":
      pageContent = (
        <TeamPage
          employees={data.employees}
          isAdmin={isAdmin}
          isManager={isManager}
          search={search}
          setSearch={setSearch}
          filterRows={filterRows}
          openModal={openModal}
          currentUserId={user.id}
        />
      );
      break;
    case "payslips":
      pageContent = (
        <PayslipsPage
          payslips={data.payslips}
          isAdmin={isAdmin}
          search={search}
          setSearch={setSearch}
          month={filterMonth}
          setMonth={setFilterMonth}
          filterRows={filterRows}
          download={downloadPdf}
          openModal={openModal}
        />
      );
      break;
    case "reports":
      pageContent = (
        <ReportsPage
          isAdmin={isAdmin}
          reportMonth={reportMonth}
          setReportMonth={setReportMonth}
          busy={busy}
          downloadReport={downloadReport}
        />
      );
      break;
    case "tickets":
      pageContent = (
        <TicketsPage
          tickets={data.tickets}
          isStaff={isStaff}
          busy={busy}
          search={search}
          setSearch={setSearch}
          filterRows={filterRows}
          openModal={openModal}
          resolveTicket={(ticket) =>
            performAction(() =>
              services.resolveTicket(
                ticket.id,
                ticket.status === "Open" ? "Resolved" : "Open",
              ),
            )
          }
        />
      );
      break;
    case "profile":
      pageContent = <ProfilePage employee={user} />;
      break;
    default:
      pageContent = (
        <DashboardPage
          user={user}
          today={today}
          todayAttendance={todayAttendance}
          ownLeaves={ownLeaves}
          data={data}
          busy={busy}
          act={(name, message) =>
            performAction(() => services[name](), message)
          }
          openModal={openModal}
        />
      );
  }

  return (
    <>
      <AppShell
        user={user}
        page={page}
        open={menuOpen}
        setOpen={setMenuOpen}
        navigate={navigate}
        logout={logout}
        loading={loading}
        error={error}
      >
        {pageContent}
      </AppShell>
      {notice && (
        <div className="toast-container" role="status">
          <div className="toast">{notice}</div>
        </div>
      )}
      <ModalHost
        modal={modal}
        close={() => {
          if (!busy) setModal(null);
        }}
        error={error}
        busy={busy}
        isAdmin={isAdmin}
        user={user}
        employees={data.employees}
        runAction={performAction}
      />
    </>
  );
}
