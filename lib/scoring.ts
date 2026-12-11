// Master story scoring: 9 weighted dimensions rated 0-4, scaled to 100.
export type DimKey =
  | 'situation' | 'current' | 'strategy' | 'actions' | 'stakeholders'
  | 'tradeoffs' | 'conflict' | 'results' | 'reflection';

export const DIMS: { key: DimKey; name: string; weight: number; gate: number; desc: string }[] = [
  { key: 'situation', name: 'Situation & Stakes', weight: 10, gate: 0, desc: 'The context and what was at stake before you took action.' },
  { key: 'current', name: 'Current State', weight: 10, gate: 3, desc: 'What problem existed and why it needed to change.' },
  { key: 'strategy', name: 'Strategy / Hypothesis', weight: 8, gate: 0, desc: 'Your reasoning, hypothesis, or approach to the problem.' },
  { key: 'actions', name: 'Actions & Execution', weight: 8, gate: 0, desc: 'The concrete steps you personally took to drive the work.' },
  { key: 'stakeholders', name: 'Stakeholder Management', weight: 12, gate: 3, desc: 'How you influenced, aligned, and navigated people.' },
  { key: 'tradeoffs', name: 'Prioritization & Tradeoffs', weight: 12, gate: 3, desc: 'What you chose not to do and why.' },
  { key: 'conflict', name: 'Conflict / Disagreement', weight: 12, gate: 3, desc: 'Real tension you navigated: pushback, disagreements, or competing interests.' },
  { key: 'results', name: 'Results & Impact', weight: 10, gate: 0, desc: 'Quantified or clearly articulated outcomes from your actions.' },
  { key: 'reflection', name: 'Reflection', weight: 8, gate: 1, desc: "What you learned and how you'd approach it differently." },
];

export const ANCHORS = [
  { name: 'Missing', desc: 'No evidence of this element in the story.', cls: 'b-mi' },
  { name: 'Weak', desc: 'Mentioned but vague, thin, or underdeveloped.', cls: 'b-no' },
  { name: 'Partial', desc: 'Present with some evidence, but key details missing.', cls: 'b-pa' },
  { name: 'Strong', desc: 'Clear, specific, and credible evidence present.', cls: 'b-st' },
  { name: 'Excellent', desc: "Detailed, specific evidence that fully satisfies this dimension's Excellent anchor.", cls: 'b-ok' },
];

export const BANDS = [
  { min: 85, name: 'Bank-Ready', desc: 'Eligible for Story Bank', range: '85–100', cls: 'b-ok' },
  { min: 70, name: 'Strong', desc: 'Nearly there, polish a few sections', range: '70–84', cls: 'b-st' },
  { min: 50, name: 'Partial', desc: 'Good foundation, key gaps remain', range: '50–69', cls: 'b-pa' },
  { min: 0, name: 'Not Yet', desc: 'Significant development needed', range: '< 50', cls: 'b-no' },
];

export type Ratings = Record<DimKey, { score: number; evidence?: string; improve?: string }>;

const WSUM = DIMS.reduce((a, d) => a + d.weight, 0);
const r04 = (v: unknown) => Math.max(0, Math.min(4, Math.round(Number(v) || 0)));

export function normalize(raw: any): Ratings {
  const out = {} as Ratings;
  for (const d of DIMS) {
    const x = raw?.[d.key] || {};
    out[d.key] = { score: r04(x.score), evidence: String(x.evidence || '').slice(0, 400), improve: String(x.improve || '').slice(0, 400) };
  }
  return out;
}

export const totalScore = (r: Ratings) =>
  Math.round((DIMS.reduce((a, d) => a + (d.weight * r04(r[d.key]?.score)) / 4, 0) / WSUM) * 100);

export const bandOf = (s: number) => BANDS.find((b) => s >= b.min)!;

export function gates(r: Ratings, total: number) {
  return [
    { label: 'Overall score 85 or higher', ok: total >= 85 },
    ...DIMS.filter((d) => d.gate).map((d) => ({ label: `${d.name} rated ${d.gate} or above`, ok: r04(r[d.key]?.score) >= d.gate })),
  ];
}

export const passesFinal = (r: Ratings, total: number) => gates(r, total).every((g) => g.ok);

export const FUNCTION_GROUPS = [
  'Finance', 'Tech / Engineering', 'Operations', 'Product', 'Data & Analytics',
  'Marketing', 'Sales', 'People / HR', 'Legal',
] as const;
