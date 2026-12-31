'use client'

// Daily Challenge Archive: replay any past Daily Challenge (paid, one-time unlock).
// Today's Daily stays free; archive runs never go to the leaderboard.
import { useState, useEffect } from 'react';
import styles from './Archive.module.css';
import { isUnlocked, startCheckout, handleReturn, restorePurchase, track, priceLabel } from '@/lib/unlock';
import { track as trackEvent, EVENTS } from '@/lib/track';

const SITE = '82-0';
const PRODUCT = 'archive';
export const ARCHIVE_START = '2026-06-06'; // first Daily Challenge

const EN = {
  title: 'Daily Challenge Archive',
  lockedLead: 'Play {n} past Daily Challenges, one for every day since June 6, 2026.',
  f1: 'Every past day, same spins as everyone got that day',
  f2: 'Replay any day as often as you like',
  f3: 'Practice runs, kept off the leaderboard',
  buy: 'Unlock All Challenges · {price}',
  once: 'One-time payment. No subscription.',
  restoreQ: 'Already paid on another device?',
  restorePh: 'Payment email',
  restoreBtn: 'Restore',
  restoreFail: 'No purchase found for that email.',
  opening: 'Opening secure checkout…',
  error: 'Something went wrong. Please try again.',
  granted: 'Unlocked. Thanks for supporting 82-0 Challenge!',
  failed: 'We could not confirm the payment yet. Try Restore with your payment email in a minute.',
  pick: 'Pick a day',
  play: 'Play this day',
  random: 'Random day',
  unlockedLead: '{n} past Daily Challenges. Archive runs do not count on the leaderboard.',
  playing: 'Archive · {date}',
};

function fmt(s, v) { return Object.entries(v || {}).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, x), s || ''); }

function addDays(key, n) {
  const d = new Date(key + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function yesterdayKey() { return addDays(new Date().toISOString().slice(0, 10), -1); }
export function archiveCount() {
  return Math.max(0, Math.round((Date.parse(yesterdayKey()) - Date.parse(ARCHIVE_START)) / 86400000) + 1);
}
export function validArchiveDay(key) {
  return /^\d{4}-\d{2}-\d{2}$/.test(key || '') && key >= ARCHIVE_START && key <= yesterdayKey();
}

export default function ArchivePanel({ t, onPlay, current }) {
  const s = { ...EN, ...(t || {}) };
  const [unlocked, setUnlocked] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [day, setDay] = useState(current || yesterdayKey());
  const n = archiveCount();

  useEffect(() => {
    setUnlocked(isUnlocked(SITE, PRODUCT));
    let alive = true;
    handleReturn(SITE, PRODUCT).then(r => {
      if (!alive) return;
      if (r === 'granted') { setUnlocked(true); setMsg(s.granted); }
      else if (r === 'failed') setMsg(s.failed);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!unlocked) {
      track('unlock_view', { site: SITE, product: PRODUCT });
      trackEvent(EVENTS.PAYWALL_VIEW, { game: 'nba', product: PRODUCT });
    }
  }, [unlocked]);

  const buy = async () => {
    track('unlock_click', { site: SITE, product: PRODUCT });
    trackEvent(EVENTS.PAYWALL_CLICK, { game: 'nba', product: PRODUCT });
    setBusy(true); setMsg(s.opening);
    try { await startCheckout(SITE, PRODUCT); }
    catch { setBusy(false); setMsg(s.error); }
  };
  const restore = async (ev) => {
    ev.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try {
      const ok = await restorePurchase(SITE, PRODUCT, email.trim());
      if (ok) { setUnlocked(true); setMsg(s.granted); } else setMsg(s.restoreFail);
    } catch { setMsg(s.error); }
    setBusy(false);
  };
  const randomDay = () => {
    const k = addDays(ARCHIVE_START, Math.floor(Math.random() * n));
    setDay(k);
    onPlay(k);
  };

  if (!unlocked) {
    return (
      <div className={styles.box}>
        <div className={styles.head}><span className={styles.lock} aria-hidden="true" />{s.title}</div>
        <p className={styles.lead}>{fmt(s.lockedLead, { n })}</p>
        <ul className={styles.list}>
          <li>{s.f1}</li><li>{s.f2}</li><li>{s.f3}</li>
        </ul>
        <button className={styles.buy} onClick={buy} disabled={busy}>{fmt(s.buy, { price: priceLabel(SITE, PRODUCT) })}</button>
        <p className={styles.small}>{s.once}</p>
        {msg && <p className={styles.msg} role="status">{msg}</p>}
        <details className={styles.restore}>
          <summary>{s.restoreQ}</summary>
          <form onSubmit={restore} className={styles.restoreForm}>
            <input type="email" required value={email} placeholder={s.restorePh} onChange={e => setEmail(e.target.value)} className={styles.input} />
            <button type="submit" disabled={busy} className={styles.ghost}>{s.restoreBtn}</button>
          </form>
        </details>
      </div>
    );
  }

  return (
    <div className={styles.box}>
      <div className={styles.head}>{s.title}</div>
      <p className={styles.lead}>{fmt(s.unlockedLead, { n })}</p>
      {msg && <p className={styles.msg} role="status">{msg}</p>}
      <div className={styles.pickRow}>
        <label className={styles.pickLabel}>
          {s.pick}
          <input type="date" className={styles.input} min={ARCHIVE_START} max={yesterdayKey()} value={day}
            onChange={e => setDay(e.target.value)} />
        </label>
        <button className={styles.buy} onClick={() => validArchiveDay(day) && onPlay(day)} disabled={!validArchiveDay(day)}>{s.play}</button>
        <button className={styles.ghost} onClick={randomDay}>{s.random}</button>
      </div>
    </div>
  );
}
