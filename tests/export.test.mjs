import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';

const read = (path) => readFileSync(join('out', path), 'utf8');
const home = read('index.html');
const site = 'https://colormural.cl';
const pages = readdirSync('out', { recursive: true }).filter((name) =>
  name.endsWith('.html')
);
const urls = new Set(
  [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
);

test('canonical and sitemap URLs match static pages, including service pages', () => {
  assert.ok(urls.size >= 3);
  assert.match(
    read('robots.txt'),
    /Sitemap: https:\/\/colormural\.cl\/sitemap\.xml/
  );
  assert.match(
    read('robots.txt'),
    /^User-Agent: \*\r?\nAllow: \/\r?\nDisallow: \/cdn-cgi\/$/m
  );
  assert.match(read('robots.txt'), /User-Agent: GPTBot\s+Disallow: \//);
  const expected = new Set();
  const titles = new Set();
  for (const page of pages) {
    const html = read(page);
    assert.equal(html.match(/<h1\b/g)?.length, 1, page);
    assert.match(html, /<html lang="es-CL">/);
    assert.doesNotMatch(html, /\/_next\/|astro-island/);
    if (page === '404.html') {
      assert.match(html, /content="noindex,follow"/);
      continue;
    }
    const canonical =
      site + '/' + page.replaceAll('\\', '/').replace(/index\.html$/, '');
    expected.add(canonical);
    titles.add(html.match(/<title>(.+?)<\/title>/)[1]);
    assert.ok(html.includes('rel="canonical" href="' + canonical + '"'), page);
    assert.ok(
      html.includes('property="og:url" content="' + canonical + '"'),
      page
    );
    assert.match(html, /<meta name="description" content="[^"]+"/);
    const schema = JSON.parse(
      html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]
    );
    assert.equal(schema.url, canonical);
    assert.equal((schema.provider ?? schema).telephone, '+56941675960');
  }
  assert.deepEqual(urls, expected);
  assert.equal(titles.size, expected.size);
});

test('all local links, anchors, scripts, media and stylesheet paths resolve', () => {
  for (const page of pages) {
    const html = read(page);
    for (const [, href] of html.matchAll(/(?:href|src|poster)="([^"]+)"/g)) {
      if (!href.startsWith('/') && !href.startsWith('#')) continue;
      const [path, anchor] = href.split('#');
      const file = path
        ? path.endsWith('/')
          ? path + 'index.html'
          : path
        : page;
      assert.ok(existsSync(join('out', file)), page + ' → ' + href);
      if (anchor)
        assert.ok(
          read(file).includes('id="' + anchor + '"'),
          page + ' → ' + href
        );
    }
  }
  const manifest = JSON.parse(read('manifest.webmanifest'));
  for (const icon of manifest.icons)
    assert.ok(existsSync(join('out', icon.src)));
});

test('every picture has responsive AVIF and WebP with accurate widths', async () => {
  const checked = new Set();
  for (const page of pages) {
    for (const [picture] of read(page).matchAll(/<picture\b.*?<\/picture>/gs)) {
      assert.match(picture, /type="image\/avif"/);
      assert.match(picture, /<img [^>]*src="[^"]+\.webp"/);
      assert.match(picture, /width="\d+" height="\d+"/);
      const sets = [...picture.matchAll(/srcset="([^"]+)"/g)];
      assert.equal(sets.length, 2);
      for (const [, set] of sets) {
        for (const candidate of set.split(',')) {
          const [path, descriptor] = candidate.trim().split(/\s+/);
          if (checked.has(candidate)) continue;
          const { width } = await sharp(join('out', path)).metadata();
          assert.equal(width + 'w', descriptor, path);
          assert.ok(width <= 1920);
          checked.add(candidate);
        }
      }
    }
  }
  assert.ok(checked.size > 0);
});

test('each indexable page has its own 1200 by 630 social preview', async () => {
  const images = new Set();
  for (const page of pages) {
    if (page === '404.html') continue;
    const url = new URL(
      read(page).match(/property="og:image" content="([^"]+)"/)[1]
    );
    assert.equal(url.origin, site);
    const { width, height } = await sharp(join('out', url.pathname)).metadata();
    assert.deepEqual([width, height], [1200, 630]);
    images.add(url.href);
  }
  assert.equal(images.size, urls.size);
});

test('gallery, contact channels and conversions survive static rendering', () => {
  const photos = JSON.parse(readFileSync('src/content/projects.json', 'utf8'));
  assert.equal(home.match(/data-category="/g)?.length, photos.length);
  for (const { alt } of photos)
    assert.ok(home.includes('alt="' + alt + '"'), alt);
  for (const id of [
    'inicio',
    'proyectos',
    'servicios',
    'proceso',
    'sobre',
    'contacto',
  ]) {
    assert.ok(home.includes('id="' + id + '"'));
  }
  for (const value of [
    'tel:+56941675960',
    'mailto:hola@colormural.cl',
    'https://wa.me/56941675960',
    'G-DPRRN2C238',
    'AW-1009360898',
    '728156629371054',
  ])
    assert.ok(home.includes(value), value);
  assert.doesNotMatch(home, /<video\b[^>]*autoplay/);
});

test('only two silent fast-start clips are published and the landscape clip is shared', () => {
  const clips = readdirSync(join('out', 'videos')).sort();
  assert.deepEqual(clips, ['hero.mp4', 'portrait.mp4']);
  assert.equal(home.match(/(?:data-)?src="\/videos\/hero\.mp4"/g)?.length, 2);
  assert.match(home, /src="\/videos\/portrait\.mp4"/);
  for (const name of clips) {
    const bytes = readFileSync(join('out', 'videos', name));
    const metadata = bytes.indexOf('moov');
    const media = bytes.indexOf('mdat');
    assert.ok(metadata > 0 && metadata < media, name);
    const header = bytes.subarray(metadata, media);
    assert.ok(header.includes('vide'), name);
    assert.equal(header.includes('soun'), false, name);
  }
});

test('first-party homepage scripts stay below 20 KiB gzipped', () => {
  let bytes = 0;
  for (const [, attrs, body] of home.matchAll(
    /<script([^>]*)>(.*?)<\/script>/gs
  )) {
    if (attrs.includes('application/ld+json')) continue;
    const src = attrs.match(/src="([^"]+)"/)?.[1];
    if (src?.startsWith('https:')) continue;
    bytes += gzipSync(src ? read(src) : body).length;
  }
  assert.ok(bytes > 0 && bytes < 20 * 1024, bytes + ' bytes');
});
