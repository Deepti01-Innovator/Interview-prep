// Known company interview processes. For other companies the AI writes the typical process.
export type Loop = { name: string; note: string; rounds: [string, string, string][] }; // [round, who runs it, focus]

export const LOOPS: Record<string, Loop> = {
  amazon: {
    name: 'Amazon',
    note: "Built around Amazon's Leadership Principles: each interviewer probes one or two of them, and stories should be in STAR form with data.",
    rounds: [
      ['Online assessment', 'Many technical and entry-level roles', 'Timed skills test plus work-style questions'],
      ['Recruiter screen', 'Recruiter, about 30 minutes', 'Background, motivation and early Leadership Principles fit'],
      ['Hiring manager screen', 'Hiring manager', "Deeper on your experience, the team's domain and conflict resolution"],
      ['Loop 1', 'Hiring manager or senior team member', 'Functional depth plus one or two Leadership Principles'],
      ['Loop 2', 'Peer on the team', 'Role skills plus one or two Leadership Principles'],
      ['Loop 3', 'Cross-functional partner', 'Working across teams plus one or two Leadership Principles'],
      ['Bar Raiser', 'Trained interviewer from outside the team', 'Long-term potential and the hiring bar; probes hardest'],
      ['Written or case exercise', 'Some roles', 'Writing or analysis, such as an Excel or case task'],
    ],
  },
};

export const GENERIC_ROUNDS = ['Recruiter screen', 'Hiring manager 1', 'Hiring manager 2', 'Hiring manager 3', 'Panel', 'Case study / live exercise'];

export function loopFor(company?: string | null): Loop | null {
  const k = String(company || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/)[0];
  return LOOPS[k] || null;
}
