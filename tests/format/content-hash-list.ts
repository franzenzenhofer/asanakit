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

const pose = (id: string, more = ''): string => `asanakit: 3\nkind: pose\nid: ${id}\nname: Pose ${id}\n${more}`;

const RIGHT = pose('right', 'shows: right\nfigure: { joints: { shinR: 90 } }\n');

export const HASHED_POSES: readonly HashedDocument[] = [
  { text: pose('bare'), hash: 'sha256:6e346ac74ba90fbb878d7b56f0761d0f273d6f796f7ccde558256d8ca3c338b3' },
  { text: RIGHT, hash: 'sha256:1aa0aa274bc7701bb9f4735bb92493d4d85e5051e6134565329740da82f3aa05' },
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
    hash: 'sha256:86171a3d4fbf9f25dad953793f1aa1380f0ad7ec6086199144d64f9afc1e4f38',
  },
  { text: pose('aim', 'figure: { aim: { spine: { elevation: 80 }, handL: { elevation: 0 }, head: { azimuth: -90, elevation: 0, twist: 15 }, footR: { elevation: 0, twist: 0 } } }\n'), hash: 'sha256:70ebdf00d3b8f4cd808870a0e2fb4f7ec027359a3c0bc8b64868337a60af937f' },
  {
    // Half of the last place, both ways; a number as large as an exponent; a zero with a sign.
    text: pose('numbers', 'figure: { grounded: false, root: { position: [1.0000005, -0.0000005, 1.5], yaw: 0.1, pitch: -33.333333333, roll: -0.0, scale: 0.5 } }\nexpect: [{ apart: [toeL, toeR], atLeast: 1.5e+21 }]\n'),
    hash: 'sha256:b4e61196aa56bcf259144142af346f263abede73530c2f8a75a00be57a56df0c',
  },
  {
    text: pose('letters', 'sanskrit: "Vr\\u0323ks\\u0323a\\u0304sana"\ntranslation: "V\\u1e5bk\\u1e63\\u0101sana, Vr\\u0323ks\\u0323a\\u0304sana"\ndescription: "a\\ttab, a \\"quote\\", a \\\\, a\\nline, \\r, \\u2028, 木 and 🧘"\n'),
    hash: 'sha256:c1378c173ce0dc4d269825ecb2e4c4dc549a7c4eafc04f487cbe8ddd42cd836e',
  },
  {
    text: pose('lists', 'aliases: [Zed, Ada]\ntags: []\ncues: [Breathe, Breathe]\ncontact: [toeR, toeL]\nmuscles: { stretched: [hamstrings, adductors], engaged: [] }\n'),
    hash: 'sha256:57e714c4ae128521c14416a9defc39e8e5323bbd40fda1343b16bfab80b9dd91',
  },
  { text: pose('camera', 'camera: { azimuth: 0, elevation: 10, roll: 0 }\nbreath: exhale\ndrishti: nasagra\nfamily: seated\ndifficulty: 2\nsource: Own\n'), hash: 'sha256:70d61cffe0de064a04d14feae2c4a3bd68655d92b740bd39f7b1eb2d739067bd' },
  { text: pose('props', 'props: [{ type: mat, yaw: 90, width: 0.38 }, { type: ground }, { type: block, at: handTipL, height: 0.2 }, { type: strap, from: toeL, to: handTipL }]\n'), hash: 'sha256:48391252645aa2d45cb1f60fb805d0a0f47320034e1a710d0e5ed47faa70fb22' },
  {
    text: pose('marks', 'annotations: [{ type: angle, at: kneeL, from: hipJointL, to: ankleL, radius: 0.06 }, { type: plumb, at: headTop, dashed: false }, { type: label, at: waist, text: Long, offset: [0.08, 0.04] }]\nx-app: { any: 1 }\n'),
    hash: 'sha256:444557b75f7c0d75fbaf381f477908bf382f6fd312208b8c62cacfe340d984de',
  },
];

const embedded = (text: string): string => text.trimEnd().replaceAll('\n', '\n    ');

export const HASHED_SHEETS: readonly HashedDocument[] = [
  { text: 'asanakit: 3\nkind: sheet\nid: empty\nname: Empty\n', hash: 'sha256:8f2dcf26ff3d20b4816144bd4798db60c85e31fe9ff167fa2a3921fc493e0165' },
  {
    text: `asanakit: 3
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
    hash: 'sha256:119db2846f2f1b1865a16229414b1af2b1203da01f470d759085eef4d544bf5e',
  },
];
