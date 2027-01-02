export default function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="flex-none">
      <circle cx="32" cy="32" r="32" fill="#526b58" />
      <path d="M32 12c8 9 8 19 0 28-8-9-8-19 0-28Z" fill="#f5d5d8" />
      <path d="M12 24c12 0 19 6 20 17-12 1-19-6-20-17ZM52 24c-12 0-19 6-20 17 12 1 19-6 20-17Z" fill="#dcccf4" />
      <path d="M14 45q9 7 18 0t18 0" fill="none" stroke="#d9eaf0" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
