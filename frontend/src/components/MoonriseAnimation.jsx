import {useLayoutEffect} from 'react'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {MOONRISE_CONFIG} from '../animationConfig'
import {useSmoothScroll} from './SmoothScrollProvider'

export function MoonriseAnimation({
  trackRef,
  svgRef,
  heroLeftRef,
  progressFillRef,
  cueLabelRef,
  cueButtonRef,
  paused,
}) {
  const {lenis, reducedMotion} = useSmoothScroll()

  useLayoutEffect(() => {
    const trackEl = trackRef.current
    const svgEl = svgRef.current
    if (!trackEl || !svgEl) return undefined

    const moonGroup = svgEl.querySelector('#moon-group')
    const moonHalo = svgEl.querySelector('#moon-halo')
    const ridgeGlow = svgEl.querySelector('#moon-ridge-glow')
    const skyTwilight = svgEl.querySelector('#layer-sky-twilight')
    const clouds = svgEl.querySelector('#layer-clouds')
    const cloud1 = svgEl.querySelector('#cloud-1')
    const cloud2 = svgEl.querySelector('#cloud-2')
    const cloud3 = svgEl.querySelector('#cloud-3')
    const mountainFar = svgEl.querySelector('#mountain-far')
    const mountainMid = svgEl.querySelector('#mountain-mid')
    const mountainLow = svgEl.querySelector('#mountain-low')
    const hills = svgEl.querySelector('#layer-hills')
    const poles = svgEl.querySelector('#layer-poles')
    const farmhouse = svgEl.querySelector('#layer-farmhouse')
    const fields = svgEl.querySelector('#layer-fields')
    const fieldMoonlight = svgEl.querySelector('#layer-field-moonlight')
    const fieldRidges = svgEl.querySelector('#field-ridges')
    const waterChannel = svgEl.querySelector('#layer-water-channel')
    const waterReflection = svgEl.querySelector('#layer-water-reflection')
    const waterLines = svgEl.querySelector('#water-shimmer-lines')
    const foreground = svgEl.querySelector('#layer-foreground')
    const heroScrim = svgEl.querySelector('#hero-scrim-rect')
    const starGroups = svgEl.querySelectorAll('.rp-star-group')

    const applySceneProgress = (rawProgress, isMobile) => {
      const p = Math.max(0, Math.min(1, rawProgress))
      const cfg = isMobile ? MOONRISE_CONFIG.mobile : MOONRISE_CONFIG.desktop

      // Smooth Bezier arc from behind the ridge up into the night sky
      const inv = 1 - p
      const x = inv * inv * cfg.startX + 2 * inv * p * cfg.midX + p * p * cfg.endX
      const y = inv * inv * cfg.startY + 2 * inv * p * cfg.midY + p * p * cfg.endY
      moonGroup?.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`)

      // Ridge glow peaks as the moon emerges from behind the mountain crest
      const ridgeOpacity = p < 0.35 ? 0.28 + (p / 0.35) * 0.65 : Math.max(0.18, 0.93 - ((p - 0.35) / 0.65) * 0.75)
      if (ridgeGlow) ridgeGlow.style.opacity = ridgeOpacity.toFixed(3)

      if (moonHalo) {
        moonHalo.style.opacity = (0.36 + p * (paused ? 0.34 : 0.64)).toFixed(3)
      }
      if (skyTwilight) {
        skyTwilight.style.opacity = (0.06 + p * 0.62).toFixed(3)
      }
      if (clouds) {
        clouds.setAttribute('transform', `translate(${(p * 48).toFixed(2)} 0)`)
        clouds.style.opacity = (0.18 + p * 0.16).toFixed(3)
      }

      // Multi-layer parallax depth
      mountainFar?.setAttribute('transform', `translate(0 ${(p * 14).toFixed(2)})`)
      mountainMid?.setAttribute('transform', `translate(0 ${(p * 8).toFixed(2)})`)
      mountainLow?.setAttribute('transform', `translate(0 ${(p * 4).toFixed(2)})`)
      hills?.setAttribute('transform', `translate(0 ${(-p * 5).toFixed(2)})`)
      poles?.setAttribute('transform', `translate(0 ${(-p * 6).toFixed(2)})`)
      farmhouse?.setAttribute('transform', `translate(1075 ${(600 - p * 6).toFixed(2)}) scale(1.24)`)
      fields?.setAttribute('transform', `translate(0 ${(-p * 10).toFixed(2)})`)
      waterChannel?.setAttribute('transform', `translate(0 ${(-p * 10).toFixed(2)})`)
      foreground?.setAttribute('transform', `translate(0 ${(-p * 15).toFixed(2)})`)

      // Fields & winding canal illuminate under moonlight
      const illum = Math.max(0, Math.min(1, (p - 0.18) / 0.72))
      if (fieldMoonlight) {
        fieldMoonlight.style.opacity = (0.08 + illum * (paused ? 0.32 : 0.72)).toFixed(3)
      }
      if (fieldRidges) {
        fieldRidges.style.opacity = (0.34 + illum * (paused ? 0.22 : 0.52)).toFixed(3)
      }
      if (waterReflection) {
        waterReflection.style.opacity = (0.1 + illum * (paused ? 0.36 : 0.88)).toFixed(3)
      }
      if (waterLines) {
        waterLines.style.opacity = (0.12 + illum * (paused ? 0.32 : 0.82)).toFixed(3)
      }

      // Fade left hero text smoothly mid-scroll so the moonlit scene opens up
      const textFade = Math.max(0, Math.min(1, 1 - (p - 0.26) / 0.34))
      if (heroLeftRef.current) {
        heroLeftRef.current.style.opacity = textFade.toFixed(3)
        heroLeftRef.current.style.transform = `translate3d(0, ${((-1 + textFade) * 26).toFixed(2)}px, 0)`
        heroLeftRef.current.style.visibility = textFade < 0.15 ? 'hidden' : 'visible'
      }
      if (heroScrim) {
        heroScrim.style.opacity = (0.24 + textFade * 0.76).toFixed(3)
      }

      // Live MOONRISE meter & bottom scroll cue
      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${p.toFixed(4)})`
      }
      if (cueLabelRef.current && cueButtonRef.current) {
        const readyForTimeline = p >= 0.76
        cueLabelRef.current.textContent = readyForTimeline ? 'View timeline' : 'Scroll to raise the moon'
        cueButtonRef.current.classList.toggle('is-complete', readyForTimeline)
      }
    }

    if (reducedMotion) {
      applySceneProgress(1, window.innerWidth <= 768)
      if (heroLeftRef.current) {
        heroLeftRef.current.style.opacity = '1'
        heroLeftRef.current.style.transform = 'none'
        heroLeftRef.current.style.visibility = 'visible'
      }
      return undefined
    }

    // Read real scroll progress from trackEl bounds so it works 100% reliably across Lenis & Safari
    const readScrollProgress = () => {
      const rect = trackEl.getBoundingClientRect()
      const maxScroll = Math.max(1, trackEl.offsetHeight - window.innerHeight)
      return Math.max(0, Math.min(1, -rect.top / maxScroll))
    }

    let currentP = readScrollProgress()
    let targetP = currentP
    let lastAppliedP = -1
    let lastIsMobile = window.innerWidth <= 768

    applySceneProgress(currentP, lastIsMobile)

    const updateTarget = () => {
      targetP = readScrollProgress()
    }

    const onTick = (_time, deltaRatio) => {
      const isMobile = window.innerWidth <= 768
      updateTarget()
      const diff = targetP - currentP
      if (Math.abs(diff) < 0.00035) {
        currentP = targetP
      } else {
        // Frame-rate independent damping for 60Hz and 120Hz ProMotion displays
        const factor = 1 - Math.pow(1 - MOONRISE_CONFIG.scrubSmoothing, Math.min(3, deltaRatio || 1))
        currentP += diff * factor
      }
      if (Math.abs(currentP - lastAppliedP) > 0.00015 || isMobile !== lastIsMobile) {
        lastAppliedP = currentP
        lastIsMobile = isMobile
        applySceneProgress(currentP, isMobile)
      }
    }

    const ctx = gsap.context(() => {
      // Subtle ambient animations independent of scroll
      starGroups.forEach((group, idx) => {
        gsap.to(group, {
          opacity: 0.45 + idx * 0.1,
          duration: 2.8 + idx * 0.9,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      })

      gsap.to(cloud1, {x: 22, duration: 16, repeat: -1, yoyo: true, ease: 'sine.inOut'})
      gsap.to(cloud2, {x: -24, duration: 20, repeat: -1, yoyo: true, ease: 'sine.inOut'})
      gsap.to(cloud3, {x: 16, duration: 14, repeat: -1, yoyo: true, ease: 'sine.inOut'})

      if (waterLines) {
        gsap.to(waterLines, {
          x: 4,
          duration: 2.6,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      }
    }, trackEl)

    // Keep ScrollTrigger aligned with the track bounds & tick loop
    const st = ScrollTrigger.create({
      trigger: trackEl,
      start: 'top top',
      end: 'bottom bottom',
      invalidateOnRefresh: true,
      onUpdate: updateTarget,
    })

    gsap.ticker.add(onTick)
    window.addEventListener('scroll', updateTarget, {passive: true})
    window.addEventListener('resize', updateTarget, {passive: true})
    const offLenis = lenis?.on?.('scroll', updateTarget)
    ScrollTrigger.refresh()

    return () => {
      offLenis?.()
      window.removeEventListener('scroll', updateTarget)
      window.removeEventListener('resize', updateTarget)
      gsap.ticker.remove(onTick)
      st.kill()
      ctx.revert()
    }
  }, [cueButtonRef, cueLabelRef, heroLeftRef, lenis, paused, progressFillRef, reducedMotion, svgRef, trackRef])

  return null
}
