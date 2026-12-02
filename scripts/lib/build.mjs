// Turns raw sets ({url, dj, title, date, genre, dur, tracks:[{at, artist, title}]}) into the
// compact index the site loads: one shared song list, and sets that point at song ids.
import { songKey } from './parse.mjs';

export function buildIndex(rawSets) {
  const tracks = [], byKey = new Map(), sets = [];
  const idFor = (artist, title, uniq) => {
    const k = uniq ? 'uniq|' + uniq : songKey(artist, title);
    if (!byKey.has(k)) { byKey.set(k, tracks.length + 1); tracks.push([artist, title]); }
    return byKey.get(k);
  };
  const sorted = [...rawSets].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  sorted.forEach((s, n) => {
    const tl = [];
    s.tracks.forEach((t, i) => {
      // unidentified tracks stay in the running order but never match across sets
      const unknown = /^(id|untitled|unknown)\b/i.test(t.title.trim()) || /^id$/i.test(t.artist.trim()); // unreleased IDs never match across sets
      tl.push(idFor(t.artist, t.title, unknown ? `${s.url}#${i}` : null), Math.round(t.at * 60) / 60);
    });
    const last = s.tracks.length ? s.tracks[s.tracks.length - 1].at : 0;
    sets.push({
      id: 'x' + (n + 1), dj: s.dj, title: s.title, date: s.date, kind: s.kind || 'Set',
      src: s.src || 'YouTube', url: s.url, dur: Math.max(s.dur || 0, last + 4), genre: s.genre || 'House', tl,
    });
  });
  return { generated: new Date().toISOString(), tracks, sets };
}
