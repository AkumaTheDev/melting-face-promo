#!/bin/bash
# up.sh list.txt: upload every file, 4 batches at once, retry, then report what is missing
R=AkumaTheDev/melting-face-promo; T=cyan-2026-12-27
xargs -a $1 -n 6 -P 4 sh -c 'for k in 1 2 3; do timeout 300 gh release upload '$T' "$@" -R '$R' --clobber >/dev/null 2>&1 && exit 0; sleep 4; done; echo "FAILED $*"' _
gh api --paginate "repos/$R/releases/tags/$T" --jq '.id' | head -1 > rid; gh api --paginate "repos/$R/releases/$(cat rid)/assets?per_page=100" --jq '.[]|select(.state=="uploaded")|.name' | sort > have.txt
echo "on release: $(wc -l < have.txt)"; echo "missing: $(sed 's#.*/##' $1 | grep -v '^$' | sort | comm -23 - have.txt | wc -l)"; date +%T
