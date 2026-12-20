import {useEffect, useState} from 'react'

const STARS = [
  {g: 0, cx: 112, cy: 84, r: 1.7},
  {g: 0, cx: 248, cy: 142, r: 1.2},
  {g: 0, cx: 410, cy: 76, r: 1.9},
  {g: 0, cx: 590, cy: 118, r: 1.3},
  {g: 0, cx: 790, cy: 68, r: 1.8},
  {g: 0, cx: 970, cy: 105, r: 1.4},
  {g: 0, cx: 1180, cy: 72, r: 1.7},
  {g: 0, cx: 1345, cy: 138, r: 1.2},
  {g: 1, cx: 175, cy: 196, r: 1.1},
  {g: 1, cx: 330, cy: 235, r: 1.4},
  {g: 1, cx: 515, cy: 185, r: 1.2},
  {g: 1, cx: 690, cy: 160, r: 1.6},
  {g: 1, cx: 880, cy: 215, r: 1.3},
  {g: 1, cx: 1065, cy: 168, r: 1.5},
  {g: 1, cx: 1245, cy: 210, r: 1.2},
  {g: 1, cx: 1390, cy: 260, r: 1.5},
  {g: 2, cx: 85, cy: 310, r: 1.2},
  {g: 2, cx: 280, cy: 345, r: 1.1},
  {g: 2, cx: 460, cy: 285, r: 1.4},
  {g: 2, cx: 645, cy: 320, r: 1.1},
  {g: 2, cx: 830, cy: 125, r: 1.0},
  {g: 2, cx: 1015, cy: 295, r: 1.3},
  {g: 2, cx: 1130, cy: 128, r: 1.1},
  {g: 2, cx: 1295, cy: 330, r: 1.3},
]

export function NightLandscape({paused, svgRef}) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth <= 768
  )

  useEffect(() => {
    const mq = window.matchMedia?.('(max-width: 768px)')
    if (!mq) return undefined
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])

  const windowColor = paused ? '#142C3B' : '#FFD27B'

  return (
    <svg
      ref={svgRef}
      className="night-landscape-svg"
      viewBox={isMobile ? '670 0 650 900' : '0 0 1440 900'}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        {/* Layer 1 Sky Gradients */}
        <linearGradient id="rpSkyBase" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#081C29" />
          <stop offset="50%" stopColor="#0D2B3D" />
          <stop offset="85%" stopColor="#163F53" />
          <stop offset="100%" stopColor="#264D5E" />
        </linearGradient>

        <linearGradient id="rpSkyTwilight" x1="0.7" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stopColor="#153B50" />
          <stop offset="48%" stopColor="#2A586B" />
          <stop offset="82%" stopColor="#567C7A" />
          <stop offset="100%" stopColor="#94A893" />
        </linearGradient>

        <linearGradient id="rpHeroScrim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#081C29" stopOpacity="0.68" />
          <stop offset="38%" stopColor="#081C29" stopOpacity="0.32" />
          <stop offset="72%" stopColor="#081C29" stopOpacity="0" />
        </linearGradient>

        {/* Moon Halo & Ridge Glow */}
        <radialGradient id="rpMoonHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF5C8" stopOpacity="0.75" />
          <stop offset="34%" stopColor="#FFD27B" stopOpacity="0.36" />
          <stop offset="68%" stopColor="#B5F2B6" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#E8E0B3" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="rpRidgeGlow" cx="50%" cy="72%" r="55%">
          <stop offset="0%" stopColor="#FFF1BA" stopOpacity="0.52" />
          <stop offset="48%" stopColor="#FFD27B" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#153B50" stopOpacity="0" />
        </radialGradient>

        {/* Land & Field Gradients */}
        <linearGradient id="rpFieldGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2B5549" />
          <stop offset="65%" stopColor="#133A37" />
          <stop offset="100%" stopColor="#082729" />
        </linearGradient>

        <linearGradient id="rpFieldMoonlight" x1="0.75" y1="0" x2="0.15" y2="1">
          <stop offset="0%" stopColor="#FFF2B8" stopOpacity="0.42" />
          <stop offset="45%" stopColor="#89AA80" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#356553" stopOpacity="0.06" />
        </linearGradient>

        <linearGradient id="rpWaterChannel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#46757A" />
          <stop offset="55%" stopColor="#588B8E" />
          <stop offset="100%" stopColor="#2A585E" />
        </linearGradient>

        <linearGradient id="rpWaterMoonlit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F8EDB9" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#C9DDB8" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#7CABAC" stopOpacity="0.75" />
        </linearGradient>

        <radialGradient id="rpWindowSpill" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFD27B" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFD27B" stopOpacity="0" />
        </radialGradient>

        <g id="rpTree">
          <path d="M-2.5 0 L0 -58 L2.5 0 Z" fill="#0B3535" />
          <path d="M0 -70 Q-24 -8 0 -10 Q21 -14 0 -70 Z" fill="#103B3D" />
        </g>
        <g id="rpGrove">
          <use href="#rpTree" />
          <use href="#rpTree" transform="translate(14 2) scale(0.74)" />
          <use href="#rpTree" transform="translate(27 0) scale(1.18)" />
        </g>
      </defs>

      {/* LAYER 1: Midnight Gradient Sky */}
      <g id="layer-sky">
        <rect width="1440" height="900" fill="url(#rpSkyBase)" />
        <rect id="layer-sky-twilight" width="1440" height="650" fill="url(#rpSkyTwilight)" opacity="0.06" />
      </g>

      {/* LAYER 2: Stars */}
      <g id="layer-stars">
        {[0, 1, 2].map((groupIdx) => (
          <g key={groupIdx} className={`rp-star-group rp-star-group--${groupIdx}`}>
            {STARS.filter((s) => s.g === groupIdx).map((s, idx) => (
              <circle
                key={idx}
                cx={s.cx}
                cy={s.cy}
                r={s.r}
                fill={idx % 2 === 0 ? '#E8E0B3' : '#F2F8F5'}
              />
            ))}
          </g>
        ))}
      </g>

      {/* LAYER 3: Moon & Atmospheric Glow (behind Layer 5 mountains so it genuinely rises from behind the ridge) */}
      <g id="layer-moon">
        <ellipse id="moon-ridge-glow" cx="985" cy="470" rx="360" ry="155" fill="url(#rpRidgeGlow)" opacity="0.28" />
        <g id="moon-group" transform="translate(965 500)">
          <circle id="moon-halo" cx="0" cy="0" r="255" fill="url(#rpMoonHalo)" opacity="0.4" />
          <circle id="moon-disc" cx="0" cy="0" r="72" fill="#FFF3C4" />
          <circle cx="-20" cy="-16" r="12.5" fill="#E8D89A" opacity="0.45" />
          <circle cx="21" cy="12" r="16.5" fill="#E8D89A" opacity="0.35" />
          <circle cx="6" cy="-31" r="7.5" fill="#E8D89A" opacity="0.38" />
        </g>
      </g>

      {/* LAYER 4: Distant Clouds */}
      <g id="layer-clouds" opacity="0.18" fill="#F2F8F5">
        <path id="cloud-1" d="M520 225 H675 L635 218 Q604 190 568 216 Z" />
        <path id="cloud-2" d="M920 265 H1140 Q1100 245 1058 254 Q1026 222 978 255 Z" />
        <path id="cloud-3" d="M280 185 H420 L376 178 Q344 162 312 178 Z" />
      </g>

      {/* LAYER 5: Background Mountains (occludes moon at 0% scroll) */}
      <g id="layer-mountains">
        <path
          id="mountain-far"
          d="M-40 545 Q260 405 525 478 Q620 502 745 450 T995 468 Q1085 492 1225 432 T1480 422 V900 H-40 Z"
          fill="#2D5263"
        />
        <path
          id="mountain-mid"
          d="M-40 572 Q335 445 720 524 Q995 552 1240 475 T1480 465 V900 H-40 Z"
          fill="#1B4154"
        />
        <path
          id="mountain-low"
          d="M-40 606 Q410 508 765 562 Q1060 596 1480 508 V900 H-40 Z"
          fill="#13363F"
        />
      </g>

      {/* LAYER 6: Middle-Ground Hills */}
      <g id="layer-hills">
        <path d="M-40 612 Q580 662 1480 548 V900 H-40 Z" fill="#466B5E" />
        <path d="M-40 680 Q880 584 1480 576 V900 H-40 Z" fill="url(#rpFieldGrad)" />
      </g>

      {/* LAYER 7: Electricity Poles and Power Lines */}
      <g id="layer-poles">
        <g transform="translate(790 610) scale(1.22)">
          <path
            d="M0 0 L9 -78 H14 L23 0 M0 -5 L19 -49 H4 L19 -6 M-9 -67 H31 M-8 -58 H30"
            fill="none"
            stroke="#0F2E36"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-8 -67 Q-130 -20 -290 -74 M30 -67 Q185 -6 375 -88 M30 -58 Q180 4 375 -80"
            stroke={paused ? '#0F2E36' : '#103447'}
            fill="none"
            strokeWidth="1.6"
          />
        </g>
      </g>

      {/* LAYER 8: Farmhouse with Illuminated Windows */}
      <g id="layer-farmhouse" transform="translate(1075 600) scale(1.24)">
        {!paused && (
          <ellipse id="farmhouse-spill" cx="46" cy="14" rx="95" ry="28" fill="url(#rpWindowSpill)" />
        )}
        <path d="M0 0 V-36 L24 -56 L51 -36 V0 Z" fill="#A4774A" />
        <path d="M51 0 V-36 H103 V0 Z" fill="#214445" />
        <path d="M-8 -30 L23 -62 H82 L113 -30 H50 L23 -54 L-2 -29 Z" fill="#0C2E36" />
        <path id="farmhouse-door" d="M16 0 V-24 H33 V0 Z" fill={windowColor} />
        <path id="farmhouse-win-1" d="M60 -24 H73 V-10 H60 Z" fill={windowColor} />
        <path id="farmhouse-win-2" d="M81 -24 H94 V-10 H81 Z" fill={windowColor} />
        <path d="M-36 2 H124" stroke="#0B3535" strokeWidth="5.5" strokeLinecap="round" />
      </g>

      {/* LAYER 9: Trees and Vegetation */}
      <g id="layer-trees">
        <g transform="translate(650 616) scale(0.92)">
          <use href="#rpGrove" />
          <use href="#rpGrove" x="62" y="4" />
          <use href="#rpGrove" x="340" y="-8" />
          <use href="#rpGrove" x="580" y="-22" />
        </g>
      </g>

      {/* LAYER 10: Agricultural Fields + Moonlight Illumination */}
      <g id="layer-fields">
        <path
          id="layer-field-moonlight"
          d="M-40 680 Q880 584 1480 576 V900 H-40 Z"
          fill="url(#rpFieldMoonlight)"
          opacity="0.06"
        />
        <g id="field-ridges" fill="none" stroke="#89AA80" strokeWidth="4.5" opacity="0.32">
          <path d="M120 900 Q390 715 955 612" />
          <path d="M330 900 Q545 705 990 609" />
          <path d="M490 900 Q655 710 1028 606" />
          <path d="M665 900 Q815 695 1068 604" />
          <path d="M875 900 Q985 695 1105 601" />
          <path d="M1115 900 Q1125 690 1148 598" />
          <path d="M1355 900 Q1295 695 1192 595" />
        </g>
      </g>

      {/* LAYER 11: Winding Irrigation Water Channel + Moonlight Reflection */}
      <g id="layer-water-channel">
        <path
          d="M745 900 Q885 780 1035 772 T1205 724 Q1215 692 1092 674 T1126 616 Q1048 644 1084 655 T1238 686 Q1338 752 1122 796 Q940 822 872 900 Z"
          fill="url(#rpWaterChannel)"
        />
        <path
          id="layer-water-reflection"
          d="M745 900 Q885 780 1035 772 T1205 724 Q1215 692 1092 674 T1126 616 Q1048 644 1084 655 T1238 686 Q1338 752 1122 796 Q940 822 872 900 Z"
          fill="url(#rpWaterMoonlit)"
          opacity="0.08"
        />
        <path
          id="water-shimmer-lines"
          d="M845 862 H895 M925 812 H982 M1030 778 H1088 M1124 740 H1164"
          fill="none"
          stroke="#FFF7D4"
          strokeWidth="2.8"
          strokeLinecap="round"
          opacity="0.1"
        />
      </g>

      {/* LAYER 12: Foreground Silhouettes */}
      <g id="layer-foreground">
        <path
          d="M-40 624 Q435 558 875 900 H-40 Z M1055 900 Q1190 792 1480 772 V900 Z"
          fill="#0B3535"
        />
        <use href="#rpGrove" transform="translate(1285 658) scale(2.15)" />
        <use href="#rpGrove" transform="translate(555 678) scale(1.65)" />
        <rect id="hero-scrim-rect" width="1440" height="900" fill="url(#rpHeroScrim)" />
      </g>
    </svg>
  )
}
