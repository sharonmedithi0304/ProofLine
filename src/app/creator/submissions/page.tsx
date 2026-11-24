"use client";

import Link from "next/link";
import { ChangeEvent, DragEvent, FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { loadStore, runDemoAnalysis, saveStore, Submission } from "@/lib/proofline";
import {
  attachCreatorSubmissionFile,
  createCreatorSubmission,
  CreatorSubmissionError,
  CreatorSubmissionRecord,
  displaySubmissionStatus,
  listCreatorSubmissions,
  resolveCreatorWorkspace,
  CreatorWorkspace,
} from "@/lib/supabase/creator-submissions";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type CreatorSubmissionListItem = {
  id: string;
  title: string;
  format: string;
  status: string;
  attachmentName?: string;
};

function fromDemoSubmission(item: Submission): CreatorSubmissionListItem {
  return {
    id: item.id,
    title: item.title,
    format: item.format,
    status: item.status,
    attachmentName: item.attachment?.name,
  };
}

function fromDatabaseSubmission(
  item: CreatorSubmissionRecord,
): CreatorSubmissionListItem {
  return {
    id: item.id,
    title: item.title,
    format: item.content_format,
    status: displaySubmissionStatus(item.status),
  };
}

export default function CreatorSubmissionsPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [format, setFormat] = useState<Submission["format"]>("Text");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPreview, setPdfPreview] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [workspace, setWorkspace] = useState<CreatorWorkspace | null>(null);
  const [items, setItems] = useState<CreatorSubmissionListItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [listError, setListError] = useState("");
  const [pendingAttachmentSubmissionId, setPendingAttachmentSubmissionId] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    async function loadSubmissions() {
      try {
        const currentWorkspace = await resolveCreatorWorkspace();
        const nextItems =
          currentWorkspace.kind === "demo"
            ? loadStore().submissions
                .filter((item) => item.creator === currentWorkspace.name)
                .map(fromDemoSubmission)
            : (await listCreatorSubmissions(currentWorkspace)).map(
                fromDatabaseSubmission,
              );

        if (active) {
          setWorkspace(currentWorkspace);
          setItems(nextItems);
          setListError("");
        }
      } catch {
        if (active) setListError("Unable to load your submissions. Try again.");
      } finally {
        if (active) setLoadingItems(false);
      }
    }

    void loadSubmissions();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
      if (pdfPreview) URL.revokeObjectURL(pdfPreview);
    };
  }, [imagePreview, pdfPreview]);

  function setImage(file: File) {
    if (!IMAGE_TYPES.includes(file.type)) {
      setError("Choose a PNG, JPG, or WEBP image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("The image must be smaller than 10 MB.");
      return;
    }
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setError("");
  }

  function setPdf(file: File) {
    if (
      (file.type && file.type !== "application/pdf") ||
      (!file.type && !file.name.toLowerCase().endsWith(".pdf"))
    ) {
      setError("Choose a PDF document.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("The PDF must be smaller than 20 MB.");
      return;
    }
    if (pdfPreview) URL.revokeObjectURL(pdfPreview);
    setPdfFile(file);
    setPdfPreview(URL.createObjectURL(file));
    setError("");
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) setImage(file);
  }

  function handlePdfChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) setPdf(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    if (format === "Image") setImage(file);
    if (format === "PDF") setPdf(file);
  }

  function removeFile() {
    if (format === "Image") {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
      setImageFile(null);
      setImagePreview("");
    } else {
      if (pdfPreview) URL.revokeObjectURL(pdfPreview);
      setPdfFile(null);
      setPdfPreview("");
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Add a submission title.");
      return;
    }
    if (format === "Text" && content.trim().length < 10) {
      setError("Add at least 10 characters of content.");
      return;
    }
    if (format === "Image" && !imageFile) {
      setError("Select an image before submitting.");
      return;
    }
    if (format === "PDF" && !pdfFile) {
      setError("Select a PDF before submitting.");
      return;
    }
    if (!workspace) {
      setError("Your workspace is not ready. Reload and try again.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      if (workspace.kind === "demo") {
        const store = loadStore();
        const id = `PL-${1043 + store.submissions.length}`;
        const at = new Date().toISOString();
        const attachment = format === "Image" && imageFile
          ? { name: imageFile.name, size: imageFile.size, type: imageFile.type }
          : format === "PDF" && pdfFile
            ? { name: pdfFile.name, size: pdfFile.size, type: pdfFile.type }
            : undefined;
        const demoContent = format === "Text"
          ? content.trim()
          : format === "Image"
            ? `Image submission: ${imageFile?.name}`
            : `PDF document: ${pdfFile?.name}`;
        store.submissions.unshift({
          id,
          title: title.trim(),
          content: demoContent,
          format,
          attachment,
          creator: workspace.name,
          submittedAt: at,
          status: "Under Review",
          reviewer: "Jordan Lee",
          findings: runDemoAnalysis(demoContent, format),
          comments: [],
          revisions: [],
          history: [
            { action: "Submitted for review", actor: workspace.name, at, detail: "Demo submission created and submitted" },
          ],
        });
        saveStore(store);
        router.push(`/creator/submission/${id}`);
      } else {
        const file = format === "Image" ? imageFile : format === "PDF" ? pdfFile : null;
        let submissionId = pendingAttachmentSubmissionId;

        if (!submissionId) {
          const created = await createCreatorSubmission(workspace, {
            title,
            content: format === "Text" ? content : "",
            format,
          });
          submissionId = created.id;
        }

        if (file) {
          try {
            await attachCreatorSubmissionFile(workspace, submissionId, file);
          } catch {
            setPendingAttachmentSubmissionId(submissionId);
            setError(`Submission ${submissionId} was saved, but its attachment could not be saved. Retry the upload; do not create a duplicate.`);
            try {
              const rows = await listCreatorSubmissions(workspace);
              setItems(rows.map(fromDatabaseSubmission));
            } catch {
              setListError("The saved submission could not be reloaded.");
            }
            setIsSubmitting(false);
            return;
          }
        }

        router.push(`/creator/submission/${submissionId}`);
      }
    } catch (caughtError) {
      const code =
        caughtError instanceof CreatorSubmissionError
          ? caughtError.code
          : "unavailable";
      setError(
        code === "unauthenticated" || code === "unauthorized"
          ? "Your account is not authorized to create submissions in this workspace."
          : code === "invalid-data"
            ? "Check the submission title and content, then try again."
            : "The submission could not be saved. Check your connection and workspace access, then try again.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <AppShell role="creator" title="New submission">
      <div className="creator-form-layout">
        <form className="data-panel form-panel" onSubmit={submit}>
          <p className="panel-kicker">Creator submission</p>
          <h2>Submit content for review</h2>
          <label>Submission title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Campaign or asset name" /></label>
          <label>Content format
            <select disabled={Boolean(pendingAttachmentSubmissionId)} value={format} onChange={(event) => { setFormat(event.target.value as Submission["format"]); setError(""); }}>
              <option>Text</option><option>Image</option><option>PDF</option>
            </select>
          </label>

          {format === "Text" && (
            <div className="text-editor">
              <label htmlFor="submission-content">Content</label>
              <textarea id="submission-content" value={content} onChange={(event) => setContent(event.target.value)} maxLength={5000} placeholder="Paste or enter the content that should be reviewed..." />
              <div className="text-meta"><span>{content.trim() ? content.trim().split(/\s+/).length : 0} words</span><span>{content.length} / 5,000 characters</span></div>
            </div>
          )}

          {format === "Image" && (
            <div className="attachment-editor">
              <input ref={imageInputRef} className="file-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageChange} />
              {!imageFile ? (
                <div className={`creator-dropzone ${isDragging ? "dragging" : ""}`} onDragEnter={() => setIsDragging(true)} onDragLeave={() => setIsDragging(false)} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
                  <button type="button" onClick={() => imageInputRef.current?.click()}><strong>Choose an image</strong><span>PNG, JPG or WEBP · 10 MB maximum</span></button>
                </div>
              ) : (
                <div className="creator-image-selected">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imagePreview} alt="Selected submission preview" />
                  <div><strong>{imageFile.name}</strong><span>{formatFileSize(imageFile.size)}</span></div>
                  <button type="button" className="secondary-action" onClick={() => imageInputRef.current?.click()}>Replace</button>
                  <button type="button" className="danger-action" onClick={removeFile}>Remove</button>
                </div>
              )}
              {isSubmitting && <p className="attachment-status" role="status">Uploading to private storage…</p>}
            </div>
          )}

          {format === "PDF" && (
            <div className="attachment-editor">
              <input ref={pdfInputRef} className="file-input" type="file" accept="application/pdf,.pdf" onChange={handlePdfChange} />
              {!pdfFile ? (
                <div className={`creator-dropzone ${isDragging ? "dragging" : ""}`} onDragEnter={() => setIsDragging(true)} onDragLeave={() => setIsDragging(false)} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
                  <button type="button" onClick={() => pdfInputRef.current?.click()}><strong>Choose a PDF</strong><span>PDF document · 20 MB maximum</span></button>
                </div>
              ) : (
                <div className="creator-pdf-selected">
                  <div className="pdf-file-icon">PDF</div>
                  <div><strong>{pdfFile.name}</strong><span>{formatFileSize(pdfFile.size)}</span></div>
                  {pdfPreview && <a className="secondary-action" href={pdfPreview} target="_blank" rel="noreferrer">Preview</a>}
                  <button type="button" className="secondary-action" onClick={() => pdfInputRef.current?.click()}>Replace</button>
                  <button type="button" className="danger-action" onClick={removeFile}>Remove</button>
                </div>
              )}
            </div>
          )}

          {format !== "Text" && <p className="inline-note">{workspace?.kind === "demo" ? "Demo mode stores file metadata only. OCR and PDF extraction are not performed." : "Files are stored in the private workspace bucket. OCR and PDF extraction are not performed."}</p>}
          {error && <p className="field-error" role="alert">{error}</p>}
          <button className="primary-action" type="submit" disabled={isSubmitting || loadingItems}>{isSubmitting ? "Submitting…" : pendingAttachmentSubmissionId ? "Retry attachment upload" : "Submit for review"}</button>
        </form>
        <aside className="data-panel side-panel">
          <p className="panel-kicker">Submission guidance</p>
          <h2>Before submission</h2>
          <ul><li>Use the claim or wording that will be published.</li><li>Include supporting evidence where available.</li><li>Absolute promotional claims need qualification.</li></ul>
        </aside>
      </div>
      <div className="panel-heading compact"><div><p>Current submissions</p><h2>Your history</h2></div></div>
      <div className="data-panel">
        {loadingItems ? <div className="empty-state" role="status">Loading your submissions…</div> : listError ? (
          <div className="empty-state" role="alert"><h3>Submission history unavailable</h3><p>{listError}</p><button type="button" className="secondary-action" onClick={() => { setLoadingItems(true); setReloadKey((value) => value + 1); }}>Retry</button></div>
        ) : items.length ? items.map((item) => <Link className="submission-row" href={`/creator/submission/${item.id}`} key={item.id}><div><strong>{item.title}</strong><span>{item.id} · {item.format}{item.attachmentName ? ` · ${item.attachmentName}` : ""}</span></div><span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span></Link>) : <div className="empty-state"><h3>No submissions yet</h3><p>Create your first submission to begin the review workflow.</p></div>}
      </div>
    </AppShell>
  );
}
