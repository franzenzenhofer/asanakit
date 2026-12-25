#!/bin/bash
# Finish the design job: wait until Codex gpt-6.3-astra answers again (the workspace was out of credits on
# 2026-12-25), then resume the Codex session that made this design and give it 03-continue.md.
# Tries every 20 minutes for at most 12 hours. Prints one line per state change; exits when the run ends.
# Run from anywhere on the Mac that holds the Codex session: bash docs/design/how-it-was-made/resume.sh
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
REFS="$REPO/out/design-refs"
LOG="$REPO/out/design-codex-resume.log"
SESSION=01a2ad16-2faa-7c71-8ef8-065027464cb8
TRIES=36
for i in $(seq 1 $TRIES); do
  answer=$(timeout 120 codex exec -m gpt-6.3-astra -c model_reasoning_effort=low --skip-git-repo-check "Reply with one word: ok" 2>&1 | tail -5)
  if echo "$answer" | grep -q "out of credits"; then
    echo "$(date '+%H:%M') try $i of $TRIES: still out of credits"
    sleep 1200
    continue
  fi
  if echo "$answer" | grep -qi "^ok"; then
    echo "$(date '+%H:%M') try $i: Codex answers, resuming the design session"
    cd "$REPO" || exit 3
    timeout 5400 codex exec resume "$SESSION" \
      -c model="gpt-6.3-astra" \
      -c model_reasoning_effort=xhigh \
      -c sandbox_mode="workspace-write" \
      --enable image_generation \
      -i "$REPO/docs/design/figure-reference.png" \
      -i "$REFS/owner-says-these-are-good.png" \
      -i "$REFS/stick/virabhadrasana-b.png" \
      - < "$HERE/03-continue.md" > "$LOG" 2>&1
    code=$?
    echo "$(date '+%H:%M') resume run ended with exit code $code; mockups: $(ls "$REPO/docs/design/mockups" | wc -l | tr -d ' ')"
    if grep -q "out of credits" "$LOG"; then echo "ran out of credits again during the run"; fi
    exit $code
  fi
  echo "$(date '+%H:%M') try $i: unexpected answer: $(echo "$answer" | tail -1 | cut -c1-160)"
  sleep 1200
done
echo "gave up after $TRIES tries: Codex never answered"
exit 4
