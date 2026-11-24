
"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { DEMO_ACCOUNTS, Role, SESSION_KEY } from "@/lib/proofline";
import { EyeIcon, EyeOffIcon, LockIcon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";
import {
  getActiveOrganizationMembership,
  getOrganizationMemberships,
} from "@/lib/supabase/organizations";

type FormErrors = {
  email?: string;
  password?: string;
  fullName?: string;
  organizationName?: string;
};

export function SignInPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [organizationName, setOrganizationName] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [isSignUp, setIsSignUp] = useState(false);
  const [needsOrganizationSetup, setNeedsOrganizationSetup] = useState(false);

  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [demoOpen, setDemoOpen] = useState(false);

  function fillDemoEmail(role: "Admin" | "Reviewer" | "Creator") {
    const key = role.toLowerCase() as Role;

    setIsSignUp(false);
    setEmail(DEMO_ACCOUNTS[key].email);
    setPassword(DEMO_ACCOUNTS[key].password);
    setErrors({});
    setNotice(`${role} demo credentials populated. Use Sign in to continue.`);
  }

  function validate() {
    const nextErrors: FormErrors = {};

    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      nextErrors.email = "Enter your work email address.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!password) {
      nextErrors.password = "Enter your password.";
    } else if (isSignUp && password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }

    if (isSignUp && !fullName.trim()) {
      nextErrors.fullName = "Enter your full name.";
    }

    if ((isSignUp || needsOrganizationSetup) && !organizationName.trim()) {
      nextErrors.organizationName = "Enter your organization name.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSignUp() {
    sessionStorage.removeItem(SESSION_KEY);
    const supabase = createClient();

    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    });

    if (error || !data.user) {
      setIsLoading(false);
      setNotice(error?.message || "Unable to create your account.");
      return;
    }

    // Store organization details if email confirmation is required.
    if (!data.session) {
      localStorage.setItem(
        "proofline_pending_organization",
        organizationName.trim()
      );

      setIsLoading(false);
      setNotice(
        "Account created successfully. Check your email to verify your account. After verification, sign in to finish creating your workspace."
      );
      return;
    }

    // Create the organization and assign the first user as Admin.
    const { error: organizationError } = await supabase.rpc(
      "create_organization",
      {
        p_name: organizationName.trim(),
      }
    );

    if (organizationError) {
      setIsLoading(false);
      setNotice(
        `Account created, but organization setup failed: ${organizationError.message}`
      );
      return;
    }

    localStorage.removeItem("proofline_pending_organization");

    setIsLoading(false);
    router.push("/admin");
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");

    if (!validate()) return;

    setIsLoading(true);

    // Recover workspace setup for an authenticated user.
    if (needsOrganizationSetup) {
      const supabase = createClient();

      const { error: organizationError } = await supabase.rpc(
        "create_organization",
        {
          p_name: organizationName.trim(),
        }
      );

      if (organizationError) {
        setIsLoading(false);
        setNotice(`Workspace creation failed: ${organizationError.message}`);
        return;
      }

      localStorage.removeItem("proofline_pending_organization");
      setNeedsOrganizationSetup(false);
      setIsLoading(false);
      router.push("/admin");
      router.refresh();
      return;
    }

    // Demo login remains separate from real Supabase authentication.
    if (!isSignUp) {
      const account = Object.entries(DEMO_ACCOUNTS).find(
        ([, value]) =>
          value.email === email.trim().toLowerCase() &&
          value.password === password
      );

      if (account) {
        const role = account[0] as Role;
        const supabase = createClient();
        const { error: signOutError } = await supabase.auth.signOut();

        if (signOutError) {
          setIsLoading(false);
          setNotice("Unable to end the existing workspace session. Try again.");
          return;
        }

        sessionStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            role,
            name: account[1].name,
          })
        );

        setIsLoading(false);
        router.push(`/${role}`);
        return;
      }
    }

    // Registration path.
    if (isSignUp) {
      await handleSignUp();
      return;
    }

    // Real Supabase login.
    sessionStorage.removeItem(SESSION_KEY);
    const supabase = createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error || !data.user) {
      setIsLoading(false);
      setErrors({
        password: "Invalid email or password.",
      });
      setNotice("Authentication failed. Check your credentials and try again.");
      return;
    }

    // Check organization membership.
    let memberships;
    try {
      memberships = await getOrganizationMemberships(data.user.id);
    } catch {
      await supabase.auth.signOut();
      setIsLoading(false);
      setNotice("Unable to verify your organization memberships. Try again.");
      return;
    }

    // Recover workspace setup for a newly verified user.
    if (!memberships.length) {
      const pendingOrganization = localStorage.getItem(
        "proofline_pending_organization"
      );

      if (pendingOrganization) {
        setOrganizationName(pendingOrganization);
      }

      setNeedsOrganizationSetup(true);
      setIsLoading(false);
      setNotice(
        "Your account is authenticated but has no organization. Enter your organization name below to finish setup."
      );
      return;
    }

    const membership = getActiveOrganizationMembership(
      data.user.id,
      memberships,
    );
    if (!membership) {
      setIsLoading(false);
      router.push("/workspace");
      return;
    }

    const role = membership.role;

    if (!["admin", "reviewer", "creator"].includes(role)) {
      await supabase.auth.signOut();
      setIsLoading(false);
      setNotice("Your organization role is invalid. Contact your administrator.");
      return;
    }

    setIsLoading(false);
    router.push(`/${role}`);
    router.refresh();
  }

  return (
    <main className="signin-shell">
      <section className="brand-panel" aria-label="ProofLine brand information">
        <div className="brand-content">
          <header className="brand-header">
            <div className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>

            <div>
              <div className="wordmark">ProofLine</div>
              <div className="descriptor">
                Brand Governance &amp; Content Integrity
              </div>
            </div>
          </header>

          <div className="brand-message">
            <p className="eyebrow">Evidence-led governance</p>
            <h1>Content, verified by evidence.</h1>
            <p className="brand-copy">
              Bring evidence, review decisions, and content standards into one
              accountable workspace.
            </p>
          </div>

          <div className="evidence-visual" aria-hidden="true">
            <svg viewBox="0 0 510 128" fill="none">
              <path
                className="trail-line"
                d="M18 82H106C124 82 132 68 132 52V38C132 26 140 18 152 18H246C260 18 268 26 268 38V66C268 78 276 86 290 86H382C396 86 404 78 404 66V52C404 40 412 32 424 32H492"
              />
              <circle className="trail-node" cx="18" cy="82" r="5" />
              <circle className="trail-node" cx="132" cy="18" r="5" />
              <circle className="trail-node" cx="268" cy="86" r="5" />
              <circle className="trail-node" cx="404" cy="32" r="5" />
              <circle className="trail-node filled" cx="492" cy="32" r="8" />
              <path className="trail-check" d="m488 32 3 3 6-7" />
            </svg>

            <div className="evidence-caption">
              <span>Evidence recorded</span>
              <span className="caption-rule" />
              <span>Review complete</span>
            </div>
          </div>
        </div>

        <div className="brand-footer">
          Governance, with a verifiable trail.
        </div>
      </section>

      <section className="auth-panel" aria-label="Company workspace authentication">
        <div className="auth-topbar">
          <span>ProofLine access</span>
          <span className="secure-status">
            <span /> Secure workspace
          </span>
        </div>

        <div className="auth-card">
          <div className="auth-heading">
            <p className="section-kicker">Company workspace</p>

            <h2>
              {needsOrganizationSetup
                ? "Finish creating your workspace"
                : isSignUp
                  ? "Create your workspace"
                  : "Sign in to your workspace"}
            </h2>

            <p>
              {needsOrganizationSetup
                ? "Your account is verified. Set up your organization to continue."
                : isSignUp
                  ? "Create your account and set up your organization."
                  : "Employees, admins and reviewers sign in using company credentials."}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {isSignUp && (
              <div className="field-group">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Your full name"
                  value={fullName}
                  aria-invalid={Boolean(errors.fullName)}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    if (errors.fullName) {
                      setErrors((current) => ({
                        ...current,
                        fullName: undefined,
                      }));
                    }
                  }}
                />
                {errors.fullName && (
                  <p className="field-error" role="alert">
                    {errors.fullName}
                  </p>
                )}
              </div>
            )}

            {(isSignUp || needsOrganizationSetup) && (
              <div className="field-group">
                <label htmlFor="organizationName">Organization name</label>
                <input
                  id="organizationName"
                  name="organizationName"
                  type="text"
                  placeholder="Company or team name"
                  value={organizationName}
                  aria-invalid={Boolean(errors.organizationName)}
                  onChange={(event) => {
                    setOrganizationName(event.target.value);
                    if (errors.organizationName) {
                      setErrors((current) => ({
                        ...current,
                        organizationName: undefined,
                      }));
                    }
                  }}
                />
                {errors.organizationName && (
                  <p className="field-error" role="alert">
                    {errors.organizationName}
                  </p>
                )}
              </div>
            )}

            <div className="field-group">
              <label htmlFor="email">Email address</label>

              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (errors.email) {
                    setErrors((current) => ({
                      ...current,
                      email: undefined,
                    }));
                  }
                }}
              />

              {errors.email && (
                <p className="field-error" id="email-error" role="alert">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="field-group">
              <div className="label-row">
                <label htmlFor="password">Password</label>

                {!isSignUp && (
                  <button
                    type="button"
                    className="forgot-button"
                    onClick={() =>
                      setNotice("Password recovery is not connected yet.")
                    }
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              <div className="password-wrap">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  placeholder={
                    isSignUp
                      ? "Create a password (8+ characters)"
                      : "Enter your password"
                  }
                  value={password}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password ? "password-error" : undefined
                  }
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (errors.password) {
                      setErrors((current) => ({
                        ...current,
                        password: undefined,
                      }));
                    }
                  }}
                />

                <button
                  type="button"
                  className="visibility-button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>

              {errors.password && (
                <p className="field-error" id="password-error" role="alert">
                  {errors.password}
                </p>
              )}
            </div>

            {!isSignUp && (
              <label className="remember-row">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                <span className="custom-checkbox" aria-hidden="true" />
                <span>Keep me signed in</span>
              </label>
            )}

            {notice && (
              <div className="demo-notice" role="status">
                {notice}
              </div>
            )}

            <button
              className="signin-button"
              type="submit"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  {needsOrganizationSetup
                    ? "Creating workspace"
                    : isSignUp
                      ? "Creating account"
                      : "Signing in"}
                </>
              ) : needsOrganizationSetup ? (
                "Create workspace"
              ) : isSignUp ? (
                "Create account"
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          {!needsOrganizationSetup && (
            <div style={{ textAlign: "center", marginTop: "16px" }}>
              <span style={{ color: "var(--text-secondary, #888)" }}>
                {isSignUp
                  ? "Already have an account? "
                  : "New to ProofLine? "}
              </span>

              <button
                type="button"
                className="forgot-button"
                onClick={() => {
                  setIsSignUp((current) => !current);
                  setErrors({});
                  setNotice("");
                }}
              >
                {isSignUp ? "Sign in" : "Create an account"}
              </button>
            </div>
          )}

          <div className="guest-section">
            <div>
              <p className="guest-title">Guest verification</p>
              <p className="guest-copy">
                Anyone can verify product claims without creating an account.
              </p>
              <span className="no-login">No login required.</span>
            </div>

            <a className="guest-link" href="/verify">
              Verify a product as guest <span aria-hidden="true">→</span>
            </a>
          </div>

          {!isSignUp && !needsOrganizationSetup && (
            <details
              className="demo-disclosure"
              open={demoOpen}
              onToggle={(event) => setDemoOpen(event.currentTarget.open)}
            >
              <summary>Judge Demo Access</summary>

              <div className="demo-options">
                {(["Admin", "Reviewer", "Creator"] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => fillDemoEmail(role)}
                  >
                    {role}
                  </button>
                ))}
              </div>

              <p>
                Demo placeholders only. No credentials or authentication are
                created.
              </p>
            </details>
          )}

          <div className="security-note">
            <LockIcon />
            <p>
              Secure workspace access. Your sign-in activity is protected by
              organization-level security controls.
            </p>
          </div>
        </div>

        <footer className="auth-footer">
          <span>© 2026 ProofLine</span>

          <nav aria-label="Legal">
            <button
              type="button"
              onClick={() =>
                setNotice("Privacy Policy is not available in this prototype.")
              }
            >
              Privacy
            </button>

            <button
              type="button"
              onClick={() =>
                setNotice("Terms of Service are not available in this prototype.")
              }
            >
              Terms
            </button>
          </nav>
        </footer>
      </section>
    </main>
  );
}
