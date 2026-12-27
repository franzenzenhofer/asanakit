/** Whether the `d` of a path is whole. pdfkit draws a path as far as it can read it, and says nothing about the rest. */

/** How many numbers each command takes: https://www.w3.org/TR/SVG2/paths.html#PathDataBNF */
const NUMBERS: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

const COMMAND = /\s*([MLHVCSQTAZ])\s*/iy;
const NUMBER = /[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?/iy;
/** The two switches of an arc, which may stand together: `a1 1 0 01 9 9`. */
const FLAG = /[01]/y;
const COMMA = /\s*,\s*/y;
const SPACE = /\s*/y;

const FLAGS_OF_AN_ARC = [3, 4];

/** Goes through a text from its start, one piece after the other. */
interface Reader {
  /** The piece that stands here, or nothing when another one does. */
  readonly take: (piece: RegExp) => RegExpExecArray | null;
  readonly isAtEnd: () => boolean;
}

const readerOf = (text: string): Reader => {
  let at = 0;
  return {
    take: (piece): RegExpExecArray | null => {
      piece.lastIndex = at;
      const found = piece.exec(text);
      if (found !== null) at = piece.lastIndex;
      return found;
    },
    isAtEnd: () => at === text.length,
  };
};

/** The numbers after a command. They may come again and again, always all of them, and nothing follows a comma but a number. */
const takesItsNumbers = ({ take }: Reader, command: string): boolean => {
  const count = NUMBERS[command] ?? 0;
  if (count === 0) return true;
  const pieceAt = (place: number): RegExp => (command === 'A' && FLAGS_OF_AN_ARC.includes(place) ? FLAG : NUMBER);
  let [read, afterComma] = [0, false];
  while (take(pieceAt(read % count)) !== null) {
    read += 1;
    afterComma = take(COMMA) !== null;
    if (!afterComma) take(SPACE);
  }
  return read > 0 && read % count === 0 && !afterComma;
};

/** An empty path is whole. Any other one begins with a move. */
export const isWholePath = (d: string): boolean => {
  const reader = readerOf(d);
  reader.take(SPACE);
  for (let first = true; !reader.isAtEnd(); first = false) {
    const command = reader.take(COMMAND)?.[1]?.toUpperCase();
    if (command === undefined || (first && command !== 'M') || !takesItsNumbers(reader, command)) return false;
  }
  return true;
};
