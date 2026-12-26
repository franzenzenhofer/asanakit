import type { JSX } from 'preact';
import { Icon } from './icon.js';

/**
 * What a finger or a mouse drags a row by, in a list with `useReorder`. It is hidden from a screen reader and out of the tab
 * order, because the buttons that move a row are for everybody who has no pointer.
 */
export const Grip = (): JSX.Element => <span class="grip" aria-hidden="true"><Icon name="grip" /></span>;
