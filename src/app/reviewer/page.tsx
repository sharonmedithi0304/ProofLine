"use client";

import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { loadStore, Submission } from "@/lib/proofline";

export default function ReviewerPage() {
  const [items] = useState<Submission[]>(() => loadStore().submissions.filter((item) => item.reviewer === "Jordan Lee"));
  return (
    <AppShell role="reviewer" title="Review overview">
      <section className="metric-grid">
        <article><span>Assigned cases</span><strong>{items.length}</strong><small>Demo review queue</small></article>
        <article><span>Pending action</span><strong>{items.filter((item) => item.status === "Under Review" || item.status === "Resubmitted").length}</strong><small>Under review or resubmitted</small></article>
        <article><span>Changes requested</span><strong>{items.filter((item) => item.status === "Changes Requested").length}</strong><small>Human review decisions</small></article>
        <article><span>Final decisions</span><strong>{items.filter((item) => item.status === "Approved" || item.status === "Rejected").length}</strong><small>Approved or rejected</small></article>
      </section>
      <div className="panel-heading"><div><p>Priority queue</p><h2>Assigned submissions</h2></div><Link className="primary-action" href="/reviewer/queue">Open queue</Link></div>
      <div className="data-panel">{items.map((item) => <Link className="submission-row" href={`/reviewer/submission/${item.id}`} key={item.id}><div><strong>{item.title}</strong><span>{item.id} · {item.creator} · {item.findings.filter((finding) => finding.severity === "High").length} high severity</span></div><span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span><span className="row-arrow">→</span></Link>)}</div>
    </AppShell>
  );
}
