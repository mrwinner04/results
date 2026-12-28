/*
 * First-party testimonial tracking -> Supabase (project: revstream-tracking).
 * Same design as rs-track.js on the 7-day challenge page, but writes to its own
 * table, public.testimonial_events (see supabase/testimonial_events.sql).
 *
 * The key is the PUBLIC publishable key: it can only INSERT rows.
 * Events are sent only from the live domain; elsewhere they go to console.debug.
 */
const ENDPOINT = 'https://caynjmuowaqmaustlvew.supabase.co/rest/v1/testimonial_events';
const SUPABASE_KEY = 'sb_publishable_Zovg9GomRRAE62rwJmQf9w_XCMarKSf';
const LIVE_HOST = 'results.revstreamconsortium.com';

function read(store, key) { try { return window[store].getItem(key); } catch { return null; } }
function write(store, key, value) { try { window[store].setItem(key, value); } catch { /* storage blocked */ } }
function readJson(store, key) { try { return JSON.parse(read(store, key)); } catch { return null; } }
function cut(value, max) { return value ? String(value).slice(0, max) : null; }

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function getId(store, key) {
  const existing = read(store, key);
  if (/^[0-9a-f-]{36}$/i.test(existing || '')) return existing;
  const id = uuid();
  write(store, key, id);
  return id;
}

// How this session arrived (last touch)
function getLastTouch() {
  const saved = readJson('sessionStorage', 'rs_lt');
  if (saved) return saved;
  const qs = new URLSearchParams(location.search);
  let referrer = null;
  try {
    if (document.referrer && new URL(document.referrer).host !== location.host) referrer = document.referrer;
  } catch { /* malformed referrer */ }
  const touch = {
    utm_source: qs.get('utm_source'), utm_medium: qs.get('utm_medium'),
    utm_campaign: qs.get('utm_campaign'), utm_content: qs.get('utm_content'),
    utm_term: qs.get('utm_term'), fbclid: qs.get('fbclid'),
    referrer, landing_url: location.href,
  };
  write('sessionStorage', 'rs_lt', JSON.stringify(touch));
  return touch;
}

// How this visitor arrived the very first time
function getFirstTouch(lt) {
  const saved = readJson('localStorage', 'rs_ft');
  if (saved) return saved;
  const touch = {
    source: lt.utm_source || (lt.fbclid ? 'facebook' : null),
    medium: lt.utm_medium, campaign: lt.utm_campaign, content: lt.utm_content,
    referrer: lt.referrer, at: new Date().toISOString(),
  };
  write('localStorage', 'rs_ft', JSON.stringify(touch));
  return touch;
}

function getTimezone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return null; } }

const lt = getLastTouch();
const ft = getFirstTouch(lt);
const width = window.innerWidth || 1024;

const context = {
  visitor_id: getId('localStorage', 'rs_vid'),
  session_id: getId('sessionStorage', 'rs_sid'),
  utm_source: cut(lt.utm_source, 200), utm_medium: cut(lt.utm_medium, 200),
  utm_campaign: cut(lt.utm_campaign, 300), utm_content: cut(lt.utm_content, 300),
  utm_term: cut(lt.utm_term, 300), fbclid: cut(lt.fbclid, 500),
  referrer: cut(lt.referrer, 500), landing_url: cut(lt.landing_url, 1000),
  ft_source: cut(ft.source, 200), ft_medium: cut(ft.medium, 200),
  ft_campaign: cut(ft.campaign, 300), ft_content: cut(ft.content, 300),
  ft_referrer: cut(ft.referrer, 500), ft_at: ft.at || null,
  device: width < 768 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop',
  screen_w: width, lang: cut(navigator.language, 20), tz: cut(getTimezone(), 60),
};

let queue = [];
let timer = null;

export function flush() {
  clearTimeout(timer);
  timer = null;
  if (!queue.length) return;
  const batch = queue;
  queue = [];
  fetch(ENDPOINT, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(batch),
  }).catch(() => { /* tracking must never break the page */ });
}

/**
 * event: page_view | card_view | card_click | detail_view | video_play | video_progress | video_watch
 * page:  home | detail
 * value: percent for video_progress, seconds for video_watch
 */
export function track(event, page, testimonial, value = null) {
  const row = {
    ...context, event, page, value,
    slug: testimonial?.slug ?? null,
    name: cut(testimonial?.name, 200),
  };
  if (location.hostname !== LIVE_HOST) {
    console.debug('[track]', event, page, row.slug, value);
    return;
  }
  queue.push(row);
  if (queue.length >= 20) flush();
  else if (!timer) timer = setTimeout(flush, 1500);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
});
window.addEventListener('pagehide', flush);
