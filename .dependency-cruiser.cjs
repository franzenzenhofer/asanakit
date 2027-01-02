// The borders inside the repo, checked by `npm run deps`. One direction of dependencies:
// format, then engine, then outputs, then app.

const ENGINE = '^packages/engine/';

/** The poses as data, and the index of them. */
const LIBRARY = '^packages/library/';

/** Everything that needs three.js: the scene, the model files, the viewer page. */
const THREE = '^packages/three/';

/** Lets a figure come to rest on the floor. */
const PHYSICS = '^packages/physics/';

/** Turns printed pages into the bytes of a PDF. */
const PDF = '^packages/pdf/';

/** The command line, published as `@franzenzenhofer/asanakit` together with every other package. */
const CLI = '^packages/cli/';

/** Puts into Node what the model export expects of a browser. */
const THREE_NODE_ENTRY = '^packages/three/src/node/';

/** A test sits next to the source it tests. */
const TEST = '\\.test\\.ts$';

/** What stands on the packages and is deployed, never published. */
const APP = '^apps/';

/** The code of the Studio, as a browser gets it. */
const STUDIO = '^apps/studio/src/';

/** Where the Studio begins: the page, the page of the building blocks, and what runs in a worker of its own. */
const STUDIO_STARTS = '^apps/studio/src/(main\\.tsx?|kit/main\\.tsx|worker/sw\\.ts|engine/(body|paper)-worker\\.ts)$';

/** Made before the screen that needs them. `families` is for the tab Asanas (E17-18), `sheet-step` for the page of a step (E17-24). */
const STUDIO_WAITING = '^apps/studio/src/engine/(families|sheet-step)\\.ts$';

/** Runs inside Vite, on plain Node, where the name of a package leads to its last build instead of its source. */
const STUDIO_LIBRARY_PLUGIN = '^apps/studio/vite-plugin-library\\.ts$';

/** Everything this repository wrote itself, as opposed to packages and Node. */
const OWN_CODE = '^(packages|apps|scripts|tests)/';

/** Native code, WASM, or a package that only an output needs; with the types that come apart from it. */
const OUTPUT_PACKAGES = 'node_modules/(@types/)?(@resvg/resvg-js|three|@dimforge/rapier3d-compat|pdfkit)/';

/** The physics engine, WASM inside. */
const RAPIER = 'node_modules/@dimforge/rapier3d-compat/';

/** The reader of SVG, for the two that must know what a picture says: the PDF and the PNG. */
const SVG_READER = 'node_modules/@rgrove/parse-xml/';

/** The PDF writer, the font reader and the compression it stands on. */
const PDF_TOOLS = 'node_modules/(@types/pdfkit|pdfkit|fontkit|fflate)/';

/** Reads the arguments, draws a PNG. */
const CLI_TOOLS = 'node_modules/(commander|@resvg/resvg-js)/';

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
      // Its tests may look further: one proves that every id of the vocabulary has its entry in the tables.
      name: 'format-imports-only-core',
      comment: 'The file format outlives the engine and its outputs, so it may depend on neither of them.',
      severity: 'error',
      from: { path: '^packages/engine/src/format/', pathNot: TEST },
      to: { path: OWN_CODE, pathNot: '^packages/engine/src/(core|format)/' },
    },
    {
      // Stricter than naming cli, three, physics and the app: with no way out of the
      // engine, checking each engine file's own imports also covers everything it reaches.
      name: 'engine-imports-only-engine',
      comment: 'The engine runs in a browser and in Node, so it cannot lean on outputs, the CLI or the app.',
      severity: 'error',
      from: { path: ENGINE },
      to: { path: OWN_CODE, pathNot: ENGINE },
    },
    {
      // Node's own modules are allowed: the source reads the folder, and the build turns that into plain text.
      name: 'library-imports-nothing',
      comment: 'The poses are data that any program can use, so they bring neither the engine nor a package with them.',
      severity: 'error',
      from: { path: LIBRARY, pathNot: TEST },
      to: { pathNot: LIBRARY, dependencyTypesNot: ['core'] },
    },
    {
      name: 'three-imports-only-engine',
      comment: 'The 3D outputs stand on the engine alone, so they can be replaced without touching anything else.',
      severity: 'error',
      from: { path: THREE },
      to: { path: OWN_CODE, pathNot: [THREE, ENGINE] },
    },
    {
      // Node's own modules are not on the list either: only the build script, which nobody ships, reads files.
      name: 'three-ships-only-three',
      comment: 'What a consumer or a viewer page loads is the engine, three.js and this package.',
      severity: 'error',
      from: { path: '^packages/three/(src|viewer-src)/', pathNot: TEST },
      to: { pathNot: [THREE, ENGINE, 'node_modules/(@types/)?three/'] },
    },
    {
      name: 'browser-code-avoids-the-node-entry',
      comment: 'A browser has a FileReader of its own; the one for Node must not get into a page.',
      severity: 'error',
      from: { path: [THREE, APP], pathNot: [THREE_NODE_ENTRY, TEST] },
      to: { path: THREE_NODE_ENTRY },
    },
    {
      name: 'only-three-imports-three',
      comment: 'three.js breaks its own API often. One package of ours follows it, and everybody else asks that package.',
      severity: 'error',
      from: { pathNot: THREE },
      to: { path: 'node_modules/(@types/)?three/' },
    },
    {
      name: 'three-by-name-only',
      comment: 'Import @franzenzenhofer/asanakit-three or its entry /viewer or /node. A path into the package makes its inside public.',
      severity: 'error',
      from: { pathNot: THREE },
      to: { path: THREE, dependencyTypesNot: ['aliased-workspace'] },
    },
    {
      name: 'physics-imports-only-engine',
      comment: 'Settling is an option: it takes a solved figure and gives one back, and knows no output and no pose.',
      severity: 'error',
      from: { path: PHYSICS },
      to: { path: OWN_CODE, pathNot: [PHYSICS, ENGINE] },
    },
    {
      name: 'physics-ships-only-rapier',
      comment: 'What somebody who settles a figure loads is the engine, Rapier and this package, in a browser too.',
      severity: 'error',
      from: { path: `${PHYSICS}src/`, pathNot: TEST },
      to: { pathNot: [PHYSICS, ENGINE, RAPIER] },
    },
    {
      name: 'only-physics-imports-rapier',
      comment: 'Rapier is WASM, and its results depend on its version. One package of ours pins it and loads it.',
      severity: 'error',
      from: { pathNot: PHYSICS },
      to: { path: RAPIER },
    },
    {
      name: 'physics-by-name-only',
      comment: 'Import @franzenzenhofer/asanakit-physics. A path into the package makes its inside public.',
      severity: 'error',
      from: { pathNot: PHYSICS },
      to: { path: PHYSICS, dependencyTypesNot: ['aliased-workspace'] },
    },
    {
      name: 'pdf-imports-only-engine',
      comment: 'A PDF is another form of the pages the engine draws, so it needs no pose, no 3D and no command line.',
      severity: 'error',
      from: { path: PDF },
      to: { path: OWN_CODE, pathNot: [PDF, ENGINE] },
    },
    {
      // Node's own modules are not on the list: a phone makes the PDF in its browser.
      name: 'pdf-ships-only-its-tools',
      comment: 'What somebody who makes a PDF loads is the engine, the PDF writer with its tools and this package.',
      severity: 'error',
      from: { path: `${PDF}src/`, pathNot: TEST },
      to: { pathNot: [PDF, ENGINE, PDF_TOOLS, SVG_READER] },
    },
    {
      name: 'only-pdf-imports-pdfkit',
      comment: 'The bytes of a PDF depend on the version of pdfkit. One package of ours pins it and knows its inside.',
      severity: 'error',
      from: { pathNot: PDF },
      to: { path: 'node_modules/(@types/)?pdfkit/' },
    },
    {
      name: 'pdf-by-name-only',
      comment: 'Import @franzenzenhofer/asanakit-pdf. A path into the package makes its inside public.',
      severity: 'error',
      from: { pathNot: PDF },
      to: { path: PDF, dependencyTypesNot: ['aliased-workspace'] },
    },
    {
      name: 'cli-imports-only-packages',
      comment: 'What is published stands on the packages alone, not on the app, the scripts or the tests of the repo.',
      severity: 'error',
      from: { path: CLI },
      to: { path: OWN_CODE, pathNot: '^packages/' },
    },
    {
      name: 'cli-ships-only-its-tools',
      comment: 'What an installed CLI loads is our packages, Node and the three packages it names as its own.',
      severity: 'error',
      from: { path: `${CLI}src/`, pathNot: TEST },
      to: { pathNot: ['^packages/', CLI_TOOLS, SVG_READER], dependencyTypesNot: ['core'] },
    },
    {
      name: 'only-cli-imports-its-tools',
      comment: 'Native code and the reading of arguments belong to the command line. Scripts ask the CLI package for a PNG.',
      severity: 'error',
      from: { pathNot: CLI },
      to: { path: CLI_TOOLS },
    },
    {
      name: 'nobody-builds-on-the-cli',
      comment: 'The CLI is the top: it brings every package and native code, so no package and no page may need it.',
      severity: 'error',
      from: { path: ['^packages/', APP], pathNot: CLI },
      to: { path: CLI },
    },
    {
      name: 'cli-by-name-only',
      comment: 'Import @franzenzenhofer/asanakit, as a consumer does. A path into the package makes its inside public.',
      severity: 'error',
      from: { pathNot: CLI },
      to: { path: CLI, dependencyTypesNot: ['aliased-workspace'] },
    },
    {
      name: 'engine-by-name-only',
      comment: 'Import @franzenzenhofer/asanakit-engine. A path into the package makes its inside public.',
      severity: 'error',
      from: { pathNot: [ENGINE, STUDIO_LIBRARY_PLUGIN] },
      to: { path: ENGINE, dependencyTypesNot: ['aliased-workspace'] },
    },
    {
      name: 'library-by-name-only',
      comment: 'Import @franzenzenhofer/asanakit-library. A path into the package makes its inside public.',
      severity: 'error',
      from: { pathNot: [LIBRARY, STUDIO_LIBRARY_PLUGIN] },
      to: { path: LIBRARY, dependencyTypesNot: ['aliased-workspace'] },
    },
    {
      name: 'engine-imports-no-output-package',
      comment: 'A consumer of the engine must never pull in native code, WASM or a 3D library.',
      severity: 'error',
      from: { path: ENGINE },
      to: { path: OUTPUT_PACKAGES },
    },
    {
      name: 'engine-imports-no-node',
      comment: 'A browser has no Node built-ins, and the engine runs there unchanged.',
      severity: 'error',
      from: { path: ENGINE },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'only-tests-import-vitest',
      comment: 'The test runner is not there when a consumer runs the code.',
      severity: 'error',
      from: { path: ENGINE, pathNot: TEST },
      to: { path: 'node_modules/(vitest|@vitest)/' },
    },
    {
      name: 'nothing-imports-a-test',
      comment: 'A test that other code imports would be compiled into the package.',
      severity: 'error',
      from: {},
      to: { path: TEST },
    },
    {
      name: 'no-cycles',
      comment: 'Files that import each other cannot be understood, tested or moved apart one at a time.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'nothing-imports-an-app',
      comment: 'An app sits on top of the packages, with its tests beside it. What others need of it belongs into a package.',
      severity: 'error',
      from: { pathNot: APP },
      to: { path: APP },
    },
    {
      name: 'studio-asks-its-engine-folder',
      comment: 'One folder of the Studio knows asanakit. The others ask that folder, so a change of the packages ends there.',
      severity: 'error',
      from: { path: STUDIO, pathNot: `${STUDIO}engine/` },
      to: { path: '^packages/' },
    },
    {
      name: 'studio-ships-only-preact',
      comment: 'The page loads Preact, the asanakit packages and its own files. Anything more needs a written reason in the commit.',
      severity: 'error',
      from: { path: STUDIO, pathNot: TEST },
      to: { pathNot: [STUDIO, '^apps/studio/fonts/', '^packages/', 'node_modules/(preact|@preact/signals)/', '^docs/design/(tokens\\.css|logo\\.json)$'] },
    },
    {
      name: 'nothing-builds-on-a-screen',
      comment: 'A screen uses everything and is used by nothing but the start of the app, so it can be replaced alone.',
      severity: 'error',
      from: { path: STUDIO, pathNot: `${STUDIO}(screens/|main\\.tsx?$)` },
      to: { path: `${STUDIO}screens/` },
    },
    {
      name: 'studio-has-no-dead-file',
      comment: 'A file that no page and no worker comes to is read, moved and repaired for nobody.',
      severity: 'error',
      from: { path: STUDIO_STARTS },
      to: { path: STUDIO, pathNot: [TEST, '\\.d\\.ts$', STUDIO_STARTS, STUDIO_WAITING], reachable: false },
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
    // A package of the workspace knows from the root's package.json that the others are part of it too.
    combinedDependencies: true,
    // An `import type` ties two files together as much as any other import does.
    tsPreCompilationDeps: true,
    // Without this, packages that declare their entry points only in `exports` do not resolve.
    // `asanakit-source` leads to the source of our own packages, so no build is needed.
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['asanakit-source', 'import', 'require', 'node', 'default'],
    },
  },
};
