#!/usr/bin/env python3
"""Build the data of the PBiSC paper page (/research/pbisc-diffusion/) from the manuscript's own files.

CPU only. No model runs. Every value comes from a file the manuscript or its public data release already holds:

  --figure-pdf   the paper's figure PDF (one page per figure, then its legend pages)
  --frame-map    the figure PDF's page map (FRAME_MAP.json: which page holds which figure)
  --word         the manuscript's Word file (figure legends, with superscripts, subscripts and equations)
  --tables       paper-data/2026-11-28/tables of the public PBISC-data release (Hugging Face junidude14/PBISC-data)
  --out          research/pbisc-diffusion/assets/paper-v1 (created; existing files there are replaced)

Writes:
  figures/<slug>.webp   every figure page of the figure PDF, 1800 px wide (22 figures)
  figures/fig1a.webp    panel a of Figure 1 (the three stages), 2400 px wide
  figures.json          per figure: label, title, image, panel-letter positions and the legend split by panel groups
  reconstruction.json   ImMicro held-out reconstruction by method, reference donors and fold (Figure 2k-p)
  rare.json             prespecified rare states in sepsis and COVID-19 cases by source (Figure 5a,b)
  severity.json         43 fractions: week-adjusted severity slope, 95% CI and BH q43 by source set (Figure 6)
  /assets/manuscript-previews/pbisc-diffusion-cover.jpg     Figure 1 as the cover of the manuscript card on /papers/

Run (PyMuPDF, Pillow and lxml):
  uv run --with pymupdf --with pillow --with lxml python tools/make_pbisc_paper.py \\
    --figure-pdf .../paper/figures/PBISC-Diffusion.pdf --frame-map .../paper/figures/state/FRAME_MAP.json \\
    --word .../paper/word/PBISC-Diffusion_EN.docx --tables .../paper-data/2026-11-28/tables \\
    --out research/pbisc-diffusion/assets/paper-v1
Each run prints the checks that tie the data to the manuscript's numbers and stops if one fails."""
import argparse
import csv
import hashlib
import html
import json
import re
import shutil
import statistics
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import fitz
from lxml import etree as E
from PIL import Image

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
M = '{http://schemas.openxmlformats.org/officeDocument/2006/math}'
SITE = Path(__file__).resolve().parents[1]
FIG_WIDTH, FIG1A_WIDTH = 1800, 2400
TITLE = re.compile(r'^(Figure|Extended Data Figure|Supplementary Figure) (\d+)\. ')
GROUP = re.compile(r'\(([a-z]\d?(?:(?:–|-|, ?)[a-z]\d?)*)\)')

# ------------------------------------------------------------------ legends from the Word file


def pieces_of(p):
    """[(text, style)] of one paragraph; style is '', 'sup', 'sub' or 'i'. Equations: base text, superscript and subscript kept."""
    out = []

    def run_style(r):
        rpr = r.find(W + 'rPr')
        if rpr is None:
            return ''
        v = rpr.find(W + 'vertAlign')
        if v is not None and v.get(W + 'val') in ('superscript', 'subscript'):
            return 'sup' if v.get(W + 'val') == 'superscript' else 'sub'
        i = rpr.find(W + 'i')
        return 'i' if i is not None and i.get(W + 'val', 'true') not in ('0', 'false') else ''

    def math(node, style=''):
        for c in node:
            tag = c.tag.split('}')[1]
            if tag == 'sSup':
                math(c.find(M + 'e'), style); math(c.find(M + 'sup'), 'sup')
            elif tag == 'sSub':
                math(c.find(M + 'e'), style); math(c.find(M + 'sub'), 'sub')
            elif tag == 'sSubSup':
                math(c.find(M + 'e'), style); math(c.find(M + 'sub'), 'sub'); math(c.find(M + 'sup'), 'sup')
            elif tag == 'r':
                t = ''.join(x.text or '' for x in c.iter(M + 't'))
                if t:
                    out.append((t, style))
            elif tag in ('rPr', 'ctrlPr', 'sSupPr', 'sSubPr', 'sSubSupPr'):
                continue
            else:
                math(c, style)

    for c in p:
        tag = c.tag.split('}')[1]
        if tag == 'r':
            t = ''.join(x.text or '' for x in c.iter(W + 't'))
            if t:
                out.append((t, run_style(c)))
        elif tag == 'hyperlink':
            for r in c.iter(W + 'r'):
                t = ''.join(x.text or '' for x in r.iter(W + 't'))
                if t:
                    out.append((t, run_style(r)))
        elif tag in ('oMath', 'oMathPara'):
            math(c)
    return out


def to_html(pieces):
    out = []
    for t, s in pieces:
        t = html.escape(t, quote=False)
        out.append(f'<{s}>{t}</{s}>' if s else t)
    return ''.join(out)


def cut(pieces, a, b):
    """pieces between plain-text offsets a and b"""
    res, pos = [], 0
    for t, s in pieces:
        x, y = max(a, pos), min(b, pos + len(t))
        if x < y:
            res.append((t[x - pos:y - pos], s))
        pos += len(t)
    return res


def expand(group):
    """'c–f' -> [c, d, e, f]; 'l, m' -> [l, m]; 'g1' stays."""
    out = []
    for part in re.split(r', ?', group):
        m = re.fullmatch(r'([a-z])\d?[–-]([a-z])\d?', part)
        if m:
            out += [chr(k) for k in range(ord(m.group(1)), ord(m.group(2)) + 1)]
        else:
            out.append(part[0])
    return out


def legends(word):
    body = list(E.fromstring(zipfile.ZipFile(word).read('word/document.xml')).find(W + 'body'))
    text = [''.join(x.text or '' for x in el.iter() if x.tag in (W + 't', M + 't')) for el in body]
    start = text.index('Figure Legends')
    out = {}
    i = start + 1
    while i < len(body):
        m = TITLE.match(text[i])
        if not m:
            i += 1
            continue
        label = f'{m.group(1)} {m.group(2)}'
        title = text[i][m.end():].strip().rstrip('.')
        paras, j = [], i + 1
        while j < len(body) and text[j].strip() and not TITLE.match(text[j]):
            paras.append(pieces_of(body[j]))
            j += 1
        pieces = [p for para in paras for p in (para + [(' ', '')])][:-1] if paras else []
        plain = ''.join(t for t, _ in pieces)
        # a panel group opens the legend or follows the end of a sentence
        marks = [mm for mm in GROUP.finditer(plain) if mm.start() == 0 or plain[max(0, mm.start() - 2):mm.start()] in ('. ', ') ')
                 or plain[mm.start() - 1:mm.start()] == '.']
        segs = []
        for k, mm in enumerate(marks):
            end = marks[k + 1].start() if k + 1 < len(marks) else len(plain)
            body_a = mm.end()
            segs.append({'group': mm.group(1), 'panels': expand(mm.group(1)),
                         'html': to_html(cut(pieces, body_a, end)).strip()})
        lead = to_html(cut(pieces, 0, marks[0].start())).strip() if marks else to_html(pieces)
        out[label] = {'title': title, 'lead': lead, 'segments': segs, 'plain': plain}
        i = j
    return out

# ------------------------------------------------------------------ figure pages


def panel_letters(page, expected):
    """Bold panel letters ('a', 'g1', ...) on a figure page, as fractions of the page, keeping the expected letters."""
    cands = []
    for b in page.get_text('dict')['blocks']:
        for line in b.get('lines', []):
            for s in line['spans']:
                t = s['text'].strip()
                if 1 <= len(t) <= 2 and t[0].islower() and t[0].isalpha() and (len(t) == 1 or t[1].isdigit()) and 'Bold' in s['font'] and s['size'] >= 7.4:
                    cands.append((t, s['size'], fitz.Rect(s['bbox'])))
    if not cands:
        return []
    size = Counter(round(c[1], 1) for c in cands if c[0][0] in expected).most_common(1)[0][0]
    keep = [c for c in cands if c[0][0] in expected and c[1] >= size - 1.3]
    best = {}
    for t, sz, r in keep:                      # one mark per label: the larger, then the higher one
        if t not in best or (sz, -r.y0) > (best[t][0], -best[t][1].y0):
            best[t] = (sz, r)
    W_, H_ = page.rect.width, page.rect.height
    return [{'label': t, 'x': round(r.x0 / W_, 4), 'y': round(r.y0 / H_, 4), 'w': round(r.width / W_, 4), 'h': round(r.height / H_, 4)}
            for t, (sz, r) in sorted(best.items(), key=lambda kv: (round(kv[1][1].y0 / 8), kv[1][1].x0))]


def slug(label):
    k, n = label.rsplit(' ', 1)
    return {'Figure': 'fig', 'Extended Data Figure': 'ed', 'Supplementary Figure': 'sfig'}[k] + n


def render(page, width, path, clip=None):
    rect = clip or page.rect
    z = width / rect.width
    pix = page.get_pixmap(matrix=fitz.Matrix(z, z), clip=rect, alpha=False)
    im = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    im.save(path, 'WEBP', quality=86, method=6)
    return im.size

# ------------------------------------------------------------------ tables


def read(path):
    with open(path, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


def num(x, nd=6):
    return None if x in ('', None) else round(float(x), nd)


def sig(x, digits=4):
    """a small value such as a q value, kept to significant digits rather than decimal places"""
    return None if x in ('', None) else float(f'{float(x):.{digits}g}')


SEVERITY_NAMES = {
    'ASDC': 'ASDC', 'B_ASC_IgA': 'ASC IgA', 'B_ASC_IgG': 'ASC IgG', 'B_ASC_IgM': 'ASC IgM', 'B_ASC_dividing': 'Dividing ASC',
    'B_ASC_other': 'ASC other', 'B_CD11c': 'B CD11c', 'B_naive': 'B naïve', 'B_non-switched_mem': 'B non-switched memory',
    'B_switched_mem': 'B switched memory', 'CD14mono': 'CD14 mono', 'CD14mono_IFN': 'CD14 mono IFN', 'CD14mono_dex': 'CD14 mono dex',
    'CD16mono': 'CD16 mono', 'CD16mono_C1': 'CD16 mono C1', 'CD16mono_IFN': 'CD16 mono IFN', 'DC1': 'DC1', 'DC2': 'DC2', 'DC3': 'DC3',
    'DC3_IFN': 'DC3 IFN', 'HSPC': 'HSPC', 'ILC': 'ILC', 'Int.mono': 'Intermediate mono', 'MAIT': 'MAIT', 'NK': 'NK',
    'NK CD56 bright': 'CD56-bright NK', 'NK IFN stim': 'NK IFN-stimulated', 'NKT': 'NKT', 'T CD4 CTL': 'CD4 CTL',
    'T CD4 Helper': 'CD4 helper T', 'T CD4 Helper IFN stim': 'CD4 helper T IFN-stimulated', 'T CD4 Naive': 'CD4 naïve T',
    'T CD4 Naive IFN stim': 'CD4 naïve T IFN-stimulated', 'T CD4 cycling': 'Cycling CD4 T', 'T CD8 CM': 'T CD8 CM',
    'T CD8 CTL': 'CD8 CTL', 'T CD8 CTL IFN stim': 'CD8 CTL IFN-stimulated', 'T CD8 Naive': 'CD8 naïve T',
    'T CD8 Naive IFN stim': 'CD8 naïve T IFN-stimulated', 'T g/d': 'γδ T', 'T reg': 'Treg', 'T reg IFN stim': 'Treg IFN-stimulated', 'pDC': 'pDC'}
# the labels of Figure 5a,b, in the figure's order
RARE_NAMES = {
    'sepsis': [('Mono_c06-CD14-MKI67', 'Mono · MKI67'), ('B_c08-MKI67', 'B · MKI67'), ('T_CD4_c07-MKI67', 'CD4 T · MKI67'),
               ('T_CD8_c06-MKI67', 'CD8 T · MKI67'), ('NK_c04-MKI67', 'NK · MKI67'), ('B_c07-MZB1', 'B · MZB1'), ('pDC', 'pDC'),
               ('cDC', 'cDC'), ('Macrophage', 'Macrophage'), ('gdT', 'γδ T'), ('ILC', 'ILC'), ('HSC', 'HSC'),
               ('Mono_c01-CD14-HLA-DRA', 'Mono HLA-DRA'), ('NKT_c05-IFNG-CCL4hi', 'NKT CCL4hi')],
    'covid': [('CD14mono_dex', 'CD14 Mono · dex'), ('CD14mono_IFN', 'CD14 Mono · IFN'), ('B_ASC_IgG', 'ASC IgG'),
              ('B_ASC_dividing', 'Cycling ASC'), ('T CD4 cycling', 'Cycling CD4 T'), ('ASDC', 'ASDC'), ('DC1', 'DC1'), ('pDC', 'pDC'),
              ('HSPC', 'HSPC'), ('ILC', 'ILC'), ('T g/d', 'γδ T'), ('MAIT', 'MAIT'), ('NK CD56 bright', 'CD56bright NK')]}
SOURCES = {'Real B': 'measured', 'PBISC': 'pbisc', 'scSemiProfiler': 'scsemi'}
ARMS = {'lora': 'LoRA', 'pairedcal': 'Input calibration', 'scsemi': 'scSemiProfiler'}
METRICS = ['coverage', 'precision', 'comp_l1', 'pb_r_median', 'mmd2', 'en']


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for k in ('figure-pdf', 'frame-map', 'word', 'tables', 'out'):
        ap.add_argument('--' + k, required=True)
    a = ap.parse_args()
    out = Path(a.out).resolve()
    assert out.is_relative_to(SITE), 'write inside the site'
    if out.exists():
        shutil.rmtree(out)
    (out / 'figures').mkdir(parents=True)
    tables = Path(a.tables)
    sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()
    sources = {k: {'file': Path(getattr(a, k.replace('-', '_'))).name, 'sha256': sha(getattr(a, k.replace('-', '_')))}
               for k in ('figure-pdf', 'frame-map', 'word')}

    # ---- figures and legends
    leg = legends(a.word)
    fm = json.loads(Path(a.frame_map).read_text())
    pages = [r for r in fm['pdf_pages'] if r['kind'] == 'figure']
    assert [r['label'] for r in pages] == list(leg), (len(pages), len(leg))
    doc = fitz.open(a.figure_pdf)
    figs = []
    for r in pages:
        page = doc[r['pdf_page'] - 1]
        L = leg[r['label']]
        expected = sorted({p for s in L['segments'] for p in s['panels']})
        marks = panel_letters(page, expected)
        found = sorted({m['label'][0] for m in marks})
        missing = [x for x in expected if x not in found]
        name = slug(r['label'])
        w, h = render(page, FIG_WIDTH, out / 'figures' / f'{name}.webp')
        figs.append({'label': r['label'], 'slug': name, 'title': L['title'], 'image': f'figures/{name}.webp', 'width': w, 'height': h,
                     'kind': r['label'].rsplit(' ', 1)[0], 'panels': marks, 'missing_marks': missing, 'lead': L['lead'],
                     'segments': [{k: s[k] for k in ('group', 'panels', 'html')} for s in L['segments']]})
        print(f"{r['label']:24s} panels {len(L['segments']):2d} groups, letters found {len(found)}/{len(expected)}", 'missing ' + ','.join(missing) if missing else '')
    # panel a of Figure 1: from above its letter to above the letter b
    p1 = doc[pages[0]['pdf_page'] - 1]
    m1 = {m['label']: m for m in figs[0]['panels']}
    y0, y1 = (m1['a']['y'] - 0.006) * p1.rect.height, (m1['b']['y'] - 0.006) * p1.rect.height
    clip = fitz.Rect(0, y0, p1.rect.width, y1)
    w, h = render(p1, FIG1A_WIDTH, out / 'figures' / 'fig1a.webp', clip)
    fig1a = {'image': 'figures/fig1a.webp', 'width': w, 'height': h, 'clip_pt': [round(v, 2) for v in clip]}
    (out / 'figures.json').write_text(json.dumps({'schema': 'vhl.pbisc-paper.figures.v1', 'sources': sources, 'figure1a': fig1a, 'figures': figs},
                                                 ensure_ascii=False, separators=(',', ':')))

    # ---- Figure 2k-p: ImMicro reconstruction by reference donors
    rec = [x for x in read(tables / 'reconstruction/reconstruction_metrics.csv') if x['cohort'] == 'immicro']
    folds = defaultdict(list)
    for x in rec:
        folds[(x['arm'], int(x['n']))].append({m: num(x[m], 4) for m in METRICS})
    recon = {'cohort': 'ImMicro, 107 healthy donors, five folds', 'arms': ARMS, 'budgets': sorted({int(x['n']) for x in rec}), 'metrics': METRICS,
             'values': {arm: {str(n): folds[(arm, n)] for n in sorted({int(x['n']) for x in rec})} for arm in ARMS}}
    mean = lambda arm, n, m: round(statistics.mean(v[m] for v in folds[(arm, n)]), 3)
    assert (mean('lora', 5, 'coverage'), mean('pairedcal', 5, 'coverage'), mean('scsemi', 5, 'coverage')) == (0.974, 0.883, 0.087)
    assert (mean('lora', 5, 'pb_r_median'), mean('pairedcal', 5, 'pb_r_median'), mean('scsemi', 5, 'pb_r_median')) == (0.965, 0.948, 0.658)
    assert (mean('lora', 5, 'comp_l1'), mean('lora', 40, 'comp_l1'), round(mean('lora', 5, 'en'), 2), round(mean('lora', 40, 'en'), 2)) == (0.167, 0.13, 2.13, 1.88)
    (out / 'reconstruction.json').write_text(json.dumps(recon, separators=(',', ':')))
    print('Figure 2k-p: coverage 0.974 / 0.883 / 0.087, pseudobulk r 0.965 / 0.948 / 0.658, L1 0.167 -> 0.130, E_N 2.13 -> 1.88 (match the text)')

    # ---- Figure 5a,b: rare states in cases
    rr = read(tables / 'bulk_rare/rare_parent_summary.csv')
    rare = {'cohorts': {}}
    for coh, names in RARE_NAMES.items():
        rows = []
        for code, label in names:
            row = {'state': code, 'label': label}
            for src, key in SOURCES.items():
                hit = [x for x in rr if x['cohort'] == coh and x['source'] == src and x['group'] == 'cases' and x['state'] == code]
                assert len(hit) == 1, (coh, src, code)
                x = hit[0]
                row['parent'] = x['parent']
                row[key] = {'n': int(float(x['n_target'])), 'parent_n': int(float(x['n_parent'])), 'pct': num(x['pooled_pct'], 5)}
            rows.append(row)
        rare['cohorts'][coh] = rows
    pop = lambda coh, key: sum(1 for r in rare['cohorts'][coh] if r[key]['n'] > 0)
    assert (pop('sepsis', 'pbisc'), len(rare['cohorts']['sepsis']), pop('covid', 'pbisc'), len(rare['cohorts']['covid'])) == (13, 14, 12, 13)
    assert (len(rare['cohorts']['sepsis']) - pop('sepsis', 'scsemi'), len(rare['cohorts']['covid']) - pop('covid', 'scsemi')) == (7, 8)
    pops = read(tables / 'bulk_rare/SOURCE_POPULATIONS.csv')
    rare['populations'] = [{k: x[k] for k in ('cohort', 'source', 'group', 'cells', 'samples', 'patients')} for x in pops]
    (out / 'rare.json').write_text(json.dumps(rare, ensure_ascii=False, separators=(',', ':')))
    print('Figure 5a,b: PBiSC populated 13/14 sepsis and 12/13 COVID-19 states; scSemiProfiler lacked 7 and 8 (match the text)')

    # ---- Figure 6: severity slopes for 43 fractions
    sev = read(tables / 'clinical/eskd_severity_and_first_draw_mortality_43_fractions.csv')
    sets = {'Real': 'measured', 'Combined': 'combined', 'PBISC new': 'generated'}
    severity = {'model': 'GEE of the rank-normalized fraction on draw-day WHO grade, adjusted for weeks since the first positive swab',
                'q': 'Benjamini-Hochberg across 43 fractions', 'sets': {}}
    for s, key in sets.items():
        rows = [x for x in sev if x['set'] == s]
        assert len(rows) == 43
        severity['sets'][key] = {'draws': int(rows[0]['sd_n_draws']), 'patients': int(rows[0]['sd_n_pts']),
                                 'rows': [{'code': x['feature'], 'label': SEVERITY_NAMES[x['feature']], 'beta': num(x['sd_gee_wk_beta'], 4),
                                           'lo': num(x['sd_gee_wk_lo'], 4), 'hi': num(x['sd_gee_wk_hi'], 4), 'q': sig(x['sd_gee_wk_p_q43'])} for x in rows]}
    nsig = lambda key: sum(1 for r in severity['sets'][key]['rows'] if r['q'] is not None and r['q'] < 0.05)
    comb = {r['code']: r for r in severity['sets']['combined']['rows']}
    assert (nsig('measured'), nsig('combined')) == (9, 18)
    assert (severity['sets']['measured']['draws'], severity['sets']['combined']['draws'], severity['sets']['combined']['patients']) == (138, 217, 66)
    assert round(comb['HSPC']['beta'], 2) == 0.33 and f"{comb['B_ASC_dividing']['q']:.1e}" == '1.8e-08'
    (out / 'severity.json').write_text(json.dumps(severity, ensure_ascii=False, separators=(',', ':')))
    print('Figure 6: 9 of 43 fractions at q<0.05 in measured draws (138), 18 in measured + generated (217 draws, 66 patients); HSPC +0.33 (match the text)')

    # ---- cover for /papers/: Figure 1 on a white 757 x 980 card
    z = 757 / p1.rect.width
    pix = p1.get_pixmap(matrix=fitz.Matrix(z * 2, z * 2), alpha=False)
    fig = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    fig = fig.resize((757, round(757 * pix.height / pix.width)), Image.LANCZOS)
    card = Image.new('RGB', (757, 980), 'white')
    card.paste(fig, (0, (980 - fig.height) // 2))
    prev = SITE / 'assets/manuscript-previews/pbisc-diffusion-cover.jpg'
    card.save(prev, 'JPEG', quality=86)
    (out / 'MANIFEST.json').write_text(json.dumps({'schema': 'vhl.pbisc-paper.manifest.v1', 'sources': sources,
                                                   'tables': 'PBISC-data paper-data/2026-11-28/tables (Hugging Face junidude14/PBISC-data)',
                                                   'files': {str(p.relative_to(out)): sha(p) for p in sorted(out.rglob('*')) if p.is_file()},
                                                   'cover': {'file': str(prev.relative_to(SITE)), 'sha256': sha(prev)}}, indent=1) + '\n')
    print('wrote', out, '| figures', len(figs), '| cover', prev.relative_to(SITE))


if __name__ == '__main__':
    main()
