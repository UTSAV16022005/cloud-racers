import {useLayoutEffect, useRef} from 'react'
import gsap from 'gsap'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  CloudMoon,
  Droplet,
  History,
  RotateCcw,
  ShieldCheck,
  Wind,
  Zap,
  ZapOff,
} from 'lucide-react'
import {clock, length, service} from '../client'
import {NightLandscape} from './NightLandscape'
import {MoonriseAnimation} from './MoonriseAnimation'
import {useSmoothScroll} from './SmoothScrollProvider'
import {LiquidGlass} from './LiquidGlass'

export function HeroSection({
  run,
  turn,
  left,
  id,
  paused,
  closed,
  proposed,
  approved,
  receipt,
  revised,
  standard,
  ready,
  finished,
  stale,
  introDone,
  onApprove,
  onShortcut,
  onFinishTurn,
  onPowerOff,
  onNewPlan,
  onActivity,
  onSkipToDashboard,
}) {
  const trackRef = useRef(null)
  const svgRef = useRef(null)
  const heroLeftRef = useRef(null)
  const progressFillRef = useRef(null)
  const cueLabelRef = useRef(null)
  const cueButtonRef = useRef(null)
  const {reducedMotion} = useSmoothScroll()

  useLayoutEffect(() => {
    if (!introDone || !heroLeftRef.current) return undefined
    const items = heroLeftRef.current.querySelectorAll('[data-hero-stagger]')
    if (reducedMotion) {
      gsap.set(items, {opacity: 1, y: 0})
      return undefined
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        items,
        {opacity: 0, y: 18},
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      )
    }, heroLeftRef)
    return () => ctx.revert()
  }, [introDone, reducedMotion])

  const w = run.weather

  return (
    <div ref={trackRef} className="rp-moonrise-track">
      <section
        className={`rp-hero rp-moonrise-sticky ${paused ? 'rp-hero--paused' : ''} ${!introDone ? 'rp-hero--intro-pending' : ''}`}
        aria-label="Night irrigation landscape and active turn"
      >
        <div className="rp-hero__canvas">
          <NightLandscape paused={paused} svgRef={svgRef} />
        </div>

        <MoonriseAnimation
          trackRef={trackRef}
          svgRef={svgRef}
          heroLeftRef={heroLeftRef}
          progressFillRef={progressFillRef}
          cueLabelRef={cueLabelRef}
          cueButtonRef={cueButtonRef}
          paused={paused}
        />

        <div className="shell rp-hero__inner">
          <div className="rp-hero__left" ref={heroLeftRef}>
            <div className="rp-hero__meta" data-hero-stagger>
              <span className="rp-hero__eyebrow">17 December · Winter simulation</span>
              <span className={`rp-hero__conn ${stale ? 'is-offline' : ''}`}>
                {clock(run.at_min)} IST · {stale ? 'Offline' : run.expires_at ? service : 'Preview'}
              </span>
            </div>

            <div className="kicker rp-hero__kicker" data-hero-stagger>
              <span className="dot" />
              {paused
                ? 'Awaiting restoration'
                : closed
                  ? 'Window summary'
                  : proposed
                    ? revised
                      ? 'Revision needs approval'
                      : 'Plan needs approval'
                    : receipt
                      ? 'Farmer confirmed'
                      : 'Approved turn'}
            </div>

            <h1 className="rp-hero__title" data-hero-stagger>
              {paused
                ? 'Power is off'
                : closed
                  ? `${finished.completed} of 4 complete`
                  : `Field ${id}${proposed ? ' goes first' : ' is active'}.`}
            </h1>

            <p className="rp-hero__sub" data-hero-stagger>
              {paused
                ? 'All old turn times are cancelled.'
                : closed
                  ? `${finished.points} points · ${run.deferred.length} deferred`
                  : `${clock(turn.start_min)} – ${clock(turn.end_min)} IST  ·  ${left} min remaining`}
            </p>

            <div className="actions rp-hero__actions" data-hero-stagger>
              {proposed && (
                <button className="primary" disabled={!ready} onClick={onApprove}>
                  <CheckCircle2 />
                  {revised ? 'Approve revision' : 'Approve plan'}
                </button>
              )}
              {standard && (
                <button
                  className="ghost"
                  disabled={!ready}
                  title="Approve, complete A and cut power at 20:45"
                  onClick={onShortcut}
                >
                  <ZapOff />
                  Try outage
                </button>
              )}
              {approved && (
                <>
                  <button className="primary" disabled={!ready} onClick={onFinishTurn}>
                    <Check />
                    Finish {id} · {left} min
                  </button>
                  <button className="ghost" disabled={!ready} onClick={onPowerOff}>
                    <ZapOff />
                    Power off
                  </button>
                </>
              )}
              {paused && (
                <div className="frozen">
                  <ShieldCheck /> {run.fields.reduce((n, f) => n + f.done_min, 0)} confirmed minutes preserved
                </div>
              )}
              {closed && (
                <>
                  <button className="primary" onClick={onNewPlan}>
                    <RotateCcw />
                    New plan
                  </button>
                  <button className="ghost" onClick={onActivity}>
                    <History />
                    View history
                  </button>
                </>
              )}
            </div>

            <div className="rp-hero__weather-wrap" data-hero-stagger>
              <LiquidGlass className="rp-lg-weather" cornerRadius={999} blurPx={14} saturation={175}>
                <div className="rp-hero__weather-strip" aria-label="Night conditions">
                  <span>
                    <CloudMoon size={14} />
                    <strong>{w.temp_c}°C</strong>
                  </span>
                  <span>
                    <Droplet size={13} />
                    Dew {w.dew_point_c}°C
                  </span>
                  <span>
                    <Wind size={13} />
                    {w.wind_kmh} km/h
                  </span>
                  <span>
                    {paused ? <ZapOff size={13} /> : <Zap size={13} />}
                    {length(180 - run.at_min)} left
                  </span>
                </div>
              </LiquidGlass>
            </div>
          </div>
        </div>

        <div className="rp-hero__bottom">
          <div className="shell rp-hero__bottom-row">
            <button
              ref={cueButtonRef}
              type="button"
              className="rp-scroll-cue"
              onClick={onSkipToDashboard}
            >
              <LiquidGlass className="rp-lg-cue-dot" cornerRadius={999} blurPx={12} displacementScale={14}>
                <span className="rp-scroll-cue__icon">
                  <ChevronDown size={14} />
                </span>
              </LiquidGlass>
              <span ref={cueLabelRef}>Scroll to raise the moon</span>
            </button>

            <div className="rp-moonrise-hud">
              <div className="rp-moonrise-meter">
                <span className="rp-moonrise-meter__label">MOONRISE</span>
                <div className="rp-moonrise-meter__track">
                  <div ref={progressFillRef} className="rp-moonrise-meter__fill" />
                </div>
              </div>
              <LiquidGlass className="rp-lg-skip" cornerRadius={999} blurPx={14} displacementScale={16}>
                <button type="button" className="rp-skip-btn" onClick={onSkipToDashboard}>
                  Skip to dashboard
                </button>
              </LiquidGlass>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
