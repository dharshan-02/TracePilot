// Isometric projection of the checkout example. The diagram is decorative in the dashboard.
export function TraceScene({ labels = false }: { labels?: boolean }) {
  return (
    <svg
      className={labels ? 'scene' : 'scene blueprint'}
      viewBox="0 0 560 198"
      aria-hidden={!labels}
      role={labels ? 'img' : undefined}
      aria-label={
        labels
          ? 'Checkout example. account.ts and checkout.ts import auth.ts, which imports session.ts.'
          : undefined
      }
    >
      <defs>
        <pattern id="lattice" width="44" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 0 44 24M0 24 44 0" stroke="#578899" opacity=".22" strokeWidth=".7" />
        </pattern>
        <linearGradient id="glass" x2="1" y2="1">
          <stop stopColor="#2d938e" />
          <stop offset=".48" stopColor="#114354" />
          <stop offset="1" stopColor="#102034" />
        </linearGradient>
        <linearGradient id="rim">
          <stop stopColor="#1e8896" />
          <stop offset=".5" stopColor="#65ffdd" />
          <stop offset="1" stopColor="#2070b4" />
        </linearGradient>
        <radialGradient id="aura">
          <stop stopColor="#22e4c4" stopOpacity=".32" />
          <stop offset="1" stopColor="#0aa4c5" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="280" cy="120" rx="174" ry="78" fill="url(#aura)" />
      <path d="M0 0H560V198H0Z" fill="url(#lattice)" />
      <g stroke="#3f8993" fill="none">
        <path d="M25 124h67l39-21h95M52 165h89l45-25h73M330 59h64l56-30h60M318 141h69l41 23h76" />
        <path
          stroke="url(#rim)"
          strokeWidth="2"
          className="conduit"
          d="M129 61h33l53 29h65M129 133h24l53-29h34M335 100h54l26-14h20"
        />
      </g>
      {[52, 26, 0].map((y, i) => (
        <g key={y} transform={'translate(0 ' + y + ')'}>
          <g className={'layer layer-' + i} strokeLinejoin="round">
            <path d="M190 65 280 16 370 65V77L280 126 190 77Z" fill="#092435" stroke="url(#rim)" />
            <path d="M190 70 280 119 370 70" fill="none" stroke="url(#rim)" strokeWidth="2" />
            <path
              d="M190 65 280 16 370 65 280 114Z"
              fill="url(#glass)"
              stroke={i === 2 ? '#89ffdf' : '#5fa6d0'}
            />
            <path d="M206 65 280 25 354 65 280 105Z" fill="none" stroke="#7dedda" opacity=".4" />
            {i === 2 && (
              <g transform="translate(280 65) scale(1 .55) rotate(-45)" fill="#b0ffef">
                <path d="M-29 0H0V-23H28M0 0H27" fill="none" stroke="#87ffda" strokeWidth="4" />
                {[-29, 0, 28].map((x) => (
                  <circle key={x} cx={x} r="6" />
                ))}
                <circle cx="28" cy="-23" r="6" />
              </g>
            )}
          </g>
        </g>
      ))}
      {labels &&
        [
          [12, 45, 'account.ts'],
          [12, 117, 'checkout.ts'],
          [428, 70, 'session.ts'],
          [233, 153, 'auth.ts'],
        ].map(([x, y, label]) => (
          <g key={label} transform={'translate(' + x + ' ' + y + ')'}>
            <rect
              width={label === 'auth.ts' ? 94 : 119}
              height="32"
              rx="7"
              fill="#0d202b"
              stroke="#36606a"
            />
            <circle cx="14" cy="16" r="3" fill={label === 'auth.ts' ? '#5effcf' : '#71baff'} />
            <text x="25" y="20.5" fill="#d5f8f5" fontSize="13" fontFamily="monospace">
              {label}
            </text>
          </g>
        ))}
    </svg>
  )
}
