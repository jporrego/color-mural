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

The preview serves `out/`. The export tests inspect the last build. They check that every indexable page is reachable from the homepage, the sitemap and canonical URLs agree, structured data and image variants are valid, contact destinations resolve and the homepage stays within its 20 KiB compressed first-party JavaScript budget.

For the browser tests, run `npm run test:e2e` after building. Playwright starts a temporary preview on port 4328 and intercepts third-party requests. Install a test browser once with `npx playwright install chromium`, or use an existing Google Chrome installation by setting `PLAYWRIGHT_CHANNEL=chrome`. The video checks require H.264 support. The tests mock clipboard writes and conversion events. To run the same checks against a deployed branch, set `CLOUDFLARE_PREVIEW_URL` to the full HTTPS origin of the commit on `<hash>.color-mural.pages.dev` before running `npm run test:e2e`. Unset it afterwards for local runs.

## Editing the site

- Add a source photo to `src/assets/portfolio/` and an entry in `src/content/projects.json`. Use a unique, permanent lowercase slug as the ID, an explicit display order, an accurate Spanish alt description, a path relative to the JSON file and a category of `Interiores` or `Exteriores`. The portrait video appears after the first six photos.
- Each entry creates a gallery caption, a `/proyectos/<id>/` page and sitemap entries. `title` labels the tile and `caption` is the page heading. Write a distinct `description`, `detail`, `question` and `advice` based on the work. Choose one `service` slug and two distinct `related` project IDs. Only add client details, locations and credits cleared for publication.
- `src/content.config.ts` validates entries. `Photo.astro` generates AVIF and WebP candidates up to the source width or 1920px. The lightbox reuses them. Full-size links and the image sitemap use stable `/images/murales/<id>.webp` files. `src/data/portfolio-images.ts` preserves the original 15 image identifiers including the panorama. Astro emits `out/_redirects` for the 75 retired URLs and generates their WebP destinations. The five widths are only needed for legacy photos. Do not commit generated variants.
- Edit `src/data/services.ts` to change service cards and their detail pages. The sitemap and service metadata use the same data. Keep service slugs stable and supply photos at least 1200px wide for social previews.
- Update contact details, coverage and navigation in `src/data/studio.ts`. The comunas describe where the studio takes commissions. The quote guide and FAQs live in `src/pages/cotizar-mural.astro`. Keep estimates specific to the scope of each request.
- The two original SVG logos remain available in `public/images/`. Astro generates smaller lossless WebP versions at build time. The desktop background and landscape gallery player share `public/videos/hero.mp4`. The portrait player uses `public/videos/portrait.mp4`. Both are silent fast-start files. Keep originals with audio in `source-assets/videos/`, outside the web root. To regenerate the published clips without re-encoding the frames, use the following commands.

```sh
ffmpeg -i source-assets/videos/colormural_light4.mp4 -map 0:v:0 -c:v copy -an -movflags +faststart public/videos/hero.mp4
ffmpeg -i source-assets/videos/mural_light.mp4 -map 0:v:0 -c:v copy -an -movflags +faststart public/videos/portrait.mp4
```

## Measuring enquiries

`Analytics.astro` loads Google and Meta asynchronously at low priority. `src/scripts/tracking.ts` sends one Ads conversion, one Meta Contact and a GA4-only `contact_click` for each phone, email or WhatsApp action. The custom fields are `contact_method`, `contact_location` (placement) and `contact_path` (pathname only). Copying contact details does not count. Track confirmed enquiries and bookings separately. Cloudflare injects its own analytics at the edge.

In GA4, filter sessions to Organic Search and group by landing page. To report on the custom parameters in the interface, first check for existing event-scoped custom dimensions. In Search Console, compare Chile Web and Image separately, keeping the deployment date and reporting lag in mind. Check the homepage queries `muralistas`, `muralista` and `pintor de murales` alongside service and project URLs.

## Cloudflare Pages

Keep the existing domain and Pages project. Use `npm run build` and publish **`out/`**. The output directory is set in `astro.config.mjs` to match the previous static export. The build uses Node and Sharp, with no server runtime or image service required at the edge. If the Pages project pins a Node version, match `.nvmrc`. Keep optional platform packages enabled for Sharp and the Astro compiler.

Only fingerprinted assets under `/_astro/` get immutable caching via `public/_headers`. The canonical origin is `https://colormural.cl`. Keep that value in sync with `public/robots.txt` when changing domains.

Before merging, check the deployment's HTTP status and canonical tags, verify the preview has the Cloudflare `X-Robots-Tag: noindex` header and test the redirects on Pages itself. Astro's local preview does not apply Pages redirect rules. After release, confirm production is indexable and check `/sitemap.xml` on the canonical host.

The npm overrides are restricted to SVGO 4.1.0 to use patched CSS selector dependencies. Recheck the overrides when upgrading Astro or SVGO.
