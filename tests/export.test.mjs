import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';

const read = (path) => readFileSync(join('out', path), 'utf8');
const home = read('index.html');
const portfolio = JSON.parse(readFileSync('src/content/projects.json', 'utf8'));
const site = 'https://colormural.cl';
const pages = readdirSync('out', { recursive: true }).filter((name) =>
  name.endsWith('.html')
);
const urls = new Set(
  [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
);

test('canonical and sitemap URLs match static pages, including service pages', () => {
  assert.ok(urls.size >= 19);
  assert.equal([...read('sitemap.xml').matchAll(/<loc>/g)].length, urls.size);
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
  const descriptions = new Set();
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
    descriptions.add(
      html.match(/<meta name="description" content="([^"]+)"/)[1]
    );
    const [schema, nav] = [
      ...html.matchAll(
        /<script type="application\/ld\+json">(.+?)<\/script>/gs
      ),
    ].map(([, body]) => JSON.parse(body));
    assert.equal(schema.url, canonical);
    const organization =
      schema.provider ?? schema.creator ?? schema.publisher ?? schema;
    assert.equal(organization.telephone, '+56941675960');
    assert.equal(organization.url, site + '/');
    assert.equal(organization['@type'], 'Organization');
    if (page === 'index.html') {
      assert.equal(nav['@type'], 'WebSite');
      assert.equal(nav.url, site + '/');
    } else {
      assert.equal(nav['@type'], 'BreadcrumbList');
      assert.equal(nav.itemListElement.at(-1).item, canonical);
      for (const [i, crumb] of nav.itemListElement.entries()) {
        assert.equal(crumb.position, i + 1);
        assert.ok(urls.has(crumb.item));
      }
      const project = portfolio.find(
        (p) => canonical === site + '/proyectos/' + p.id + '/'
      );
      assert.equal(
        schema['@type'],
        project && !project.view
          ? 'VisualArtwork'
          : canonical.includes('/servicios/')
            ? 'Service'
            : 'WebPage'
      );
    }
  }
  assert.deepEqual(urls, expected);
  assert.equal(titles.size, expected.size);
  assert.equal(descriptions.size, expected.size);
});

test('additional views link both ways and describe the same artwork', () => {
  const views = portfolio.filter((p) => p.view);
  for (const [id, parent] of [
    ['hojas', 'flores'],
    ['pintura-compartida', 'fachada-comercial'],
  ]) {
    assert.equal(views.find((p) => p.id === id)?.view.mural, parent);
  }
  for (const p of views) {
    const mural = portfolio.find((entry) => entry.id === p.view.mural);
    assert.ok(mural && !mural.view);
    assert.ok(!p.related.includes(mural.id) && !mural.related.includes(p.id));
    const viewPath = '/proyectos/' + p.id + '/';
    const muralPath = '/proyectos/' + mural.id + '/';
    const html = read(viewPath + 'index.html');
    const main = read(muralPath + 'index.html');
    assert.ok(html.includes('href="' + muralPath + '"'));
    assert.ok(html.includes(p.view.toMural));
    assert.ok(main.includes('href="' + viewPath + '"'));
    assert.ok(main.includes(p.view.fromMural));
    const page = JSON.parse(
      html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]
    );
    assert.equal(page['@type'], 'WebPage');
    assert.deepEqual(page.about, {
      '@type': 'VisualArtwork',
      url: site + muralPath,
    });
    assert.ok(
      html.includes(
        'property="og:image" content="' +
          site +
          '/images/social/' +
          p.id +
          '.jpg"'
      )
    );
  }
});

test('all portfolio pages are reachable and use stable, crawlable image URLs', () => {
  const xml = read('sitemap.xml');
  const seen = new Set(['/']);
  for (const path of seen) {
    const html = read(path + 'index.html');
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="(\/[^"#]*\/)"/g))
      seen.add(href);
  }
  assert.deepEqual(new Set([...seen].map((p) => site + p)), urls);
  const entries = [...xml.matchAll(/<url>(.*?)<\/url>/gs)].map(
    ([, body]) => body
  );
  for (const entry of entries) {
    const loc = entry.match(/<loc>(.+?)<\/loc>/)[1];
    const html = read(new URL(loc).pathname + 'index.html');
    for (const [, photo] of entry.matchAll(
      /<image:loc>([^<]+)<\/image:loc>/g
    )) {
      assert.equal(new URL(photo).origin, site);
      assert.ok(existsSync(join('out', new URL(photo).pathname)), photo);
      assert.ok(
        html.includes(photo) ||
          html.includes(new URL(photo).pathname) ||
          html.includes(
            '/proyectos/' + photo.split('/').at(-1).split('.')[0] + '/'
          ),
        photo
      );
    }
  }
  for (const p of portfolio) {
    const url = site + '/proyectos/' + p.id + '/';
    const image = '/images/murales/' + p.id + '.webp';
    assert.ok(urls.has(url));
    assert.ok(home.includes('href="/proyectos/' + p.id + '/"'));
    assert.ok(home.includes('href="' + image + '"'));
    const entry = entries.find((row) => row.includes('<loc>' + url + '</loc>'));
    assert.ok(entry.includes('<image:loc>' + site + image + '</image:loc>'));
    const html = read('proyectos/' + p.id + '/index.html');
    assert.ok(html.includes('href="/servicios/' + p.service + '/"'));
    assert.equal(new Set([p.id, ...p.related]).size, 3);
    for (const id of p.related)
      assert.ok(html.includes('href="/proyectos/' + id + '/"'));
  }
});

test('all historical portfolio URLs resolve in one permanent hop to matching WebPs', async () => {
  const expected = new Map();
  const legacy = [
    'laguna-andina',
    'fachada-ilustrada',
    'geometria',
    'cafeteria',
    'flores',
    'hojas',
    'balcon',
    'escultura',
    'fachada-comercial',
    'pintura-compartida',
    'local',
    'olas',
  ];
  const entries = legacy.map((id, i) => [String(i + 1), id]);
  entries.push(
    ['im1', 'paisaje-volcan'],
    ['im2', 'bosque'],
    ['5-crop', 'flores-panoramica']
  );
  for (const [key, id] of entries) {
    const photo =
      key === '5-crop'
        ? '../assets/portfolio/5-crop.webp'
        : portfolio.find((p) => p.id === id).photo;
    const original = await sharp(join('src/content', photo)).metadata();
    for (const size of [320, 640, 960, 1280, 1920]) {
      expected.set('/images/portfolio/' + key + '-' + size + '.webp', {
        dest:
          '/images/murales/' + id + (size === 1920 ? '' : '-' + size) + '.webp',
        width: Math.min(size, original.width),
      });
    }
  }
  for (const line of read('_redirects').trim().split(/\r?\n/)) {
    const [path, dest, code] = line.split(/\s+/);
    const item = expected.get(path);
    assert.ok(item, path);
    assert.equal(code, '301');
    assert.equal(dest, item.dest);
    const img = await sharp(join('out', dest)).metadata();
    assert.equal(img.width, item.width, path);
    assert.equal(img.format, 'webp', path);
    expected.delete(path);
  }
  assert.equal(expected.size, 0);
});

test('coverage and a custom quote guide are readable without scripts', () => {
  const guide = read('cotizar-mural/index.html');
  for (const name of [
    'Vitacura',
    'Providencia',
    'Las Condes',
    'Ñuñoa',
    'La Reina',
    'Lo Barnechea',
    'San Miguel',
    'Santiago Centro',
  ]) {
    for (const html of [home, guide]) {
      assert.ok(
        html.split('<main')[1].split('</main>')[0].includes(name),
        name
      );
    }
  }
  assert.ok((guide.match(/<summary\b/g) ?? []).length >= 7);
  assert.doesNotMatch(guide, /\$\s*\d|\bCLP\b/);
  assert.match(home, /<h1[^>]*>\s*Muralistas en Santiago/);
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
