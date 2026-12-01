#!/usr/bin/env bash
set -euo pipefail
# Run only on an isolated Linux environment, with Java 21, Node 22, Python3 and Chrome.
repo="$(git rev-parse --show-toplevel)"
tools="$repo/tests/p0-capacity"
baseline="${1:?baseline SHA}"
candidate="${2:?candidate SHA}"
mode="${3:?normal or stress}"
players="${4:-20}"
rounds="${5:-12}"
profile="${6:-p0}"
fault="${7:-none}"
[[ "$fault" == none || "$fault" == reload ]]
if [[ "$fault" == reload ]]; then [[ "$profile" == p1 && "$players" == 20 && "$rounds" == 6 && "$mode" == normal ]]; fi
export MOQI_CAPACITY_FAULTS="$fault"
[[ "$rounds" == 6 || "$rounds" == 8 || "$rounds" == 10 || "$rounds" == 12 ]]
[[ "$profile" == p0 || "$profile" == p1 ]]
if [[ "$profile" == p0 ]]; then [[ "$rounds" == 12 ]]; fi
if [[ "$profile" == p1 ]]; then [[ "$baseline" == ba30784f967658eb27343f5a0a3fc752469b7d09 ]]; fi
export MOQI_BROWSER_ROUNDS="$rounds" MOQI_CAPACITY_PROFILE="$profile"
[[ "$players" == 20 || "$players" == 30 || "$players" == 50 ]]
export MOQI_BROWSER_CAPACITY="$players"
[[ "$baseline" =~ ^[0-9a-f]{40}$ && "$candidate" =~ ^[0-9a-f]{40}$ ]]
[[ "$mode" == normal || "$mode" == stress ]]
git -C "$repo" cat-file -e "$baseline^{commit}"
git -C "$repo" cat-file -e "$candidate^{commit}"
work="$(mktemp -d "${RUNNER_TEMP:-/tmp}/moqi-capacity.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
# Reuse the repository's npm ci-pinned firebase-tools. Install Playwright once
# into this isolated temporary directory, not the source tree.
npm install --prefix "$work" --no-save --no-package-lock --no-audit --no-fund playwright@1.65.1
export NODE_PATH="$work/node_modules"
export CI=1
export FIREBASE_CLI_DISABLE_UPDATE_CHECK=true
export GCLOUD_PROJECT=demo-moqi-accept
node --test "$tools/meter.test.cjs"
python3 "$tools/coverage-count.test.py"
if [[ "$profile" == p1 ]]; then
  node --test "$tools/capacity-model.test.cjs"
  python3 "$tools/compare.test.py"
fi
unset GOOGLE_APPLICATION_CREDENTIALS FIREBASE_TOKEN
# Each case starts a fresh emulator process with identical settings.
versions=(baseline candidate)
# The baseline does not support 30/50. Never fabricate a large-room baseline.
if [[ "$profile" == p0 && "$players" != 20 ]]; then versions=(candidate); fi
for version in "${versions[@]}"; do
  if [[ "$version" == baseline ]]; then sha="$baseline"; else sha="$candidate"; fi
  case_dir="$work/$version"
  mkdir -p "$case_dir/new"
  git -C "$repo" archive "$sha" | tar -x -C "$case_dir/new"
  cp "$tools"/{capacity.cjs,meter.js,coverage-count.py,prepare-sdk.py,firebase.json} "$case_dir/"
  (
    cd "$case_dir"
    python3 prepare-sdk.py
    node --check capacity.cjs
    node --check meter.js
    # Previous 50/stress failed three times with Java heap space. Adjust only
    # that isolated JVM, within actual runner/cgroup memory limits.
    if [[ "$players" == 50 && "$mode" == stress ]]; then
      mem_kb="$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)"
      for limit_file in /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory/memory.limit_in_bytes; do
        if [[ -r "$limit_file" ]]; then
          limit="$(cat "$limit_file")"
          if [[ "$limit" =~ ^[0-9]+$ ]] && [[ "$limit" -gt 0 ]] && [[ "$limit" -lt $((mem_kb*1024)) ]]; then mem_kb=$((limit/1024)); fi
        fi
      done
      # Leave at least 60% of runner memory for 50 Chrome contexts and Node.
      heap_mib=$((mem_kb/1024*40/100))
      if (( heap_mib > 6144 )); then heap_mib=6144; fi
      if (( heap_mib < 3072 )); then echo "Insufficient free-runner memory limit for isolated heap diagnostic: ${mem_kb} KiB"; exit 1; fi
      export JAVA_TOOL_OPTIONS="-Xms512m -Xmx${heap_mib}m -Xlog:gc*:file=gc-capacity.log"
      echo "CAPACITY_JVM memory_limit_kib=$mem_kb heap_mib=$heap_mib"
      java -XshowSettings:vm -version
    fi
    command=("$repo/node_modules/.bin/firebase" emulators:exec --config firebase.json --project demo-moqi-accept --only auth,firestore "node capacity.cjs $mode")
    if [[ "$profile" == p1 ]]; then command=(timeout --kill-after=30s 30m "${command[@]}"); fi
    if ! "${command[@]}"; then
      # Keep failures fail-closed, but report only relevant local JVM exception classes.
      if [[ -f firestore-debug.log ]]; then
        grep -Eo 'java\.lang\.(OutOfMemoryError|StackOverflowError|IllegalArgumentException|IllegalStateException)|com\.google\.protobuf\.[[:alnum:]_]+Exception|RESOURCE_EXHAUSTED|GC overhead limit exceeded|Java heap space' firestore-debug.log | sort | uniq -c || true
      fi
      if [[ -f gc-capacity.log ]]; then tail -n 12 gc-capacity.log; fi
      exit 1
    fi
    if [[ -f gc-capacity.log ]]; then tail -n 12 gc-capacity.log; fi
    if [[ "$profile" == p1 ]]; then
      python3 coverage-count.py "$mode-before.json" "$mode-after.json" new/firestore.rules > "$mode-rules.json"
    else
      python3 coverage-count.py "$mode-before.json" "$mode-after.json" > "$mode-rules.json"
    fi
    printf 'P0_CASE %s %s %s\n' "$version" "$sha" "$mode"
    cat "$mode-result.json" "$mode-rules.json"
    printf '\n'
  )
done
if [[ "$profile" == p1 ]]; then
  comparison="$(python3 "$tools/compare.py" --paired-p1 "$work/baseline" "$work/candidate" "$mode" "$players" "$rounds" "$fault")"
  printf 'P1_PAIR baseline=%s candidate=%s players=%s rounds=%s mode=%s\n%s\n' "$baseline" "$candidate" "$players" "$rounds" "$mode" "$comparison"
elif [[ "$players" == 20 ]]; then
  comparison="$(python3 "$tools/compare.py" "$work/baseline" "$work/candidate" "$mode")"
  printf 'P0_PAIR baseline=%s candidate=%s mode=%s\n%s\n' "$baseline" "$candidate" "$mode" "$comparison"
else
  comparison="$(python3 "$tools/compare.py" --candidate-only "$work/candidate" "$mode" "$players")"
  printf 'P0_LARGE candidate=%s players=%s mode=%s\n%s\n' "$candidate" "$players" "$mode" "$comparison"
fi
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  {
    if [[ "$profile" == p1 ]]; then
      printf '### P1 paired capacity: %s players · %s rounds · %s\n\nBaseline: `%s` · Candidate: `%s`\n\n' "$players" "$rounds" "$mode" "$baseline" "$candidate"
    elif [[ "$players" == 20 ]]; then
      printf '### P0 capacity comparison: %s\n\nBaseline: `%s` · Candidate: `%s`\n\n' "$mode" "$baseline" "$candidate"
    else
      printf '### P0 candidate-only capacity: %s players · %s\n\nCandidate: `%s`\n\n' "$players" "$mode" "$candidate"
    fi
    printf '```json\n%s\n```\n' "$comparison"
  } >> "$GITHUB_STEP_SUMMARY"
fi
