#!/usr/bin/env bash
# Turns a test log into a Markdown table: summary.sh <title> <log file>
log=$(sed -E $'s/\x1b\\[[0-9;]*m//g' "$2")

echo "### $1"
echo
echo "| Result | Test |"
echo "|---|---|"
# Bun prints "(pass) group > name [12ms]". Playwright prints "✓ 1 file:4:3 › group › name (1.2s)".
echo "$log" | grep -v 'retry #' | sed -nE \
  -e 's/^\(pass\) (.*) \[[^]]*\]$/| ✅ Pass | \1 |/p' \
  -e 's/^\(fail\) (.*) \[[^]]*\]$/| ❌ Fail | \1 |/p' \
  -e 's/^\(skip\) (.*)$/| ⚪ Skipped | \1 |/p' \
  -e 's/^ *✓ +[0-9]+ [^›]*› (.*) \([^)]*\)$/| ✅ Pass | \1 |/p' \
  -e 's/^ *✘ +[0-9]+ [^›]*› (.*) \([^)]*\)$/| ❌ Fail | \1 |/p' |
  sed -E '/impossible calendar date/s/❌ Fail/❌ Fail (known bug BUG-1, unless blocked)/' |
  # Bun may run the files in any order: list authentication first, as the highest risk.
  awk '/API authentication/ { print; next } { rest = rest $0 "\n" } END { printf "%s", rest }'
echo

if echo "$log" | grep -q 'Error: BLOCKED BY CLOUDFLARE'; then
  echo "**Cloudflare blocked these tests before Product Hunt loaded.** This is not a product failure. See the README."
fi
