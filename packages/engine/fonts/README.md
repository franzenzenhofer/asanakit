# The font of every picture

Source Sans 3 by Adobe, version 3.052, static TrueType files, unchanged. Licence: SIL Open Font License 1.1, in
`LICENSE.md`. "Source" is a reserved font name: a changed file (a subset too) must not carry it.

- Release: https://github.com/adobe-fonts/source-sans/releases/tag/3.052R
- Archive: `TTF-source-sans-3.052R.zip`, SHA-256 `1b0dd1ec44b39f1dd98bbd153a1a3815f083639874ddee02c842bd601bad3d21`
- Licence file: https://github.com/adobe-fonts/source-sans/blob/3.052R/LICENSE.md

| File | Weight and style | SHA-256 |
|---|---|---|
| `SourceSans3-Regular.ttf` | 400 | `4644c81b86ec9caaa76b634889968ed3c4f4f52f054855933acc7c2b21e53b0f` |
| `SourceSans3-It.ttf` | 400 italic | `192afd78f0f54a3c69eaf02d43f4d9a821e9d6110e41d3d25d61a7385cd580e4` |
| `SourceSans3-Medium.ttf` | 500 | `a7af35c1cab5dd0b29d742f86f2edfdf83fa7ec213643e765c5c51a2dc24edbc` |
| `SourceSans3-Semibold.ttf` | 600 | `a3f4f8dcf343a8f24dc61951de93f3ba1558b15cd250ba24af8a40e957081b7d` |
| `SourceSans3-Bold.ttf` | 700 | `9214b9d95e4231c609802815c2646c98174e2102d0d37f88978a7f8e71006e6a` |

`src/render/font.ts` lists the faces that pictures use. No picture uses Medium: it is for the titles of the Studio. Why static files: resvg, which draws the PNG, shows only the lightest weight of
the variable font (tried with `@resvg/resvg-js` 2.6.2).
