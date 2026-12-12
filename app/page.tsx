import Link from 'next/link';

// Public landing page with the single $200/month plan.
export default function Home() {
  const perks = [
    ['Referral network by function', 'Finance sees Finance, Tech sees Tech. See where each member works and where they can refer you.'],
    ['Matches to your target companies', 'Members who can refer you at companies in your tracker rise to the top.'],
    ['AI interview practice', 'Tailored questions, surprise curveballs, and scores on answers and full recordings.'],
    ['Master story scoring', 'Nine weighted dimensions, clear score bands, and a bar to clear before a story is final.'],
    ['Question bank and resumes', 'Technical and behavioral questions with what good looks like, sample resumes, and an AI tailor.'],
  ];
  return (
    <div style={{ minHeight: '100vh' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px clamp(16px,4vw,48px)' }}>
        <span className="logo" style={{ padding: 0 }}>Offerpath</span>
        <Link className="ghost" href="/login">Sign in</Link>
      </header>
      <section style={{ background: 'var(--pink)', color: '#fff', padding: 'clamp(40px,8vw,96px) clamp(16px,4vw,48px)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'grid', gap: 18 }}>
          <h1 style={{ fontSize: 'clamp(36px,6vw,64px)', fontWeight: 800, letterSpacing: '-.02em', maxWidth: 780 }}>Network yourself.</h1>
          <p style={{ fontSize: 19, maxWidth: 620, margin: 0, opacity: 0.95 }}>A members-only network of people in your function who can refer you, plus AI coaching for every interview.</p>
          <div className="row"><Link className="btn" href="/login?next=/billing" style={{ background: '#fff', color: 'var(--pink)' }}>Start 3 months free</Link><span>Then $200 a month · 1-year membership</span></div>
        </div>
      </section>
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '48px clamp(16px,4vw,48px)' }}>
        <div className="mgrid">
          {perks.map(([t, d]) => (
            <div key={t} className="card pad"><h3 style={{ fontSize: 18, marginBottom: 6 }}>{t}</h3><p className="busy" style={{ margin: 0 }}>{d}</p></div>
          ))}
        </div>
      </section>
    </div>
  );
}
