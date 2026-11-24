"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SESSION_KEY } from "@/lib/proofline";
import { createClient } from "@/lib/supabase/client";
import {
  getOrganizationMemberships,
  OrganizationMembership,
  setActiveOrganizationMembership,
} from "@/lib/supabase/organizations";

export default function WorkspaceSelectionPage() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [memberships, setMemberships] = useState<OrganizationMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadMemberships() {
      try {
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/");
          return;
        }

        window.sessionStorage.removeItem(SESSION_KEY);
        const availableMemberships = await getOrganizationMemberships(user.id);
        if (!active) return;
        if (!availableMemberships.length) {
          router.replace("/");
          return;
        }
        if (availableMemberships.length === 1) {
          router.replace(`/${availableMemberships[0].role}`);
          return;
        }

        setUserId(user.id);
        setMemberships(availableMemberships);
      } catch {
        if (active) {
          setError("Unable to load your organization memberships. Try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadMemberships();
    return () => {
      active = false;
    };
  }, [reloadKey, router]);

  function chooseOrganization(organizationId: string) {
    try {
      const membership = setActiveOrganizationMembership(
        userId,
        organizationId,
        memberships,
      );
      router.replace(`/${membership.role}`);
      router.refresh();
    } catch {
      setError("That organization is no longer available. Reload and try again.");
    }
  }

  return (
    <main className="workspace-picker">
      <section className="workspace-picker-card">
        <p className="panel-kicker">ProofLine workspace</p>
        <h1>Select an organization</h1>
        <p className="workspace-picker-intro">
          Your role is specific to each organization. Choose the workspace you
          want to enter.
        </p>
        {loading ? (
          <p role="status">Loading your organizations…</p>
        ) : error ? (
          <div className="attachment-message" role="alert">
            <p>{error}</p>
            <button type="button" className="secondary-action" onClick={() => { setError(""); setLoading(true); setReloadKey((value) => value + 1); }}>Retry</button>
          </div>
        ) : (
          <>
            {memberships.some((membership) => !membership.organizationName) && (
              <p className="inline-note">
                Organization names are unavailable; verify the displayed
                organization ID before selecting.
              </p>
            )}
            <div className="workspace-options">
              {memberships.map((membership) => (
                <button
                  type="button"
                  className="workspace-option"
                  key={membership.organizationId}
                  onClick={() => chooseOrganization(membership.organizationId)}
                >
                  <span>
                    <strong>
                      {membership.organizationName ||
                        `Organization ${membership.organizationId}`}
                    </strong>
                    <small>
                      {membership.role.charAt(0).toUpperCase() +
                        membership.role.slice(1)}
                    </small>
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
