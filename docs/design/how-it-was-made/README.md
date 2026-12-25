# How this design was made

The design in `docs/design/` was made by Codex `gpt-6.3-astra` at reasoning effort xhigh, with its built-in
image generation, on 2026-12-25. These are the exact prompts, so the job can be repeated or continued.

- `01-brief.md`: the first prompt (`codex exec -m gpt-6.3-astra -c model_reasoning_effort=xhigh --enable
  image_generation --sandbox workspace-write`, with five engine renders attached).
- `02-correction.md`: the owner rejected the first figure (a rigid pictogram with a filled head). This prompt
  resumed the session with the traditional hand-drawn stick figure as the rule. The rejected images are not
  in the repo.
- `03-continue.md`: the run stopped when the Codex workspace ran out of credits. This prompt finishes it.
- `resume.sh`: waits until Codex answers again, then resumes the session with `03-continue.md`.

The reference images given to Codex are engine output: `npx tsx src/cli/index.ts render <pose> --style stick`.
`docs/design/figure-reference.png` is twelve of them on one sheet.

The Codex session lives on the Mac where it ran (`~/.codex`, session `01a2ad16-2faa-7c71-8ef8-065027464cb8`).
If that session is gone, start a new one with the three prompts in order.
