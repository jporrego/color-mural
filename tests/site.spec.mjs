import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const projects = JSON.parse(readFileSync('src/content/projects.json', 'utf8'));
const serviceSlugs = [
  'murales-corporativos',
  'murales-residenciales',
  'murales-para-fachadas',
];

test.beforeEach(async ({ context, baseURL }) => {
  // Exercise both analytics queues without sending real clicks or page views.
  await context.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(baseURL + '/')
      ? route.continue()
      : route.fulfill({ status: 200, body: '', contentType: 'text/javascript' })
  );
});

test('each landing page starts both low priority tags and queues one page view', async ({
  page,
}) => {
  for (const path of [
    '/',
    ...serviceSlugs.map((slug) => '/servicios/' + slug + '/'),
    ...projects.map((project) => '/proyectos/' + project.id + '/'),
    '/cotizar-mural/',
  ]) {
    const response = await page.goto(path);
    expect(response.status(), path).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://colormural.cl' + path
    );
    await expect(page.locator('header .cta')).toHaveAttribute(
      'href',
      '#contacto'
    );
    await expect(page.locator('h1')).toBeVisible();
    const state = await page.evaluate(() => ({
      tags: Array.from(
        document.querySelectorAll(
          'script[src*="googletagmanager.com/gtag/js"], script[src*="connect.facebook.net/en_US/fbevents.js"]'
        ),
        (el) => [el.async, el.getAttribute('fetchpriority')]
      ),
      google: window.dataLayer
        .filter((entry) => entry[0] === 'config')
        .map((entry) => entry[1]),
      meta: window.fbq.queue.map((entry) => [entry[0], entry[1]]),
    }));
    expect(state.tags).toEqual([
      [true, 'low'],
      [true, 'low'],
    ]);
    expect(state.google).toEqual(['G-DPRRN2C238', 'AW-1009360898']);
    expect(state.meta).toEqual([
      ['init', '728156629371054'],
      ['track', 'PageView'],
    ]);
  }
});

test('mobile service images account for gutters at 1.75x density', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 412, height: 823 },
    deviceScaleFactor: 1.75,
  });
  try {
    await context.route('**/*', (route) =>
      route
        .request()
        .url()
        .startsWith(baseURL + '/')
        ? route.continue()
        : route.abort()
    );
    const page = await context.newPage();
    for (const slug of serviceSlugs) {
      await page.goto('/servicios/' + slug + '/');
      const width = await page
        .locator('article .columns picture img')
        .evaluate(async (img) => {
          await img.decode();
          const bitmap = await createImageBitmap(img);
          const pixels = bitmap.width;
          bitmap.close();
          return pixels;
        });
      expect(width).toBe(640);
    }
  } finally {
    await context.close();
  }
});

test('mobile navigation, filtered gallery, dialog focus and arrow keys', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const media = [];
  page.on('request', (req) => {
    if (req.url().endsWith('.mp4')) media.push(req.url());
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await page.locator('#menu').getByText('Proyectos').click();
  await expect(page).toHaveURL(/#proyectos$/);
  await expect(page.locator('#menu')).not.toBeVisible();
  expect(media).toEqual([]);

  for (const filter of ['Interiores', 'Exteriores', 'Todos']) {
    const button = page.getByRole('button', { name: filter, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const tiles = page.locator('a[data-category]:visible');
    const links = page.locator('.grid figcaption a:visible');
    const expected = projects
      .filter((item) => filter === 'Todos' || item.category === filter)
      .sort((a, b) => a.order - b.order);
    await expect(tiles).toHaveCount(expected.length);
    await expect(links).toHaveCount(expected.length);
    await tiles.first().click();
    const dialog = page.locator('#lightbox');
    await expect(dialog).toBeVisible();
    const photo = dialog.locator('img');
    await expect(photo).toHaveAttribute('alt', expected[0].alt);
    await photo.evaluate((el) => el.decode());
    await page.keyboard.press('ArrowLeft');
    await expect(photo).toHaveAttribute('alt', expected.at(-1).alt);
    await expect(dialog.getByRole('link')).toHaveAttribute(
      'href',
      '/proyectos/' + expected.at(-1).id + '/'
    );
    await page.keyboard.press('ArrowRight');
    await dialog.getByRole('button', { name: 'Imagen siguiente' }).click();
    await expect(photo).toHaveAttribute('alt', expected[1].alt);
    await expect(dialog.getByRole('link')).toHaveAttribute(
      'href',
      '/proyectos/' + expected[1].id + '/'
    );
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(tiles.first()).toBeFocused();
  }
});

test('copy never counts as a conversion and each contact link queues exactly one', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    });
  });
  await page.goto('/');
  const copy = page.getByRole('button', { name: 'Copiar hola@colormural.cl' });
  await copy.click();
  await expect(page.getByText('¡Copiado!')).toBeVisible();
  expect(await page.evaluate(() => window.copied)).toBe('hola@colormural.cl');
  const result = await page.evaluate(() => {
    const timers = [];
    const original = window.setTimeout;
    // Capture the conversion fallback instead of opening a mail or phone app.
    window.setTimeout = (fn, ms, ...args) => {
      if (ms === 1000) {
        timers.push(fn);
        return 0;
      }
      return original(fn, ms, ...args);
    };
    for (const link of document.querySelectorAll('a[data-location]')) {
      link.addEventListener('click', (event) => event.preventDefault(), {
        once: true,
      });
      link.click();
    }
    window.setTimeout = original;
    return {
      timers: timers.length,
      analytics: window.dataLayer
        .filter((a) => a[1] === 'contact_click')
        .map((a) => a[2]),
      ads: window.dataLayer
        .filter((a) => a[1] === 'conversion')
        .map((a) => [a[2].contact_method, a[2].contact_location, a[2].send_to]),
      meta: window.fbq.queue.map((a) => a[1]),
    };
  });
  expect(result.timers).toBe(3);
  expect(result.analytics).toEqual(
    result.ads.map(([method, location]) => ({
      send_to: 'G-DPRRN2C238',
      contact_method: method,
      contact_location: location,
      contact_path: '/',
    }))
  );
  expect(result.ads).toEqual(
    [
      ['email', 'navbar'],
      ['email', 'contact_section'],
      ['phone', 'contact_section'],
      ['whatsapp', 'footer'],
      ['whatsapp', 'floating_button'],
    ].map((pair) => [...pair, 'AW-1009360898/yIFVCIC4mugcEILApuED'])
  );
  expect(result.meta.filter((evt) => evt === 'Contact')).toHaveLength(5);
  expect(result.meta.filter((evt) => evt === 'OutboundClick')).toHaveLength(2);
  expect(result.meta.filter((evt) => evt === 'PageView')).toHaveLength(1);
});

test('desktop video can be paused, mobile skips it, and gallery videos wait for visibility', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 390, height: 844 });
  const media = [];
  page.on('request', (req) => {
    if (req.url().endsWith('.mp4')) media.push(req.url());
  });
  await page.goto('/');
  await expect(page.locator('#inicio video')).not.toHaveAttribute('src', /.+/);
  expect(media).toEqual([]);
  await page.setViewportSize({ width: 1366, height: 800 });
  const background = page.locator('#inicio video');
  await expect(background).toHaveJSProperty('paused', false);
  await page.getByRole('button', { name: 'Pausar video de fondo' }).click();
  await expect(background).toHaveJSProperty('paused', true);
  expect(media.length).toBeGreaterThan(0);
  expect(media.every((url) => url.endsWith('/videos/hero.mp4'))).toBeTruthy();
  const wide = page.locator('.wide video');
  await expect(wide).toHaveAttribute('src', '/videos/hero.mp4');
  const clip = page.locator('.feature video');
  await clip.evaluate((el) =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' })
  );
  await expect(clip).toHaveJSProperty('paused', false);
  await expect
    .poll(() => clip.evaluate((el) => el.videoWidth))
    .toBeGreaterThan(0);
  await page
    .locator('footer')
    .evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await expect(clip).toHaveJSProperty('paused', true);
  await wide.evaluate((el) =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' })
  );
  await expect(wide).toHaveJSProperty('paused', false);
  await expect
    .poll(() => wide.evaluate((el) => el.videoWidth))
    .toBeGreaterThan(0);
  expect(await wide.evaluate((el) => el.currentSrc)).toBe(
    await background.evaluate((el) => el.currentSrc)
  );
});

test('a project leads to its service, quote guide and local contact section', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.locator('a[data-category]').first().click();
  await page
    .getByRole('link', { name: /Ver proyecto/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/proyectos\/laguna-andina\/$/);
  await expect(page.locator('h1')).toHaveText(projects[0].caption);
  await page.locator('.story .prose a').click();
  await expect(page).toHaveURL(/\/servicios\/murales-residenciales\/$/);
  await page.locator('.actions a[href="/cotizar-mural/"]').click();
  await expect(page.locator('details')).toHaveCount(7);
  await page.locator('summary').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('details[open] p')).toBeVisible();
  await page.locator('main .cta').click();
  await expect(page).toHaveURL(/\/cotizar-mural\/#contacto$/);
  await expect(page.locator('#contacto')).toBeInViewport();
});

test('GA4 records the page, without query data or a second Ads conversion', async ({
  page,
}) => {
  for (const path of [
    '/cotizar-mural/',
    '/proyectos/flores/',
    '/servicios/murales-para-fachadas/',
  ]) {
    await page.goto(path + '?utm_source=example#contacto');
    const events = await page.evaluate(() => {
      const link = document.querySelector('footer .whatsapp');
      link.addEventListener('click', (e) => e.preventDefault(), { once: true });
      link.click();
      return {
        google: window.dataLayer
          .filter((args) => args[0] === 'event')
          .map((args) => [args[1], args[2]]),
        contacts: window.fbq.queue.filter((args) => args[1] === 'Contact')
          .length,
      };
    });
    expect(events.contacts).toBe(1);
    expect(events.google).toEqual([
      [
        'contact_click',
        {
          send_to: 'G-DPRRN2C238',
          contact_method: 'whatsapp',
          contact_location: 'floating_button',
          contact_path: path,
        },
      ],
      [
        'conversion',
        {
          send_to: 'AW-1009360898/yIFVCIC4mugcEILApuED',
          contact_method: 'whatsapp',
          contact_location: 'floating_button',
        },
      ],
    ]);
  }
});

test('narrow phones and tablets fit the gallery, guide and detail layouts', async ({
  page,
}) => {
  for (const path of [
    '/',
    '/proyectos/balcon/',
    '/proyectos/flores/',
    '/servicios/murales-para-fachadas/',
    '/cotizar-mural/',
  ]) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 375, 390, 640, 768, 832, 1104, 1366]) {
      await page.setViewportSize({ width, height: 800 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path + ' at ' + width
      ).toBeLessThanOrEqual(width);
      if (path === '/' && width < 1024) {
        const aligned = await page
          .locator('#proyectos .tile')
          .evaluateAll((tiles) => {
            const boxes = tiles.map((tile) => tile.getBoundingClientRect());
            return boxes.every(
              (box, i) =>
                i === 0 ||
                box.left <= boxes[i - 1].left ||
                Math.abs(box.top - boxes[i - 1].top) < 1
            );
          });
        expect(aligned, 'Gallery rows with wrapped captions at ' + width).toBe(
          true
        );
      }
    }
  }
});

test('static content, service routes and full images work without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
    viewport: { width: 360, height: 740 },
  });
  try {
    await context.route('**/*', (route) =>
      route
        .request()
        .url()
        .startsWith(baseURL + '/')
        ? route.continue()
        : route.abort()
    );
    const page = await context.newPage();
    await page.goto('/');
    await expect(
      page.locator('#proyectos [data-category]:visible')
    ).toHaveCount(projects.length);
    await expect(page.locator('.filters')).toBeHidden();
    await expect(page.locator('.fallback')).toBeVisible();
    await page.locator('a[data-category]').first().click();
    await expect(page).toHaveURL(/\.webp$/);
    await page.goBack();
    await page.locator('.grid figcaption a').first().click();
    await expect(page.locator('h1')).toHaveText(projects[0].caption);
    await page.locator('.actions a[href="/cotizar-mural/"]').click();
    await page.locator('summary').last().click();
    await expect(page.locator('details[open] p')).toBeVisible();
    await page.goto('/');
    for (const slug of serviceSlugs) {
      await page
        .locator('#servicios a[href="/servicios/' + slug + '/"]')
        .click();
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('#contacto a[href^="tel:"]')).toBeVisible();
      await page.locator('article a[href="/#servicios"]').click();
      await expect(page).toHaveURL(/#servicios$/);
    }
  } finally {
    await context.close();
  }
});
