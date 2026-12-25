export const PAGE_TITLES = {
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

export function navigationForRole(role) {
  const staff = role === "Admin" || role === "Manager";
  return [
    "dashboard",
    "attendance",
    "payslips",
    "leave",
    "holidays",
    ...(staff ? ["team", "approvals", "reports"] : []),
    "tickets",
    "profile",
  ];
}
