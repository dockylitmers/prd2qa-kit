#!/usr/bin/env python3
"""Claude Code Stop hook: block the turn while a screen changed after the QA
board's shots were last refreshed.

A screen file counts as changed when git shows it modified or new and its
mtime is newer than the last `bun run prd2qa:shoot` (which writes
.claude/hooks/state/prd2qa-shoot-last.json, also for `--none "<why>"`).

Settings (environment):
  PRD2QA_SCREEN_DIRS   comma-separated folders that hold customer/admin
                       screens, relative to the repository root
                       (default: apps/web/app/,apps/web/features/)
  SKIP_PRD2QA_SHOTS_GUARD=1  turns the guard off for one session.

Register in .claude/settings.json:
  {"hooks": {"Stop": [{"hooks": [{"type": "command",
    "command": "python3 -I $CLAUDE_PROJECT_DIR/.claude/hooks/prd2qa_shots_guard.py"}]}]}}
"""
import json
import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path

SCREEN_EXTENSIONS = (".tsx", ".css")
NOT_SCREEN_PARTS = (".test.", ".stories.", "/testing/", "/api/", "/prd2qa/")


def screen_dirs() -> tuple:
    raw = os.environ.get("PRD2QA_SCREEN_DIRS", "apps/web/app/,apps/web/features/")
    return tuple(d.strip().rstrip("/") + "/" for d in raw.split(",") if d.strip())


def changed_files(project_dir: str) -> list:
    try:
        out = subprocess.run(
            ["git", "-C", project_dir, "status", "--porcelain", "--untracked-files=all"],
            capture_output=True, text=True, timeout=10, check=False,
        ).stdout
    except (OSError, subprocess.SubprocessError):
        return []
    files = []
    for line in out.splitlines():
        path = line[3:].split(" -> ")[-1].strip().strip('"')
        if path:
            files.append(path)
    return files


def last_shoot(project_dir: str) -> float:
    state = Path(project_dir) / ".claude" / "hooks" / "state" / "prd2qa-shoot-last.json"
    try:
        stamp = json.loads(state.read_text()).get("timestamp", "")
        return datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp()
    except (OSError, ValueError, AttributeError):
        return 0.0


def main() -> None:
    try:
        data = json.loads(sys.stdin.read() or "{}")
    except json.JSONDecodeError:
        data = {}
    if os.environ.get("SKIP_PRD2QA_SHOTS_GUARD") == "1" or data.get("stop_hook_active"):
        sys.exit(0)
    project_dir = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()
    dirs = screen_dirs()
    shot_at = last_shoot(project_dir)
    changed = []
    for rel in changed_files(project_dir):
        if not rel.startswith(dirs) or not rel.endswith(SCREEN_EXTENSIONS):
            continue
        if any(part in rel for part in NOT_SCREEN_PARTS):
            continue
        full = Path(project_dir) / rel
        if full.exists() and full.stat().st_mtime > shot_at:
            changed.append(rel)
    if not changed:
        sys.exit(0)
    lines = [
        "BLOCKED: a screen changed but the QA board's shots were not refreshed.",
        f"Changed screen files ({len(changed)}):",
        *[f"  - {f}" for f in changed[:10]],
        "-> With the web app running: `bun run prd2qa:shoot --list`, then",
        "   `bun run prd2qa:shoot <screen> --state <state>` for each shot that changed,",
        "   check the element overlay it prints, and `bun run prd2qa:check`.",
        '-> Nothing visible changed: `bun run prd2qa:shoot --none "<why>"`.',
        "-> Override: SKIP_PRD2QA_SHOTS_GUARD=1",
    ]
    print("\n".join(lines), file=sys.stderr)
    sys.exit(2)


if __name__ == "__main__":
    main()
