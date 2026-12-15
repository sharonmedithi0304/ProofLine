"use client";

import Link from "next/link";
import Image from "next/image";
import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";

type SubmissionMethod = "images" | "pdf" | "text";

type ImageFile = {
  file: File;
  previewUrl: string;
};

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGES = 5;
const MAX_PDF_SIZE = 20 * 1024 * 1024;
const TEXT_LIMIT = 5000;

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="8.5" cy="9" r="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="m5.5 17 4.2-4.2 3.1 3.1 2.2-2.2 3.5 3.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PdfIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 3h7l4 4v14H7V3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M14 3v5h5M9.5 14.5h6M9.5 17.5h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function TextIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 5h14M5 10h14M5 15h9M5 20h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default function VerifyPage() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [method, setMethod] = useState<SubmissionMethod>("images");
  const [images, setImages] = useState<ImageFile[]>([]);
  const [pdf, setPdf] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [imageError, setImageError] = useState("");
  const [pdfError, setPdfError] = useState("");
  const [textError, setTextError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("proofline-theme");
    if (savedTheme === "dark") {
      document.documentElement.dataset.theme = "dark";
      const frame = window.requestAnimationFrame(() => setTheme("dark"));
      return () => window.cancelAnimationFrame(frame);
    }
    document.documentElement.dataset.theme = "light";
  }, []);

  const imagesRef = useRef<ImageFile[]>([]);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  // Revoke preview URLs only when the page unmounts, not on every change,
  // so previews that are still on screen keep working.
  useEffect(() => {
    return () => {
      imagesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem("proofline-theme", nextTheme);
  }

  function addImages(fileList: FileList | null) {
    if (!fileList) return;
    const incoming = Array.from(fileList);
    const accepted: ImageFile[] = [];
    const slots = MAX_IMAGES - images.length;
    let error = "";

    incoming.forEach((file) => {
      if (!IMAGE_TYPES.includes(file.type)) {
        error = "Choose a PNG, JPG, JPEG, or WEBP image.";
      } else if (file.size > MAX_IMAGE_SIZE) {
        error = "Each image must be smaller than 10 MB.";
      } else if (accepted.length >= slots) {
        // Don't create a preview URL for files that won't be kept.
        error = `You can add up to ${MAX_IMAGES} images. Extra files were skipped.`;
      } else {
        accepted.push({ file, previewUrl: URL.createObjectURL(file) });
      }
    });

    setImageError(error);
    if (accepted.length) {
      setImages((current) => [...current, ...accepted]);
    }
  }

  function removeImage(index: number) {
    URL.revokeObjectURL(images[index].previewUrl);
    setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setImageError("");
  }

  function addPdf(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setPdfError("Choose a PDF document.");
      return;
    }
    if (file.size > MAX_PDF_SIZE) {
      setPdfError("The PDF must be smaller than 20 MB.");
      return;
    }
    setPdfError("");
    setPdf(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>, methodName: SubmissionMethod) {
    event.preventDefault();
    setDragging(false);
    if (methodName === "images") addImages(event.dataTransfer.files);
    if (methodName === "pdf") addPdf(event.dataTransfer.files);
  }

  const hasValidInput =
    (method === "images" && images.length > 0) ||
    (method === "pdf" && pdf !== null) ||
    (method === "text" && text.trim().length > 0);

  function reviewSubmission() {
    if (method === "text" && text.trim().length === 0) {
      setTextError("Enter at least one product claim or description.");
      return;
    }
    if (method === "images" && images.length === 0) {
      setImageError("Add at least one product image.");
      return;
    }
    if (method === "pdf" && !pdf) {
      setPdfError("Add a PDF document.");
      return;
    }
    setReviewing(true);
  }

  if (reviewing) {
    return (
      <main className="verify-page">
        <header className="verify-header">
          <div className="verify-brand">
            <div className="brand-mark verify-mark" aria-hidden="true"><span /><span /><span /></div>
            <div><div className="wordmark">ProofLine</div><div className="descriptor">Brand Governance &amp; Content Integrity</div></div>
          </div>
          <div className="verify-header-actions">
            <Link className="back-link" href="/">← Back to sign in</Link>
            <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "Dark" : "Light"} Mode`}>
              <span className="theme-track" data-active={theme}><span className="theme-thumb" /></span>
              <span>{theme === "light" ? "Light" : "Dark"} Mode</span>
            </button>
          </div>
        </header>

        <section className="review-layout">
          <div className="review-main">
            <p className="review-kicker">Submission ready</p>
            <h1>Review your submission</h1>
            <p className="review-intro">Confirm the information below before assessment is connected.</p>

            {method === "images" && (
              <div className="submission-summary">
                <p className="summary-label">Product images</p>
                <div className="summary-images">
                  {images.map((item, index) => (
                    <Image key={item.previewUrl} src={item.previewUrl} width={180} height={110} unoptimized alt={`Submitted product image ${index + 1}`} />
                  ))}
                </div>
                <p className="summary-meta">{images.length} {images.length === 1 ? "image" : "images"} selected</p>
              </div>
            )}

            {method === "pdf" && pdf && (
              <div className="submission-summary pdf-summary">
                <div className="pdf-summary-icon"><PdfIcon /></div>
                <div><p className="summary-label">{pdf.name}</p><p className="summary-meta">{formatFileSize(pdf.size)}</p></div>
              </div>
            )}

            {method === "text" && (
              <div className="submission-summary text-summary">
                <p className="summary-label">Product information</p>
                <p className="submitted-text">{text}</p>
              </div>
            )}

            <div className="processing-note">
              <span aria-hidden="true">i</span>
              <div>
                <strong>Assessment is not connected yet</strong>
                <p>Your submission is held in this page session. When the verification engine is available, this information will be assessed against evidence. No result has been generated.</p>
              </div>
            </div>

            <div className="review-actions">
              <button type="button" className="secondary-button" onClick={() => setReviewing(false)}>Edit submission</button>
              <button type="button" className="primary-button" onClick={() => setReviewing(false)}>Return to input</button>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="verify-page">
      <header className="verify-header">
        <div className="verify-brand">
          <div className="brand-mark verify-mark" aria-hidden="true"><span /><span /><span /></div>
          <div><div className="wordmark">ProofLine</div><div className="descriptor">Brand Governance &amp; Content Integrity</div></div>
        </div>
        <div className="verify-header-actions">
          <Link className="back-link" href="/">← Back to sign in</Link>
          <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "Dark" : "Light"} Mode`}>
            <span className="theme-track" data-active={theme}><span className="theme-thumb" /></span>
            <span>{theme === "light" ? "Light" : "Dark"} Mode</span>
          </button>
        </div>
      </header>

      <section className="verify-content">
        <div className="verify-heading">
          <p className="verify-kicker">Guest verification</p>
          <h1>Verify a product</h1>
          <p>Examine product claims against available evidence. Submit product information to begin an assessment.</p>
        </div>

        <div className="submission-heading">
          <h2>Choose how you want to submit product information</h2>
          <span>No account required.</span>
        </div>

        <div className="method-grid" role="tablist" aria-label="Submission method">
          <button type="button" role="tab" aria-selected={method === "images"} className={`method-card ${method === "images" ? "active" : ""}`} onClick={() => setMethod("images")}>
            <span className="method-icon"><ImageIcon /></span>
            <span><strong>Upload product image</strong><small>PNG, JPG, JPEG or WEBP</small></span>
          </button>
          <button type="button" role="tab" aria-selected={method === "pdf"} className={`method-card ${method === "pdf" ? "active" : ""}`} onClick={() => setMethod("pdf")}>
            <span className="method-icon"><PdfIcon /></span>
            <span><strong>Upload PDF document</strong><small>Brochures and certificates</small></span>
          </button>
          <button type="button" role="tab" aria-selected={method === "text"} className={`method-card ${method === "text" ? "active" : ""}`} onClick={() => setMethod("text")}>
            <span className="method-icon"><TextIcon /></span>
            <span><strong>Enter text manually</strong><small>Claims or descriptions</small></span>
          </button>
        </div>

        <div className="submission-panel">
          {method === "images" && (
            <div className="method-panel" role="tabpanel">
              <div className="method-copy"><h3>Upload product image</h3><p>Upload packaging, product labels, advertisements, product photos, or screenshots containing product information or claims.</p></div>
              <div
                className={`dropzone ${dragging ? "dragging" : ""}`}
                onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => handleDrop(event, "images")}
              >
                <input ref={imageInputRef} className="file-input" type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" multiple onChange={(event: ChangeEvent<HTMLInputElement>) => { addImages(event.target.files); event.target.value = ""; }} />
                {images.length === 0 ? (
                  <button type="button" className="dropzone-content" onClick={() => imageInputRef.current?.click()}>
                    <span className="upload-symbol"><ImageIcon /></span>
                    <strong>Choose images or drag and drop</strong>
                    <span>PNG, JPG or WEBP · up to 10 MB each · maximum 5 images</span>
                  </button>
                ) : (
                  <div className="image-selected">
                    <div className="image-grid">
                      {images.map((item, index) => (
                        <div className="image-preview" key={item.previewUrl}>
                          <Image src={item.previewUrl} width={180} height={108} unoptimized alt={`Preview ${index + 1}: ${item.file.name}`} />
                          <button type="button" aria-label={`Remove ${item.file.name}`} onClick={() => removeImage(index)}>×</button>
                          <div><strong>{item.file.name}</strong><span>{formatFileSize(item.file.size)}</span></div>
                        </div>
                      ))}
                    </div>
                    <button type="button" className="replace-button" onClick={() => imageInputRef.current?.click()}>Add or replace images</button>
                  </div>
                )}
              </div>
              {imageError && <p className="input-error" role="alert">{imageError}</p>}
            </div>
          )}

          {method === "pdf" && (
            <div className="method-panel" role="tabpanel">
              <div className="method-copy"><h3>Upload PDF document</h3><p>Submit product brochures, specification sheets, certificates, product documents, or advertisements.</p></div>
              <div
                className={`dropzone ${dragging ? "dragging" : ""}`}
                onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => handleDrop(event, "pdf")}
              >
                <input ref={pdfInputRef} className="file-input" type="file" accept=".pdf,application/pdf" onChange={(event: ChangeEvent<HTMLInputElement>) => { addPdf(event.target.files); event.target.value = ""; }} />
                {!pdf ? (
                  <button type="button" className="dropzone-content" onClick={() => pdfInputRef.current?.click()}>
                    <span className="upload-symbol"><PdfIcon /></span>
                    <strong>Choose a PDF or drag and drop</strong>
                    <span>PDF document · up to 20 MB</span>
                  </button>
                ) : (
                  <div className="pdf-selected">
                    <div className="pdf-file-icon"><PdfIcon /></div>
                    <div className="pdf-file-info"><strong>{pdf.name}</strong><span>{formatFileSize(pdf.size)} · PDF document</span></div>
                    <button type="button" className="remove-button" onClick={() => setPdf(null)}>Remove</button>
                    <button type="button" className="replace-button" onClick={() => pdfInputRef.current?.click()}>Replace</button>
                  </div>
                )}
              </div>
              {pdfError && <p className="input-error" role="alert">{pdfError}</p>}
            </div>
          )}

          {method === "text" && (
            <div className="method-panel" role="tabpanel">
              <div className="method-copy"><h3>Enter text manually</h3><p>Paste product descriptions, specifications, advertisements, marketing claims, or any statements you want assessed.</p></div>
              <label className="text-label" htmlFor="claim-text">Product information</label>
              <textarea
                id="claim-text"
                value={text}
                maxLength={TEXT_LIMIT}
                placeholder={"Paste product claims or descriptions here...\n\nExample:\n• Battery lasts up to 48 hours.\n• Made from 100% recycled materials.\n• Clinically proven to improve performance."}
                onChange={(event) => { setText(event.target.value); if (textError) setTextError(""); }}
              />
              <div className="text-meta">
                {textError ? <p className="input-error" role="alert">{textError}</p> : <span />}
                <div className="text-meta-actions">
                  {text.length > 0 && (
                    <button type="button" className="clear-text-button" onClick={() => { setText(""); setTextError(""); }}>Clear text</button>
                  )}
                  <span className={text.length === TEXT_LIMIT ? "limit-reached" : ""}>{text.length.toLocaleString()} / {TEXT_LIMIT.toLocaleString()}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="submit-row">
          <p>Claims are assessed against evidence. A result is only provided after actual assessment processing.</p>
          <button type="button" className="primary-button" disabled={!hasValidInput} onClick={reviewSubmission}>Review submission</button>
        </div>
      </section>
    </main>
  );
}
