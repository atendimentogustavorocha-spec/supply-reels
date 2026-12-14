#!/usr/bin/env bash
# Hospeda o video num link publico que o Instagram aceite. Imprime a URL.
f="$1"
try() { echo "tentando $1" >&2; }
try catbox
u=$(curl -s -m 120 -F reqtype=fileupload -F "fileToUpload=@$f" https://catbox.moe/user/api.php); echo "catbox: $u" >&2
case "$u" in https://*) echo "$u"; exit 0;; esac
try litterbox
u=$(curl -s -m 120 -F reqtype=fileupload -F time=72h -F "fileToUpload=@$f" https://litterbox.catbox.moe/resources/internals/api.php); echo "litterbox: $u" >&2
case "$u" in https://*) echo "$u"; exit 0;; esac
try uguu
u=$(curl -s -m 120 -F "files[]=@$f" https://uguu.se/upload | jq -r '.files[0].url // empty' 2>/dev/null); echo "uguu: $u" >&2
case "$u" in https://*) echo "$u"; exit 0;; esac
try tmpfiles
u=$(curl -s -m 120 -F "file=@$f" https://tmpfiles.org/api/v1/upload | jq -r '.data.url // empty' 2>/dev/null); echo "tmpfiles: $u" >&2
case "$u" in https://tmpfiles.org/*) echo "${u/tmpfiles.org\//tmpfiles.org/dl/}"; exit 0;; esac
exit 1
