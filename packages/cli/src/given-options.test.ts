import { Command } from 'commander';
import { describe, expect, test } from 'vitest';
import { givenOptions, givenValues, refuseRepeats } from './given-options.js';

const parse = (...args: string[]): Command => {
  const command = new Command('draw')
    .option('--style <name>', 'the look', 'stick')
    .option('--muscles', 'show them')
    .option('--no-muscles', 'hide them')
    .option('-w, --width <mm>', 'the width');
  refuseRepeats(command);
  return command.parse(args, { from: 'user' });
};

describe('the options somebody typed', () => {
  test('are named without those that only have their default', () => {
    expect(givenOptions(parse())).toEqual([]);
    expect(givenOptions(parse('--style', 'stick', '-w', '40'))).toEqual(['--style', '--width']);
  });

  test('name the one of a pair that was typed', () => {
    expect(givenOptions(parse('--muscles'))).toEqual(['--muscles']);
    expect(givenOptions(parse('--no-muscles'))).toEqual(['--no-muscles']);
  });

  test('come with their values, and a default is no such value', () => {
    const command = parse('-w', '40');
    expect(givenValues(command, command.opts())).toEqual({ width: '40' });
  });
});

test.each([
  { given: ['--style', 'solid', '--style', 'stick'], message: '--style: given twice, and only one can count. Leave one out.' },
  { given: ['-w', '40', '--width', '40'], message: '--width: given twice, and only one can count. Leave one out.' },
  { given: ['--no-muscles', '--muscles'], message: '--no-muscles and --muscles contradict each other. Leave one out.' },
])('$given is an error', ({ given, message }) => {
  expect(() => parse(...given)).toThrow(message);
});
