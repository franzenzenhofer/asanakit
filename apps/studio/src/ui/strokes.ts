/** `--tick-group` and `--tick-groups` of the design. */
const GROUP = 5;
const MOST_GROUPS = 2;

/** The strokes for so many breaths, in groups: 7 are a group of 5 and one of 2. None when nobody would count so many. */
export const strokeGroups = (count: number): readonly number[] => {
  if (count > GROUP * MOST_GROUPS) return [];
  return Array.from({ length: Math.ceil(count / GROUP) }, (_, group) => Math.min(GROUP, count - group * GROUP));
};
