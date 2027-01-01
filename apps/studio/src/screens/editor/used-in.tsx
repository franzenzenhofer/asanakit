import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { sheetsWith } from '../../remix/pins.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import { usedWords } from './words.js';

const countSheets = async (id: string): Promise<number> => sheetsWith((await (await objectStore()).list()).objects, id).length;

/** Says all the time while an asana of My work is changed that the sheets with it are not. */
export const UsedIn = ({ id }: { readonly id: string }): JSX.Element | null => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let isWanted = true;
    void answerFrom(() => countSheets(id)).then((answer) => { if (isWanted && 'value' in answer) setCount(answer.value); });
    return (): void => { isWanted = false; };
  }, [id]);
  return count === 0 ? null : <div class="scope"><p>{usedWords(count)}</p></div>;
};
