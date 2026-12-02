# Mixed In

Search a house or techno track and see every recorded DJ set that played it, cued to the mix-in and mix-out points with the platform's own embed player (YouTube, SoundCloud, Mixcloud).

Static site, no build step. Deploy by importing this repo into Vercel.

## Data

- `data/manual-tracklists.txt`: hand-added sets (timestamped tracklists from the uploader's own description).
- `data/youtube.json`: sets found by `scripts/import-youtube.mjs` through the YouTube Data API. Only videos whose uploader or a top comment lists a timestamped tracklist are kept. Stored data is refreshed within 30 days and removed videos are dropped.
- `data/index.json`: what the site loads, built by `scripts/build-index.mjs`.

The **Import sets** GitHub Action runs daily. It needs a `YOUTUBE_API_KEY` repository secret.

Local: `node scripts/test-parse.mjs`, `node scripts/build-index.mjs`, `YOUTUBE_API_KEY=... node scripts/import-youtube.mjs`.

## Mix cues

Tracklist timestamps mark roughly where the next track comes in. Each transition shows an estimated 32-bar blend (striped) from that point, with 16-bar phrase ticks, using the track's BPM if known or a typical tempo for the set's genre. These are estimates. For YouTube, the playhead follows the real player and shows "Blending in, bar N of 32" while inside the window.

## Planned

- Community breakdowns: listeners tag how a transition is done (long blend, bass swap, cut, filter, echo out, loop, vocal over) and add notes, then each song shows what's most common. Needs shared storage (e.g. Supabase).
- Corrected mix points: listeners mark the real start and end of a blend, replacing the estimate.
