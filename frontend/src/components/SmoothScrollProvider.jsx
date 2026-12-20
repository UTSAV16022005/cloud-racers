import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {Flip} from 'gsap/Flip'
import {LENIS_CONFIG} from '../animationConfig'

gsap.registerPlugin(ScrollTrigger, Flip)

const SmoothScrollContext = createContext({
  lenis: null,
  reducedMotion: false,
  scrollTo: () => {},
  stopScroll: () => {},
  startScroll: () => {},
  refreshScroll: () => {},
})

export function useSmoothScroll() {
  return useContext(SmoothScrollContext)
}

export function SmoothScrollProvider({children}) {
  const lenisRef = useRef(null)
  const [lenisInstance, setLenisInstance] = useState(null)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return undefined
    const onChange = (event) => setReducedMotion(event.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    if (reducedMotion) {
      if (lenisRef.current) {
        lenisRef.current.destroy()
        lenisRef.current = null
        setLenisInstance(null)
      }
      return undefined
    }

    const lenis = new Lenis({
      lerp: LENIS_CONFIG.lerp,
      wheelMultiplier: LENIS_CONFIG.wheelMultiplier,
      smoothWheel: LENIS_CONFIG.smoothWheel,
      syncTouch: LENIS_CONFIG.syncTouch,
    })

    lenisRef.current = lenis
    setLenisInstance(lenis)

    const handleLenisScroll = () => ScrollTrigger.update()
    lenis.on('scroll', handleLenisScroll)

    const onTick = (time) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(onTick)
    gsap.ticker.lagSmoothing(0)

    return () => {
      lenis.off('scroll', handleLenisScroll)
      gsap.ticker.remove(onTick)
      lenis.destroy()
      lenisRef.current = null
      setLenisInstance(null)
    }
  }, [reducedMotion])

  const scrollTo = useCallback((target, options = {}) => {
    const lenis = lenisRef.current
    if (lenis && !reducedMotion) {
      lenis.scrollTo(target, {duration: 1.05, ...options})
      return
    }
    if (typeof target === 'number') {
      window.scrollTo({top: target, behavior: 'auto'})
    } else {
      const node = typeof target === 'string' ? document.querySelector(target) : target
      if (node) window.scrollTo({top: window.scrollY + node.getBoundingClientRect().top + (options.offset || 0), behavior: 'auto'})
    }
  }, [reducedMotion])

  const stopScroll = useCallback(() => {
    lenisRef.current?.stop()
  }, [])

  const startScroll = useCallback(() => {
    lenisRef.current?.start()
  }, [])

  const refreshScroll = useCallback(() => {
    lenisRef.current?.resize()
    ScrollTrigger.refresh()
  }, [])

  const value = useMemo(
    () => ({
      lenis: lenisInstance,
      reducedMotion,
      scrollTo,
      stopScroll,
      startScroll,
      refreshScroll,
    }),
    [lenisInstance, reducedMotion, scrollTo, stopScroll, startScroll, refreshScroll]
  )

  return <SmoothScrollContext.Provider value={value}>{children}</SmoothScrollContext.Provider>
}
