// Pageview (Plausible-compatible) custom events — fleet #10980 / #10956.
// Fire-and-forget: never awaits, never throws, never blocks gameplay.
// Goals to configure in pageview.app: game_start, game_finish, share_click, outbound_click
// (paywall_view / paywall_click reserved for paywalls).
export const EVENTS = {
  GAME_START: 'game_start',
  GAME_FINISH: 'game_finish',
  SHARE_CLICK: 'share_click',
  OUTBOUND_CLICK: 'outbound_click',
  PAYWALL_VIEW: 'paywall_view',
  PAYWALL_CLICK: 'paywall_click',
};

// Queue stub: events fired before the Pageview script loads are replayed by it.
function plausibleFn() {
  if (typeof window === 'undefined') return null;
  window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };
  return window.plausible;
}

export function track(name, props) {
  try {
    const fn = plausibleFn();
    if (!fn || !name) return;
    const p = {};
    if (props) {
      for (const k of Object.keys(props)) {
        const v = props[k];
        if (v === undefined || v === null || v === '') continue;
        p[k] = typeof v === 'number' || typeof v === 'boolean' ? v : String(v).slice(0, 300);
      }
    }
    if (Object.keys(p).length) fn(name, { props: p });
    else fn(name);
  } catch { /* analytics must never break the game */ }
}

// Social share-intent links count as share_click (not outbound_click).
const SHARE_RE = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:twitter\.com\/intent|x\.com\/intent|facebook\.com\/sharer|wa\.me\/|api\.whatsapp\.com\/send|t\.me\/share|telegram\.me\/share|reddit\.com\/submit)/i;

// One document-level listener for clicks on links that leave this site.
let outboundInstalled = false;
export function installOutboundTracking() {
  try {
    if (outboundInstalled || typeof document === 'undefined') return;
    outboundInstalled = true;
    const onClick = (e) => {
      try {
        if (e.type === 'auxclick' && e.button !== 1) return;
        const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!a) return;
        const u = new URL(a.href, location.href);
        if (!/^https?:$/.test(u.protocol) || u.host === location.host) return;
        if (SHARE_RE.test(u.href)) track(EVENTS.SHARE_CLICK, { method: u.host.replace(/^www\./, '') });
        else track(EVENTS.OUTBOUND_CLICK, { url: u.origin + u.pathname, host: u.host });
      } catch { /* ignore */ }
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', onClick, true);
  } catch { /* ignore */ }
}

// For window.open() funnels that are not <a> clicks.
export function trackOutbound(href) {
  try {
    const u = new URL(href, location.href);
    track(EVENTS.OUTBOUND_CLICK, { url: u.origin + u.pathname, host: u.host });
  } catch { /* ignore */ }
}
