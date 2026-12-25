import type { Command, Option } from 'commander';

/** `--no-muscles` and `--muscles` set the same value, so the value tells which of the two was given. */
const setsValue = ({ negate }: Option, value: unknown): boolean => negate === (value === false);

/** The long names of the options somebody typed. One that only has its default value is not among them. */
export const givenOptions = (command: Command): string[] =>
  command.options
    .filter((option) => command.getOptionValueSource(option.attributeName()) === 'cli')
    .filter((option) => setsValue(option, command.getOptionValue(option.attributeName())))
    .map((option) => option.long ?? option.flags);
