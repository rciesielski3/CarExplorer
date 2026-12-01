#!/usr/bin/env bash
# Fail-loud Google Play 16 KB page-size gate.
# Usage: scripts/verify-16kb.sh path/to/app.aab
# Env:   LLVM_READELF  explicit llvm-readelf path (optional; else searched in
#                      $ANDROID_NDK_ROOT, then every NDK under $ANDROID_HOME/ndk/
#                      and $ANDROID_SDK_ROOT/ndk/). Any NDK's llvm-readelf works:
#                      it only reads ELF program headers.
#
# Requires every LOAD segment of every .so in the 64-bit ABIs (arm64-v8a,
# x86_64) to be aligned to >= 0x4000 (16 KB). 32-bit ABIs (armeabi-v7a, x86)
# are intentionally ignored: the 16 KB requirement only applies to 64-bit.
set -euo pipefail

MIN_ALIGN=$((0x4000))
ABIS=(arm64-v8a x86_64)

fail() { echo "ERROR: $*" >&2; exit 1; }

AAB="${1:-}"
[ -n "$AAB" ] || fail "usage: $0 <path-to.aab>"
[ -f "$AAB" ] || fail "AAB not found: $AAB"

find_readelf() {
  if [ -n "${LLVM_READELF:-}" ]; then
    [ -x "$LLVM_READELF" ] || fail "LLVM_READELF is not executable: $LLVM_READELF"
    echo "$LLVM_READELF"; return
  fi
  local roots=() sdk root cand
  if [ -n "${ANDROID_NDK_ROOT:-}" ]; then roots+=("$ANDROID_NDK_ROOT"); fi
  for sdk in "${ANDROID_HOME:-}" "${ANDROID_SDK_ROOT:-}"; do
    if [ -n "$sdk" ]; then roots+=("$sdk"/ndk/*); fi
  done
  for root in ${roots[@]+"${roots[@]}"}; do
    for cand in "$root"/toolchains/llvm/prebuilt/*/bin/llvm-readelf; do
      if [ -x "$cand" ]; then echo "$cand"; return; fi
    done
  done
  fail "llvm-readelf not found (set LLVM_READELF, ANDROID_NDK_ROOT, or ANDROID_HOME/ANDROID_SDK_ROOT with an NDK installed under ndk/)"
}
READELF="$(find_readelf)"
command -v unzip >/dev/null || fail "unzip not found"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
unzip -q "$AAB" -d "$WORK" || fail "cannot unzip: $AAB"

echo "AAB:      $AAB"
echo "readelf:  $READELF"
echo "Required: all LOAD segments aligned >= 0x4000 in: ${ABIS[*]}"

TOTAL=0
OFFENDERS=()
for abi in "${ABIS[@]}"; do
  dir="$WORK/base/lib/$abi"
  count=0; bad=0
  if [ -d "$dir" ]; then
    while IFS= read -r so; do
      count=$((count + 1))
      # LOAD lines (-lW): Type Offset VirtAddr PhysAddr FileSiz MemSiz Flg Align
      aligns="$("$READELF" -lW "$so" | awk '$1=="LOAD"{print $NF}')" || fail "readelf failed on $so"
      [ -n "$aligns" ] || fail "no LOAD segments found in $so"
      min_ok=1
      for a in $aligns; do
        [[ "$a" =~ ^0x[0-9a-fA-F]+$ ]] || fail "unparsable alignment '$a' in $so"
        if [ $((a)) -lt "$MIN_ALIGN" ]; then min_ok=0; fi
      done
      if [ "$min_ok" -eq 0 ]; then
        bad=$((bad + 1))
        OFFENDERS+=("$abi/$(basename "$so") (align: $(echo "$aligns" | paste -sd, -))")
      fi
    done < <(find "$dir" -type f -name '*.so' | sort)
  fi
  echo "$abi: $count .so checked, $bad misaligned"
  [ "$count" -gt 0 ] || fail "no .so files found under base/lib/$abi in $AAB"
  TOTAL=$((TOTAL + count))
done

if [ "${#OFFENDERS[@]}" -gt 0 ]; then
  echo "Misaligned libraries (need >= 0x4000):" >&2
  printf '  %s\n' "${OFFENDERS[@]}" >&2
  fail "${#OFFENDERS[@]} of $TOTAL libraries are not 16 KB aligned"
fi
echo "OK: all $TOTAL libraries are 16 KB aligned"
