import type { APIRoute } from 'astro';
import { services, servicePath } from '../data/services';
import { portfolio, projectPath } from '../data/portfolio';
import { imagePath } from '../data/portfolio-images';
import { quotePath } from '../data/studio';

export const GET: APIRoute = async ({ site }) => {
  const projects = await portfolio();
  const pages = [
    { path: '/', images: projects.map((p) => p.id) },
    ...services.map(({ slug, feature, projects }) => ({
      path: servicePath(slug),
      images: [feature, ...projects],
    })),
    ...projects.map(({ id }) => ({ path: projectPath(id), images: [id] })),
    { path: quotePath, images: [] },
  ];
  const rows = pages.map(({ path, images }) => {
    const entries = images.map(
      (id) =>
        `    <image:image><image:loc>${new URL(imagePath(id), site)}</image:loc></image:image>`
    );
    return [
      '  <url>',
      `    <loc>${new URL(path, site)}</loc>`,
      ...entries,
      '  </url>',
    ].join('\n');
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${rows.join('\n')}
</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } }
  );
};
