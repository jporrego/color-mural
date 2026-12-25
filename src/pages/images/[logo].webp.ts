import type { InferGetStaticPropsType, APIContext } from 'astro';
import sharp from 'sharp';

// The original SVGs include large embedded PNGs. Keep the SVG URLs available
// while serving lossless WebP at the sizes used by the header and hero.
export function getStaticPaths() {
  return [
    ...[1, 2, 3].map((scale) => ({
      params: {
        logo: scale === 1 ? 'colormural' : 'colormural-' + scale + 'x',
      },
      props: { source: 'colormural', width: 300 * scale },
    })),
    {
      params: { logo: 'colormural_icon' },
      props: { source: 'colormural_icon', width: 60 },
    },
  ];
}

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export async function GET({ props }: APIContext<Props>) {
  const bytes = await sharp(`public/images/${props.source}.svg`, {
    density: 144,
  })
    .resize(props.width)
    .webp({ lossless: true })
    .toBuffer();
  return new Response(new Uint8Array(bytes), {
    headers: { 'Content-Type': 'image/webp' },
  });
}
