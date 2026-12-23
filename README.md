# Reddit community demo

An Angular recreation of a Reddit-style community experience by [Henrik Santos](https://henriksantos.github.io/). This is a portfolio demo, not a live Reddit service.

## Explore
- Responsive community navigation, live post search, and Hot/New/Top feed sorting.
- Discover communities, join communities, upvote/downvote posts, save posts, and share deep links.
- Open comments, add comments, create posts and communities, switch between light and dark appearance.
- All demo interactions persist only in the browser's localStorage. No accounts, backend, network writes, or actual Reddit integration.

## Development
```sh
npm ci --legacy-peer-deps
npm start
npm run build
```

Production output: `dist/current-directory/`. Client-side post routes use the Vercel rewrite in `vercel.json`.

The pre-existing sample posts use stock photographs from Pexels, now stored locally for reliable loading. Original source URLs are recorded in `src/assets/photos/SOURCES.md`.
