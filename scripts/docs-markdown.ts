/** The pieces of Markdown that the generated blocks of the authoring guide are made of. */

const cell = (value: string): string => value.replaceAll('|', '\\|');

export const table = (head: readonly string[], rows: readonly (readonly string[])[]): string => {
  const line = (cells: readonly string[]): string => `| ${cells.map(cell).join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
};

/** A name as the code writes it. */
export const code = (word: string): string => `\`${word}\``;

export const codes = (words: readonly string[]): string => words.map(code).join(', ');

/** A number that a solve gives, as a person reads it: no noise of floating point and no `-0`. */
export const rounded = (value: number): string => String(Math.round(value * 1000) / 1000 + 0);
