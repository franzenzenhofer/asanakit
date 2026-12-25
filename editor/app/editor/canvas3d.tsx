import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { Viewer } from '@franzenzenhofer/asanakit-three/viewer';
import { resolveCamera } from '@asanakit/core/camera.js';
import { DEFAULT_RIG } from '@asanakit/core/rig.js';
import { solveSkeleton } from '@asanakit/core/skeleton.js';
import { resolveFigure } from '@asanakit/format/index.js';
import { commitGesture, dispatch, pose, selectedBone, selectedJoint } from '../state/doc.js';
import { parsed } from '../state/preview.js';
import { aimOf } from './aim.js';

/**
 * The 3D posing surface. There is ONE camera in this app: orbiting here writes
 * the pose's own camera, which is the camera every 2D drawing and every export
 * is projected through. Turn the figure in 3D, flip to 2D, and you are looking
 * at it from exactly where you left off - the viewpoint is never lost in the
 * switch, and a pose can be presented from three-quarters, or slightly from
 * above, simply by putting the camera there.
 */
export const Canvas3d = (): JSX.Element => {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<Viewer | null>(null);
  const centred = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const spec = parsed.value.spec;
  const camera = resolveCamera(pose.value.camera ?? 'front');

  useEffect(() => {
    let cancelled = false;
    void import('@franzenzenhofer/asanakit-three/viewer').then(({ createViewer }): void => {
      if (cancelled || host.current === null) return;
      // No glide after a turn: the camera is part of the pose, and one that keeps moving
      // when the finger has let go would go on changing the pose after its undo step closed.
      handle.current = createViewer(host.current, {
        camera: resolveCamera(pose.peek().camera ?? 'front'),
        onPick: (target) => {
          selectedBone.value = target?.bone ?? null;
          selectedJoint.value = target?.joint ?? null;
        },
        onDrag: (pull) => {
          const aim = aimOf(pull);
          if (aim !== null) dispatch({ type: 'aim-bone', bone: pull.bone, ...aim }, { transient: true });
        },
        onDragEnd: commitGesture,
        onTurn: (turned) => dispatch({ type: 'set-camera', camera: turned }, { transient: true }),
        onTurnEnd: commitGesture,
      });
      setReady(true);
    });
    return (): void => {
      cancelled = true;
      handle.current?.dispose();
      handle.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || handle.current === null || spec === undefined) return;
    try {
      const skeleton = solveSkeleton(resolveFigure(spec.figure), DEFAULT_RIG);
      handle.current.show(skeleton, { ...spec.muscles, props: spec.props });
      // An edit leaves the camera alone; another asana comes into the middle.
      if (centred.current !== spec.id) handle.current.centreOn(skeleton);
      centred.current = spec.id;
    } catch (error) {
      console.error('[asanakit] 3d solve failed', error);
    }
  }, [ready, spec]);

  // The other direction: a camera edited in 2D (a slider, a preset) moves the
  // orbit. Only when it actually differs, so the orbit never fights the finger.
  useEffect(() => {
    const viewer = handle.current;
    if (!ready || viewer === null) return;
    const now = viewer.angles();
    if (now.azimuth !== camera.azimuth || now.elevation !== camera.elevation || now.roll !== camera.roll) {
      viewer.turnTo(camera);
    }
  }, [ready, camera.azimuth, camera.elevation, camera.roll]);

  const bone = selectedBone.value;
  useEffect(() => {
    handle.current?.highlight(bone);
  }, [bone, ready]);

  return <div class="canvas3d" ref={host} aria-label="3D view - drag a limb to pose it, drag empty space to turn the camera" />;
};
