import { Role } from "@/lib/proofline";
import { createClient } from "@/lib/supabase/client";

const ACTIVE_ORGANIZATION_KEY = "proofline-active-organization";

export type OrganizationMembership = {
  organizationId: string;
  role: Role;
  organizationName: string | null;
};

export class OrganizationAccessError extends Error {
  constructor(
    public readonly code: "unauthenticated" | "unavailable" | "invalid-membership",
  ) {
    super(code);
    this.name = "OrganizationAccessError";
  }
}

function isRole(value: unknown): value is Role {
  return value === "admin" || value === "reviewer" || value === "creator";
}

function activeOrganizationKey(userId: string) {
  return `${ACTIVE_ORGANIZATION_KEY}:${userId}`;
}

export async function getOrganizationMemberships(
  userId: string,
): Promise<OrganizationMembership[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", userId);

  if (error) throw new OrganizationAccessError("unavailable");

  const memberships: OrganizationMembership[] = [];
  const seen = new Map<string, Role>();
  for (const row of data ?? []) {
    const organizationId = row.organization_id;
    const role = row.role;
    if (
      typeof organizationId !== "string" ||
      !organizationId ||
      !isRole(role)
    ) {
      throw new OrganizationAccessError("invalid-membership");
    }

    const previousRole = seen.get(organizationId);
    if (previousRole && previousRole !== role) {
      throw new OrganizationAccessError("invalid-membership");
    }
    if (previousRole) continue;

    seen.set(organizationId, role);
    memberships.push({ organizationId, role, organizationName: null });
  }

  if (!memberships.length) return memberships;

  const { data: organizations, error: organizationsError } = await supabase
    .from("organizations")
    .select("id, name")
    .in(
      "id",
      memberships.map((membership) => membership.organizationId),
    );

  if (!organizationsError) {
    const names = new Map<string, string>();
    for (const organization of organizations ?? []) {
      if (
        typeof organization.id === "string" &&
        typeof organization.name === "string" &&
        organization.name.trim()
      ) {
        names.set(organization.id, organization.name.trim());
      }
    }
    for (const membership of memberships) {
      membership.organizationName = names.get(membership.organizationId) ?? null;
    }
  }

  return memberships;
}

export function getActiveOrganizationMembership(
  userId: string,
  memberships: OrganizationMembership[],
): OrganizationMembership | null {
  if (memberships.length === 1) return memberships[0];
  if (memberships.length === 0 || typeof window === "undefined") return null;

  const selectionKey = activeOrganizationKey(userId);
  const selectedOrganizationId =
    window.sessionStorage.getItem(selectionKey);
  const activeMembership = memberships.find(
    (membership) => membership.organizationId === selectedOrganizationId,
  );
  if (activeMembership) return activeMembership;

  if (selectedOrganizationId) {
    window.sessionStorage.removeItem(selectionKey);
  }
  return null;
}

export function setActiveOrganizationMembership(
  userId: string,
  organizationId: string,
  memberships: OrganizationMembership[],
): OrganizationMembership {
  const membership = memberships.find(
    (option) => option.organizationId === organizationId,
  );
  if (!membership) {
    throw new OrganizationAccessError("invalid-membership");
  }
  window.sessionStorage.setItem(
    activeOrganizationKey(userId),
    membership.organizationId,
  );
  return membership;
}
