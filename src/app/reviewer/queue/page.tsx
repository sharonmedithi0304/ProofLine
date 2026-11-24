"use client";

import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { loadStore, Submission } from "@/lib/proofline";

export default function ReviewQueuePage() {
  const [items] = useState<Submission[]>(() => loadStore().submissions.filter((item) => item.reviewer === "Jordan Lee"));
  const [filter, setFilter] = useState("All");
  const visible = items.filter((item) => filter === "All" || item.status === filter);
  return (
    <AppShell role="reviewer" title="Review queue">
      <div className="filter-bar"><label>Filter status<select value={filter} onChange={(event) => setFilter(event.target.value)}><option>All</option><option>Under Review</option><option>Changes Requested</option><option>Resubmitted</option><option>Approved</option><option>Rejected</option></select></label><span>{visible.length} cases</span></div>
      <div className="data-panel">{visible.map((item) => <Link className="submission-row" href={`/reviewer/submission/${item.id}`} key={item.id}><div><strong>{item.title}</strong><span>{item.id} · Submitted {new Date(item.submittedAt).toLocaleDateString()}</span></div><span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span><span className="row-arrow">→</span></Link>)}</div>
    </AppShell>
  );
}
