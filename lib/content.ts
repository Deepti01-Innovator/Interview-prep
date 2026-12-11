// Original question bank and sample resumes (made-up people and companies).
export type BankQuestion = { c: string; t: string; f: string; l: string; q: string; g: string };
export const QUESTIONS: BankQuestion[] = [
 {
  "c": "Behavioral",
  "t": "Leadership",
  "f": "All",
  "l": "Senior",
  "q": "Tell me about a time you led a team through a major change that people resisted.",
  "g": "Name the change and why it mattered, the specific resistance, how you brought people along one by one, and a measurable outcome."
 },
 {
  "c": "Behavioral",
  "t": "Conflict",
  "f": "All",
  "l": "Mid",
  "q": "Describe a disagreement with a senior stakeholder. How did you resolve it?",
  "g": "Show you understood their incentives, used data rather than opinion, and kept the relationship intact. Say what you conceded."
 },
 {
  "c": "Behavioral",
  "t": "Failure",
  "f": "All",
  "l": "Mid",
  "q": "Tell me about a time you got something important wrong.",
  "g": "Own the mistake plainly, explain the root cause, what you fixed, and the process you changed so it doesn't recur."
 },
 {
  "c": "Behavioral",
  "t": "Prioritization",
  "f": "All",
  "l": "Senior",
  "q": "Walk me through a time you had to say no to a leader's request. What did you choose instead and why?",
  "g": "Make the tradeoff explicit: what you gave up, the criteria you used, and how you communicated it."
 },
 {
  "c": "Behavioral",
  "t": "Influence",
  "f": "All",
  "l": "Senior",
  "q": "Tell me about a time you changed a decision you had no authority over.",
  "g": "Map the decision makers, show how you built allies, and the evidence that tipped the decision."
 },
 {
  "c": "Behavioral",
  "t": "Ambiguity",
  "f": "All",
  "l": "Mid",
  "q": "Describe a project where the goal was unclear at the start. How did you create clarity?",
  "g": "Show how you framed the problem, the hypothesis you tested first, and how you got sign-off on scope."
 },
 {
  "c": "Behavioral",
  "t": "Stakeholders",
  "f": "All",
  "l": "Senior",
  "q": "Tell me about a time two executives wanted opposite things from you.",
  "g": "Show you surfaced the conflict early, gave both a fair hearing, and drove to a decision rather than splitting the difference."
 },
 {
  "c": "Behavioral",
  "t": "Results",
  "f": "All",
  "l": "Mid",
  "q": "What's the accomplishment you're proudest of in the last two years?",
  "g": "Pick one with numbers. Spend most of the time on what you personally did, not the team."
 },
 {
  "c": "Behavioral",
  "t": "Hiring",
  "f": "All",
  "l": "Senior",
  "q": "Tell me about a time you had to manage out an underperformer.",
  "g": "Show fairness: clear expectations, support, documentation, and how you protected the rest of the team."
 },
 {
  "c": "Behavioral",
  "t": "Growth",
  "f": "All",
  "l": "Mid",
  "q": "Tell me about feedback that was hard to hear. What did you do with it?",
  "g": "Quote the feedback, admit why it stung, and show the concrete behavior change since."
 },
 {
  "c": "Behavioral",
  "t": "Intro",
  "f": "All",
  "l": "All",
  "q": "Could you tell me a little about yourself?",
  "g": "Ninety seconds: present role and scope, two career highlights with numbers, and why this role is the logical next step."
 },
 {
  "c": "Behavioral",
  "t": "Motivation",
  "f": "All",
  "l": "All",
  "q": "Why this company, and why now?",
  "g": "Tie a specific fact about their business or stage to a specific strength of yours."
 },
 {
  "c": "Technical",
  "t": "Forecasting",
  "f": "Finance",
  "l": "Senior",
  "q": "Walk me through how you build a bottoms-up revenue forecast for a SaaS business and reconcile it to top-down targets.",
  "g": "Cover pipeline by stage and conversion, new vs expansion vs churn, seasonality, and how you close the gap with leadership."
 },
 {
  "c": "Technical",
  "t": "SaaS metrics",
  "f": "Finance",
  "l": "Mid",
  "q": "How do ARR, revenue and bookings differ, and when do they diverge?",
  "g": "Define each, then give examples: multi-year prepay, ramp deals, usage-based pricing, and churn timing."
 },
 {
  "c": "Technical",
  "t": "SaaS metrics",
  "f": "Finance",
  "l": "Mid",
  "q": "Net revenue retention fell from 118% to 106% in a year. How would you diagnose it?",
  "g": "Decompose into expansion, contraction and churn by cohort, segment and product, then tie each driver to an owner."
 },
 {
  "c": "Technical",
  "t": "Unit economics",
  "f": "Finance",
  "l": "Mid",
  "q": "How do you calculate CAC payback, and what would make you distrust the number?",
  "g": "Formula with gross margin, then pitfalls: blended vs paid CAC, timing lags, and channel mix shifts."
 },
 {
  "c": "Technical",
  "t": "Budgeting",
  "f": "Finance",
  "l": "Senior",
  "q": "The CEO asks you to cut opex by 15% next quarter without hurting growth. How do you approach it?",
  "g": "Baseline by function, separate growth-critical from discretionary, quick wins vs structural, and how you'd present scenarios."
 },
 {
  "c": "Technical",
  "t": "Accounting",
  "f": "Finance",
  "l": "Mid",
  "q": "Walk me through how a $1M increase in depreciation flows through the three statements.",
  "g": "Income statement down after tax, cash flow adds it back, balance sheet PP&E down and retained earnings down; cash up by the tax shield."
 },
 {
  "c": "Technical",
  "t": "Variance analysis",
  "f": "Finance",
  "l": "Mid",
  "q": "Gross margin came in 3 points below plan. How do you explain it to the CFO in five minutes?",
  "g": "Bridge from plan to actual: price, mix, volume, cost rates and one-offs, with what's recurring and what you're doing about it."
 },
 {
  "c": "Technical",
  "t": "Modeling",
  "f": "Finance",
  "l": "Senior",
  "q": "How would you model the capacity and cost of a new data center build?",
  "g": "Capex phasing, power and utilization ramps, depreciation lives, opex per MW, and sensitivity on utilization and power cost."
 },
 {
  "c": "Technical",
  "t": "Pricing",
  "f": "Finance",
  "l": "Senior",
  "q": "How would you evaluate moving from seat-based to usage-based pricing?",
  "g": "Customer cohort impact, revenue predictability, margin per unit, migration path, and the metrics you'd watch in the pilot."
 },
 {
  "c": "Technical",
  "t": "Business partnering",
  "f": "Finance",
  "l": "Mid",
  "q": "How do you build a headcount plan with a sales leader who always wants more reps?",
  "g": "Capacity model: quota, ramp, attainment, territory coverage, and the payback threshold you agree on together."
 },
 {
  "c": "Technical",
  "t": "System design",
  "f": "Tech / Engineering",
  "l": "Senior",
  "q": "Design a URL shortener that handles 10,000 writes per second.",
  "g": "Requirements, key generation, storage choice, caching, redirects, analytics pipeline, and failure modes."
 },
 {
  "c": "Technical",
  "t": "System design",
  "f": "Tech / Engineering",
  "l": "Senior",
  "q": "How would you design a rate limiter for a public API?",
  "g": "Token bucket vs sliding window, where it lives, distributed counters, and how clients learn their limits."
 },
 {
  "c": "Technical",
  "t": "Debugging",
  "f": "Tech / Engineering",
  "l": "Mid",
  "q": "Latency on a key endpoint doubled after a deploy. Walk me through how you find the cause.",
  "g": "Confirm the signal, diff the deploy, check traces and dependencies, form hypotheses, roll back if needed, and write the postmortem."
 },
 {
  "c": "Technical",
  "t": "Architecture",
  "f": "Tech / Engineering",
  "l": "Senior",
  "q": "When would you split a monolith into services, and when would you not?",
  "g": "Team boundaries, deploy pain, scaling needs vs operational cost, and a strangler approach."
 },
 {
  "c": "Technical",
  "t": "Data",
  "f": "Data & Analytics",
  "l": "Mid",
  "q": "A dashboard shows signups fell 20% overnight. How do you check it's real?",
  "g": "Tracking changes, pipeline delays, definition changes, segment cuts, and an independent source."
 },
 {
  "c": "Technical",
  "t": "Experimentation",
  "f": "Data & Analytics",
  "l": "Mid",
  "q": "How do you decide how long to run an A/B test?",
  "g": "Minimum detectable effect, baseline rate, power, weekly cycles, and why peeking inflates false positives."
 },
 {
  "c": "Technical",
  "t": "Product sense",
  "f": "Product",
  "l": "Mid",
  "q": "How would you improve onboarding for a B2B analytics product?",
  "g": "Define the activation moment, find the biggest drop-off with data, propose and size two ideas, and pick metrics."
 },
 {
  "c": "Technical",
  "t": "Prioritization",
  "f": "Product",
  "l": "Senior",
  "q": "You have five roadmap requests and room for two. How do you decide?",
  "g": "Impact, confidence, effort and strategic fit, plus how you tell the three you said no to."
 },
 {
  "c": "Technical",
  "t": "Supply chain",
  "f": "Operations",
  "l": "Mid",
  "q": "A key supplier just announced a six-week delay. What do you do in the first 48 hours?",
  "g": "Quantify exposure, secure alternatives, prioritize customers, communicate, and set up a daily cadence."
 },
 {
  "c": "Technical",
  "t": "Process",
  "f": "Operations",
  "l": "Senior",
  "q": "How would you cut order-to-cash cycle time by 30%?",
  "g": "Map the process, measure each step, find the bottleneck, automate handoffs, and track leading indicators."
 },
 {
  "c": "Technical",
  "t": "Metrics",
  "f": "Operations",
  "l": "Mid",
  "q": "Which five metrics would you put on an operations dashboard for a growing marketplace?",
  "g": "Fulfillment rate, cycle time, cost per order, quality defects and capacity utilization, each with an owner and a target."
 },
 {
  "c": "Technical",
  "t": "Go-to-market",
  "f": "Sales",
  "l": "Mid",
  "q": "Walk me through how you'd build a territory plan for a new region.",
  "g": "Total addressable accounts, segmentation, coverage model, pipeline math to quota, and first-90-day plays."
 },
 {
  "c": "Technical",
  "t": "Positioning",
  "f": "Marketing",
  "l": "Mid",
  "q": "How would you position a product entering a crowded category?",
  "g": "Pick a narrow audience, the alternative they use today, a sharp differentiator, and proof points."
 },
 {
  "c": "Technical",
  "t": "People",
  "f": "People / HR",
  "l": "Senior",
  "q": "Attrition doubled in one department. How do you investigate?",
  "g": "Exit and stay interviews, manager effect, comp benchmarks, workload data, and a targeted action plan."
 },
 {
  "c": "Case",
  "t": "Market sizing",
  "f": "All",
  "l": "Mid",
  "q": "Estimate the annual market for GPU cloud capacity in the United States.",
  "g": "State assumptions clearly, segment by buyer type, triangulate two ways, and sanity check the final number."
 },
 {
  "c": "Case",
  "t": "Investment",
  "f": "Finance",
  "l": "Senior",
  "q": "Should we build or buy a billing system? Walk me through the analysis.",
  "g": "Total cost of ownership over five years, time to value, risk, strategic control, and a recommendation with triggers."
 },
 {
  "c": "Case",
  "t": "Profitability",
  "f": "All",
  "l": "Mid",
  "q": "A product line's profit fell 25% while revenue grew. Where do you look?",
  "g": "Revenue mix and price, then cost of goods, then operating costs, then one-offs. Quantify each piece."
 },
 {
  "c": "Leadership",
  "t": "Strategy",
  "f": "All",
  "l": "Executive",
  "q": "What would you do in your first 90 days in this role?",
  "g": "Listen and learn, quick wins, a diagnosis, then a plan with priorities and how you'll measure success."
 },
 {
  "c": "Leadership",
  "t": "Team building",
  "f": "All",
  "l": "Executive",
  "q": "How do you build a team you inherited that's underperforming?",
  "g": "Assess people and process separately, set clear standards, invest in the strong, make hard calls quickly."
 },
 {
  "c": "Leadership",
  "t": "Board",
  "f": "Finance",
  "l": "Executive",
  "q": "How do you prepare a board deck when the quarter went badly?",
  "g": "Lead with the miss and its causes, what's in your control, the fix with owners and dates, and the revised outlook."
 },
 {
  "c": "Ask them",
  "t": "Role",
  "f": "All",
  "l": "All",
  "q": "What would make someone in this role exceptional at the end of the first year?",
  "g": "Listen for the real priorities and use them in your follow-up note."
 },
 {
  "c": "Ask them",
  "t": "Team",
  "f": "All",
  "l": "All",
  "q": "What's the biggest tension between this team and the rest of the business today?",
  "g": "Shows you think about stakeholders, and tells you what you're walking into."
 },
 {
  "c": "Ask them",
  "t": "Company",
  "f": "All",
  "l": "All",
  "q": "Which assumption in the current plan worries you most?",
  "g": "Great for finance roles: it shows judgment and invites a real conversation."
 },
 {
  "c": "Technical",
  "t": "Contracts",
  "f": "Legal",
  "l": "Mid",
  "q": "Walk me through how you'd negotiate a limitation of liability clause with a large enterprise customer.",
  "g": "Explain the risk you're protecting against, your fallback positions, carve-outs you'd accept, and how you'd keep the deal moving."
 },
 {
  "c": "Technical",
  "t": "Compliance",
  "f": "Legal",
  "l": "Senior",
  "q": "How would you build a privacy compliance program for a company expanding into the EU?",
  "g": "Data mapping, lawful bases, processor agreements, transfer mechanisms, governance, and how you'd prioritize with a small team."
 },
 {
  "c": "Behavioral",
  "t": "Business partnering",
  "f": "Legal",
  "l": "Mid",
  "q": "Tell me about a time you said yes to a risky business request, and how you made it safe.",
  "g": "Show you understood the business goal, quantified the risk, and found a structure that enabled the deal."
 }
];

export type SampleResume = { f: string; role: string; name: string; contact: string; summary: string; jobs: { co: string; t: string; d: string; b: string[] }[]; skills: string; edu: string };
export const RESUMES: SampleResume[] = [
 {
  "f": "Finance",
  "role": "Senior FP&A Manager",
  "name": "Alex Morgan",
  "contact": "San Francisco, CA · alex.morgan@example.com · linkedin.com/in/example",
  "summary": "FP&A leader with 10 years in B2B SaaS. Built forecasting and planning for businesses from $40M to $300M ARR, partnered with sales and product leaders, and brought forecast accuracy within 2%.",
  "jobs": [
   {
    "co": "Cloud software company",
    "t": "Senior Manager, FP&A",
    "d": "2021–Present",
    "b": [
     "Own the $180M ARR revenue forecast; rebuilt the model bottoms-up by segment and cut quarterly forecast error from 9% to 2%",
     "Partner with the CRO on a $60M sales capacity plan; introduced ramp and attainment curves that lowered CAC payback by 4 months",
     "Led the annual operating plan across 9 departments; delivered the budget 3 weeks earlier than prior year",
     "Built the board reporting package and a monthly ARR bridge used by the CEO and CFO"
    ]
   },
   {
    "co": "Data infrastructure startup",
    "t": "FP&A Manager",
    "d": "2017–2021",
    "b": [
     "Created the first 3-statement model ahead of a $75M Series C",
     "Ran pricing analysis for a usage-based tier that grew net revenue retention from 108% to 121%",
     "Automated monthly variance reporting, saving 30 hours a month"
    ]
   }
  ],
  "skills": "Revenue forecasting · SaaS metrics · Headcount and capacity planning · Board reporting · Excel, SQL, Adaptive, NetSuite, Looker",
  "edu": "MBA, Finance · BS, Economics"
 },
 {
  "f": "Finance",
  "role": "Director, Strategic Finance",
  "name": "Jordan Lee",
  "contact": "Santa Clara, CA · jordan.lee@example.com",
  "summary": "Strategic finance director focused on infrastructure and AI businesses. Led capex planning for $1.2B of data center investments and built the long-range plan used for fundraising.",
  "jobs": [
   {
    "co": "AI infrastructure company",
    "t": "Director, Strategic Finance",
    "d": "2022–Present",
    "b": [
     "Built the 5-year capacity and capex model for 400 MW of data center buildout across 6 sites",
     "Negotiated power and colocation terms with operations, saving $38M over contract life",
     "Led the financial case for a $500M debt facility; partnered with treasury and legal through close",
     "Manage a team of 5 across FP&A and strategic finance"
    ]
   },
   {
    "co": "Semiconductor company",
    "t": "Senior Finance Manager",
    "d": "2016–2022",
    "b": [
     "Owned P&L forecasting for a $2B product line; explained gross margin bridges to the executive team monthly",
     "Ran build-vs-buy analysis for a planning system that cut close time by 3 days"
    ]
   }
  ],
  "skills": "Long-range planning · Capex and unit economics · Debt and equity financing · Scenario modeling · Executive communication",
  "edu": "BS, Finance · CFA Level II"
 },
 {
  "f": "Tech / Engineering",
  "role": "Senior Software Engineer",
  "name": "Sam Patel",
  "contact": "Seattle, WA · sam.patel@example.com · github.com/example",
  "summary": "Backend engineer with 8 years building high-throughput distributed systems. Led platform migrations, mentored engineers, and improved reliability at scale.",
  "jobs": [
   {
    "co": "Payments platform",
    "t": "Senior Software Engineer",
    "d": "2020–Present",
    "b": [
     "Led the migration of the ledger service to an event-driven design handling 40k transactions per second",
     "Cut p99 latency from 480 ms to 120 ms by redesigning caching and connection pooling",
     "Mentored 4 engineers; 2 promoted to senior",
     "Drove on-call improvements that reduced pages by 60%"
    ]
   },
   {
    "co": "E-commerce company",
    "t": "Software Engineer",
    "d": "2016–2020",
    "b": [
     "Built the inventory reservation service used by 30M customers",
     "Introduced contract testing that cut integration bugs by half"
    ]
   }
  ],
  "skills": "Go, Java, Python · Kafka, Postgres, Redis · AWS, Kubernetes · System design · Observability",
  "edu": "BS, Computer Science"
 },
 {
  "f": "Operations",
  "role": "Operations Manager",
  "name": "Taylor Brooks",
  "contact": "Austin, TX · taylor.brooks@example.com",
  "summary": "Operations manager who scales processes in fast-growing marketplaces. Reduced cost per order by 22% while doubling volume.",
  "jobs": [
   {
    "co": "Logistics marketplace",
    "t": "Senior Operations Manager",
    "d": "2021–Present",
    "b": [
     "Redesigned the order-to-cash process, cutting cycle time from 9 days to 5",
     "Launched 3 new regions on time and under budget, each reaching target volume in 60 days",
     "Built the operations metrics dashboard used in weekly business reviews",
     "Managed vendor relationships worth $25M a year; renegotiated rates for $3M in savings"
    ]
   },
   {
    "co": "Retail company",
    "t": "Operations Analyst",
    "d": "2017–2021",
    "b": [
     "Automated weekly capacity planning, saving 15 hours a week",
     "Led a supplier diversification project that cut stockouts by 35%"
    ]
   }
  ],
  "skills": "Process design · Vendor management · Capacity planning · SQL, Tableau · Lean and Six Sigma Green Belt",
  "edu": "BS, Industrial Engineering"
 }
];
