import { claimFalse, wrongOrder } from './expect-message.js';
import type { AngleData, Finding, Issue, NeckData, Severity } from './issue.js';
import { jointName } from './joint-name.js';
import { channelsOf, MOST_TURNED_OUT, ROM, termFor, type Range } from './rom.js';

/** Degrees as a person reads them: 160.4 stays apart from a limit of 160, noise does not show. */
const degrees = (value: number): string => `${Math.round(Math.abs(value) * 10) / 10}°`;

/** Two digits that count: 0.28 for a leg, 0.0077 for a hand that hangs a little differently. */
const smallDistance = (value: number): string => String(Number(value.toPrecision(2)));

const verdictOf = (severity: Severity): string => (severity === 'error' ? 'far outside' : 'outside');

const jointOf = ({ bone, channel }: AngleData): string => `${jointName(bone, channel)} ("${bone}")`;

const rangeInWords = ({ min, max, negative, positive }: Range): string =>
  `${degrees(min)} ${negative.toLowerCase()} to ${degrees(max)} ${positive.toLowerCase()}`;

const outOfRange = (data: AngleData, severity: Severity): string => {
  const { bone, channel, measured, limit } = data;
  const range = ROM[bone][channel];
  if (range === undefined) throw new Error(`"${bone}" has no range for "${channel}", so nothing can be outside it`);
  const movement = `${termFor(bone, channel, measured)?.toLowerCase()} of ${degrees(measured)}`;
  if (range.straight !== undefined && limit !== range.min && limit !== range.max) {
    return `${jointOf(data)}: ${movement} is ${verdictOf(severity)} the ${degrees(limit)} a trained body has while the joint is so little bent. A joint that is bent turns further, up to ${rangeInWords(range)}.`;
  }
  const finding = `${jointOf(data)}: ${movement} is ${verdictOf(severity)} the range of a trained body, ${rangeInWords(range)}.`;
  return range.zero === undefined ? finding : `${finding} ${range.zero}`;
};

const cannotMove = (data: AngleData): string => {
  const { bone, channel, measured } = data;
  const able = channelsOf(bone).map((c) => `${termFor(bone, c, 1)} / ${termFor(bone, c, -1)}`.toLowerCase());
  return `${jointOf(data)}: "${channel}" is ${Number(measured.toPrecision(3))}°, but this joint cannot move that way. It has ${able.join(' and ')}.`;
};

const legTurnedOut = (data: AngleData): string =>
  `${jointOf(data)}: the folded leg is turned out ${degrees(data.measured)}, and a hip alone turns out ${degrees(data.limit)} at most. ` +
  `The knee and the ankle have to give the rest, as in Lotus, up to ${degrees(MOST_TURNED_OUT)} in all. Few legs do that, so never force the knee.`;

/**
 * The advice depends on the way the head leans: a fish pose is extending and wants its ribcage to take the arch,
 * a plough is flexing and wants the opposite.
 */
const wayOf = ({ channel, measured }: NeckData): { way: string; advice: string } => {
  if (channel === 'abduct') return { way: 'sideways', advice: 'Let the upper back lean with it.' };
  return measured > 0
    ? {
        way: 'forward',
        advice:
          'Let the upper back share the curve, or lift the head. In a shoulderstand or plough, raise the shoulders on folded blankets or let the trunk slant.',
      }
    : { way: 'back', advice: 'Arch the upper back and let the ribcage carry the curve, not the neck.' };
};

const neckBent = (data: NeckData, severity: Severity): string => {
  const { way, advice } = wayOf(data);
  return `The head is bent ${degrees(data.measured)} ${way} on the chest, ${verdictOf(severity)} the ${degrees(data.limit)} a trained neck reaches. ${advice}`;
};

/** The sentences about an angle of a joint, the neck among them. */
const ofJoint = (finding: Extract<Finding, { bone: unknown }>): string => {
  switch (finding.code) {
    case 'joint-range':
      return outOfRange(finding, finding.severity);
    case 'joint-cannot':
      return cannotMove(finding);
    case 'leg-turned-out':
      return legTurnedOut(finding);
    case 'cervical-rotation':
      return `The head is turned ${degrees(finding.measured)} from the chest, ${verdictOf(finding.severity)} the ${degrees(finding.limit)} a trained neck reaches. Turn the upper back with it, or turn the head less.`;
    case 'cervical-bend':
      return neckBent(finding, finding.severity);
  }
};

/** Every sentence of lint, made from the data of the finding alone. */
const messageOf = (finding: Finding): string => {
  if ('bone' in finding) return ofJoint(finding);
  switch (finding.code) {
    case 'below-ground':
      return `The figure sinks ${finding.gap.toFixed(2)} below the ground plane. Raise it, or set "grounded: true".`;
    case 'no-ground-contact':
      return `The figure floats ${finding.gap.toFixed(2)} above the ground plane and touches nothing.`;
    case 'contact-off-ground':
      return `"${finding.landmark}" is declared as a contact point but sits ${finding.gap.toFixed(2)} above the ground.`;
    case 'expect-false':
      return claimFalse(finding);
    case 'expect-order':
      return wrongOrder(finding);
    case 'side-missing':
      return `The figure is not the same on both sides ("${finding.landmark}" is ${smallDistance(finding.distance)} away from its mirror image), so the pose must say which side it shows. Add "shows: left" or "shows: right".`;
    case 'side-needless':
      return `The figure is the same on both sides, so it cannot show one of them. Take out "shows: ${finding.shows}".`;
  }
};

export const issueOf = (finding: Finding): Issue => ({ ...finding, message: messageOf(finding) });
