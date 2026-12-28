import { defineCollection, reference } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: file('src/content/projects.json'),
  schema: ({ image }) =>
    z.object({
      photo: image(),
      alt: z.string().min(1),
      category: z.enum(['Interiores', 'Exteriores']),
      order: z.number().int().positive(),
      title: z.string().min(1),
      caption: z.string().min(1),
      service: z.enum([
        'murales-corporativos',
        'murales-residenciales',
        'murales-para-fachadas',
      ]),
      description: z.string().min(1),
      detail: z.string().min(1),
      question: z.string().min(1),
      advice: z.string().min(1),
      view: z
        .object({
          mural: reference('projects'),
          fromMural: z.string().min(1),
          toMural: z.string().min(1),
        })
        .optional(),
      related: z.tuple([z.string(), z.string()]),
    }),
});

export const collections = { projects };
