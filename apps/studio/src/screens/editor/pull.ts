import type { Dot, PulledView } from '../../engine/dots.js';
import { pulledTo, pulledToEnd, withSide, type PullOf } from '../../engine/drag.js';
import type { WorkingDocuments } from '../../engine/work.js';
import type { Session } from '../../store/session.js';
import type { Moving } from './use-moving.js';

type Asana = WorkingDocuments['pose'];

/** In the window, in pixels. */
export interface Place {
  readonly x: number;
  readonly y: number;
}

/** So far a finger may slip, in pixels, and it is still a tap. */
const SLIP = 4;

/** The picture can move on the page during a pull, such as when the window gets another size. So its place is asked every time. */
export const inPicture = (svg: SVGSVGElement, { x, y }: Place): Place => {
  const { left, top } = svg.getBoundingClientRect();
  return { x: x - left, y: y - top };
};

interface PullStart {
  readonly svg: SVGSVGElement;
  /** A drawing holds its scale and its place until the end, and in 3D the camera does. */
  readonly view: PulledView;
  readonly dot: Dot;
  readonly finger: Place;
  readonly session: Session<'pose'>;
  /** What the page knows of it. */
  readonly moving: Pick<Moving, 'bothSides' | 'pullBegins' | 'pullEnds'>;
}

/**
 * One finger on one dot, from the moment it goes down. All of it is one step for undo. The asana is worked out once for each picture
 * that the screen shows, and goes on toward a finger that rests until it is there. A finger that only taps changes nothing.
 */
export class Pull {
  readonly #given: PullStart;
  /** The finger seldom hits the middle of the dot, and the dot is not always on its joint. This much it is beside the joint, all the way. */
  readonly #beside: Place;
  #finger: Place;
  #isMoving = false;
  #isOver = false;
  /** What this pull made last. */
  #made: Asana;
  #frame: number | undefined;

  constructor(given: PullStart) {
    const { svg, dot, finger, session } = given;
    const { x, y } = inPicture(svg, finger);
    this.#given = given;
    this.#beside = { x: dot.joint.x - x, y: dot.joint.y - y };
    this.#finger = finger;
    this.#made = session.state.document;
  }

  follow(finger: Place): void {
    const { finger: from, session, moving } = this.#given;
    this.#finger = finger;
    if (this.#isOver) return;
    if (!this.#isMoving) {
      if (Math.hypot(finger.x - from.x, finger.y - from.y) < SLIP) return;
      if (this.#isElsewhere()) return this.leave();
      this.#isMoving = true;
      moving.pullBegins();
      session.beginGesture();
    }
    this.#frame ??= requestAnimationFrame(() => this.#step());
  }

  /** The finger went up: what is left of its way is gone in one go, because a quick one is ahead of the figure. */
  finish(): void {
    const target = this.#isMoving ? this.#target() : undefined;
    this.#end((now, pull) => withSide(target === undefined ? now : pulledToEnd(now, pull, target), pull.part));
  }

  /** The figure goes away under the finger, with another tab or another angle: what is pulled so far stays. */
  leave(): void {
    this.#end((now, { part }) => withSide(now, part));
  }

  /** As if nobody had pulled. */
  cancel(): void {
    this.#end((_, { start }) => start);
  }

  /** The point of the room under the dot. A pull goes along the picture, so the dot keeps its depth. */
  #target(): ReturnType<PulledView['pointAt']> {
    const { svg, view, dot: { depth } } = this.#given;
    const { x, y } = inPicture(svg, this.#finger);
    return view.pointAt({ x: x + this.#beside.x, y: y + this.#beside.y, depth });
  }

  #step(): void {
    this.#frame = undefined;
    if (this.#isElsewhere()) return this.leave();
    const [before, target] = [this.#made, this.#target()];
    this.#change((now, pull) => pulledTo(now, pull, target));
    if (this.#made !== before) this.#frame = requestAnimationFrame(() => this.#step());
  }

  /** Undo was tapped with another finger, and that ended the gesture. Work that goes on in a copy has another id and is still this one. */
  #isElsewhere(): boolean {
    const { document } = this.#given.session.state;
    return document !== this.#made && document.id === this.#made.id;
  }

  #change(edit: (now: Asana, pull: PullOf) => Asana): void {
    const { session, dot: { part }, moving: { bothSides } } = this.#given;
    session.change((now, start) => edit(now, { part, start, bothSides }));
    this.#made = session.state.document;
  }

  #end(edit: (now: Asana, pull: PullOf) => Asana): void {
    if (this.#isOver) return;
    this.#isOver = true;
    if (this.#frame !== undefined) cancelAnimationFrame(this.#frame);
    if (!this.#isMoving) return;
    if (!this.#isElsewhere()) {
      this.#change(edit);
      this.#given.session.endGesture();
    }
    this.#given.moving.pullEnds();
  }
}
