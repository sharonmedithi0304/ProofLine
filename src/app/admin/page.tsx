"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { loadStore, Submission } from "@/lib/proofline";

export default function AdminPage() {
  const [items] = useState<Submission[]>(() => loadStore().submissions);
  const count = (status: Submission["status"]) => items.filter((item) => item.status === status).length;
  const categories = items.flatMap((item) => item.findings).reduce<Record<string, number>>((result, finding) => {
    result[finding.category] = (result[finding.category] || 0) + 1;
    return result;
  }, {});
  return (
    <AppShell role="admin" title="Organization overview">
      <section className="metric-grid">
        <article><span>Total submissions</span><strong>{items.length}</strong><small>Seeded plus local demo data</small></article>
        <article><span>Pending review</span><strong>{count("Under Review") + count("Resubmitted")}</strong><small>Requires reviewer action</small></article>
        <article><span>Changes requested</span><strong>{count("Changes Requested")}</strong><small>Awaiting creator revision</small></article>
        <article><span>Final decisions</span><strong>{count("Approved") + count("Rejected")}</strong><small>Human decisions only</small></article>
      </section>
      <div className="admin-grid">
        <section className="data-panel"><p className="panel-kicker">Governance insights</p><h2>Finding categories</h2>{Object.entries(categories).map(([category, value]) => <div className="category-row" key={category}><span>{category}</span><strong>{value}</strong></div>)}</section>
        <section className="data-panel"><p className="panel-kicker">Review activity</p><h2>Recent submissions</h2>{items.slice(0, 5).map((item) => <div className="activity-row" key={item.id}><div><strong>{item.title}</strong><small>{item.id} · {item.creator}</small></div><span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span></div>)}</section>
      </div>
    </AppShell>
  );
}
