import type { ComponentChildren, JSX } from 'preact';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { MessagePlace } from '../../ui/message.js';
import { useScreenOn } from '../../ui/use-screen-on.js';
import type { OpenSheet } from './load-sheet.js';

/** Nothing at all where the browser cannot do it. */
export const KeepScreenOn = (): JSX.Element | null => {
  const screen = useScreenOn();
  if (screen === undefined) return null;
  const { isOn, refusal, toggle } = screen;
  return (
    <>
      <Checkbox label="Keep screen on" checked={isOn} onToggle={toggle} />
      <MessagePlace
        message={refusal === undefined ? undefined : { text: `The screen may turn off by itself: the browser does not keep it on. It says: ${refusal}`, tone: 'error', actions: [] }}
      />
    </>
  );
};

/** A sheet without steps, or without one of its figures, has no pages to print. */
export const hasPages = ({ reading: { sections, paper } }: OpenSheet): boolean => sections.length > 0 && paper !== undefined;

interface ArrivedCommandsProps {
  readonly sheet: OpenSheet;
  readonly onPrint: () => void;
  /** The command that opens it for changes. */
  readonly edit: ComponentChildren;
  /** The command that stores the sheet as it came. It goes when the device has the sheet. */
  readonly keep: ComponentChildren;
}

/** For a sheet that is not stored. Share has an address with the id of a stored one. */
export const ArrivedCommands = ({ sheet, onPrint, edit, keep }: ArrivedCommandsProps): JSX.Element => (
  <>
    {edit}
    {keep}
    {hasPages(sheet) && <Button onClick={onPrint}>Print</Button>}
    <KeepScreenOn />
  </>
);
