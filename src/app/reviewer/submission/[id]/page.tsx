"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { loadStore, saveStore, Submission } from "@/lib/proofline";

export default function ReviewerSubmissionPage() {
  const params = useParams();
  const [item, setItem] = useState<Submission | null>(() => loadStore().submissions.find((entry) => entry.id === params.id) || null);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");


  function decide(decision: "Changes Requested" | "Approved" | "Rejected") {
    if (!item) return;
    if (!reason.trim() && decision !== "Approved") return;
    const store = loadStore();
    const found = store.submissions.find((entry) => entry.id === item.id);
    if (!found) return;
    const at = new Date().toISOString();
    found.status = decision;
    found.decision = { actor: "Jordan Lee", decision, reason: reason.trim() || "Content meets the configured demo review criteria.", at };
    found.history.push({ action: decision, actor: "Jordan Lee", at, detail: found.decision.reason });
    if (comment.trim()) found.comments.push({ actor: "Jordan Lee", text: comment.trim(), at });
    saveStore(store);
    setItem(found);
  }

  if (!item) return <AppShell role="reviewer" title="Submission"><div className="empty-state"><h2>Submission not found</h2></div></AppShell>;
  return (
    <AppShell role="reviewer" title={item.title}>
      <div className="detail-layout">
        <main className="data-panel detail-main">
          <div className="detail-header"><div><p className="panel-kicker">{item.id} · {item.format}</p><h2>{item.title}</h2></div><span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span></div>
          <section className="content-box"><h3>Submitted content</h3><p>{item.content}</p></section>
          <section><h3>Automated findings</h3><p className="automated-label">DEMO ANALYSIS — Simulated verification</p>{item.findings.map((finding) => <article className="finding-card compact-finding" key={finding.id}><div className="finding-top"><span className={`severity ${finding.severity.toLowerCase()}`}>{finding.severity}</span><span>{finding.category}</span></div><h3>{finding.title}</h3><p className="finding-verdict">{finding.verdict} · {finding.confidence}% confidence</p><p>{finding.explanation}</p><div className="finding-guideline"><strong>Guideline:</strong> {finding.guidelineTitle}</div><div className="finding-guideline"><strong>Evidence:</strong> {finding.evidenceTitle}</div><div className="correction"><strong>Suggested correction</strong><p>{finding.correction}</p></div></article>)}</section>
        </main>
        <aside className="data-panel side-panel review-controls">
          <p className="panel-kicker">Human review decision</p>
          <label>Decision reason<textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain the reviewer decision" /></label>
          <label>Comment<input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Optional feedback for the creator" /></label>
          {item.decision ? <div className="decision-box"><strong>{item.decision.decision}</strong><p>{item.decision.reason}</p><small>{item.decision.actor}</small></div> : <>
            <button type="button" className="primary-action" onClick={() => decide("Approved")}>Approve</button>
            <button type="button" className="secondary-action" onClick={() => decide("Changes Requested")}>Request changes</button>
            <button type="button" className="danger-action" onClick={() => decide("Rejected")}>Reject</button>
          </>}
        </aside>
      </div>
    </AppShell>
  );
}
