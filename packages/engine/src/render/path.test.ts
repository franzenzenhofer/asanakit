import { describe, expect, test } from 'vitest';
import { arcTo, CLOSE, cubicTo, lineTo, moveTo, polyline, quadraticTo } from './path.js';

describe('path commands', () => {
  test('each command is its letter and its points', () => {
    expect(moveTo([1, 2])).toBe('M1,2');
    expect(lineTo([3, 4])).toBe('L3,4');
    expect(quadraticTo([1, 2], [3, 4])).toBe('Q1,2,3,4');
    expect(cubicTo([1, 2], [3, 4], [5, 6])).toBe('C1,2,3,4,5,6');
    expect(CLOSE).toBe('Z');
  });

  test('an arc says which way it turns and which of the two arcs it is', () => {
    expect(arcTo({ radius: 5, turn: 'clockwise', part: 'small' }, [10, 0])).toBe('A5,5,0,0,1,10,0');
    expect(arcTo({ radius: 5, turn: 'counterclockwise', part: 'large' }, [10, 0])).toBe('A5,5,0,1,0,10,0');
  });

  test('a polyline moves to its first point and draws lines to the rest', () => {
    expect(polyline([[0, 0], [10, 0], [10, 5]])).toBe('M0,0L10,0L10,5');
    expect(polyline([[1, 2]])).toBe('M1,2');
    expect(polyline([])).toBe('');
  });
});

describe('path numbers', () => {
  test('are rounded to three decimals by the one rounding rule', () => {
    expect(lineTo([1 / 3, 2 / 3])).toBe('L0.333,0.667');
    expect(lineTo([300.0625 - 2 ** -44, 300.0625 + 2 ** -44])).toBe('L300.063,300.063');
    expect(arcTo({ radius: 1 / 3, turn: 'clockwise', part: 'small' }, [0, 0])).toBe('A0.333,0.333,0,0,1,0,0');
  });

  test('never print a minus zero or an exponent', () => {
    expect(lineTo([-0, -0.0001])).toBe('L0,0');
    expect(lineTo([1e-7, -1e-12])).toBe('L0,0');
    expect(lineTo([123456789012, -0.001])).toBe('L123456789012,-0.001');
  });

  test.each([Number.NaN, Infinity, -Infinity, 1e21, -1e21])('%s is refused, and the error names the command', (bad) => {
    const refused = (command: string): string => `Path command "${command}" cannot hold the number ${bad}.`;
    expect(() => moveTo([bad, 0])).toThrow(refused('M'));
    expect(() => lineTo([0, bad])).toThrow(refused('L'));
    expect(() => quadraticTo([bad, 0], [0, 0])).toThrow(refused('Q'));
    expect(() => cubicTo([0, 0], [0, bad], [0, 0])).toThrow(refused('C'));
    expect(() => arcTo({ radius: bad, turn: 'clockwise', part: 'small' }, [0, 0])).toThrow(refused('A'));
    expect(() => polyline([[0, 0], [bad, 0]])).toThrow(refused('L'));
  });
});
