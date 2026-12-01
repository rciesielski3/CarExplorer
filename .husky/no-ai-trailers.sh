#!/bin/sh
# Rejects commit messages that carry AI participation info (trailers, footers, robot emoji).
# A deny-list: it catches the common shapes, it cannot be complete.
msg="$1"
[ -f "$msg" ] || { echo "no-ai-trailers: commit message file not found: $msg" >&2; exit 1; }

fail() {
  echo "no-ai-trailers: rejected, $1" >&2
  exit 1
}

# Check what git will keep: drop everything after the scissors line (commit -v diff)
# and "#" comment lines.
clean=$(mktemp) || exit 1
trap 'rm -f "$clean"' EXIT
sed -e '/^# -* >8 -*$/,$d' -e '/^#/d' "$msg" > "$clean"

AI_NAMES='claude|anthropic|openai|chatgpt|copilot|gemini|cursor|codex|sonnet|opus|haiku|fable|devin|aider|grok|cody|windsurf|deepseek|llama|mistral|qwen'
# "ai" as a whole word (portable, no \b)
AI_WORD='(^|[^[:alnum:]_])ai([^[:alnum:]_]|$)'

# Trailers: the key may be followed by spaces before the colon (git tolerates that).
grep -Eiq "^[[:space:]]*(co-authored-by|assisted-by|generated-by)[[:space:]]*:.*(${AI_NAMES}|${AI_WORD})" "$clean" && fail "AI name in Co-Authored-By/Assisted-By/Generated-By trailer"
grep -Eiq '^[[:space:]]*claude-session[[:space:]]*:' "$clean" && fail "Claude-Session trailer"
# Footers: anchored to the start of a line, so ordinary subjects such as
# "fix: cursor position written with cursor" are not matched.
grep -Eiq "^[[:space:]]*(🤖[[:space:]]*)?(generated|created|written|authored|made)[[:space:]]+(with|by|using)[[:space:]]+[[]?(${AI_NAMES}|ai([^[:alnum:]_]|$))" "$clean" && fail "AI authorship footer"
grep -q '🤖' "$clean" && fail "robot emoji footer"
exit 0
