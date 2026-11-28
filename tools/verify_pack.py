#!/usr/bin/env python3
"""Verify that the Codex documentation pack contains all bundled source specs.
No external network required. Run: python tools/verify_pack.py
"""
from pathlib import Path
import hashlib, json, re, sys
root = Path(__file__).resolve().parents[1]
manifest = json.loads((root/'docs/source-manifest.json').read_text(encoding='utf-8'))
problems = []
if len(manifest) != 11:
    problems.append(f'Expected 11 Smart Student Card docs; found {len(manifest)}')
for item in manifest:
    md = root/'docs/reference'/item['md']
    original = root/'docs/source-docx'/item['file']
    for p in (md, original):
        if not p.exists() or p.stat().st_size == 0:
            problems.append(f'Missing/empty: {p.relative_to(root)}')
    if not md.exists() or not original.exists():
        continue
    actual_sha = hashlib.sha256(original.read_bytes()).hexdigest()
    if actual_sha != item.get('sha256_docx'):
        problems.append(f'Source SHA mismatch: {item["file"]}')
    content = md.read_text(encoding='utf-8')
    if len(content)<1000:
        problems.append(f'Unexpected short Markdown: {item["md"]}')
    for target in re.findall(r"(?:src=[\x22\x27]|!\[[^\]]*\]\()([^\x22\x27)]+)", content):
        if '://' in target or target.startswith('data:') or target.startswith('#'):
            continue
        path = (md.parent/target.split('#')[0]).resolve()
        if not path.is_file():
            problems.append(f'Broken local asset in {md.name}: {target}')
required = ['AGENTS.md','PLANS.md','TASKS.md','DECISIONS.md','PROMPTS.md','START_HERE.md','PROGRESS.md','docs/INDEX.md','docs/ACCEPTANCE.md']
for rel in required:
    if not (root/rel).exists():problems.append(f'Missing required file: {rel}')
if problems:
    print('FAILED:')
    for p in problems:print(' -',p)
    sys.exit(1)
print(f'PASS: verified {len(manifest)} source documents, original SHA hashes, key guidance files and media references.')
