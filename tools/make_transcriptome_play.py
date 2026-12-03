#!/usr/bin/env python3
"""Build the data file for the Transcriptome Models play page.

The page (/research/transcriptome-models/) reads one file, play-data.json. Every number in it
comes from the manuscript tables or from the two source files in tools/transcriptome_sources/,
and this script stops if a value disagrees with the manuscript text.

    python tools/make_transcriptome_play.py --paper <manuscript.pdf> \
        --out research/transcriptome-models/play-data.json

Needs PyMuPDF (fitz). The manuscript PDF is private and is not kept in this repository.
"""
import argparse
import json
import re
from pathlib import Path

import fitz

HERE = Path(__file__).resolve().parent
SOURCES = HERE / "transcriptome_sources"

SC = ["Presence", "Identity", "GPT", "Bin-Class", "Bin-Value", "Value"]
BULK = ["Identity", "GPT", "Bin-Class", "Value"]
PAPER_NAME = {"Presence": "PRESENCE", "Identity": "IDENTITY", "GPT": "GPT", "Bin-Class": "BIN-CLASS",
              "Bin-Value": "BIN-VALUE", "Value": "VALUE"}

# Table 1: the model each recipe follows.
REFERENCE = {
    "sc": {"Presence": "UCE", "Identity": "Geneformer", "GPT": "tGPT", "Bin-Class": "scBERT",
           "Bin-Value": "scGPT", "Value": "CellFM"},
    "bulk": {"Identity": "GeneRAIN", "GPT": "GeneRAIN", "Bin-Class": "BulkRNABert", "Value": "BulkFormer"},
}

# Table 2: (score, sd, gain, gain sd) for presence, order, value.
PROBES = {
    "sc": {
        "Presence": [(71.7, 0.1, -0.6, 0.0), (82.4, 0.0, 1.2, 0.0), (53.0, 0.3, 20.1, 0.5)],
        "Identity": [(71.2, 0.2, -0.8, 0.2), (82.6, 0.1, 1.4, 0.1), (63.5, 1.4, 8.1, 2.3)],
        "GPT": [(71.6, 0.1, -0.4, 0.1), (82.8, 0.0, 0.7, 0.0), (59.8, 1.4, 0.6, 2.3)],
        "Bin-Class": [(69.7, 0.1, 7.4, 0.3), (82.5, 0.0, 1.1, 0.0), (67.5, 0.3, 3.2, 0.3)],
        "Bin-Value": [(70.4, 0.1, 5.2, 0.3), (82.7, 0.1, 1.8, 0.1), (60.1, 4.8, 2.5, 4.7)],
        "Value": [(70.5, 0.1, -0.3, 0.2), (82.8, 0.0, 1.4, 0.0), (67.7, 1.0, 15.2, 1.2)],
    },
    "bulk": {
        "Identity": [(84.2, 0.6, 1.9, 0.7), (91.1, 0.2, 1.4, 0.2), (59.2, 1.9, 15.7, 1.7)],
        "GPT": [(86.1, 0.0, 4.5, 0.4), (91.8, 0.0, 1.9, 0.0), (65.1, 0.1, 20.2, 0.5)],
        "Bin-Class": [(83.0, 0.2, 16.1, 0.3), (90.9, 0.0, 2.9, 0.0), (69.5, 0.1, 22.5, 0.2)],
        "Value": [(83.9, 0.1, 16.2, 0.7), (91.0, 0.0, 0.8, 0.0), (69.2, 0.2, 3.9, 0.2)],
    },
}
PROBE_BASELINES = {
    "sc": {"PCA-50": [71.1, 82.1, 34.8], "Random MLP-512": [70.6, 81.4, 28.0]},
    "bulk": {"PCA-50": [85.9, 90.0, 54.6], "Random MLP-512": [83.4, 90.3, 62.0]},
}
TARGETS = ["presence", "order", "value"]

# Tables 3 and 4: (value, sd) per recipe and the simple baselines.
BIO = {
    "tabula": {"modality": "sc", "kind": "celltype", "digits": 1,
               "recipes": {"Presence": (83.3, 0.2), "Identity": (77.4, 0.1), "GPT": (82.4, 0.0),
                           "Bin-Class": (71.1, 1.4), "Bin-Value": (73.0, 0.8), "Value": (74.9, 2.3)},
               "baselines": [("expression", 57.9), ("expression_pca50", 81.3)]},
    "adamson": {"modality": "sc", "kind": "genetic", "digits": 3,
                "recipes": {"Presence": (0.712, 0.017), "Identity": (0.612, 0.128), "GPT": (0.593, 0.246),
                            "Bin-Class": (0.719, 0.040), "Bin-Value": (0.716, 0.016), "Value": (0.738, 0.010)},
                "baselines": [("training_mean", 0.690), ("gears_only", 0.480)]},
    "norman": {"modality": "sc", "kind": "genetic", "digits": 3,
               "recipes": {"Presence": (0.659, 0.056), "Identity": (0.654, 0.044), "GPT": (0.656, 0.010),
                           "Bin-Class": (0.671, 0.004), "Bin-Value": (0.679, 0.021), "Value": (0.683, 0.012)},
               "baselines": [("training_mean", 0.646), ("gears_only", 0.558)]},
    "tcga": {"modality": "bulk", "kind": "cancer", "digits": 1,
             "recipes": {"Identity": (83.5, 0.8), "GPT": (82.8, 0.6), "Bin-Class": (84.5, 0.6), "Value": (86.2, 0.4)},
             "baselines": [("pca50_rf", 88.8)]},
    "panacea": {"modality": "bulk", "kind": "drug", "digits": 3,
                "recipes": {"Identity": (0.126, 0.003), "GPT": (0.102, 0.007), "Bin-Class": (0.078, 0.009),
                            "Value": (0.075, 0.006)},
                "baselines": [("raw_control", 0.201), ("drug_mean", 0.175)]},
}

# Table 17: probe score correlation with biological score (and gain correlation), with the representation.
PROBE_BIO_CORR = {
    "tabula": {"rep": "pooled", "presence": (1.00, 0.26), "order": (-0.03, 0.49), "value": (-0.71, 0.20)},
    "adamson": {"rep": "token", "order": (-0.09, 0.20), "value": (0.77, 0.14)},
    "norman": {"rep": "token", "order": (0.26, -0.09), "value": (0.77, -0.09)},
    "tcga": {"rep": "pooled", "presence": (-0.80, 0.40), "order": (-0.80, 0.80), "value": (0.60, 0.80)},
    "panacea": {"rep": "pooled", "presence": (0.60, -1.00), "order": (0.60, 0.20), "value": (-0.80, 0.20)},
}

# Table 20: Spearman correlation of each early measure with final biological performance.
STAGE_CORR = {
    "tabula": {"logme": [0.257, 0.714, 0.600, 0.600], "presence": [1.000, 0.486, 0.657, 1.000],
               "order": [0.086, 0.200, -0.029, -0.029], "value": [-0.600, -0.543, -0.543, -0.714]},
    "tcga": {"logme": [0.200, 0.400, 0.400, 0.400], "presence": [-0.600, -0.200, -0.200, -0.800],
             "order": [0.200, -0.200, -0.400, -0.800], "value": [0.800, 0.800, 0.800, 0.600]},
    "panacea": {"logme": [0.800, 0.800, 0.800, 0.800], "presence": [0.800, -0.400, -0.400, 0.600],
                "order": [-0.400, -0.400, 0.000, 0.600], "value": [-1.000, -1.000, -1.000, -0.800]},
    "adamson": {"logme": [-0.029, 0.829, 1.000, 0.886], "order": [-0.143, -0.371, -0.371, -0.086],
                "value": [0.143, -0.029, 0.257, 0.771]},
    "norman": {"logme": [0.029, 0.771, 0.771, 1.000], "order": [-0.029, -0.143, -0.143, 0.257],
               "value": [0.029, -0.314, -0.086, 0.771]},
}

# Table 6 (perplexity, lower is better) and Table 16 (NLL increase after swapping the RNA).
QA_GROUPS = {"sc": ["expression", "identity", "function", "tabula"], "bulk": ["expression", "identity", "function"]}
QA_COUNTS = {"sc": [57, 107, 92, 400], "bulk": [31, 74, 64]}
PPL = {
    "sc": {"Presence": [3.26, 2.57, 2.89, 34.29], "Identity": [3.29, 2.68, 2.89, 32.30],
           "GPT": [3.30, 2.60, 2.87, 31.19], "Bin-Class": [3.29, 2.70, 2.91, 34.40],
           "Bin-Value": [3.30, 2.78, 2.92, 37.59], "Value": [3.32, 2.68, 2.90, 36.43]},
    "bulk": {"Identity": [4.57, 2.35, 3.36], "GPT": [4.62, 2.36, 3.36], "Bin-Class": [4.59, 2.57, 3.39],
             "Value": [4.65, 2.35, 3.34]},
}
DNLL = {
    "sc": {"Presence": [0.111, 1.100, 0.112, 0.827], "Identity": [0.098, 1.016, 0.114, 0.816],
           "GPT": [0.084, 1.165, 0.118, 0.879], "Bin-Class": [0.067, 0.944, 0.099, 0.687],
           "Bin-Value": [0.071, 0.947, 0.096, 0.567], "Value": [0.070, 1.081, 0.104, 0.834]},
    "bulk": {"Identity": [0.017, 0.986, 0.075], "GPT": [0.013, 1.004, 0.077], "Bin-Class": [0.013, 0.714, 0.056],
             "Value": [0.007, 1.034, 0.077]},
}
# Table 5: Spearman correlation with QA performance: classification, pooled value probe, token value probe.
QA_CORR = {
    "sc": {"expression": [0.49, -0.54, -0.54], "identity": [0.94, -0.83, -0.60],
           "function": [0.77, -0.66, -0.37], "tabula": [0.66, -0.60, -0.43]},
    "bulk": {"expression": [-0.80, -0.40, 0.20], "identity": [-0.40, -0.80, -0.60],
             "function": [0.20, -0.40, -0.80]},
}
QWEN_LOGME = [0.94, 0.89, 0.89]  # random Q-Former, after alignment, after instruction tuning

EXTRA = {  # checkpoint LogME datasets beyond the five in the main text
    "segerstolpe": "celltype", "muraro": "celltype", "darmanis": "celltype", "met500": "cancer",
    "pog570": "cancer", "replogle_rpe1": "genetic", "replogle_k562_essential": "genetic",
    "nadig_hepg2": "genetic", "gdpx2": "drug",
}


def paper_text(path):
    doc = fitz.open(path)
    text = "\n".join(page.get_text() for page in doc)
    text = re.sub(r"(?m)^\d{3,4}\n", "", text)  # review line numbers
    return text.replace("−", "-")


def table(text, n):
    start = text.index(f"Table {n}:")
    nxt = text.find(f"Table {n + 1}:", start)
    return text[start:nxt if nxt > 0 else start + 6000]


def fmt(v, digits, signed=False):
    s = f"{v:.{digits}f}"
    return ("+" + s) if signed and v > 0 else s


def need(block, values, where):
    for s in values:
        if s not in block:
            raise SystemExit(f"{where}: {s} not found in the manuscript table")


def spearman(a, b):
    def rank(v):
        order = sorted(range(len(v)), key=lambda i: v[i])
        r = [0.0] * len(v)
        i = 0
        while i < len(order):
            j = i
            while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
                j += 1
            for k in range(i, j + 1):
                r[order[k]] = (i + j) / 2 + 1
            i = j + 1
        return r
    ra, rb = rank(a), rank(b)
    n = len(a)
    ma, mb = sum(ra) / n, sum(rb) / n
    num = sum((x - ma) * (y - mb) for x, y in zip(ra, rb))
    den = (sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb)) ** 0.5
    return num / den


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--paper", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    text = paper_text(args.paper)
    scores = json.loads((SOURCES / "scores.json").read_text())
    ckpt = json.loads((SOURCES / "checkpoints.json").read_text())

    # Table 2, checked against the text and against the unrounded source values.
    t2 = table(text, 2)
    probes = {}
    for mod, rows in PROBES.items():
        probes[mod] = {t: {} for t in TARGETS}
        for rec, cells in rows.items():
            need(t2, [f"{'SC' if mod == 'sc' else 'BULK'} {PAPER_NAME[rec]}"], "Table 2")
            for t, (s, sd, g, gsd) in zip(TARGETS, cells):
                need(t2, [f"{fmt(s, 1)} ± {fmt(sd, 1)}", f"{fmt(g, 1, True)} ± {fmt(gsd, 1)}"], f"Table 2 {mod} {rec} {t}")
                src = scores["probes"][mod]["pooled"][t][rec]
                if round(src["final"] * 100, 1) != s or round(src["gain"] * 100, 1) != g:
                    raise SystemExit(f"scores.json disagrees with Table 2: {mod} {rec} {t}")
                probes[mod][t][rec] = {"score": s, "sd": sd, "gain": g, "gsd": gsd,
                                       "u": src["final"] * 100, "ug": src["gain"] * 100}
    for mod, base in PROBE_BASELINES.items():
        for name, vals in base.items():
            need(t2, [fmt(v, 1) for v in vals], f"Table 2 {name}")

    # Tables 3 and 4.
    t34 = table(text, 3) + table(text, 4)
    for task, d in BIO.items():
        need(t34, [f"{fmt(v, d['digits'])} ± {fmt(sd, d['digits'])}" for v, sd in d["recipes"].values()], f"Table 3/4 {task}")
        need(t34, [fmt(v, d["digits"]) for _, v in d["baselines"]], f"Table 3/4 {task} baselines")
        for rec, (v, _) in d["recipes"].items():
            final = ckpt["tasks"][task]["recipes"][rec]["final"]
            scale = 100 if d["digits"] == 1 else 1
            if round(final * scale, d["digits"]) != v:
                raise SystemExit(f"checkpoints.json disagrees with Table 3/4: {task} {rec}")
    bio = {}
    for task, d in BIO.items():
        scale = 100 if d["digits"] == 1 else 1
        bio[task] = {"modality": d["modality"], "kind": d["kind"], "digits": d["digits"],
                     "recipes": {r: {"v": v, "sd": sd, "u": ckpt["tasks"][task]["recipes"][r]["final"] * scale}
                                 for r, (v, sd) in d["recipes"].items()},
                     "baselines": [{"id": k, "v": v} for k, v in d["baselines"]]}

    # Table 17, Table 20 and the checkpoint source.
    t17 = table(text, 17)
    for task, d in PROBE_BIO_CORR.items():
        need(t17, [fmt(v, 2) for k, pair in d.items() if k != "rep" for v in pair], f"Table 17 {task}")
    t20 = table(text, 20)
    for task, d in STAGE_CORR.items():
        need(t20, [fmt(v, 3) for row in d.values() for v in row], f"Table 20 {task}")
        recs = ckpt["tasks"][task]["recipes"]
        names = list(recs)
        final = [recs[r]["final"] for r in names]
        for s in range(4):
            rho = spearman([recs[r]["logme"][s] for r in names], final)
            if round(rho, 3) != d["logme"][s]:
                raise SystemExit(f"checkpoints.json LogME disagrees with Table 20: {task} stage {s}")
    logme = {}
    for task, d in ckpt["tasks"].items():
        names = list(d["recipes"])
        logme[task] = {
            "modality": "sc" if len(names) == 6 else "bulk",
            "kind": BIO[task]["kind"] if task in BIO else EXTRA[task],
            "main": task in BIO,
            "recipes": {r: {"final": d["recipes"][r]["final"], "logme": d["recipes"][r]["logme"]} for r in names},
            "rho": [round(spearman([d["recipes"][r]["logme"][s] for r in names],
                                   [d["recipes"][r]["final"] for r in names]), 3) for s in range(4)],
        }

    # Tables 5, 6 and 16.
    t5, t6, t16 = table(text, 5), table(text, 6), table(text, 16)
    for mod in ("sc", "bulk"):
        need(t5, [fmt(v, 2) for row in QA_CORR[mod].values() for v in row], f"Table 5 {mod}")
        need(t6, [fmt(v, 2) for row in PPL[mod].values() for v in row], f"Table 6 {mod}")
        need(t16, [fmt(v, 3) for row in DNLL[mod].values() for v in row], f"Table 16 {mod}")
        need(t6, [f"({n})" for n in QA_COUNTS[mod]], f"Table 6 {mod} counts")
    need(text, ["correlate at 0.94 with a randomly initialized Q-Former, 0.89", "after alignment, and 0.89 after instruction tuning"], "Section 6")

    for phrase in ["20 million", "575,000", "20,053 genes", "eight layers with", "hidden size 512",
                   "2,048 genes", "seeds 7, 17, and 27", "five of the six modality–target comparisons"]:
        need(text.replace("\n", " "), [phrase], "Sections 3–4")

    out = {
        "recipes": {"sc": SC, "bulk": BULK},
        "reference": REFERENCE,
        "probes": probes,
        "probeBaselines": PROBE_BASELINES,
        "bio": bio,
        "probeBioCorr": {k: {kk: list(vv) if kk != "rep" else vv for kk, vv in v.items()} for k, v in PROBE_BIO_CORR.items()},
        "stages": ckpt["stages"],
        "logme": logme,
        "stageCorr": STAGE_CORR,
        "qa": {"groups": QA_GROUPS, "counts": QA_COUNTS, "ppl": PPL, "dnll": DNLL, "corr": QA_CORR, "qwenLogme": QWEN_LOGME},
    }
    Path(args.out).write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"wrote {args.out}: {len(logme)} LogME datasets, every table value matched the manuscript")


if __name__ == "__main__":
    main()
