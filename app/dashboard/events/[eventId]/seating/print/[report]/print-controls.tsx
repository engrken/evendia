"use client";

import Link from "next/link";

export function SeatingPrintControls({ eventId }: { eventId: string }) {
  return (
    <div className="seating-print-toolbar">
      <Link href={"/dashboard/events/" + encodeURIComponent(eventId) + "/seating"}>← Back to seating planner</Link>
      <button type="button" onClick={() => window.print()}>Print / Save as PDF</button>
    </div>
  );
}
