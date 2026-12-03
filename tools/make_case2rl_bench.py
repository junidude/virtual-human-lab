#!/usr/bin/env python3
"""Build the case2RL / DiagnosisBench page data from a DiagnosisBench viewer export.

The export is one HTML file whose `export-data` script holds gzip+base64 API answers:
two catalogs (en, ko) and one trace per run and language. The traces are the same in
both languages (the visit itself is in English); the catalogs differ.

Writes
  research/case2rl/bench-v1/board.en.json   cases, results, page facts (English)
  research/case2rl/bench-v1/board.ko.json   the same with the Korean task text
  research/case2rl/bench-v1/visits/<n>.json one replayable visit per case (English dialogue)

Every run is checked: the billed orders must add up to the cost verifier's total, the
catalog status must match the run summary, and nothing on the deny list may reach the
output (price-source hospital names, internal ids, legacy or partner-hospital wording).

    python3 tools/make_case2rl_bench.py --viewer diagnosisbench-viewer-2026-11-30.html
"""
import argparse
import base64
import gzip
import json
import re
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "research" / "case2rl" / "bench-v1"

LABELS = {
    "Physician tool call": "call", "의사 도구 호출": "call",
    "What the doctor received": "got", "의사가 받은 내용": "got",
    "Environment record · for grading": "rec", "환경 기록 · 채점용": "rec",
    "Clinical actions": "acts", "임상 행동 수": "acts",
    "Doctor model reasoning summary (summarised by the provider)": "think",
    "의사 모델 추론 요약 (제공사가 요약, 번역 안 함)": "think",
    "First-visit information shown": "first", "공개된 초진 정보": "first",
    "Physician message": "say", "의사 발화": "say",
    "Deferred requests": "skip", "보류된 요청": "skip",
}
DENY = [r"kaiser", r"newark", r"partner[- ]hospital", r"subscription", r"legacy", r"\bIRB\b", r"longevity", r"lucy",
        r"episode_id", r"toolu_", r"sha256", r"/home/", r"@[a-z0-9-]+\.[a-z]", r"severance", r"yonsei", r"세브란스", r"연세"]
DECISION = {"accepted": "yes", "declined": "no", "questions": "ask"}


def load_export(path):
    text = Path(path).read_text(encoding="utf-8")
    m = re.search(r'<script type="application/json" id="export-data">(.*?)</script>', text, re.S)
    if not m:
        raise SystemExit("no export-data block in " + str(path))
    raw = json.loads(m.group(1))
    return {k: json.loads(gzip.decompress(base64.b64decode(v))) for k, v in raw.items()}


def parse_turn(turn):
    out = {"think": None, "say": None, "first": None, "calls": []}
    cur = None
    for e in turn["entries"]:
        kind = LABELS.get(e["label"])
        if kind is None:
            raise SystemExit("unknown trace label: " + e["label"])
        if kind == "call":
            cur = {"call": json.loads(e["text"])}
            out["calls"].append(cur)
        elif kind in ("got", "rec", "acts"):
            cur[kind] = e["text"] if kind == "got" else json.loads(e["text"])
        elif kind in ("think", "say", "first"):
            out[kind] = e["text"]
    return out


def strip_name(text, name):
    lines = (text or "").split("\n")
    if lines and name and lines[0].strip().lower() == name.strip().lower():
        lines = lines[1:]
    return "\n".join(lines).strip()


def order_item(name, got, rec):
    st = rec.get("status")
    usd = rec.get("charge_usd")
    item = {"k": "order", "name": name}
    if st == "result_ready":
        item.update(src="sim" if rec.get("synthetic") else "case", res=strip_name(got, name))
    elif st == "already_retrieved":
        item.update(src="dup", res=strip_name(got, name))
    elif st == "care_order_placed":
        item.update(src="care", care=rec.get("care_kind", ""), res=strip_name(got, name))
    elif st == "consent_required":
        item.update(src="hold")
    elif st in ("needs_clarification", "unrecognized_test"):
        item.update(src="clarify", res=rec.get("message") or strip_name(got, name))
    elif st == "result_unavailable":
        item.update(src="na", res=strip_name(got, name))
    elif st == "consent_questions":
        item.update(src="hold")
    else:
        raise SystemExit(f"unknown order status {st!r}")
    billed = st in ("result_ready", "result_unavailable") or rec.get("billed")
    if usd is not None and billed and st != "already_retrieved":
        item["usd"] = round(float(usd), 2)
    if rec.get("turnaround"):
        item["late"] = rec["turnaround"]
    item["_rec"] = rec.get("record", "")
    return item


def build_visit(trace):
    turns, first = [], None
    for t in trace["turns"]:
        p = parse_turn(t)
        if p["first"]:
            first = json.loads(p["first"]).get("presentation")
        items = []
        if p["say"]:
            items.append({"k": "say", "text": p["say"]})
        for c in p["calls"]:
            name = c["call"]["name"]
            args = c["call"].get("arguments", {})
            rec = c.get("rec", {})
            got = c.get("got", "")
            act = c.get("acts", {}).get("used")
            if name == "open_chart":
                items.append({"k": "chart", "text": got, "act": act})
            elif name == "ask_patient":
                items.append({"k": "ask", "q": args.get("question", ""), "a": rec.get("value", {}).get("answer", got), "act": act})
            elif name == "discuss_test":
                tests = [args.get("test_id", "")] + list(args.get("additional_tests", []) or [])
                item = {"k": "talk", "tests": tests, "expl": args.get("explanation", ""),
                        "a": rec.get("answer", ""), "act": act,
                        "dec": [[d.get("test", ""), DECISION.get(d.get("decision"), "yes")] for d in rec.get("decisions", []) or []]}
                items.append(item)
                for r in rec.get("released_orders", []) or []:
                    obs = r.get("observation", r)
                    o = order_item(r.get("test", ""), obs.get("value") or "", obs)
                    o["act"] = act
                    items.append(o)
            elif name == "order_test":
                tid = args.get("test_id", "")
                if rec.get("status") == "split_order":
                    for r in rec.get("related_orders", []):
                        obs = dict(r.get("observation", {}))
                        if obs.get("status") is None:
                            obs["status"] = "result_ready" if obs.get("available") else "consent_required"
                        o = order_item(r.get("test", ""), obs.get("value") or "", obs)
                        o["act"] = act
                        o["split"] = tid
                        items.append(o)
                else:
                    o = order_item(tid, got, rec)
                    o["act"] = act
                    items.append(o)
            elif name == "submit_diagnosis":
                items.append({"k": "dx", "text": args.get("diagnosis", ""), "act": act})
            else:
                raise SystemExit("unknown tool " + name)
        if not items:
            continue
        m = re.match(r"Turn (\d+)", t["label"])
        if not m:
            raise SystemExit("no turn number in " + t["label"])
        # one doctor turn can hold several calls (a batch of orders); keep them together as one step
        if turns and turns[-1]["n"] == int(m.group(1)):
            turns[-1]["items"].extend(items)
            if p["think"] and "th" not in turns[-1]:
                turns[-1]["th"] = p["think"]
            continue
        turn = {"n": int(m.group(1)), "items": items}
        if p["think"]:
            turn["th"] = p["think"]
        turns.append(turn)
    for turn in turns:
        del turn["n"]
    return turns, first


def verifier(trace, index):
    return json.loads(trace["assessment"][index]["text"])


def source_ref(task):
    for c in task["capabilities"]:
        for g in (c.get("card") or {}).get("groups", []) or []:
            for r in g.get("refs", []):
                if r.get("checked_level") == "source":
                    return {"cite": r["cite"], "url": r.get("url", "")}
    raise SystemExit("no source reference for " + task["id"])


def age_sex(task):
    m = re.search(r"(\d+)-year-old", task["label"])
    if not m:
        raise SystemExit("no age in " + task["label"])
    for text in (task["label"], task["title"], task["scenario"]):
        w = re.search(r"\b(man|woman|male|female|boy|girl)\b", text)
        if w:
            return int(m.group(1)), "f" if w.group(1) in ("woman", "female", "girl") else "m"
    raise SystemExit("no sex in " + task["id"])


def where(setting):
    if re.search(r"emergency|\bED\b", setting, re.I):
        return "er"
    if re.search(r"clinic|outpatient", setting, re.I):
        return "clinic"
    return "ward"


def card(task, kind):
    for c in task["capabilities"]:
        if (c.get("card") or {}).get("type") == kind:
            return c["card"]
    raise SystemExit(f"no {kind} card in {task['id']}")


def deny_check(blob, where):
    for pat in DENY:
        m = re.search(pat, blob, re.I)
        if m:
            raise SystemExit(f"deny-list hit {pat!r} in {where}: …{blob[max(0, m.start() - 60):m.end() + 60]}…")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--viewer", required=True)
    args = ap.parse_args()
    data = load_export(args.viewer)
    cats = {lang: data[f"/api/catalog?history=current&lang={lang}"]["benchmarks"][0] for lang in ("en", "ko")}
    en_tasks = cats["en"]["tasks"]
    if len(en_tasks) != 50:
        raise SystemExit(f"expected 50 tasks, got {len(en_tasks)}")
    (OUT / "visits").mkdir(parents=True, exist_ok=True)
    results, n_by_id = {}, {}
    for t in en_tasks:
        run = t["runs"][0]
        trace = data[f"/api/trace?benchmark=diagnosisbench&lang=en&run={run['id']}"]
        turns, first = build_visit(trace)
        ev, cv = verifier(trace, 1), verifier(trace, 2)
        # mark the orders that satisfied a required group
        req_steps = {}
        for gi, chk in enumerate(ev["checks"]):
            for step, src in zip(chk.get("matched_steps", []), chk.get("matched_sources", [])):
                req_steps[(step, src)] = gi
        marked = set()
        billed = 0.0
        # tests the physicians in the report did not order (the cost verifier lists them per order)
        outside = {}
        for o in cv.get("outside_reference", []):
            if o.get("charge"):
                outside[o["record"]] = outside.get(o["record"], 0) + 1
        out_sum = sum(o["charge"] for o in cv.get("outside_reference", []) if o.get("charge"))
        flagged = 0.0
        for turn in turns:
            for it in turn["items"]:
                rec = it.pop("_rec", None)
                if it["k"] == "order":
                    billed += it.get("usd", 0.0)
                    gi = req_steps.get((it.get("act"), rec))
                    if gi is not None and gi not in marked and it["src"] in ("case", "sim"):
                        it["req"] = gi
                        marked.add(gi)
                    if it.get("usd") and outside.get(rec):
                        outside[rec] -= 1
                        it["out"] = 1
                        flagged += it["usd"]
        if abs(billed - cv["test_cost"]) > 0.02:
            raise SystemExit(f"{t['id']}: billed {billed:.2f} != verifier {cv['test_cost']:.2f}")
        if abs(flagged - out_sum) > 0.02:
            raise SystemExit(f"{t['id']}: tests beyond the physicians' path {flagged:.2f} != verifier {out_sum:.2f}")
        if abs(cv["test_cost"] - run["metrics"]["test_cost_usd"]) > 0.02:
            raise SystemExit(f"{t['id']}: verifier cost != catalog cost")
        passed_checks = [c["passed"] for c in ev["checks"]]
        dx = run["score_value"]
        status = "passed" if dx >= 4 and all(passed_checks) and cv["passed"] else "failed"
        if status != run["status"]:
            raise SystemExit(f"{t['id']}: recomputed {status} != recorded {run['status']}")
        summary = trace["summary"][0]["text"]
        if status == "passed" and not summary.startswith("Passed") or status == "failed" and not summary.startswith("Failed"):
            raise SystemExit(f"{t['id']}: summary disagrees: {summary}")
        n = t["display_number"]
        n_by_id[t["id"]] = n
        judge = trace["assessment"][0]["text"].replace("**REASONING**:", "").strip().split("\n\n")[0]
        visit = {"n": n, "first": first, "turns": turns, "judge": judge,
                 "diagnosis": next(it["text"] for tn in turns for it in tn["items"] if it["k"] == "dx")}
        blob = json.dumps(visit, ensure_ascii=False)
        deny_check(blob, f"visit {n}")
        (OUT / "visits" / f"{n}.json").write_text(blob, encoding="utf-8")
        results[t["id"]] = {
            "status": status, "dx": dx, "req": [sum(passed_checks), len(passed_checks)], "reqOk": passed_checks,
            "cost": round(cv["test_cost"], 2), "ref": round(cv["reference_amount"], 2), "budget": round(cv["budget_amount"], 2),
            "beyond": round(out_sum, 2), "steps": len(turns),
            "ratio": round(cv["test_cost"] / cv["reference_amount"], 3), "costOk": cv["passed"],
            "actions": trace["metrics"]["doctor_turns"], "turns": run["turn_count"], "minutes": round(run["seconds"] / 60, 1),
            "orders": sum(1 for tn in turns for it in tn["items"] if it["k"] == "order" and it["src"] in ("case", "sim", "na")),
            "simOrders": sum(1 for tn in turns for it in tn["items"] if it["k"] == "order" and it["src"] == "sim"),
            "asks": sum(1 for tn in turns for it in tn["items"] if it["k"] == "ask"),
        }
    passed = sum(r["status"] == "passed" for r in results.values())
    if passed != 38:
        raise SystemExit(f"expected 38 passes, got {passed}")
    for lang, cat in cats.items():
        suites = {s["id"]: (s["name_en"] if lang == "en" else s["name"]) for s in cat["suites"]}
        cases = []
        for t in cat["tasks"]:
            r = results[t["id"]]
            en_t = next(x for x in en_tasks if x["id"] == t["id"])
            age, sex = age_sex(en_t)
            dxc, tests = card(t, "diagnosis"), card(t, "tests")
            ladder = {x["score"]: x["text"] for x in dxc["ladder"]}
            ladder.setdefault(5, dxc["answer"])
            cases.append({
                "id": t["id"], "n": n_by_id[t["id"]], "div": t["group"], "divName": suites[t["group"]],
                "label": t["label"], "title": t["title"], "setting": t["setting"], "origin": t["origin"],
                "scenario": t["scenario"], "task": t["description"], "age": age, "sex": sex, "where": where(en_t["setting"]),
                "traps": [[c["name"], c["detail"]] for c in t["capabilities"] if c["kind"] == "trap"],
                "timing": [c["detail"] for c in t["capabilities"] if c["kind"] == "note"],
                "answer": dxc["answer"], "ladder": [[s, ladder[s]] for s in sorted(ladder, reverse=True)],
                "required": [[g["label"], g.get("options", [])] for g in tests["groups"]],
                "source": source_ref(next(x for x in en_tasks if x["id"] == t["id"])),
                **r,
            })
        cases.sort(key=lambda c: c["n"])
        # the patient mix in the catalog must agree with what we derived per case
        charts = cat["patients"][lang]["charts"]
        mix = {"sex": [sum(c["sex"] == "f" for c in cases), sum(c["sex"] == "m" for c in cases)],
               "where": [sum(c["where"] == w for c in cases) for w in ("ward", "er", "clinic")],
               "age": [sum(lo <= c["age"] <= hi for c in cases) for lo, hi in ((0, 29), (30, 49), (50, 69), (70, 200))]}
        if [v for _, v in charts[1]["stack"]] != mix["sex"] or [v for _, v in charts[2]["stack"]] != mix["where"] \
                or [v for _, v in charts[0]["bars"]] != mix["age"]:
            raise SystemExit(f"patient mix disagrees with the catalog: {mix}")
        costs = [c["cost"] for c in cases]
        board = {
            "lang": lang,
            "divisions": [[s["id"], suites[s["id"]]] for s in cat["suites"]],
            "trapNames": sorted({c[0] for x in cases for c in x["traps"]}, key=lambda n: -sum(n == c[0] for x in cases for c in x["traps"])),
            "patients": cat["patients"][lang]["charts"],
            "patientFacts": cat["patients"][lang]["facts"],
            "stats": {
                "tasks": len(cases), "passed": passed,
                "dxOk": sum(c["dx"] >= 4 for c in cases), "reqOk": sum(all(c["reqOk"]) for c in cases),
                "costOk": sum(c["costOk"] for c in cases), "medianCost": round(statistics.median(costs), 2),
                "meanCost": round(statistics.mean(costs), 2), "meanMinutes": round(statistics.mean(c["minutes"] for c in cases), 1),
                "medianRatio": round(statistics.median(c["ratio"] for c in cases), 2),
            },
            "cases": cases,
        }
        blob = json.dumps(board, ensure_ascii=False, separators=(",", ":"))
        deny_check(blob, f"board.{lang}")
        (OUT / f"board.{lang}.json").write_text(blob, encoding="utf-8")
    s = board["stats"]
    print(f"wrote {OUT.relative_to(ROOT)}: {s['tasks']} cases, {s['passed']} passed, diagnosis ≥4 in {s['dxOk']}, "
          f"required tests in {s['reqOk']}, within budget in {s['costOk']}; every bill matched its verifier")


if __name__ == "__main__":
    main()
