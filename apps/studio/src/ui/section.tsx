import type { ComponentChildren, JSX } from 'preact';

interface SectionProps {
  /** Without one the section has no line of its own. */
  readonly title?: string | undefined;
  /** A fact at the other end of the line with the title, in a `<p>`. */
  readonly aside?: ComponentChildren;
  readonly children: ComponentChildren;
}

/** A part of a page with its title. A command can lead to the title, so it can take the focus. */
export const Section = ({ title, aside, children }: SectionProps): JSX.Element => (
  <section class="section">
    {title !== undefined && <div class="section-line"><h2 tabIndex={-1}>{title}</h2>{aside}</div>}
    {children}
  </section>
);
