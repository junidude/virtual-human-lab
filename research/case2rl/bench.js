// case2RL / DiagnosisBench page. The centre is a trajectory reader for the 50 recorded visits:
// a case list, a timeline strip of the whole visit (one block per step, test bill above it),
// the steps themselves, and a summary panel. Below it: the bill, the traps, the cast, a quiz record.
// Data: bench-v1/board.<lang>.json and bench-v1/visits/<n>.json from tools/make_case2rl_bench.py.
(() => {
  const KO = (document.documentElement.lang || "").startsWith("ko");
  const V = "20261203-2";
  const BASE = "/research/case2rl/bench-v1/";
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const roots = {
    explorer: document.querySelector("[data-c2-explorer]"),
    bill: document.querySelector("[data-c2-bill]"),
    traps: document.querySelector("[data-c2-traps]"),
    room: document.querySelector("[data-c2-room]"),
    score: document.querySelector("[data-c2-score]"),
  };
  if (!roots.explorer) return;

  const EN = {
    loading: "Loading the 50 trajectories…", failed: "The visit records could not be loaded. Please reload the page.",
    where: { er: "ER", ward: "Ward", clinic: "Clinic" }, sex: { f: "F", m: "M" },
    search: "Search cases", all: "All", passed: "Passed", failed_: "Failed", allDiv: "All divisions", noCase: "No case matches.",
    steps: (n) => `${n} steps`, pickCase: "Case",
    prevCase: "‹ Previous case", nextCase: "Next case ›", prevStep: "‹ Step", nextStep: "Step ›",
    door: "At the door", setting: "Setting", firstInfo: "What the doctor knows", task: "Task given to the AI",
    head: { chart: "Opens the chart", say: "Speaks", ask: "Talks with the patient", talk: "Explains tests and asks for consent", order: (n) => `Orders ${n} item${n === 1 ? "" : "s"}`, dx: "Records the diagnosis" },
    acts: (a, b) => (a === b ? `action ${a}` : `actions ${a}–${b}`), delta: (d, cum) => `+${d} · total ${cum}`,
    who: { doctor: "AI doctor", patient: "Patient", chart: "Chart", system: "Order system", think: "Thinking · summary from the model provider" },
    dec: { yes: "Agreed", no: "Declined", ask: "Has questions" },
    src: { case: "From the case report", sim: "Written by the simulator · never graded", care: "Placed · no result", dup: "Already back", hold: "On hold until the patient agrees", clarify: "Order not understood", na: "Not back during the visit" },
    late: "final report", beyond: "not ordered by the physicians", reqTag: (i) => `required result ${i}`, splitFrom: (t) => `entered from “${t}”`,
    more: "Show all", less: "Show less", dxHidden: "Recorded. Make your call to see it.",
    view: { conv: "Conversation", compact: "Compact" },
    show: { think: "Thinking", talk: "Talk", tests: "Tests", care: "Care orders" },
    findPh: "Search this trajectory", hits: (n) => `${n} step${n === 1 ? "" : "s"} match`, noHit: "No match",
    quiz: "Quiz mode", quizHint: "Hide the diagnosis and reveal the visit step by step.",
    next: "Next step ▶", play: "Play ▶▶", pause: "Pause ❚❚", skip: "To the diagnosis", keys: "Keys: j / k move between steps",
    legend: { chart: "Chart", ask: "Patient talk", talk: "Consent", case: "Report results", sim: "Simulator results", care: "Care orders", dx: "Diagnosis", req: "required result", no: "declined" },
    billBy: "Test bill by step", ref: "physicians", limit: "limit",
    tipStep: (i, label, d) => `Step ${i} · ${label}${d ? ` · +${d}` : ""}`,
    glance: "At a glance", pass: "Passed", fail: "Failed",
    checks: { dx: "Diagnosis", req: "Required results", cost: "Test bill" },
    dxCheck: (s) => `${s}/5 · 4 or 5 passes`, reqCheck: (a, b) => `${a} of ${b} received`, costCheck: (c, b) => `${c} of a ${b} limit`,
    aiDx: "The AI's diagnosis", answer: "Answer in the report",
    spent: (c, inP, out) => `${c} on tests: ${inP} on tests the physicians also ordered, ${out} beyond them.`,
    counts: { asks: "questions", talks: "consent talks", declined: "declined", reports: "results from the report", sims: "results written by the simulator", care: "care orders" },
    reqList: "Required results", reqAt: (i) => `step ${i} →`, reqMissing: "never received", trapsHere: "Traps in this case",
    judge: "Judge's note", source: "Source", license: "CC BY 4.0",
    callTitle: "Your call", callIntro: "What is the diagnosis? Call it whenever you are ready. The fewer steps you need, the better.",
    callWait: "The AI is about to record its diagnosis. Make your call first.", justShow: "Just show me",
    yourScore: (s) => `Your call scores ${s}/5 on the judge's ladder.`, won: "You won!", missed: "Missed.",
    seen: (k, n, bill) => `You called it after ${k} of ${n} steps, with ${bill} of tests on the bill.`,
    reveal: "Show the AI's diagnosis", skipped: "You skipped the call on this one.", ladder: "Judge's ladder",
    betQ: "Bet first: on most of the 50 cases, who spent more on tests?",
    betA: [["ai", "The AI"], ["md", "The physicians in the report"], ["same", "About the same"]],
    betResult: (less, more, med) => `The AI spent less than the physicians on ${less} cases and more on ${more}. Its median bill was ${med}× theirs.`,
    limitLabel: (k) => `Budget limit: ${k}× the physicians' path`, noLimitLabel: "Budget limit: none",
    limitRead: (k, pass, over, fail) => `${k === null ? "With no limit" : `At ${k}×`}, ${pass} of 50 pass. ${over} right workups go over the limit. ${fail} fail on the diagnosis or a required result whatever the budget.`,
    axisX: "Physicians' path in the report (USD, log scale)", axisY: "AI's test bill (USD, log scale)",
    same: "same spend", keyPass: "passes", keyOver: "over the limit", keyFail: "wrong diagnosis or missing required result",
    tip: (c) => `#${c.n} · AI ${usd(c.cost)} · physicians ${usd(c.ref)} · ${c.ratio.toFixed(2)}×`, openHint: "Tap a dot to open that trajectory.",
    trapRead: (n, p) => `${n} cases have this trap. The AI passed ${p} of them.`, open: "Open trajectory ▶", showMore: (n) => `Show ${n} more`,
    mix: { facts: "What a patient is given (one example)" },
    score: {
      empty: "Turn on quiz mode in any trajectory and make a call. Your calls show up here.",
      head: (n, you, ai) => `You made ${n} call${n === 1 ? "" : "s"}. Your average: ${you}/5. The AI on the same cases: ${ai}/5.`,
      share: (p) => `On average you called it after ${p}% of the visit.`,
      bill: "You won the bill bet.", billLost: "You lost the bill bet.", you: "you", ai: "AI", reset: "Reset",
    },
  };
  const KOT = {
    loading: "진료 기록 50건을 불러오는 중…", failed: "진료 기록을 불러오지 못했습니다. 페이지를 새로고침해 주세요.",
    where: { er: "응급실", ward: "병동", clinic: "외래" }, sex: { f: "여", m: "남" },
    search: "증례 검색", all: "전체", passed: "통과", failed_: "실패", allDiv: "모든 과", noCase: "맞는 증례가 없습니다.",
    steps: (n) => `${n}단계`, pickCase: "증례",
    prevCase: "‹ 이전 증례", nextCase: "다음 증례 ›", prevStep: "‹ 단계", nextStep: "단계 ›",
    door: "진료 시작", setting: "진료 환경", firstInfo: "의사가 아는 것", task: "AI에게 준 과제",
    head: { chart: "차트를 엶", say: "말함", ask: "환자와 대화", talk: "검사를 설명하고 동의를 구함", order: (n) => `처방 ${n}건`, dx: "진단 기록" },
    acts: (a, b) => (a === b ? `임상 행동 ${a}` : `임상 행동 ${a}–${b}`), delta: (d, cum) => `+${d} · 누계 ${cum}`,
    who: { doctor: "AI 의사", patient: "환자", chart: "차트", system: "처방 시스템", think: "생각 · 모델 제공사의 요약(영어 원문)" },
    dec: { yes: "동의", no: "거절", ask: "질문 있음" },
    src: { case: "증례 보고 원문 결과", sim: "시뮬레이터가 쓴 결과 · 채점 안 함", care: "처방됨 · 결과 없음", dup: "이미 받은 결과", hold: "환자 동의 전까지 보류", clarify: "처방을 알아듣지 못함", na: "진료 중에 결과가 나오지 않음" },
    late: "최종 보고", beyond: "원문 의사가 하지 않은 검사", reqTag: (i) => `필수 결과 ${i}`, splitFrom: (t) => `"${t}"에서 나뉜 처방`,
    more: "전부 보기", less: "접기", dxHidden: "기록됨. 내 진단을 고르면 보입니다.",
    view: { conv: "대화", compact: "간단히" },
    show: { think: "생각", talk: "대화", tests: "검사", care: "치료·의뢰" },
    findPh: "이 기록에서 찾기", hits: (n) => `${n}단계에서 찾음`, noHit: "없음",
    quiz: "퀴즈 모드", quizHint: "진단을 가리고 한 단계씩 보여 줍니다.",
    next: "다음 단계 ▶", play: "재생 ▶▶", pause: "멈춤 ❚❚", skip: "진단 직전으로", keys: "키보드: j / k로 단계 이동",
    legend: { chart: "차트", ask: "환자 대화", talk: "동의", case: "원문 결과", sim: "시뮬레이터 결과", care: "치료·의뢰", dx: "진단", req: "필수 결과", no: "거절" },
    billBy: "단계별 검사비", ref: "원문 의사", limit: "한도",
    tipStep: (i, label, d) => `${i}단계 · ${label}${d ? ` · +${d}` : ""}`,
    glance: "한눈에", pass: "통과", fail: "실패",
    checks: { dx: "진단", req: "필수 결과", cost: "검사비" },
    dxCheck: (s) => `${s}/5 · 4점 이상 통과`, reqCheck: (a, b) => `${b}개 중 ${a}개 받음`, costCheck: (c, b) => `한도 ${b} 중 ${c}`,
    aiDx: "AI의 진단 (영어 원문)", answer: "원문의 정답",
    spent: (c, inP, out) => `검사비 ${c}: 원문 의사도 한 검사에 ${inP}, 하지 않은 검사에 ${out}.`,
    counts: { asks: "질문", talks: "동의 설명", declined: "거절", reports: "원문 결과", sims: "시뮬레이터가 쓴 결과", care: "치료·의뢰 처방" },
    reqList: "필수 결과", reqAt: (i) => `${i}단계 →`, reqMissing: "받지 못함", trapsHere: "이 증례의 함정",
    judge: "채점 AI의 설명 (영어 원문)", source: "출처", license: "CC BY 4.0",
    callTitle: "내 진단", callIntro: "진단이 무엇일까요? 준비되면 언제든 고르세요. 적은 단계에서 맞힐수록 좋습니다.",
    callWait: "AI가 진단을 기록하려 합니다. 먼저 내 진단을 고르세요.", justShow: "그냥 보기",
    yourScore: (s) => `내 진단은 채점 사다리에서 ${s}/5점입니다.`, won: "적중!", missed: "빗나감.",
    seen: (k, n, bill) => `${n}단계 중 ${k}단계, 검사비 ${bill}까지 보고 진단했습니다.`,
    reveal: "AI의 진단 보기", skipped: "이 증례는 진단을 고르지 않고 넘겼습니다.", ladder: "채점 사다리",
    betQ: "먼저 걸어 보세요. 50건 대부분에서 검사비를 더 쓴 쪽은?",
    betA: [["ai", "AI"], ["md", "원문의 의사들"], ["same", "비슷함"]],
    betResult: (less, more, med) => `AI는 ${less}건에서 원문 의사보다 적게, ${more}건에서 많이 썼습니다. AI 검사비의 중앙값은 의사의 ${med}배입니다.`,
    limitLabel: (k) => `예산 한도: 원문 의사 경로의 ${k}배`, noLimitLabel: "예산 한도: 없음",
    limitRead: (k, pass, over, fail) => `${k === null ? "한도가 없으면" : `${k}배에서`} 50건 중 ${pass}건 통과. 진단과 필수 결과를 다 맞히고도 한도를 넘는 증례 ${over}건. 예산과 상관없이 진단이나 필수 결과에서 떨어지는 증례 ${fail}건.`,
    axisX: "원문 의사들의 검사비 (USD, 로그 눈금)", axisY: "AI의 검사비 (USD, 로그 눈금)",
    same: "같은 금액", keyPass: "통과", keyOver: "한도 초과", keyFail: "진단 오답 또는 필수 결과 누락",
    tip: (c) => `#${c.n} · AI ${usd(c.cost)} · 의사 ${usd(c.ref)} · ${c.ratio.toFixed(2)}배`, openHint: "점을 누르면 그 진료 기록을 엽니다.",
    trapRead: (n, p) => `이 함정이 있는 증례 ${n}건 중 AI는 ${p}건을 통과했습니다.`, open: "기록 열기 ▶", showMore: (n) => `${n}건 더 보기`,
    mix: { facts: "환자 AI가 받는 사실 (예시)" },
    score: {
      empty: "아무 기록에서나 퀴즈 모드를 켜고 진단을 고르면 여기에 쌓입니다.",
      head: (n, you, ai) => `진단 ${n}개를 골랐습니다. 내 평균 ${you}/5점, 같은 증례에서 AI ${ai}/5점.`,
      share: (p) => `평균적으로 진료의 ${p}%를 보고 진단했습니다.`,
      bill: "검사비 내기에서 이겼습니다.", billLost: "검사비 내기에서 졌습니다.", you: "나", ai: "AI", reset: "초기화",
    },
  };
  const T = KO ? KOT : EN;

  // ---------- helpers ----------
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) n.append(kid.nodeType ? kid : String(kid));
    return n;
  }
  function sv(tag, attrs, ...kids) {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) n.setAttribute(k, v);
    for (const kid of kids.flat()) if (kid) n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return n;
  }
  function usd(v) { return "$" + Math.round(v).toLocaleString("en-US"); }
  function seeded(n) { let s = n * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
  function shuffle(list, n) { const r = seeded(n), a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function oneLine(s, n = 140) { const t = (s || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + " …" : t; }

  let QUERY = "";
  function marked(text) {
    const frag = document.createDocumentFragment();
    if (!QUERY) { frag.append(text); return frag; }
    const low = text.toLowerCase(), q = QUERY.toLowerCase();
    let i = 0, j;
    while ((j = low.indexOf(q, i)) >= 0) { frag.append(text.slice(i, j), el("mark", {}, text.slice(j, j + q.length))); i = j + q.length; }
    frag.append(text.slice(i));
    return frag;
  }
  function longText(text, limit = 320) {
    const box = el("div", { class: "c2-long" });
    text = text || "";
    if (text.length <= limit || (QUERY && text.toLowerCase().includes(QUERY.toLowerCase()))) { box.append(marked(text)); return box; }
    let open = false;
    const short = text.slice(0, limit).replace(/\s+\S*$/, "") + " …";
    const body = el("span", {}, short);
    const btn = el("button", { type: "button", class: "c2-more" }, T.more);
    btn.addEventListener("click", () => { open = !open; body.replaceChildren(open ? marked(text) : short); btn.textContent = open ? T.less : T.more; });
    box.append(body, " ", btn);
    return box;
  }

  // ---------- shared state ----------
  const S = { board: null, byN: new Map(), calls: new Map(), bet: null, visits: new Map(), current: null };
  const listeners = [];
  const changed = () => listeners.forEach((f) => f());
  async function visitData(n) {
    if (!S.visits.has(n)) S.visits.set(n, fetch(`${BASE}visits/${n}.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));
    return S.visits.get(n);
  }

  // what a step is, for its colour, its heading and the strip
  const ORDER_SRC = new Set(["case", "sim", "na", "dup", "clarify", "hold"]);
  function stepInfo(t) {
    const ks = t.items.map((i) => i.k);
    const orders = t.items.filter((i) => i.k === "order");
    let type = "chart";
    if (ks.includes("dx")) type = "dx";
    else if (orders.length) type = orders.some((o) => o.src === "case") ? "case" : orders.some((o) => o.src === "sim") ? "sim" : "care";
    else if (ks.includes("talk")) type = "talk";
    else if (ks.includes("ask")) type = "ask";
    const acts = t.items.map((i) => i.act).filter(Boolean);
    const label = type === "dx" ? T.head.dx : orders.length ? T.head.order(orders.length) : ks.includes("talk") ? T.head.talk : ks.includes("ask") ? T.head.ask : ks.includes("chart") ? T.head.chart : T.head.say;
    return {
      type, label, cost: orders.reduce((a, o) => a + (o.usd || 0), 0),
      a0: acts.length ? Math.min(...acts) : null, a1: acts.length ? Math.max(...acts) : null,
      req: orders.filter((o) => o.req !== undefined).map((o) => o.req),
      declined: t.items.some((i) => i.k === "talk" && i.dec.some(([, d]) => d === "no")),
      text: [t.th || "", ...t.items.map((i) => [i.q, i.a, i.text, i.expl, i.name, i.res, ...(i.tests || [])].filter(Boolean).join(" "))].join(" ").toLowerCase(),
    };
  }

  // ---------- the trajectory explorer ----------
  let openCase = () => {};
  function explorer(root) {
    const st = { filter: "all", div: "", q: "", view: "conv", show: { think: true, talk: true, tests: true, care: true }, quiz: false, shown: 0, waiting: false, timer: null, focus: 0 };
    let c = null, Vd = null, info = [];

    // left: case list
    const listSearch = el("input", { type: "search", class: "c2-input", placeholder: T.search, "aria-label": T.search });
    const listPills = el("div", { class: "c2-seg", role: "group" });
    const divSel = el("select", { class: "c2-select", "aria-label": T.allDiv }, el("option", { value: "" }, T.allDiv), ...S.board.divisions.map(([id, name]) => el("option", { value: id }, name)));
    const list = el("ul", { class: "c2-list" });
    const listBox = el("aside", { class: "c2-x-list" }, listSearch, el("div", { class: "c2-list-filters" }, listPills, divSel), list);

    // phone: case picker bar
    const picker = el("select", { class: "c2-select c2-picker", "aria-label": T.pickCase });
    S.board.divisions.forEach(([id, name]) => picker.append(el("optgroup", { label: name }, ...S.board.cases.filter((x) => x.div === id).map((x) => el("option", { value: x.n }, `#${x.n} · ${x.age}${T.sex[x.sex]} · ${x.status === "passed" ? "✓" : "✗"} · ${oneLine(x.label, 60)}`)))));
    const prevC = el("button", { type: "button", class: "c2-btn-s", "aria-label": T.prevCase }, "‹");
    const nextC = el("button", { type: "button", class: "c2-btn-s", "aria-label": T.nextCase }, "›");
    const pickBar = el("div", { class: "c2-pickbar" }, prevC, picker, nextC);

    // centre: header, sticky strip and toolbar, steps
    const head = el("header", { class: "c2-x-head" });
    const strip = el("div", { class: "c2-strip" });
    const viewSeg = el("div", { class: "c2-seg", role: "group" });
    const showBox = el("div", { class: "c2-shows" });
    const find = el("input", { type: "search", class: "c2-input c2-find", placeholder: T.findPh, "aria-label": T.findPh });
    const findRead = el("span", { class: "c2-find-read" });
    const findPrev = el("button", { type: "button", class: "c2-btn-s", "aria-label": "previous match" }, "↑");
    const findNext = el("button", { type: "button", class: "c2-btn-s", "aria-label": "next match" }, "↓");
    const quizBox = el("input", { type: "checkbox" });
    const quizCtl = el("div", { class: "c2-quizctl" });
    const tools = el("div", { class: "c2-tools" },
      viewSeg, showBox,
      el("div", { class: "c2-findbox" }, find, findPrev, findNext, findRead),
      el("label", { class: "c2-quiz", title: T.quizHint }, quizBox, " ", T.quiz));
    const sticky = el("div", { class: "c2-sticky" }, strip, quizCtl);
    const stepsBox = el("div", { class: "c2-steps" });
    const navPrev = el("button", { type: "button", class: "c2-link" }, T.prevCase);
    const navNext = el("button", { type: "button", class: "c2-link" }, T.nextCase);
    const reader = el("section", { class: "c2-x-reader", tabindex: "-1" }, head, tools, sticky, stepsBox,
      el("div", { class: "c2-x-foot" }, navPrev, el("span", { class: "c2-note" }, T.keys), navNext));

    // right: summary
    const side = el("aside", { class: "c2-x-side" });
    root.replaceChildren(pickBar, el("div", { class: "c2-x" }, listBox, reader, side));
    if ("ResizeObserver" in window) new ResizeObserver(() => root.style.setProperty("--c2-sticky-h", `${sticky.offsetHeight}px`)).observe(sticky);

    // ----- list -----
    const visible = () => S.board.cases.filter((x) => (st.filter === "all" || x.status === st.filter) && (!st.div || x.div === st.div)
      && (!st.q || `${x.n} ${x.label} ${x.title} ${x.divName}`.toLowerCase().includes(st.q.toLowerCase())));
    const drawList = () => {
      listPills.replaceChildren(...[["all", T.all], ["passed", T.passed], ["failed", T.failed_]].map(([id, label]) =>
        el("button", { type: "button", "aria-pressed": String(st.filter === id), onclick: () => { st.filter = id; drawList(); } }, label)));
      const rows = visible();
      list.replaceChildren(...(rows.length ? rows.map((x) => el("li", {}, el("button", {
        type: "button", class: `c2-list-row ${S.current === x.n ? "is-on" : ""}`, "aria-current": S.current === x.n ? "true" : null, onclick: () => openCase(x.n),
      }, el("span", { class: "c2-list-top" }, el("b", {}, `#${x.n}`), `${x.age}${T.sex[x.sex]} · ${T.where[x.where]} · ${x.divName}`,
        el("span", { class: `c2-dotmark ${x.status === "passed" ? "is-pass" : "is-fail"}`, title: x.status === "passed" ? T.passed : T.failed_ }, x.status === "passed" ? "✓" : "✗")),
      el("span", { class: "c2-list-label" }, x.label),
      el("span", { class: "c2-list-meta" }, `${T.steps(x.steps)} · ${usd(x.cost)}`, S.calls.get(x.n)?.score ? el("span", { class: `c2-you s${S.calls.get(x.n).score}` }, `${T.score.you} ${S.calls.get(x.n).score}/5`) : null)))) : [el("li", { class: "c2-note" }, T.noCase)]));
      const on = list.querySelector(".is-on");
      if (on && on.offsetParent) { const lb = list.getBoundingClientRect(), ob = on.getBoundingClientRect(); if (ob.top < lb.top || ob.bottom > lb.bottom) list.scrollTop += ob.top - lb.top - 40; }
    };
    listSearch.addEventListener("input", () => { st.q = listSearch.value.trim(); drawList(); });
    divSel.addEventListener("change", () => { st.div = divSel.value; drawList(); });
    picker.addEventListener("change", () => openCase(Number(picker.value)));
    const stepCase = (d) => {
      const order = S.board.cases.map((x) => x.n);
      const i = order.indexOf(S.current);
      openCase(order[(i + d + order.length) % order.length]);
    };
    prevC.addEventListener("click", () => stepCase(-1)); nextC.addEventListener("click", () => stepCase(1));
    navPrev.addEventListener("click", () => { stepCase(-1); reader.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" }); });
    navNext.addEventListener("click", () => { stepCase(1); reader.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" }); });

    // ----- toolbar -----
    const drawTools = () => {
      viewSeg.replaceChildren(...[["conv", T.view.conv], ["compact", T.view.compact]].map(([id, label]) =>
        el("button", { type: "button", "aria-pressed": String(st.view === id), onclick: () => { st.view = id; drawTools(); drawSteps(); } }, label)));
      showBox.replaceChildren(...Object.keys(st.show).map((k) => el("button", { type: "button", class: `c2-chipbtn is-${k}`, "aria-pressed": String(st.show[k]), onclick: () => { st.show[k] = !st.show[k]; drawTools(); applyShow(); } }, T.show[k])));
      quizCtl.replaceChildren();
      if (st.quiz && Vd) {
        const done = st.shown >= Vd.turns.length;
        const nb = el("button", { type: "button", class: "btn btn-primary c2-btn-sm", disabled: done || null, onclick: () => { stopPlay(); advance(st.shown + 1); } }, T.next);
        const pb = el("button", { type: "button", class: "btn c2-ghost c2-btn-sm", disabled: done || null }, st.timer ? T.pause : T.play);
        pb.addEventListener("click", () => {
          if (st.timer) { stopPlay(); return; }
          st.timer = setInterval(() => { if (st.shown >= Vd.turns.length || st.waiting) { stopPlay(); return; } advance(st.shown + 1); }, REDUCED ? 300 : 1300);
          advance(st.shown + 1); drawTools();
        });
        const sk = el("button", { type: "button", class: "c2-link", disabled: done || st.shown >= dxTurn() || null, onclick: () => { stopPlay(); advance(dxTurn()); } }, T.skip);
        quizCtl.append(nb, pb, sk, el("span", { class: "c2-note" }, `${Math.min(st.shown, Vd.turns.length)} / ${Vd.turns.length}`));
      }
    };
    const applyShow = () => { for (const k of Object.keys(st.show)) reader.classList.toggle(`hide-${k}`, !st.show[k]); };
    quizBox.addEventListener("change", () => {
      stopPlay();
      st.quiz = quizBox.checked;
      const m = S.calls.get(c.n);
      st.shown = st.quiz ? (m && m.revealed ? Vd.turns.length : m ? m.step : 1) : Vd.turns.length;
      st.waiting = false;
      drawAll();
    });

    // ----- search inside the trajectory -----
    let hits = [], hitAt = -1;
    const runFind = () => {
      QUERY = find.value.trim();
      hits = QUERY.length >= 2 ? info.map((s, i) => (i < st.shown && s.text.includes(QUERY.toLowerCase()) ? i : -1)).filter((i) => i >= 0) : [];
      if (QUERY.length < 2) QUERY = "";
      findRead.textContent = QUERY ? (hits.length ? T.hits(hits.length) : T.noHit) : "";
      hitAt = -1;
      drawStrip(); drawSteps();
    };
    let findTimer = null;
    find.addEventListener("input", () => { clearTimeout(findTimer); findTimer = setTimeout(runFind, 180); });
    const jumpHit = (d) => { if (!hits.length) return; hitAt = (hitAt + d + hits.length) % hits.length; goStep(hits[hitAt]); };
    findNext.addEventListener("click", () => jumpHit(1)); findPrev.addEventListener("click", () => jumpHit(-1));
    find.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); jumpHit(e.shiftKey ? -1 : 1); } });

    // ----- strip: the whole visit at a glance -----
    const drawStrip = () => {
      const N = Vd.turns.length;
      const shownN = st.shown;
      const cum = []; let run = 0;
      info.forEach((s, i) => { if (i < shownN) run += s.cost; cum.push(run); });
      const top = Math.max(c.budget, c.cost) * 1.08;
      const H = 60, yy = (v) => H - 4 - (v / top) * (H - 10);
      let d = `M0,${yy(0)}`;
      cum.forEach((v, i) => { if (i < shownN) d += ` L${(i / N) * 1000},${yy(i ? cum[i - 1] : 0)} L${(i / N) * 1000},${yy(v)} L${((i + 1) / N) * 1000},${yy(v)}`; });
      const svg = sv("svg", { viewBox: `0 0 1000 ${H}`, preserveAspectRatio: "none", class: "c2-strip-svg", "aria-hidden": "true" },
        sv("line", { x1: 0, x2: 1000, y1: yy(c.ref), y2: yy(c.ref), class: "c2-strip-ref" }),
        sv("line", { x1: 0, x2: 1000, y1: yy(c.budget), y2: yy(c.budget), class: "c2-strip-limit" }),
        sv("path", { d: d + ` L${(shownN / N) * 1000},${H} L0,${H} Z`, class: "c2-strip-area" }),
        sv("path", { d, class: "c2-strip-line" }));
      const lbl = (v, cls, text) => el("span", { class: `c2-strip-lbl ${cls}`, style: `top:${(yy(v) / H) * 100}%` }, text);
      const blocks = el("div", { class: "c2-blocks", role: "list" }, ...info.map((s, i) => {
        const locked = i >= shownN;
        const hidden = st.quiz && s.type === "dx" && !(S.calls.get(c.n) || {}).revealed;
        return el("button", {
          type: "button", role: "listitem", class: `c2-block t-${locked ? "locked" : s.type} ${i === st.focus ? "is-focus" : ""} ${hits.includes(i) ? "is-hit" : ""}`,
          title: locked ? `${i + 1}` : T.tipStep(i + 1, hidden ? T.head.dx : s.label, s.cost ? usd(s.cost) : ""), "aria-label": locked ? `${i + 1}` : T.tipStep(i + 1, s.label, s.cost ? usd(s.cost) : ""),
          disabled: locked || null, onclick: () => goStep(i),
        }, !locked && s.req.length ? el("i", { class: "m-req" }) : null, !locked && s.declined ? el("i", { class: "m-no" }) : null);
      }));
      const shownCost = cum[Math.max(0, shownN - 1)] || 0;
      strip.replaceChildren(
        el("div", { class: "c2-strip-top" }, el("span", { class: "c2-mini-h" }, T.billBy), el("b", { class: shownCost > c.budget ? "is-over" : "" }, usd(shownCost))),
        el("div", { class: "c2-strip-chart" }, svg, lbl(c.ref, "is-ref", `${T.ref} ${usd(c.ref)}`), lbl(c.budget, "is-limit", `${T.limit} ${usd(c.budget)}`)),
        blocks,
        el("div", { class: "c2-legend" }, ...["chart", "ask", "talk", "case", "sim", "care", "dx"].map((k) => el("span", { class: `lg l-${k}` }, T.legend[k])),
          el("span", { class: "lg l-req" }, T.legend.req), el("span", { class: "lg l-no" }, T.legend.no)));
    };

    // ----- steps -----
    const bubble = (who, cls, ...kids) => el("div", { class: `c2-msg ${cls}` }, el("span", { class: "c2-who" }, T.who[who]), ...kids);
    const revealed = () => !st.quiz || !!(S.calls.get(c.n) || {}).revealed;
    const orderTags = (it) => el("div", { class: "c2-order-tags" }, el("span", { class: `c2-src is-${it.src}` }, T.src[it.src]),
      it.out ? el("span", { class: "c2-tag is-out" }, T.beyond) : null,
      it.late && it.src !== "care" ? el("span", { class: "c2-tag" }, T.late) : null,
      it.split ? el("span", { class: "c2-tag" }, T.splitFrom(it.split)) : null,
      it.req !== undefined && revealed() ? el("span", { class: "c2-tag is-req" }, T.reqTag(it.req + 1)) : null);
    const kindClass = (it) => (it.k === "order" ? (it.src === "care" ? "is-care-item" : "is-test-item") : "is-talk-item");
    const convItem = (it) => {
      if (it.k === "chart") return bubble("chart", "is-chart is-talk-item", longText(it.text, 400));
      if (it.k === "say") return bubble("doctor", "is-doc is-talk-item", el("p", {}, marked(it.text)));
      if (it.k === "ask") return [bubble("doctor", "is-doc is-talk-item", longText(it.q, 420)), bubble("patient", "is-pt is-talk-item", longText(it.a, 420))];
      if (it.k === "talk") return [bubble("doctor", "is-doc is-talk-item", el("div", { class: "c2-talk-tests" }, ...it.tests.map((x) => el("span", {}, x))), longText(it.expl, 300)),
        bubble("patient", "is-pt is-talk-item", longText(it.a, 360), el("div", { class: "c2-decs" }, ...it.dec.map(([test, d]) => el("span", { class: `c2-dec is-${d}` }, `${T.dec[d]} · ${test}`))))];
      if (it.k === "dx") return revealed() ? bubble("doctor", "is-doc is-dx is-talk-item", el("p", {}, marked(it.text))) : bubble("doctor", "is-doc is-dx is-hidden is-talk-item", el("p", {}, T.dxHidden));
      return el("div", { class: `c2-order is-${it.src} ${it.req !== undefined && revealed() ? "is-req" : ""} ${kindClass(it)}` },
        el("div", { class: "c2-order-head" }, el("b", {}, marked(it.name)), it.usd ? el("span", { class: "c2-price" }, usd(it.usd)) : null),
        orderTags(it), it.res && it.src !== "hold" ? longText(it.res, 260) : null);
    };
    const compactItem = (it) => {
      let icon, line, full;
      if (it.k === "chart") { icon = "▤"; line = it.text; full = longText(it.text, 2000); }
      else if (it.k === "say") { icon = "D"; line = it.text; full = null; }
      else if (it.k === "ask") { icon = "D"; line = `${it.q}  ⟶  ${it.a}`; full = [bubble("doctor", "is-doc", longText(it.q, 2000)), bubble("patient", "is-pt", longText(it.a, 2000))]; }
      else if (it.k === "talk") { icon = "✎"; line = `${it.tests.join(", ")} · ${it.dec.map(([, d]) => T.dec[d]).filter((v, i, a) => a.indexOf(v) === i).join(" / ")}`; full = [longText(it.expl, 2000), bubble("patient", "is-pt", longText(it.a, 2000))]; }
      else if (it.k === "dx") { icon = "★"; line = revealed() ? it.text : T.dxHidden; full = null; }
      else { icon = it.src === "case" ? "●" : it.src === "sim" ? "◆" : "○"; line = `${it.name}${it.usd ? ` · ${usd(it.usd)}` : ""} · ${it.res ? oneLine(it.res, 160) : T.src[it.src]}`; full = [orderTags(it), it.res ? longText(it.res, 4000) : null]; }
      const cls = `c2-row ${kindClass(it)} k-${it.k} ${it.k === "order" ? `s-${it.src}` : ""}`;
      const summary = el("span", { class: "c2-row-line" }, el("span", { class: "c2-row-icon", "aria-hidden": "true" }, icon), el("span", { class: "c2-row-text" }, marked(oneLine(line, 220))));
      if (!full) return el("div", { class: cls }, summary);
      return el("details", { class: cls }, el("summary", {}, summary), el("div", { class: "c2-row-full" }, full));
    };
    const doorCard = () => el("article", { class: "c2-step c2-door", id: "step-0" },
      el("div", { class: "c2-step-rail" }, el("span", { class: "c2-step-n t-door" }, "0")),
      el("div", { class: "c2-step-body" }, el("header", { class: "c2-step-head" }, el("b", {}, T.door)),
        el("dl", { class: "c2-case-dl" }, el("dt", {}, T.setting), el("dd", {}, c.setting), el("dt", {}, T.firstInfo), el("dd", {}, KO || !Vd.first ? c.scenario : Vd.first), el("dt", {}, T.task), el("dd", {}, c.task))));
    const drawSteps = () => {
      let cum = 0;
      const arts = [doorCard()];
      Vd.turns.slice(0, st.shown).forEach((t, i) => {
        const s = info[i];
        cum += s.cost;
        const body = el("div", { class: "c2-step-body" },
          el("header", { class: "c2-step-head" }, el("b", {}, st.quiz && s.type === "dx" && !revealed() ? T.head.dx : s.label),
            s.a0 ? el("span", {}, T.acts(s.a0, s.a1)) : null, s.cost ? el("span", { class: "c2-step-cost" }, T.delta(usd(s.cost), usd(cum))) : null));
        if (t.th) body.append(el("div", { class: "c2-think" }, el("span", { class: "c2-who" }, T.who.think), longText(t.th, st.view === "compact" ? 160 : 260)));
        if (st.view === "conv") {
          let orders = null;
          for (const it of t.items) {
            if (it.k === "order") { if (!orders) { orders = el("div", { class: "c2-orders" }, el("span", { class: "c2-who" }, T.who.system)); body.append(orders); } orders.append(convItem(it)); continue; }
            orders = null;
            body.append(...[convItem(it)].flat());
          }
        } else body.append(el("div", { class: "c2-rows" }, ...t.items.map(compactItem)));
        arts.push(el("article", { class: `c2-step ${hits.includes(i) ? "is-hit" : ""} ${i === st.focus ? "is-focus" : ""}`, id: `step-${i + 1}`, "data-i": i },
          el("div", { class: "c2-step-rail" }, el("button", { type: "button", class: `c2-step-n t-${s.type}`, onclick: () => goStep(i), title: `#${i + 1}` }, String(i + 1))), body));
      });
      stepsBox.replaceChildren(...arts);
      stepsBox.classList.toggle("is-compact", st.view === "compact");
      observe();
    };

    // ----- focus, scroll spy, keyboard -----
    // the current step is the one crossing a thin line just under the sticky strip
    let spy = null, lockSpy = 0;
    const observe = () => {
      if (spy) spy.disconnect();
      if (!("IntersectionObserver" in window)) return;
      const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-height")) || 64;
      const top = Math.round(hh + sticky.offsetHeight + 16);
      spy = new IntersectionObserver((entries) => {
        if (Date.now() < lockSpy) return;
        const vis = entries.filter((e) => e.isIntersecting).map((e) => Number(e.target.dataset.i));
        if (!vis.length) return;
        const i = Math.min(...vis);
        if (i !== st.focus) { st.focus = i; markFocus(); }
      }, { rootMargin: `-${top}px 0px -${Math.max(0, window.innerHeight - top - 24)}px 0px` });
      stepsBox.querySelectorAll(".c2-step[data-i]").forEach((n) => spy.observe(n));
    };
    window.addEventListener("resize", () => { if (Vd) observe(); });
    const markFocus = () => {
      strip.querySelectorAll(".c2-block").forEach((b, i) => b.classList.toggle("is-focus", i === st.focus));
      stepsBox.querySelectorAll(".c2-step[data-i]").forEach((n) => n.classList.toggle("is-focus", Number(n.dataset.i) === st.focus));
    };
    const goStep = (i) => {
      if (i < 0 || i >= st.shown) return;
      st.focus = i; markFocus();
      lockSpy = Date.now() + 1100;
      const n = document.getElementById(`step-${i + 1}`);
      if (n) n.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
      try { history.replaceState(null, "", `#case-${c.n}-step-${i + 1}`); } catch (e) { /* ignore */ }
    };
    document.addEventListener("keydown", (e) => {
      if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "select" || tag === "textarea") return;
      const r = reader.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === "j") { e.preventDefault(); goStep(Math.min(st.shown - 1, st.focus + 1)); }
      else if (e.key === "k") { e.preventDefault(); goStep(Math.max(0, st.focus - 1)); }
    });

    // ----- quiz mode -----
    const dxTurn = () => Vd.turns.findIndex((t) => t.items.some((i) => i.k === "dx"));
    const stopPlay = () => { clearInterval(st.timer); st.timer = null; };
    const advance = (to) => {
      const dx = dxTurn();
      if (!S.calls.get(c.n) && to >= dx) { to = dx; st.waiting = true; stopPlay(); }
      if (to > st.shown) {
        st.shown = Math.min(to, Vd.turns.length);
        st.focus = st.shown - 1;
        drawStrip(); drawSteps(); drawSide();
        const n = document.getElementById(`step-${st.shown}`);
        if (n) n.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "nearest" });
      } else drawSide();
      if (st.shown >= Vd.turns.length) stopPlay();
      drawTools();
    };
    const tallySoFar = () => info.slice(0, st.shown).reduce((a, s) => a + s.cost, 0);
    const pick = (score) => {
      S.calls.set(c.n, { score, step: st.shown, bill: tallySoFar(), revealed: false, pct: Math.round((st.shown / Vd.turns.length) * 100) });
      st.waiting = false;
      drawSide(); changed();
    };
    const callPanel = () => {
      const m = S.calls.get(c.n);
      if (!m) {
        const opts = shuffle(c.ladder.filter(([s]) => s === 5 || s <= 2), c.n);
        return el("div", { class: "c2-call" }, el("h3", { class: "c2-call-h" }, T.callTitle),
          el("p", { class: st.waiting ? "c2-call-wait" : "c2-note" }, st.waiting ? T.callWait : T.callIntro),
          el("div", { class: "c2-choices" }, ...opts.map(([s, text]) => el("button", { type: "button", class: "c2-choice", onclick: () => pick(s) }, cap(text)))),
          st.waiting ? el("button", { type: "button", class: "c2-link", onclick: () => pick(0) }, T.justShow) : null);
      }
      const box = el("div", { class: "c2-call" }, el("h3", { class: "c2-call-h" }, T.callTitle));
      if (m.score) box.append(el("p", { class: `c2-call-res s${m.score}` }, el("b", {}, m.score === 5 ? T.won : m.score >= 4 ? "✓" : T.missed), " ", T.yourScore(m.score)),
        el("p", { class: "c2-note" }, T.seen(m.step, Vd.turns.length, usd(m.bill))));
      else box.append(el("p", { class: "c2-note" }, T.skipped));
      box.append(el("p", { class: "c2-mini-h" }, T.ladder), el("ol", { class: "c2-ladder" }, ...c.ladder.map(([s, text]) => el("li", { class: m.score === s ? "is-mine" : "" }, el("b", {}, String(s)), cap(text)))));
      if (!m.revealed) box.append(el("button", { type: "button", class: "btn btn-primary c2-btn-sm", onclick: () => { m.revealed = true; st.shown = Vd.turns.length; drawAll(); goStep(dxTurn()); changed(); } }, T.reveal));
      return box;
    };

    // ----- summary panel -----
    const drawSide = () => {
      const open = revealed();
      const kids = [];
      if (st.quiz) kids.push(callPanel());
      const sum = { asks: 0, talks: 0, declined: 0, reports: 0, sims: 0, care: 0 };
      Vd.turns.slice(0, st.shown).forEach((t) => t.items.forEach((it) => {
        if (it.k === "ask") sum.asks++;
        if (it.k === "talk") { sum.talks++; if (it.dec.some(([, d]) => d === "no")) sum.declined++; }
        if (it.k === "order") { if (it.src === "case") sum.reports++; else if (it.src === "sim") sum.sims++; else if (it.src === "care") sum.care++; }
      }));
      const reqStep = c.required.map((_, gi) => info.findIndex((s, i) => i < st.shown && s.req.includes(gi)));
      const box = el("div", { class: "c2-glance" }, el("p", { class: "c2-mini-h" }, T.glance));
      if (open) {
        const ok = c.status === "passed";
        const check = (good, name, text) => el("li", { class: good ? "is-ok" : "is-bad" }, el("b", {}, good ? "✓" : "✗"), el("span", {}, name), el("span", { class: "c2-check-v" }, text));
        box.append(el("p", { class: `c2-verdict-badge ${ok ? "is-pass" : "is-fail"}` }, ok ? T.pass : T.fail),
          el("ul", { class: "c2-checks" }, check(c.dx >= 4, T.checks.dx, T.dxCheck(c.dx)), check(c.reqOk.every(Boolean), T.checks.req, T.reqCheck(c.req[0], c.req[1])),
            check(c.costOk, T.checks.cost, T.costCheck(usd(c.cost), usd(c.budget)))),
          el("div", { class: "c2-side-block" }, el("p", { class: "c2-mini-h" }, T.aiDx), el("p", { class: "c2-side-dx" }, Vd.diagnosis),
            el("p", { class: "c2-mini-h" }, T.answer), el("p", {}, c.answer)));
      }
      const top = Math.max(c.budget, c.cost) * 1.08, pc = (v) => `${(v / top) * 100}%`;
      if (open) box.append(el("div", { class: "c2-side-block" }, el("p", { class: "c2-mini-h" }, T.checks.cost),
        el("span", { class: "c2-spend" }, el("i", { class: "is-in", style: `width:${pc(c.cost - c.beyond)}` }), el("i", { class: "is-out", style: `width:${pc(c.beyond)}` }),
          el("span", { class: "c2-mark", style: `left:${pc(c.ref)}` }), el("span", { class: "c2-mark is-limit", style: `left:${pc(c.budget)}` })),
        el("p", { class: "c2-note" }, T.spent(usd(c.cost), usd(c.cost - c.beyond), usd(c.beyond)))));
      box.append(el("ul", { class: "c2-counts" }, ...Object.entries(sum).filter(([k, v]) => k !== "declined" || v).map(([k, v]) => el("li", { class: `n-${k}` }, el("b", {}, String(v)), T.counts[k]))));
      if (open) {
        box.append(el("div", { class: "c2-side-block" }, el("p", { class: "c2-mini-h" }, T.reqList), el("ol", { class: "c2-reqs" }, ...c.required.map(([label], gi) =>
          el("li", { class: c.reqOk[gi] ? "is-ok" : "is-bad" }, el("span", {}, `${c.reqOk[gi] ? "✓" : "✗"} ${label}`), " ",
            reqStep[gi] >= 0 ? el("button", { type: "button", class: "c2-link", onclick: () => goStep(reqStep[gi]) }, T.reqAt(reqStep[gi] + 1)) : el("span", { class: "c2-miss" }, T.reqMissing))))),
        el("div", { class: "c2-side-block" }, el("p", { class: "c2-mini-h" }, T.trapsHere), el("ul", { class: "c2-traps-list" }, ...c.traps.map(([name, d]) => el("li", {}, el("b", {}, name), " ", d)))),
        el("details", { class: "c2-judge" }, el("summary", {}, T.judge), el("p", {}, Vd.judge)));
      }
      box.append(el("p", { class: "c2-source" }, `${T.source}: `, c.source.url ? el("a", { href: c.source.url, target: "_blank", rel: "noopener" }, c.source.cite) : c.source.cite, ` · ${T.license}`));
      kids.push(box);
      side.replaceChildren(...kids);
    };

    const drawHead = () => {
      head.replaceChildren(el("p", { class: "c2-case-n" }, `#${c.n} · ${c.divName} · ${T.where[c.where]} · ${c.age}${T.sex[c.sex]}`),
        el("h3", {}, c.label),
        el("p", { class: "c2-x-meta" }, `${c.origin} · ${T.steps(Vd.turns.length)} · ${usd(c.cost)}`,
          revealed() ? el("span", { class: `c2-chip ${c.status === "passed" ? "is-pass" : "is-fail"}` }, c.status === "passed" ? T.pass : T.fail) : null));
    };
    const drawAll = () => { applyShow(); drawHead(); drawTools(); drawStrip(); drawSteps(); drawSide(); drawList(); };

    openCase = async (n, scroll) => {
      stopPlay();
      S.current = n;
      picker.value = String(n);
      drawList();
      if (scroll) document.getElementById("trajectories")?.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
      c = S.byN.get(n);
      stepsBox.replaceChildren(el("p", { class: "c2-empty" }, T.loading));
      let data;
      try { data = await visitData(n); } catch (e) { stepsBox.replaceChildren(el("p", { class: "c2-empty" }, T.failed)); return; }
      if (S.current !== n) return;
      Vd = data;
      info = Vd.turns.map(stepInfo);
      const m = S.calls.get(n);
      st.shown = st.quiz ? (m && m.revealed ? Vd.turns.length : m ? m.step : 1) : Vd.turns.length;
      st.waiting = false; st.focus = 0;
      find.value = ""; QUERY = ""; hits = []; findRead.textContent = "";
      drawAll();
      try { history.replaceState(null, "", `#case-${n}`); } catch (e) { /* ignore */ }
      changed();
    };
    listeners.push(() => { if (c) drawList(); });
    return { goStepWhenReady: (i) => { const t = setInterval(() => { if (Vd && document.getElementById(`step-${i + 1}`)) { clearInterval(t); goStep(i); } }, 80); setTimeout(() => clearInterval(t), 4000); } };
  }

  // ---------- the bill ----------
  function bill(root) {
    const W = 720, H = 470, L = 64, R = 18, TOP = 16, B = 52;
    const lo = Math.log10(1000), hi = Math.log10(60000);
    const x = (v) => L + ((Math.log10(v) - lo) / (hi - lo)) * (W - L - R);
    const y = (v) => H - B - ((Math.log10(v) - lo) / (hi - lo)) * (H - TOP - B);
    const cases = S.board.cases;
    let k = 1.5;
    const betBox = el("div", { class: "c2-bet" });
    const plotBox = el("div", { class: "c2-plot" });
    const slider = el("input", { type: "range", min: 1, max: 4.1, step: 0.1, value: k, "aria-label": T.limitLabel(1.5) });
    const label = el("span", { class: "c2-limit-k" });
    const read = el("p", { class: "c2-limit-read", "aria-live": "polite" });
    const tip = el("div", { class: "c2-tip", hidden: true });
    const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "c2-scatter", role: "img", "aria-label": T.axisY });
    plotBox.append(el("div", { class: "c2-limit" }, label, slider), el("div", { class: "c2-svg-wrap" }, svg, tip), read,
      el("p", { class: "c2-key" }, el("span", { class: "k-pass" }), T.keyPass, el("span", { class: "k-over" }), T.keyOver, el("span", { class: "k-fail" }), T.keyFail),
      el("p", { class: "c2-note" }, T.openHint));
    root.replaceChildren(betBox, plotBox);
    slider.addEventListener("input", () => { k = Number(slider.value); draw(); });
    const less = cases.filter((c) => c.ratio < 1).length, more = cases.length - less;
    const med = S.board.stats.medianRatio;
    const truth = med < 0.9 ? "md" : med > 1.1 ? "ai" : "same";
    const drawBet = () => {
      if (!S.bet) {
        plotBox.classList.add("is-veiled");
        betBox.replaceChildren(el("p", { class: "c2-bet-q" }, T.betQ),
          el("div", { class: "c2-choices is-row" }, ...T.betA.map(([id, text]) => el("button", { type: "button", class: "c2-choice", onclick: () => { S.bet = { id, won: id === truth }; drawBet(); changed(); } }, text))));
        return;
      }
      plotBox.classList.remove("is-veiled");
      betBox.replaceChildren(el("p", { class: "c2-bet-res" }, el("b", { class: S.bet.won ? "c2-win" : "c2-miss" }, S.bet.won ? T.won : T.missed), " ", T.betResult(less, more, med)));
    };
    const ticks = [1000, 2000, 5000, 10000, 20000, 50000];
    const draw = () => {
      const lim = k > 4.05 ? Infinity : k;
      label.textContent = lim === Infinity ? T.noLimitLabel : T.limitLabel(k.toFixed(1));
      svg.replaceChildren();
      if (lim !== Infinity) svg.append(sv("polygon", { points: `${x(1000)},${y(1000 * lim)} ${x(60000 / lim)},${y(60000)} ${x(1000)},${y(60000)}`, class: "c2-over-zone" }));
      for (const t of ticks) {
        svg.append(sv("line", { x1: x(t), x2: x(t), y1: TOP, y2: H - B, class: "c2-grid" }), sv("line", { x1: L, x2: W - R, y1: y(t), y2: y(t), class: "c2-grid" }),
          sv("text", { x: x(t), y: H - B + 18, "text-anchor": "middle", class: "c2-tick" }, `$${t / 1000}k`),
          sv("text", { x: L - 8, y: y(t) + 4, "text-anchor": "end", class: "c2-tick" }, `$${t / 1000}k`));
      }
      svg.append(sv("line", { x1: x(1000), y1: y(1000), x2: x(60000), y2: y(60000), class: "c2-same" }),
        sv("text", { x: x(42000), y: y(42000) + 16, class: "c2-line-t", "text-anchor": "middle" }, T.same));
      if (lim !== Infinity) svg.append(sv("line", { x1: x(1000), y1: y(1000 * lim), x2: x(60000 / lim), y2: y(60000), class: "c2-limit-line" }),
        sv("text", { x: x(Math.min(30000, 52000 / lim)) - 6, y: y(Math.min(30000, 52000 / lim) * lim) - 6, class: "c2-line-t is-limit", "text-anchor": "end" }, `${k.toFixed(1)}×`));
      svg.append(sv("text", { x: (L + W - R) / 2, y: H - 10, "text-anchor": "middle", class: "c2-axis" }, T.axisX),
        sv("text", { x: 16, y: (TOP + H - B) / 2, "text-anchor": "middle", class: "c2-axis", transform: `rotate(-90 16 ${(TOP + H - B) / 2})` }, T.axisY));
      let pass = 0, over = 0, fail = 0;
      for (const c of cases) {
        const workup = c.dx >= 4 && c.reqOk.every(Boolean);
        const inBudget = c.cost <= c.ref * lim + 0.01;
        const cls = !workup ? "is-fail" : inBudget ? "is-pass" : "is-over";
        if (!workup) fail++; else if (inBudget) pass++; else over++;
        const dot = sv("circle", { cx: x(c.ref), cy: y(c.cost), r: 7, class: `c2-dot ${cls}`, tabindex: 0, role: "button", "aria-label": T.tip(c) });
        const show = () => { tip.hidden = false; tip.textContent = T.tip(c); const r = svg.getBoundingClientRect(); tip.style.left = `${(x(c.ref) / W) * r.width}px`; tip.style.top = `${(y(c.cost) / H) * r.height}px`; };
        dot.addEventListener("mouseenter", show); dot.addEventListener("focus", show);
        dot.addEventListener("mouseleave", () => { tip.hidden = true; }); dot.addEventListener("blur", () => { tip.hidden = true; });
        dot.addEventListener("click", () => openCase(c.n, true));
        dot.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCase(c.n, true); } });
        svg.append(dot);
      }
      read.textContent = T.limitRead(lim === Infinity ? null : k.toFixed(1), pass, over, fail);
    };
    drawBet();
    draw();
    listeners.push(() => { if (!S.bet) drawBet(); });
  }

  // ---------- the traps ----------
  function traps(root) {
    const names = S.board.trapNames;
    let pick = names[0], limit = 6;
    const pills = el("div", { class: "c2-pills", role: "group" });
    const read = el("p", { class: "c2-trap-read" });
    const cards = el("div", { class: "c2-trap-cards" });
    const moreBtn = el("button", { type: "button", class: "c2-link" });
    root.replaceChildren(pills, read, cards, moreBtn);
    moreBtn.addEventListener("click", () => { limit += 12; draw(); });
    const draw = () => {
      pills.replaceChildren(...names.map((n) => {
        const cnt = S.board.cases.filter((c) => c.traps.some(([t]) => t === n)).length;
        return el("button", { type: "button", class: "c2-pill", "aria-pressed": String(n === pick), onclick: () => { pick = n; limit = 6; draw(); } }, `${n} `, el("small", {}, String(cnt)));
      }));
      const cs = S.board.cases.filter((c) => c.traps.some(([t]) => t === pick));
      read.textContent = T.trapRead(cs.length, cs.filter((c) => c.status === "passed").length);
      cards.replaceChildren(...cs.slice(0, limit).map((c) => {
        const d = c.traps.find(([t]) => t === pick)[1];
        return el("article", { class: "c2-trap-card" },
          el("p", { class: "c2-case-n" }, `#${c.n} · ${c.divName}`), el("h4", {}, c.label), el("p", { class: "c2-trap-d" }, d),
          el("div", { class: "c2-trap-foot" }, el("span", { class: `c2-chip ${c.status === "passed" ? "is-pass" : "is-fail"}` }, c.status === "passed" ? T.pass : T.fail),
            el("button", { type: "button", class: "c2-link", onclick: () => openCase(c.n, true) }, T.open)));
      }));
      moreBtn.hidden = cs.length <= limit;
      moreBtn.textContent = T.showMore(Math.min(12, cs.length - limit));
    };
    draw();
  }

  // ---------- who is in the room: patient example and mix ----------
  function room(root) {
    const ch = S.board.patients;
    const bars = (chart) => el("div", { class: "c2-mix" }, el("p", { class: "c2-mini-h" }, chart.label, chart.note ? ` · ${chart.note}` : ""),
      ...(chart.bars || chart.stack).map(([name, v]) => el("div", { class: "c2-mix-row" }, el("span", {}, name), el("span", { class: "c2-mix-track" }, el("i", { style: `width:${(v / 50) * 100}%` })), el("b", {}, String(v)))));
    root.replaceChildren(
      el("div", { class: "c2-facts-box" }, el("p", { class: "c2-mini-h" }, T.mix.facts), ...S.board.patientFacts.map((f) => el("p", { class: "c2-fact-bubble" }, f))),
      el("div", { class: "c2-mixes" }, bars(ch[0]), bars(ch[1]), bars(ch[2])));
  }

  // ---------- quiz record ----------
  function scorecard(root) {
    const draw = () => {
      const rows = [...S.calls.entries()].filter(([, m]) => m.score);
      const kids = [];
      if (!rows.length && !S.bet) kids.push(el("p", { class: "c2-note" }, T.score.empty));
      if (rows.length) {
        const you = rows.reduce((a, [, m]) => a + m.score, 0) / rows.length;
        const ai = rows.reduce((a, [n]) => a + S.byN.get(n).dx, 0) / rows.length;
        kids.push(el("p", { class: "c2-score-head" }, T.score.head(rows.length, you.toFixed(1), ai.toFixed(1))),
          el("p", { class: "c2-note" }, T.score.share(Math.round(rows.reduce((a, [, m]) => a + m.pct, 0) / rows.length))),
          el("ul", { class: "c2-score-list" }, ...rows.map(([n, m]) => {
            const c = S.byN.get(n);
            return el("li", {}, el("button", { type: "button", class: "c2-link", onclick: () => openCase(n, true) }, `#${n}`), el("span", {}, c.label),
              el("span", { class: `c2-score-v s${m.score}` }, `${T.score.you} ${m.score}/5`), el("span", { class: "c2-score-v" }, `${T.score.ai} ${c.dx}/5`));
          })));
      }
      if (S.bet) kids.push(el("p", { class: "c2-note" }, S.bet.won ? T.score.bill : T.score.billLost));
      if (rows.length || S.bet) kids.push(el("button", { type: "button", class: "c2-link", onclick: () => { S.calls.clear(); S.bet = null; changed(); if (S.current) openCase(S.current, false); } }, T.score.reset));
      root.replaceChildren(...kids);
    };
    listeners.push(draw);
    draw();
  }

  Object.values(roots).forEach((r) => r && r.replaceChildren(el("p", { class: "c2-empty" }, T.loading)));
  fetch(`${BASE}board.${KO ? "ko" : "en"}.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((data) => {
    S.board = data;
    data.cases.forEach((c) => S.byN.set(c.n, c));
    let ex = null;
    const run = (key, fn) => { if (!roots[key]) return; try { const r = fn(roots[key]); if (key === "explorer") ex = r; } catch (e) { console.error(e); roots[key].replaceChildren(el("p", { class: "c2-empty" }, T.failed)); } };
    run("explorer", explorer); run("bill", bill); run("traps", traps); run("room", room); run("score", scorecard);
    const m = /^#case-(\d+)(?:-step-(\d+))?$/.exec(location.hash);
    if (m && S.byN.has(Number(m[1]))) {
      openCase(Number(m[1]), true);
      if (m[2] && ex) ex.goStepWhenReady(Number(m[2]) - 1);
    } else openCase(26, false);
  }).catch(() => Object.values(roots).forEach((r) => r && r.replaceChildren(el("p", { class: "c2-empty" }, T.failed))));
})();
