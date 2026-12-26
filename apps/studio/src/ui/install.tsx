import type { JSX } from 'preact';
import { invitation } from '../store/first-object.js';
import { Button } from './button.js';
import { Dialog } from './dialog.js';
import { Icon } from './icon.js';

/**
 * The two steps to the home screen, before the first own object in a tab on an iPhone or iPad. Whoever closes the page
 * wants to go on as much as whoever taps "Not now": the command that led here was theirs.
 */
export const Install = (): JSX.Element | null => {
  const goOn = invitation.value;
  if (goOn === undefined) return null;
  return (
    <Dialog title="Add Studio to your home screen, so your work stays" onClose={goOn} commands={<Button onClick={goOn}>Not now</Button>}>
      <p>In a tab, Safari deletes your work after 7 days in which you use Safari and do not tap anything in Studio. On the home screen it does not.</p>
      <ol class="install-steps">
        <li><Icon name="share" /><span>Tap Share. It is at the edge of the screen, or in the page menu beside the address.</span></li>
        <li><Icon name="add-home" /><span>Scroll down, tap Add to Home Screen, then Add.</span></li>
      </ol>
      <p>Then open Studio from your home screen and begin there, because what you make in this tab does not move along. For a link that somebody sent you, copy it first and paste it there under Import.</p>
    </Dialog>
  );
};
