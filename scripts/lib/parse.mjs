// Tracklist and title parsing shared by the importers.

const TS = String.raw`(?:\d{1,2}:)?\d{1,2}:\d{2}`;
// "00:00 Artist - Title", "1. 00:00 Artist - Title", "[00:00] Artist – Title", "00:00 - Artist - Title"
const LEAD = new RegExp(String.raw`^\s*(?:\d{1,3}[.)]\s*)?[\[(]?(${TS})[\])]?\s*[-–—|:.]?\s*(.+)$`);
// "Artist - Title 00:00" / "Artist - Title [00:00]"
const TRAIL = new RegExp(String.raw`^\s*(?:\d{1,3}[.)]\s*)?(.+?)\s*[\[(]?(${TS})[\])]?\s*$`);
const SEP = /\s+[-–—]\s+/;
const UNKNOWN = /^(id|\?+|unknown|unreleased id|tba)$/i;

export const toMinutes = (ts) => {
  const p = ts.split(':').map(Number);
  return p.length === 3 ? p[0] * 60 + p[1] + p[2] / 60 : p[0] + p[1] / 60;
};

export function cleanPart(s) {
  return s
    .replace(/\[[^\]]*\]/g, '')            // [Label]
    .replace(/\((original|extended)( mix)?\)/gi, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_~]+/g, '')
    .replace(/^\s*(?:=|\+|>|w\/|vs\.?|&)\s*/i, '')   // blend markers: "= Artist", "w/ Artist"
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-–—:|.\s]+|[-–—:|.\s]+$/g, '');
}

function splitTrack(rest) {
  const parts = rest.split(SEP);
  if (parts.length < 2) return null;
  const artist = cleanPart(parts[0]);
  const title = cleanPart(parts.slice(1).join(' - '));
  if (!artist || !title) return null;
  if (UNKNOWN.test(artist) && UNKNOWN.test(title)) return { artist: 'ID', title: 'ID' }; // unidentified, kept for running order
  if (artist.length > 80 || title.length > 120) return null;
  return { artist, title };
}

// Returns [{at (minutes), artist, title}] in time order, or [] if the text doesn't hold a tracklist.
export function parseTracklist(text) {
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    let m = LEAD.exec(line), at, rest;
    if (m) { at = toMinutes(m[1]); rest = m[2].replace(new RegExp(String.raw`^(${TS})\s*[-–—|:.]?\s*`), ''); }
    else if ((m = TRAIL.exec(line))) { at = toMinutes(m[2]); rest = m[1]; }
    else continue;
    const t = splitTrack(rest);
    if (t) out.push({ at, ...t });
  }
  // keep a strictly increasing run of timestamps; drop chapter markers that go backwards
  const seq = [];
  for (const t of out) if (!seq.length || t.at > seq[seq.length - 1].at) seq.push(t);
  return seq;
}

// Normalised identity for matching the same song across sets.
export function songKey(artist, title) {
  const n = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/\b(feat|ft|featuring)\.?\s.*$/, '')   // drop featured artists
    .replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const a = n(artist.replace(/\s*\(?\b(feat|ft|featuring)\b.*$/i, '').split(/\s*(?:,|\bx\b|\bvs\.?)\s*/i)[0]);
  return a + '|' + n(title);
}

// ISO 8601 duration (PT1H2M3S) to minutes
export function isoMinutes(d) {
  const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || '');
  if (!m) return 0;
  return (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) + (+m[4] || 0) / 60;
}

const BRANDS = /^(boiler room.*|cercle|h[oö]r( berlin)?|mixmag.*|defected.*|dj ?mag|be-at\.?tv|beattv|resident advisor|ra|tomorrowland|awakenings|keinemusik|anjunadeep|the lot radio|lot radio|rinse fm|nts|kiosk radio|fabric|dekmantel|time warp|circoloco.*|ministry of sound|creamfields|kappa futurfestival|live|dj set|full set|official)$/i;
const GENERIC = /\b(house|techno|mix|minimal|session|sessions|presents|episode|podcast|radio|playlist|music|vinyl|stream|festival|edition)\b/i;
const TAIL = /(?:^|\s+)(?:sunset\s+|sunrise\s+|closing\s+|opening\s+|extended\s+)?(?:live\s*set|liveset|live|dj\s*set|full\s+set|set|b2b\s+set|in the mix)\b.*$/i;

// Best guess at the DJ name from a video title, falling back to the channel.
export function guessDj(title, channel) {
  const t = title.replace(/\s*[\[(][^\])]*[\])]\s*/g, ' ').trim();
  // keep separators so we can skip venues (the part after "@", "at", "from")
  const parts = t.split(/(\s+(?:@|\||-|–|—|at|live at|live from|from)\s+|:\s+|\s*\|\s*)/i);
  const segs = [];
  for (let i = 0; i < parts.length; i += 2) {
    const sep = (parts[i - 1] || '').trim().toLowerCase();
    segs.push({ s: (parts[i] || '').trim(), venue: /^(@|at|from|live at|live from)$/.test(sep) });
  }
  for (let { s, venue } of segs) {
    if (venue || (/^[a-z]/.test(s) && s.split(' ').length > 2)) continue; // a lowercase phrase is a description, not a name
    s = s.replace(TAIL, '').replace(/\s+(?:(?:melodic|hard|tech|deep|afro|minimal|progressive|peak time|&)\s+)*(?:house|techno)\b.*$/i, '').replace(/\b(19|20)\d{2}\b/g, '').replace(/[,\s]+$/, '').trim();
    if (/^(melodic|hard|tech|deep|afro|minimal|progressive|peak time|groovy|dark)$/i.test(s)) continue;
    if (!s || BRANDS.test(s) || GENERIC.test(s) || /^w\/ /i.test(s) || s.length > 50) continue;
    if (s.split(' ').length > 6) continue;
    return s;
  }
  return channel || segs[0]?.s || title;
}
