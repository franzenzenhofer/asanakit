import type { Command, Option } from 'commander';

/** `--no-muscles` and `--muscles` set the same value, so the value tells which of the two was given. */
const setsValue = ({ negate }: Option, value: unknown): boolean => negate === (value === false);

/** The long names of the options somebody typed. One that only has its default value is not among them. */
export const givenOptions = (command: Command): string[] =>
  command.options
    .filter((option) => command.getOptionValueSource(option.attributeName()) === 'cli')
    .filter((option) => setsValue(option, command.getOptionValue(option.attributeName())))
    .map((option) => option.long ?? option.flags);

/** Only the values somebody typed, without the defaults: for an output that has defaults of its own. */
export const givenValues = <Values extends object>(command: Command, values: Values): Partial<Values> =>
  Object.fromEntries(Object.entries(values).filter(([name]) => command.getOptionValueSource(name) === 'cli')) as Partial<Values>;

/** An option holds one value, so the second of two would take the place of the first without a word. */
export const refuseRepeats = (command: Command): void => {
  const given = new Map<string, string>();
  for (const option of command.options) {
    const name = option.long ?? option.flags;
    command.on(`option:${option.name()}`, () => {
      const before = given.get(option.attributeName());
      if (before === name) throw new Error(`${name}: given twice, and only one can count. Leave one out.`);
      if (before !== undefined) throw new Error(`${before} and ${name} contradict each other. Leave one out.`);
      given.set(option.attributeName(), name);
    });
  }
};
