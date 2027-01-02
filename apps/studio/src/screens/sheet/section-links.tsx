import type { JSX } from 'preact';
import type { ReadSection } from '../../engine/sheet-reading.js';
import { Button } from '../../ui/button.js';

const goToSection = (index: number): void => {
  const title = document.querySelectorAll<HTMLElement>('.sheet-section h2')[index];
  title?.scrollIntoView({ block: 'start' });
  title?.focus({ preventScroll: true });
};

/** The way down a long sheet. They are buttons, because an address leads to a page and not to a place on it. */
export const SectionLinks = ({ sections }: { readonly sections: readonly ReadSection[] }): JSX.Element | null => {
  const named = sections.flatMap(({ name }, index) => (name === '' ? [] : [{ name, index }]));
  if (named.length < 2) return null;
  return (
    <nav class="section-links" aria-label="Sections">
      {named.map(({ name, index }) => <Button key={index} kind="link" onClick={() => goToSection(index)}>{name}</Button>)}
    </nav>
  );
};
