import {useEffect, useId, useMemo, useRef, useState} from 'react'

// Adapted from https://github.com/rdev/liquid-glass-react (MIT)
function smoothStep(a, b, t) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

function roundedRectSDF(x, y, width, height, radius) {
  const qx = Math.abs(x) - width + radius
  const qy = Math.abs(y) - height + radius
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - radius
}

const mapCache = new Map()

function getLiquidDisplacementMap(width, height) {
  const w = Math.max(48, Math.min(320, Math.round(width)))
  const h = Math.max(32, Math.min(120, Math.round(height)))
  const key = `${w}x${h}`
  if (mapCache.has(key)) return mapCache.get(key)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  let maxScale = 0
  const raw = new Float32Array(w * h * 2)
  let idx = 0

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const uvX = x / w
      const uvY = y / h
      const ix = uvX - 0.5
      const iy = uvY - 0.5
      const dist = roundedRectSDF(ix, iy, 0.3, 0.2, 0.6)
      const disp = smoothStep(0.8, 0, dist - 0.15)
      const scaled = smoothStep(0, 1, disp)
      const dx = (ix * scaled + 0.5) * w - x
      const dy = (iy * scaled + 0.5) * h - y
      maxScale = Math.max(maxScale, Math.abs(dx), Math.abs(dy))
      raw[idx++] = dx
      raw[idx++] = dy
    }
  }

  maxScale = Math.max(1, maxScale)
  const imageData = ctx.createImageData(w, h)
  const data = imageData.data
  idx = 0

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = raw[idx++]
      const dy = raw[idx++]
      const edgeDist = Math.min(x, y, w - x - 1, h - y - 1)
      const edgeFactor = Math.min(1, edgeDist / 3)
      const r = (dx * edgeFactor) / maxScale + 0.5
      const g = (dy * edgeFactor) / maxScale + 0.5
      const p = (y * w + x) * 4
      data[p] = Math.max(0, Math.min(255, r * 255))
      data[p + 1] = Math.max(0, Math.min(255, g * 255))
      data[p + 2] = Math.max(0, Math.min(255, g * 255))
      data[p + 3] = 255
    }
  }

  ctx.putImageData(imageData, 0, 0)
  const url = canvas.toDataURL()
  mapCache.set(key, url)
  return url
}

export function LiquidGlass({
  children,
  className = '',
  cornerRadius = 999,
  blurPx = 16,
  saturation = 180,
  displacementScale = 22,
  aberrationIntensity = 1.4,
  overLight = false,
  tint = 'neutral',
  as: Tag = 'div',
  ...rest
}) {
  const rawId = useId()
  const filterId = useMemo(() => `rp-lg-${rawId.replaceAll(':', '')}`, [rawId])
  const hostRef = useRef(null)
  const [size, setSize] = useState({width: 240, height: 48})
  const [mapUrl, setMapUrl] = useState('')
  const pointerState = useRef({
    tx: 0,
    ty: 0,
    cx: 0,
    cy: 0,
    thx: 50,
    thy: 0,
    chx: 50,
    chy: 0,
    thover: 0,
    chover: 0,
    rafId: 0,
  })

  // Safari/Firefox render smooth frosted blur + specular layers without SVG backdrop displacement
  const supportsSvgBackdrop = useMemo(() => {
    if (typeof navigator === 'undefined') return false
    const ua = navigator.userAgent.toLowerCase()
    const isSafari = ua.includes('safari') && !ua.includes('chrome') && !ua.includes('chromium')
    const isFirefox = ua.includes('firefox')
    return !isSafari && !isFirefox
  }, [])

  useEffect(() => {
    const el = hostRef.current
    if (!el) return undefined
    const measure = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setSize((prev) =>
          Math.abs(prev.width - rect.width) > 4 || Math.abs(prev.height - rect.height) > 4
            ? {width: rect.width, height: rect.height}
            : prev
        )
      }
    }
    measure()
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure)
      ro.observe(el)
      return () => ro.disconnect()
    }
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  useEffect(() => {
    if (!supportsSvgBackdrop) return
    setMapUrl(getLiquidDisplacementMap(size.width, size.height))
  }, [size.height, size.width, supportsSvgBackdrop])

  useEffect(() => {
    const s = pointerState.current
    return () => {
      if (s.rafId) cancelAnimationFrame(s.rafId)
    }
  }, [])

  const kickLoop = () => {
    const s = pointerState.current
    if (s.rafId) return

    const step = () => {
      const el = hostRef.current
      if (!el) {
        s.rafId = 0
        return
      }
      const ease = 0.14
      s.cx += (s.tx - s.cx) * ease
      s.cy += (s.ty - s.cy) * ease
      s.chx += (s.thx - s.chx) * ease
      s.chy += (s.thy - s.chy) * ease
      s.chover += (s.thover - s.chover) * ease

      const angle = 135 + s.cx * 0.9
      const s1 = Math.max(8, 30 + s.cy * 0.22)
      const s2 = Math.min(92, 68 + s.cy * 0.3)
      const boost = Math.min(0.24, Math.abs(s.cx) * 0.0025 + s.chover * 0.1)

      el.style.setProperty('--lg-angle', `${angle.toFixed(1)}deg`)
      el.style.setProperty('--lg-s1', `${s1.toFixed(1)}%`)
      el.style.setProperty('--lg-s2', `${s2.toFixed(1)}%`)
      el.style.setProperty('--lg-boost', boost.toFixed(3))
      el.style.setProperty('--lg-hx', `${s.chx.toFixed(1)}%`)
      el.style.setProperty('--lg-hy', `${s.chy.toFixed(1)}%`)
      el.style.setProperty('--lg-hover', s.chover.toFixed(3))

      const done =
        Math.abs(s.tx - s.cx) < 0.05 &&
        Math.abs(s.ty - s.cy) < 0.05 &&
        Math.abs(s.thx - s.chx) < 0.05 &&
        Math.abs(s.thy - s.chy) < 0.05 &&
        Math.abs(s.thover - s.chover) < 0.005

      if (done) {
        s.rafId = 0
      } else {
        s.rafId = requestAnimationFrame(step)
      }
    }

    s.rafId = requestAnimationFrame(step)
  }

  const handleMouseEnter = () => {
    pointerState.current.thover = 1
    kickLoop()
  }

  const handleMouseMove = (event) => {
    const el = hostRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const w = Math.max(1, rect.width)
    const h = Math.max(1, rect.height)
    const px = ((event.clientX - rect.left) / w) * 100
    const py = ((event.clientY - rect.top) / h) * 100
    pointerState.current.tx = px - 50
    pointerState.current.ty = py - 50
    pointerState.current.thx = Math.max(0, Math.min(100, px))
    pointerState.current.thy = Math.max(0, Math.min(100, py))
    pointerState.current.thover = 1
    kickLoop()
  }

  const handleMouseLeave = () => {
    pointerState.current.tx = 0
    pointerState.current.ty = 0
    pointerState.current.thx = 50
    pointerState.current.thy = 0
    pointerState.current.thover = 0
    kickLoop()
  }

  const backdropFilterValue = `blur(${blurPx}px) saturate(${saturation}%)`

  return (
    <Tag
      ref={hostRef}
      className={`rp-lg rp-lg--${tint} ${overLight ? 'rp-lg--light' : 'rp-lg--dark'} ${className}`}
      style={{borderRadius: `${cornerRadius}px`}}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      {...rest}
    >
      {supportsSvgBackdrop && mapUrl && (
        <svg className="rp-lg__svg" width={size.width} height={size.height} aria-hidden="true">
          <defs>
            <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
              <feImage x="0" y="0" width="100%" height="100%" result="DISPLACEMENT_MAP" href={mapUrl} preserveAspectRatio="none" />
              <feDisplacementMap in="SourceGraphic" in2="DISPLACEMENT_MAP" scale={displacementScale} xChannelSelector="R" yChannelSelector="B" result="RED_D" />
              <feColorMatrix in="RED_D" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="R_CH" />
              <feDisplacementMap in="SourceGraphic" in2="DISPLACEMENT_MAP" scale={displacementScale * (1 - aberrationIntensity * 0.04)} xChannelSelector="R" yChannelSelector="B" result="GREEN_D" />
              <feColorMatrix in="GREEN_D" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="G_CH" />
              <feDisplacementMap in="SourceGraphic" in2="DISPLACEMENT_MAP" scale={displacementScale * (1 - aberrationIntensity * 0.08)} xChannelSelector="R" yChannelSelector="B" result="BLUE_D" />
              <feColorMatrix in="BLUE_D" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="B_CH" />
              <feBlend in="G_CH" in2="B_CH" mode="screen" result="GB" />
              <feBlend in="R_CH" in2="GB" mode="screen" />
            </filter>
          </defs>
        </svg>
      )}

      <span
        className="rp-lg__backdrop"
        aria-hidden="true"
        style={{
          backdropFilter: backdropFilterValue,
          WebkitBackdropFilter: backdropFilterValue,
          filter: supportsSvgBackdrop && mapUrl ? `url(#${filterId})` : undefined,
        }}
      />

      <span className="rp-lg__sheen" aria-hidden="true" />
      <span className="rp-lg__spotlight" aria-hidden="true" />
      <span className="rp-lg__rim" aria-hidden="true" />

      <span className="rp-lg__content">{children}</span>
    </Tag>
  )
}
