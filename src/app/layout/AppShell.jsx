import React from "react";
import { PAGE_TITLES, navigationForRole } from "../navigation.js";

export default function AppShell({
  user,
  page,
  open,
  setOpen,
  navigate,
  logout,
  loading,
  error,
  children,
}) {
  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-logo">D</div>
          <div>
            <h2>Darviner One</h2>
            <span>Leave &amp; Attendance</span>
          </div>
        </div>
        <nav aria-label="Main navigation">
          {navigationForRole(user.role).map((item) => (
            <button
              key={item}
              className={`nav-item ${page === item ? "active" : ""}`}
              aria-current={page === item ? "page" : undefined}
              onClick={() => navigate(item)}
            >
              {PAGE_TITLES[item]}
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
                .map((name) => name[0])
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
            <h1>{PAGE_TITLES[page]}</h1>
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
          {children}
        </section>
      </main>
    </div>
  );
}
