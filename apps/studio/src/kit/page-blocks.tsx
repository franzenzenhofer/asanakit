import type { JSX } from 'preact';
import type { HashedPose } from '../engine/library.js';
import { Button } from '../ui/button.js';
import { Card, CardName } from '../ui/card.js';
import { CommandBar } from '../ui/command-bar.js';
import { Figure } from '../ui/figure.js';
import { Mark } from '../ui/mark.js';
import { PageHead } from '../ui/page-head.js';
import { Section } from '../ui/section.js';

const nothing = (): void => undefined;

/** The parts of a page from its head to the commands at its lower edge, and the cards in it. */
export const PageBlocks = ({ warrior }: { readonly warrior: HashedPose }): JSX.Element => {
  const figure = <Figure view={warrior} place="sample" caption="beside" />;
  return (
    <>
      <PageHead title="Tuesday beginners" parent={{ page: 'home' }}><Mark words="Shared with you" tone="soft" /></PageHead>
      <PageHead title="Settings" parent={{ page: 'home' }} titlePlace="beside" />
      <Section title="Continue" size="large">
        <Card layout="beside" figure={figure} isSilent><CardName href="#card">Warrior II</CardName><Mark icon="person" words="Your copy of Hatha Beginner Flow" /></Card>
      </Section>
      <Section title="Practice" aside={<p>2 rounds</p>}>
        <Card layout="above" figure={figure} isSilent><CardName href="#card">Warrior II</CardName><span>5 breaths</span></Card>
      </Section>
      <CommandBar><Button kind="primary" onClick={nothing}>Print</Button><Button onClick={nothing}>PDF</Button></CommandBar>
    </>
  );
};
