import type { JSX } from 'preact';
import type { UnreadableObject } from '../../store/record.js';
import { MessagePlace } from '../../ui/message.js';
import { unreadableWords } from '../words.js';
import type { Changes } from './use-changes.js';

interface UnreadableProps {
  readonly objects: readonly UnreadableObject[];
  readonly onDelete: Changes['remove'];
}

/** A message for each object that nobody can read: it is not lost, and it can be deleted. */
export const Unreadable = ({ objects, onDelete }: UnreadableProps): JSX.Element => (
  <>
    {objects.map((object) => (
      <MessagePlace
        key={`${object.kind} ${object.id}`}
        message={{ text: unreadableWords(object), tone: 'error', actions: [{ label: 'Delete', run: () => onDelete([object]) }] }}
      />
    ))}
  </>
);
