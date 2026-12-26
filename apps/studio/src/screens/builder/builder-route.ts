import type { KnownRoute, Route } from '../../router.js';

const BUILDER_PAGES = ['sheet-builder', 'sheet-add', 'sheet-asana', 'sheet-insert', 'sheet-edit-share'] as const;

/** The builder, or a dialog over it. */
export type BuilderRoute = Extract<KnownRoute, { readonly page: (typeof BUILDER_PAGES)[number] }>;

export const isBuilder = (route: Route): route is BuilderRoute => BUILDER_PAGES.some((page) => page === route.page);
