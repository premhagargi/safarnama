/**
 * The One X Destiny bird, setting off with a boarding pass. Drawn by hand for
 * the booking confirmed page. Floats gently; still when reduced motion is on.
 * The viewBox fixes the shape, so the space is held before it paints.
 */
export function SettingOffBird({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 640 460" width={640} height={460} aria-hidden="true" focusable="false" className={`oxd-float h-auto w-full ${className}`}>
      <circle cx="330" cy="250" r="170" fill="#f3b94a"/>
<path d="M30 420 C 130 350 200 390 270 350" stroke="#e0a43a" strokeWidth="6" strokeDasharray="1 18" strokeLinecap="round" fill="none"/>
<g fill="#f3b94a"><path d="M540 110 l7 17 l17 7 l-17 7 l-7 17 l-7 -17 l-17 -7 l17 -7z"/><path d="M90 150 l5 12 l12 5 l-12 5 l-5 12 l-5 -12 l-12 -5 l12 -5z"/></g>
<g transform="translate(330 270) rotate(-14) scale(1.15)"><g><path d="M-10 -60 C-14 -120 -54 -180 -124 -214 C-136 -204 -148 -190 -140 -176 C-156 -162 -154 -142 -140 -134 C-150 -116 -132 -96 -106 -90 C-70 -86 -40 -76 -10 -60Z" fill="#7d1429"/><path d="M104 -64 C86 -124 0 -128 -22 -74 C-38 -40 -96 -54 -176 -104 C-162 -22 -118 46 -60 82 C-14 110 74 104 104 46 C122 10 120 -30 104 -64Z" fill="#c42746"/><path d="M-168 -94 C-132 -52 -96 -34 -52 -30 C-58 -18 -64 -10 -72 -4 C-112 -14 -146 -46 -168 -94Z" fill="#e55a73"/><path d="M30 -34 C40 -96 10 -160 -56 -206 C-70 -196 -84 -184 -76 -168 C-92 -156 -94 -138 -82 -126 C-96 -110 -88 -88 -66 -80 C-40 -70 -20 -60 -6 -40 C8 -20 26 -14 30 -34Z" fill="#9d1834"/><circle cx="70" cy="-62" r="7.5" fill="#27262d"/><circle cx="72.5" cy="-64.5" r="2.4" fill="#fff6ea"/><circle cx="86" cy="-32" r="12" fill="#ff9fb0" opacity=".85"/><path d="M112 -60 L150 -46 Q155 -42 150 -38 L112 -26Z" fill="#e8932a"/><g transform="translate(150 -40) rotate(14)"><rect x="0" y="-22" width="74" height="46" rx="8" fill="#f7c9d1"/><rect x="50" y="-22" width="24" height="46" fill="#e55a73"/><path d="M50 -22 v46" stroke="#c42746" strokeWidth="3" strokeDasharray="4 5"/><rect x="10" y="-8" width="30" height="6" rx="3" fill="#c42746" opacity=".5"/><rect x="10" y="4" width="20" height="6" rx="3" fill="#c42746" opacity=".35"/></g></g></g>
    </svg>
  );
}
