import { SESSION_KEY, Submission } from "@/lib/proofline";
import { createClient } from "@/lib/supabase/client";
import {
  PrivateSubmissionAttachment,
  SUBMISSION_BUCKET,
  getSubmissionFileMimeType,
  uploadSubmissionFile,
} from "@/lib/submission-attachments";
import {
  getActiveOrganizationMembership,
  getOrganizationMemberships,
} from "@/lib/supabase/organizations";

export type CreatorWorkspace =
  | { kind: "demo"; name: string }
  | {
      kind: "authenticated";
      userId: string;
      organizationId: string;
      name: string;
    };

export type CreatorSubmissionRecord = {
  id: string;
  organization_id: string;
  created_by: string;
  title: string;
  content: string;
  content_format: Submission["format"];
  status: string;
  submitted_at: string;
  updated_at: string;
};

export type SubmissionFileRecord = {
  id: string;
  submission_id: string;
  organization_id: string;
  original_filename: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  uploaded_by: string;
  uploaded_at: string;
};

export type RevisionRecord = {
  id: string;
  organization_id: string;
  submission_id: string;
  revision_number: number;
  content: string;
  note: string;
  submitted_by: string;
  created_at: string;
};

export class CreatorSubmissionError extends Error {
  constructor(
    public readonly code:
      | "unauthenticated"
      | "unauthorized"
      | "organization-selection-required"
      | "unavailable"
      | "not-found"
      | "invalid-data"
      | "attachment-partial",
  ) {
    super(code);
    this.name = "CreatorSubmissionError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (typeof value !== "string") {
    throw new CreatorSubmissionError("invalid-data");
  }
  return value;
}

function parseFormat(value: unknown): Submission["format"] {
  if (typeof value === "string") {
    const format = value.toLowerCase();
    if (format === "text") return "Text";
    if (format === "image") return "Image";
    if (format === "pdf") return "PDF";
  }
  throw new CreatorSubmissionError("invalid-data");
}

export function displaySubmissionStatus(status: string) {
  const normalized = status.replaceAll("_", " ").toLowerCase();
  const labels: Record<string, string> = {
    "under review": "Under Review",
    "changes requested": "Changes Requested",
    resubmitted: "Resubmitted",
    approved: "Approved",
    rejected: "Rejected",
  };
  return labels[normalized] ?? status.replaceAll("_", " ");
}

function parseSubmission(value: unknown): CreatorSubmissionRecord {
  if (!isRecord(value)) throw new CreatorSubmissionError("invalid-data");
  return {
    id: readString(value, "id"),
    organization_id: readString(value, "organization_id"),
    created_by: readString(value, "created_by"),
    title: readString(value, "title"),
    content: readString(value, "content"),
    content_format: parseFormat(value.content_format),
    status: readString(value, "status"),
    submitted_at: readString(value, "submitted_at"),
    updated_at: readString(value, "updated_at"),
  };
}

function parseFile(value: unknown): SubmissionFileRecord {
  if (!isRecord(value) || typeof value.file_size_bytes !== "number") {
    throw new CreatorSubmissionError("invalid-data");
  }
  return {
    id: readString(value, "id"),
    submission_id: readString(value, "submission_id"),
    organization_id: readString(value, "organization_id"),
    original_filename: readString(value, "original_filename"),
    storage_path: readString(value, "storage_path"),
    mime_type: readString(value, "mime_type"),
    file_size_bytes: value.file_size_bytes,
    uploaded_by: readString(value, "uploaded_by"),
    uploaded_at: readString(value, "uploaded_at"),
  };
}

function parseRevision(value: unknown): RevisionRecord {
  if (!isRecord(value) || typeof value.revision_number !== "number") {
    throw new CreatorSubmissionError("invalid-data");
  }
  return {
    id: readString(value, "id"),
    organization_id: readString(value, "organization_id"),
    submission_id: readString(value, "submission_id"),
    revision_number: value.revision_number,
    content: readString(value, "content"),
    note: readString(value, "note"),
    submitted_by: readString(value, "submitted_by"),
    created_at: readString(value, "created_at"),
  };
}

export async function resolveCreatorWorkspace(): Promise<CreatorWorkspace> {
  const supabase = createClient();
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) throw new CreatorSubmissionError("unavailable");

  if (session) {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(SESSION_KEY);
    }

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      throw new CreatorSubmissionError("unauthenticated");
    }

    const memberships = await getOrganizationMemberships(user.id);
    if (!memberships.length) {
      throw new CreatorSubmissionError("unauthorized");
    }
    const membership = getActiveOrganizationMembership(user.id, memberships);
    if (!membership) {
      throw new CreatorSubmissionError("organization-selection-required");
    }
    if (membership.role !== "creator") {
      throw new CreatorSubmissionError("unauthorized");
    }

    return {
      kind: "authenticated",
      userId: user.id,
      organizationId: membership.organizationId,
      name:
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email ||
        "Creator",
    };
  }

  if (typeof window !== "undefined") {
    const storedDemo = window.sessionStorage.getItem(SESSION_KEY);
    if (storedDemo) {
      try {
        const demo = JSON.parse(storedDemo) as { role?: unknown; name?: unknown };
        if (demo.role === "creator" && typeof demo.name === "string") {
          return { kind: "demo", name: demo.name };
        }
      } catch {
        window.sessionStorage.removeItem(SESSION_KEY);
      }
    }
  }

  throw new CreatorSubmissionError("unauthenticated");
}

function requireAuthenticatedWorkspace(workspace: CreatorWorkspace) {
  if (workspace.kind !== "authenticated") {
    throw new CreatorSubmissionError("unauthorized");
  }
  return workspace;
}

export async function listCreatorSubmissions(
  workspace: CreatorWorkspace,
): Promise<CreatorSubmissionRecord[]> {
  const authenticated = requireAuthenticatedWorkspace(workspace);
  const { data, error } = await createClient()
    .from("submissions")
    .select(
      "id, organization_id, created_by, title, content, content_format, status, submitted_at, updated_at",
    )
    .eq("organization_id", authenticated.organizationId)
    .eq("created_by", authenticated.userId)
    .order("submitted_at", { ascending: false });

  if (error) throw new CreatorSubmissionError("unavailable");
  return (data ?? []).map(parseSubmission);
}

export async function createCreatorSubmission(
  workspace: CreatorWorkspace,
  input: {
    title: string;
    content: string;
    format: Submission["format"];
  },
): Promise<CreatorSubmissionRecord> {
  const authenticated = requireAuthenticatedWorkspace(workspace);
  const title = input.title.trim();
  const content = input.content.trim();
  if (!title || (input.format === "Text" && content.length < 10)) {
    throw new CreatorSubmissionError("invalid-data");
  }

  const { data, error } = await createClient()
    .from("submissions")
    .insert({
      organization_id: authenticated.organizationId,
      created_by: authenticated.userId,
      title,
      content,
      content_format: input.format,
      status: "Under Review",
    })
    .select(
      "id, organization_id, created_by, title, content, content_format, status, submitted_at, updated_at",
    )
    .single();

  if (error || !data) throw new CreatorSubmissionError("unavailable");
  return parseSubmission(data);
}

export async function attachCreatorSubmissionFile(
  workspace: CreatorWorkspace,
  submissionId: string,
  file: File,
): Promise<void> {
  const authenticated = requireAuthenticatedWorkspace(workspace);
  const supabase = createClient();
  const { data: submission, error: submissionError } = await supabase
    .from("submissions")
    .select("id")
    .eq("id", submissionId)
    .eq("organization_id", authenticated.organizationId)
    .eq("created_by", authenticated.userId)
    .maybeSingle();

  if (submissionError) throw new CreatorSubmissionError("unavailable");
  if (!submission) throw new CreatorSubmissionError("not-found");

  const { data: existingFile, error: existingFileError } = await supabase
    .from("submission_files")
    .select("id")
    .eq("submission_id", submissionId)
    .eq("organization_id", authenticated.organizationId)
    .limit(1)
    .maybeSingle();

  if (existingFileError) throw new CreatorSubmissionError("unavailable");
  if (existingFile) return;

  const attachment: PrivateSubmissionAttachment = await uploadSubmissionFile(
    file,
    submissionId,
    authenticated.organizationId,
  );
  const { error: fileRecordError } = await supabase
    .from("submission_files")
    .insert({
      submission_id: submissionId,
      organization_id: authenticated.organizationId,
      original_filename: file.name,
      storage_path: attachment.path,
      mime_type: getSubmissionFileMimeType(file),
      file_size_bytes: file.size,
      uploaded_by: authenticated.userId,
    });

  if (fileRecordError) {
    const { error: cleanupError } = await supabase.storage
      .from(SUBMISSION_BUCKET)
      .remove([attachment.path]);
    if (cleanupError) {
      throw new CreatorSubmissionError("attachment-partial");
    }
    throw new CreatorSubmissionError("unavailable");
  }
}

export async function getCreatorSubmission(
  workspace: CreatorWorkspace,
  submissionId: string,
): Promise<{
  submission: CreatorSubmissionRecord;
  files: SubmissionFileRecord[];
  revisions: RevisionRecord[];
}> {
  const authenticated = requireAuthenticatedWorkspace(workspace);
  const supabase = createClient();
  const { data, error } = await supabase
    .from("submissions")
    .select(
      "id, organization_id, created_by, title, content, content_format, status, submitted_at, updated_at",
    )
    .eq("id", submissionId)
    .eq("organization_id", authenticated.organizationId)
    .eq("created_by", authenticated.userId)
    .maybeSingle();

  if (error) throw new CreatorSubmissionError("unavailable");
  if (!data) throw new CreatorSubmissionError("not-found");

  const [filesResult, revisionsResult] = await Promise.all([
    supabase
      .from("submission_files")
      .select(
        "id, submission_id, organization_id, original_filename, storage_path, mime_type, file_size_bytes, uploaded_by, uploaded_at",
      )
      .eq("submission_id", submissionId)
      .eq("organization_id", authenticated.organizationId)
      .order("uploaded_at", { ascending: true }),
    supabase
      .from("revisions")
      .select(
        "id, organization_id, submission_id, revision_number, content, note, submitted_by, created_at",
      )
      .eq("submission_id", submissionId)
      .eq("organization_id", authenticated.organizationId)
      .order("revision_number", { ascending: true }),
  ]);

  if (filesResult.error || revisionsResult.error) {
    throw new CreatorSubmissionError("unavailable");
  }

  return {
    submission: parseSubmission(data),
    files: (filesResult.data ?? []).map(parseFile),
    revisions: (revisionsResult.data ?? []).map(parseRevision),
  };
}
