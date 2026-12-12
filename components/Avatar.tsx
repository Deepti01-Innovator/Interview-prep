// Illustrated talking-head interviewer: varied skin tones, hair and clothes; the mouth moves while speaking.
const HUES = ['#149443', '#2f6fe0', '#b8487a', '#9a6b00'];
export default function Avatar({ i, name, talking, size = 96 }: { i: number; name: string; talking: boolean; size?: number }) {
  let h = 0; for (const ch of String(name || i)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const skin = ['#f6d5bd', '#e8b991', '#c98e63', '#9a6440', '#6e4528'][h % 5];
  const hair = ['#2b2118', '#5a3a22', '#a8763e', '#1c1c1c', '#7a7a7a'][(h >> 3) % 5];
  const shirt = ['#149443', '#2f6fe0', '#6b4fa0', '#b8487a', '#3a3f47'][(i + (h >> 5)) % 5];
  const style = (h >> 7) % 3;
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', outline: talking ? '4px solid var(--pink)' : 'none', outlineOffset: 4, background: 'var(--side)' }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={talking ? 'av-talk' : ''}>
        <rect width="100" height="100" fill={HUES[i % 4]} opacity=".18" />
        <path d="M14 100c2-18 16-26 36-26s34 8 36 26z" fill={shirt} />
        <rect x="43" y="62" width="14" height="14" rx="5" fill={skin} />
        <g className="av-head">
          <ellipse cx="50" cy="48" rx="20" ry="23" fill={skin} />
          {style === 0 && <path d="M28 44c0-16 10-26 22-26s22 10 22 26c-4-8-12-12-22-12s-18 4-22 12z" fill={hair} />}
          {style === 1 && <><path d="M26 50c-2-20 8-32 24-32s26 12 24 32c-2-10-6-16-10-18-6 4-20 4-28 0-4 2-8 8-10 18z" fill={hair} /><path d="M26 50c-2 14 0 30 6 40l4-30z M74 50c2 14 0 30-6 40l-4-30z" fill={hair} /></>}
          {style === 2 && <path d="M30 40c2-14 10-22 20-22s18 8 20 22c-6-6-12-8-20-8s-14 2-20 8z" fill={hair} />}
          <ellipse className="av-eye" cx="42" cy="48" rx="2.2" ry="2.6" fill="#222" />
          <ellipse className="av-eye" cx="58" cy="48" rx="2.2" ry="2.6" fill="#222" />
          <path d="M38 42q4-2 8 0M54 42q4-2 8 0" stroke={hair} strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <ellipse className="av-mouth" cx="50" cy="60" rx="5.5" ry="3" fill="#7a2e2e" />
        </g>
      </svg>
    </div>
  );
}
