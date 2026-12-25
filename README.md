# Color Mural

[Color Mural](https://colormural.cl/) is a Spanish-language portfolio for a mural studio in Santiago, Chile. Astro builds the site as static HTML. Native CSS and small TypeScript modules handle navigation, filters, the lightbox, video playback and contact actions.

## Local development

Use Node 24.22.1 (pinned in `.nvmrc`) and npm.

```sh
npm ci
npm run dev
```

The dev server defaults to <http://localhost:4321>. For the production build and checks, run the following from the repository root.

```sh
npm run lint
npm run build
npm test
npm run preview
```

The preview serves `out/`. The export tests inspect the last build, checking links, image widths, SEO metadata, contact destinations and a 20 KiB compressed first-party JavaScript budget.

For the browser tests, run `npm run test:e2e` after building. Playwright starts a temporary preview on port 4328 and intercepts third-party requests. Install a test browser once with `npx playwright install chromium`, or use an existing Google Chrome installation by setting `PLAYWRIGHT_CHANNEL=chrome`. The video checks require H.264 support. The tests mock clipboard writes and conversion events.

## Editing the site

- Add a source photo to `src/assets/portfolio/` and an entry in `src/content/projects.json`. Use a unique ID, an explicit display order, an accurate Spanish alt description, a path relative to the JSON file and a category of `Interiores` or `Exteriores`. The portrait video appears after the first six photos.
- `src/content.config.ts` validates entries. `Photo.astro` generates AVIF and WebP candidates up to the source width or 1920px. The lightbox reuses them. Do not commit generated variants.
- Edit `src/data/services.ts` to change service cards and their detail pages. The sitemap and service metadata use the same data. Keep service slugs stable and supply photos at least 1200px wide for social previews.
- Update contact details and navigation in `src/data/studio.ts`. Analytics bootstrap code lives in `Analytics.astro`, with contact and outbound events in `src/scripts/tracking.ts`. Google and Meta queue events immediately and download asynchronously at the browser’s default priority. Cloudflare injects its own analytics at the edge. Check the Pages and zone settings before adding a beacon.
- The two original SVG logos remain available in `public/images/`. Astro generates smaller lossless WebP versions at build time. The desktop background and landscape gallery player share `public/videos/hero.mp4`. The portrait player uses `public/videos/portrait.mp4`. Both are silent fast-start files. Keep originals with audio in `source-assets/videos/`, outside the web root. To regenerate the published clips without re-encoding the frames, use the following commands.

```sh
ffmpeg -i source-assets/videos/colormural_light4.mp4 -map 0:v:0 -c:v copy -an -movflags +faststart public/videos/hero.mp4
ffmpeg -i source-assets/videos/mural_light.mp4 -map 0:v:0 -c:v copy -an -movflags +faststart public/videos/portrait.mp4
```

## Cloudflare Pages

Keep the existing domain and Pages project. Use `npm run build` and publish **`out/`**. The output directory is set in `astro.config.mjs` to match the previous static export. The build uses Node and Sharp, with no server runtime or image service required at the edge. If the Pages project pins a Node version, match `.nvmrc`. Keep optional platform packages enabled for Sharp and the Astro compiler.

Only fingerprinted assets under `/_astro/` get immutable caching via `public/_headers`. The canonical origin is `https://colormural.cl`. Keep that value in sync with `public/robots.txt` when changing domains.

The npm overrides are restricted to SVGO 4.1.0 to use patched CSS selector dependencies. Recheck the overrides when upgrading Astro or SVGO.
