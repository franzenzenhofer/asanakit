import type { JSX } from 'preact';
import type { Route } from '../router.js';
import { invitation } from '../store/first-object.js';
import { Button } from './button.js';
import { Dialog } from './dialog.js';
import { Icon } from './icon.js';

/** Where somebody looks at what there is. Everywhere else a question would come between two steps of their work. */
const PAGES_TO_LOOK_AT: ReadonlySet<Route['page']> = new Set(['asana', 'sheet', 'collection', 'library', 'my-work', 'import', 'receive']);

/** The two steps to the home screen, once, after the first own object was made in a tab on an iPhone or iPad. */
export const Install = ({ route }: { readonly route: Route }): JSX.Element | null => {
  if (!invitation.value || !PAGES_TO_LOOK_AT.has(route.page)) return null;
  const close = (): void => { invitation.value = false; };
  return (
    <Dialog title="Add Studio to your home screen, so your work stays" onClose={close} commands={<Button onClick={close}>Not now</Button>}>
      <p>In a tab, Safari deletes your work after 7 days in which you use Safari and do not tap anything in Studio. On the home screen it does not.</p>
      <ol class="install-steps">
        <li><Icon name="share" /><span>Tap Share. It is at the edge of the screen, or in the page menu beside the address.</span></li>
        <li><Icon name="add-home" /><span>Scroll down, tap Add to Home Screen, then Add.</span></li>
      </ol>
      <p>What you have made in this tab does not move along by itself. Tap Back up now in My work first. Then open Studio from your home screen and bring the file in there under Import.</p>
    </Dialog>
  );
};
