import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { BodyAnswer, BodyFinding, BodyFix } from '../../engine/body-check.js';
import { startLiveBody, type LiveBody } from '../../engine/live-body.js';
import type { WorkingDocuments } from '../../engine/work.js';

type Asana = WorkingDocuments['pose'];

/** Fixes are looked for when the hands have rested this long, in milliseconds. */
const REST = 300;

interface Shown extends Pick<BodyAnswer, 'findings' | 'at'> {
  /** The state of the asana that was checked. */
  readonly asana: Asana;
  readonly fixes: readonly BodyFix[];
  /** Whether the fixes are those of this state. Until they are, the ones from before keep their place. */
  readonly areFixesNew: boolean;
}

export interface BodyCheck {
  /** Undefined when there is nothing to say. */
  readonly finding: BodyFinding | undefined;
  /** The place of the finding among all of them, from 0. */
  readonly at: number;
  readonly count: number;
  readonly fixes: readonly BodyFix[];
  /** Whether the fixes are for the asana as it is now. */
  readonly canFix: boolean;
  readonly showNext: () => void;
  readonly hasFailed: boolean;
  readonly retry: () => void;
}

const lookedAt = (shown: Shown | undefined): BodyFinding | undefined => shown?.findings[shown.at];

const shownNext = (before: Shown | undefined, asana: Asana, { findings, at, fixes }: BodyAnswer): Shown => {
  const isSame = lookedAt(before)?.key === findings[at]?.key;
  return { asana, findings, at, fixes: fixes ?? (isSame ? before?.fixes ?? [] : []), areFixesNew: fixes !== undefined };
};

/** The asana from the last change of its body. A letter of its name is no reason to check it again. */
const useBody = (asana: Asana): Asana => useMemo(() => asana, [asana.figure, asana.contact, asana.expect, asana.shows]);

interface Checking {
  readonly shown: Shown | undefined;
  readonly hasFailed: boolean;
  readonly retry: () => void;
  /** Looks at the finding with this key from now on. */
  readonly lookAt: (key: string | undefined) => void;
}

const useChecking = (asana: Asana, base: Asana | undefined): Checking => {
  const [shown, setShown] = useState<Shown>();
  const [hasFailed, setFailed] = useState(false);
  const live = useRef<LiveBody>();
  /** The finding that somebody went to with Next. Without one it is the first, which is the worst. */
  const looksAt = useRef<string>();
  const ask = (wantsFixes: 'with fixes' | 'alone'): void =>
    live.current?.ask({ pose: asana, base, looksAt: looksAt.current, wantsFixes: wantsFixes === 'with fixes' });

  useEffect(() => {
    if (hasFailed) return undefined;
    live.current = startLiveBody({
      onAnswer: (answer, { pose, looksAt: asked }) => {
        // The one that somebody went to is gone, so from here on it is the first one again.
        if (asked === looksAt.current && answer.findings[answer.at]?.key !== asked) looksAt.current = undefined;
        setShown((before) => shownNext(before, pose, answer));
      },
      onFailure: () => setFailed(true),
    });
    return (): void => live.current?.end();
  }, [hasFailed]);
  useEffect(() => {
    if (hasFailed) return undefined;
    ask('alone');
    const rest = setTimeout(() => ask('with fixes'), REST);
    return (): void => clearTimeout(rest);
  }, [asana, hasFailed]);

  const lookAt = (key: string | undefined): void => {
    looksAt.current = key;
    ask('with fixes');
  };
  return { shown, hasFailed, retry: (): void => setFailed(false), lookAt };
};

/** What is wrong with the body as it is now. It is worked out beside the page, so it takes nothing from a pull. */
export const useBodyCheck = (document: Asana, base: Asana | undefined): BodyCheck => {
  const asana = useBody(document);
  const { shown, hasFailed, retry, lookAt } = useChecking(asana, base);
  const { findings = [], at = 0, fixes = [], areFixesNew = false } = shown ?? {};
  return {
    finding: findings[at], at, count: findings.length, fixes, canFix: areFixesNew && shown?.asana === asana,
    showNext: (): void => lookAt(findings[(at + 1) % findings.length]?.key),
    hasFailed, retry,
  };
};
