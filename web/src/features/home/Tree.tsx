// blossoms are added with each level, so the tree fills out as XP is earned
export default function Tree({ level }: { level: number }) {
  const count = Math.min(170, 30 + level * 14);
  return (
    <svg viewBox="0 0 220 150" className="mx-auto w-full max-w-64" role="img" aria-label={`Cherry blossom tree, level ${level}`}>
      <ellipse cx="110" cy="138" rx="80" ry="9" fill="#C6A5FF" opacity="0.25" />
      <path d="M104 138C110 112 98 100 106 82C90 74 76 72 62 58M106 82C112 64 106 50 112 32M108 90C126 78 138 70 162 62M109 60C122 52 132 40 142 34" fill="none" stroke="#8a6474" strokeWidth="6" strokeLinecap="round" />
      {Array.from({ length: count }, (_, i) => {
        const r = Math.sqrt((i + 0.5) / count), a = i * 2.4;
        return <circle key={i} cx={110 + Math.cos(a) * r * 82} cy={52 + Math.sin(a) * r * 40} r={3 + (i % 4)} fill={["#F4B9DA", "#E4D3FF", "#ffd3e8", "#C6A5FF"][i % 4]} opacity="0.85" />;
      })}
    </svg>
  );
}
