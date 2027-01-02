import type { ComponentChildren, JSX } from 'preact';
import type { KnownRoute } from '../../router.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { PageHead } from '../../ui/page-head.js';

interface ObjectHeadProps {
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  readonly facts: ComponentChildren;
  readonly description?: string | undefined;
  readonly commands: ComponentChildren;
  readonly message: Message | undefined;
  /** Where Back leads when nothing is behind this page. */
  readonly parent: KnownRoute;
}

/** Title, source and commands of a sheet or a collection: lines that scroll away. */
export const ObjectHead = ({ title, facts, description, commands, parent, ...messages }: ObjectHeadProps): JSX.Element => {
  return (
    <PageHead title={title} parent={parent}>
      {facts}
      {description !== undefined && <p class="sheet-description">{description}</p>}
      <div class="sheet-commands">{commands}</div>
      {/* It comes with the sheet and after its place, because a screen reader announces only what appears in a place it knows. */}
      <MessagePlace {...messages} />
    </PageHead>
  );
};
