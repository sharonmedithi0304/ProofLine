"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { loadStore, saveStore, Submission } from "@/lib/proofline";

export default function CreatorSubmissionPage() {
  const params = useParams();
  const router = useRouter();
  const initial = loadStore().submissions.find((entry) => entry.id === params.id) || null;
  const [item, setItem] = useState<Submission | null>(initial);
  const [content, setContent] = useState(initial?.content || "");
  const [note, setNote] = useState("");


  function saveRevision() {
    if (!item || content.trim().length < 10) return;
    const store = loadStore();
    const at = new Date().toISOString();
    const found = store.submissions.find((entry) => entry.id === item.id);
    if (!found) return;
    found.content = content.trim();
    found.status = "Resubmitted";
    found.revisions.push({ content: content.trim(), at, note: note.trim() || "Creator revision" });
    found.history.push({ action: "Revision submitted", actor: "Samira Khan", at, detail: note.trim() || "Content revised and resubmitted" });
    found.comments.push({ actor: "Samira Khan", text: note.trim() || "Revision submitted.", at });
    saveStore(store);
    setItem(found);
    router.refresh();
  }

  if (!item) return <AppShell role="creator" title="Submission"><div className="empty-state"><h2>Submission not found</h2></div></AppShell>;

  return (
    <AppShell role="creator" title={item.title}>
      <div className="detail-layout">
        <main className="data-panel detail-main">
          <div className="detail-header"><div><p className="panel-kicker">{item.id} · {item.format}</p><h2>{item.title}</h2></div><span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span></div>
          {item.status === "Changes Requested" || item.status === "Resubmitted" ? (
            <section className="revision-box"><h3>{item.status === "Changes Requested" ? "Revise this submission" : "Revision submitted"}</h3><label>Content<textarea value={content} onChange={(event) => setContent(event.target.value)} /></label><label>Revision note<input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Describe what you changed" /></label>{item.status === "Changes Requested" && <button type="button" className="primary-action" onClick={saveRevision}>Save revision and resubmit</button>}</section>
          ) : <section className="content-box"><h3>Submitted content</h3><p>{item.content}</p></section>}
          <section><h3>Automated findings</h3><p className="automated-label">DEMO ANALYSIS — Simulated verification</p>{item.findings.map((finding) => <article className="finding-card compact-finding" key={finding.id}><div className="finding-top"><span className={`severity ${finding.severity.toLowerCase()}`}>{finding.severity}</span><span>{finding.category}</span></div><h3>{finding.title}</h3><p>{finding.explanation}</p><div className="correction"><strong>Suggested correction</strong><p>{finding.correction}</p></div></article>)}</section>
        </main>
        <aside className="data-panel side-panel">
          <p className="panel-kicker">Review feedback</p>
          {item.comments.map((comment, index) => <div className="comment" key={index}><strong>{comment.actor}</strong><p>{comment.text}</p><small>{new Date(comment.at).toLocaleString()}</small></div>)}
          {item.decision && <div className="decision-box"><p className="panel-kicker">Human decision</p><strong>{item.decision.decision}</strong><p>{item.decision.reason}</p><small>{item.decision.actor} · {new Date(item.decision.at).toLocaleString()}</small></div>}
        </aside>
      </div>
    </AppShell>
  );
}
