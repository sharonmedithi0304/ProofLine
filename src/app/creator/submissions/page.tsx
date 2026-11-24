"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { loadStore, runDemoAnalysis, saveStore, Submission } from "@/lib/proofline";

export default function CreatorSubmissionsPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [format, setFormat] = useState<Submission["format"]>("Text");
  const [items] = useState<Submission[]>(() => loadStore().submissions.filter((item) => item.creator === "Samira Khan"));
  const [error, setError] = useState("");


  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || content.trim().length < 10) {
      setError("Add a title and at least 10 characters of content.");
      return;
    }
    const store = loadStore();
    const id = `PL-${1043 + store.submissions.length}`;
    const at = new Date().toISOString();
    const item: Submission = {
      id, title: title.trim(), content: content.trim(), format, creator: "Samira Khan", submittedAt: at,
      status: "Under Review", reviewer: "Jordan Lee", findings: runDemoAnalysis(content, format),
      comments: [], revisions: [], history: [
        { action: "Submitted for review", actor: "Samira Khan", at, detail: "DEMO submission created and submitted" },
      ],
    };
    store.submissions.unshift(item);
    saveStore(store);
    router.push(`/creator/submission/${id}`);
  }

  return (
    <AppShell role="creator" title="New submission">
      <div className="creator-form-layout">
        <form className="data-panel form-panel" onSubmit={submit}>
          <p className="panel-kicker">Creator submission</p>
          <h2>Submit content for review</h2>
          <label>Submission title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Campaign or asset name" /></label>
          <label>Content format<select value={format} onChange={(event) => setFormat(event.target.value as Submission["format"])}><option>Text</option><option>Image</option><option>PDF</option></select></label>
          <label>Content<textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="Paste or enter the content that should be reviewed..." /></label>
          {format !== "Text" && <p className="inline-note">File selection is represented as text metadata in this demo. OCR and PDF extraction are not performed.</p>}
          {error && <p className="field-error" role="alert">{error}</p>}
          <button className="primary-action" type="submit">Submit for review</button>
        </form>
        <aside className="data-panel side-panel">
          <p className="panel-kicker">Submission guidance</p>
          <h2>Before submission</h2>
          <ul><li>Use the claim or wording that will be published.</li><li>Absolute promotional claims need evidence.</li><li>The demo engine is deterministic and clearly labelled.</li></ul>
        </aside>
      </div>
      <div className="panel-heading compact"><div><p>Current submissions</p><h2>Your history</h2></div></div>
      <div className="data-panel">
        {items.map((item) => <a className="submission-row" href={`/creator/submission/${item.id}`} key={item.id}><div><strong>{item.title}</strong><span>{item.id} · {item.format}</span></div><span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span></a>)}
      </div>
    </AppShell>
  );
}
