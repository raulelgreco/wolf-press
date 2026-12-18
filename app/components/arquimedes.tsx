/** Busto de Arquimedes (mármore, coroa de louros, olhos fechados de quem pensa). Decorativo: aria-hidden. */
export function Arquimedes({ size = 150, className = "" }: { size?: number; className?: string }) {
  const traco = { stroke: "var(--color-terra-escura)", strokeWidth: 2, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 140 200" width={size} height={(size * 200) / 140} aria-hidden="true" focusable="false" className={`arquimedes ${className}`}>
      <ellipse cx="70" cy="194" rx="46" ry="5" fill="var(--color-terra)" opacity="0.15" />
      {/* pedestal */}
      <rect x="36" y="166" width="68" height="26" rx="3" fill="var(--color-papel)" {...traco} />
      <path d="M30 166h80" {...traco} />
      <g className="arquimedes-busto">
        {/* túnica sobre os ombros */}
        <path d="M22 166c2-26 18-40 48-40s46 14 48 40z" fill="var(--color-creme)" {...traco} />
        <path d="M46 132c8 14 16 24 24 34M98 136c-8 10-14 20-18 30" fill="none" {...traco} strokeWidth={1.4} />
        {/* pescoço */}
        <path d="M60 110v20h20v-20" fill="var(--color-papel)" {...traco} />
        {/* cabeça */}
        <ellipse cx="70" cy="80" rx="27" ry="31" fill="var(--color-papel)" {...traco} />
        {/* cabelo cacheado */}
        <path d="M43 76c-3-14 0-26 8-33 6-6 13-8 19-8s13 2 19 8c8 7 11 19 8 33-2-8-5-13-9-16-5 3-11 4-18 4s-13-1-18-4c-4 3-7 8-9 16z" fill="var(--color-creme)" {...traco} />
        {[48, 56, 64, 72, 80, 88].map((x, i) => (
          <circle key={x} cx={x + 2} cy={i % 2 ? 46 : 50} r="4.5" fill="var(--color-creme)" {...traco} strokeWidth={1.4} />
        ))}
        {/* barba e bigode */}
        <path d="M44 86c0 22 12 36 26 36s26-14 26-36c-6 8-14 10-26 10s-20-2-26-10z" fill="var(--color-creme)" {...traco} />
        <path d="M60 96c4-3 16-3 20 0" fill="none" {...traco} />
        <path d="M58 106c4 4 8 6 12 6M82 106c-4 4-8 6-12 6" fill="none" {...traco} strokeWidth={1.2} />
        {/* nariz e olhos fechados */}
        <path d="M70 72v14l-4 2" fill="none" {...traco} strokeWidth={1.6} />
        <g className="arquimedes-olhos">
          <path d="M55 72c3 3 7 3 10 0M75 72c3 3 7 3 10 0" fill="none" {...traco} strokeWidth={1.8} />
        </g>
        <path d="M54 64c4-3 8-3 11-1M75 63c3-2 7-2 11 1" fill="none" {...traco} strokeWidth={1.6} />
        {/* coroa de louros */}
        <path d="M43 66c4-20 16-28 27-28s23 8 27 28" fill="none" stroke="var(--color-mar)" strokeWidth="2.4" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <ellipse cx={46 + i * 3} cy={60 - i * 5} rx="6" ry="3" transform={`rotate(${-50 + i * 8} ${46 + i * 3} ${60 - i * 5})`} fill="var(--color-mar)" />
            <ellipse cx={94 - i * 3} cy={60 - i * 5} rx="6" ry="3" transform={`rotate(${50 - i * 8} ${94 - i * 3} ${60 - i * 5})`} fill="var(--color-mar)" />
          </g>
        ))}
      </g>
    </svg>
  );
}
