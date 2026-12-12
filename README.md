# Offerpath

A members-only referral network grouped by function, with AI interview coaching.

- **Launch pricing**: free for 3 months, then $200 a month, as a 1-year membership (3 free + 9 paid months). A card is collected up front and Stripe charges automatically when the free months end. Change it with `FREE_TRIAL_DAYS` and `MEMBERSHIP_TERM_MONTHS`.
- **Sign-up flow**: sign in with Google or Apple → start the free 3 months (one plan) → choose your domain → dashboard and questions set up for that domain. Every page enforces this order.
- **Referral network**: members see only paying members in their own function group (Finance, Tech / Engineering, Operations, …). The database enforces this with Row Level Security, so it can't be bypassed from the browser.
- **$200/month membership** through Stripe Checkout. Stripe webhooks switch access on and off automatically; members manage cards and cancel in the Stripe portal.
- **Referral requests**: ask a member for a referral (with an AI-drafted message). They accept, decline or mark it referred.
- **Role prep, one level up**: name a company and role (Financial Analyst at Google) and get a company brief plus questions for that role and the level above it (Finance Manager), with ways to show next-level readiness.
- **Interview prep**: prep plans per job, AI question sets, **Surprise question**, **Ask me something similar**, and AI scoring of typed or spoken answers and of uploaded interview recordings (transcribed with Deepgram), including camera-presence notes from video frames.
- **Master story builder**: 9 weighted dimensions rated 0–4, score bands, and gates that a story must clear before it can be saved as final. Scores are computed on the server, so users can't edit their way to "final".
- **Question bank** (45 original questions), **sample resumes** and an **AI resume tailor**.
- **Application tracker** with weekly pace against a 10-a-week target.

Stack: Next.js 14 (App Router), Supabase (auth, Postgres, storage), Stripe, Anthropic Claude API, optional Deepgram.

---

## Set up (about 30 minutes)

### 1. Supabase
1. Create a project at supabase.com.
2. **SQL Editor → New query**, paste all of `supabase/schema.sql`, and run it.
3. **Authentication → URL Configuration**: set Site URL to your domain (for example `https://pcapplysense.com`) and add `https://YOUR-DOMAIN/auth/callback` to Redirect URLs. Add `http://localhost:3000/auth/callback` for local testing.
4. **Project settings → API**: copy the URL, the `anon` key and the `service_role` key.
5. To make yourself an admin (sees every group, never paywalled), run:
   `update profiles set is_admin = true where id = (select id from auth.users where email = 'you@example.com');`

### 1b. Google and Apple sign-in
Members sign in only with Google or Apple. In Supabase go to **Authentication → Providers**:
- **Google**: create an OAuth client in Google Cloud Console (APIs & Services → Credentials → OAuth client ID, type "Web application"). Add the callback URL Supabase shows you as an authorized redirect URI, then paste the client ID and secret into Supabase.
- **Apple**: needs a paid Apple Developer account. Create a Services ID with "Sign in with Apple", add the Supabase callback URL as a return URL, create a Sign in with Apple key, and paste the Services ID, Team ID, Key ID and key into Supabase.

### 2. Stripe
1. **Product catalog → Add product**: "Offerpath Membership", recurring, **$200.00 USD monthly**. Copy the **Price id** (`price_…`).
2. **Developers → API keys**: copy the secret key.
3. **Developers → Webhooks → Add endpoint**: `https://YOUR-DOMAIN/api/stripe/webhook`, with events
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Copy the signing secret (`whsec_…`).
4. **Settings → Billing → Customer portal**: turn it on so members can cancel and update cards.
5. **Settings → Payment methods**: keep Cards on, and turn on Apple Pay and Google Pay if you want them at checkout.

### 3. Anthropic
Create an API key at console.anthropic.com. `ANTHROPIC_MODEL` defaults to `claude-sonnet-5-5`.

### 4. Deepgram (optional)
Needed only to transcribe uploaded recordings automatically. Without it, members can still load a Zoom, Teams or Meet transcript file or paste one.

### 5. Run it
```bash
cp .env.example .env.local   # fill in every value
npm install
npm run dev                  # http://localhost:3000
```
To test webhooks locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

### 6. Deploy
The simplest host is Vercel: import the repo, add the same environment variables, deploy, then point your domain at it. Update `NEXT_PUBLIC_SITE_URL`, the Supabase redirect URLs and the Stripe webhook URL to the live domain.

---

## How access works
| What | Rule (enforced in Postgres) |
|---|---|
| See a member's profile | Both of you have an active subscription **and** the same function group |
| Change your function group | Only once; after that only an admin can |
| Membership status | Written only by the Stripe webhook (service role) |
| Practice scores, story scores, "final" | Written only by the server after AI scoring |
| Send a referral request | Only to an active member of your own group |
| Recordings | Private bucket; each member reads only their own folder |

## Project layout
```
app/
  page.tsx                 landing page and pricing
  login/                   Google and Apple sign-in
  welcome/                 choose your domain (after payment)
  (app)/dashboard          application tracker
  (app)/network            referral network and requests
  (app)/interview          prep plans, question generator, practice studio, history
  (app)/stories            9-dimension story builder and story bank
  (app)/questions          question bank with surprise and similar questions
  (app)/resume             sample resumes and AI tailor
  (app)/profile, billing   member profile and $200/month membership
  api/stripe/*             checkout, portal, webhook
  api/ai/*                 Claude endpoints (all require an active membership)
  api/transcribe           Deepgram transcription
lib/scoring.ts             story dimensions, weights, gates, bands
lib/content.ts             question bank and sample resumes
supabase/schema.sql        tables, Row Level Security, storage
```

## Before you launch
- Add Terms of Service and a Privacy Policy, since you store resumes, recordings and contact details.
- Consider an email notification when someone receives a referral request (Supabase database webhooks or a service like Resend).
- Set Anthropic and Deepgram usage limits in their consoles.
