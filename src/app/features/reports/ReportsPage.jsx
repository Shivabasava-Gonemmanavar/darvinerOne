import React from "react";
import { Button, Card } from "../../shared/ui.jsx";

export default function ReportsPage({
  isAdmin,
  reportMonth,
  setReportMonth,
  busy,
  downloadReport,
}) {
  return (
    <Card title="Monthly reports">
      <p className="help">
        Reports include{" "}
        {isAdmin ? "all employees" : "employees in your department"}. CSV files
        open in Excel.
      </p>
      <div className="actions">
        <input
          aria-label="Report month"
          type="month"
          value={reportMonth}
          onChange={(event) => setReportMonth(event.target.value)}
        />
        {["attendance", "leaves"].map((kind) => (
          <Button
            key={kind}
            disabled={busy || !reportMonth}
            onClick={() => downloadReport(kind)}
          >
            Download {kind}
          </Button>
        ))}
      </div>
    </Card>
  );
}
