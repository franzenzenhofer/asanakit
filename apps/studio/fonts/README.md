# The serif of the Studio

EB Garamond, for names, titles, sections and the cue of the teacher. Licence: SIL Open Font License 1.1, in `OFL.txt`. It has no reserved font name,
so a changed file may keep it. No picture uses it: sheets, PNG and PDF have the font in `packages/engine/fonts`.

- Source: https://github.com/octaviopardo/EBGaramond12, commit `106a4a6d377987459ae5e68673a4570f13b957fb`, folder `fonts/ttf`
- Changed: only the letters somebody may write a name with are left (Latin with every mark, Greek, Cyrillic, punctuation), which makes a file less than half as large

| File | Its source, SHA-256 | This file, SHA-256 |
|---|---|---|
| `EBGaramond-Regular.ttf` | `2028dc06d3c130b4761693481436a32a8e35ed500bf58c25c53de004106125b8` | `4fd3adcd5c007d1954be5bad607a22498e4e7fd29f951a7f1b80745077621c58` |
| `EBGaramond-Italic.ttf` | `d4ad1d0a9390d26d6d3f176117a1d121441edb8c8632bfca52cfad084b9059cb` | `51f20f4d8562425b10f7ead88b5a2c11e95a75677643e77624537e8bb50dc297` |

Made with fonttools 4.62.1, for each of the two files:

```bash
pyftsubset EBGaramond-Regular.ttf --output-file=apps/studio/fonts/EBGaramond-Regular.ttf --name-IDs='*' \
  --layout-features=kern,liga,mark,mkmk,ccmp,locl \
  --unicodes=U+20-7E,U+A0-24F,U+2B0-2FF,U+300-36F,U+370-3FF,U+400-52F,U+1E00-1FFF,U+2010-2044,U+2070-209F,U+20AC,U+2122,U+2190-2193,U+2212
```

`src/engine/typeface.test.ts` checks that no letter of Sanskrit and of the Library is missing.
