// Transcriptome Models: five small games built on the manuscript's numbers. No model runs in the browser.
//   [data-tm-play]   Game 1: play each recipe's training game on an illustrative sample
//   [data-tm-probe]  Game 2: bet on the biggest gain from training (Table 2)
//   [data-tm-bio]    Game 3: probe ranking against biological task ranking (Tables 2-4, 17)
//   [data-tm-scout]  Game 4: LogME at each checkpoint against the final ranking (Table 20, checkpoints)
//   [data-tm-qa]     Game 5: frozen RNA models connected to Qwen (Tables 5, 6, 16)
//   [data-tm-score]  scorecard; [data-tm-chip] floating tally
// Data: play-data.json, made by tools/make_transcriptome_play.py.
(() => {
  const DATA = "/research/transcriptome-models/play-data.json?v=20261203-1";
  const KO = (document.documentElement.lang || "en").startsWith("ko");
  const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COLOR = { Presence: "#2563eb", Identity: "#7c3aed", GPT: "#0d9488", "Bin-Class": "#ea580c", "Bin-Value": "#db2777", Value: "#4d7c0f" };
  const GRAY = "#7a858f";

  const T = KO ? {
    loading: "불러오는 중…", failed: "데이터를 불러오지 못했습니다.",
    sc: "단일세포", bulk: "Bulk", after: (m) => `${m} 방식`,
    samples: { t: "T 세포", b: "B 세포", mono: "단핵구", nk: "NK 세포", tumor: "폐암 조직", blood: "혈액", liver: "간" },
    sample: "샘플", recipe: "레시피", edit: "막대를 움직여 샘플을 바꿔 보세요.", fresh: "같은 종류의 새 샘플",
    cellNote: (n) => `설명용 샘플입니다. 유전자 ${n}개만 보여 주며, 연구 데이터가 아닙니다.`,
    countsSc: "count (총 4,000 중)", countsBulk: "TPM",
    reads: "모델이 읽는 것", hiddenGene: "가려짐",
    tape: {
      "sc:Presence": "유전자 이름만, 순서 없이 읽습니다. 발현된 유전자 몇 개는 빼 둡니다.",
      "sc:Identity": "발현된 유전자를, 그 유전자의 평소 수준보다 얼마나 높은지로 줄 세웁니다.",
      "sc:GPT": "발현된 유전자를 높은 것부터 낮은 것까지 줄 세웁니다.",
      "sc:Bin-Class": "유전자마다 1–5 단계를 붙입니다(0은 측정된 0).",
      "sc:Bin-Value": "유전자마다 이 세포 안에서의 위치로 정한 1–50 구간을 붙입니다(0은 측정된 0).",
      "sc:Value": "유전자마다 발현값 ln(1 + CP10K)을 붙입니다.",
      "bulk:Identity": "유전자를, 다른 샘플의 같은 유전자와 견줘 얼마나 높은지로 줄 세웁니다.",
      "bulk:GPT": "Identity와 같은 순서로 줄 세우고, 왼쪽부터 차례로 읽습니다.",
      "bulk:Bin-Class": "측정된 유전자 전부를 고정된 순서로 읽고, 유전자마다 0–64 구간을 붙입니다.",
      "bulk:Value": "측정된 유전자 전부를 고정된 순서로 읽고, ln(1 + TPM) 값을 파동 모양으로 붙입니다.",
    },
    play: "이 게임 해 보기", check: "확인", next: "다음 문제", yes: "예", no: "아니요",
    q: {
      presence: (g) => `이 세포에서 ${g}가 발현되었을까요?`,
      identity: (k) => `${k}번째 자리에 가려진 유전자는?`,
      gpt: (k) => `다음 ${k}번째 유전자는?`,
      bin5: (g) => `${g}의 단계(1–5)는?`, bin50: (g) => `${g}의 구간(1–50)은?`, bin64: (g) => `${g}의 구간(0–64)은?`,
      valueSc: (g) => `${g}의 발현값은? ln(1 + CP10K)`, valueBulk: (g) => `${g}의 발현값은? ln(1 + TPM)`,
    },
    right: "맞았습니다.", wrong: "아쉽습니다.", answer: (a) => `정답: ${a}`,
    ce: "Cross-entropy는 틀린 답을 가깝든 멀든 똑같이 틀린 것으로 셉니다.",
    off: (k) => `${k}칸 차이지만 cross-entropy에서는 먼 오답과 똑같이 틀린 것입니다.`,
    mse: (a, b, e) => `제곱 오차: (${a} − ${b})² = ${e}. 가까우면 손실이 작습니다.`,
    teach: {
      Presence: "이 게임은 어떤 유전자들이 함께 나타나는지를 아는 쪽이 유리합니다.",
      Identity: "이 게임은 이런 세포에서 유난히 높은 유전자를 아는 쪽이 유리합니다.",
      GPT: "이 게임은 발현의 높고 낮은 순서를 아는 쪽이 유리합니다.",
      "Bin-Class": "이 게임은 대략의 수준을 맞히는 게임입니다. 한 칸 차이도 완전히 틀린 것입니다.",
      "Bin-Value": "이 게임은 세포 안에서의 상대적인 수준을 봅니다. 가까운 답은 손실이 작습니다.",
      Value: "이 게임은 정확한 수준을 맞혀야 합니다.",
    },
    tally: (n, r) => `내 답 ${n}개 · 맞힘 ${r}개`,
    scale: "단일세포 모델은 각각 세포 4,000만 개(2,000만 개를 두 번)로, bulk 모델은 각각 약 1,150만 개(57.5만 개를 20번)로 이 게임을 했습니다.",
    targets: { presence: ["Presence", "발현됐나? 정확도(%)"], order: ["Order", "두 유전자 중 어느 쪽이 높나? 정확도(%)"], value: ["Value", "얼마나 높나? 유전자별 R² 중앙값(×100)"] },
    betGain: "먼저 걸어 보세요. 학습으로 가장 많이 오를 것 같은 레시피를 왼쪽에서 누른 뒤 학습시키세요.", train: "학습시키기 ▶", again: "다시 보기",
    pickFirst: "먼저 왼쪽에서 레시피 이름을 눌러 고르세요.",
    random: "무작위 가중치", trained: "학습 후", baselines: "점선: 전체 유전자를 쓰는 단순 기준",
    topScore: "최고 점수", topGain: "최대 상승",
    gainResult: (p, g, gv, t, tv) => `${p}에 걸었습니다. 최대 상승은 ${g}(${gv}), 최고 점수는 ${t}(${tv})입니다.`,
    won: "적중!", lost: "빗나감",
    tasks: { tabula: ["Tabula Sapiens", "세포 유형"], adamson: ["Adamson", "CRISPR 교란"], norman: ["Norman", "CRISPR 교란"], tcga: ["TCGA", "암 종류"], panacea: ["PANACEA", "약물 반응"] },
    metric: { tabula: "Macro-F1 (%)", adamson: "Pearson r (상위 20 DE 유전자)", norman: "Pearson r (상위 20 DE 유전자)", tcga: "Macro-F1 (%)", panacea: "Pearson r (5,000 유전자)" },
    rankBy: "왼쪽 순위 기준", showBase: "단순 기준 보이기",
    betTask: (t) => `${t}에서 1위할 레시피는? 왼쪽에서 하나를 누르세요.`,
    probeRank: (p) => `${p} probe 순위`, taskRank: (t) => `${t} 실제 순위`, hidden: "걸고 나면 보입니다",
    taskResult: (w, p, k, n) => `1위는 ${w}입니다. 내가 고른 ${p}는 ${n}개 중 ${k}위.`,
    base: { expression: "발현값 그대로", expression_pca50: "발현 PCA50", training_mean: "학습 교란 평균", gears_only: "인코더 없는 GEARS", pca50_rf: "발현 PCA50 + random forest", raw_control: "대조군 발현 그대로", drug_mean: "학습 약물 평균" },
    corrNote: (p, t, r, rep) => `논문에서 ${p} probe 점수와 ${t} 성능의 순위 상관은 ρ = ${r}입니다(${rep}).`,
    corrNone: (p, t) => `논문은 ${t}에서 ${p} probe를 비교하지 않았습니다(일부 레시피는 측정된 0의 token이 없음).`,
    rep: { pooled: "평균 표현", token: "유전자 token 표현. 왼쪽 순위는 평균 표현 점수" },
    datasets: {
      tabula: "Tabula Sapiens · 세포 유형", adamson: "Adamson · CRISPR 교란", norman: "Norman · CRISPR 교란", tcga: "TCGA · 암 종류", panacea: "PANACEA · 약물 반응",
      segerstolpe: "Segerstolpe · 세포 유형", muraro: "Muraro · 세포 유형", darmanis: "Darmanis · 세포 유형", met500: "MET500 · 암 종류", pog570: "POG570 · 암 종류",
      replogle_rpe1: "Replogle RPE1 · CRISPR 교란", replogle_k562_essential: "Replogle K562 · CRISPR 교란", nadig_hepg2: "Nadig HepG2 · CRISPR 교란", gdpx2: "GDPx2 · 약물 반응",
    },
    more: "추가 데이터셋 9개", stages: ["학습 전", "25k step", "50k step", "최종"], checkpoint: "학습 시점", playStages: "▶ 학습 따라가기",
    logmeNow: (s) => `${s}의 LogME 순위`, finalRank: "최종 성능 순위", finalHidden: "고르기 전에는 숨김",
    pickScout: "LogME만 보고 밀어 줄 레시피를 왼쪽에서 고르세요.", lock: (r, s) => `${s}에 ${r} 확정`,
    scoutResult: (r, s, k, n) => `${s}에 고른 ${r}는 최종 ${n}개 중 ${k}위.`,
    rho: "지금 LogME와 최종 성능의 순위 상관",
    mini: "이른 신호가 최종 순위를 얼마나 따라갔나", miniLines: { logme: "LogME", presence: "Presence probe", order: "Order probe", value: "Value probe" },
    extraNote: "추가 데이터셋 9개는 나중에 더한 분석입니다. 36번의 시점별 검정 중 다중 비교 보정을 통과한 것은 없습니다. GDPx2는 반대 방향이었습니다.",
    groups: { expression: "발현 해석", identity: "세포·샘플 정체", function: "기능·상태", tabula: "Tabula QA (세포 정체)" },
    examples: {
      sc: { expression: "이 세포에서 두드러지는 유전자는?", identity: "이 세포는 어떤 세포이고 어디서 왔나요?", function: "이 세포는 지금 어떤 상태인가요?", tabula: "다음 중 어떤 세포 유형인가요?" },
      bulk: { expression: "이 샘플에서 유난히 높은 유전자는?", identity: "이 샘플은 어떤 조직이나 세포주에서 왔나요?", function: "이 샘플에서 어떤 과정이 활발한가요?" },
    },
    exampleNote: "이 페이지를 위해 쓴 질문 예시입니다.",
    worse: "← 나쁨", better: "좋음 →", plug: "꽂을 RNA 모델", slot: "Qwen3-1.7B에 연결됨", empty: "RNA 모델을 하나 꽂으세요",
    ppl: "정답 문장의 perplexity (낮을수록 좋음)", rankOf: (k, n) => `${n}개 중 ${k}위`, questions: (n) => `질문 ${n}개`,
    swap: "RNA 바꿔치기", unswap: "원래 RNA로",
    swapText: "같은 질문에 이 샘플 대신 다른 샘플 30개의 RNA를 넣었습니다. 정답이 얼마나 덜 그럴듯해졌을까요? (ΔNLL)",
    swapRead: "모든 질문 묶음에서 정답이 덜 그럴듯해졌습니다. 모델이 RNA를 실제로 씁니다. 정체 질문이 RNA에 가장 많이 기댑니다.",
    betQa: "세포 정체 질문에 강한 RNA 모델을 더 잘 알려 주는 점수는?", optCls: "세포 유형 분류 점수", optVal: "발현값 probe 점수",
    qaResult: (a, b) => `세포 유형 분류는 ρ = ${a}, 발현값 probe는 ρ = ${b}. 발현 수준을 잘 읽는다고 대답을 잘하지는 않았습니다.`,
    corrHead: ["질문 묶음", "분류", "값 probe (평균)", "값 probe (token)"],
    qwen: "단일세포 레시피 6개의 세포 유형 LogME 순위는 RNA 모델과 Qwen 내부 표현에서 일치했습니다. 학습 안 된 adapter로 ρ = 0.94, 학습 후 0.89.",
    score: {
      none: "아무 게임에서나 한 번 걸어 보세요.",
      hi: "날카롭습니다. 한 시험의 순위가 다음 시험으로 잘 이어지지 않아서, 대부분은 이보다 많이 빗나갑니다.",
      mid: "저희가 찾은 것과 비슷합니다. 한 시험의 좋은 결과는 다음 시험의 약한 단서일 뿐입니다.",
      lo: "괜찮습니다. 한 시험이 다른 시험을 잘 알려 주지 못한다는 것이 이 논문의 요점입니다.",
      total: (w, n) => `${n}번 걸어 ${w}번 맞혔습니다.`, model: (r, n) => `모델 역할: ${n}문제 중 ${r}개 맞힘`,
      games: { probe: "게임 2 · 점수냐 상승이냐", bio: "게임 3 · probe 1위 vs 생물학", scout: "게임 4 · 일찍 골라 보기", qa: "게임 5 · 언어 모델에 꽂기" },
      reset: "모두 다시 하기", of: (w, n) => `${n}번 중 ${w}번`, notYet: "아직",
    },
    chip: (w, n) => `적중 ${w}/${n}`,
  } : {
    loading: "Loading…", failed: "The data could not be loaded.",
    sc: "Single-cell", bulk: "Bulk", after: (m) => `after ${m}`,
    samples: { t: "T cell", b: "B cell", mono: "Monocyte", nk: "NK cell", tumor: "Lung tumor", blood: "Blood", liver: "Liver" },
    sample: "Sample", recipe: "Recipe", edit: "Drag a slider to change the sample.", fresh: "New sample of this type",
    cellNote: (n) => `Illustrative sample: ${n} genes shown, not data from the study.`,
    countsSc: "counts (of 4,000)", countsBulk: "TPM",
    reads: "What the model reads", hiddenGene: "hidden",
    tape: {
      "sc:Presence": "Gene names only, in no order. Some expressed genes are held out.",
      "sc:Identity": "Expressed genes, ranked by how far each is above its usual level.",
      "sc:GPT": "Expressed genes, ranked from highest to lowest.",
      "sc:Bin-Class": "Each gene with a level from 1 to 5 (0 means a measured zero).",
      "sc:Bin-Value": "Each gene with a bin from 1 to 50, set by its place within this cell (0 means a measured zero).",
      "sc:Value": "Each gene with its expression, ln(1 + CP10K).",
      "bulk:Identity": "Genes ranked by how high each is compared with the same gene in other samples.",
      "bulk:GPT": "The same ranking as Identity, read from left to right.",
      "bulk:Bin-Class": "Every measured gene in a fixed order, each with a bin from 0 to 64.",
      "bulk:Value": "Every measured gene in a fixed order, each with ln(1 + TPM) written as a wave pattern.",
    },
    play: "Play this game", check: "Check", next: "Next question", yes: "Yes", no: "No",
    q: {
      presence: (g) => `Is ${g} expressed in this cell?`,
      identity: (k) => `Which gene is hidden at rank ${k}?`,
      gpt: (k) => `Which gene comes next, at rank ${k}?`,
      bin5: (g) => `Which level (1–5) did ${g} have?`, bin50: (g) => `Which bin (1–50) did ${g} have?`, bin64: (g) => `Which bin (0–64) did ${g} have?`,
      valueSc: (g) => `How high was ${g}? ln(1 + CP10K)`, valueBulk: (g) => `How high was ${g}? ln(1 + TPM)`,
    },
    right: "Right.", wrong: "Not quite.", answer: (a) => `Answer: ${a}`,
    ce: "Cross-entropy counts a wrong class as wrong, near or far.",
    off: (k) => `Off by ${k}. Cross-entropy counts this as wrong, the same as a far miss.`,
    mse: (a, b, e) => `Squared error: (${a} − ${b})² = ${e}. A near miss costs little.`,
    teach: {
      Presence: "This game rewards knowing which genes appear together.",
      Identity: "This game rewards knowing which genes are unusually high in this kind of cell.",
      GPT: "This game rewards knowing the order of expression, top to bottom.",
      "Bin-Class": "This game rewards coarse levels. A near miss counts as fully wrong.",
      "Bin-Value": "This game rewards levels relative to the rest of the cell. A near miss costs less.",
      Value: "This game rewards exact levels.",
    },
    tally: (n, r) => `Your answers: ${n} · right: ${r}`,
    scale: "Each single-cell model played this game on 40 million cell profiles (20 million cells, twice). Each bulk model played on about 11.5 million (575,000 profiles, 20 times).",
    targets: { presence: ["Presence", "Is the gene expressed? Accuracy (%)"], order: ["Order", "Which of two genes is higher? Accuracy (%)"], value: ["Value", "How high is the gene? Median R² (×100)"] },
    betGain: "Bet first: tap the recipe you think will gain the most, then train.", train: "Train the models ▶", again: "Run again",
    pickFirst: "Tap a recipe name on the left first.",
    random: "random weights", trained: "after training", baselines: "dashed: simple baselines on the full gene panel",
    topScore: "Top score", topGain: "Biggest gain",
    gainResult: (p, g, gv, t, tv) => `You bet on ${p}. Biggest gain: ${g} (${gv}). Top score: ${t} (${tv}).`,
    won: "You won!", lost: "Missed",
    tasks: { tabula: ["Tabula Sapiens", "cell type"], adamson: ["Adamson", "CRISPR perturbation"], norman: ["Norman", "CRISPR perturbation"], tcga: ["TCGA", "cancer type"], panacea: ["PANACEA", "drug response"] },
    metric: { tabula: "Macro-F1 (%)", adamson: "Pearson r (top 20 DE genes)", norman: "Pearson r (top 20 DE genes)", tcga: "Macro-F1 (%)", panacea: "Pearson r (5,000 genes)" },
    rankBy: "Rank the left side by", showBase: "Show simple baselines",
    betTask: (t) => `Which recipe wins ${t}? Tap one on the left.`,
    probeRank: (p) => `${p} probe rank`, taskRank: (t) => `${t} rank`, hidden: "Revealed after your bet",
    taskResult: (w, p, k, n) => `${w} wins. Your pick, ${p}, finished ${k} of ${n}.`,
    base: { expression: "Expression as is", expression_pca50: "Expression PCA50", training_mean: "Training-intervention mean", gears_only: "GEARS without an encoder", pca50_rf: "Expression PCA50 + random forest", raw_control: "Raw control expression", drug_mean: "Training drug mean" },
    corrNote: (p, t, r, rep) => `In the paper, ${p} probe scores and ${t} scores have a rank correlation of ρ = ${r} (${rep}).`,
    corrNone: (p, t) => `The paper does not compare the ${p} probe on ${t} (some recipes have no tokens for measured zeros).`,
    rep: { pooled: "pooled representation", token: "gene-token representation; the left side uses pooled scores" },
    datasets: {
      tabula: "Tabula Sapiens · cell type", adamson: "Adamson · CRISPR perturbation", norman: "Norman · CRISPR perturbation", tcga: "TCGA · cancer type", panacea: "PANACEA · drug response",
      segerstolpe: "Segerstolpe · cell type", muraro: "Muraro · cell type", darmanis: "Darmanis · cell type", met500: "MET500 · cancer type", pog570: "POG570 · cancer type",
      replogle_rpe1: "Replogle RPE1 · CRISPR perturbation", replogle_k562_essential: "Replogle K562 · CRISPR perturbation", nadig_hepg2: "Nadig HepG2 · CRISPR perturbation", gdpx2: "GDPx2 · drug response",
    },
    more: "Nine more datasets", stages: ["Before training", "25k steps", "50k steps", "Final"], checkpoint: "Training checkpoint", playStages: "▶ Watch training",
    logmeNow: (s) => `LogME rank · ${s}`, finalRank: "Final performance rank", finalHidden: "Hidden until you pick",
    pickScout: "Using LogME only, tap the recipe you would back.", lock: (r, s) => `Back ${r} at ${s}`,
    scoutResult: (r, s, k, n) => `You backed ${r} at ${s}. It finished ${k} of ${n}.`,
    rho: "Rank correlation of LogME now with final performance",
    mini: "How early signals tracked the final ranking", miniLines: { logme: "LogME", presence: "Presence probe", order: "Order probe", value: "Value probe" },
    extraNote: "The nine extra datasets come from an added analysis. Across their 36 checkpoint tests, no single correlation passed correction for multiple comparisons. GDPx2 ran the other way.",
    groups: { expression: "Expression interpretation", identity: "Cell or sample identity", function: "Function or state", tabula: "Tabula QA (cell identity)" },
    examples: {
      sc: { expression: "Which genes stand out in this cell?", identity: "What kind of cell is this, and where is it from?", function: "What is this cell doing right now?", tabula: "Which of these cell types is it?" },
      bulk: { expression: "Which genes are unusually high in this sample?", identity: "Which tissue or cell line is this sample from?", function: "Which processes are active in this sample?" },
    },
    exampleNote: "Example questions written for this page.",
    worse: "← worse", better: "better →", plug: "RNA models to plug in", slot: "Connected to Qwen3-1.7B", empty: "Plug in an RNA model",
    ppl: "Perplexity of the reference answer (lower is better)", rankOf: (k, n) => `rank ${k} of ${n}`, questions: (n) => `${n} questions`,
    swap: "Swap the RNA", unswap: "Back to the real RNA",
    swapText: "We keep each question and replace the sample's RNA with 30 other samples. How much less likely does the reference answer become? (ΔNLL)",
    swapRead: "The answer became less likely in every group, so the model does use the RNA. Identity questions lean on it most.",
    betQa: "Which score better predicts the best RNA model for cell-identity questions?", optCls: "Cell-type classification", optVal: "Expression-value probe",
    qaResult: (a, b) => `Classification: ρ = ${a}. Value probe: ρ = ${b}. Reading expression levels well did not make a better answerer.`,
    corrHead: ["Question group", "Classification", "Value probe (pooled)", "Value probe (token)"],
    qwen: "The cell-type LogME ranks of the six single-cell recipes agree between the RNA model and Qwen's own representation: ρ = 0.94 with an untrained adapter, 0.89 after training.",
    score: {
      none: "Place a bet in any game to start.",
      hi: "Sharp. Ranks in one test rarely carry over to the next, so most people miss more.",
      mid: "About what we found: a good result in one test is a weak guide to the next.",
      lo: "You are in good company. The paper's point is that one test is a poor guide to another.",
      total: (w, n) => `You won ${w} of ${n} bets.`, model: (r, n) => `As the model: ${r} of ${n} right`,
      games: { probe: "Game 2 · Score or gain?", bio: "Game 3 · Probe champion vs biology", scout: "Game 4 · Scout early", qa: "Game 5 · Plug into a language model" },
      reset: "Reset everything", of: (w, n) => `${w} of ${n}`, notYet: "not yet",
    },
    chip: (w, n) => `Bets won ${w}/${n}`,
  };

  // ---------- helpers ----------
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") n.className = v; else if (k === "html") n.innerHTML = v; else if (k === "style") n.style.cssText = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) n.append(kid);
    return n;
  };
  const NS = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs = {}, ...kids) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) n.setAttribute(k, v);
    for (const kid of kids.flat()) if (kid) n.append(kid);
    return n;
  };
  const minus = (s) => String(s).replace(/^-/, "−");
  const fx = (v, d) => minus(Number(v).toFixed(d));
  const sgn = (v, d = 1) => (v > 0 ? "+" : "") + fx(v, d);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rankDesc = (items, key) => { // competition ranks, highest first
    const sorted = items.slice().sort((a, b) => key(b) - key(a));
    const out = new Map();
    sorted.forEach((it, i) => { const prev = sorted[i - 1]; out.set(it, prev && key(prev) === key(it) ? out.get(prev) : i + 1); });
    return out;
  };
  const pills = (items, selected, onPick, label, cls = "") => {
    const box = el("div", { class: `tm-pills ${cls}`, role: "group", "aria-label": label || null });
    for (const [id, text] of items) {
      const b = el("button", { type: "button", class: "tm-pill", "aria-pressed": String(id === selected) }, text);
      b.addEventListener("click", () => { box.querySelectorAll(".tm-pill").forEach((x) => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true"); onPick(id); });
      box.append(b);
    }
    return box;
  };
  const tween = (ms, step, done) => {
    if (REDUCED || ms <= 0) { step(1); if (done) done(); return; }
    const t0 = performance.now();
    const f = (t) => { const p = Math.min(1, (t - t0) / ms); step(1 - Math.pow(1 - p, 3)); if (p < 1) requestAnimationFrame(f); else if (done) done(); };
    requestAnimationFrame(f);
  };
  const recipeTag = (r, extra = "") => el("span", { class: `tm-rtag ${extra}`, style: `--c:${COLOR[r] || GRAY}` }, r);

  // ---------- scorecard state ----------
  const bets = { probe: {}, bio: {}, scout: {}, qa: {} };
  const model = { n: 0, right: 0 };
  const scoreListeners = [];
  const record = (game, key, won) => { if (key in bets[game]) return false; bets[game][key] = won; scoreListeners.forEach((f) => f()); return true; };
  const totals = () => { let w = 0, n = 0; for (const g of Object.values(bets)) for (const v of Object.values(g)) { n++; if (v) w++; } return [w, n]; };

  // ---------- Game 1: be the model ----------
  const SC_GENES = ["MALAT1", "TMSB4X", "B2M", "RPS27", "CD74", "HLA-DRA", "LTB", "IL7R", "CD3E", "CCR7", "MS4A1", "CD79A", "LYZ", "S100A9", "CD14", "NKG7"];
  const SC_TYPICAL = { MALAT1: 300, TMSB4X: 200, B2M: 150, RPS27: 120, CD74: 60, "HLA-DRA": 30, LTB: 25, IL7R: 8, CD3E: 10, CCR7: 6, MS4A1: 6, CD79A: 8, LYZ: 40, S100A9: 30, CD14: 5, NKG7: 15 };
  const SC_GROUP = { MALAT1: "house", TMSB4X: "house", B2M: "house", RPS27: "house", CD74: "b", "HLA-DRA": "b", MS4A1: "b", CD79A: "b", LTB: "t", IL7R: "t", CD3E: "t", CCR7: "t", LYZ: "my", S100A9: "my", CD14: "my", NKG7: "nk" };
  const SC_SAMPLES = {
    t: { MALAT1: 180, TMSB4X: 70, B2M: 55, RPS27: 60, CD74: 4, "HLA-DRA": 0, LTB: 20, IL7R: 14, CD3E: 9, CCR7: 6, MS4A1: 0, CD79A: 0, LYZ: 0, S100A9: 0, CD14: 0, NKG7: 0 },
    b: { MALAT1: 160, TMSB4X: 50, B2M: 50, RPS27: 55, CD74: 40, "HLA-DRA": 25, LTB: 8, IL7R: 0, CD3E: 0, CCR7: 3, MS4A1: 12, CD79A: 15, LYZ: 0, S100A9: 0, CD14: 0, NKG7: 0 },
    mono: { MALAT1: 90, TMSB4X: 90, B2M: 50, RPS27: 30, CD74: 35, "HLA-DRA": 20, LTB: 0, IL7R: 0, CD3E: 0, CCR7: 0, MS4A1: 0, CD79A: 0, LYZ: 90, S100A9: 80, CD14: 12, NKG7: 0 },
    nk: { MALAT1: 150, TMSB4X: 80, B2M: 60, RPS27: 40, CD74: 3, "HLA-DRA": 0, LTB: 2, IL7R: 0, CD3E: 0, CCR7: 0, MS4A1: 0, CD79A: 0, LYZ: 0, S100A9: 0, CD14: 0, NKG7: 30 },
  };
  const BULK_GENES = ["ACTB", "GAPDH", "HBB", "PTPRC", "CD3E", "MS4A1", "LYZ", "S100A9", "EPCAM", "KRT8", "SFTPB", "NKX2-1", "COL1A1", "MKI67", "ALB", "INS"];
  const BULK_TYPICAL = { ACTB: 1500, GAPDH: 1000, HBB: 20, PTPRC: 40, CD3E: 8, MS4A1: 4, LYZ: 60, S100A9: 40, EPCAM: 30, KRT8: 100, SFTPB: 2, "NKX2-1": 1, COL1A1: 80, MKI67: 10, ALB: 1, INS: 0.5 };
  const BULK_GROUP = { ACTB: "house", GAPDH: "house", HBB: "blood", PTPRC: "blood", CD3E: "blood", MS4A1: "blood", LYZ: "blood", S100A9: "blood", EPCAM: "epi", KRT8: "epi", SFTPB: "epi", "NKX2-1": "epi", COL1A1: "stroma", MKI67: "nk", ALB: "my", INS: "t" };
  const BULK_SAMPLES = {
    tumor: { ACTB: 1400, GAPDH: 1100, HBB: 15, PTPRC: 30, CD3E: 4, MS4A1: 2, LYZ: 45, S100A9: 20, EPCAM: 180, KRT8: 420, SFTPB: 900, "NKX2-1": 40, COL1A1: 120, MKI67: 25, ALB: 0.4, INS: 0 },
    blood: { ACTB: 3000, GAPDH: 800, HBB: 5000, PTPRC: 900, CD3E: 80, MS4A1: 60, LYZ: 600, S100A9: 1200, EPCAM: 0, KRT8: 0.5, SFTPB: 0, "NKX2-1": 0, COL1A1: 1, MKI67: 5, ALB: 0.3, INS: 0 },
    liver: { ACTB: 900, GAPDH: 1200, HBB: 40, PTPRC: 15, CD3E: 2, MS4A1: 0.5, LYZ: 30, S100A9: 8, EPCAM: 20, KRT8: 300, SFTPB: 0, "NKX2-1": 0, COL1A1: 60, MKI67: 3, ALB: 9000, INS: 0 },
  };
  const EXTRA_VOCAB = { sc: ["PPBP", "GNLY", "FCGR3A", "CD8A", "FOXP3", "KRT5", "ALB", "TTN", "HBB", "VIM", "MKI67", "CST3"], bulk: ["TTN", "MYH7", "KRT5", "GFAP", "PECAM1", "VIM", "MYC", "TP53", "CD8A", "INS", "PRL", "TG"] };
  const GROUP_COLOR = { house: "#9aa5b1", t: "#0d9488", b: "#7c3aed", my: "#ea580c", nk: "#db2777", blood: "#c2410c", epi: "#7c3aed", stroma: "#a16207" };
  const LIB = 4000; // counts in an illustrative cell

  const erf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
  const encode = (mod, vals) => { // per-gene features used by the recipes
    const genes = mod === "sc" ? SC_GENES : BULK_GENES;
    const out = {};
    if (mod === "sc") {
      const pos = genes.filter((g) => vals[g] > 0).sort((a, b) => vals[a] - vals[b]);
      for (const g of genes) {
        const c = vals[g], cp = c * 10000 / LIB;
        const qi = pos.indexOf(g);
        out[g] = { raw: c, cp, rel: cp / SC_TYPICAL[g], bin5: c > 0 ? Math.min(5, Math.max(1, Math.floor(Math.log2(1 + cp)))) : 0,
          bin50: c > 0 ? (pos.length > 1 ? 1 + Math.round(49 * qi / (pos.length - 1)) : 50) : 0, val: Math.log(1 + cp) };
      }
    } else {
      for (const g of genes) {
        const x = vals[g];
        const z = (Math.log10(1 + x) - Math.log10(1 + BULK_TYPICAL[g])) / 0.6;
        out[g] = { raw: x, score: x > 0 ? 2 + Math.round(1998 * (0.5 + 0.5 * erf(z / Math.SQRT2))) : 1,
          bin64: x > 0 ? Math.max(1, Math.ceil(64 * Math.log10(1 + x) / 5)) : 0, val: Math.log(1 + x) };
      }
    }
    return out;
  };

  function gamePlay(root) {
    const st = { mod: "sc", sample: "t", recipe: "Presence", vals: { ...SC_SAMPLES.t }, q: null, hide: new Set(), answered: false, log: [] };
    const sampleBox = el("div", { class: "tm-sample-pick" });
    const cellBox = el("div", { class: "tm-cell" });
    const canvas = el("canvas", { class: "tm-cell-canvas", width: 520, height: 360, "aria-hidden": "true" });
    const geneList = el("div", { class: "tm-genes" });
    const recipeBox = el("div", { class: "tm-recipe-pick" });
    const tapeCap = el("p", { class: "tm-tape-cap" });
    const tape = el("div", { class: "tm-tape", "aria-label": T.reads });
    const qBox = el("div", { class: "tm-q", "aria-live": "polite" });
    const tallyBox = el("p", { class: "tm-tally" });
    cellBox.append(canvas, el("p", { class: "tm-note" }, T.cellNote(16)));
    const left = el("div", { class: "tm-play-a" }, el("h3", { class: "tm-mini-h" }, T.sample), sampleBox, cellBox);
    const right = el("div", { class: "tm-play-b" }, el("h3", { class: "tm-mini-h" }, T.recipe), recipeBox,
      el("h3", { class: "tm-mini-h" }, T.reads), tapeCap, tape, qBox, tallyBox, el("p", { class: "tm-note" }, T.scale));
    const bottom = el("div", { class: "tm-play-c" }, el("p", { class: "tm-note tm-edit-note" }, T.edit), geneList);
    root.replaceChildren(el("div", { class: "tm-play" }, left, right, bottom));

    const genes = () => (st.mod === "sc" ? SC_GENES : BULK_GENES);
    const groupOf = (g) => (st.mod === "sc" ? SC_GROUP : BULK_GROUP)[g];
    const vName = (g) => (st.hide.has(g) ? "?" : g);

    // sample picker
    const drawSamples = () => {
      sampleBox.replaceChildren(
        el("div", { class: "tm-sample-row" }, el("span", { class: "tm-sample-mod" }, T.sc),
          pills(Object.keys(SC_SAMPLES).map((k) => [k, T.samples[k]]), st.mod === "sc" ? st.sample : null, (k) => setSample("sc", k), T.sc, "tm-pills-sm")),
        el("div", { class: "tm-sample-row" }, el("span", { class: "tm-sample-mod" }, T.bulk),
          pills(Object.keys(BULK_SAMPLES).map((k) => [k, T.samples[k]]), st.mod === "bulk" ? st.sample : null, (k) => setSample("bulk", k), T.bulk, "tm-pills-sm")),
        el("button", { type: "button", class: "tm-link-btn", onclick: () => { jitter(); clearQ(); drawAll(); } }, "↻ " + T.fresh),
      );
    };
    const setSample = (mod, k) => {
      const modChanged = mod !== st.mod;
      st.mod = mod; st.sample = k;
      st.vals = { ...(mod === "sc" ? SC_SAMPLES : BULK_SAMPLES)[k] };
      if (modChanged) st.recipe = mod === "sc" ? "Presence" : "Identity";
      clearQ(); drawSamples(); drawRecipes(); drawAll();
    };
    const jitter = () => {
      const base = (st.mod === "sc" ? SC_SAMPLES : BULK_SAMPLES)[st.sample];
      const nrm = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
      for (const g of genes()) {
        const b = base[g];
        if (b <= 0) { st.vals[g] = 0; continue; }
        let v = b * Math.exp(0.35 * nrm());
        if (st.mod === "sc") { v = Math.round(v); if (b < 6 && Math.random() < 0.3) v = 0; }
        else v = Math.round(v * 10) / 10;
        st.vals[g] = Math.max(0, v);
      }
    };

    // recipe picker
    const drawRecipes = () => {
      const list = st.mod === "sc" ? DATA_.recipes.sc : DATA_.recipes.bulk;
      recipeBox.replaceChildren(...list.map((r) => {
        const b = el("button", { type: "button", class: "tm-recipe", style: `--c:${COLOR[r]}`, "aria-pressed": String(r === st.recipe) },
          el("b", {}, r), el("small", {}, T.after(DATA_.reference[st.mod][r])));
        b.addEventListener("click", () => { st.recipe = r; clearQ(); drawRecipes(); drawAll(); });
        return b;
      }));
    };

    // gene list with sliders
    const toSlider = (g) => (st.mod === "sc" ? st.vals[g] : st.vals[g] <= 0 ? 0 : Math.round(25 * Math.log10(1 + st.vals[g])));
    const fromSlider = (p) => (st.mod === "sc" ? p : p <= 0 ? 0 : Math.round((Math.pow(10, p / 25) - 1) * 10) / 10);
    const showVal = (g) => (st.mod === "sc" ? String(st.vals[g]) : st.vals[g] >= 100 ? String(Math.round(st.vals[g])) : String(st.vals[g]));
    const drawGenes = () => {
      const locked = !!st.q && !st.answered;
      geneList.replaceChildren(el("div", { class: "tm-genes-head" }, el("span", {}, "gene"), el("span", {}, st.mod === "sc" ? T.countsSc : T.countsBulk)),
        ...genes().map((g) => {
          const hidden = st.hide.has(g);
          const input = el("input", { type: "range", min: 0, max: st.mod === "sc" ? 200 : 100, step: 1, value: toSlider(g), "aria-label": g, disabled: locked || null });
          const out = el("output", {}, hidden ? "?" : showVal(g));
          input.addEventListener("input", () => { st.vals[g] = fromSlider(Number(input.value)); out.textContent = showVal(g); drawTape(); drawCellStatic(); });
          return el("div", { class: `tm-gene ${hidden ? "is-hidden" : ""} ${st.vals[g] <= 0 ? "is-zero" : ""}`, style: `--g:${GROUP_COLOR[groupOf(g)]}` },
            el("span", { class: "tm-gene-name" }, hidden ? T.hiddenGene : g), input, out);
        }));
    };

    // the cell picture: dots per gene, gently moving
    let dots = [];
    const seedDots = () => {
      const w = canvas.width, h = canvas.height;
      dots = [];
      for (const g of genes()) {
        const v = st.vals[g];
        const n = st.mod === "sc" ? Math.round(3 * Math.sqrt(v)) : Math.round(2.2 * Math.log2(1 + v));
        for (let i = 0; i < n; i++) {
          let x, y;
          do { x = Math.random() * w; y = Math.random() * h; } while (!inside(x, y, w, h));
          dots.push({ g, x, y, vx: 0, vy: 0 });
        }
      }
    };
    const inside = (x, y, w, h) => {
      if (st.mod === "sc") {
        const dx = (x - w / 2) / (w * 0.42), dy = (y - h / 2) / (h * 0.42);
        const r = dx * dx + dy * dy; const nx = (x - w * 0.58) / (w * 0.11), ny = (y - h * 0.46) / (h * 0.15);
        return r < 1 && nx * nx + ny * ny > 1;
      }
      return x > w * 0.3 && x < w * 0.7 && y > h * 0.08 && y < h * 0.92 && !(y > h * 0.8 && Math.abs(x - w / 2) > w * 0.2 * (1 - (y - h * 0.8) / (h * 0.12)));
    };
    const ctx = canvas.getContext("2d");
    const paint = () => {
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 3;
      if (st.mod === "sc") {
        ctx.fillStyle = "#f6f8fb"; ctx.strokeStyle = "#c9d3dc";
        ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w * 0.42, h * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#e7ecf2"; ctx.beginPath(); ctx.ellipse(w * 0.58, h * 0.46, w * 0.11, h * 0.15, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "#f6f8fb"; ctx.strokeStyle = "#c9d3dc";
        ctx.beginPath(); ctx.moveTo(w * 0.3, h * 0.06); ctx.lineTo(w * 0.3, h * 0.8); ctx.quadraticCurveTo(w * 0.3, h * 0.95, w / 2, h * 0.95);
        ctx.quadraticCurveTo(w * 0.7, h * 0.95, w * 0.7, h * 0.8); ctx.lineTo(w * 0.7, h * 0.06); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#c9d3dc"; ctx.fillRect(w * 0.27, h * 0.03, w * 0.46, h * 0.05);
      }
      for (const d of dots) {
        const hid = st.hide.has(d.g);
        ctx.fillStyle = hid ? "#c3cad1" : GROUP_COLOR[groupOf(d.g)];
        ctx.globalAlpha = hid ? 0.6 : 0.88;
        ctx.beginPath(); ctx.arc(d.x, d.y, hid ? 4 : 4.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    let running = false, visible = false;
    const loop = () => {
      if (!visible || REDUCED) { running = false; return; }
      running = true;
      const w = canvas.width, h = canvas.height;
      for (const d of dots) {
        d.vx = d.vx * 0.9 + (Math.random() - 0.5) * 0.5; d.vy = d.vy * 0.9 + (Math.random() - 0.5) * 0.5;
        const nx = d.x + d.vx, ny = d.y + d.vy;
        if (inside(nx, ny, w, h)) { d.x = nx; d.y = ny; } else { d.vx = -d.vx; d.vy = -d.vy; }
      }
      paint();
      requestAnimationFrame(loop);
    };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible && !running) loop(); }).observe(canvas);
    }
    let reseed = 0;
    const drawCellStatic = () => { clearTimeout(reseed); reseed = setTimeout(() => { seedDots(); paint(); }, 60); };

    // what the model reads
    const sequence = () => { // ordered list of tokens {g, sub, hidden}
      const e = encode(st.mod, st.vals);
      const gs = genes();
      const pos = gs.filter((g) => st.vals[g] > 0);
      const key = `${st.mod}:${st.recipe}`;
      if (key === "sc:Presence") return st.presenceOrder.filter((g) => st.vals[g] > 0 && !st.held.has(g)).map((g) => ({ g, sub: "1" }));
      if (key === "sc:Identity") return pos.sort((a, b) => e[b].rel - e[a].rel).map((g, i) => ({ g, sub: `#${i + 1}` }));
      if (key === "sc:GPT") return pos.sort((a, b) => e[b].cp - e[a].cp).map((g, i) => ({ g, sub: `#${i + 1}` }));
      if (key === "bulk:Identity" || key === "bulk:GPT") return gs.slice().sort((a, b) => e[b].score - e[a].score || e[b].raw - e[a].raw).map((g, i) => ({ g, sub: `#${i + 1}`, zero: st.vals[g] <= 0 }));
      const fixed = st.mod === "sc" ? pos.sort((a, b) => e[b].cp - e[a].cp).concat(gs.filter((g) => st.vals[g] <= 0)) : gs.slice().sort();
      const subOf = { "sc:Bin-Class": (g) => String(e[g].bin5), "sc:Bin-Value": (g) => String(e[g].bin50), "sc:Value": (g) => e[g].val.toFixed(2),
        "bulk:Bin-Class": (g) => String(e[g].bin64), "bulk:Value": (g) => e[g].val.toFixed(2) }[key];
      return fixed.map((g) => ({ g, sub: subOf(g), zero: st.vals[g] <= 0, wave: key === "bulk:Value" }));
    };
    const drawTape = () => {
      tapeCap.textContent = T.tape[`${st.mod}:${st.recipe}`];
      if (st.recipe === "Presence" && !st.presenceOrder) newPresenceContext();
      const seq = sequence();
      const q = st.q;
      tape.replaceChildren(...seq.map((tok, i) => {
        let masked = false, cut = false;
        if (q && !st.answered) {
          if (q.kind === "identity" && i === q.pos) masked = true;
          if (q.kind === "gpt" && i >= q.pos) { cut = i > q.pos; masked = i === q.pos; }
          if ((q.kind === "bin" || q.kind === "value") && tok.g === q.gene) masked = true;
        }
        if (cut) return null;
        const isTarget = q && st.answered && ((q.kind === "identity" || q.kind === "gpt") ? i === q.pos : tok.g === q.gene);
        const nameHidden = masked && (q.kind === "identity" || q.kind === "gpt");
        const subHidden = masked && (q.kind === "bin" || q.kind === "value");
        return el("span", { class: `tm-tok ${masked ? "is-mask" : ""} ${tok.zero ? "is-zero" : ""} ${isTarget ? "is-target" : ""}`, style: `--g:${GROUP_COLOR[groupOf(tok.g)]}` },
          el("b", {}, nameHidden ? "MASK" : tok.g),
          el("small", {}, subHidden ? "?" : tok.wave ? waveGlyph(Number(tok.sub), tok.sub) : tok.sub));
      }));
      if (q && q.kind === "gpt" && !st.answered) tape.append(el("span", { class: "tm-tok is-more", "aria-hidden": "true" }, "…"));
      if (st.recipe === "Presence") {
        const heldN = genes().filter((g) => st.held.has(g) && st.vals[g] > 0).length;
        tape.append(el("span", { class: "tm-tok is-held" }, el("b", {}, `+${heldN}`), el("small", {}, KO ? "빼 둔 유전자" : "held out")));
      }
    };
    const waveGlyph = (v, text) => {
      const s = sv("svg", { viewBox: "0 0 40 12", class: "tm-wave", "aria-hidden": "true" });
      let d = "";
      for (let x = 0; x <= 40; x += 2) d += `${x ? "L" : "M"}${x},${(6 - 4.5 * Math.sin(x * (0.15 + v * 0.06))).toFixed(2)}`;
      s.append(sv("path", { d }));
      return el("span", { class: "tm-wave-wrap" }, s, el("span", {}, text));
    };

    const newPresenceContext = () => {
      const pos = genes().filter((g) => st.vals[g] > 0);
      const nHeld = Math.max(1, Math.round(pos.length * 0.2));
      st.held = new Set(shuffle(pos).slice(0, nHeld));
      st.presenceOrder = shuffle(genes());
    };

    // questions
    const clearQ = () => { st.q = null; st.answered = false; st.hide = new Set(); st.presenceOrder = null; st.held = new Set(); drawQ(); };
    const makeQ = () => {
      const e = encode(st.mod, st.vals);
      const gs = genes();
      const pos = gs.filter((g) => st.vals[g] > 0);
      const r = st.recipe, mod = st.mod;
      st.answered = false; st.hide = new Set();
      if (r === "Presence") {
        newPresenceContext();
        const zeros = gs.filter((g) => st.vals[g] <= 0);
        const usePos = zeros.length === 0 || Math.random() < 0.5;
        const g = usePos ? pick([...st.held]) : pick(zeros);
        st.held.forEach((h) => st.hide.add(h));
        st.q = { kind: "presence", gene: g, truth: usePos, recipe: r };
      } else if (r === "Identity" || r === "GPT") {
        const seq = sequence();
        const ok = seq.map((t, i) => i).filter((i) => !seq[i].zero && (r === "Identity" || i > 0));
        if (!ok.length) return null;
        const p = pick(ok);
        const truth = seq[p].g;
        const tail = r === "GPT" ? seq.slice(p + 1).filter((t) => !t.zero).map((t) => t.g) : [];
        const outside = shuffle(EXTRA_VOCAB[mod].filter((g) => !gs.includes(g)));
        const distract = shuffle(tail).slice(0, 2).concat(outside).slice(0, 3);
        if (r === "GPT") seq.slice(p).forEach((t) => st.hide.add(t.g)); else st.hide.add(truth);
        st.q = { kind: r === "Identity" ? "identity" : "gpt", pos: p, truth, choices: shuffle([truth, ...distract]), recipe: r };
      } else if (r === "Bin-Class" || r === "Bin-Value") {
        const cand = mod === "sc" ? pos : gs;
        const g = pick(cand);
        st.hide.add(g);
        if (mod === "sc" && r === "Bin-Class") st.q = { kind: "bin", gene: g, truth: e[g].bin5, choices: [1, 2, 3, 4, 5], recipe: r, ce: true };
        else if (mod === "sc") st.q = { kind: "bin", gene: g, truth: e[g].bin50, min: 1, max: 50, step: 1, recipe: r, ce: false };
        else st.q = { kind: "bin", gene: g, truth: e[g].bin64, min: 0, max: 64, step: 1, recipe: r, ce: true };
      } else {
        const cand = mod === "sc" ? pos : gs;
        const g = pick(cand);
        st.hide.add(g);
        st.q = { kind: "value", gene: g, truth: Math.round(e[g].val * 100) / 100, min: 0, max: mod === "sc" ? 7 : 10, step: 0.05, recipe: r };
      }
      return st.q;
    };
    const qText = (q) => {
      if (q.kind === "presence") return T.q.presence(q.gene);
      if (q.kind === "identity") return T.q.identity(q.pos + 1);
      if (q.kind === "gpt") return T.q.gpt(q.pos + 1);
      if (q.kind === "bin") return q.choices ? T.q.bin5(q.gene) : q.max === 50 ? T.q.bin50(q.gene) : T.q.bin64(q.gene);
      return st.mod === "sc" ? T.q.valueSc(q.gene) : T.q.valueBulk(q.gene);
    };
    const drawQ = () => {
      const q = st.q;
      if (!q) {
        qBox.replaceChildren(el("button", { type: "button", class: "btn btn-primary tm-play-btn", onclick: () => { if (makeQ()) { drawAll(); } } }, T.play));
        return;
      }
      const head = el("p", { class: "tm-q-text" }, qText(q));
      let control, getAnswer;
      if (q.kind === "presence") {
        control = el("div", { class: "tm-choices" },
          el("button", { type: "button", class: "tm-choice", onclick: () => answer(true) }, T.yes),
          el("button", { type: "button", class: "tm-choice", onclick: () => answer(false) }, T.no));
      } else if (q.choices) {
        control = el("div", { class: "tm-choices" }, ...q.choices.map((c) => el("button", { type: "button", class: "tm-choice", onclick: () => answer(c) }, String(c))));
      } else {
        const mid = q.kind === "value" ? (q.max / 2).toFixed(2) : String(Math.round((q.min + q.max) / 2));
        const input = el("input", { type: "range", min: q.min, max: q.max, step: q.step, value: mid, "aria-label": qText(q) });
        const out = el("output", { class: "tm-guess" }, mid);
        input.addEventListener("input", () => { out.textContent = q.kind === "value" ? Number(input.value).toFixed(2) : input.value; });
        getAnswer = () => Number(input.value);
        control = el("div", { class: "tm-slider-q" }, input, out, el("button", { type: "button", class: "btn btn-primary", onclick: () => answer(getAnswer()) }, T.check));
      }
      if (st.answered) {
        qBox.replaceChildren(head, st.feedback, el("div", { class: "tm-q-actions" },
          el("button", { type: "button", class: "btn btn-primary", onclick: () => { makeQ(); drawAll(); } }, T.next),
          el("button", { type: "button", class: "tm-link-btn", onclick: () => { jitter(); clearQ(); drawAll(); } }, "↻ " + T.fresh)));
      } else qBox.replaceChildren(head, control);
    };
    const answer = (a) => {
      const q = st.q;
      let right, lines = [];
      if (q.kind === "presence") { right = a === q.truth; lines.push(T.answer(q.truth ? T.yes : T.no)); lines.push(T.ce); }
      else if (q.choices && q.kind !== "bin") { right = a === q.truth; lines.push(T.answer(q.truth)); lines.push(T.ce); }
      else if (q.kind === "bin" && q.ce) { right = a === q.truth; lines.push(T.answer(q.truth)); lines.push(right ? T.ce : T.off(Math.abs(a - q.truth))); }
      else {
        const d = q.kind === "value" ? 2 : 0;
        const err = (a - q.truth) ** 2;
        right = q.kind === "value" ? Math.abs(a - q.truth) <= 0.5 : Math.abs(a - q.truth) <= 4;
        lines.push(T.answer(q.kind === "value" ? q.truth.toFixed(2) : q.truth));
        lines.push(T.mse(Number(a).toFixed(d), Number(q.truth).toFixed(d), err.toFixed(d ? 2 : 0)));
      }
      model.n++; if (right) model.right++;
      st.answered = true;
      st.feedback = el("div", { class: `tm-feedback ${right ? "is-right" : "is-wrong"}` },
        el("p", { class: "tm-feedback-head" }, right ? T.right : T.wrong), ...lines.map((l) => el("p", {}, l)),
        el("p", { class: "tm-teach", style: `--c:${COLOR[q.recipe]}` }, T.teach[q.recipe]));
      st.hide = new Set();
      scoreListeners.forEach((f) => f());
      drawAll();
    };

    const drawAll = () => { drawGenes(); drawTape(); drawQ(); seedDots(); paint(); tallyBox.textContent = model.n ? T.tally(model.n, model.right) : ""; };
    drawSamples(); drawRecipes(); drawAll();
    scoreListeners.push(() => { tallyBox.textContent = model.n ? T.tally(model.n, model.right) : ""; });
    root.resetGame = () => { clearQ(); drawAll(); };
  }

  // ---------- Game 2: score or gain ----------
  // Flash the bet buttons and say what to do when someone presses the main button before betting.
  function nudge(box, msg) {
    box.classList.remove("is-nudge");
    void box.offsetWidth;
    box.classList.add("is-nudge");
    clearTimeout(box._nudge);
    box._nudge = setTimeout(() => box.classList.remove("is-nudge"), 2200);
    msg.replaceChildren(el("b", { class: "tm-hint" }, "↑ " + T.pickFirst));
  }

  function gameProbe(root) {
    let mod = "sc", target = "value", betOn = null;
    const done = {}, msgs = {};
    const ctrl = el("div", { class: "tm-ctrl" });
    const prompt = el("p", { class: "tm-prompt" });
    const lanes = el("div", { class: "tm-lanes" });
    const foot = el("div", { class: "tm-lanes-foot" });
    const result = el("p", { class: "tm-result", "aria-live": "polite" });
    const btn = el("button", { type: "button", class: "btn btn-primary" }, T.train);
    root.replaceChildren(ctrl, prompt, lanes, foot, el("div", { class: "tm-row" }, btn), result);
    ctrl.append(
      pills([["sc", T.sc], ["bulk", T.bulk]], mod, (m) => { mod = m; betOn = null; draw(); }, T.sc),
      pills(["presence", "order", "value"].map((t) => [t, T.targets[t][0]]), target, (t) => { target = t; betOn = null; draw(); }, "probe"));
    const key = () => `${mod}:${target}`;
    const geom = () => {
      const rows = DATA_.probes[mod][target];
      const base = DATA_.probeBaselines[mod];
      const ti = ["presence", "order", "value"].indexOf(target);
      const vals = [];
      for (const r of Object.values(rows)) vals.push(r.u, r.u - r.ug);
      for (const b of Object.values(base)) vals.push(b[ti]);
      let lo = Math.min(...vals), hi = Math.max(...vals);
      const pad = (hi - lo) * 0.08 + 0.2; lo -= pad; hi += pad;
      return { rows, base, ti, lo, hi, x: (v) => ((v - lo) / (hi - lo)) * 100 };
    };
    const draw = (animate = false) => {
      const g = geom();
      const revealed = key() in done;
      prompt.textContent = revealed ? T.targets[target][1] : `${T.betGain}  ·  ${T.targets[target][1]}`;
      const names = Object.keys(g.rows);
      const best = rankDesc(names, (r) => g.rows[r].u), bestGain = rankDesc(names, (r) => g.rows[r].ug);
      lanes.replaceChildren(...names.map((r) => {
        const row = g.rows[r];
        const u0 = row.u - row.ug;
        const dot0 = el("span", { class: "tm-dot0", style: `left:${g.x(u0)}%;--c:${COLOR[r]}`, title: `${T.random}: ${fx(row.score - row.gain, 1)}` });
        const dot1 = el("span", { class: `tm-dot1 ${revealed ? "" : "is-pre"}`, style: `left:${g.x(revealed && !animate ? row.u : u0)}%;--c:${COLOR[r]}`, title: `${T.trained}: ${fx(row.score, 1)}` });
        const bar = el("span", { class: "tm-trail", style: `left:${Math.min(g.x(u0), g.x(revealed && !animate ? row.u : u0))}%;width:${revealed && !animate ? Math.abs(g.x(row.u) - g.x(u0)) : 0}%;--c:${COLOR[r]}` });
        const badges = el("span", { class: "tm-badges" });
        if (revealed) {
          if (best.get(r) === 1) badges.append(el("span", { class: "tm-badge is-score" }, T.topScore));
          if (bestGain.get(r) === 1) badges.append(el("span", { class: "tm-badge is-gain" }, T.topGain));
        }
        const label = el("button", { type: "button", class: `tm-lane-name ${betOn === r ? "is-bet" : ""}`, style: `--c:${COLOR[r]}`, disabled: revealed || null, "aria-pressed": String(betOn === r) }, r);
        label.addEventListener("click", () => { betOn = r; draw(); });
        const read = el("span", { class: "tm-lane-read" }, revealed ? `${fx(row.score, 1)} (${sgn(row.gain)})` : fx(row.score - row.gain, 1));
        const track = el("div", { class: "tm-track" }, ...Object.entries(g.base).map(([n, v]) => el("span", { class: "tm-base", style: `left:${g.x(v[g.ti])}%` })), bar, dot0, dot1);
        const lane = el("div", { class: "tm-lane" }, label, track, read, badges);
        lane._anim = { dot1, bar, from: g.x(u0), to: g.x(row.u) };
        return lane;
      }));
      foot.replaceChildren(
        el("div", { class: "tm-axis" }, ...Object.entries(g.base).sort((a, b) => a[1][g.ti] - b[1][g.ti]).map(([n, v], i) => el("span", { class: `tm-base-label ${i % 2 ? "is-low" : ""}`, style: `left:${g.x(v[g.ti])}%` }, `${n} ${fx(v[g.ti], 1)}`))),
        el("p", { class: "tm-legend" }, el("span", { class: "tm-key0" }), ` ${T.random}  `, el("span", { class: "tm-key1" }), ` ${T.trained}  ·  ${T.baselines}`));
      btn.textContent = revealed ? T.again : T.train;
      if (animate) {
        [...lanes.children].forEach((lane, i) => {
          const a = lane._anim;
          setTimeout(() => tween(900, (p) => {
            const x = a.from + (a.to - a.from) * p;
            a.dot1.style.left = `${x}%`; a.bar.style.left = `${Math.min(a.from, x)}%`; a.bar.style.width = `${Math.abs(x - a.from)}%`;
          }), REDUCED ? 0 : i * 120);
        });
      }
      const m = msgs[key()];
      if (!m) result.textContent = "";
      else result.replaceChildren(el("b", { class: m[0] ? "tm-win" : "tm-miss" }, m[0] ? T.won : T.lost), " ", m[1]);
    };
    btn.addEventListener("click", () => {
      const g = geom();
      const names = Object.keys(g.rows);
      const topG = names.reduce((a, b) => (g.rows[b].ug > g.rows[a].ug ? b : a));
      const topS = names.reduce((a, b) => (g.rows[b].u > g.rows[a].u ? b : a));
      if (!(key() in done) && !betOn) { nudge(lanes, result); return; }
      if (!(key() in done)) {
        const won = betOn === topG;
        done[key()] = true;
        record("probe", key(), won);
        msgs[key()] = [won, T.gainResult(betOn, topG, sgn(g.rows[topG].gain), topS, fx(g.rows[topS].score, 1))];
      }
      draw(true);
    });
    draw();
    root.resetGame = () => { for (const k of Object.keys(done)) delete done[k]; for (const k of Object.keys(msgs)) delete msgs[k]; betOn = null; draw(); };
  }

  // ---------- bump chart used by Games 3 and 4 ----------
  function makeBump(root, { onPick } = {}) {
    const ROW = 44;
    const wrap = el("div", { class: "tm-bump" });
    const lh = el("p", { class: "tm-bump-h" }), rh = el("p", { class: "tm-bump-h tm-bump-hr" });
    const lc = el("div", { class: "tm-bump-col" }), rc = el("div", { class: "tm-bump-col tm-bump-right" });
    const svg = sv("svg", { class: "tm-bump-lines", preserveAspectRatio: "none", "aria-hidden": "true" });
    wrap.append(el("div", { class: "tm-bump-heads" }, lh, el("span"), rh), el("div", { class: "tm-bump-body" }, lc, svg, rc));
    root.append(wrap);
    const items = { l: new Map(), r: new Map() };
    const ys = new Map(); // id -> {l, r}
    let state = { left: [], right: [], hideRight: false, picked: null, bet: null };
    const place = (col, map, list, side) => {
      const seen = new Set();
      list.forEach((it, i) => {
        seen.add(it.id);
        let n = map.get(it.id);
        if (!n) {
          n = el(side === "l" && onPick ? "button" : "div", { class: "tm-bump-item", type: side === "l" && onPick ? "button" : null });
          if (side === "l" && onPick) n.addEventListener("click", () => onPick(it.id));
          n.style.transform = `translateY(${i * ROW}px)`;
          col.append(n); map.set(it.id, n);
        }
        n.className = `tm-bump-item ${it.baseline ? "is-base" : ""} ${state.bet === it.id ? "is-bet" : ""} ${side === "r" && state.hideRight ? "is-veiled" : ""}`;
        n.style.setProperty("--c", it.color);
        n.style.transform = `translateY(${i * ROW}px)`;
        n.replaceChildren(el("span", { class: "tm-bump-rank" }, String(it.rank ?? i + 1)), el("span", { class: "tm-bump-name" }, side === "r" && state.hideRight ? "?" : it.label),
          el("span", { class: "tm-bump-val" }, side === "r" && state.hideRight ? "" : it.sub || ""));
        if (side === "l" && onPick) n.setAttribute("aria-pressed", String(state.bet === it.id));
      });
      for (const [id, n] of map) if (!seen.has(id)) { n.remove(); map.delete(id); }
    };
    const lines = () => {
      const rows = Math.max(state.left.length, state.right.length);
      svg.setAttribute("viewBox", `0 0 100 ${rows * ROW}`);
      lc.style.height = rc.style.height = `${rows * ROW}px`;
      svg.style.height = `${rows * ROW}px`;
      const targets = new Map();
      state.left.forEach((it, i) => { const j = state.right.findIndex((x) => x.id === it.id); if (j >= 0) targets.set(it.id, { l: i * ROW + ROW / 2, r: j * ROW + ROW / 2, c: it.color }); });
      const from = new Map([...targets].map(([id, t]) => [id, ys.get(id) || t]));
      const draw = (p) => {
        svg.replaceChildren();
        if (state.hideRight) return;
        for (const [id, t] of targets) {
          const f = from.get(id);
          const l = f.l + (t.l - f.l) * p, r = f.r + (t.r - f.r) * p;
          ys.set(id, { l, r });
          const strong = state.bet === id || state.picked === id;
          svg.append(sv("path", { d: `M0,${l} C45,${l} 55,${r} 100,${r}`, stroke: t.c, "stroke-width": strong ? 4 : 2.2, "stroke-opacity": strong ? 1 : 0.55, fill: "none", "vector-effect": "non-scaling-stroke" }));
        }
      };
      tween(480, draw);
    };
    return {
      update(s) {
        state = { ...state, ...s };
        lh.textContent = state.leftTitle || ""; rh.textContent = state.hideRight ? `${state.rightTitle || ""} · ${T.hidden}` : state.rightTitle || "";
        place(lc, items.l, state.left, "l"); place(rc, items.r, state.right, "r"); lines();
      },
    };
  }

  // ---------- Game 3: probe champion vs biology ----------
  function gameBio(root) {
    let task = "tabula", probe = "value", showBase = false;
    const ctrl = el("div", { class: "tm-ctrl" });
    const prompt = el("p", { class: "tm-prompt" });
    const chartBox = el("div", { class: "tm-bump-box" });
    const note = el("p", { class: "tm-note" });
    const result = el("p", { class: "tm-result", "aria-live": "polite" });
    const baseToggle = el("label", { class: "tm-toggle" }, el("input", { type: "checkbox" }), el("span", {}, T.showBase));
    baseToggle.querySelector("input").addEventListener("change", (e) => { showBase = e.target.checked; draw(); });
    const probeBox = el("div", { class: "tm-ctrl-row" });
    root.replaceChildren(ctrl, probeBox, prompt, chartBox, el("div", { class: "tm-row" }, baseToggle), result, note);
    const picks = {};
    const bump = makeBump(chartBox, { onPick: (id) => {
      if (task in picks) return;
      const d = DATA_.bio[task];
      const ranks = rankDesc(Object.keys(d.recipes), (r) => d.recipes[r].u);
      const winner = Object.keys(d.recipes).find((r) => ranks.get(r) === 1);
      picks[task] = id;
      record("bio", task, ranks.get(id) === 1);
      result.replaceChildren(el("b", { class: ranks.get(id) === 1 ? "tm-win" : "tm-miss" }, ranks.get(id) === 1 ? T.won : T.lost), " ",
        T.taskResult(winner, id, ranks.get(id), Object.keys(d.recipes).length));
      draw();
    } });
    ctrl.append(pills(Object.keys(DATA_.bio).map((t) => [t, `${T.tasks[t][0]} · ${T.tasks[t][1]}`]), task, (t) => { task = t; draw(); }, "task"));
    const drawProbe = () => {
      const opts = DATA_.bio[task].kind === "genetic" ? ["order", "value"] : ["presence", "order", "value"];
      if (!opts.includes(probe)) probe = "value";
      probeBox.replaceChildren(el("span", { class: "tm-ctrl-label" }, T.rankBy), pills(opts.map((p) => [p, T.targets[p][0]]), probe, (p) => { probe = p; draw(); }, T.rankBy, "tm-pills-sm"));
    };
    const draw = () => {
      drawProbe();
      const d = DATA_.bio[task];
      const mod = d.modality;
      const names = Object.keys(d.recipes);
      const pr = DATA_.probes[mod][probe];
      const leftRank = rankDesc(names, (r) => pr[r].u);
      const left = names.slice().sort((a, b) => pr[b].u - pr[a].u).map((r) => ({ id: r, label: r, color: COLOR[r], rank: leftRank.get(r), sub: fx(pr[r].score, 1) }));
      let right = names.map((r) => ({ id: r, label: r, color: COLOR[r], v: d.recipes[r].u, sub: fx(d.recipes[r].v, d.digits) }));
      if (showBase) right = right.concat(d.baselines.map((b) => ({ id: `base:${b.id}`, label: T.base[b.id], color: GRAY, baseline: true, v: b.v, sub: fx(b.v, d.digits) })));
      right.sort((a, b) => b.v - a.v);
      const rr = rankDesc(right, (x) => x.v);
      right.forEach((x) => { x.rank = rr.get(x); });
      const hidden = !(task in picks);
      prompt.textContent = hidden ? T.betTask(T.tasks[task][0]) : T.metric[task];
      bump.update({ left, right, hideRight: hidden, bet: picks[task] || null, leftTitle: T.probeRank(T.targets[probe][0]), rightTitle: T.taskRank(T.tasks[task][0]) });
      const c = DATA_.probeBioCorr[task];
      const pc = c[probe];
      note.textContent = pc ? T.corrNote(T.targets[probe][0], T.tasks[task][0], fx(pc[0], 2), T.rep[c.rep]) : T.corrNone(T.targets[probe][0], T.tasks[task][0]);
      if (hidden) result.textContent = "";
      else if (!result.textContent) {
        const ranks = rankDesc(names, (r) => d.recipes[r].u);
        const winner = names.find((r) => ranks.get(r) === 1);
        result.textContent = T.taskResult(winner, picks[task], ranks.get(picks[task]), names.length);
      }
    };
    ctrl.addEventListener("click", () => { result.textContent = ""; }, true);
    draw();
    root.resetGame = () => { for (const k of Object.keys(picks)) delete picks[k]; result.textContent = ""; draw(); };
  }

  // ---------- Game 4: scout early ----------
  function gameScout(root) {
    let task = "adamson", stage = 1, bet = null;
    const locked = {};
    const ctrl = el("div", { class: "tm-ctrl" });
    const stageBox = el("div", { class: "tm-stage" });
    const prompt = el("p", { class: "tm-prompt" });
    const grid = el("div", { class: "tm-scout-grid" });
    const chartBox = el("div", { class: "tm-bump-box" });
    const side = el("div", { class: "tm-scout-side" });
    const lockBtn = el("button", { type: "button", class: "btn btn-primary" });
    const result = el("p", { class: "tm-result", "aria-live": "polite" });
    const extra = el("p", { class: "tm-note" });
    grid.append(chartBox, side);
    root.replaceChildren(ctrl, stageBox, prompt, grid, el("div", { class: "tm-row" }, lockBtn), result, extra);
    const bump = makeBump(chartBox, { onPick: (id) => { if (task in locked) return; bet = id; draw(); } });
    const main = Object.keys(DATA_.logme).filter((t) => DATA_.logme[t].main);
    const more = Object.keys(DATA_.logme).filter((t) => !DATA_.logme[t].main);
    const select = el("select", { class: "tm-select", "aria-label": T.more }, el("option", { value: "" }, T.more + " …"), ...more.map((t) => el("option", { value: t }, T.datasets[t])));
    const mainPills = pills(main.map((t) => [t, T.datasets[t]]), task, (t) => { task = t; bet = null; select.value = ""; draw(); }, "dataset");
    select.addEventListener("change", () => { if (!select.value) return; task = select.value; bet = null; mainPills.querySelectorAll(".tm-pill").forEach((x) => x.setAttribute("aria-pressed", "false")); draw(); });
    ctrl.append(mainPills, select);
    const range = el("input", { type: "range", min: 0, max: 3, step: 1, value: stage, "aria-label": T.checkpoint });
    const ticks = el("div", { class: "tm-stage-ticks" }, ...T.stages.map((s, i) => el("button", { type: "button", onclick: () => { stage = i; range.value = i; draw(); } }, s)));
    const playBtn = el("button", { type: "button", class: "tm-link-btn" }, T.playStages);
    range.addEventListener("input", () => { stage = Number(range.value); draw(); });
    playBtn.addEventListener("click", () => {
      let i = 0; stage = 0; range.value = 0; draw();
      const iv = setInterval(() => { i++; if (i > 3) { clearInterval(iv); return; } stage = i; range.value = i; draw(); }, REDUCED ? 10 : 1100);
    });
    stageBox.append(el("span", { class: "tm-ctrl-label" }, T.checkpoint), el("div", { class: "tm-stage-track" }, range, ticks), playBtn);
    lockBtn.addEventListener("click", () => {
      if (task in locked) return;
      if (!bet) { nudge(root.querySelector(".tm-bump-col"), result); return; }
      const d = DATA_.logme[task];
      const names = Object.keys(d.recipes);
      const fr = rankDesc(names, (r) => d.recipes[r].final);
      locked[task] = { id: bet, stage };
      const won = fr.get(bet) === 1;
      record("scout", task, won);
      result.replaceChildren(el("b", { class: won ? "tm-win" : "tm-miss" }, won ? T.won : T.lost), " ", T.scoutResult(bet, T.stages[stage], fr.get(bet), names.length));
      draw();
    });
    const gauge = (rho) => {
      const a = Math.PI * (1 - (rho + 1) / 2);
      const x = 60 + 46 * Math.cos(a), y = 58 - 46 * Math.sin(a);
      return sv("svg", { viewBox: "0 0 120 70", class: "tm-gauge", role: "img", "aria-label": `ρ = ${fx(rho, 2)}` },
        sv("path", { d: "M14,58 A46,46 0 0 1 60,12", stroke: "#e8b4b4", "stroke-width": 9, fill: "none" }),
        sv("path", { d: "M60,12 A46,46 0 0 1 106,58", stroke: "#b5d9c4", "stroke-width": 9, fill: "none" }),
        sv("line", { x1: 60, y1: 58, x2: x.toFixed(1), y2: y.toFixed(1), stroke: "#1c2b33", "stroke-width": 3, "stroke-linecap": "round" }),
        sv("circle", { cx: 60, cy: 58, r: 4, fill: "#1c2b33" }));
    };
    const mini = () => {
      const sc = DATA_.stageCorr[task];
      const W = 300, H = 150, L = 34, R = 22, Tp = 10, B = 26;
      const x = (i) => L + (i * (W - L - R)) / 3, y = (v) => Tp + ((1 - v) / 2) * (H - Tp - B);
      const lineColor = { logme: "#1c2b33", presence: COLOR.Presence, order: "#9a6b00", value: COLOR.Value };
      const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "tm-mini", role: "img", "aria-label": T.mini });
      s.append(sv("rect", { x: x(stage) - 14, y: Tp - 4, width: 28, height: H - Tp - B + 8, fill: "#e6effd", rx: 6 }));
      [-1, 0, 1].forEach((v) => s.append(sv("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: v === 0 ? "#9aa5b1" : "#e4e9ee", "stroke-dasharray": v === 0 ? "3 3" : null }),
        Object.assign(sv("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", class: "tm-mini-t" }), { textContent: minus(String(v)) })));
      T.stages.forEach((lab, i) => s.append(Object.assign(sv("text", { x: x(i), y: H - 8, "text-anchor": "middle", class: "tm-mini-t" }), { textContent: ["0", "25k", "50k", KO ? "최종" : "Final"][i] })));
      const series = sc ? Object.keys(sc) : ["logme"];
      for (const k of series) {
        const vals = sc ? sc[k] : DATA_.logme[task].rho;
        s.append(sv("polyline", { points: vals.map((v, i) => `${x(i)},${y(v)}`).join(" "), fill: "none", stroke: lineColor[k], "stroke-width": k === "logme" ? 3 : 1.8, "stroke-dasharray": k === "logme" ? null : "5 3" }));
        vals.forEach((v, i) => s.append(sv("circle", { cx: x(i), cy: y(v), r: k === "logme" ? 3.5 : 2.5, fill: lineColor[k] })));
      }
      const legend = el("p", { class: "tm-mini-legend" }, ...series.map((k) => el("span", { style: `--c:${lineColor[k]}`, class: k === "logme" ? "is-solid" : "" }, T.miniLines[k])));
      return [el("p", { class: "tm-mini-h" }, T.mini), s, legend];
    };
    const draw = () => {
      const d = DATA_.logme[task];
      const names = Object.keys(d.recipes);
      const lr = rankDesc(names, (r) => d.recipes[r].logme[stage]);
      const fr = rankDesc(names, (r) => d.recipes[r].final);
      const left = names.slice().sort((a, b) => d.recipes[b].logme[stage] - d.recipes[a].logme[stage]).map((r) => ({ id: r, label: r, color: COLOR[r], rank: lr.get(r), sub: fx(d.recipes[r].logme[stage], 3) }));
      const digits = d.kind === "celltype" || d.kind === "cancer" ? 1 : 3;
      const scale = digits === 1 ? 100 : 1;
      const right = names.slice().sort((a, b) => d.recipes[b].final - d.recipes[a].final).map((r) => ({ id: r, label: r, color: COLOR[r], rank: fr.get(r), sub: fx(d.recipes[r].final * scale, digits) }));
      const lk = locked[task];
      const hidden = !lk;
      prompt.textContent = hidden ? T.pickScout : "";
      bump.update({ left, right, hideRight: hidden, bet: lk ? lk.id : bet, leftTitle: T.logmeNow(T.stages[stage]), rightTitle: T.finalRank });
      lockBtn.textContent = bet && !lk ? T.lock(bet, T.stages[stage]) : T.lock("…", T.stages[stage]);
      lockBtn.hidden = !!lk;
      [...ticks.children].forEach((b, i) => b.classList.toggle("is-on", i === stage));
      const rho = d.rho[stage];
      side.replaceChildren(
        el("div", { class: `tm-rho ${hidden ? "is-veiled" : ""}` }, el("p", { class: "tm-mini-h" }, T.rho), hidden ? el("p", { class: "tm-rho-hidden" }, "?") : gauge(rho),
          el("p", { class: "tm-rho-val" }, hidden ? "" : `ρ = ${fx(rho, 2)}`)),
        hidden ? el("span") : el("div", { class: "tm-mini-box" }, ...mini()));
      extra.textContent = d.main ? "" : T.extraNote;
      if (!lk) result.textContent = "";
      else if (!result.textContent) result.textContent = T.scoutResult(lk.id, T.stages[lk.stage], fr.get(lk.id), names.length);
    };
    ctrl.addEventListener("click", () => { result.textContent = ""; }, true);
    select.addEventListener("change", () => { result.textContent = ""; }, true);
    draw();
    root.resetGame = () => { for (const k of Object.keys(locked)) delete locked[k]; bet = null; result.textContent = ""; draw(); };
  }

  // ---------- Game 5: plug into a language model ----------
  function gameQA(root) {
    let mod = "sc", plugged = null, swapped = false, qaBet = null;
    const ctrl = el("div", { class: "tm-ctrl" });
    const rack = el("div", { class: "tm-rack" });
    const slot = el("div", { class: "tm-slot" });
    const groupsBox = el("div", { class: "tm-qa-groups" });
    const swapBtn = el("button", { type: "button", class: "btn tm-btn-ghost" }, T.swap);
    const swapNote = el("p", { class: "tm-note" });
    const betBox = el("div", { class: "tm-qa-bet" });
    root.replaceChildren(ctrl, el("p", { class: "tm-mini-h" }, T.plug), rack, slot, groupsBox, el("div", { class: "tm-row" }, swapBtn), swapNote, betBox);
    ctrl.append(pills([["sc", T.sc], ["bulk", T.bulk]], mod, (m) => { mod = m; plugged = null; swapped = false; draw(); }, T.sc));
    swapBtn.addEventListener("click", () => { swapped = !swapped; draw(true); });
    const draw = (animateSwap = false) => {
      const recs = DATA_.recipes[mod];
      rack.replaceChildren(...recs.map((r) => {
        const b = el("button", { type: "button", class: `tm-cart ${plugged === r ? "is-in" : ""}`, style: `--c:${COLOR[r]}`, "aria-pressed": String(plugged === r) }, el("span", { class: "tm-cart-pins", "aria-hidden": "true" }), el("b", {}, r));
        b.addEventListener("click", () => { plugged = r; draw(); slot.classList.remove("is-pulse"); void slot.offsetWidth; slot.classList.add("is-pulse"); });
        return b;
      }));
      slot.replaceChildren(el("span", { class: "tm-slot-socket", style: plugged ? `--c:${COLOR[plugged]}` : "" }, plugged ? recipeTag(plugged) : T.empty),
        el("span", { class: "tm-slot-cable", "aria-hidden": "true" }), el("span", { class: "tm-slot-llm" }, "Qwen3-1.7B"),
        el("span", { class: "tm-slot-status" }, plugged ? T.slot : ""));
      const groups = DATA_.qa.groups[mod];
      const n = recs.length;
      groupsBox.replaceChildren(el("p", { class: "tm-note" }, swapped ? T.swapText : T.ppl), ...groups.map((g, gi) => {
        const vals = recs.map((r) => (swapped ? DATA_.qa.dnll : DATA_.qa.ppl)[mod][r][gi]);
        const lo = Math.min(...vals), hi = Math.max(...vals);
        const span = hi - lo || 1;
        const rk = rankDesc(recs, (r) => -DATA_.qa.ppl[mod][r][gi]);
        const track = el("div", { class: "tm-qa-track" });
        if (swapped) {
          const max = Math.max(...vals);
          recs.forEach((r) => {
            const v = DATA_.qa.dnll[mod][r][gi];
            const bar = el("span", { class: `tm-qa-bar ${plugged === r ? "is-on" : ""}`, style: `--c:${COLOR[r]};width:${animateSwap ? 0 : (v / max) * 100}%`, title: `${r}: +${fx(v, 3)}` });
            track.append(bar);
            if (animateSwap) requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = `${(v / max) * 100}%`; }));
          });
          track.classList.add("is-bars");
        } else {
          recs.forEach((r) => {
            const v = DATA_.qa.ppl[mod][r][gi];
            track.append(el("span", { class: `tm-qa-dot ${plugged === r ? "is-on" : ""}`, style: `--c:${COLOR[r]};left:${6 + ((hi - v) / span) * 88}%`, title: `${r}: ${fx(v, 2)}` }));
          });
        }
        const read = plugged ? (swapped ? `+${fx(DATA_.qa.dnll[mod][plugged][gi], 3)}` : `${fx(DATA_.qa.ppl[mod][plugged][gi], 2)} · ${T.rankOf(rk.get(plugged), n)}`) : "";
        return el("div", { class: "tm-qa-group" },
          el("div", { class: "tm-qa-q" }, el("span", { class: "tm-qa-bubble" }, T.examples[mod][g]),
            el("span", { class: "tm-qa-gname" }, `${T.groups[g]} · ${T.questions(DATA_.qa.counts[mod][gi])}`)),
          track, el("span", { class: "tm-qa-read" }, read), swapped ? null : el("span", { class: "tm-qa-axis", "aria-hidden": "true" }, el("span", {}, T.worse), el("span", {}, T.better)));
      }), el("p", { class: "tm-note" }, T.exampleNote));
      swapBtn.textContent = swapped ? T.unswap : T.swap;
      swapNote.textContent = swapped ? T.swapRead : "";
      drawBet();
    };
    const drawBet = () => {
      const c = DATA_.qa.corr.sc;
      const head = el("p", { class: "tm-prompt" }, T.betQa);
      if (!("identity" in bets.qa)) {
        betBox.replaceChildren(head, el("div", { class: "tm-choices" },
          el("button", { type: "button", class: "tm-choice", onclick: () => { qaBet = "cls"; record("qa", "identity", true); drawBet(); } }, T.optCls),
          el("button", { type: "button", class: "tm-choice", onclick: () => { qaBet = "val"; record("qa", "identity", false); drawBet(); } }, T.optVal)));
        return;
      }
      const won = bets.qa.identity;
      const table = el("table", { class: "tm-corr" }, el("thead", {}, el("tr", {}, ...T.corrHead.map((h) => el("th", { scope: "col" }, h)))),
        el("tbody", {}, ...["sc", "bulk"].flatMap((m) => [el("tr", { class: "tm-corr-mod" }, el("th", { colspan: 4, scope: "rowgroup" }, m === "sc" ? T.sc : T.bulk)),
          ...Object.entries(DATA_.qa.corr[m]).map(([g, row]) => el("tr", {}, el("th", { scope: "row" }, T.groups[g]), ...row.map((v) => el("td", { style: `--v:${v}`, class: v >= 0 ? "is-pos" : "is-neg" }, fx(v, 2)))))])));
      betBox.replaceChildren(head, el("p", { class: "tm-result" }, el("b", { class: won ? "tm-win" : "tm-miss" }, won ? T.won : T.lost), " ", T.qaResult(fx(c.identity[0], 2), fx(c.identity[1], 2))),
        el("div", { class: "tm-corr-wrap" }, table), el("p", { class: "tm-note" }, T.qwen));
    };
    draw();
    root.resetGame = () => { qaBet = null; plugged = null; swapped = false; draw(); };
  }

  // ---------- scorecard and chip ----------
  function scorecard(root, chip, games) {
    const draw = () => {
      const [w, n] = totals();
      const msg = n === 0 ? T.score.none : w / n >= 0.7 ? T.score.hi : w / n >= 0.4 ? T.score.mid : T.score.lo;
      const rows = Object.entries(T.score.games).map(([g, label]) => {
        const vals = Object.values(bets[g]);
        const won = vals.filter(Boolean).length;
        return el("li", {}, el("span", {}, label), el("b", {}, vals.length ? T.score.of(won, vals.length) : T.score.notYet),
          el("span", { class: "tm-score-dots", "aria-hidden": "true" }, ...vals.map((v) => el("i", { class: v ? "is-w" : "is-l" }))));
      });
      root.replaceChildren(
        el("p", { class: "tm-score-total" }, n ? T.score.total(w, n) : ""), el("p", { class: "tm-score-msg" }, msg),
        el("ul", { class: "tm-score-list" }, el("li", {}, el("span", {}, KO ? "게임 1 · 모델 되어 보기" : "Game 1 · Be the model"), el("b", {}, model.n ? T.score.model(model.right, model.n) : T.score.notYet), el("span")), ...rows),
        el("button", { type: "button", class: "tm-link-btn", onclick: () => { for (const g of Object.values(bets)) for (const k of Object.keys(g)) delete g[k]; model.n = 0; model.right = 0; games.forEach((x) => x.resetGame && x.resetGame()); scoreListeners.forEach((f) => f()); } }, "↺ " + T.score.reset));
      if (chip) {
        chip.textContent = T.chip(w, n);
        if (n === 0) chip.hidden = true;
        else if (n !== lastN) { chip.hidden = false; clearTimeout(chipTimer); chipTimer = setTimeout(() => { chip.hidden = true; }, 5000); }
      }
      lastN = n;
    };
    let lastN = 0, chipTimer = 0;
    scoreListeners.push(draw);
    draw();
  }

  // ---------- start ----------
  let DATA_ = null;
  const roots = {
    play: document.querySelector("[data-tm-play]"), probe: document.querySelector("[data-tm-probe]"), bio: document.querySelector("[data-tm-bio]"),
    scout: document.querySelector("[data-tm-scout]"), qa: document.querySelector("[data-tm-qa]"), score: document.querySelector("[data-tm-score]"),
  };
  const chip = document.querySelector("[data-tm-chip]");
  Object.values(roots).forEach((r) => r && r.replaceChildren(el("p", { class: "tm-loading" }, T.loading)));
  fetch(DATA).then((r) => { if (!r.ok) throw new Error("data"); return r.json(); }).then((d) => {
    DATA_ = d;
    const games = [];
    const run = (name, fn) => { const r = roots[name]; if (!r) return; try { fn(r); games.push(r); } catch (err) { console.error(err); r.replaceChildren(el("p", { class: "tm-loading" }, T.failed)); } };
    run("play", gamePlay); run("probe", gameProbe); run("bio", gameBio); run("scout", gameScout); run("qa", gameQA);
    if (roots.score) scorecard(roots.score, chip, games);
  }).catch(() => Object.values(roots).forEach((r) => r && r.replaceChildren(el("p", { class: "tm-loading" }, T.failed))));
})();
