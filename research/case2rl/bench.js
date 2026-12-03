// case2RL / DiagnosisBench page: pick a patient, sit in on the AI doctor's visit, make your own call,
// then look at the bill and the traps. Data: bench-v1/board.<lang>.json and bench-v1/visits/<n>.json,
// written by tools/make_case2rl_bench.py from the DiagnosisBench viewer export of 2026-11-30.
(() => {
  const KO = (document.documentElement.lang || "").startsWith("ko");
  const V = "20261203-1";
  const BASE = "/research/case2rl/bench-v1/";
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const roots = {
    board: document.querySelector("[data-c2-board]"),
    visit: document.querySelector("[data-c2-visit]"),
    bill: document.querySelector("[data-c2-bill]"),
    traps: document.querySelector("[data-c2-traps]"),
    room: document.querySelector("[data-c2-room]"),
    score: document.querySelector("[data-c2-score]"),
  };
  if (!roots.board) return;

  const EN = {
    loading: "Loading the 50 visits…", failed: "The visit records could not be loaded. Please reload the page.",
    showAI: "Show the AI's results", hideAI: "Hide the AI's results", random: "Random patient",
    where: { er: "ER", ward: "Ward", clinic: "Clinic" }, sex: { f: "F", m: "M" },
    rowPass: (p) => `${p}/5 passed`, youDot: "you played this",
    pickFirst: "Pick a patient above, or press Random patient.",
    next: "Next step ▶", play: "Play ▶▶", pause: "Pause ❚❚", skip: "Skip to the call", restart: "Start over",
    thinking: "Show the doctor's thinking",
    stepOf: (k, n) => `Step ${k} of ${n}`,
    hud: { actions: "Clinical actions", bill: "Test bill", ref: "physicians' path", limit: "limit", req: "Required results", asks: (n) => `${n} questions`, tests: (n) => `${n} tests back`, sim: (n) => `${n} written by the simulator` },
    who: { doctor: "AI doctor", patient: "Patient", chart: "Chart", system: "Order system", think: "Thinking (summary from the model provider)" },
    chartOpened: "Opened the chart", explains: "Explains the plan and asks for agreement", orders: "Orders",
    dec: { yes: "Agreed", no: "Declined", ask: "Has questions" },
    src: { case: "From the case report", sim: "Written by the simulator · never graded", care: "Placed · no result", dup: "Already back", hold: "On hold until the patient agrees", clarify: "Order not understood", na: "Not back during the visit" },
    late: "final report", more: "Show all", less: "Show less", splitFrom: (t) => `entered from “${t}”`,
    dxRecorded: "Diagnosis recorded", dxHidden: "The AI has recorded a diagnosis. Make your call to see it.",
    callTitle: "Your call", callIntro: "What is the diagnosis? Call it whenever you are ready. The fewer steps you need, the better.",
    callWait: "The AI is about to record its diagnosis. Make your call first.", justShow: "Just show me",
    yourScore: (s) => `Your call scores ${s}/5 on the judge's ladder.`,
    seen: (k, n, bill) => `You called it after ${k} of ${n} steps, with ${bill} of tests on the bill.`,
    aiTook: (n, bill) => `The AI used ${n} steps and ${bill}.`,
    reveal: "Show the AI's diagnosis", skipped: "You skipped the call on this one.",
    pass: "Passed", fail: "Failed", aiDx: "The AI's diagnosis", judge: "Judge's note",
    checks: { dx: "Diagnosis", req: "Required results", cost: "Test bill" },
    dxCheck: (s) => `${s}/5 · 4 or 5 passes`, reqCheck: (a, b) => `${a} of ${b} received`,
    costCheck: (c, b) => `${c} of a ${b} limit`, reqList: "Required results", trapsHere: "Traps in this case",
    answer: "Answer in the report", ladder: "Judge's ladder", source: "Source", license: "CC BY 4.0",
    task: "Task given to the AI", setting: "Setting", firstInfo: "What the doctor knows at the door",
    betQ: "Bet first: on most of the 50 cases, who spent more on tests?",
    betA: [["ai", "The AI"], ["md", "The physicians in the report"], ["same", "About the same"]],
    betRight: "You won!", betWrong: "Missed.",
    betResult: (less, more, med) => `The AI spent less than the physicians on ${less} cases and more on ${more}. Its median bill was ${med}× theirs.`,
    limitLabel: (k) => `Budget limit: ${k}× the physicians' path`, noLimit: "no limit", noLimitLabel: "Budget limit: none",
    limitRead: (k, pass, over, fail) => `${k === null ? "With no limit" : `At ${k}×`}, ${pass} of 50 pass. ${over} right workups go over the limit. ${fail} fail on the diagnosis or a required result whatever the budget.`,
    axisX: "Physicians' path in the report (USD, log scale)", axisY: "AI's test bill (USD, log scale)",
    same: "same spend", keyPass: "passes", keyOver: "over the limit", keyFail: "wrong diagnosis or missing required result",
    tip: (c) => `#${c.n} · AI ${usd(c.cost)} · physicians ${usd(c.ref)} · ${c.ratio.toFixed(2)}×`, openHint: "Tap a dot to replay that visit.",
    trapRead: (n, p) => `${n} cases have this trap. The AI passed ${p} of them.`, replay: "Replay ▶", showMore: (n) => `Show ${n} more`,
    mix: { facts: "What a patient is given (one example)", age: "Age", sex: "Sex", where: "Where they are seen" },
    score: {
      empty: "Make a call in any visit and it will show up here.",
      head: (n, you, ai) => `You made ${n} call${n === 1 ? "" : "s"}. Your average: ${you}/5. The AI on the same cases: ${ai}/5.`,
      faster: (p) => `On average you called it after ${p}% of the visit.`,
      bill: "You won the bill bet.", billLost: "You lost the bill bet.",
      rows: { you: "you", ai: "AI" }, reset: "Reset",
    },
  };
  const KOT = {
    loading: "진료 50건을 불러오는 중…", failed: "진료 기록을 불러오지 못했습니다. 페이지를 새로고침해 주세요.",
    showAI: "AI 결과 보기", hideAI: "AI 결과 가리기", random: "아무 환자나",
    where: { er: "응급실", ward: "병동", clinic: "외래" }, sex: { f: "여", m: "남" },
    rowPass: (p) => `5건 중 ${p}건 통과`, youDot: "내가 해 본 증례",
    pickFirst: "위에서 환자를 고르거나 '아무 환자나'를 누르세요.",
    next: "다음 단계 ▶", play: "재생 ▶▶", pause: "멈춤 ❚❚", skip: "진단 직전으로", restart: "처음부터",
    thinking: "의사의 생각 보기",
    stepOf: (k, n) => `${n}단계 중 ${k}단계`,
    hud: { actions: "임상 행동", bill: "검사비", ref: "원문 의사", limit: "한도", req: "필수 결과", asks: (n) => `질문 ${n}`, tests: (n) => `받은 검사 ${n}`, sim: (n) => `시뮬레이터가 쓴 결과 ${n}` },
    who: { doctor: "AI 의사", patient: "환자", chart: "차트", system: "처방 시스템", think: "생각 (모델 제공사가 요약, 영어 원문)" },
    chartOpened: "차트를 열었습니다", explains: "검사 계획을 설명하고 동의를 구함", orders: "처방",
    dec: { yes: "동의", no: "거절", ask: "질문 있음" },
    src: { case: "증례 보고 원문 결과", sim: "시뮬레이터가 쓴 결과 · 채점 안 함", care: "처방됨 · 결과 없음", dup: "이미 받은 결과", hold: "환자 동의 전까지 보류", clarify: "처방을 알아듣지 못함", na: "진료 중에 결과가 나오지 않음" },
    late: "최종 보고", more: "전부 보기", less: "접기", splitFrom: (t) => `"${t}"에서 나뉜 처방`,
    dxRecorded: "진단 기록", dxHidden: "AI가 진단을 기록했습니다. 내 진단을 내리면 보입니다.",
    callTitle: "내 진단", callIntro: "진단이 무엇일까요? 준비되면 언제든 고르세요. 적은 단계에서 맞힐수록 좋습니다.",
    callWait: "AI가 진단을 기록하려 합니다. 먼저 내 진단을 고르세요.", justShow: "그냥 보기",
    yourScore: (s) => `내 진단은 채점 사다리에서 ${s}/5점입니다.`,
    seen: (k, n, bill) => `${n}단계 중 ${k}단계, 검사비 ${bill}까지 보고 진단했습니다.`,
    aiTook: (n, bill) => `AI는 ${n}단계, 검사비 ${bill}를 썼습니다.`,
    reveal: "AI의 진단 보기", skipped: "이 증례는 진단을 고르지 않고 넘겼습니다.",
    pass: "통과", fail: "실패", aiDx: "AI의 진단", judge: "채점 AI의 설명 (영어 원문)",
    checks: { dx: "진단", req: "필수 결과", cost: "검사비" },
    dxCheck: (s) => `${s}/5 · 4점 이상 통과`, reqCheck: (a, b) => `${b}개 중 ${a}개 받음`,
    costCheck: (c, b) => `한도 ${b} 중 ${c}`, reqList: "필수 결과", trapsHere: "이 증례의 함정",
    answer: "원문의 정답", ladder: "채점 사다리", source: "출처", license: "CC BY 4.0",
    task: "AI에게 준 과제", setting: "진료 환경", firstInfo: "진료 시작 때 의사가 아는 것",
    betQ: "먼저 걸어 보세요. 50건 대부분에서 검사비를 더 쓴 쪽은?",
    betA: [["ai", "AI"], ["md", "원문의 의사들"], ["same", "비슷함"]],
    betRight: "적중!", betWrong: "빗나감.",
    betResult: (less, more, med) => `AI는 ${less}건에서 원문 의사보다 적게, ${more}건에서 많이 썼습니다. AI 검사비의 중앙값은 의사의 ${med}배입니다.`,
    limitLabel: (k) => `예산 한도: 원문 의사 경로의 ${k}배`, noLimit: "한도 없음", noLimitLabel: "예산 한도: 없음",
    limitRead: (k, pass, over, fail) => `${k === null ? "한도가 없으면" : `${k}배에서`} 50건 중 ${pass}건 통과. 진단과 필수 결과를 다 맞히고도 한도를 넘는 증례 ${over}건. 예산과 상관없이 진단이나 필수 결과에서 떨어지는 증례 ${fail}건.`,
    axisX: "원문 의사들의 검사비 (USD, 로그 눈금)", axisY: "AI의 검사비 (USD, 로그 눈금)",
    same: "같은 금액", keyPass: "통과", keyOver: "한도 초과", keyFail: "진단 오답 또는 필수 결과 누락",
    tip: (c) => `#${c.n} · AI ${usd(c.cost)} · 의사 ${usd(c.ref)} · ${c.ratio.toFixed(2)}배`, openHint: "점을 누르면 그 진료를 다시 봅니다.",
    trapRead: (n, p) => `이 함정이 있는 증례 ${n}건 중 AI는 ${p}건을 통과했습니다.`, replay: "다시 보기 ▶", showMore: (n) => `${n}건 더 보기`,
    mix: { facts: "환자 AI가 받는 사실 (예시)", age: "나이", sex: "성별", where: "어디서 만나나" },
    score: {
      empty: "어느 진료에서든 진단을 고르면 여기에 쌓입니다.",
      head: (n, you, ai) => `진단 ${n}개를 골랐습니다. 내 평균 ${you}/5점, 같은 증례에서 AI ${ai}/5점.`,
      faster: (p) => `평균적으로 진료의 ${p}%를 보고 진단했습니다.`,
      bill: "검사비 내기에서 이겼습니다.", billLost: "검사비 내기에서 졌습니다.",
      rows: { you: "나", ai: "AI" }, reset: "초기화",
    },
  };
  const T = KO ? KOT : EN;

  // ---------- helpers ----------
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "html") n.innerHTML = v;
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
  function longText(text, limit = 320) {
    const box = el("div", { class: "c2-long" });
    if (!text || text.length <= limit) { box.textContent = text || ""; return box; }
    let open = false;
    const body = el("span", {}, text.slice(0, limit).replace(/\s+\S*$/, "") + " …");
    const btn = el("button", { type: "button", class: "c2-more" }, T.more);
    btn.addEventListener("click", () => { open = !open; body.textContent = open ? text : text.slice(0, limit).replace(/\s+\S*$/, "") + " …"; btn.textContent = open ? T.less : T.more; });
    box.append(body, " ", btn);
    return box;
  }

  // ---------- shared state ----------
  const S = { board: null, byN: new Map(), showAI: false, calls: new Map(), bet: null, visits: new Map() };
  const listeners = [];
  const changed = () => listeners.forEach((f) => f());

  async function visitData(n) {
    if (!S.visits.has(n)) S.visits.set(n, fetch(`${BASE}visits/${n}.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));
    return S.visits.get(n);
  }

  // ---------- 1. the board of 50 patients ----------
  function board(root) {
    const grid = el("div", { class: "c2-board" });
    const aiBtn = el("button", { type: "button", class: "btn c2-ghost", "aria-pressed": "false" }, T.showAI);
    const rnd = el("button", { type: "button", class: "btn btn-primary" }, T.random);
    root.replaceChildren(el("div", { class: "c2-row-btns" }, rnd, aiBtn), grid);
    aiBtn.addEventListener("click", () => { S.showAI = !S.showAI; aiBtn.setAttribute("aria-pressed", String(S.showAI)); aiBtn.textContent = S.showAI ? T.hideAI : T.showAI; draw(); });
    rnd.addEventListener("click", () => {
      const left = S.board.cases.filter((c) => !S.calls.has(c.n));
      const pool = left.length ? left : S.board.cases;
      openCase(pool[Math.floor(Math.random() * pool.length)].n, true);
    });
    const draw = () => {
      grid.replaceChildren(...S.board.divisions.map(([id, name]) => {
        const cs = S.board.cases.filter((c) => c.div === id);
        const p = cs.filter((c) => c.status === "passed").length;
        return el("div", { class: "c2-div" },
          el("div", { class: "c2-div-name" }, el("b", {}, name), S.showAI ? el("span", {}, T.rowPass(p)) : null),
          el("div", { class: "c2-tiles" }, ...cs.map((c) => {
            const mine = S.calls.get(c.n);
            const cls = ["c2-tile", S.showAI ? (c.status === "passed" ? "is-pass" : "is-fail") : "", S.current === c.n ? "is-on" : ""].join(" ");
            return el("button", { type: "button", class: cls, title: c.label, "aria-label": `#${c.n} ${c.label}`, onclick: () => openCase(c.n, true) },
              el("span", { class: "c2-tile-n" }, `#${c.n}`),
              el("span", { class: "c2-tile-who" }, `${c.age}${T.sex[c.sex]}`),
              el("span", { class: `c2-tile-where is-${c.where}` }, T.where[c.where]),
              S.showAI ? el("span", { class: "c2-tile-mark", "aria-hidden": "true" }, c.status === "passed" ? "✓" : "✗") : null,
              mine && mine.score ? el("span", { class: `c2-tile-you s${mine.score}`, title: T.youDot }, String(mine.score)) : null);
          })));
      }));
    };
    listeners.push(draw);
    draw();
  }

  // ---------- 2. the visit player ----------
  let openCase = () => {};
  function visit(root) {
    const head = el("div", { class: "c2-case" });
    const hud = el("div", { class: "c2-hud" });
    const feed = el("div", { class: "c2-feed", "aria-live": "polite" });
    const ctrl = el("div", { class: "c2-ctrl" });
    const call = el("div", { class: "c2-call" });
    const verdict = el("div", { class: "c2-verdict" });
    const side = el("aside", { class: "c2-side" }, head, call);
    const mainCol = el("div", { class: "c2-main" }, hud, el("div", { class: "c2-feed-wrap" }, feed), ctrl);
    root.replaceChildren(el("p", { class: "c2-empty" }, T.pickFirst));
    let V_ = null, c = null, shown = 0, timer = null, think = true, waiting = false;
    const btnNext = el("button", { type: "button", class: "btn btn-primary" }, T.next);
    const btnPlay = el("button", { type: "button", class: "btn c2-ghost" }, T.play);
    const btnSkip = el("button", { type: "button", class: "c2-link" }, T.skip);
    const btnRestart = el("button", { type: "button", class: "c2-link" }, T.restart);
    const thinkBox = el("input", { type: "checkbox", checked: true });
    const stepRead = el("span", { class: "c2-step" });
    ctrl.append(btnNext, btnPlay, btnSkip, btnRestart, el("label", { class: "c2-toggle" }, thinkBox, " ", T.thinking), stepRead);
    thinkBox.addEventListener("change", () => { think = thinkBox.checked; root.classList.toggle("no-think", !think); });

    const dxTurn = () => V_.turns.findIndex((t) => t.items.some((i) => i.k === "dx"));
    const mine = () => S.calls.get(c.n);
    const stop = () => { clearInterval(timer); timer = null; btnPlay.textContent = T.play; };

    const tally = (upto) => {
      let bill = 0, act = 0, asks = 0, tests = 0, sim = 0;
      const req = new Set();
      for (const t of V_.turns.slice(0, upto)) for (const it of t.items) {
        if (it.act) act = Math.max(act, it.act);
        if (it.k === "ask") asks++;
        if (it.k === "order") {
          bill += it.usd || 0;
          if (it.src === "case" || it.src === "sim") { tests++; if (it.src === "sim") sim++; }
          if (it.req !== undefined) req.add(it.req);
        }
      }
      return { bill, act, asks, tests, sim, req };
    };

    const drawHud = () => {
      const s = tally(shown);
      const top = Math.max(c.budget, c.cost) * 1.08;
      const pct = (v) => `${Math.min(100, (v / top) * 100)}%`;
      const over = s.bill > c.budget;
      hud.replaceChildren(
        el("div", { class: "c2-hud-cell" }, el("span", { class: "c2-hud-k" }, T.hud.actions), el("b", {}, `${s.act}/60`),
          el("span", { class: "c2-meter" }, el("i", { style: `width:${(s.act / 60) * 100}%` }))),
        el("div", { class: "c2-hud-cell c2-hud-bill" }, el("span", { class: "c2-hud-k" }, T.hud.bill), el("b", { class: over ? "is-over" : "" }, usd(s.bill)),
          el("span", { class: "c2-bar" }, el("i", { class: over ? "is-over" : "", style: `width:${pct(s.bill)}` }),
            el("span", { class: "c2-mark", style: `left:${pct(c.ref)}`, title: `${T.hud.ref} ${usd(c.ref)}` }),
            el("span", { class: "c2-mark is-limit", style: `left:${pct(c.budget)}`, title: `${T.hud.limit} ${usd(c.budget)}` })),
          el("span", { class: "c2-bar-key" }, `▏${T.hud.ref} ${usd(c.ref)} · ▍${T.hud.limit} ${usd(c.budget)}`)),
        el("div", { class: "c2-hud-cell" }, el("span", { class: "c2-hud-k" }, T.hud.req),
          el("span", { class: "c2-req" }, ...c.required.map((_, i) => el("i", { class: s.req.has(i) ? "is-got" : "", title: `${T.hud.req} ${i + 1}` })))),
        el("div", { class: "c2-hud-cell c2-hud-small" }, el("span", {}, T.hud.asks(s.asks)), el("span", {}, T.hud.tests(s.tests)), el("span", {}, T.hud.sim(s.sim))));
      stepRead.textContent = T.stepOf(Math.min(shown, V_.turns.length), V_.turns.length);
      const done = shown >= V_.turns.length;
      btnNext.disabled = done; btnPlay.disabled = done; btnSkip.disabled = done || shown >= dxTurn();
    };

    const bubble = (who, cls, ...kids) => el("div", { class: `c2-msg ${cls}` }, el("span", { class: "c2-who" }, T.who[who]), ...kids);
    const orderCard = (it) => el("div", { class: `c2-order is-${it.src} ${it.req !== undefined ? "is-req" : ""}` },
      el("div", { class: "c2-order-head" }, el("b", {}, it.name), it.usd ? el("span", { class: "c2-price" }, usd(it.usd)) : null),
      el("div", { class: "c2-order-tags" }, el("span", { class: `c2-src is-${it.src}` }, T.src[it.src]),
        it.late && it.src !== "care" ? el("span", { class: "c2-tag" }, T.late) : null,
        it.split ? el("span", { class: "c2-tag" }, T.splitFrom(it.split)) : null,
        it.req !== undefined && revealed() ? el("span", { class: "c2-tag is-req" }, `${T.hud.req} ${it.req + 1}`) : null),
      it.res && it.src !== "hold" ? longText(it.res, 260) : null);
    const revealed = () => !!(mine() && mine().revealed);

    const renderTurn = (t, i) => {
      const box = el("div", { class: "c2-turn", "data-turn": i });
      if (t.th) box.append(el("div", { class: "c2-think" }, el("span", { class: "c2-who" }, T.who.think), longText(t.th, 240)));
      let orders = null;
      const flush = () => { if (orders) { box.append(orders); orders = null; } };
      for (const it of t.items) {
        if (it.k === "order") {
          if (!orders) orders = el("div", { class: "c2-orders" }, el("span", { class: "c2-who" }, `${T.who.system} · ${T.orders}`));
          orders.append(orderCard(it));
          continue;
        }
        flush();
        if (it.k === "chart") box.append(bubble("chart", "is-chart", el("p", { class: "c2-msg-h" }, T.chartOpened), longText(it.text, 400)));
        else if (it.k === "say") box.append(bubble("doctor", "is-doc", el("p", {}, it.text)));
        else if (it.k === "ask") box.append(bubble("doctor", "is-doc", longText(it.q, 420)), bubble("patient", "is-pt", longText(it.a, 420)));
        else if (it.k === "talk") {
          box.append(bubble("doctor", "is-doc", el("p", { class: "c2-msg-h" }, T.explains), longText(it.expl, 300)),
            bubble("patient", "is-pt", longText(it.a, 360),
              el("div", { class: "c2-decs" }, ...it.dec.map(([test, d]) => el("span", { class: `c2-dec is-${d}` }, `${T.dec[d]} · ${test}`)))));
        } else if (it.k === "dx") {
          box.append(revealed()
            ? bubble("doctor", "is-doc is-dx", el("p", { class: "c2-msg-h" }, T.dxRecorded), el("p", {}, it.text))
            : bubble("doctor", "is-doc is-dx is-hidden", el("p", {}, T.dxHidden)));
        }
      }
      flush();
      return box;
    };

    const drawFeed = (animateFrom = -1) => {
      feed.replaceChildren(...V_.turns.slice(0, shown).map((t, i) => {
        const n = renderTurn(t, i);
        if (i >= animateFrom && animateFrom >= 0 && !REDUCED) n.classList.add("is-new");
        return n;
      }));
      if (animateFrom >= 0) {
        const last = feed.lastElementChild;
        if (last) feed.parentElement.scrollTo({ top: last.offsetTop - 8, behavior: REDUCED ? "auto" : "smooth" });
      } else feed.parentElement.scrollTop = 0;
    };

    const advance = (to) => {
      const dx = dxTurn();
      if (!mine() && to >= dx) { to = dx; waiting = true; stop(); }
      if (to <= shown) { drawCall(); return; }
      const from = shown;
      shown = Math.min(to, V_.turns.length);
      drawFeed(from);
      drawHud();
      drawCall();
      if (shown >= V_.turns.length) stop();
    };

    const drawCall = () => {
      const m = mine();
      const opts = shuffle(c.ladder.filter(([s]) => s === 5 || s <= 2), c.n);
      if (!m) {
        call.replaceChildren(el("h3", { class: "c2-call-h" }, T.callTitle),
          el("p", { class: waiting ? "c2-call-wait" : "c2-note" }, waiting ? T.callWait : T.callIntro),
          el("div", { class: "c2-choices" }, ...opts.map(([s, text]) => el("button", { type: "button", class: "c2-choice", onclick: () => pick(s) }, cap(text)))),
          ...(waiting ? [el("button", { type: "button", class: "c2-link", onclick: () => pick(0) }, T.justShow)] : []));
        return;
      }
      const kids = [el("h3", { class: "c2-call-h" }, T.callTitle)];
      if (m.score) {
        kids.push(el("p", { class: `c2-call-res s${m.score}` }, el("b", {}, m.score === 5 ? T.betRight : m.score >= 4 ? "✓" : T.betWrong), " ", T.yourScore(m.score)),
          el("p", { class: "c2-note" }, T.seen(m.step, V_.turns.length, usd(m.bill))));
      } else kids.push(el("p", { class: "c2-note" }, T.skipped));
      kids.push(el("ol", { class: "c2-ladder" }, ...c.ladder.map(([s, text]) => el("li", { class: `${m.score === s ? "is-mine" : ""}` }, el("b", {}, `${s}`), cap(text)))));
      if (!m.revealed) kids.push(el("button", { type: "button", class: "btn btn-primary", onclick: () => { m.revealed = true; const from = Math.min(shown, dxTurn()); shown = V_.turns.length; drawFeed(from); drawHud(); drawCall(); drawVerdict(); changed(); } }, T.reveal));
      call.replaceChildren(...kids);
    };

    const pick = (score) => {
      const s = tally(shown);
      S.calls.set(c.n, { score, step: shown, bill: s.bill, revealed: false });
      waiting = false;
      drawCall();
      changed();
    };

    const drawVerdict = () => {
      const m = mine();
      if (!m || !m.revealed) { verdict.replaceChildren(); return; }
      const ok = c.status === "passed";
      const check = (good, name, text) => el("li", { class: good ? "is-ok" : "is-bad" }, el("b", {}, good ? "✓" : "✗"), el("span", {}, name), el("span", { class: "c2-check-v" }, text));
      verdict.replaceChildren(
        el("div", { class: `c2-verdict-head ${ok ? "is-pass" : "is-fail"}` }, el("b", {}, ok ? T.pass : T.fail),
          el("span", {}, T.aiTook(V_.turns.length, usd(c.cost)))),
        el("p", { class: "c2-verdict-dx" }, el("span", { class: "c2-mini-h" }, T.aiDx), V_.diagnosis),
        el("ul", { class: "c2-checks" },
          check(c.dx >= 4, T.checks.dx, T.dxCheck(c.dx)),
          check(c.reqOk.every(Boolean), T.checks.req, T.reqCheck(c.req[0], c.req[1])),
          check(c.costOk, T.checks.cost, T.costCheck(usd(c.cost), usd(c.budget)))),
        el("div", { class: "c2-verdict-grid" },
          el("div", {}, el("p", { class: "c2-mini-h" }, T.reqList),
            el("ol", { class: "c2-reqs" }, ...c.required.map(([label], i) => el("li", { class: c.reqOk[i] ? "is-ok" : "is-bad" }, `${c.reqOk[i] ? "✓" : "✗"} ${label}`)))),
          el("div", {}, el("p", { class: "c2-mini-h" }, T.trapsHere),
            el("ul", { class: "c2-traps-list" }, ...c.traps.map(([name, d]) => el("li", {}, el("b", {}, name), " ", d))))),
        el("details", { class: "c2-judge" }, el("summary", {}, T.judge), el("p", {}, V_.judge)));
    };

    openCase = async (n, scroll) => {
      stop();
      c = S.byN.get(n);
      S.current = n;
      changed();
      if (scroll) document.getElementById("visit")?.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
      root.replaceChildren(el("p", { class: "c2-empty" }, T.loading));
      try { V_ = await visitData(n); } catch (e) { root.replaceChildren(el("p", { class: "c2-empty" }, T.failed)); return; }
      if (S.current !== n) return;
      const m = mine();
      shown = m && m.revealed ? V_.turns.length : m ? m.step : 1;
      waiting = false;
      head.replaceChildren(
        el("p", { class: "c2-case-n" }, `#${c.n} · ${c.divName} · ${T.where[c.where]}`),
        el("h3", {}, c.label),
        el("dl", { class: "c2-case-dl" },
          el("dt", {}, T.setting), el("dd", {}, c.setting),
          el("dt", {}, T.firstInfo), el("dd", {}, KO || !V_.first ? c.scenario : V_.first),
          el("dt", {}, T.task), el("dd", {}, c.task)),
        el("p", { class: "c2-source" }, `${T.source}: `, c.source.url ? el("a", { href: c.source.url, target: "_blank", rel: "noopener" }, c.source.cite) : c.source.cite, ` · ${T.license}`));
      root.replaceChildren(el("div", { class: "c2-visit" }, mainCol, side), verdict);
      root.classList.toggle("no-think", !think);
      drawFeed();
      drawHud();
      drawCall();
      drawVerdict();
    };

    btnNext.addEventListener("click", () => { stop(); advance(shown + 1); });
    btnSkip.addEventListener("click", () => { stop(); advance(dxTurn()); });
    btnRestart.addEventListener("click", () => { stop(); waiting = false; shown = 1; drawFeed(); drawHud(); drawCall(); });
    btnPlay.addEventListener("click", () => {
      if (timer) { stop(); return; }
      btnPlay.textContent = T.pause;
      advance(shown + 1);
      timer = setInterval(() => { if (shown >= V_.turns.length || waiting) { stop(); return; } advance(shown + 1); }, REDUCED ? 300 : 1400);
    });
  }

  // ---------- 3. the bill ----------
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
      betBox.replaceChildren(el("p", { class: "c2-bet-res" }, el("b", { class: S.bet.won ? "c2-win" : "c2-miss" }, S.bet.won ? T.betRight : T.betWrong), " ", T.betResult(less, more, med)));
    };
    const ticks = [1000, 2000, 5000, 10000, 20000, 50000];
    const draw = () => {
      const lim = k > 4.05 ? Infinity : k;
      label.textContent = lim === Infinity ? T.noLimitLabel : T.limitLabel(k.toFixed(1));
      svg.replaceChildren();
      if (lim !== Infinity) svg.append(sv("polygon", { points: `${x(1000)},${y(1000 * lim)} ${x(60000 / lim)},${y(60000)} ${x(1000)},${y(60000)}`, class: "c2-over-zone" }));
      for (const t of ticks) {
        svg.append(sv("line", { x1: x(t), x2: x(t), y1: TOP, y2: H - B, class: "c2-grid" }), sv("line", { x1: L, x2: W - R, y1: y(t), y2: y(t), class: "c2-grid" }),
          sv("text", { x: x(t), y: H - B + 18, "text-anchor": "middle", class: "c2-tick" }, t >= 1000 ? `$${t / 1000}k` : `$${t}`),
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
    root.resetGame = () => { drawBet(); };
    listeners.push(() => { if (!S.bet) drawBet(); });
  }

  // ---------- 4. the traps ----------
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
          el("p", { class: "c2-case-n" }, `#${c.n} · ${c.divName}`),
          el("h4", {}, c.label),
          el("p", { class: "c2-trap-d" }, d),
          el("div", { class: "c2-trap-foot" }, el("span", { class: `c2-chip ${c.status === "passed" ? "is-pass" : "is-fail"}` }, c.status === "passed" ? T.pass : T.fail),
            el("button", { type: "button", class: "c2-link", onclick: () => openCase(c.n, true) }, T.replay)));
      }));
      moreBtn.hidden = cs.length <= limit;
      moreBtn.textContent = T.showMore(Math.min(12, cs.length - limit));
    };
    draw();
  }

  // ---------- 5. who is in the room: patient example and mix ----------
  function room(root) {
    const ch = S.board.patients;
    const bars = (chart) => el("div", { class: "c2-mix" }, el("p", { class: "c2-mini-h" }, chart.label, chart.note ? ` · ${chart.note}` : ""),
      ...(chart.bars || chart.stack).map(([name, v]) => el("div", { class: "c2-mix-row" }, el("span", {}, name), el("span", { class: "c2-mix-track" }, el("i", { style: `width:${(v / 50) * 100}%` })), el("b", {}, String(v)))));
    root.replaceChildren(
      el("div", { class: "c2-facts-box" }, el("p", { class: "c2-mini-h" }, T.mix.facts), ...S.board.patientFacts.map((f) => el("p", { class: "c2-fact-bubble" }, f))),
      el("div", { class: "c2-mixes" }, bars(ch[0]), bars(ch[1]), bars(ch[2])));
  }

  // ---------- scorecard ----------
  function scorecard(root) {
    const draw = () => {
      const rows = [...S.calls.entries()].filter(([, m]) => m.score);
      const kids = [];
      if (!rows.length && !S.bet) kids.push(el("p", { class: "c2-note" }, T.score.empty));
      if (rows.length) {
        const you = rows.reduce((a, [, m]) => a + m.score, 0) / rows.length;
        const ai = rows.reduce((a, [n]) => a + S.byN.get(n).dx, 0) / rows.length;
        kids.push(el("p", { class: "c2-score-head" }, T.score.head(rows.length, you.toFixed(1), ai.toFixed(1))));
        const pcts = rows.map(([n, m]) => m.pct).filter((p) => p !== undefined);
        if (pcts.length) kids.push(el("p", { class: "c2-note" }, T.score.faster(Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length))));
        kids.push(el("ul", { class: "c2-score-list" }, ...rows.map(([n, m]) => {
          const c = S.byN.get(n);
          return el("li", {}, el("button", { type: "button", class: "c2-link", onclick: () => openCase(n, true) }, `#${n}`), el("span", {}, c.label),
            el("span", { class: `c2-score-v s${m.score}` }, `${T.score.rows.you} ${m.score}/5`), el("span", { class: "c2-score-v" }, `${T.score.rows.ai} ${c.dx}/5`));
        })));
      }
      if (S.bet) kids.push(el("p", { class: "c2-note" }, S.bet.won ? T.score.bill : T.score.billLost));
      if (rows.length || S.bet) kids.push(el("button", { type: "button", class: "c2-link", onclick: () => { S.calls.clear(); S.bet = null; changed(); if (S.current) openCase(S.current, false); } }, T.score.reset));
      root.replaceChildren(...kids);
    };
    listeners.push(draw);
    draw();
  }

  // the share of the visit seen at the call, filled in once the visit length is known
  const _set = S.calls.set.bind(S.calls);
  S.calls.set = (n, m) => {
    visitData(n).then((v) => { m.pct = Math.round((m.step / v.turns.length) * 100); changed(); }).catch(() => {});
    return _set(n, m);
  };

  Object.values(roots).forEach((r) => r && r.replaceChildren(el("p", { class: "c2-empty" }, T.loading)));
  fetch(`${BASE}board.${KO ? "ko" : "en"}.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((data) => {
    S.board = data;
    data.cases.forEach((c) => S.byN.set(c.n, c));
    const run = (key, fn) => { if (!roots[key]) return; try { fn(roots[key]); } catch (e) { console.error(e); roots[key].replaceChildren(el("p", { class: "c2-empty" }, T.failed)); } };
    run("visit", visit); run("board", board); run("bill", bill); run("traps", traps); run("room", room); run("score", scorecard);
    const hash = /^#case-(\d+)$/.exec(location.hash);
    if (hash && S.byN.has(Number(hash[1]))) openCase(Number(hash[1]), true);
  }).catch(() => Object.values(roots).forEach((r) => r && r.replaceChildren(el("p", { class: "c2-empty" }, T.failed))));
})();
