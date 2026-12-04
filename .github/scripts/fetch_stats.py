"""Refresh assets/data/stats.json: Google Scholar citations (total, h-index, i10, per paper) and Hugging Face downloads.

Runs in the Pages deploy workflow before the upload step; the browser reads the JSON (assets/js/main.js). The JSON is
deployed, not committed, so the previous numbers come from the live site (or the committed copy, whichever block is
newer). A source that fails keeps its previous block, so the public counts never go back to an older commit.
Standard library only.  python3 .github/scripts/fetch_stats.py
"""
import datetime
import html
import json
import pathlib
import re
import sys
import urllib.request

SCHOLAR_USER = 'g0xeSH8AAAAJ'
HF_DATASETS = ['mmbench/MM-SpuBench']
OUT = pathlib.Path(__file__).resolve().parents[2] / 'assets' / 'data' / 'stats.json'
LIVE = 'https://wenqian-ye.github.io/assets/data/stats.json'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode('utf-8', 'replace')


def scholar():
    totals, papers = None, {}
    for start in range(0, 300, 100):
        page = get(f'https://scholar.google.com/citations?user={SCHOLAR_USER}&hl=en&cstart={start}&pagesize=100')
        if totals is None:
            std = [int(x) for x in re.findall(r'<td class="gsc_rsb_std">(\d+)</td>', page)]
            if len(std) < 6:
                raise ValueError('no citation table (blocked or layout changed)')
            totals = {'citations': std[0], 'h_index': std[2], 'i10_index': std[4]}
        rows = re.findall(r'<tr class="gsc_a_tr">(.*?)</tr>', page, re.S)
        for row in rows:
            pid = re.search(r'citation_for_view=[^:"&]+:([^"&]+)', row)
            title = re.search(r'class="gsc_a_at">(.*?)</a>', row, re.S)
            if not (pid and title):
                continue
            count = re.search(r'class="gsc_a_ac gs_ibl">(\d*)</a>', row)
            cites = re.search(r'[?&;]cites=([\d,]+)', row)
            papers[pid.group(1)] = {
                'title': html.unescape(re.sub(r'<[^>]+>', '', title.group(1))).strip(),
                'citations': int(count.group(1)) if count and count.group(1) else 0,
                'cites': cites.group(1) if cites else '',
            }
        if len(rows) < 100:
            break
    if len(papers) < 10:
        raise ValueError(f'only {len(papers)} papers parsed')
    if totals['citations'] and not any(p['citations'] for p in papers.values()):
        raise ValueError('per-paper counts missing (layout changed)')
    return {**totals, 'papers': papers}


def huggingface():
    out = {}
    for name in HF_DATASETS:
        d = json.loads(get(f'https://huggingface.co/api/datasets/{name}?expand%5B%5D=downloadsAllTime'))
        if not isinstance(d.get('downloadsAllTime'), int):
            raise ValueError(f'no downloadsAllTime for {name}')
        out[name] = {'downloads': d['downloadsAllTime']}
    return out


def previous():
    """Per source, the newer block of the live JSON and the committed JSON."""
    docs = []
    for read in (lambda: get(LIVE), OUT.read_text):
        try:
            docs.append(json.loads(read()))
        except Exception:
            pass
    prev = {}
    for key in ('scholar', 'hf'):
        blocks = [d[key] for d in docs if isinstance(d.get(key), dict)]
        if blocks:
            prev[key] = max(blocks, key=lambda b: b.get('updated', ''))
    return prev


def main():
    stats, done, today = previous(), [], datetime.date.today().isoformat()
    for key, fetch in [('scholar', scholar), ('hf', huggingface)]:
        try:
            stats[key] = {**fetch(), 'updated': today}
            done.append(key)
        except Exception as e:  # keep the previous block; the warning shows on the Actions run page
            print(f'::warning::{key}: kept previous numbers ({e})')
    if stats:  # also when both sources failed, so the newer live numbers replace the committed copy
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(stats, indent=1, ensure_ascii=False) + '\n')
    s = stats.get('scholar', {})
    print(f"updated {', '.join(done) or 'nothing'}: {s.get('citations')} citations, h-index {s.get('h_index')}, "
          f"{len(s.get('papers', {}))} papers; hf {stats.get('hf')}")
    return 0 if done else 1


if __name__ == '__main__':
    sys.exit(main())
