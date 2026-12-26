import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { printedSource, withPrint, type PrintedSheet, type PrintEdit } from '../../engine/print-choices.js';
import { writeWork, type Source } from '../../engine/work.js';
import { objectStore } from '../../store/opened.js';
import { openSession, type Session, type SessionState } from '../../store/session.js';
import { leavePrint, type OpenPrint } from './open-print.js';

interface PrintChoices {
  /** The sheet as it is printed now. */
  readonly sheet: PrintedSheet;
  readonly choose: (edit: PrintEdit) => void;
  /** Of an own sheet, once it is open for changes. */
  readonly saving: SessionState<'sheet'> | undefined;
  readonly retry: () => void;
  /** The sheet as it is printed now, as a text for a file. An own one is stored first, so an old file that comes back is known as old. */
  readonly saved: () => Promise<Source>;
}

type OwnSession = Promise<Session<'sheet'>>;

const openOwn = async (source: Source): OwnSession => openSession(await objectStore(), 'sheet', source);

/**
 * What is chosen for the print. An own sheet keeps it, through a session like every other change. A sheet of the library or
 * a received one is not changed and not copied either: whoever wants it on other paper once has not asked for a second sheet.
 */
export const usePrintChoices = ({ open, unstored }: OpenPrint, paper: PrintedSheet): PrintChoices => {
  const { origin, source } = open;
  const [sheet, setSheet] = useState<PrintedSheet>();
  const [saving, setSaving] = useState<SessionState<'sheet'>>();
  const session = useRef<OwnSession>();

  // It opens together with the page and not after the first paint: whoever chooses at once would see the choice, and nobody would store it. Opening stores nothing.
  useLayoutEffect(() => {
    if (origin !== 'made-here') return undefined;
    const opened = unstored === undefined ? openOwn(source) : Promise.resolve(unstored);
    session.current = opened;
    const following = opened.then((own) => {
      setSaving(own.state);
      return own.subscribe(() => setSaving(own.state));
    });
    return (): void => {
      void following.then((stop) => stop());
      void opened.then((own) => leavePrint(open, own));
    };
  }, [origin, source]);

  const choose = (edit: PrintEdit): void => {
    setSheet((last) => withPrint(last ?? paper, edit));
    void session.current?.then((own) => own.change((document) => withPrint(document, edit)));
  };
  const saved = async (): Promise<Source> => {
    const own = await session.current;
    if (own === undefined) return printedSource(source, sheet ?? paper);
    // Where storing fails, `saving` says so, and the file is the one place where the work is safe.
    const { document } = await own.save();
    return { text: writeWork(document), bases: own.bases };
  };
  return { sheet: sheet ?? paper, choose, saving, saved, retry: () => void session.current?.then((own) => own.save()) };
};
