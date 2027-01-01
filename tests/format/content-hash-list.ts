/*
 * The hash of 10 poses and 2 sheets, which every machine must give. The documents are made for this list and are no
 * asanas: a bundled pose gets repaired, and this list must only fail when the hash of unchanged content changes. A hash
 * that has gone out is written in sheets of other people, so an entry changes only together with the spec, and no longer once a
 * release has published this version of the format (docs/spec/PROMISE.md). New entries may be added.
 */
export interface HashedDocument {
  readonly text: string;
  readonly hash: string;
}

const pose = (id: string, more = ''): string => `asanakit: 4\nkind: pose\nid: ${id}\nname: Pose ${id}\n${more}`;

const RIGHT = pose('right', 'shows: right\nfigure: { joints: { shinR: 90 } }\n');

export const HASHED_POSES: readonly HashedDocument[] = [
  { text: pose('bare'), hash: 'sha256:c5ea5611e2e1d5683eee38b2a719e35679a98b9f8edf0cdfc0716539b6bdd20e' },
  { text: RIGHT, hash: 'sha256:8c1a9b9273bda4aace585af092246b0eb94409130a2d8749b71c1a651b0158df' },
  {
    text: pose('joints', `figure:
  joints:
    spine: { extend: 12.5, adduct: 3 }
    neck: 0
    head: 0.0000004
    shinL: { flex: 60 }
    upperArmL: { abduct: 90, internalRotation: 45 }
    upperArmR: { flex: 0, abduct: 90, externalRotation: 45 }
`),
    hash: 'sha256:62765f305ac90a10f7e66b82c5c9d4165231e264714ba8ee94b3df3b9d465f55',
  },
  { text: pose('aim', 'figure: { aim: { spine: { elevation: 80 }, handL: { elevation: 0 }, head: { azimuth: -90, elevation: 0, twist: 15 }, footR: { elevation: 0, twist: 0 } } }\n'), hash: 'sha256:08ee311049ead574cfd4584bd7659f79903cfe8bebe9e55268f1e22a17fa7584' },
  {
    // Half of the last place, both ways; a number as large as an exponent; a zero with a sign.
    text: pose('numbers', 'figure: { grounded: false, root: { position: [1.0000005, -0.0000005, 1.5], yaw: 0.1, pitch: -33.333333333, roll: -0.0, scale: 0.5 } }\nexpect: [{ apart: [toeL, toeR], atLeast: 1.5e+21 }]\n'),
    hash: 'sha256:bec77314977258197c41578ef8fc083f5bccff305cd77ce1a2e000719d8300b6',
  },
  {
    text: pose('letters', 'sanskrit: "Vr\\u0323ks\\u0323a\\u0304sana"\ntranslation: "V\\u1e5bk\\u1e63\\u0101sana, Vr\\u0323ks\\u0323a\\u0304sana"\ndescription: "a\\ttab, a \\"quote\\", a \\\\, a\\nline, \\r, \\u2028, 木 and 🧘"\n'),
    hash: 'sha256:d74bd5ab8ab46f71e307cadb6047133293ec29196c39aa42bbed0087c0befac5',
  },
  {
    text: pose('lists', 'aliases: [Zed, Ada]\ntags: []\ncues: [Breathe, Breathe]\ncontact: [toeR, toeL]\nmuscles: { stretched: [hamstrings, adductors], engaged: [] }\n'),
    hash: 'sha256:de66dcb51bc5c0167627e94f272d91e3d6f3dbdeb86131e2b65b5fce790a4ec4',
  },
  { text: pose('camera', 'camera: { azimuth: 0, elevation: 10, roll: 0 }\nbreath: exhale\ndrishti: nasagra\nfamily: seated\ndifficulty: 2\nsource: Own\n'), hash: 'sha256:38e6c7b6ce0f9ec0bc30653ad15dc2c6733e8282865fe704f996364b1212a670' },
  { text: pose('props', 'props: [{ type: mat, yaw: 90, width: 0.38 }, { type: ground }, { type: block, at: handTipL, height: 0.2 }, { type: strap, from: toeL, to: handTipL }]\n'), hash: 'sha256:c74a773486ba8ce8cbdba22e2b002496d91520935e65f2302f73076d205ce509' },
  {
    text: pose('marks', 'annotations: [{ type: angle, at: kneeL, from: hipJointL, to: ankleL, radius: 0.06 }, { type: plumb, at: headTop, dashed: false }, { type: label, at: waist, text: Long, offset: [0.08, 0.04] }]\nx-app: { any: 1 }\n'),
    hash: 'sha256:ca9185b194d7d3f71aa63ece5c47e4d5014d5b3102fed3ef73387fafdb2fab02',
  },
];

const embedded = (text: string): string => text.trimEnd().replaceAll('\n', '\n    ');

export const HASHED_SHEETS: readonly HashedDocument[] = [
  { text: 'asanakit: 4\nkind: sheet\nid: empty\nname: Empty\n', hash: 'sha256:175572754852264a5be7e88e237ef95317d5fa6ae699e592c8e89c4962b01797' },
  {
    text: `asanakit: 4
kind: sheet
id: morning
name: Morning
footer: Ada
startSide: left
sections:
  - name: One
    steps:
      - { pose: right, side: both, count: 5, breath: exhale }
      - { pose: bare, count: 1, side: none, note: Rest }
  - name: Two
    steps: []
poses:
  - ${embedded(RIGHT)}
  - ${embedded(pose('bare'))}
`,
    hash: 'sha256:3dd218abde1329f5e20ae7223b45afa951e57adc5364dac6ea63c7b768692cc5',
  },
];
