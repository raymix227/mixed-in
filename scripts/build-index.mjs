// Merges hand-added sets (data/manual-tracklists.txt) and imported sets (data/youtube.json)
// into data/index.json, which the site loads.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseTracklist, toMinutes, guessDj, cleanPart } from './lib/parse.mjs';
import { buildIndex } from './lib/build.mjs';

const root = new URL('../data/', import.meta.url);

export function readManual(text) {
  return text.split(/^---\s*$/m).map((block) => {
    const head = {}, body = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('#')) continue;
      const m = /^(url|dj|title|date|genre|end|src):\s*(.+)$/.exec(line.trim());
      if (m) head[m[1]] = m[2].trim(); else body.push(line);
    }
    if (!head.url) return null;
    const tracks = parseTracklist(body.join('\n'));
    return { ...head, src: head.src || 'YouTube', dur: head.end ? toMinutes(head.end) : 0, tracks };
  }).filter((s) => s && s.tracks.length);
}

export function run() {
  const manual = readManual(readFileSync(new URL('manual-tracklists.txt', root), 'utf8'));
  const yt = existsSync(new URL('youtube.json', root)) ? JSON.parse(readFileSync(new URL('youtube.json', root), 'utf8')) : [];
  const seen = new Set(manual.map((s) => s.url));
  const fresh = yt.filter((s) => !seen.has(s.url) && s.tracks?.length >= 4).map((s) => ({
    ...s, dj: guessDj(s.title, s.channel),
    tracks: s.tracks.map((t) => ({ ...t, artist: cleanPart(t.artist), title: cleanPart(t.title) })).filter((t) => t.artist && t.title),
  }));
  const all = [...manual, ...fresh];
  const index = buildIndex(all);
  writeFileSync(new URL('index.json', root), JSON.stringify(index));
  console.log(`index.json: ${index.sets.length} sets, ${index.tracks.length} tracks`);
  return index;
}

if (import.meta.url === `file://${process.argv[1]}`) run();
