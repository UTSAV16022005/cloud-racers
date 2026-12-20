import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react'
import gsap from 'gsap'
import {Flip} from 'gsap/Flip'
import {INTRO_CONFIG} from '../animationConfig'
import {RaatLogoMark} from './AnimatedNavigation'

const INTRO_STARS = [
  {x: 18, y: 22, r: 1.4},
  {x: 34, y: 14, r: 1.0},
  {x: 68, y: 18, r: 1.5},
  {x: 82, y: 29, r: 1.1},
  {x: 24, y: 64, r: 1.2},
  {x: 76, y: 71, r: 1.3},
  {x: 49, y: 11, r: 0.9},
  {x: 90, y: 54, r: 1.0},
]

export function shouldPlayIntro() {
  if (typeof window === 'undefined') return false
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
  try {
    return !sessionStorage.getItem(INTRO_CONFIG.sessionKey)
  } catch {
    return true
  }
}

export function LogoIntro({active, navLogoRef, onComplete}) {
  const overlayRef = useRef(null)
  const holeCircleRef = useRef(null)
  const revealRingRef = useRef(null)
  const starsRef = useRef([])
  const logoBadgeRef = useRef(null)
  const glowRef = useRef(null)
  const rippleRefs = useRef([])
  const wordmarkRef = useRef(null)
  const wordmarkWrapRef = useRef(null)
  const tlRef = useRef(null)
  const [done, setDone] = useState(!active)

  const finish = useCallback(() => {
    tlRef.current?.kill()
    tlRef.current = null
    try {
      sessionStorage.setItem(INTRO_CONFIG.sessionKey, '1')
    } catch {
      // Private browsers may disable session storage.
    }
    setDone(true)
    onComplete?.()
  }, [onComplete])

  useEffect(() => {
    if (!active || done) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') finish()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, done, finish])

  useLayoutEffect(() => {
    if (!active || done) return undefined

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({onComplete: finish})
      tlRef.current = tl

      gsap.set(holeCircleRef.current, {attr: {r: 0}})
      gsap.set(revealRingRef.current, {opacity: 0, scale: 0.25})
      gsap.set(starsRef.current, {opacity: 0, scale: 0.6})
      gsap.set(logoBadgeRef.current, {y: -68, scale: 1.45, opacity: 0})
      gsap.set(glowRef.current, {opacity: 0, scale: 0.45})
      gsap.set(rippleRefs.current, {opacity: 0, scale: 0.3})
      gsap.set(wordmarkWrapRef.current, {width: 0, opacity: 0})
      gsap.set(wordmarkRef.current, {
        opacity: 0,
        x: -14,
        letterSpacing: '0.1em',
        filter: 'blur(8px)',
        clipPath: 'inset(0 100% 0 0)',
      })

      // PHASE 1 — Darkness & Stars (0 - 0.35s)
      tl.to(starsRef.current, {
        opacity: 0.68,
        scale: 1,
        duration: INTRO_CONFIG.phase1DarknessEnd,
        stagger: 0.025,
        ease: 'power2.out',
      }, 0)

      // PHASE 2 — Water droplet descent & ripples (0.3 - 1.02s)
      tl.to(logoBadgeRef.current, {
        opacity: 1,
        y: 0,
        duration: INTRO_CONFIG.phase2DropletDuration,
        ease: 'power3.out',
      }, INTRO_CONFIG.phase2DropletStart)

      tl.to(glowRef.current, {
        opacity: 0.85,
        scale: 1.15,
        duration: 0.6,
        ease: 'power2.out',
      }, INTRO_CONFIG.phase2DropletStart + 0.1)

      const impactTime = INTRO_CONFIG.phase2DropletStart + 0.42
      rippleRefs.current.forEach((node, idx) => {
        if (!node) return
        tl.fromTo(
          node,
          {opacity: 0.62, scale: 0.35},
          {
            opacity: 0,
            scale: 2.3 + idx * 0.75,
            duration: 0.85 + idx * 0.14,
            ease: 'power2.out',
          },
          impactTime + idx * 0.1
        )
      })

      // PHASE 3 — Brand wordmark reveal beside droplet (1.02 - 1.7s)
      tl.to(wordmarkWrapRef.current, {
        width: 'auto',
        opacity: 1,
        duration: 0.5,
        ease: 'power3.out',
      }, INTRO_CONFIG.phase3WordmarkStart)

      tl.to(wordmarkRef.current, {
        opacity: 1,
        x: 0,
        letterSpacing: '-0.03em',
        filter: 'blur(0px)',
        clipPath: 'inset(0 0% 0 0)',
        duration: INTRO_CONFIG.phase3WordmarkDuration,
        ease: 'power3.out',
      }, INTRO_CONFIG.phase3WordmarkStart + 0.04)

      // PHASE 4 — GSAP Flip to top-left header & circular ripple reveal (1.75 - 2.5s)
      tl.add(() => {
        const targetEl = navLogoRef?.current
        const badgeEl = logoBadgeRef.current
        if (targetEl && badgeEl) {
          Flip.fit(badgeEl, targetEl, {
            duration: INTRO_CONFIG.phase4TransitionDuration,
            ease: 'power3.inOut',
            scale: true,
          })
        }
      }, INTRO_CONFIG.phase4TransitionStart)

      tl.to([wordmarkRef.current, glowRef.current, ...starsRef.current], {
        opacity: 0,
        duration: 0.32,
        ease: 'power2.in',
      }, INTRO_CONFIG.phase4TransitionStart)

      tl.to(holeCircleRef.current, {
        attr: {r: 135},
        duration: INTRO_CONFIG.phase4TransitionDuration,
        ease: 'power3.inOut',
      }, INTRO_CONFIG.phase4TransitionStart + 0.05)

      tl.fromTo(
        revealRingRef.current,
        {opacity: 0.68, scale: 0.2},
        {
          opacity: 0,
          scale: 28,
          duration: INTRO_CONFIG.phase4TransitionDuration,
          ease: 'power3.inOut',
        },
        INTRO_CONFIG.phase4TransitionStart + 0.05
      )

      tl.to(overlayRef.current, {
        opacity: 0,
        duration: 0.2,
        ease: 'power1.out',
      }, INTRO_CONFIG.phase4TransitionStart + INTRO_CONFIG.phase4TransitionDuration - 0.1)
    }, overlayRef)

    return () => ctx.revert()
  }, [active, done, finish, navLogoRef])

  if (!active || done) return null

  return (
    <div
      ref={overlayRef}
      className="rp-intro"
      role="dialog"
      aria-label="Raat Paani intro animation"
      onClick={finish}
    >
      <svg className="rp-intro__veil" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="introAtmo" cx="50%" cy="48%" r="55%">
            <stop offset="0%" stopColor="#14394E" />
            <stop offset="65%" stopColor="#0B2433" />
            <stop offset="100%" stopColor="#071925" />
          </radialGradient>
          <mask id="introAperture">
            <rect width="100" height="100" fill="white" />
            <circle ref={holeCircleRef} cx="50" cy="50" r="0" fill="black" />
          </mask>
        </defs>
        <g mask="url(#introAperture)">
          <rect width="100" height="100" fill="url(#introAtmo)" />
          {INTRO_STARS.map((s, i) => (
            <circle
              key={i}
              ref={(node) => {
                starsRef.current[i] = node
              }}
              cx={s.x}
              cy={s.y}
              r={s.r * 0.24}
              fill="#E8E0B3"
            />
          ))}
        </g>
      </svg>

      <div className="rp-intro__stage">
        <span ref={revealRingRef} className="rp-intro__reveal-ring" aria-hidden="true" />
        <div className="rp-intro__center">
          <div className="rp-intro__drop-anchor">
            <span ref={glowRef} className="rp-intro__glow" aria-hidden="true" />
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                ref={(node) => {
                  rippleRefs.current[i] = node
                }}
                className="rp-intro__ripple"
                aria-hidden="true"
              />
            ))}
            <span ref={logoBadgeRef} className="rp-intro__badge">
              <RaatLogoMark />
            </span>
          </div>

          <div ref={wordmarkWrapRef} className="rp-intro__wordmark-wrap">
            <span ref={wordmarkRef} className="rp-intro__wordmark">
              Raat Paani
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="rp-intro__skip"
        onClick={(e) => {
          e.stopPropagation()
          finish()
        }}
      >
        Skip intro · Esc
      </button>
    </div>
  )
}
