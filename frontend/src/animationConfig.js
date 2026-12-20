// Central animation tuning parameters for Raat Paani's intro and moonrise experience.

export const INTRO_CONFIG = {
  sessionKey: 'rp-intro-seen-v1',
  // Total duration ~2.5s across four phases (0-0.35s, 0.35-1.05s, 1.05-1.75s, 1.75-2.5s).
  phase1DarknessEnd: 0.35,
  phase2DropletStart: 0.3,
  phase2DropletDuration: 0.72,
  phase3WordmarkStart: 1.02,
  phase3WordmarkDuration: 0.68,
  phase4TransitionStart: 1.75,
  phase4TransitionDuration: 0.75,
}

export const LENIS_CONFIG = {
  // Subtle natural inertia without floaty lag.
  lerp: 0.1,
  wheelMultiplier: 0.9,
  smoothWheel: true,
  syncTouch: false,
}

export const MOONRISE_CONFIG = {
  // Total track height = 100svh viewport + extra scroll travel for moonrise.
  trackHeightDesktop: '280svh',
  trackHeightMobile: '210svh',
  // Smoothing factor per frame for moonrise interpolation (0.14 - 0.25 feels crisp & responsive).
  scrubSmoothing: 0.18,
  // Moonrise trajectory inside the 1440x900 SVG user space (top rim peeks behind ridge at 0%, rises high by 100%).
  desktop: {
    startX: 965,
    startY: 500,
    midX: 1000,
    midY: 325,
    endX: 1030,
    endY: 190,
  },
  mobile: {
    startX: 1125,
    startY: 460,
    midX: 1100,
    midY: 330,
    endX: 1020,
    endY: 200,
  },
}
