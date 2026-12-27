import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;

export async function portfolio() {
  return (await getCollection('projects')).sort(
    (a, b) => a.data.order - b.data.order
  );
}

export function projectPath(id: string) {
  return '/proyectos/' + id + '/';
}

export function selectProjects(all: Project[], ids: string[]) {
  return ids.map((id) => {
    const project = all.find((p) => p.id === id);
    if (!project) throw new Error('Unknown portfolio project: ' + id);
    return project;
  });
}
