#!/bin/bash
# Finish the design job: resume the Codex session that made this design and give it 03-continue.md.
# Codex runs through `codex-team+` (the team@ ChatGPT login, CODEX_HOME=~/.codex-arthur), by the owner's order
# of 2026-12-25, because the default login's workspace was out of credits. The session file was copied from
# ~/.codex/sessions into ~/.codex-arthur/sessions so that the resume keeps the whole design conversation.
# A one-word test runs first; when Codex does not answer "ok" the script stops with the answer (no waiting,
# no other model).
# Run from anywhere on the Mac that holds the Codex session: bash docs/design/how-it-was-made/resume.sh
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
REFS="$REPO/out/design-refs"
LOG="$REPO/out/design-codex-resume.log"
CODEX="$HOME/.local/bin/codex-team+"
SESSION=01a2ad16-2faa-7c71-8ef8-065027464cb8
MAX_SECONDS=7200

answer=$(timeout 120 "$CODEX" exec -m gpt-6.3-astra -c model_reasoning_effort=low --skip-git-repo-check "Reply with one word: ok" 2>&1 | tail -5)
if ! echo "$answer" | grep -qi "^ok"; then
  echo "$(date '+%H:%M') Codex does not answer: $(echo "$answer" | tail -1 | cut -c1-160)"
  exit 4
fi
echo "$(date '+%H:%M') Codex answers, resuming the design session"
cd "$REPO" || exit 3
timeout "$MAX_SECONDS" "$CODEX" exec resume "$SESSION" \
  -c model="gpt-6.3-astra" \
  -c model_reasoning_effort=xhigh \
  --enable image_generation \
  -i "$REPO/docs/design/figure-reference.png" \
  -i "$REFS/owner-says-these-are-good.png" \
  -i "$REFS/stick/virabhadrasana-b.png" \
  - < "$HERE/03-continue.md" > "$LOG" 2>&1
code=$?
echo "$(date '+%H:%M') resume run ended with exit code $code; mockups: $(ls "$REPO/docs/design/mockups" | wc -l | tr -d ' ')"
if grep -q -E "^ERROR" "$LOG"; then echo "Codex reported: $(grep -E "^ERROR" "$LOG" | tail -1 | cut -c1-200)"; fi
exit $code
