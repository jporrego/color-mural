import type { APIContext, InferGetStaticPropsType } from 'astro';
import sharp from 'sharp';
import { photos } from '../../../data/portfolio-images';

export function getStaticPaths() {
  return [
    ...photos,
    { id: 'cotizar-mural', source: 'src/assets/process/design.webp' },
  ].map(({ id, source }) => ({ params: { name: id }, props: { source } }));
}
type Props = InferGetStaticPropsType<typeof getStaticPaths>;

// A separate logo panel leaves room for portrait photos in wide link previews.
// These images are only referenced from metadata, never rendered on the page.
export async function GET({ props }: APIContext<Props>) {
  const photo = sharp(props.source).autoOrient();
  const { width, height } = await photo.metadata();
  const frame = width < height ? 540 : 762;
  const logoWidth = 1200 - frame - 112;
  const logo = await sharp('public/images/colormural.svg', { density: 144 })
    .resize(logoWidth)
    .png()
    .toBuffer({ resolveWithObject: true });
  const pixels = await photo
    .resize(frame, 630, { fit: 'cover', position: 'attention' })
    .png()
    .toBuffer();
  const card = await sharp({
    create: { width: 1200, height: 630, channels: 3, background: '#08090f' },
  })
    .composite([
      {
        input: logo.data,
        left: 56,
        top: Math.floor((630 - logo.info.height) / 2),
      },
      { input: pixels, top: 0, left: 1200 - frame },
    ])
    .jpeg({ quality: 87 })
    .toBuffer();
  return new Response(new Uint8Array(card), {
    headers: { 'Content-Type': 'image/jpeg' },
  });
}
