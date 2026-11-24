"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Evidence, loadStore } from "@/lib/proofline";

export default function EvidencePage() {
  const [items] = useState<Evidence[]>(() => loadStore().evidence);
  const [query, setQuery] = useState("");
  const visible = items.filter((item) => `${item.title} ${item.publisher} ${item.associatedClaim}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <AppShell role="admin" title="Evidence vault">
      <div className="filter-bar"><label>Search evidence<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, publisher, or claim" /></label><span>{visible.length} records</span></div>
      <div className="data-panel">{visible.map((item) => <article className="manage-row evidence-row" key={item.id}><div><strong>{item.title}</strong><span>{item.publisher} · {item.relation}</span><p>{item.excerpt}</p><small>{item.disclosure}</small></div></article>)}{!visible.length && <div className="empty-state"><h3>No matching evidence</h3></div>}</div>
    </AppShell>
  );
}
