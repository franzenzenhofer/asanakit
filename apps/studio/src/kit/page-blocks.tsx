import type { JSX } from 'preact';
import type { HashedPose } from '../engine/library.js';
import { Button } from '../ui/button.js';
import { Card, CardName } from '../ui/card.js';
import { CommandBar } from '../ui/command-bar.js';
import { Dock } from '../ui/dock.js';
import { Figure } from '../ui/figure.js';
import { Icon } from '../ui/icon.js';
import { AsanaCard, SheetCard } from '../ui/object-card.js';
import { OwnerMark } from '../ui/owner-mark.js';
import { PageHead } from '../ui/page-head.js';
import { MainButton, SideButton } from '../ui/round-button.js';
import { Section } from '../ui/section.js';

const nothing = (): void => undefined;

/** The parts of a page from its head to the commands at its lower edge, and the cards in it. */
export const PageBlocks = ({ warrior }: { readonly warrior: HashedPose }): JSX.Element => {
  const figure = <Figure view={warrior} place="sample" caption="beside" />;
  return (
    <>
      <PageHead title="Tuesday beginners" parent={{ page: 'home' }}><OwnerMark of={{ kind: 'sheet', origin: 'made-here', name: 'Tuesday beginners', from: 'Hatha Beginner Flow' }} /></PageHead>
      <PageHead title="Settings" parent={{ page: 'home' }} titlePlace="beside" />
      <Section title="Practice" aside={<p>2 rounds</p>}>
        <Card figure={figure}><CardName href="#card">Warrior II</CardName><span>5 breaths</span></Card>
      </Section>
      <SheetCard look="start" figures={[warrior]} name={<CardName href="#card">Tuesday beginners</CardName>} facts="12 asanas" end={<Icon name="forward" />} />
      <SheetCard figures={[warrior]} name={<CardName href="#card">Thursday evening</CardName>} facts="9 asanas" />
      <AsanaCard view={warrior} name={<CardName href="#card">Warrior II</CardName>} facts="Changed today" end={<Icon name="forward" />} />
      <Dock><SideButton icon="share" word="Share" onClick={nothing} /><MainButton icon="plus" word="New sheet" onClick={nothing} /><SideButton icon="check" word="Done" atLimit onClick={nothing} /></Dock>
      <CommandBar><Button kind="primary" onClick={nothing}>Print</Button><Button onClick={nothing}>PDF</Button></CommandBar>
    </>
  );
};
