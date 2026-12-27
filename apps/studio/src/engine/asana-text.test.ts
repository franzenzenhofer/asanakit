import { parseAuthoredPose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { bundledText, sheetText, variationText } from '../../tests/store-documents.js';
import { asanaText, readAsanaText, withOtherId, type TextProblem } from './asana-text.js';

const TEXT = 'asanakit: 3\nkind: pose\nid: own\nname: Own\nfigure:\n  joints:\n    shinL: 10\n';

const problemsOf = (text: string): readonly TextProblem[] => {
  const reading = readAsanaText(text, 'own');
  return 'problems' in reading ? reading.problems : [];
};

describe('the text of an asana', () => {
  it('says the same asana when it is read again', () => {
    const warrior = parseAuthoredPose(bundledText('virabhadrasana-b'));
    expect(readAsanaText(asanaText(warrior), warrior.id)).toEqual({ asana: warrior });
  });

  it('is refused with the path, the line and the reason of everything that is wrong', () => {
    const problems = problemsOf(TEXT.replace('shinL: 10', 'shinL: 400\n    shinQ: 10'));
    expect(problems.map(({ line }) => line)).toEqual([7, 8]);
    expect(problems[0]?.words).toMatch(/^figure\.joints\.shinL \(line 7\): .*360/);
    expect(problems[1]?.words).toMatch(/^figure\.joints\.shinQ \(line 8\): .*no such key/);
  });

  it('is refused when it is no YAML, with the line', () => {
    expect(problemsOf(TEXT.replace('  joints', '\tjoints'))).toEqual([expect.objectContaining({ line: 6 })]);
  });

  it('goes to the same asana under another id, unless it says something else there', () => {
    expect(withOtherId(`${TEXT}extends:\n  id: own\n`, 'own', 'own-2')).toBe(`${TEXT.replace('id: own', 'id: own-2')}extends:\n  id: own\n`);
    expect(withOtherId(TEXT.replace('id: own', 'id: owner'), 'own', 'own-2')).toBe(TEXT.replace('id: own', 'id: owner'));
  });

  it('is refused when it is another asana, because the id is for ever', () => {
    expect(problemsOf(TEXT.replace('id: own', 'id: other'))).toEqual([{ line: 3, words: 'id (line 3): an asana keeps its id for ever, so this must be "own"' }]);
  });

  it('is refused when it is a sheet or only the difference from another asana', () => {
    expect(problemsOf(sheetText('own', 'Own', ['tree', 'warrior']))[0]?.words).toMatch(/^kind \(line 2\): this is a sheet/);
    expect(problemsOf(variationText('own', 'Own', { base: 'tree' }))[0]?.words).toMatch(/^extends .*variation/);
  });

  it('is refused when it is empty', () => {
    expect(problemsOf('')).toHaveLength(1);
  });

  it('hides no mistake of the program', () => {
    expect(() => readAsanaText(undefined as unknown as string, 'own')).toThrow(TypeError);
  });
});
