import type { APIRoute } from 'astro';
import { imagePath, renditions } from '../data/portfolio-images';

// A dynamic filename lets Astro emit Cloudflare Pages' extensionless _redirects.
export function getStaticPaths() {
  return [{ params: { file: '_redirects' } }];
}

export const GET: APIRoute = () =>
  new Response(
    renditions
      .filter(({ previous }) => previous)
      .map(({ previous, name }) => previous + ' ' + imagePath(name) + ' 301')
      .join('\n') + '\n',
    { headers: { 'Content-Type': 'text/plain' } }
  );
