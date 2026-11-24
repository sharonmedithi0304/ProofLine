
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { Role, SESSION_KEY } from "@/lib/proofline";
import { createClient } from "@/lib/supabase/client";
import {
  getActiveOrganizationMembership,
  getOrganizationMemberships,
} from "@/lib/supabase/organizations";

const navByRole: Record<Role, { label: string; href: string }[]> = {
  creator: [
    { label: "Overview", href: "/creator" },
    { label: "My submissions", href: "/creator/submissions" },
  ],
  reviewer: [
    { label: "Overview", href: "/reviewer" },
    { label: "Review queue", href: "/reviewer/queue" },
  ],
  admin: [
    { label: "Overview", href: "/admin" },
    { label: "Guidelines", href: "/admin/guidelines" },
    { label: "Evidence vault", href: "/admin/evidence" },
    { label: "Team & roles", href: "/admin/team" },
  ],
};

type UserSession = {
  role: Role;
  name: string;
  isDemo: boolean;
  organizationName: string | null;
  organizationCount: number;
};

export function AppShell({
  role,
  title,
  children,
}: {
  role: Role;
  title: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [session, setSession] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectionRequired, setSelectionRequired] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function checkSession() {
      const {
        data: { session: authSession },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (!active) return;

      if (sessionError) {
        setSession(null);
        setLoading(false);
        router.replace("/");
        return;
      }

      const demoSession = sessionStorage.getItem(SESSION_KEY);

      if (!authSession && demoSession) {
        try {
          const parsed = JSON.parse(demoSession) as {
            role?: unknown;
            name?: unknown;
          };

          if (
            (parsed.role === "admin" ||
              parsed.role === "reviewer" ||
              parsed.role === "creator") &&
            typeof parsed.name === "string"
          ) {
            setSession({
              role: parsed.role,
              name: parsed.name,
              isDemo: true,
              organizationName: null,
              organizationCount: 0,
            });
            setLoading(false);
            return;
          }
        } catch {
          // Invalid demo state is discarded before checking Supabase Auth.
        }
        sessionStorage.removeItem(SESSION_KEY);
      } else if (authSession && demoSession) {
        sessionStorage.removeItem(SESSION_KEY);
      }

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (error || !user) {
        setSession(null);
        setLoading(false);
        router.replace("/");
        return;
      }

      let memberships;
      try {
        memberships = await getOrganizationMemberships(user.id);
      } catch {
        if (!active) return;
        setSession(null);
        setLoading(false);
        router.replace("/");
        return;
      }

      if (!active) return;

      if (!memberships.length) {
        setSession(null);
        setLoading(false);
        router.replace("/");
        return;
      }

      const membership = getActiveOrganizationMembership(
        user.id,
        memberships,
      );
      if (!membership) {
        setSession(null);
        setSelectionRequired(true);
        setLoading(false);
        router.replace("/workspace");
        return;
      }

      setSession({
        role: membership.role,
        name:
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.email ||
          "User",
        isDemo: false,
        organizationName: membership.organizationName,
        organizationCount: memberships.length,
      });

      setLoading(false);
    }

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      checkSession();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (loading || selectionRequired) return;

    if (!session) {
      router.replace("/");
      return;
    }

    if (session.role !== role) {
      router.replace(`/${session.role}`);
    }
  }, [session, role, router, loading, selectionRequired]);

  if (loading || !session || session.role !== role) {
    return null;
  }

  const name = session.name;

  async function handleSignOut() {
    if (session?.isDemo) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      const supabase = createClient();
      await supabase.auth.signOut();
    }

    setSession(null);
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="app-shell">
      <aside className="app-sidebar">
        <Link className="app-brand" href={`/${role}`}>
          <span className="brand-mark">
            <span />
            <span />
            <span />
          </span>

          <span>
            <strong>ProofLine</strong>
            <small>Governance workspace</small>
          </span>
        </Link>

        <nav className="app-nav" aria-label={`${role} navigation`}>
          <p>
            {role === "admin"
              ? "Administration"
              : role === "reviewer"
                ? "Review operations"
                : "Workspace"}
          </p>

          {navByRole[role].map((item) => (
            <Link
              key={item.href}
              className={pathname === item.href ? "active" : ""}
              href={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-account">
          <span className="avatar">
            {name
              .split(" ")
              .map((part) => part[0])
              .join("")
              .slice(0, 2)}
          </span>

          <span>
            <strong>{name}</strong>
            <small>
              {role.charAt(0).toUpperCase() + role.slice(1)}
              {session.isDemo
                ? " · Demo"
                : ` · ${session.organizationName || "Organization"}`}
            </small>
          </span>
        </div>
      </aside>

      <section className="app-main">
        <header className="app-header">
          <div>
            <p>
              ProofLine /{" "}
              {role === "admin"
                ? "Admin"
                : role === "reviewer"
                  ? "Reviewer"
                  : "Creator"}
            </p>

            <h1>{title}</h1>
          </div>

          <div className="header-actions">
            {!session.isDemo && session.organizationCount > 1 && (
              <Link href="/workspace">Switch organization</Link>
            )}
            <Link href="/verify" className="header-link">
              Guest verify
            </Link>

            <button type="button" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </header>

        <div className="app-content">{children}</div>
      </section>
    </main>
  );
}
