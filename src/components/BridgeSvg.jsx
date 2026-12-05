const CABLES = []
for (let t = 0.06; t < 0.95; t += 0.04) {
  const x = (160 + 880 * t).toFixed(1)
  const y = (200 - 640 * t * (1 - t)).toFixed(1)
  CABLES.push({ x, y })
}

export default function BridgeSvg() {
  return (
    <div aria-hidden="true" className="mt-8 mb-20 border-b border-white/[.08]">
      <svg viewBox="0 0 1200 300" fill="none" className="block h-auto w-full overflow-visible">
        <g stroke="rgba(255,255,255,.15)" strokeWidth="1">
          {CABLES.map((c) => (
            <line key={c.x} x1={c.x} y1={c.y} x2={c.x} y2="200" />
          ))}
        </g>
        <path
          id="bridge-arc"
          d="M160 200Q600 -120 1040 200"
          stroke="#E5092F"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M40 200H1160" stroke="rgba(255,255,255,.35)" strokeWidth="2" />
        <g transform="translate(160 200)">
          <circle r="40" fill="#1C1C1C" stroke="rgba(229,9,47,.35)" strokeWidth="2" />
          <text
            y="6"
            textAnchor="middle"
            fill="#E5092F"
            fontSize="20"
            fontFamily="Archivo Black,Arial Black,sans-serif"
          >
            A+
          </text>
        </g>
        <g transform="translate(1040 200)">
          <circle r="40" fill="#E5092F" />
          <text
            y="6"
            textAnchor="middle"
            fill="#fff"
            fontSize="20"
            fontFamily="Archivo Black,Arial Black,sans-serif"
          >
            O−
          </text>
        </g>
        <g
          fontSize="12"
          fontWeight="700"
          letterSpacing="1.5"
          fill="#A3A3A3"
          fontFamily="Arimo,Arial,sans-serif"
        >
          <text x="160" y="268" textAnchor="middle">
            DONOR · GULSHAN-E-IQBAL
          </text>
          <text x="1040" y="268" textAnchor="middle" fill="#fff">
            NEEDS BLOOD · AGA KHAN HOSPITAL
          </text>
        </g>
        <g>
          <path d="M0 -12C0 -12 -8 -2 -8 3a8 8 0 0 0 16 0C8 -2 0 -12 0 -12Z" fill="#fff" />
          <animateMotion
            dur="4.5s"
            repeatCount="indefinite"
            keyPoints="0;1"
            keyTimes="0;1"
            calcMode="spline"
            keySplines=".5 0 .5 1"
          >
            <mpath href="#bridge-arc" />
          </animateMotion>
          <animate
            attributeName="opacity"
            values="0;1;1;0"
            keyTimes="0;.1;.9;1"
            dur="4.5s"
            repeatCount="indefinite"
          />
        </g>
      </svg>
    </div>
  )
}
