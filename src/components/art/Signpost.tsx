/** A signpost to a few of the places we go, for "Not sure where to go?". Decorative. */
const BOARDS = [
  { name: "Spiti", y: 34, tilt: -5, left: false, fill: "#c42746", ink: "#fff6ea", w: 176 },
  { name: "Kutch", y: 98, tilt: 4, left: true, fill: "#fffdf9", ink: "#27262d", w: 172 },
  { name: "Singapore", y: 162, tilt: -2, left: false, fill: "#f3b94a", ink: "#27262d", w: 214 },
  { name: "Meghalaya", y: 226, tilt: 3, left: true, fill: "#2b5a43", ink: "#fff6ea", w: 214 },
] as const;

export function Signpost({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 400" aria-hidden="true" focusable="false" className={className}>
      <path d="M12 386C70 352 150 346 214 348S360 354 408 386Z" fill="#7fb08e" />
      <path d="M204 366V18a8 8 0 0 1 16 0v348Z" fill="#7a3f4d" />
      <path d="M212 366V10a8 8 0 0 1 8 8v348Z" fill="#5d3b48" />
      {BOARDS.map((b) => {
        const x = b.left ? 236 - b.w : 188;
        const tip = b.left
          ? `M${x} ${b.y + 24}L${x + 22} ${b.y}H${x + b.w - 7}a7 7 0 0 1 7 7V${b.y + 41}a7 7 0 0 1-7 7H${x + 22}Z`
          : `M${x + b.w} ${b.y + 24}L${x + b.w - 22} ${b.y}H${x + 7}a7 7 0 0 0-7 7V${b.y + 41}a7 7 0 0 0 7 7H${x + b.w - 22}Z`;
        return (
          <g key={b.name} transform={`rotate(${b.tilt} 212 ${b.y + 24})`}>
            <path d={tip} fill={b.fill} />
            <text x={x + b.w / 2 + (b.left ? 6 : -6)} y={b.y + 33} textAnchor="middle" fill={b.ink} fontSize="26" fontWeight="650" letterSpacing="-.6">
              {b.name}
            </text>
          </g>
        );
      })}
      <g fill="#1f3a2e">
        <path d="M160 366c-4-24-16-36-30-40 2 20 10 34 30 40Z" />
        <path d="M160 366c0-30 8-46 22-56 4 24-2 44-22 56Z" />
        <path d="M282 368c2-18 12-28 26-32 0 18-8 28-26 32Z" />
      </g>
    </svg>
  );
}
