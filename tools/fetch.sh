#!/bin/sh
# Save pages into raw/pages/<md5>.html and print file, size, url. Usage: tools/fetch.sh URL...
UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36"
for u in "$@"; do f=raw/pages/$(printf %s "$u" | md5 | cut -c1-8).html; [ -s "$f" ] || curl -sL -m 40 -A "$UA" "$u" -o "$f"; echo "$f $(wc -c <"$f") $u"; done
