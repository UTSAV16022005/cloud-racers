import {Droplet, LayoutDashboard, Sprout, History, RefreshCw, Plus} from 'lucide-react'
import {LiquidGlass} from './LiquidGlass'

export function RaatLogoMark({className = ''}) {
  return (
    <span className={`rp-logo-mark ${className}`}>
      <Droplet size={22} fill="currentColor" strokeWidth={2} />
    </span>
  )
}

export function AnimatedNavigation({
  remote,
  view,
  activeFieldId,
  onNavigate,
  onRefresh,
  onNewPlan,
  busy,
  overHero,
  navState,
  logoTargetRef,
  introActive,
}) {
  const isLightSurface = !overHero || navState === 'scrolled-light'

  const navClass = [
    'rp-header',
    overHero ? 'rp-header--hero' : 'rp-header--page',
    navState === 'scrolled-dark' ? 'rp-header--dark-glass' : '',
    navState === 'scrolled-light' ? 'rp-header--light-glass' : '',
    introActive ? 'rp-header--intro-hidden' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <header className={navClass}>
      <div className={`shell top ${remote ? 'remote' : ''}`}>
        <div className="brand">
          <span ref={logoTargetRef} className="brand-slot" style={{opacity: introActive ? 0 : 1}}>
            <RaatLogoMark />
          </span>
          <span className="brand-text">Raat Paani</span>
        </div>

        {!remote && (
          <LiquidGlass
            className="rp-lg-nav"
            cornerRadius={14}
            blurPx={16}
            saturation={180}
            displacementScale={24}
            overLight={isLightSurface}
          >
            <nav aria-label="Views">
              {[
                ['Operator', LayoutDashboard],
                ['Farmer', Sprout],
                ['Activity', History],
              ].map(([label, Icon]) => (
                <button
                  key={label}
                  aria-pressed={view === label}
                  onClick={() => onNavigate(label, label === 'Farmer' && activeFieldId ? activeFieldId : null)}
                >
                  <Icon />
                  {label}
                </button>
              ))}
            </nav>
          </LiquidGlass>
        )}

        <div className="tools">
          <LiquidGlass
            className="rp-lg-tool"
            cornerRadius={11}
            blurPx={14}
            saturation={175}
            displacementScale={18}
            overLight={isLightSurface}
          >
            <button title="Refresh plan" aria-label="Refresh plan" disabled={busy} onClick={onRefresh}>
              <RefreshCw className={busy ? 'spin' : ''} />
            </button>
          </LiquidGlass>

          {!remote && (
            <LiquidGlass
              className="rp-lg-tool"
              cornerRadius={11}
              blurPx={14}
              saturation={185}
              displacementScale={20}
              tint="mint"
              overLight={isLightSurface}
            >
              <button className="new" onClick={onNewPlan}>
                <Plus />
                New plan
              </button>
            </LiquidGlass>
          )}
        </div>
      </div>
    </header>
  )
}
