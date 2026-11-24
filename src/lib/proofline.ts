export type Role = "admin" | "reviewer" | "creator";
export type SubmissionStatus = "Under Review" | "Changes Requested" | "Resubmitted" | "Approved" | "Rejected";
export type FindingVerdict = "Supported" | "Contradicted" | "Unsupported" | "Inconclusive";

export type Finding = {
  id: string;
  title: string;
  category: string;
  severity: "High" | "Medium" | "Low";
  originalText: string;
  explanation: string;
  guidelineId: string;
  guidelineTitle: string;
  evidenceId: string;
  evidenceTitle: string;
  verdict: FindingVerdict;
  confidence: number;
  correction: string;
  automatedAssessment: string;
};

export type Submission = {
  id: string;
  title: string;
  content: string;
  format: "Text" | "Image" | "PDF";
  attachment?: {
    name: string;
    size: number;
    type: string;
    path?: string;
    organizationId?: string;
  };
  creator: string;
  submittedAt: string;
  status: SubmissionStatus;
  reviewer: string;
  findings: Finding[];
  comments: { actor: string; text: string; at: string }[];
  revisions: { content: string; at: string; note: string }[];
  decision?: { actor: string; decision: string; reason: string; at: string };
  history: { action: string; actor: string; at: string; detail: string }[];
};

export type Guideline = { id: string; title: string; category: string; description: string; status: "Active" | "Archived"; version: string; updated: string };
export type Evidence = { id: string; title: string; publisher: string; excerpt: string; associatedClaim: string; relation: string; disclosure: string };
export type Fact = { id: string; fact: string; source: string; status: "Active" | "Archived"; notes: string };
export type Terminology = { id: string; preferred: string; disallowed: string; replacement: string; status: "Active" | "Archived"; explanation: string };

export type DemoStore = {
  submissions: Submission[];
  guidelines: Guideline[];
  evidence: Evidence[];
  facts: Fact[];
  terminology: Terminology[];
};

export const DEMO_ACCOUNTS: Record<Role, { email: string; password: string; name: string }> = {
  admin: { email: "admin@proofline.demo", password: "ProofLineDemo2026", name: "Avery Morgan" },
  reviewer: { email: "reviewer@proofline.demo", password: "ProofLineDemo2026", name: "Jordan Lee" },
  creator: { email: "creator@proofline.demo", password: "ProofLineDemo2026", name: "Samira Khan" },
};

export const seedStore: DemoStore = {
  guidelines: [
    { id: "G-101", title: "Evidence required for performance claims", category: "Promotional claims", description: "Performance and efficacy claims must identify evidence or use supported, qualified language.", status: "Active", version: "v2.1", updated: "2026-11-18" },
    { id: "G-102", title: "Preferred sustainability language", category: "Terminology", description: "Use precise, measurable sustainability language. Avoid absolute environmental claims without evidence.", status: "Active", version: "v1.4", updated: "2026-11-15" },
    { id: "G-103", title: "Warm, direct product voice", category: "Brand voice", description: "Use direct, useful language. Avoid hype, urgency, and unsupported superlatives.", status: "Active", version: "v3.0", updated: "2026-11-12" },
  ],
  evidence: [
    { id: "EV-201", title: "Fictional product performance record", publisher: "Demo Evidence Vault", excerpt: "The demonstration record supports a qualified 48-hour battery claim for Standard Mode; it does not support an unconditional 48-hour claim.", associatedClaim: "Battery life", relation: "Supports qualified claim", disclosure: "Fictional demonstration evidence" },
  ],
  facts: [
    { id: "F-301", fact: "Standard Mode battery testing is qualified for up to 48 hours.", source: "Demo internal test record", status: "Active", notes: "Fictional seeded fact for demonstration." },
  ],
  terminology: [
    { id: "T-401", preferred: "eco-conscious", disallowed: "100% eco-friendly", replacement: "made with recycled materials", status: "Active", explanation: "Avoid an absolute sustainability claim without a complete lifecycle assessment." },
  ],
  submissions: [
    {
      id: "PL-1042", title: "Aurora headphones launch copy", content: "Aurora Headphones deliver studio-quality sound and last up to 48 hours. They are 100% eco-friendly and make every listening session effortless.",
      format: "Text", creator: "Samira Khan", submittedAt: "2026-11-23T08:20:00.000Z", status: "Changes Requested", reviewer: "Jordan Lee",
      findings: [
        { id: "FN-001", title: "Absolute sustainability claim", category: "Promotional claims", severity: "High", originalText: "100% eco-friendly", explanation: "The absolute claim is broader than the available fictional evidence. It may imply a complete lifecycle assessment.", guidelineId: "G-102", guidelineTitle: "Preferred sustainability language", evidenceId: "EV-201", evidenceTitle: "Fictional product performance record", verdict: "Unsupported", confidence: 88, correction: "made with recycled materials", automatedAssessment: "DEMO ANALYSIS - Simulated verification" },
        { id: "FN-002", title: "Battery claim should be qualified", category: "Facts", severity: "Medium", originalText: "last up to 48 hours", explanation: "The seeded performance record qualifies battery life under Standard Mode. Preserve the qualifier to avoid implying all-use performance.", guidelineId: "G-101", guidelineTitle: "Evidence required for performance claims", evidenceId: "EV-201", evidenceTitle: "Fictional product performance record", verdict: "Supported", confidence: 91, correction: "last up to 48 hours in Standard Mode", automatedAssessment: "DEMO ANALYSIS - Simulated verification" },
      ],
      comments: [{ actor: "Jordan Lee", text: "Please qualify the battery claim and replace the absolute sustainability language.", at: "2026-11-23T09:10:00.000Z" }],
      revisions: [],
      history: [
        { action: "Submitted for review", actor: "Samira Khan", at: "2026-11-23T08:20:00.000Z", detail: "Demo submission created" },
        { action: "Changes requested", actor: "Jordan Lee", at: "2026-11-23T09:10:00.000Z", detail: "Two findings require revision" },
      ],
    },
  ],
};

export const STORE_KEY = "proofline-demo-store-v1";
export const SESSION_KEY = "proofline-demo-session";

export function loadStore(): DemoStore {
  if (typeof window === "undefined") return seedStore;
  try {
    const value = window.localStorage.getItem(STORE_KEY);
    return value ? JSON.parse(value) as DemoStore : seedStore;
  } catch {
    return seedStore;
  }
}

export function saveStore(store: DemoStore) {
  if (typeof window !== "undefined") window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

export function runDemoAnalysis(content: string, format: Submission["format"]): Finding[] {
  if (format === "Image") return [];

  const lower = content.toLowerCase();
  const findings: Finding[] = [];
  if (/\b100%\s*(eco-friendly|guaranteed|effective|clinical)/i.test(lower)) {
    findings.push({
      id: "FN-DEMO-1", title: "Absolute promotional claim", category: "Promotional claims", severity: "High",
      originalText: content.match(/100%\s*(eco-friendly|guaranteed|effective|clinical)[^.!,]*/i)?.[0] || "100% claim",
      explanation: "An absolute promotional claim may exceed the available fictional evidence. Replace it with measurable or qualified language.",
      guidelineId: "G-102", guidelineTitle: "Preferred sustainability language", evidenceId: "EV-201", evidenceTitle: "Fictional product performance record",
      verdict: "Unsupported", confidence: 86, correction: "made with recycled materials",
      automatedAssessment: "DEMO ANALYSIS - Simulated verification",
    });
  }
  if (/\b(last|lasting|lasts)\s+(up to\s*)?48 hours\b/i.test(lower)) {
    findings.push({
      id: "FN-DEMO-2", title: "Battery claim needs a usage qualifier", category: "Facts", severity: "Medium",
      originalText: content.match(/(?:last|lasting|lasts)\s+(?:up to\s*)?48 hours[^.!,]*/i)?.[0] || "48-hour battery claim",
      explanation: "The fictional seeded record supports Standard Mode usage only. The submitted wording should retain that condition.",
      guidelineId: "G-101", guidelineTitle: "Evidence required for performance claims", evidenceId: "EV-201", evidenceTitle: "Fictional product performance record",
      verdict: "Supported", confidence: 90, correction: "last up to 48 hours in Standard Mode",
      automatedAssessment: "DEMO ANALYSIS - Simulated verification",
    });
  }
  if (!findings.length) {
    findings.push({
      id: "FN-DEMO-3", title: "No deterministic rule triggered", category: "Guideline compliance", severity: "Low",
      originalText: content.slice(0, 140),
      explanation: "The deterministic demo engine found no configured terminology or promotional-claim pattern. This is inconclusive, not a clear approval.",
      guidelineId: "G-103", guidelineTitle: "Warm, direct product voice", evidenceId: "EV-201", evidenceTitle: "Fictional product performance record",
      verdict: "Inconclusive", confidence: 55, correction: "Preserve direct, evidence-qualified wording.",
      automatedAssessment: "DEMO ANALYSIS - Simulated verification",
    });
  }
  if (format === "PDF") {
    findings[0].explanation += " PDF text extraction was not performed.";
  }
  return findings;
}
