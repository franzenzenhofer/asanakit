import { signal } from '@preact/signals';

export type Route =
  | { page: 'library' }
  | { page: 'editor' }
  | { page: 'sheet' }
  | { page: 'pose'; id: string }
  | { page: 'my-pose'; id: string }
  | { page: 'shared'; kind: 'pose' | 'sheet'; data: string };

const parse = (hash: string): Route => {
  const path = hash.replace(/^#\/?/, '');
  if (path.startsWith('pose/')) return { page: 'pose', id: decodeURIComponent(path.slice(5)) };
  if (path.startsWith('my-pose/')) return { page: 'my-pose', id: decodeURIComponent(path.slice(8)) };
  if (path.startsWith('p/')) return { page: 'shared', kind: 'pose', data: path.slice(2) };
  if (path.startsWith('s/')) return { page: 'shared', kind: 'sheet', data: path.slice(2) };
  if (path === 'editor') return { page: 'editor' };
  if (path === 'sheet') return { page: 'sheet' };
  return { page: 'library' };
};

export const route = signal<Route>(parse(location.hash));

window.addEventListener('hashchange', () => {
  route.value = parse(location.hash);
});

export const navigate = (to: Route): void => {
  const hash = 'id' in to ? `#/${to.page}/${encodeURIComponent(to.id)}` : `#/${to.page}`;
  if (location.hash === hash) route.value = parse(hash);
  else location.hash = hash;
};
