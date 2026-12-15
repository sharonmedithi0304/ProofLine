"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { EyeIcon, EyeOffIcon, LockIcon } from "@/components/icons";

type FormErrors = {
  email?: string;
  password?: string;
};

export function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("proofline-theme");
    if (savedTheme === "dark") {
      document.documentElement.dataset.theme = "dark";
      const frame = window.requestAnimationFrame(() => setTheme("dark"));
      return () => window.cancelAnimationFrame(frame);
    }

    document.documentElement.dataset.theme = "light";
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem("proofline-theme", nextTheme);
  }

  function fillDemoEmail(role: "Administrator" | "Reviewer" | "Creator") {
    setEmail(`${role.toLowerCase()}@demo.proofline.local`);
    setPassword("ProofLineDemo2026");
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
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    if (!validate()) return;

    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
      setNotice("Authentication is not connected yet. Your details have not been sent.");
    }, 900);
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
              <div className="descriptor">Brand Governance &amp; Content Integrity</div>
            </div>
          </header>

          <div className="brand-message">
            <p className="eyebrow">Evidence-led governance</p>
            <h1>Content, verified by evidence.</h1>
            <p className="brand-copy">
              Bring evidence, review decisions, and content standards into one accountable workspace.
            </p>
          </div>

          <div className="evidence-visual" aria-hidden="true">
            <svg viewBox="0 0 510 128" fill="none">
              <path className="trail-line" d="M18 82H106C124 82 132 68 132 52V38C132 26 140 18 152 18H246C260 18 268 26 268 38V66C268 78 276 86 290 86H382C396 86 404 78 404 66V52C404 40 412 32 424 32H492" />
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
        <div className="brand-footer">Governance, with a verifiable trail.</div>
      </section>

      <section className="auth-panel" aria-label="Company workspace sign in">
        <div className="auth-topbar">
          <span>ProofLine access</span>
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "Dark" : "Light"} Mode`}
            title={`Current: ${theme === "light" ? "Light" : "Dark"} Mode`}
          >
            <span className="theme-track" data-active={theme}>
              <span className="theme-thumb" />
            </span>
            <span>{theme === "light" ? "Light" : "Dark"} Mode</span>
          </button>
        </div>

        <div className="auth-card">
          <div className="auth-heading">
            <p className="section-kicker">Company workspace</p>
            <h2>Sign in to your workspace</h2>
            <p>Employees, admins and reviewers sign in using company credentials.</p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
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
                  if (errors.email) setErrors((current) => ({ ...current, email: undefined }));
                }}
              />
              {errors.email && (
                <p className="field-error" id="email-error" role="alert">{errors.email}</p>
              )}
            </div>

            <div className="field-group">
              <div className="label-row">
                <label htmlFor="password">Password</label>
                <button
                  type="button"
                  className="forgot-button"
                  onClick={() => setNotice("Password recovery is not connected yet.")}
                >
                  Forgot password?
                </button>
              </div>
              <div className="password-wrap">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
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
                <p className="field-error" id="password-error" role="alert">{errors.password}</p>
              )}
            </div>

            <label className="remember-row">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
              />
              <span className="custom-checkbox" aria-hidden="true" />
              <span>Keep me signed in</span>
            </label>

            {notice && (
              <div className="demo-notice" role="status">
                {notice}
              </div>
            )}

            <button className="signin-button" type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Signing in
                </>
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          <div className="guest-section">
            <div>
              <p className="guest-title">Guest verification</p>
              <p className="guest-copy">Anyone can verify product claims without creating an account.</p>
              <span className="no-login">No login required.</span>
            </div>
            <Link className="guest-link" href="/verify">
              Verify a product as guest <span aria-hidden="true">→</span>
            </Link>
          </div>

          <details
            className="demo-disclosure"
            open={demoOpen}
            onToggle={(event) => setDemoOpen(event.currentTarget.open)}
          >
            <summary>Judge Demo Access</summary>
            <div className="demo-options">
              {(["Administrator", "Reviewer", "Creator"] as const).map((role) => (
                <button key={role} type="button" onClick={() => fillDemoEmail(role)}>
                  {role}
                </button>
              ))}
            </div>
            <p>Demo placeholders only. No credentials or authentication are created.</p>
          </details>

          <div className="security-note">
            <LockIcon />
            <p>
              Secure workspace access. Your sign-in activity is protected by
              organization-level security controls.
            </p>
          </div>
        </div>

        <footer className="auth-footer">
          <span>&copy; 2026 ProofLine</span>
          <nav aria-label="Legal">
            <button type="button" onClick={() => setNotice("Privacy Policy is not available in this prototype.")}>Privacy</button>
            <button type="button" onClick={() => setNotice("Terms of Service are not available in this prototype.")}>Terms</button>
          </nav>
        </footer>
      </section>
    </main>
  );
}
