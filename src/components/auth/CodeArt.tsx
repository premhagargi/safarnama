import s from "./sign-in.module.css";

/** The code on its way: a letter flies in, lands on the phone, opens, and six digits come up out of it. */
export function CodeArt({ wrong }: { wrong: boolean }) {
  return (
    <svg viewBox="0 0 360 300" className={s.drawing} aria-hidden="true">
      <g className={s.ground}>
        <path d="M180 20 C268 14 330 74 324 150 C318 232 256 282 176 278 C92 274 34 222 38 146 C42 74 100 26 180 20Z" fill="#fffdf9" opacity={0.62} />
        <ellipse cx={176} cy={276} rx={86} ry={9} fill="#8cc3cc" opacity={0.45} />
      </g>
      <g className={s.float}>
        <g className={s.phone}>
          <g transform="translate(156 150) rotate(-9)">
            <rect x={-66} y={-116} width={132} height={232} rx={30} fill="#27262d" />
            <rect x={-68.5} y={-62} width={4} height={26} rx={2} fill="#3f3d45" />
            <rect x={-57} y={-107} width={114} height={214} rx={22} fill="#fff6ea" />
            <rect x={-17} y={-99} width={34} height={9} rx={4.5} fill="#27262d" />
            <rect x={-44} y={-74} width={50} height={9} rx={4.5} fill="#e6d4bf" />
            <rect x={-44} y={-56} width={30} height={9} rx={4.5} fill="#efe0cd" />
            <circle cx={-34} cy={-22} r={10} fill="#f7c9d1" />
            <rect x={-16} y={-29} width={58} height={7} rx={3.5} fill="#e6d4bf" />
            <rect x={-16} y={-17} width={36} height={7} rx={3.5} fill="#efe0cd" />
            <circle cx={-34} cy={64} r={10} fill="#cfe3d2" />
            <rect x={-16} y={57} width={58} height={7} rx={3.5} fill="#e6d4bf" />
            <rect x={-16} y={69} width={42} height={7} rx={3.5} fill="#efe0cd" />
          </g>
        </g>
      </g>
      <g className={s.floatMore}>
        <g className={wrong ? s.shake : undefined}>
          <g className={s.letter}>
            <path className={s.flapOpen} d="M130 145 L200 88 Q206 83 212 88 L282 145Z" fill="#9d1834" />
            <rect x={130} y={138} width={152} height={102} rx={16} fill="#9d1834" />
            <g className={s.sheet}>
              <rect x={142} y={98} width={128} height={118} rx={12} fill="#ffffff" />
              <rect x={176} y={112} width={60} height={7} rx={3.5} fill="#f7c9d1" />
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <circle key={n} className={s.dot} style={{ animationDelay: `${2078 + n * 80}ms` }} cx={158.5 + n * 19} cy={138.5} r={6.5} fill="#c42746" />
              ))}
            </g>
            <path d="M130 158 L196 204 Q206 211 216 204 L282 158 V224 Q282 240 266 240 H146 Q130 240 130 224Z" fill="#c42746" />
            <path d="M134 235 L188 193 Q206 207 224 193 L278 235 Q274 240 266 240 H146 Q138 240 134 235Z" fill="#d6405d" />
            <path className={s.flapShut} d="M130 145 Q132 138 146 138 H266 Q280 138 282 145 L214 200 Q206 206 198 200Z" fill="#e55a73" />
          </g>
        </g>
      </g>
      <g className={s.sparks}>
        <path d="M306 74 Q309 87 322 90 Q309 93 306 106 Q303 93 290 90 Q303 87 306 74Z" fill="#e0a43a" />
        <path d="M66 92 Q68 100 76 102 Q68 104 66 112 Q64 104 56 102 Q64 100 66 92Z" fill="#e55a73" />
        <circle cx={312} cy={214} r={6} fill="#8cc3cc" />
        <circle cx={52} cy={196} r={5} fill="#e0a43a" />
      </g>
    </svg>
  );
}
