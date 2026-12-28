import type { APIContext, InferGetStaticPropsType } from 'astro';
import sharp from 'sharp';
import { renditions } from '../../../data/portfolio-images';

export function getStaticPaths() {
  return renditions.map(({ name, source, width }) => ({
    params: { name },
    props: { source, width },
  }));
}

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export async function GET({ props }: APIContext<Props>) {
  // These stable files are for full-size links and legacy requests only.
  // The responsive <picture> elements still use Astro's hashed AVIF/WebP.
  const bytes = await sharp(props.source)
    .autoOrient()
    .resize({ width: props.width, withoutEnlargement: true })
    .webp({ quality: 86 })
    .toBuffer();
  return new Response(new Uint8Array(bytes), {
    headers: { 'Content-Type': 'image/webp' },
  });
}
