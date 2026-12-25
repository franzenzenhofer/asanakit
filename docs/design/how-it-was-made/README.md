# How this design was made

The design in `docs/design/` was made by Codex `gpt-6.3-astra` at reasoning effort xhigh, with its built-in
image generation, on 2026-12-25, in one Codex session with three prompts. These are the exact prompts, so the
job can be repeated.

- `01-brief.md`: the first prompt (`codex exec -m gpt-6.3-astra -c model_reasoning_effort=xhigh --enable
  image_generation --sandbox workspace-write`, with five engine renders attached). One sentence in it is
  wrong: the grey limbs are the left side of the body, not the far side. `03-continue.md` corrects it.
- `02-correction.md`: the owner rejected the first figure (a rigid pictogram with a filled head). This prompt
  resumed the session with the traditional hand-drawn stick figure as the rule. The rejected images are not
  in the repo.
- `03-continue.md`: the run stopped after 4 of 18 images when the Codex workspace ran out of credits. This
  prompt finished the job, and added the owner's two later rules: no fallbacks, no legacy.
- `resume.sh`: the command that ran `03-continue.md`. It resumes the session through `codex-team+` (the team
  login, `CODEX_HOME=~/.codex-arthur`), which had credits.

The reference images given to Codex are engine output: `npm run dev -- render <pose> --style stick`.
`docs/design/figure-reference.png` is twelve of them on one sheet.

The Codex session lives on the Mac where it ran, session `01a2ad16-2faa-7c71-8ef8-065027464cb8`: the first
two prompts under `~/.codex/sessions`, the whole session including the third under `~/.codex-arthur/sessions`.
If that session is gone, start a new one with the three prompts in order.

The 18 PNG originals are not in the repo; the WebP copies in `docs/design/mockups/` are `cwebp -q 86` of
them, with the content credentials removed.
