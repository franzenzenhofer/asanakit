#!/bin/bash
# Three rounds of all pictures, and how many differ.
cd apps/studio
for i in 1 2 3; do mkdir /tmp/out$i; PICTURES_TO=/tmp/out$i PICTURE_SHARES=4 npx vitest run --config vitest.pictures.config.ts --reporter=dot 2>&1 | grep -E "FAIL|Error|Tests  |Duration"; done
ls /tmp/out1 | wc -l
for i in 2 3; do diff -rq /tmp/out1 /tmp/out$i; done | sort > /tmp/differ; cut -c1-220 /tmp/differ
echo "differ: $(wc -l < /tmp/differ)"
mkdir -p /tmp/seen; grep -o "/tmp/out1/[^']*png" /tmp/differ | sort -u | while read -r f; do n=$(basename "$f"); for i in 1 2 3; do cp "/tmp/out$i/$n" "/tmp/seen/$n.$i.png" 2>/dev/null; done; done; true
