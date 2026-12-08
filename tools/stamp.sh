#!/bin/sh
# Writes version.json: a fingerprint of every file the game loads. index.html compares it with what the
# phone saw last time and re-downloads only the files that changed, so updates show up on the next open
# (iPhone home-screen apps otherwise keep old copies for a while). Run by the pre-commit hook.
cd "$(dirname "$0")/.." || exit 1
{
  printf '{'
  sep=''
  for f in index.html style.css manifest.webmanifest sw.js icon.svg assets/icons.svg js/*.js assets/models/*.glb assets/textures/*.jpg assets/textures/*.webp; do
    [ -f "$f" ] || continue
    printf '%s\n  "%s": "%s"' "$sep" "$f" "$(git hash-object "$f" | cut -c1-10)"
    sep=','
  done
  printf '\n}\n'
} > version.json
