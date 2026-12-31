// Client helper for the game-unlock worker (copy into a site as src/lib/unlock.js).
// Entitlement is stored in localStorage; the worker verifies payment with Stripe.
export const UNLOCK_API = 'https://game-unlock.codaaiteam.workers.dev';

const key = (site, product) => `unlock:${site}:${product}`;

// A/B price test. Must mirror CATALOG prices in the worker; the worker refuses a checkout
// whose shown amount differs, so a stale copy can never charge a different price than shown.
export const PRICES = {
  '82-0': { archive: { a: 499, b: 899 } },
  idolojuego: { rewind: { a: 199, b: 399 } },
  copero: { rewind: { a: 199, b: 399 } },
};
const groupKey = (site, product) => `unlockab:${site}:${product}`;
// Sticky 50/50 group per browser ('a' | 'b').
export function priceGroup(site, product) {
  let g = null;
  try { g = localStorage.getItem(groupKey(site, product)); } catch {}
  if (g !== 'a' && g !== 'b') {
    g = Math.random() < 0.5 ? 'a' : 'b';
    try { localStorage.setItem(groupKey(site, product), g); } catch {}
  }
  return g;
}
export function priceCents(site, product) {
  const t = PRICES[site] && PRICES[site][product];
  return t ? t[priceGroup(site, product)] : 0;
}
export function priceLabel(site, product) {
  return '$' + (priceCents(site, product) / 100).toFixed(2);
}
// Replace {price} in a translated string with this player's price.
export function withPrice(str, site, product) {
  return String(str == null ? '' : str).split('{price}').join(priceLabel(site, product));
}

export function isUnlocked(site, product) {
  try { return !!localStorage.getItem(key(site, product)); } catch { return false; }
}
function grant(site, product, ref) {
  try { localStorage.setItem(key(site, product), JSON.stringify({ ref, at: Date.now() })); } catch {}
  try { window.dispatchEvent(new CustomEvent('unlock:granted', { detail: { site, product } })); } catch {}
}
// Pageview (Plausible-compatible) custom event; harmless if the script is absent.
// Every event carries the price group + price so Pageview can split by group (and country).
export function track(name, props) {
  try {
    const p = Object.assign({}, props || {});
    if (p.site && p.product && PRICES[p.site] && PRICES[p.site][p.product]) {
      p.price_group = priceGroup(p.site, p.product);
      p.price = priceLabel(p.site, p.product);
    }
    if (window.plausible) window.plausible(name, { props: p });
  } catch {}
}

// Send the player to Stripe Checkout. Rejects on error.
export async function startCheckout(site, product) {
  track('unlock_checkout', { site, product });
  const r = await fetch(UNLOCK_API + '/checkout', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ site, product, group: priceGroup(site, product), amount: priceCents(site, product), return_url: location.href }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.url) throw new Error(d.error || 'checkout_failed');
  location.href = d.url;
}

// Call once on page load. If we came back from Stripe, verify and grant.
// Resolves to 'granted' | 'cancelled' | 'failed' | null (nothing to do).
export async function handleReturn(site, product) {
  let u; try { u = new URL(location.href); } catch { return null; }
  const sid = u.searchParams.get('unlock_session'), cancel = u.searchParams.get('unlock_cancel');
  if (!sid && !cancel) return null;
  u.searchParams.delete('unlock_session'); u.searchParams.delete('unlock_cancel');
  try { history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch {}
  if (cancel) { track('unlock_cancel', { site, product }); return 'cancelled'; }
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(`${UNLOCK_API}/claim?site=${encodeURIComponent(site)}&product=${encodeURIComponent(product)}&session_id=${encodeURIComponent(sid)}`);
      const d = await r.json();
      if (d.ok) { grant(site, product, sid); track('unlock_paid', { site, product }); return 'granted'; }
    } catch {}
    await new Promise(res => setTimeout(res, 1500));
  }
  return 'failed';
}

// "Already paid on another device?" — unlocks if this email has a paid purchase.
export async function restorePurchase(site, product, email) {
  const r = await fetch(UNLOCK_API + '/restore', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ site, product, email }),
  });
  const d = await r.json().catch(() => ({}));
  if (d.ok) { grant(site, product, 'restore'); track('unlock_restore', { site, product }); return true; }
  return false;
}
