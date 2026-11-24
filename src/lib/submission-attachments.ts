import { createClient } from "@/lib/supabase/client";

export const SUBMISSION_BUCKET = "proofline-submissions";

export type PrivateSubmissionAttachment = {
  path: string;
  organizationId: string;
};

export type AttachmentErrorCode =
  | "unauthenticated"
  | "access-denied"
  | "unavailable"
  | "invalid-attachment"
  | "invalid-url";

export class AttachmentError extends Error {
  constructor(public readonly code: AttachmentErrorCode) {
    super(code);
    this.name = "AttachmentError";
  }
}

function isSafePathSegment(value: string) {
  return /^[A-Za-z0-9_-]+$/.test(value);
}

export function getSubmissionFileMimeType(file: File) {
  if (
    file.type === "application/pdf" ||
    (!file.type && file.name.toLowerCase().endsWith(".pdf"))
  ) {
    return "application/pdf";
  }
  return file.type;
}

function isAuthorizedImagePath(
  path: string,
  organizationId: string,
  submissionId: string,
) {
  const segments = path.split("/");
  return (
    isSafePathSegment(organizationId) &&
    isSafePathSegment(submissionId) &&
    segments.length === 3 &&
    segments[0] === organizationId &&
    segments[1] === submissionId &&
    /^[0-9a-f-]+\.(png|jpg|webp)$/i.test(segments[2])
  );
}

async function getAuthenticatedClient() {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AttachmentError("unauthenticated");
  }

  return { supabase, user };
}

async function getMembership(organizationId?: string) {
  const { supabase, user } = await getAuthenticatedClient();
  let membershipQuery = supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id);
  if (organizationId) {
    membershipQuery = membershipQuery.eq("organization_id", organizationId);
  }
  const { data: membership, error } = await membershipQuery.limit(1).maybeSingle();

  if (error) {
    throw new AttachmentError("unavailable");
  }
  if (!membership || !isSafePathSegment(membership.organization_id)) {
    throw new AttachmentError("access-denied");
  }

  return { supabase, membership };
}

export async function uploadSubmissionFile(
  file: File,
  submissionId: string,
  organizationId: string,
): Promise<PrivateSubmissionAttachment> {
  const { supabase, membership } = await getMembership(organizationId);
  if (
    membership.role !== "creator" ||
    membership.organization_id !== organizationId ||
    !isSafePathSegment(submissionId)
  ) {
    throw new AttachmentError("access-denied");
  }

  const mimeType = getSubmissionFileMimeType(file);
  const extensionByType: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "application/pdf": "pdf",
  };
  const extension = extensionByType[mimeType];
  const maxFileSize = mimeType === "application/pdf" ? 20 * 1024 * 1024 : 10 * 1024 * 1024;
  if (!extension || file.size > maxFileSize) {
    throw new AttachmentError("invalid-attachment");
  }

  const path = `${organizationId}/${submissionId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(SUBMISSION_BUCKET)
    .upload(path, file, {
      cacheControl: "60",
      contentType: mimeType,
      upsert: false,
    });

  if (error) {
    throw new AttachmentError(
      error.statusCode === "401" || error.statusCode === "403"
        ? "access-denied"
        : "unavailable",
    );
  }

  return {
    path,
    organizationId,
  };
}

export async function getReviewerImageUrl(
  attachment: PrivateSubmissionAttachment,
  submissionId: string,
): Promise<string> {
  if (
    !attachment ||
    !isAuthorizedImagePath(
      attachment.path,
      attachment.organizationId,
      submissionId,
    )
  ) {
    throw new AttachmentError("invalid-attachment");
  }

  const { supabase, user } = await getAuthenticatedClient();

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("role")
    .eq("user_id", user.id)
    .eq("organization_id", attachment.organizationId)
    .maybeSingle();

  if (membershipError) {
    throw new AttachmentError("unavailable");
  }
  if (!membership || membership.role !== "reviewer") {
    throw new AttachmentError("access-denied");
  }

  const { data, error } = await supabase.storage
    .from(SUBMISSION_BUCKET)
    .createSignedUrl(attachment.path, 300);

  if (error || !data?.signedUrl) {
    throw new AttachmentError(
      error?.statusCode === "401" || error?.statusCode === "403"
        ? "access-denied"
        : "unavailable",
    );
  }

  let signedUrl: URL;
  let projectUrl: URL;
  try {
    signedUrl = new URL(data.signedUrl);
    projectUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  } catch {
    throw new AttachmentError("invalid-url");
  }

  const expectedPath = `/storage/v1/object/sign/${SUBMISSION_BUCKET}/${attachment.path}`;
  if (
    signedUrl.origin !== projectUrl.origin ||
    signedUrl.pathname !== expectedPath ||
    !["https:", "http:"].includes(signedUrl.protocol)
  ) {
    throw new AttachmentError("invalid-url");
  }

  return signedUrl.toString();
}
