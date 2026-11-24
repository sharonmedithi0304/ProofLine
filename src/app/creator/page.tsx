"use client";

import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { loadStore, Submission } from "@/lib/proofline";

export default function CreatorPage() {
  const [items] = useState<Submission[]>(() => loadStore().submissions.filter((item) => item.creator === "Samira Khan"));
  const counts = (status: Submission["status"]) => items.filter((item) => item.status === status).length;

  return (
    <AppShell role="creator" title="Creator overview">
      <section className="metric-grid">
        <article><span>My submissions</span><strong>{items.length}</strong><small>Seeded demo and current session</small></article>
        <article><span>Changes requested</span><strong>{counts("Changes Requested")}</strong><small>Awaiting revision</small></article>
        <article><span>Approved</span><strong>{counts("Approved")}</strong><small>Human decisions</small></article>
        <article><span>Rejected</span><strong>{counts("Rejected")}</strong><small>Human decisions</small></article>
      </section>
      <div className="panel-heading"><div><p>Recent submissions</p><h2>Your content workflow</h2></div><Link className="primary-action" href="/creator/submissions">+ New submission</Link></div>
      <div className="data-panel">
        {items.map((item) => (
          <Link className="submission-row" href={`/creator/submission/${item.id}`} key={item.id}>
            <div><strong>{item.title}</strong><span>{item.id} · {item.format} · {item.findings.length} findings</span></div>
            <span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span>
            <span className="row-arrow">→</span>
          </Link>
        ))}
        {!items.length && <div className="empty-state"><h3>No submissions yet</h3><p>Create your first demo submission to begin the review workflow.</p></div>}
      </div>
    </AppShell>
  );
}
