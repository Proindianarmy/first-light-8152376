import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Stage } from '../engine/stage';
import { sky } from '../engine/util';
import { SoundFX } from '../lib/audio';
import { useCountdown, pad, localEquivalent, TIMEZONE, type CountdownState } from '../lib/countdown';
import { loadWish, saveWish, clearWish, copyText, shareLink, MAX_WISH, type Wish } from '../lib/wish';
import { buildScroll, scrollToProgress, SCENES } from './choreography';
import './site.css';

gsap.registerPlugin(useGSAP, ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true });
const Hl = ({ text }: { text: string }) => <>{text.split(' ').map((w, i) => <span key={i}><span className="wm"><span className="w">{w}</span></span>{' '}</span>)}</>;
const PROMPTS = ['More courage to begin', 'Time with the people I love', 'A project I finally finish', 'Quiet, unhurried mornings'];
const CREDITS = [['Fireworks', 'Robert So'], ['Fireworks (layer)', 'jobzky'], ['Sunrise', 'Simon Rizzi'], ['Night skyline', 'eeeat'], ['Milky Way', 'gammel'], ['Dawn mist', 'Julien Goettelmann'], ['Golden ridges', 'Zetong Li']];

function Countdown({ st, mini = false }: { st: CountdownState; mini?: boolean }) {
  if (st.phase !== 'counting') return <p className={'cd-after' + (mini ? ' mini' : '')}>{st.phase === 'midnight' ? 'It has just turned midnight in India.' : `2027 has begun · day ${st.daysSince} of a new chapter`}</p>;
  const cells: [string, number][] = [['Days', st.d], ['Hours', st.h], ['Minutes', st.m], ['Seconds', st.s]];
  return (
    <div className={'cd' + (mini ? ' mini' : '')} role="timer" aria-label={`${st.d} days, ${st.h} hours, ${st.m} minutes until 2027`}>
      {cells.map(([l, v]) => <div className="cd-c" key={l}><span className="cd-n" aria-hidden="true">{pad(v)}</span><span className="cd-l">{l}</span></div>)}
    </div>
  );
}

export default function Experience() {
  const root = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage | null>(null); const [ready, setReady] = useState(false); const [slow, setSlow] = useState(false);
  const [cleared, setCleared] = useState(false); const clearedRef = useRef(false); const progRef = useRef(0); const [wait, setWait] = useState(false); const waitRef = useRef(false); const [scene, setScene] = useState(0); const [sound, setSound] = useState(false); const [toast, setToast] = useState(''); const fx = useRef(new SoundFX());
  const [wish, setWish] = useState<Wish | null>(() => loadWish()); const [draft, setDraft] = useState(''); const [sealing, setSealing] = useState(false);
  const flash = useCallback((m: string) => { setToast(m); window.setTimeout(() => setToast(''), 2600); }, []);
  const cd = useCountdown(() => { stage?.finale(); fx.current.boom(); flash('It is 2027.'); });

  useEffect(() => { // heavy 3D module is code-split; the dark hero is already on screen
    let s: Stage | null = null, dead = false; const t = setTimeout(() => setSlow(true), 700);
    let tick: (() => void) | null = null, idle = 0;
    import('../engine/stage').then(({ Stage }) => {
      if (dead) return; const st = (s = new Stage(cv.current!, undefined, true)); if (import.meta.env.DEV) (window as unknown as { __fl: unknown }).__fl = { stage: st, ST: ScrollTrigger, fx: fx.current };
      tick = () => st.frame(performance.now()); gsap.ticker.add(tick); // one render loop for the whole page (shared with ScrollTrigger)
      setStage(st); st.ready.then(() => { if (!dead) { setReady(true); clearTimeout(t); idle = window.setTimeout(() => void st.preload('midnight'), 7000); } });
    });
    return () => { dead = true; clearTimeout(t); clearTimeout(idle); if (tick) gsap.ticker.remove(tick); s?.dispose(); };
  }, []);

  useGSAP(() => {
    if (!stage || !root.current) return; const el = root.current; let last = -1;
    const mm = gsap.matchMedia();
    mm.add({ all: '(min-width: 1px)', mobile: '(max-width: 820px)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
      const { mobile, reduce } = ctx.conditions as { mobile: boolean; reduce: boolean };
      el.style.setProperty('--track', mobile ? '880svh' : '1280svh');
      buildScroll({ root: el, stage, mobile, reduce, fx: fx.current, onProgress: (p) => {
        el.style.setProperty('--p', String(p)); fx.current.progress(p); const end = p > 0.975 ? '1' : '0'; if (el.dataset.end !== end) el.dataset.end = end;
        const pc = p * 100; progRef.current = pc; if ((pc < 50 || pc > 76) && clearedRef.current) { gsap.killTweensOf(sky); sky.clear = 0; clearedRef.current = false; stage.fw.flush(); setCleared(false); }
        if (pc > 8) void stage.preload('midnight'); if (pc > 38) void stage.preload('dawn');
        const lacking = (pc >= 48 && !stage.loaded.midnight) || (pc >= 66 && !stage.loaded.dawn); if (lacking !== waitRef.current) { waitRef.current = lacking; setWait(lacking); if (lacking) void Promise.all([stage.preload('midnight'), pc >= 66 ? stage.preload('dawn') : null]).then(() => { waitRef.current = false; setWait(false); }); }
        let i = 0; SCENES.forEach((sc, k) => { if (pc >= sc.at - 0.5) i = k; }); if (i !== last) { last = i; setScene(i); }
      } });
      requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => mm.revert();
  }, { scope: root, dependencies: [stage], revertOnUpdate: true });

  const toggleSound = async () => { const on = await fx.current.set(!sound); setSound(on); flash(on ? 'Sound on' : 'Sound off'); };
  const seal = () => {
    const text = draft.trim(); if (!text || sealing) return; setSealing(true); const w = saveWish(text);
    const done = () => { setWish(w); setSealing(false); stage?.sealBurst(); fx.current.chime(); requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('.sealed .chip')?.focus({ preventScroll: true })); };
    const card = root.current!.querySelector('.wish-form'), env = root.current!.querySelector('.env');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
    // Wall-clock safety net: on a very slow device GSAP's lag smoothing can stretch the animation; sealing must still complete.
    let fin = false; const finish = () => { if (fin) return; fin = true; clearTimeout(guard); done(); }; const guard = window.setTimeout(finish, 4200);
    gsap.timeline({ onComplete: finish }).to(card, { autoAlpha: 0, y: -20, scale: 0.96, duration: 0.5, ease: 'power2.in' })
      .set(env, { display: 'block' }).fromTo('.env .paper', { y: -90, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: 'power3.out' })
      .fromTo('.env .flap', { rotateX: 180 }, { rotateX: 0, duration: 0.7, ease: 'power2.inOut' }, '+=0.1').fromTo('.env .seal', { scale: 0 }, { scale: 1, duration: 0.6, ease: 'back.out(2.4)' });
  };
  const again = () => { clearWish(); setWish(null); setDraft(''); gsap.set('.wish-form', { clearProps: 'all' }); gsap.set('.env', { display: 'none' }); requestAnimationFrame(() => document.getElementById('wish-input')?.focus({ preventScroll: true })); };
  /** Clear the fireworks: smooth dissolve (particles drift apart and fade, firework photographs and flash fade) back to the clean midnight sky. */
  const clearSky = useCallback(() => {
    if (clearedRef.current || !stage) return; clearedRef.current = true; setCleared(true); gsap.killTweensOf(sky);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { sky.clear = 1; stage.fw.flush(); return; }
    gsap.to(sky, { clear: 1, duration: 2.2, ease: 'power2.inOut', onComplete: () => stage.fw.flush() });
  }, [stage]);
  /** Separate, intentional launch control: relights the sky with a fresh seeded volley. */
  const lightSky = useCallback(() => {
    if (!stage) return; gsap.killTweensOf(sky); clearedRef.current = false; setCleared(false); stage.fw.flush();
    gsap.to(sky, { clear: 0, duration: 0.6, ease: 'power1.out' }); stage.finale(); fx.current.boom();
  }, [stage]);
  const onSkyClick = () => { const pc = progRef.current; if (pc >= 54 && pc <= 72) clearSky(); };
  const doCopy = async (t: string) => flash((await copyText(t)) ? 'Copied to clipboard' : 'Could not copy');
  const doShare = async () => { const r = await shareLink('THE FIRST LIGHT — 2027. A new chapter. A thousand possibilities.'); flash(r === 'copied' ? 'Link copied' : r === 'shared' ? 'Shared' : r === 'failed' ? 'Could not share' : ''); };
  const restart = () => { gsap.killTweensOf(window); scrollToProgress(0); fx.current.restart(); };
  const sceneBtn = (at: number) => scrollToProgress(at + 0.6);
  const mid = cd.phase !== 'counting';

  return (
    <div ref={root} className="fl" data-ready={ready}>
      <a className="skip" href="#wish-input" onClick={(e) => { e.preventDefault(); scrollToProgress(33); setTimeout(() => document.getElementById('wish-input')?.focus(), 900); }}>Skip to your wish</a>
      <canvas ref={cv} className="fl-canvas" aria-hidden="true" onClick={onSkyClick} />
      <div className="fl-scrim" aria-hidden="true" />
      {((slow && !ready) || wait) && <p className="fl-loading" role="status">Preparing the sky…</p>}

      <header className="nav">
        <button className="brand" onClick={() => scrollToProgress(0)} aria-label="THE FIRST LIGHT 2027, back to the start">THE FIRST LIGHT <i>2027</i></button>
        <nav className="ticks" aria-label="Journey progress">
          <div className="bar" aria-hidden="true"><i /></div>
          {SCENES.map((s, k) => <button key={s.id} className={k === scene ? 'on' : ''} aria-label={s.label} aria-current={k === scene ? 'step' : undefined} onClick={() => sceneBtn(s.at)} style={{ left: `${s.at}%` }} />)}
        </nav>
        <div className="tools">
          {scene >= 3 && scene < 6 && <button className="chip" onClick={() => { if (clearedRef.current) lightSky(); scrollToProgress(56); }}>Replay<span className="long"> midnight</span></button>}
          <button className="chip snd" aria-pressed={sound} onClick={toggleSound}>Sound<span className="st" aria-hidden="true"> · {sound ? 'on' : 'off'}</span></button>
        </div>
      </header>

      <main className="fl-ui">
        <section className="blk hero" data-s="hero" aria-labelledby="h-hero">
          <p className="kick">{mid ? 'The first light has arrived' : 'Before the first light…'}</p>
          <h1 id="h-hero"><Hl text={cd.phase === 'counting' ? '2026 IS COMING TO AN END.' : 'WELCOME TO 2027.'} /></h1>
          <Countdown st={cd} />
          <p className="tz fx">{cd.phase === 'counting' ? <>until 00:00 IST, 1 January 2027 <span>({TIMEZONE}, UTC+5:30){localEquivalent() ? ` · ${localEquivalent()} for you` : ''}</span></> : 'Midnight, IST · 1 January 2027'}</p>
          <p className="hint fx"><span className="mouse" aria-hidden="true" />{mid ? 'Scroll to relive the midnight moment.' : 'Scroll to begin the journey.'}</p>
        </section>

        <section className="blk moments" data-s="moments" aria-labelledby="h-mom"><h2 id="h-mom"><Hl text="EVERY ENDING HOLDS A BEGINNING." /></h2>
          <p className="sub fx">Before a new chapter begins, there is one final moment.</p><div className="fx"><Countdown st={cd} mini /></div></section>

        <section className="blk capsule" data-s="capsule" aria-labelledby="h-cap">
          <div className="cap-head"><p className="kick fx">The time capsule</p><h2 id="h-cap"><Hl text="WHAT WILL YOU CARRY INTO 2027?" /></h2><p className="sub fx">Every new beginning starts with something worth believing in.</p></div>
          <div className="cap-ui fx">
            {!wish ? (<>
              <form className="wish-form" onSubmit={(e) => { e.preventDefault(); seal(); }}>
                <label htmlFor="wish-input">Write a wish, goal or message for the year ahead</label>
                <textarea id="wish-input" value={draft} maxLength={MAX_WISH} rows={2} placeholder="This year, I want to…" onChange={(e) => setDraft(e.target.value)} aria-describedby="wish-count wish-note" />
                <div className="wish-meta"><span id="wish-count">{draft.length} / {MAX_WISH}</span><span id="wish-note">Stays on this device. Nothing is sent anywhere.</span></div>
                <div className="prompts" role="group" aria-label="Example prompts">{PROMPTS.map((p) => <button type="button" key={p} onClick={() => setDraft(p.length ? `${p}.` : '')}>{p}</button>)}</div>
                <button type="submit" className="cta" disabled={!draft.trim() || sealing}>{sealing ? 'Sealing…' : 'Seal my wish'}</button>
              </form>
              <div className="env" style={{ display: 'none' }} aria-hidden="true"><div className="paper"><span>{draft}</span></div><div className="flap" /><div className="front" /><div className="seal">2027</div></div>
            </>) : (
              <div className="sealed" role="status"><div className="env" style={{ display: 'block' }}><div className="paper"><span>{wish.text}</span></div><div className="flap" style={{ transform: 'rotateX(0)' }} /><div className="front" /><div className="seal">2027</div></div>
                <p className="sub">Sealed. It will be waiting for you at the end of the journey.</p>
                <div className="row"><button className="chip" onClick={() => doCopy(wish.text)}>Copy wish</button><button className="chip" onClick={again}>Write a different wish</button></div></div>
            )}
          </div>
        </section>

        <section className="blk midnight" data-s="midnight" aria-labelledby="h-mid"><h2 id="h-mid" className="huge"><Hl text="HELLO, 2027." /></h2><p className="sub fx sky-hint" id="sky-hint" aria-live="polite">{cleared ? 'The sky is clear.' : 'Tap or click the sky to clear the fireworks.'}</p>
          <div className="fx sky-actions">{cleared ? <button className="chip gold" onClick={lightSky} aria-describedby="sky-hint">Light the fireworks again</button> : <button className="chip" onClick={clearSky} aria-describedby="sky-hint">Clear the sky</button>}</div></section>
        <section className="blk light" data-s="light" aria-labelledby="h-light"><h2 id="h-light" className="huge"><Hl text="THE FIRST LIGHT." /></h2><p className="sub fx">Every sunrise is a reminder that there is always something new ahead.</p></section>
        {['MAKE ROOM FOR GROWTH.', 'FOLLOW WHAT INSPIRES YOU.', 'CREATE SOMETHING EXTRAORDINARY.', 'LET THIS YEAR SURPRISE YOU.'].map((t, i) => <p key={t} className={`blk line l${i + 1}`} data-s={`w${i + 1}`}><Hl text={t} /></p>)}

        <section className="blk close" data-s="close" aria-labelledby="h-close">
          <div className="cl-head"><h2 id="h-close" className="year"><Hl text="2027" /></h2><p className="tag fx">A NEW CHAPTER. A THOUSAND POSSIBILITIES.</p><p className="sub fx">Whatever lies ahead, make it extraordinary.</p></div>
          <div className="cl-ui">          <div className="card fx">{wish ? <><p className="q">“{wish.text}”</p><p className="by">Your sealed wish · {new Date(wish.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</p></> : <><p className="q dim">You haven’t sealed a wish yet.</p><button className="chip" onClick={() => scrollToProgress(33)}>Make a wish</button></>}</div>
          <div className="row fx">{wish && <button className="chip" onClick={() => doCopy(wish.text)}>Copy my wish</button>}<button className="chip gold" onClick={doShare}>Share the experience</button><button className="chip" onClick={restart}>Restart the journey</button></div>
          <details className="credits fx"><summary>Credits &amp; privacy</summary><p>Photography via Pexels: {CREDITS.map(([a, b]) => `${a} — ${b}`).join(' · ')}. Built with Three.js and GSAP. Your wish is stored only in this browser and is never uploaded.</p></details></div>
        </section>
      </main>

      <div className="fl-track" aria-hidden="true" />
      <section className="sr-only" aria-label="The story, in text"><h2>The story, in text</h2><p>2026 is coming to an end. Every ending holds a beginning. Before a new chapter begins, there is one final moment. Write what you will carry into 2027, then seal it. At midnight, 2027 arrives in a burst of golden light, followed by the first sunrise of the year. Make room for growth. Follow what inspires you. Create something extraordinary. Let this year surprise you. A new chapter. A thousand possibilities.</p></section>
      <div className="sr-only" role="status" aria-live="polite">{ready ? `Scene ${scene + 1} of ${SCENES.length}: ${SCENES[scene].label}` : ''}</div>
      <div className="toast" role="status" aria-live="polite">{toast}</div>
      <p className="music-credit"><span className="cr1"><span className="nb">Music: Unfolding Mirrors by Shane Ivers -</span> <a href="https://www.silvermansound.com" target="_blank" rel="noopener noreferrer">https://www.silvermansound.com</a></span><span className="cr2">Licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></span></p>
    </div>
  );
}
