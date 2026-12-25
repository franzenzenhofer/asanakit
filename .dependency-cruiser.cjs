// The borders inside the repo, checked by `npm run deps`. One direction of dependencies:
// format, then engine, then outputs, then app.

const ENGINE = '^packages/engine/';

/** Reads pose files with the engine and is held to the same rules, but it is not a part of the engine. */
const LIBRARY = '^src/library/';

/** Tests of the engine's inside. They move into the package next; until then they may look into it. */
const ENGINE_TESTS = '^tests/((anatomy|core|golden|model|props|render|standards)/|solve\\.test\\.ts$)';

/** The app reaches the engine through its alias `@asanakit/*` until it is a package of its own (E2-15). */
const APP = '^editor/';

/** Everything this repository wrote itself, as opposed to packages and Node. */
const OWN_CODE = '^(packages|src|viewer-src|editor|scripts|tests)/';

/** Native code, WASM, or a package that only an output needs; with the types that come apart from it. */
const OUTPUT_PACKAGES = 'node_modules/(@types/)?(@resvg/resvg-js|svgo|three|@dimforge/rapier3d-compat)/';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'core-imports-nothing',
      comment: 'core is the maths everything stands on, so it must not know any other folder of the repo.',
      severity: 'error',
      from: { path: '^packages/engine/src/core/' },
      to: { path: OWN_CODE, pathNot: '^packages/engine/src/core/' },
    },
    {
      name: 'model-imports-only-core',
      comment: 'The file format outlives the engine and its outputs, so it may depend on neither of them.',
      severity: 'error',
      from: { path: '^packages/engine/src/model/' },
      to: { path: OWN_CODE, pathNot: '^packages/engine/src/(core|model)/' },
    },
    {
      // Stricter than naming cli, three, export3d, viewer, physics and editor: with no way out of the
      // engine, checking each engine file's own imports also covers everything it reaches.
      name: 'engine-imports-only-engine',
      comment: 'The engine runs in a browser and in Node, so it cannot lean on outputs, the CLI or the app.',
      severity: 'error',
      from: { path: ENGINE },
      to: { path: OWN_CODE, pathNot: ENGINE },
    },
    {
      name: 'library-imports-only-engine',
      comment: 'Reading a library works in a browser and in Node, so it cannot lean on outputs, the CLI or the app.',
      severity: 'error',
      from: { path: LIBRARY },
      to: { path: OWN_CODE, pathNot: [LIBRARY, ENGINE] },
    },
    {
      name: 'engine-by-name-only',
      comment: 'Import @franzenzenhofer/asanakit-engine. A path into the package makes its inside public.',
      severity: 'error',
      from: { pathNot: [ENGINE, ENGINE_TESTS, APP] },
      to: { path: ENGINE, dependencyTypesNot: ['aliased-workspace'] },
    },
    {
      name: 'engine-imports-no-output-package',
      comment: 'A consumer of the engine must never pull in native code, WASM or a 3D library.',
      severity: 'error',
      from: { path: [ENGINE, LIBRARY] },
      to: { path: OUTPUT_PACKAGES },
    },
    {
      name: 'engine-imports-no-node',
      comment: 'A browser has no Node built-ins, and the engine runs there unchanged.',
      severity: 'error',
      from: { path: [ENGINE, LIBRARY] },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'no-cycles',
      comment: 'Files that import each other cannot be understood, tested or moved apart one at a time.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'nothing-imports-editor',
      comment: 'The app sits on top of the engine; only its own tests look into it.',
      severity: 'error',
      from: { pathNot: '^(editor|tests)/' },
      to: { path: '^editor/' },
    },
    {
      name: 'no-unresolved-imports',
      comment: 'An import the tool cannot follow is one that none of the rules above can check.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // An `import type` ties two files together as much as any other import does.
    tsPreCompilationDeps: true,
    // The app's tsconfig is the one that knows every alias: `@asanakit/*` and the virtual pose module.
    tsConfig: { fileName: 'editor/tsconfig.json' },
    // Without this, packages that declare their entry points only in `exports` do not resolve.
    // `asanakit-source` leads to the source of our own packages, so no build is needed.
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['asanakit-source', 'import', 'require', 'node', 'default'],
    },
  },
};
