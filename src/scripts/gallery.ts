const gallery = document.querySelector<HTMLElement>('#proyectos')!;
const filters = gallery.querySelector<HTMLElement>('.filters')!;
const buttons = filters.querySelectorAll<HTMLButtonElement>('button');
const tiles = [
  ...gallery.querySelectorAll<HTMLAnchorElement>('a[data-category]'),
];
const dialog = gallery.querySelector<HTMLDialogElement>('#lightbox')!;
const container = dialog.querySelector<HTMLElement>('.photo')!;
const caption = dialog.querySelector('figcaption span')!;
const projectLink = dialog.querySelector<HTMLAnchorElement>('figcaption a')!;
let selection = tiles;
let current = 0;

filters.hidden = false;
for (const button of buttons) {
  button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    const all = filter === 'Todos';
    for (const other of buttons)
      other.setAttribute('aria-pressed', String(button === other));
    for (const tile of tiles)
      tile.closest('figure')!.hidden = !all && tile.dataset.category !== filter;
    for (const video of gallery.querySelectorAll<HTMLElement>('[data-video]'))
      video.hidden = !all;

    selection = tiles.filter((tile) => !tile.closest('figure')!.hidden);
    gallery.querySelector('[role="status"]')!.textContent =
      `${selection.length} imágenes`;
  });
}

function show(index: number) {
  current = (index + selection.length) % selection.length;
  // Reuse Astro's generated sources, letting the browser choose for the larger viewport.
  const picture = selection[current]
    .querySelector('picture')!
    .cloneNode(true) as HTMLPictureElement;
  const img = picture.querySelector('img')!;
  const sizes = '(max-width: 42rem) calc(100vw - 2rem), 84vw';
  picture.querySelector('source')!.sizes = sizes;
  img.sizes = sizes;
  img.loading = 'eager';
  container.replaceChildren(picture);
  projectLink.href = selection[current]
    .closest('figure')!
    .querySelector('figcaption a')!
    .getAttribute('href')!;
  caption.textContent = `${current + 1} / ${selection.length} · ${img.alt}`;
}

for (const tile of tiles) {
  tile.setAttribute('aria-haspopup', 'dialog');
  tile.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    show(selection.indexOf(tile));
    dialog.showModal();
  });
}
dialog
  .querySelector('.previous')!
  .addEventListener('click', () => show(current - 1));
dialog
  .querySelector('.next')!
  .addEventListener('click', () => show(current + 1));
dialog.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') show(current - 1);
  if (event.key === 'ArrowRight') show(current + 1);
});
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => container.replaceChildren());
