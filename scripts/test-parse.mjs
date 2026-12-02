// node scripts/test-parse.mjs
import assert from 'node:assert/strict';
import { parseTracklist, songKey, isoMinutes, guessDj } from './lib/parse.mjs';

const t = parseTracklist(`Tracklist:
00:00 - 03:12 Astra Club - Landing ft Julietta (unreleased)
1. [03:13] Jasper James & Wallace – Tatacha [Label]
08:27 Mochakk, Joni - Da Fonk (Original Mix)
Radio Slave - Wait A Minute 11:43
14:55 ID - ID
1:01:54 andhim & Carlita - Nation
follow me on instagram
0:30 Chapter marker - going backwards`);
assert.equal(t.length, 6);
assert.deepEqual([t[4].artist, t[4].title], ['ID', 'ID']);
assert.deepEqual(t[0], { at: 0, artist: 'Astra Club', title: 'Landing ft Julietta (unreleased)' });
assert.equal(t[1].title, 'Tatacha');
assert.equal(t[2].title, 'Da Fonk');
assert.equal(t[3].artist, 'Radio Slave');
assert.ok(Math.abs(t[5].at - 61.9) < 0.01);
assert.equal(songKey('Mochakk, Joni', 'Da Fonk'), songKey('mochakk', 'Da Fonk'));
assert.equal(songKey('Ae:ther ft. X', 'Song'), songKey('Ae:ther', 'Song'));
assert.equal(isoMinutes('PT1H2M30S'), 62.5);
assert.equal(guessDj('Boiler Room: Peggy Gou | London', 'Boiler Room'), 'Peggy Gou');
assert.equal(guessDj('Adriatique at Signal 2108 Alpe d\'Huez in the Alps, France for Cercle', 'Cercle'), 'Adriatique');
console.log('parse tests passed');
assert.equal(guessDj('Hot Since 82 Sunset DJ Set Live From The Loft, Amsterdam 2026', 'DJ Mag'), 'Hot Since 82');
assert.equal(guessDj('Dom Dolla Live @ Inota Power Plant, Hungary, 2026', 'x'), 'Dom Dolla');
assert.equal(guessDj('Tech House Music Mix 2026 | DJ Set from The Sanctuary Milan | BRO BERRI', 'x'), 'BRO BERRI');
assert.equal(guessDj('Entasia | Boiler Room: Rotterdam', 'Boiler Room'), 'Entasia');
assert.equal(guessDj('CamelPhat | Mixmag Lab London', 'Mixmag'), 'CamelPhat');
assert.equal(parseTracklist('12:00 = Argy & Massano - Wait')[0].artist, 'Argy & Massano');
console.log('dj tests passed');
assert.equal(guessDj('Korolova Melodic Techno DJ Set Live Cappadocia, Turkey', 'DJ Mag'), 'Korolova');
assert.equal(guessDj('Tita Lau Tech House DJ Set Live From DJ Mag HQ', 'DJ Mag'), 'Tita Lau');
console.log('more dj tests passed');
