import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { abilities } from '../../share/hand-over.js';
import type { NamedFile, Parcel } from '../../share/parcel.js';
import { Button } from '../../ui/button.js';
import { Field } from '../../ui/field.js';
import { MessagePlace } from '../../ui/message.js';
import { useHandOver } from './use-hand-over.js';

type Can = ReturnType<typeof abilities>;
type Hand = ReturnType<typeof useHandOver>;

interface Command {
  readonly label: string;
  readonly run: () => void;
}

/** The best way first: to send it where the device can, or else to copy it. */
const waysOfLink = (link: string, name: string, can: Can, hand: Hand): readonly Command[] => [
  ...(can.sharesLinks ? [{ label: 'Send link', run: () => hand.sendLink(link, name) }] : []),
  ...(can.copies ? [{ label: 'Copy link', run: () => hand.copy(link) }] : []),
];

const waysOfFile = (file: NamedFile, can: Can, hand: Hand): readonly Command[] => [
  ...(can.sharesFiles ? [{ label: 'Send file', run: () => hand.sendFile(file) }] : []),
  { label: 'Download file', run: () => hand.save(file) },
];

/** A focus marks all of it, because nobody can mark thousands of letters with a finger. */
const LinkByHand = ({ link }: { readonly link: string }): JSX.Element => (
  <Field label="Link" hint="Tap it to mark all of it, then copy it.">
    {(ties) => <input {...ties} class="control" type="text" readOnly value={link} onFocus={(event) => event.currentTarget.select()} />}
  </Field>
);

interface ShareCommandsProps {
  readonly name: string;
  /** A collection has no link: nothing but a file has room for all of it. */
  readonly parcel: Pick<Parcel, 'file'> & Partial<Pick<Parcel, 'link'>>;
}

/** One large button for the link, where there is one, and one for the file, and the direct ways in a row below. */
export const ShareCommands = ({ name, parcel: { link: packed, file } }: ShareCommandsProps): JSX.Element => {
  const link = packed && 'link' in packed ? packed.link : undefined;
  const can = useMemo(abilities, []);
  const hand = useHandOver();
  const ways = [
    link === undefined ? [] : waysOfLink(link, name, can, hand),
    'name' in file ? waysOfFile(file, can, hand) : [],
  ];
  const first = ways.flatMap((commands) => commands.slice(0, 1));
  const others = ways.flatMap((commands) => commands.slice(1));
  const isByHand = hand.isByHand || !(can.sharesLinks || can.copies);
  return (
    <>
      <MessagePlace message={hand.message} onDismiss={hand.dismiss} />
      {link !== undefined && isByHand && <LinkByHand link={link} />}
      {first.map(({ label, run }, index) => <Button key={label} kind={index === 0 ? 'primary' : 'secondary'} onClick={run}>{label}</Button>)}
      {others.length > 0 && <div class="share-others">{others.map(({ label, run }) => <Button key={label} kind="quiet" onClick={run}>{label}</Button>)}</div>}
    </>
  );
};
