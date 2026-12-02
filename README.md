# Mixed In

Search a house or techno track and see every recorded DJ set that played it, cued to the mix-in and mix-out points with the platform's own embed player (YouTube, SoundCloud, Mixcloud).

Static site, no build step. Deploy by importing this repo into Vercel.

## Data

- `data/manual-tracklists.txt`: hand-added sets (timestamped tracklists from the uploader's own description).
- `data/youtube.json`: sets found by `scripts/import-youtube.mjs` through the YouTube Data API. Only videos whose uploader or a top comment lists a timestamped tracklist are kept. Stored data is refreshed within 30 days and removed videos are dropped.
- `data/index.json`: what the site loads, built by `scripts/build-index.mjs`.

The **Import sets** GitHub Action runs daily. It needs a `YOUTUBE_API_KEY` repository secret.

Local: `node scripts/test-parse.mjs`, `node scripts/build-index.mjs`, `YOUTUBE_API_KEY=... node scripts/import-youtube.mjs`.
