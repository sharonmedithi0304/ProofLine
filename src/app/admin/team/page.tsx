"use client";

import { AppShell } from "@/components/app-shell";
import { DEMO_ACCOUNTS } from "@/lib/proofline";

export default function TeamPage() {
  return (
    <AppShell role="admin" title="Team and roles">
      <div className="data-panel"><p className="panel-kicker">Configured demo accounts</p><h2>Organization members</h2>{Object.entries(DEMO_ACCOUNTS).map(([role, account]) => <article className="manage-row" key={role}><div><strong>{account.name}</strong><span>{account.email}</span></div><span className="role-badge">{role}</span></article>)}</div>
      <p className="inline-note">Roles are selected from configured demo account records. Email text or domain is not used to infer permissions.</p>
    </AppShell>
  );
}
