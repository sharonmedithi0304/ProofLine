"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import {
  loadStore,
  saveStore,
  Submission,
} from "@/lib/proofline";
import {
  attachCreatorSubmissionFile,
  CreatorSubmissionError,
  CreatorWorkspace,
  CreatorSubmissionRecord,
  displaySubmissionStatus,
  getCreatorSubmission,
  resolveCreatorWorkspace,
  RevisionRecord,
  SubmissionFileRecord,
} from "@/lib/supabase/creator-submissions";

type SubmissionDetail =
  | { kind: "demo"; item: Submission }
  | {
      kind: "authenticated";
      workspace: CreatorWorkspace;
      submission: CreatorSubmissionRecord;
      files: SubmissionFileRecord[];
      revisions: RevisionRecord[];
    };

type DetailStatus = "loading" | "ready" | "error" | "not-found";

export default function CreatorSubmissionPage() {
  const params = useParams<{ id: string }>();
  const submissionId = params.id;
  const router = useRouter();
  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [status, setStatus] = useState<DetailStatus>("loading");
  const [content, setContent] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDetail() {
      try {
        const workspace = await resolveCreatorWorkspace();
        if (workspace.kind === "demo") {
          const item =
            loadStore().submissions.find(
              (entry) =>
                entry.id === submissionId && entry.creator === workspace.name,
            ) ?? null;
          if (!active) return;
          if (!item) {
            setStatus("not-found");
            return;
          }
          setDetail({ kind: "demo", item });
          setContent(item.content);
          setStatus("ready");
          return;
        }

        const result = await getCreatorSubmission(workspace, submissionId);
        if (!active) return;
        setDetail({ kind: "authenticated", workspace, ...result });
        setContent(result.submission.content);
        setStatus("ready");
      } catch (loadError) {
        if (!active) return;
        if (
          loadError instanceof CreatorSubmissionError &&
          loadError.code === "not-found"
        ) {
          setStatus("not-found");
        } else {
          setStatus("error");
        }
      }
    }

    void loadDetail();
    return () => {
      active = false;
    };
  }, [submissionId]);

  function saveDemoRevision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      detail?.kind !== "demo" ||
      detail.item.status !== "Changes Requested" ||
      content.trim().length < 10
    ) {
      setError("Enter at least 10 characters of revised content.");
      return;
    }

    const store = loadStore();
    const found = store.submissions.find(
      (entry) => entry.id === detail.item.id,
    );
    if (!found) {
      setError("This demo submission could not be found.");
      return;
    }

    const at = new Date().toISOString();
    const noteText = note.trim() || "Creator revision";
    found.content = content.trim();
    found.status = "Resubmitted";
    found.revisions.push({ content: content.trim(), at, note: noteText });
    found.history.push({
      action: "Revision submitted",
      actor: detail.item.creator,
      at,
      detail: noteText,
    });
    found.comments.push({
      actor: detail.item.creator,
      text: noteText,
      at,
    });
    saveStore(store);
    setDetail({ kind: "demo", item: found });
    setError("");
    router.refresh();
  }

  async function retryAttachment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      detail?.kind !== "authenticated" ||
      detail.files.length > 0 ||
      !attachmentFile ||
      detail.submission.content_format === "Text"
    ) {
      return;
    }

    setIsUploadingAttachment(true);
    setAttachmentError("");
    try {
      await attachCreatorSubmissionFile(
        detail.workspace,
        detail.submission.id,
        attachmentFile,
      );
      const updated = await getCreatorSubmission(
        detail.workspace,
        detail.submission.id,
      );
      setDetail({ kind: "authenticated", workspace: detail.workspace, ...updated });
      setAttachmentFile(null);
    } catch (uploadError) {
      setAttachmentError(
        uploadError instanceof CreatorSubmissionError &&
          uploadError.code === "attachment-partial"
          ? "The file uploaded but its record could not be saved or cleaned up. Contact your administrator before retrying."
          : "The attachment could not be saved. Check the file and workspace access, then try again.",
      );
    } finally {
      setIsUploadingAttachment(false);
    }
  }

  if (status === "loading") {
    return <AppShell role="creator" title="Submission"><div className="empty-state" role="status">Loading submission…</div></AppShell>;
  }
  if (status === "error") {
    return <AppShell role="creator" title="Submission"><div className="empty-state" role="alert"><h2>Submission could not be loaded</h2><p>Check your workspace access and connection, then reload this page.</p></div></AppShell>;
  }
  if (status === "not-found" || !detail) {
    return <AppShell role="creator" title="Submission"><div className="empty-state"><h2>Submission not found</h2><p>This submission may not belong to your workspace account.</p></div></AppShell>;
  }

  if (detail.kind === "authenticated") {
    const item = detail.submission;
    const displayStatus = displaySubmissionStatus(item.status);
    return (
      <AppShell role="creator" title={item.title}>
        <div className="detail-layout">
          <main className="data-panel detail-main">
            <div className="detail-header"><div><p className="panel-kicker">{item.id} · {item.content_format}</p><h2>{item.title}</h2></div><span className={`status ${displayStatus.toLowerCase().replaceAll(" ", "-")}`}>{displayStatus}</span></div>
            {item.content_format === "Text" ? (
              <section className="content-box"><h3>Submitted content</h3><p>{item.content}</p></section>
            ) : (
              <section className="content-box attachment-summary">
                <h3>{item.content_format} attachments</h3>
                {detail.files.length ? detail.files.map((file) => (
                  <div key={file.id}>
                    <strong>{file.original_filename}</strong>
                    <span>{file.file_size_bytes < 1048576 ? `${Math.max(1, Math.round(file.file_size_bytes / 1024))} KB` : `${(file.file_size_bytes / 1048576).toFixed(1)} MB`}</span>
                  </div>
                )) : (
                  <>
                    <p>No attachment is currently associated with this submission.</p>
                    <form className="attachment-retry-form" onSubmit={retryAttachment}>
                      <label>Attach file<input type="file" accept={item.content_format === "Image" ? "image/png,image/jpeg,image/webp" : "application/pdf,.pdf"} onChange={(event) => setAttachmentFile(event.target.files?.[0] ?? null)} /></label>
                      {attachmentError && <p className="field-error" role="alert">{attachmentError}</p>}
                      <button type="submit" className="secondary-action" disabled={!attachmentFile || isUploadingAttachment}>{isUploadingAttachment ? "Saving attachment…" : "Upload attachment"}</button>
                    </form>
                  </>
                )}
              </section>
            )}
            <section>
              <h3>Revision history</h3>
              {detail.revisions.length ? detail.revisions.map((revision) => (
                <article className="finding-card compact-finding" key={revision.id}>
                  <div className="finding-top"><strong>Revision {revision.revision_number}</strong><span>{new Date(revision.created_at).toLocaleString()}</span></div>
                  {revision.note && <p>{revision.note}</p>}
                  <p>{revision.content}</p>
                </article>
              )) : <p className="inline-note">No revisions have been recorded.</p>}
              {displayStatus === "Changes Requested" && (
                <p className="inline-note">Revision submission is not enabled for authenticated records in this phase.</p>
              )}
            </section>
          </main>
          <aside className="data-panel side-panel">
            <p className="panel-kicker">Submission details</p>
            <p>Submitted {new Date(item.submitted_at).toLocaleString()}</p>
            <p>Last updated {new Date(item.updated_at).toLocaleString()}</p>
          </aside>
        </div>
      </AppShell>
    );
  }

  const item = detail.item;
  return (
    <AppShell role="creator" title={item.title}>
      <div className="detail-layout">
        <main className="data-panel detail-main">
          <div className="detail-header"><div><p className="panel-kicker">{item.id} · {item.format}</p><h2>{item.title}</h2></div><span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span></div>
          {item.status === "Changes Requested" ? (
            <form className="revision-box" onSubmit={saveDemoRevision}>
              <h3>Revise this demo submission</h3>
              <label>Content<textarea value={content} onChange={(event) => setContent(event.target.value)} /></label>
              <label>Revision note<input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Describe what you changed" /></label>
              {error && <p className="field-error" role="alert">{error}</p>}
              <button type="submit" className="primary-action">Save revision and resubmit</button>
            </form>
          ) : item.format === "Text" ? (
            <section className="content-box"><h3>Submitted content</h3><p>{item.content}</p></section>
          ) : (
            <section className="content-box attachment-summary">
              <h3>{item.format} attachment</h3>
              {item.attachment ? <div><strong>{item.attachment.name}</strong><span>{item.attachment.size < 1048576 ? `${Math.max(1, Math.round(item.attachment.size / 1024))} KB` : `${(item.attachment.size / 1048576).toFixed(1)} MB`}</span></div> : <p>{item.content}</p>}
            </section>
          )}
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
