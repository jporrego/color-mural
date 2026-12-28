import { join } from 'node:path';
import projects from '../content/projects.json';

export const photos = projects.map(({ id, photo }) => ({
  id,
  source: join('src/content', photo),
}));

export function imagePath(id: string) {
  return '/images/murales/' + id + '.webp';
}

// Keep the retired filenames independent of future edits to the source photos.
// Only these images ever had the five public Next.js-era URLs.
const legacy: Record<string, string> = {
  'laguna-andina': '1',
  'fachada-ilustrada': '2',
  geometria: '3',
  cafeteria: '4',
  flores: '5',
  'flores-panoramica': '5-crop',
  hojas: '6',
  balcon: '7',
  escultura: '8',
  'fachada-comercial': '9',
  'pintura-compartida': '10',
  local: '11',
  olas: '12',
  'paisaje-volcan': 'im1',
  bosque: 'im2',
};

const crop = {
  id: 'flores-panoramica',
  source: 'src/assets/portfolio/5-crop.webp',
};

export const renditions = [...photos, crop].flatMap(({ id, source }) => {
  const oldName = legacy[id];
  const widths = oldName ? [320, 640, 960, 1280, 1920] : [1920];
  return widths.map((width) => ({
    source,
    previous: oldName
      ? '/images/portfolio/' + oldName + '-' + width + '.webp'
      : undefined,
    name: width === 1920 ? id : id + '-' + width,
    width,
  }));
});
