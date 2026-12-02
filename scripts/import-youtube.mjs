// Finds house and techno DJ sets on YouTube and keeps those whose uploader (or a top comment)
// published a timestamped tracklist. Writes data/youtube.json, then rebuilds data/index.json.
//
// Needs YOUTUBE_API_KEY. Uses the official YouTube Data API v3 only (no scraping).
// Quota: search costs 100 units, everything else 1 unit; the free daily quota is 10,000.
// Stored data is refreshed within 30 days, and videos that disappear are dropped,
// in line with the YouTube API Services developer policies.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseTracklist, isoMinutes, guessDj } from './lib/parse.mjs';
import { run as buildIndex } from './build-index.mjs';

const KEY = process.env.YOUTUBE_API_KEY;
if (!KEY) { console.error('Set YOUTUBE_API_KEY'); process.exit(1); }
const BUDGET = +(process.env.QUOTA_BUDGET || 6000);
const MIN_TRACKS = 6, MIN_MINUTES = 40, REFRESH_DAYS = 25;
const FILE = new URL('../data/youtube.json', import.meta.url);

const QUERIES = [
  ['techno dj set', 'Techno'], ['techno live set full', 'Techno'], ['hard techno set', 'Techno'],
  ['melodic techno live set', 'Melodic techno'], ['afterhours techno set', 'Techno'],
  ['house dj set', 'House'], ['deep house dj set', 'Deep house'], ['tech house dj set', 'Tech house'],
  ['minimal house set', 'House'], ['boiler room house', 'House'], ['boiler room techno', 'Techno'],
  ['cercle live set', 'Melodic techno'], ['afro house dj set', 'House'], ['progressive house set', 'House'],
];

let used = 0;
async function api(path, params, cost) {
  if (used + cost > BUDGET) throw Object.assign(new Error('budget'), { budget: true });
  used += cost;
  const u = new URL('https://www.googleapis.com/youtube/v3/' + path);
  for (const [k, v] of Object.entries({ ...params, key: KEY })) u.searchParams.set(k, v);
  const r = await fetch(u);
  if (!r.ok) {
    const body = await r.text();
    const err = new Error(`${path} ${r.status}: ${body.replace(/\s+/g, " ").slice(0, 800)}`);
    err.status = r.status;
    throw err;
  }
  return r.json();
}

const load = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : []);
const days = (iso) => (Date.now() - new Date(iso).getTime()) / 864e5;

async function commentTracklist(id) {
  try {
    const r = await api('commentThreads', { part: 'snippet', videoId: id, order: 'relevance', maxResults: 20, textFormat: 'plainText' }, 1);
    let best = [];
    for (const it of r.items || []) {
      const t = parseTracklist(it.snippet.topLevelComment.snippet.textDisplay);
      if (t.length > best.length) best = t;
    }
    return best;
  } catch (e) { if (e.budget) throw e; return []; } // comments disabled etc.
}

async function details(ids) {
  if (!ids.length) return [];
  const r = await api('videos', { part: 'snippet,contentDetails,status', id: ids.join(','), maxResults: 50 }, 1);
  return r.items || [];
}

async function toSet(v, genre) {
  const dur = isoMinutes(v.contentDetails.duration);
  if (dur < MIN_MINUTES || !v.status?.embeddable) return null;
  let tracks = parseTracklist(v.snippet.description);
  if (tracks.length < MIN_TRACKS) {
    const c = await commentTracklist(v.id);
    if (c.length > tracks.length) tracks = c;
  }
  tracks = tracks.filter((t) => t.at < dur);
  if (tracks.length < MIN_TRACKS) return null;
  return {
    url: `https://www.youtube.com/watch?v=${v.id}`, videoId: v.id, src: 'YouTube',
    dj: guessDj(v.snippet.title, v.snippet.channelTitle), title: v.snippet.title, channel: v.snippet.channelTitle,
    date: v.snippet.publishedAt.slice(0, 10), genre, dur, tracks, fetchedAt: new Date().toISOString(),
  };
}

async function main() {
  const sets = load();
  const byId = new Map(sets.map((s) => [s.videoId, s]));
  const state = existsSync(new URL('../data/youtube-state.json', import.meta.url))
    ? JSON.parse(readFileSync(new URL('../data/youtube-state.json', import.meta.url), 'utf8')) : { checked: {}, pages: {} };
  let added = 0, refreshed = 0, dropped = 0;
  try {
    // 1. refresh sets stored more than REFRESH_DAYS ago; drop ones that are gone or no longer embeddable
    const stale = sets.filter((s) => days(s.fetchedAt) > REFRESH_DAYS).map((s) => s.videoId);
    for (let i = 0; i < stale.length; i += 50) {
      const chunk = stale.slice(i, i + 50), got = new Map((await details(chunk)).map((v) => [v.id, v]));
      for (const id of chunk) {
        const v = got.get(id), old = byId.get(id);
        const fresh = v && (await toSet(v, old.genre));
        if (fresh) { byId.set(id, fresh); refreshed++; } else { byId.delete(id); dropped++; }
      }
    }
    // 2. search for new sets, continuing each query where the last run stopped
    for (const [q, genre] of QUERIES) {
      const page = state.pages[q] || '';
      const r = await api('search', { part: 'id', q, type: 'video', videoDuration: 'long', maxResults: 50, order: 'relevance', ...(page ? { pageToken: page } : {}) }, 100);
      state.pages[q] = r.nextPageToken || '';
      const ids = (r.items || []).map((i) => i.id.videoId).filter((id) => id && !byId.has(id) && !state.checked[id]);
      for (const v of await details(ids)) {
        state.checked[v.id] = 1;
        const s = await toSet(v, genre);
        if (s) { byId.set(v.id, s); added++; }
      }
    }
  } catch (e) {
    if (!e.budget) throw e;
    console.log('Stopped at quota budget');
  }
  writeFileSync(FILE, JSON.stringify([...byId.values()], null, 0));
  writeFileSync(new URL('../data/youtube-state.json', import.meta.url), JSON.stringify(state));
  console.log(`YouTube: +${added} new, ${refreshed} refreshed, ${dropped} dropped, ${byId.size} total, ~${used} quota units`);
  buildIndex();
}

main().catch((e) => { console.error(e.message); process.exit(1); });
