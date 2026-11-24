
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { Role, SESSION_KEY } from "@/lib/proofline";
import { createClient } from "@/lib/supabase/client";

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

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function checkSession() {
      const demoSession = sessionStorage.getItem(SESSION_KEY);

      if (demoSession) {
        try {
          const parsed = JSON.parse(demoSession) as {
            role: Role;
            name: string;
          };

          if (active) {
            setSession({
              role: parsed.role,
              name: parsed.name,
              isDemo: true,
            });
            setLoading(false);
          }
          return;
        } catch {
          sessionStorage.removeItem(SESSION_KEY);
        }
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

      const { data: membership, error: membershipError } =
        await supabase
          .from("organization_members")
          .select("role")
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle();

      if (!active) return;

      if (membershipError || !membership) {
        setSession(null);
        setLoading(false);
        router.replace("/");
        return;
      }

      const userRole = membership.role as Role;

      if (!["admin", "reviewer", "creator"].includes(userRole)) {
        setSession(null);
        setLoading(false);
        router.replace("/");
        return;
      }

      setSession({
        role: userRole,
        name:
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.email ||
          "User",
        isDemo: false,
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
    if (loading) return;

    if (!session) {
      router.replace("/");
      return;
    }

    if (session.role !== role) {
      router.replace(`/${session.role}`);
    }
  }, [session, role, router, loading]);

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
              {" · "}
              {session.isDemo ? "Demo" : "Organization"}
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
