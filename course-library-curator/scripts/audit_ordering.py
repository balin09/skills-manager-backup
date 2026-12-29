#!/usr/bin/env python3
"""Read-only course library scanner and ordering auditor.

Usage:
    python audit_ordering.py "<path1>" ["<path2>" ...] [--max-depth 3] [--json out.json]

Detects:
  - Total files, video counts, sizes (ignoring node_modules/.venv/venv/.git bloat)
  - node_modules / .venv / venv directory counts (flags dev repos masquerading as courses)
  - Unextracted archive files (.rar, .zip, .7z) at root/shallow levels
  - Extra single-child wrapper folders
  - Ordering issues: unnumbered dirs/videos, mixed numbering, bad zero-padding
    (1, 10, 2), duplicate numbers, gaps, mixed prefix styles, leading spaces
  - Bold/mathematical Unicode folder names breaking alphabetical sort
  - HTML scrape timestamps (HH:MM:SS / HH：MM：SS) available to recover true order
"""

import argparse
import json
import os
import re
import unicodedata
from collections import Counter, defaultdict

VIDEO_EXTS = {".mp4", ".mkv", ".mov", ".webm", ".avi"}
ARCHIVE_EXTS = {".rar", ".zip", ".7z"}
NOISE_FILES = {".ds_store", "thumbs.db", "desktop.ini"}
BLOAT_DIRS = {"node_modules", ".venv", "venv", ".git", "__pycache__"}
SKIP_INNER_WALK = {"node_modules", ".venv", "venv", ".git", "__pycache__", "assets", "images", "img", "fonts", "css", "js"}


def has_math_unicode(text: str) -> bool:
    for ch in text:
        if 0x1D400 <= ord(ch) <= 0x1D7FF:
            return True
    return False


def norm_text(text: str) -> str:
    return unicodedata.normalize("NFKD", text)


def leading_num(name: str):
    n = norm_text(name)
    m = re.match(r"^\s*(\d+)[\s.\-_)]", n)
    if m:
        return ("NUM", int(m.group(1)), len(m.group(1)))
    m = re.match(
        r"^\s*(?:part|module|week|phase|lesson|day|section|sprint|ep|episode|class|step|chapter)\s*[-_#]?\s*(\d+)",
        n,
        re.I,
    )
    if m:
        return ("WORD_NUM", int(m.group(1)), len(m.group(1)))
    m = re.match(r"^\s*S(\d+)E(\d+)", n, re.I)
    if m:
        return ("SE", int(m.group(1)) * 100 + int(m.group(2)), 4)
    return (None, None, 0)


def check_entries_order(entries, kind: str):
    issues = []
    if len(entries) <= 1:
        return issues

    parsed = [(e, *leading_num(e)) for e in entries]
    numbered = [p for p in parsed if p[1] is not None]
    unnumbered = [p for p in parsed if p[1] is None]

    # Check leading/trailing space
    spaced = [e for e in entries if e != e.strip()]
    if spaced:
        issues.append(f"LEADING_OR_TRAILING_SPACE_{kind.upper()} ({len(spaced)})")

    if kind == "dirs":
        uni = [e for e in entries if has_math_unicode(e)]
        if uni:
            issues.append(f"BOLD_UNICODE_DIRS ({len(uni)} e.g. {norm_text(uni[0])[:40]})")

    if not numbered:
        if len(entries) >= 3:
            issues.append(f"UNNUMBERED_{kind.upper()} ({len(entries)} items)")
        return issues

    if unnumbered:
        sample = ", ".join(norm_text(u[0])[:32] for u in unnumbered[:3])
        issues.append(f"MIXED_NUMBERING_{kind.upper()} ({len(numbered)} num, {len(unnumbered)} unnum e.g. {sample})")

    # Zero-padding break check (alpha sort != numeric sort)
    nums = [p[2] for p in numbered]
    if max(nums) >= 10:
        has_single_digit = any(p[2] < 10 and p[3] == 1 and p[1] in ("NUM", "WORD_NUM") for p in numbered)
        if has_single_digit:
            alpha = [p[0] for p in sorted(numbered, key=lambda x: x[0].lower())]
            numeric = [p[0] for p in sorted(numbered, key=lambda x: (x[2], x[0].lower()))]
            if alpha != numeric:
                issues.append(f"BAD_PADDING_{kind.upper()} (1, 10, 2... sort break)")

    # Duplicate numbers (ignore dotted decimals like 1.1, 1.2)
    simple_nums = [
        p[2] for p in numbered
        if p[1] == "NUM" and not re.match(r"^\s*\d+\.\d+", norm_text(p[0]))
    ]
    dups = sorted(k for k, c in Counter(simple_nums).items() if c > 1)
    if dups:
        issues.append(f"DUP_NUMBERS_{kind.upper()} ({dups[:6]}{'...' if len(dups) > 6 else ''})")

    # Gaps check
    uniq = sorted(set(nums))
    if len(uniq) >= 3 and max(uniq) < 100 and (uniq[-1] - uniq[0] + 1) > len(uniq):
        missing = [x for x in range(uniq[0], uniq[-1] + 1) if x not in uniq]
        if len(missing) <= 6:
            issues.append(f"GAPS_{kind.upper()} (missing {missing})")
        else:
            issues.append(f"GAPS_{kind.upper()} ({len(missing)} missing in {uniq[0]}..{uniq[-1]})")

    styles = sorted(set(p[1] for p in numbered))
    if len(styles) > 1:
        issues.append(f"MIXED_STYLES_{kind.upper()} ({styles})")

    return issues


def scan_course(path: str, max_depth: int = 3):
    total_files = 0
    total_bytes = 0
    videos = 0
    bloat_hits = 0
    archives = []
    ext_counts = defaultdict(int)
    dir_issues = []
    vid_issues = []
    wrapper = None
    has_html_ts = False

    if not os.path.exists(path):
        return {"path": path, "error": "PATH_NOT_FOUND"}

    if os.path.isfile(path):
        return {
            "path": path,
            "type": "file",
            "size_mb": round(os.path.getsize(path) / (1024 * 1024), 1),
        }

    base_name = os.path.basename(path.rstrip("\\/"))
    if base_name != base_name.strip():
        dir_issues.append("[SELF] LEADING_OR_TRAILING_SPACE")

    for root, dirs, files in os.walk(path):
        for d in list(dirs):
            if d.lower() in BLOAT_DIRS:
                bloat_hits += 1
        dirs[:] = sorted([d for d in dirs if d.lower() not in SKIP_INNER_WALK])
        files_clean = sorted([f for f in files if f.lower() not in NOISE_FILES])

        rel = os.path.relpath(root, path)
        depth = 0 if rel == "." else len(rel.split(os.sep))

        for f in files_clean:
            fp = os.path.join(root, f)
            try:
                sz = os.path.getsize(fp)
            except OSError:
                sz = 0
            total_files += 1
            total_bytes += sz
            ext = os.path.splitext(f)[1].lower()
            ext_counts[ext] += 1
            if ext in VIDEO_EXTS:
                videos += 1
            if depth <= 1 and ext in ARCHIVE_EXTS:
                archives.append(f)
            if ext in (".html", ".htm") and re.search(r"\d{2}[:：]\d{2}[:：]\d{2}", f):
                has_html_ts = True

        if rel == "." and len(dirs) == 1 and len(files_clean) == 0:
            wrapper = dirs[0]

        if depth <= max_depth:
            tag = "ROOT" if rel == "." else rel
            for issue in check_entries_order(dirs, "dirs"):
                dir_issues.append(f"[{tag}] {issue}")
            vids = [f for f in files_clean if os.path.splitext(f)[1].lower() in VIDEO_EXTS]
            for issue in check_entries_order(vids, "videos"):
                vid_issues.append(f"[{tag}] {issue}")

    return {
        "name": base_name,
        "path": path,
        "files": total_files,
        "videos": videos,
        "size_mb": round(total_bytes / (1024 * 1024), 1),
        "top_exts": dict(sorted(ext_counts.items(), key=lambda x: -x[1])[:6]),
        "bloat_dirs": bloat_hits,
        "archives": archives[:10],
        "wrapper": wrapper,
        "has_html_timestamps": has_html_ts,
        "dir_issues": dir_issues,
        "vid_issues": vid_issues,
    }


def main():
    ap = argparse.ArgumentParser(description="Read-only course library & ordering auditor.")
    ap.add_argument("paths", nargs="+", help="Course or container folder path(s) to scan.")
    ap.add_argument("--children", action="store_true", help="Audit each immediate child item inside the given path(s).")
    ap.add_argument("--max-depth", type=int, default=3, help="Max folder depth for ordering checks.")
    ap.add_argument("--json", dest="json_out", help="Optional path to write full JSON output.")
    args = ap.parse_args()

    targets = []
    for p in args.paths:
        p = p.rstrip("\\/")
        if args.children and os.path.isdir(p):
            for e in sorted(os.listdir(p)):
                targets.append(os.path.join(p, e))
        else:
            targets.append(p)

    results = [scan_course(t, max_depth=args.max_depth) for t in targets]

    for r in results:
        if r.get("error"):
            print(f"=== {r['path']} === ERROR: {r['error']}\n")
            continue
        if r.get("type") == "file":
            print(f"[FILE] {r['path']} ({r['size_mb']} MB)")
            continue
        status = "CLEAN" if (not r["dir_issues"] and not r["vid_issues"]) else "ISSUES"
        print(f"=== {r['name']} [{status}] ===")
        print(f"  Stats: {r['files']} files | {r['videos']} videos | {r['size_mb']} MB | Exts: {r['top_exts']}")
        if r["bloat_dirs"]:
            print(f"  BLOAT: {r['bloat_dirs']} node_modules/venv/.git dirs detected (possible dev repo, not a course)")
        if r["archives"]:
            print(f"  ARCHIVES: {r['archives']}")
        if r["wrapper"]:
            print(f"  WRAPPER: single child dir -> {r['wrapper']}")
        if r["has_html_timestamps"]:
            print("  HINT: HTML filenames contain scrape timestamps (can recover exact lesson order!)")
        for d in r["dir_issues"][:12]:
            print(f"  DIR: {d}")
        if len(r["dir_issues"]) > 12:
            print(f"  DIR: ... +{len(r['dir_issues']) - 12} more")
        for v in r["vid_issues"][:12]:
            print(f"  VID: {v}")
        if len(r["vid_issues"]) > 12:
            print(f"  VID: ... +{len(r['vid_issues']) - 12} more")
        print()

    if args.json_out:
        with open(args.json_out, "w", encoding="utf-8") as f:
            json.dump(results, f, indent=2, ensure_ascii=False)
        print(f"Saved JSON report to: {args.json_out}")


if __name__ == "__main__":
    main()
