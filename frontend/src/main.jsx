import {useState, useEffect, useCallback, useLayoutEffect, useRef} from 'react'
import {createRoot} from 'react-dom/client'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {
  History,
  Clock3,
  Zap,
  TriangleAlert,
  WifiOff,
  CloudCheck,
  CircleHelp,
  Timer,
  ArrowUpRight,
  Database,
  Sprout,
  Share2,
  ArrowUp,
} from 'lucide-react'
import * as api from './client'
import {clock, seed, remote, service} from './client'
import {Timeline, Fields, Log, Editor, Outlook, current} from './schedule'
import {Farmer, Invite} from './turns'
import {SmoothScrollProvider, useSmoothScroll} from './components/SmoothScrollProvider'
import {AnimatedNavigation} from './components/AnimatedNavigation'
import {LogoIntro, shouldPlayIntro} from './components/LogoIntro'
import {HeroSection, TurnActions} from './components/HeroSection'

function Modal({title, close, children}) {
  const ref = useRef()
  const {stopScroll, startScroll} = useSmoothScroll()

  useEffect(() => {
    const el = ref.current
    stopScroll()
    el.showModal()
    return () => {
      el.close()
      startScroll()
    }
  }, [startScroll, stopScroll])

  return (
    <dialog ref={ref} aria-label={title} onCancel={close} className="modal" data-lenis-prevent>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      {children}
    </dialog>
  )
}

function AppShell() {
  const [run, setRun] = useState(remote ? null : api.sample)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [view, setView] = useState(remote ? 'Farmer' : 'Operator')
  const [field, setField] = useState('C')
  const [dialog, open] = useState('')
  const [delay, changeDelay] = useState(45)
  const [minutes, setMinutes] = useState(1)
  const [introActive, setIntroActive] = useState(() => !remote && shouldPlayIntro())
  const finishIntro = useCallback(() => {
    setIntroActive(false)
    requestAnimationFrame(() => ScrollTrigger.refresh())
  }, [])
  const [navState, setNavState] = useState('top')

  const lock = useRef(false)
  const epoch = useRef(0)
  const complete = useRef(false)
  const navLogoRef = useRef(null)
  const dashboardRef = useRef(null)
  const {scrollTo, refreshScroll, reducedMotion} = useSmoothScroll()

  const receive = (state) => {
    complete.current = state.status === 'CLOSED'
    setRun((old) => (old && old.run_id === state.run_id && old.version > state.version ? old : state))
    setStale(false)
  }

  async function task(fn) {
    if (lock.current) return false
    lock.current = true
    epoch.current++
    setBusy(true)
    setError('')
    try {
      const state = await fn()
      if (state) receive(state)
      return true
    } catch (e) {
      if (e.current) receive(e.current)
      else if (!e.code || [401, 403, 410].includes(e.code)) setStale(true)
      setError(e.message)
      return false
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const refresh = () => task(api.read)

  useEffect(() => {
    refresh()
    let polling = false
    async function sync() {
      if (lock.current || polling || !api.hasSession() || document.hidden || complete.current) return
      const tag = epoch.current
      polling = true
      try {
        const next = await api.read()
        if (tag === epoch.current) {
          receive(next)
          setError('')
        }
      } catch (e) {
        if (tag === epoch.current) {
          setError(e.message)
          setStale(true)
        }
      } finally {
        polling = false
      }
    }
    function offline() {
      setStale(true)
      setError('Offline. The last saved plan may have changed. Refresh before acting.')
    }
    const timer = setInterval(sync, 10000)
    const events = {focus: sync, online: sync, offline, visibilitychange: sync}
    for (const [k, fn] of Object.entries(events)) window.addEventListener(k, fn)
    return () => {
      clearInterval(timer)
      for (const [k, fn] of Object.entries(events)) window.removeEventListener(k, fn)
    }
  }, [])

  const showOperatorHero = !remote && view === 'Operator' && !!run

  // Monitor scroll to transition transparent hero navigation into dark/light bar
  useEffect(() => {
    if (!showOperatorHero) {
      setNavState('top')
      return undefined
    }
    const onScroll = () => {
      const dashTop = dashboardRef.current?.getBoundingClientRect().top ?? 9999
      if (dashTop <= (document.querySelector('.rp-header')?.offsetHeight || 78) + 12) {
        setNavState('scrolled-light')
      } else if (window.scrollY > 36) {
        setNavState('scrolled-dark')
      } else {
        setNavState('top')
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, {passive: true})
    return () => window.removeEventListener('scroll', onScroll)
  }, [showOperatorHero])

  // Refresh ScrollTrigger when view or run status changes height
  useEffect(() => {
    const id = requestAnimationFrame(() => refreshScroll())
    return () => cancelAnimationFrame(id)
  }, [view, run?.status, run?.version, refreshScroll])

  // Subtle reveal animation for dashboard cards entering after the moonrise pin
  useLayoutEffect(() => {
    if (!showOperatorHero || !dashboardRef.current || reducedMotion) return undefined
    const ctx = gsap.context(() => {
      const blocks = dashboardRef.current.querySelectorAll('.rp-dash-reveal')
      blocks.forEach((el) => {
        gsap.fromTo(
          el,
          {opacity: 0.15, y: 20},
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: el,
              start: 'top 92%',
              once: true,
            },
          }
        )
      })
    }, dashboardRef)
    return () => ctx.revert()
  }, [showOperatorHero, reducedMotion, run?.run_id])

  function go(tab, nextField = null) {
    if (nextField) setField(nextField)
    setView(tab)
    open('')
    scrollTo(0, {immediate: true})
  }

  function select(id) {
    setField(id)
    go('Farmer')
  }

  async function ensure() {
    if (api.hasSession()) return run
    const state = await api.create()
    receive(state)
    return state
  }

  async function invite(id) {
    if (!api.hasSession() && !(await task(ensure))) return
    setField(id)
    open('Share field ' + id)
  }

  async function create(input) {
    if (await task(() => api.create(input))) {
      changeDelay(45)
      go('Operator')
    }
  }

  async function act(kind, params = {}, id) {
    if (await task(async () => api.send(await ensure(), kind, params, id))) {
      open('')
      if (kind === 'POWER_OFF') changeDelay(Math.min(45, 180 - run.at_min))
    } else {
      open('')
    }
  }

  async function shortcut() {
    await task(async () => {
      let next = await api.send(await ensure(), 'APPROVE')
      receive(next)
      next = await api.send(next, 'PROGRESS', {field_id: 'A', done_min: 45, at_min: 45})
      receive(next)
      changeDelay(45)
      return api.send(next, 'POWER_OFF')
    })
  }

  function record(n) {
    const f = run.fields.find((x) => x.id === turn.field_id)
    act('PROGRESS', {field_id: f.id, done_min: f.done_min + n, at_min: run.at_min + n})
  }

  const paused = run?.status === 'PAUSED'
  const closed = run?.status === 'CLOSED'
  const proposed = run?.status === 'PROPOSED'
  const turn = run && !remote ? current(run) : null
  const left = turn ? turn.end_min - run.at_min : 0
  const id = turn?.field_id
  const v = run?.version
  const finished = run?.metrics?.confirmed
  const approved = run?.status === 'APPROVED' && turn
  const receipt = approved && run.acknowledgements[id]
  const standard =
    v === 1 &&
    !remote &&
    run.fields.every((f, i) => ['id', 'need_min', 'due_min', 'priority'].every((k) => f[k] === seed.fields[i][k]))
  const revised = run?.outages?.length > 0
  const ready = !busy && !stale

  const turnActions = showOperatorHero && (
    <TurnActions
      {...{run, proposed, revised, approved, standard, ready, id, left, paused, closed}}
      onApprove={() => act('APPROVE')}
      onShortcut={shortcut}
      onFinishTurn={() => record(left)}
      onPowerOff={() => act('POWER_OFF')}
      onNewPlan={() => open('New plan')}
      onActivity={() => go('Activity')}
    />
  )

  const skipToDashboard = useCallback(() => {
    if (dashboardRef.current) {
      const header = document.querySelector('.rp-header')
      scrollTo(dashboardRef.current, {offset: -(header?.offsetHeight || 0)})
    }
  }, [scrollTo])

  // Bring the restart choices into view after a cut, including on a paused reload.
  useEffect(() => {
    if (!paused || !showOperatorHero || introActive) return
    const frame = requestAnimationFrame(skipToDashboard)
    return () => cancelAnimationFrame(frame)
  }, [paused, showOperatorHero, introActive, skipToDashboard])

  return (
    <>
      <LogoIntro
        active={introActive && !remote}
        navLogoRef={navLogoRef}
        onComplete={finishIntro}
      />

      <AnimatedNavigation
        remote={remote}
        view={view}
        activeFieldId={id}
        onNavigate={(label, fid) => go(label, fid)}
        onRefresh={refresh}
        onNewPlan={() => open('New plan')}
        busy={busy}
        overHero={showOperatorHero}
        navState={navState}
        logoTargetRef={navLogoRef}
        introActive={introActive && !remote}
      />

      {showOperatorHero && (
        <HeroSection
          run={run}
          turn={turn}
          left={left}
          id={id}
          paused={paused}
          closed={closed}
          proposed={proposed}
          approved={approved}
          receipt={receipt}
          revised={revised}
          finished={finished}
          stale={stale}
          introDone={!introActive}
          actions={turnActions}
          onSkipToDashboard={skipToDashboard}
        />
      )}

      {showOperatorHero && <div className="rp-transition-band" aria-hidden="true" />}

      <main className={`shell ${showOperatorHero ? 'rp-main--after-hero' : ''}`} id="dashboard-content" ref={dashboardRef}>
        <div className="row heading">
          <div>
            <div className="eyebrow">17 December · Winter simulation</div>
            <h1>{view === 'Operator' ? 'Pump schedule' : view === 'Farmer' ? 'Your pump turn' : 'Run history'}</h1>
          </div>
          <div className="date">
            <Clock3 />
            {run ? clock(run.at_min) : '—'} IST
            <span />
            <strong className={stale ? 'offline' : ''}>
              {stale ? <WifiOff /> : <CloudCheck />}
              {stale ? 'Offline' : run?.expires_at ? service : 'Preview'}
            </strong>
          </div>
        </div>

        {error && (
          <div role="alert" className="notice">
            <TriangleAlert />
            {error}
            <button onClick={refresh}>Retry</button>
            {!remote && <button onClick={() => create(seed)}>New run</button>}
          </div>
        )}

        {!run ? (
          !error && <p>Checking your turn…</p>
        ) : view === 'Farmer' ? (
          <Farmer
            run={run}
            field={field}
            select={select}
            act={act}
            busy={!ready}
            error={stale}
            refresh={refresh}
            invite={invite}
            back={() => go('Operator')}
          />
        ) : view === 'Activity' ? (
          <Log run={run} />
        ) : (
          <>
            {!paused && (
              <section className="rp-turn-bar" aria-label="Pump controls">
                <div>
                  <h2>{closed ? finished.completed + ' of 4 complete' : proposed ? (revised ? 'Revision needs approval' : 'Plan needs approval') : 'Active turn'}</h2>
                  <p>{closed ? finished.points + ' points · ' + run.deferred.length + ' deferred'
                    : 'Field ' + id + ' · ' + clock(turn.start_min) + ' – ' + clock(turn.end_min) + ' IST · ' + left + ' min remaining'}</p>
                </div>
                <div className="actions">{turnActions}</div>
              </section>
            )}
            {standard && (
              <div className="guide rp-dash-reveal">
                <Zap />
                <span>
                  <b>Who still gets a turn if power fails?</b> Choose “Try outage” to finish A, cut power at 20:45 and
                  explore different restart times.
                </span>
              </div>
            )}
            {approved && (
              <div className="guide receipt rp-dash-reveal">
                <Sprout />
                <div>
                  <b>
                    Field {id} · {receipt ? 'Confirmed' : 'Awaiting confirmation'}
                  </b>
                  <span>{receipt ? 'Receipt received. Record work separately.' : 'Open this turn on another phone.'}</span>
                </div>
                <div className="controls">
                  <button onClick={() => invite(id)} disabled={!ready}>
                    <Share2 />
                    Share turn
                  </button>
                  <button onClick={() => select(id)}>
                    Farmer view <ArrowUpRight />
                  </button>
                  {left > 1 && (
                    <button
                      disabled={!ready}
                      onClick={() => {
                        setMinutes(Math.min(left - 1, 15))
                        open('Record partial work')
                      }}
                    >
                      <Timer />
                      Partial work
                    </button>
                  )}
                </div>
              </div>
            )}
            {paused && (
              <div className="rp-dash-reveal">
                <div className="rp-paused-summary">
                  <strong>Power is off</strong>
                  <span>{run.fields.reduce((sum, f) => sum + f.done_min, 0)} confirmed minutes preserved</span>
                </div>
                <Outlook
                  run={run}
                  delay={Math.min(delay, 180 - run.at_min)}
                  setDelay={changeDelay}
                  busy={!ready}
                  restore={() => act('POWER_ON', {at_min: run.at_min + Math.min(delay, 180 - run.at_min)})}
                />
              </div>
            )}
            <div className="rp-dash-reveal">
              <Timeline key={run.run_id + run.status} run={run} select={select} />
            </div>
            <div className="rp-dash-reveal">
              <Fields run={run} select={select} invite={invite} edit={() => open('Edit requests')} />
            </div>
          </>
        )}

        {run && (
          <footer>
            <span>
              <Database />
              {run.expires_at ? service + ' · v' + run.version : 'Example plan'}
            </span>
            <span>Fictional fields · No pump control</span>
            <div className="rp-footer-actions">
              {showOperatorHero && (
                <button type="button" onClick={() => scrollTo(0)}>
                  <ArrowUp />
                  Replay moonrise
                </button>
              )}
              <button onClick={() => open('About this simulation')}>
                <CircleHelp />
                How it works
              </button>
            </div>
          </footer>
        )}
      </main>

      {dialog && (
        <Modal title={dialog} close={() => open('')}>
          {dialog.startsWith('Share') ? (
            <Invite field={field} />
          ) : dialog === 'Record partial work' ? (
            <form
              className="edit"
              onSubmit={(e) => {
                e.preventDefault()
                record(minutes)
              }}
            >
              <p>
                Confirm time spent on field {id}. This advances the clock by the same amount. You can cut power after
                saving.
              </p>
              <label>
                Minutes completed
                <input
                  type="number"
                  min="1"
                  max={left - 1}
                  required
                  value={minutes || ''}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                />
              </label>
              <button className="primary full" disabled={!ready || !turn}>
                Save through {clock(run.at_min + minutes)}
              </button>
            </form>
          ) : dialog === 'About this simulation' ? (
            <div className="explain">
              <p>
                Four fields share one pump from 20:00 to 23:00 IST. The weather and clock are simulated. No hardware is
                connected.
              </p>
              <p>
                The scheduler checks every feasible order. It maximises the priority of completed turns, then the number
                of fields served, past misses, deadline and field ID. Points are coordinator choices, not measured crop
                outcomes.
              </p>
              <p>Power off retires all open turns. Move the restoration slider to preview a new plan before approving it.</p>
              <p>
                Sessions expire in 24 hours. Anyone with a field link can acknowledge that field only. Use fictional data.
              </p>
            </div>
          ) : (
            <Editor run={dialog === 'New plan' ? seed : run} save={create} seed={seed} busy={busy} />
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </>
  )
}

function App() {
  return (
    <SmoothScrollProvider>
      <AppShell />
    </SmoothScrollProvider>
  )
}

createRoot(document.getElementById('root')).render(<App />)
