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

const BRANDS = /^(boiler room|cercle|hor|hör|hör berlin|mixmag|defected|dj mag|be-at\.?tv|beattv|resident advisor|ra|tomorrowland|awakenings|keinemusik|anjunadeep|cercle records|the lot radio|lot radio|rinse fm|nts|kiosk radio|fabric|dekmantel|time warp|stereo|circoloco|ministry of sound|live|dj set|full set)$/i;

// Best guess at the DJ name from a video title, falling back to the channel.
export function guessDj(title, channel) {
  const t = title.replace(/\s*[\[(][^\])]*[\])]\s*/g, ' ').trim();
  const segs = t.split(/\s+(?:@|\||-|–|—|at|live at|b2b set at)\s+|:\s+|\s*\|\s*/i).map((s) => s.trim()).filter(Boolean);
  for (const s of segs) {
    if (BRANDS.test(s) || /\b(dj set|live set|mix|full set|stream|episode|ep\.|podcast|\d{4})\b/i.test(s)) continue;
    if (s.length <= 60) return s;
  }
  return channel || segs[0] || title;
}
