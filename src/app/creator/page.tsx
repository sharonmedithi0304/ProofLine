"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { loadStore, Submission } from "@/lib/proofline";
import {
  CreatorSubmissionRecord,
  displaySubmissionStatus,
  listCreatorSubmissions,
  resolveCreatorWorkspace,
} from "@/lib/supabase/creator-submissions";

type CreatorOverviewItem = {
  id: string;
  title: string;
  format: string;
  status: string;
  submittedAt: string;
};

function fromDemoSubmission(item: Submission): CreatorOverviewItem {
  return {
    id: item.id,
    title: item.title,
    format: item.format,
    status: item.status,
    submittedAt: item.submittedAt,
  };
}

function fromDatabaseSubmission(
  item: CreatorSubmissionRecord,
): CreatorOverviewItem {
  return {
    id: item.id,
    title: item.title,
    format: item.content_format,
    status: displaySubmissionStatus(item.status),
    submittedAt: item.submitted_at,
  };
}

export default function CreatorPage() {
  const [items, setItems] = useState<CreatorOverviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadSubmissions() {
      try {
        const workspace = await resolveCreatorWorkspace();
        const nextItems =
          workspace.kind === "demo"
            ? loadStore().submissions
                .filter((item) => item.creator === workspace.name)
                .map(fromDemoSubmission)
            : (await listCreatorSubmissions(workspace)).map(
                fromDatabaseSubmission,
              );

        if (active) {
          setItems(nextItems);
          setError("");
        }
      } catch {
        if (active) setError("Unable to load your submissions. Try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadSubmissions();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const count = (status: string) =>
    items.filter((item) => item.status === status).length;
  const awaitingReview =
    count("Under Review") + count("Resubmitted");
  const recentItems = [...items]
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
    .slice(0, 6);

  return (
    <AppShell role="creator" title="Creator overview">
      {error ? (
        <div className="empty-state" role="alert">
          <h2>Submissions could not be loaded</h2>
          <p>{error}</p>
          <button
            type="button"
            className="secondary-action"
            onClick={() => {
              setLoading(true);
              setReloadKey((value) => value + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="empty-state" role="status">Loading your submissions…</div>
      ) : (
        <>
          <section className="metric-grid">
            <article><span>My submissions</span><strong>{items.length}</strong><small>Current workspace records</small></article>
            <article><span>Awaiting review</span><strong>{awaitingReview}</strong><small>Under review or resubmitted</small></article>
            <article><span>Changes requested</span><strong>{count("Changes Requested")}</strong><small>{count("Changes Requested") ? "Attention required" : "No revisions pending"}</small></article>
            <article><span>Approved</span><strong>{count("Approved")}</strong><small>Human decisions</small></article>
          </section>
          {count("Changes Requested") > 0 && (
            <div className="attention-banner">
              <div><strong>{count("Changes Requested")} submission{count("Changes Requested") === 1 ? "" : "s"} need your attention</strong><span>Reviewer feedback is available.</span></div>
              <Link href="/creator/submissions" className="secondary-action">View submissions</Link>
            </div>
          )}
          <div className="panel-heading"><div><p>Recent submissions</p><h2>Your content workflow</h2></div><Link className="primary-action" href="/creator/submissions">+ New submission</Link></div>
          <div className="data-panel">
            {recentItems.map((item) => (
              <Link className="submission-row" href={`/creator/submission/${item.id}`} key={item.id}>
                <div><strong>{item.title}</strong><span>{item.id} · {item.format}</span></div>
                <span className={`status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span>
                <span className="row-arrow">→</span>
              </Link>
            ))}
            {!recentItems.length && <div className="empty-state"><h3>No submissions yet</h3><p>Create your first submission to begin the review workflow.</p></div>}
          </div>
        </>
      )}
    </AppShell>
  );
}
