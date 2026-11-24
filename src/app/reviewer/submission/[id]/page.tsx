"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { loadStore, saveStore, Submission } from "@/lib/proofline";
import {
  AttachmentError,
  getReviewerImageUrl,
} from "@/lib/submission-attachments";

type ImagePreviewState =
  | { status: "idle" | "loading" }
  | { status: "ready"; url: string }
  | { status: "unavailable" | "access-denied" | "invalid-url" };

export default function ReviewerSubmissionPage() {
  const params = useParams();
  const [item, setItem] = useState<Submission | null>(() => loadStore().submissions.find((entry) => entry.id === params.id) || null);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [imagePreview, setImagePreview] = useState<ImagePreviewState>({ status: "idle" });
  const [imageRetry, setImageRetry] = useState(0);
  const imagePath = item?.attachment?.path;
  const imageOrganizationId = item?.attachment?.organizationId;
  const imageSubmissionId = item?.id;
  const isImageSubmission = item?.format === "Image";

  useEffect(() => {
    let active = true;
    if (isImageSubmission) {
      void Promise.resolve().then(async () => {
        if (!active) return;
        if (!imagePath || !imageOrganizationId || !imageSubmissionId) {
          setImagePreview({ status: "unavailable" });
          return;
        }

        setImagePreview({ status: "loading" });
        try {
          const url = await getReviewerImageUrl(
            { path: imagePath, organizationId: imageOrganizationId },
            imageSubmissionId,
          );
          if (active) setImagePreview({ status: "ready", url });
        } catch (error: unknown) {
          if (!active) return;
          if (error instanceof AttachmentError) {
            setImagePreview({
              status:
                error.code === "access-denied" || error.code === "unauthenticated"
                  ? "access-denied"
                  : error.code === "invalid-url" || error.code === "invalid-attachment"
                    ? "invalid-url"
                    : "unavailable",
            });
            return;
          }
          setImagePreview({ status: "unavailable" });
        }
      });
    }

    return () => {
      active = false;
    };
  }, [imageOrganizationId, imagePath, imageRetry, imageSubmissionId, isImageSubmission]);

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
          {item.format === "Image" ? (
            <section className="content-box reviewer-image-box" aria-live="polite">
              <h3>Submitted image</h3>
              {(imagePreview.status === "idle" || imagePreview.status === "loading") && <p role="status">Loading private image…</p>}
              {imagePreview.status === "ready" && (
                <figure>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagePreview.url}
                    alt={`Submitted image${item.attachment?.name ? `: ${item.attachment.name}` : ""}`}
                    onError={() => setImagePreview({ status: "unavailable" })}
                  />
                  <figcaption>
                    <span>{item.attachment?.name || "Submitted image"}</span>
                    <a href={imagePreview.url} target="_blank" rel="noreferrer">Open full-size image</a>
                  </figcaption>
                </figure>
              )}
              {imagePreview.status === "unavailable" && (
                <div className="attachment-message" role="status">
                  <p>This attachment is unavailable. It may be missing, expired, or temporarily inaccessible.</p>
                  <button type="button" className="secondary-action" onClick={() => setImageRetry((value) => value + 1)}>Retry</button>
                </div>
              )}
              {imagePreview.status === "access-denied" && (
                <p className="attachment-message" role="alert">Access denied. Sign in with an authorized reviewer account in this organization to view the image.</p>
              )}
              {imagePreview.status === "invalid-url" && (
                <p className="attachment-message" role="alert">The attachment reference or secure image URL is invalid. Ask an administrator to verify the submission record.</p>
              )}
            </section>
          ) : (
            <section className="content-box"><h3>Submitted content</h3><p>{item.content}</p></section>
          )}
          {item.format === "Image" ? (
            <section>
              <h3>Automated findings</h3>
              <p className="automated-label">DEMO ANALYSIS — Deterministic rules only</p>
              <p className="inline-note">OCR and visual analysis were not performed. No findings or evidence associations were generated for this image.</p>
            </section>
          ) : (
            <section>
              <h3>Automated findings</h3>
              <p className="automated-label">DEMO ANALYSIS — Deterministic rules; verdicts are not probabilities</p>
              {item.findings.map((finding) => <article className="finding-card compact-finding" key={finding.id}><div className="finding-top"><span className={`severity ${finding.severity.toLowerCase()}`}>{finding.severity}</span><span>{finding.category}</span></div><h3>{finding.title}</h3><p className="finding-verdict">{finding.verdict} · Deterministic rule result, not a probability</p><p>{finding.explanation}</p><div className="finding-guideline"><strong>Guideline:</strong> {finding.guidelineTitle}</div><div className="finding-guideline"><strong>Evidence:</strong> {finding.evidenceTitle}</div><div className="correction"><strong>Suggested correction</strong><p>{finding.correction}</p></div></article>)}
            </section>
          )}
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
