# Physics

Physics is never written by hand here: Rapier does it, only when somebody asks for it (`--settle`), after the pose is solved.

- `settlePose` and `settleSkeleton` move and turn the figure as one rigid body. The joints stay as they were written, and the pose data is
  never changed. Without them a figure stands on its lowest point, which the engine does alone.
- Rapier is loaded by the first figure that settles, not by the import of this package. `src/world.ts` is the one place that touches it,
  and `tests/physics/lazy.test.ts` watches that.
- Rapier is pinned exactly, because the result depends on its version. A settled figure is the same on one machine and may differ on
  another, so it never becomes a golden.
