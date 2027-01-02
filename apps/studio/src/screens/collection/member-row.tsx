import type { ComponentChildren, JSX } from 'preact';
import { formatRoute } from '../../router.js';
import type { DeletedObject } from '../../store/trash.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { ObjectRow } from '../../ui/object-row.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { CoverFigure, coverWords, useCover } from '../my-work/cover.js';
import { viewOf } from '../object-route.js';
import type { Member } from '../builder/members.js';
import { awayWords, itemWords } from './words.js';

interface MemberRowProps {
  readonly member: Member;
  /** While the teacher selects: whether this one is chosen. Otherwise the row opens the sheet or the asana. */
  readonly picked: boolean | undefined;
  readonly onPick: () => void;
  readonly onRestore: (deleted: DeletedObject) => void;
  /** Nothing where the order cannot be changed. */
  readonly grip: ComponentChildren;
}

type Here = Extract<Member, { readonly is: 'here' }>;

const Name = ({ member: { is, item, name }, picked, onPick }: Pick<MemberRowProps, 'member' | 'picked' | 'onPick'>): JSX.Element => {
  if (picked !== undefined) return <Checkbox label={name} checked={picked} onToggle={onPick} />;
  return is === 'here' ? <a class="object-name" href={formatRoute(viewOf(item))}>{name}</a> : <span class="object-name">{name}</span>;
};

const HereRow = ({ member, grip, picked, onPick }: MemberRowProps & { readonly member: Here }): JSX.Element => {
  const { item, origin, work } = member;
  const { cover, coverPlace } = useCover(work);
  const missing = coverWords(cover);
  return (
    <ObjectRow
      start={grip}
      cover={<CoverFigure work={work} cover={cover} />}
      coverPlace={coverPlace}
      name={<Name member={member} picked={picked} onPick={onPick} />}
    >
      {origin === 'library' ? <p>{itemWords(item.kind)}</p> : <OwnerMark of={{ kind: item.kind, origin, name: work.name, from: work.from }} />}
      {missing !== undefined && <p>{missing}</p>}
    </ObjectRow>
  );
};

/** One that is not here keeps its place, and says what became of it. */
export const MemberRow = (row: MemberRowProps): JSX.Element => {
  const { member, picked, onPick, onRestore, grip } = row;
  if (member.is === 'here') return <HereRow {...row} member={member} />;
  const restore = member.is === 'deleted' && picked === undefined
    && <Button onClick={() => onRestore(member.deleted)}>Restore<span class="visually-hidden"> {member.name}</span></Button>;
  return (
    <ObjectRow start={grip} cover={null} name={<Name member={member} picked={picked} onPick={onPick} />} end={restore}>
      <p>{awayWords(member.is, member.item)}</p>
    </ObjectRow>
  );
};
