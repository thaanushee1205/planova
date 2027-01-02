// the signature pond: one lotus opens for every task finished today
const spots = [[90, 52], [470, 112], [220, 120], [380, 40], [540, 55], [60, 122], [300, 30]];
const fish: [number, number, string, number][] = [[150, 78, "#ee8a3c", 0], [340, 95, "#f3ede2", -6], [455, 58, "#e8b84b", -11]];

export default function KoiPond({ done, total }: { done: number; total: number }) {
  const shown = Math.min(spots.length, Math.max(total, 3));
  return (
    <svg viewBox="0 0 600 160" className="h-auto w-full rounded-2xl" role="img" aria-label={`Koi pond: ${done} lotus ${done === 1 ? "flower" : "flowers"} in bloom for today's finished tasks`} preserveAspectRatio="xMidYMid slice">
      <defs><radialGradient id="water" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stopColor="#7fb7bd" /><stop offset="1" stopColor="#2f5d63" /></radialGradient></defs>
      <rect width="600" height="160" fill="url(#water)" />
      {[[200, 60], [430, 110]].map(([x, y], i) => <ellipse key={x} className="ripple" style={{ animationDelay: `${i * 3}s` }} cx={x} cy={y} rx="46" ry="16" fill="none" stroke="#d9eaf0" />)}
      {fish.map(([x, y, colour, delay], i) => (
        <g key={colour} className="koi" style={{ animationDelay: `${delay}s`, animationDuration: `${14 + i * 3}s` }}>
          <g transform={`translate(${x} ${y})`}>
            <path className="tail" d="M-22 0 L-38 -9 Q-33 0 -38 9 Z" fill={colour} />
            <ellipse rx="25" ry="8.5" fill={colour} />
            <ellipse cx="-3" cy="-1" rx="8" ry="5" fill={colour === "#f3ede2" ? "#ee8a3c" : "#f3ede2"} opacity="0.85" />
            <path d="M3 6 l-9 9 l14 -6 Z M3 -6 l-9 -9 l14 6 Z" fill={colour} opacity="0.8" />
            <circle cx="17" cy="-2.5" r="1.6" fill="#26302a" />
          </g>
        </g>
      ))}
      {spots.slice(0, shown).map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path d="M0 0 L26 -7 A27 12 0 1 0 26 7 Z" fill="#6f9468" transform="translate(-2 6)" />
          {i < done ? (
            <g fill="#f5d5d8" stroke="#d98c9c" strokeWidth="0.8">
              {[-70, -35, 0, 35, 70].map((a) => <path key={a} d="M0 6 Q-7 -6 0 -18 Q7 -6 0 6Z" transform={`rotate(${a})`} />)}
              <circle cy="3" r="3.5" fill="#e8b84b" stroke="none" />
            </g>
          ) : <path d="M0 6 Q-7 -2 0 -10 Q7 -2 0 6Z" fill="#e3a9b6" />}
        </g>
      ))}
    </svg>
  );
}
