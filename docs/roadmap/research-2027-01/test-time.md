# Where the picture tests spend their time (2027-01-02)

Ticket E16-01. Measured on the code of commit cc068a52 with Vitest 5.1.2. No test was changed for it.

## Result

- The ten slowest files of `tests/render` take 6,196 of the 7,485 s of the folder in the log of the last full run: 83 %.
- **Drawing is 52 % of their time, the checks are 34 %, reading the printed paths is 5 %.** Cleaning up memory takes most of the rest.
- It is not one cause. In `in-front` the check is 77 %, and nearly all of it is one function. In `last-bit`, `head`, `muscle-layers` and
  `muscles-in-sight` 80 to 90 % is drawing, where a faster helper of the tests cannot help.
- Alone and without coverage the ten files take 1,979 s. In the full run they took 6,196 s, 3.1 times as long. That run counts coverage and has
  several workers, and it was on another, busy machine. So the factor is a hint, and how much is due to which of the three was not measured.

## The table

Seconds on GitHub, each file alone with one worker, twice on the same runner. Each file had a runner of its own; the parts are of the first run. "Full run" is the log with coverage.

| File | Full run | Alone | Again | Drawing | Reading | Check | Memory | Repair |
|---|---|---|---|---|---|---|---|---|
| `in-front` | 1,394 s | 572.9 s | 576.3 s | 57.0 s (10 %) | 5.4 s (1 %) | 438.8 s (77 %) | 70.4 s (12 %) | faster helper: 421 s are `isFilled`, asked for every point again; the edge of a shape is worked out once for each shape it is compared with |
| `contour` | 802 s | 315.3 s | 313.1 s | 149.3 s (47 %) | 25.6 s (8 %) | 119.9 s (38 %) | 19.2 s (6 %) | shared picture (several checks draw the same view), then a faster helper (`windingAt`, `isNear`) |
| `last-bit` | 765 s | 269.1 s | 271.9 s | 242.4 s (90 %) | 5.2 s (2 %) | 3.5 s (1 %) | 16.8 s (6 %) | fewer places to ask in the quick gate, all of them in the sweep |
| `tone-border` | 745 s | 237.9 s | 234.8 s | 200.5 s (84 %) | 11.0 s (5 %) | 3.0 s (1 %) | 22.2 s (9 %) | shared picture: five tests draw the same one |
| `head` | 706 s | 173.9 s | 168.4 s | 154.8 s (89 %) | 1.0 s (1 %) | 1.5 s (1 %) | 15.7 s (9 %) | fewer places to ask in the quick gate, all of them in the sweep |
| `remainders` | 510 s | 79.6 s | 78.0 s | 41.2 s (52 %) | 3.5 s (4 %) | 28.8 s (36 %) | 5.2 s (7 %) | faster helper, then fewer places in the quick gate |
| `hands-and-feet` | 418 s | 120.6 s | 125.6 s | 46.3 s (38 %) | 3.6 s (3 %) | 60.4 s (50 %) | 9.4 s (8 %) | faster helper: `isFilled` again |
| `muscles-in-sight` | 330 s | 66.0 s | 65.9 s | 53.6 s (81 %) | 0.1 s (0 %) | 4.4 s (7 %) | 7.0 s (11 %) | fewer places to ask in the quick gate, all of them in the sweep |
| `muscle-layers` | 292 s | 65.6 s | 68.3 s | 58.6 s (89 %) | 0.1 s (0 %) | 0.2 s (0 %) | 5.9 s (9 %) | fewer places to ask in the quick gate, all of them in the sweep |
| `sheet-cell` | 234 s | 78.1 s | 78.9 s | 19.1 s (24 %) | 34.1 s (44 %) | 13.3 s (17 %) | 10.8 s (14 %) | faster helper: `cellIn` splits all pages again for every cell, and `widthOf` measures the same words again |
| all ten | 6,196 s | 1,979.0 s | 1,981.2 s | 1,022.8 s (52 %) | 89.6 s (5 %) | 673.8 s (34 %) | 182.6 s (9 %) | |

The parts do not add up to the whole: reading the library and the start, together about a second for each file, are left out.

## How to repeat it

```bash
npx tsx scripts/test-time.ts --functions tests/render/in-front.test.ts
```

It runs each given file alone with the profiler of Node, sorts every sample by the innermost function of ours, and prints one row. `--functions`
adds the functions that take longest. It has a Vitest configuration of its own, because Vitest hands the options of the profiler to no worker of a project.

## How sure this is

- Two runs on the same runner differ by at most 4 % (ten files). In an earlier measurement with eight of the files twice it was 9 % at most.
- Two runners differ much more: `tone-border` took 158 s on one and 238 s on another, `sheet-cell` 120 s and 78 s. So compare shares, or
  seconds of one runner, never seconds of two.
