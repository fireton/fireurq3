#!/bin/sh
set -eu

game_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
target_size=26624

build_quest() {
  encoding=$1
  output=$2

  iconv -f UTF-8 -t "$encoding" "$game_dir/banana4.utf8.qst" > "$output"

  current_size=$(wc -c < "$output" | tr -d ' ')
  padding_size=$((target_size - current_size))
  if [ "$padding_size" -lt 0 ]; then
    echo "Quest exceeds the ${target_size}-byte contest limit: $output" >&2
    exit 1
  fi

  if [ "$padding_size" -gt 0 ]; then
    awk -v count="$padding_size" 'BEGIN { printf ";"; for (i = 1; i < count; i++) printf "x" }' >> "$output"
  fi

  final_size=$(wc -c < "$output" | tr -d ' ')
  if [ "$final_size" -ne "$target_size" ]; then
    echo "Failed to build an exact ${target_size}-byte quest: $output" >&2
    exit 1
  fi
}

build_quest WINDOWS-1251 "$game_dir/banana4.win.qst"
build_quest CP866 "$game_dir/banana4.dos.qst"
