'use strict';

/* toeic_storage.js : Part 2〜7専用 localStorage管理・全問保存アーカイブ・復習キュー・統計・難易度別集計・JSON入出力 */

window.ToeicStorage = (() => {
  const PREFIX = 'toeic_suite_p27_v1_';
  const SKEYS = {
    SETTINGS: PREFIX + 'settings',
    HISTORY: PREFIX + 'history',
    REVIEW: PREFIX + 'review_queue',
    STATS: PREFIX + 'stats',
    DIFF_STATS: PREFIX + 'diff_stats',
    SAVED_PROBLEMS: PREFIX + 'saved_problems',
    PREFETCH_POOL: PREFIX + 'prefetch_pool',
    DIVERSITY_LOG: PREFIX + 'diversity_log',
    DIVERSITY_ROT: PREFIX + 'diversity_rotation'
  };

  const MAX_SAVED_PROBLEMS = 300;
  const MAX_DIVERSITY_PER_PART = 30;
  const SCORE_BANDS = ['500', '600', '730', '860+'];

  const DEFAULT_SUITE_SETTINGS = {
    apiKey: '',
    modelPreset: 'gemini-4-hydrogen',
    customModel: '',
    ttsRate: 1.0,
    ttsAutoPlay: true,
    ttsVoiceDiversity: true,
    targetScore: 'real_mix',   // 'real_mix' | '500' | '600' | '730' | '860+'
    weakVocabPriority: true,
    showMissUnderline: true,   // 未登録英単語に薄い下線を表示（タップ即登録しやすくする）
    sessionCount: 'infinite',  // '1' | '3' | '5' | 'infinite'
    selectedPart: 5,
    fastMode: true,            // 旧2.5互換フラグ
    thinkingProfile: 'auto',   // 'auto' | 'low' | 'medium' | 'high'（Gemini 4 thinkingLevel制御）
    autoPrefetchMode: 'all_1'  // 'all_1' | 'all_2' | 'current_2' | 'off'
  };

  const DEFAULT_PART_STATS = () => ({
    2: { attempts: 0, correct: 0 },
    3: { attempts: 0, correct: 0 },
    4: { attempts: 0, correct: 0 },
    5: { attempts: 0, correct: 0 },
    6: { attempts: 0, correct: 0 },
    7: { attempts: 0, correct: 0 }
  });

  const DEFAULT_DIFF_STATS = () => ({
    '500': { attempts: 0, correct: 0 },
    '600': { attempts: 0, correct: 0 },
    '730': { attempts: 0, correct: 0 },
    '860+': { attempts: 0, correct: 0 }
  });

  
  // ===== 多様性シード定義（掛け算で組み合わせを分散） =====
  const DIVERSITY_SCENARIOS = [
    'IT・システム障害と復旧対応',
    '製造・工場の品質検査とライン稼働',
    '物流・倉庫の在庫管理と配送遅延',
    '採用・面接とオンボーディング',
    '不動産・オフィス賃貸と移転工事',
    '飲食・ホテルの予約変更と接客',
    '旅行・航空便の欠航と出張手配',
    '医療・クリニックの健診と予約案内',
    '金融・保険の契約更新と審査',
    '法律・コンプライアンスと守秘契約',
    '小売・店舗のレイアウト変更と販促',
    'カスタマーサポートの返品・返金対応',
    '社内規定・福利厚生と有給申請',
    'マーケティング・広報とプレスリリース',
    '建設・設備点検と安全管理',
    '教育・社内研修とワークショップ',
    '研究開発・試作品テストと特許',
    '環境・省エネ施策とリサイクル',
    'イベント運営・展示会と登壇準備',
    '経理・請求書処理と経費精算',
    '出版・印刷と校正スケジュール',
    '農業・食品加工と産地直送',
    'フィットネス・スポーツ施設の会員管理',
    '放送・メディア取材と番組制作'
  ];

  const DIVERSITY_PATTERNS = {
    2: [
      'Who疑問文（担当者・決定者）',
      'Where疑問文（場所・保管先・移動先）',
      'When疑問文（期限・開始時期）',
      'Why疑問文（理由・遅延原因）',
      'How疑問文（手段・手順・頻度）',
      'Which/What疑問文（選択・詳細確認）',
      'Yes/No疑問文（助動詞Do/Did/Have）',
      '否定疑問文（Isn’t / Didn’t / Haven’t）',
      '付加疑問文（..., right? / ..., isn’t it?）',
      '選択疑問文（A or B）',
      '提案・依頼（Could you / Would you mind / Why don’t we）',
      '平叙文（状況報告・問題提起への間接応答）'
    ],
    3: [
      '問題解決（不具合・遅延の原因確認と対処）',
      'スケジュール調整（面談・納品・工事の日程変更）',
      '注文・請求トラブル（数量ミス・割引・返金）',
      'イベント・会議準備（会場設備・配布資料・ケータリング）',
      '店舗・サービスの案内（営業時間・在庫確認・会員登録）',
      '採用・異動の相談（候補者評価・引き継ぎ・研修）',
      '出張・移動の手配（チケット変更・ホテル・交通機関）',
      '新企画・販促の打ち合わせ（広告案・予算配分・ターゲット）'
    ],
    4: [
      '留守番電話（予約変更・折り返し依頼）',
      '社内アナウンス（設備点検・停電・規定変更）',
      '店舗・施設のアナウンス（セール・閉館・迷子/拾得物）',
      '会議・プレゼン抜粋（進捗報告・新方針・受賞紹介）',
      'ツアー・展示会ガイド（順路案内・注意事項）',
      'ラジオ・音声広告（新サービス・イベント告知）',
      '交通・空港アナウンス（遅延・ゲート変更・搭乗案内）',
      'ニュース・天気・交通情報（地域工事・企業動向）'
    ],
    5: [
      '品詞問題（名詞/動詞/形容詞/副詞の識別）',
      '語彙問題（ビジネス動詞）',
      '語彙問題（ビジネス名詞・可算/不可算）',
      '語彙問題（形容詞・副詞のコロケーション）',
      '動詞の時制・態（受動態/現在完了/未来完了）',
      '主語と動詞の一致・準動詞（不定詞/動名詞/分詞）',
      '接続詞 vs 前置詞（節か名詞句か）',
      '接続副詞・談話標識（however/therefore/otherwise 等）',
      '代名詞・所有格・再帰代名詞',
      '関係詞・名詞節（who/which/whose/what/whether）',
      '比較級・最上級・強調表現',
      '数量詞・限定詞（each/every/either/neither/most）'
    ],
    6: [
      'Email（社外取引先への納期・仕様確認）',
      'Notice（社内向けの設備工事・セキュリティ通達）',
      'Memo（部署内の新ルール・手順変更）',
      'Letter（顧客への契約更新・お詫び・案内状）',
      'Article（業界ニュース・新店舗オープン記事）',
      'Email（採用候補者や講師への依頼・日程連絡）'
    ],
    7: [
      'email（依頼・回答・日程変更）',
      'article（企業動向・新サービス・地域ニュース）',
      'chat（業務連絡・トラブルのリアルタイム相談）',
      'notice（イベント告知・規約改定・施設案内）'
    ]
  };

  const DIVERSITY_TRAPS = [
    '音の引っ掛け（類似音・同じ語根の別語）',
    '時制のズレ（過去と未来・完了と予定のすり替え）',
    '主語・対象のすり替え（別の人物や部署の行動）',
    '似たスペル・派生語（品詞や接頭辞・接尾辞の違い）',
    '一部だけ事実で結論違い（本文の単語を使うが意味が逆/不足）',
    '疑問詞に対するYes/No誤応答・連想ワードのひっかけ',
    '言い換えの過剰解釈（言い過ぎ・根拠のない推測）',
    '同音異義・多義語の別意味ひっかけ'
  ];

  const DIVERSITY_ORG_HINTS = [
    '地域の工房・中小企業・スタートアップ・公益財団など多様な組織名にする',
    'John Smith / Mary Johnson / ABC Corp / XYZ Ltd / Acme などの定番テンプレ名は使わない',
    '欧米だけでなくアジア・欧州・中南米など多様な文化圏の自然な人名を混ぜる'
  ];

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return typeof fallback === 'function' ? fallback() : fallback;
      return JSON.parse(raw);
    } catch (e) {
      return typeof fallback === 'function' ? fallback() : fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  }

  // 容量上限時でも安全に古い未ピン留め問題から整理して保存
  function writeSavedArraySafe(key, arr) {
    let list = arr.slice(0, MAX_SAVED_PROBLEMS);
    while (list.length >= 0) {
      if (writeJson(key, list)) return true;
      if (list.length <= 5) return false;
      // ピン留め以外の末尾（古いもの）を削る
      let cutIdx = -1;
      for (let i = list.length - 1; i >= 0; i--) {
        if (!list[i].pinned) { cutIdx = i; break; }
      }
      if (cutIdx >= 0) list.splice(cutIdx, 1);
      else list.pop();
    }
    return false;
  }

  
  // ===== 多様性ログ＆ローテーション管理 =====
  function getDiversityLog() {
    const raw = readJson(SKEYS.DIVERSITY_LOG, {});
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  }

  function getDiversityRotation() {
    const raw = readJson(SKEYS.DIVERSITY_ROT, {});
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  }

  function getNextRotationIndex(rotKey, length) {
    if (!length || length <= 0) return 0;
    const rot = getDiversityRotation();
    const cur = Number(rot[rotKey]) || 0;
    const idx = cur % length;
    rot[rotKey] = (cur + 1) % length;
    writeJson(SKEYS.DIVERSITY_ROT, rot);
    return idx;
  }

  function cleanList(arr, maxLen) {
    const out = [];
    const seen = new Set();
    (Array.isArray(arr) ? arr : []).forEach(v => {
      const s = String(v || '').replace(/\s+/g, ' ').trim();
      if (!s) return;
      const k = s.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      out.push(s.slice(0, 60));
    });
    return out.slice(0, maxLen || 20);
  }

  function recordDiversityEntry(part, entry) {
    const p = String(Number(part) || 5);
    if (!entry || typeof entry !== 'object') return;
    const log = getDiversityLog();
    const arr = Array.isArray(log[p]) ? log[p].slice() : [];
    const item = {
      topic: String(entry.topic || '').replace(/\s+/g, ' ').trim().slice(0, 60),
      pattern: String(entry.pattern || '').replace(/\s+/g, ' ').trim().slice(0, 60),
      trap: String(entry.trap || '').replace(/\s+/g, ' ').trim().slice(0, 60),
      answerWords: cleanList(entry.answerWords, 6),
      names: cleanList(entry.names, 6),
      at: Date.now()
    };
    if (!item.topic && !item.pattern && !item.answerWords.length && !item.names.length) return;
    arr.unshift(item);
    log[p] = arr.slice(0, MAX_DIVERSITY_PER_PART);
    writeJson(SKEYS.DIVERSITY_LOG, log);
  }

  function getDiversityNgList(part, limit) {
    const p = String(Number(part) || 5);
    const lim = Math.max(5, Math.min(30, Number(limit) || 20));
    const log = getDiversityLog();
    const partArr = Array.isArray(log[p]) ? log[p].slice(0, lim) : [];
    const topics = [];
    const patterns = [];
    const words = [];
    const names = [];
    partArr.forEach(it => {
      if (!it || typeof it !== 'object') return;
      if (it.topic) topics.push(it.topic);
      if (it.pattern) patterns.push(it.pattern);
      if (Array.isArray(it.answerWords)) words.push(...it.answerWords);
      if (Array.isArray(it.names)) names.push(...it.names);
    });
    return {
      topics: cleanList(topics, 12),
      patterns: cleanList(patterns, 10),
      words: cleanList(words, 18),
      names: cleanList(names, 14)
    };
  }

  function extractDiversityFromProblem(part, problemObj, fallbackSummary) {
    if (!problemObj || typeof problemObj !== 'object') return null;
    const p = Number(part) || 5;
    const seed = problemObj._diversitySeed || {};
    const answerWords = [];
    const names = [];
    let topic = seed.scenario || '';
    let pattern = seed.pattern || '';
    let trap = Array.isArray(seed.traps) ? seed.traps.join(' / ') : (seed.trap || '');

    if (p === 2) {
      if (problemObj.trapType) trap = problemObj.trapType;
      const ans = (problemObj.choices || []).find(c => String(c.letter || '').toUpperCase() === String(problemObj.answer || '').toUpperCase());
      if (ans && ans.textEn) answerWords.push(String(ans.textEn).slice(0, 40));
    } else if (p === 3) {
      if (problemObj.scenarioJa) topic = problemObj.scenarioJa;
      (problemObj.turns || []).forEach(t => { if (t && t.speaker && !/^(woman|man)$/i.test(t.speaker)) names.push(t.speaker); });
    } else if (p === 4) {
      if (problemObj.talkTypeJa) topic = problemObj.talkTypeJa;
    } else if (p === 5) {
      if (problemObj.categoryJa) pattern = problemObj.categoryJa;
      const ans = (problemObj.choices || []).find(c => String(c.letter || '').toUpperCase() === String(problemObj.answer || '').toUpperCase());
      if (ans && ans.textEn) answerWords.push(ans.textEn);
    } else if (p === 6) {
      if (problemObj.docType) topic = `${problemObj.docType}${seed.scenario ? ' / ' + seed.scenario : ''}`;
      (problemObj.blanks || []).forEach(b => {
        const ans = (b.choices || []).find(c => String(c.letter || '').toUpperCase() === String(b.answer || '').toUpperCase());
        if (ans && ans.textEn && ans.textEn.length <= 28) answerWords.push(ans.textEn);
      });
    } else if (p === 7) {
      if (problemObj.docTitle) topic = problemObj.docTitle;
      if (Array.isArray(problemObj.chatMessages)) {
        problemObj.chatMessages.forEach(m => { if (m && m.sender) names.push(m.sender); });
      }
    }

    const rawEn = [
      problemObj.questionEn,
      problemObj.completedSentenceEn,
      problemObj.docHeader,
      problemObj.docMeta,
      problemObj.bodyText,
      (problemObj.turns || []).map(t => t.textEn || '').join(' '),
      (problemObj.sentences || []).map(s => s.textEn || '').join(' ')
    ].filter(Boolean).join(' ');
    const honorificMatches = rawEn.match(/\b(?:Mr|Ms|Mrs|Dr)\.\s+[A-Z][a-z]+/g);
    if (honorificMatches) names.push(...honorificMatches);

    if (!topic && fallbackSummary) topic = String(fallbackSummary).slice(0, 50);

    return {
      topic,
      pattern,
      trap,
      answerWords: cleanList(answerWords, 5),
      names: cleanList(names, 5)
    };
  }

  function pickNonOverlapping(list, excludeSet, useRotationKey) {
    if (!Array.isArray(list) || !list.length) return '';
    const available = list.filter(x => !excludeSet.has(x));
    const pool = available.length ? available : list;
    if (useRotationKey) {
      const idx = getNextRotationIndex(useRotationKey, pool.length);
      return pool[idx];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function pickDiversitySeed(part, opts) {
    const p = Number(part) || 5;
    const o = opts || {};
    const ng = o.ngList || getDiversityNgList(p, 20);
    const excludeTopics = new Set([...(ng.topics || []), ...((o.excludeScenarios) || [])]);
    const excludePatterns = new Set([...(ng.patterns || []), ...((o.excludePatterns) || [])]);
    const excludeTraps = new Set(o.excludeTraps || []);

    const scenario = pickNonOverlapping(DIVERSITY_SCENARIOS, excludeTopics, null);
    const patterns = DIVERSITY_PATTERNS[p] || DIVERSITY_PATTERNS[5];
    const pattern = pickNonOverlapping(patterns, excludePatterns, `p${p}_pat`);

    const trapCount = Math.random() < 0.55 ? 2 : 1;
    const traps = [];
    const trapPool = DIVERSITY_TRAPS.filter(t => !excludeTraps.has(t));
    const sourceTraps = trapPool.length >= trapCount ? trapPool.slice() : DIVERSITY_TRAPS.slice();
    while (traps.length < trapCount && sourceTraps.length) {
      const idx = Math.floor(Math.random() * sourceTraps.length);
      traps.push(sourceTraps.splice(idx, 1)[0]);
    }

    return {
      part: p,
      scenario,
      pattern,
      traps,
      orgHint: DIVERSITY_ORG_HINTS[Math.floor(Math.random() * DIVERSITY_ORG_HINTS.length)],
      docStyle: p === 7 ? pattern.split('（')[0].trim() : '',
      ngList: ng
    };
  }

  function buildBatchSeeds(part, count, opts) {
    const n = Math.max(1, Math.min(5, Number(count) || 1));
    const ng = getDiversityNgList(part, 20);
    const usedScenarios = [];
    const usedPatterns = [];
    const usedTraps = [];
    const seeds = [];
    for (let i = 0; i < n; i++) {
      const s = pickDiversitySeed(part, Object.assign({}, opts, {
        ngList: ng,
        excludeScenarios: usedScenarios,
        excludePatterns: usedPatterns,
        excludeTraps: usedTraps
      }));
      usedScenarios.push(s.scenario);
      usedPatterns.push(s.pattern);
      usedTraps.push(...s.traps);
      seeds.push(s);
    }
    return seeds;
  }

  function formatDiversityPrompt(seed, opts) {
    if (!seed) return '';
    const o = opts || {};
    const lines = [
      '=== DIVERSITY CONSTRAINTS (MUST FOLLOW) ===',
      `- Scenario/Industry: ${seed.scenario}`,
      `- Question/Grammar/Style Pattern: ${seed.pattern}`,
      `- Distractor Trap Style: ${seed.traps.join(' / ')}`,
      `- Names & Organizations: ${seed.orgHint}`
    ];
    if (!o.omitNg && seed.ngList) {
      const ng = seed.ngList;
      const ngParts = [];
      if (ng.topics && ng.topics.length) ngParts.push(`Topics: ${ng.topics.slice(0, 10).join(', ')}`);
      if (ng.words && ng.words.length) ngParts.push(`Recent answer words: ${ng.words.slice(0, 12).join(', ')}`);
      if (ng.patterns && ng.patterns.length) ngParts.push(`Recent patterns: ${ng.patterns.slice(0, 6).join(', ')}`);
      if (ng.names && ng.names.length) ngParts.push(`Recent names: ${ng.names.slice(0, 10).join(', ')}`);
      if (ngParts.length) {
        lines.push(`- Avoid repeating (NG list from recent items): ${ngParts.join(' | ')}`);
      }
    }
    return lines.join('\n');
  }

  // 単語帳連携の「お題ずらし」（苦手語 約40% / ランダム 約60%、1問1〜2語まで）
  function mixTargetVocab(rawTargetVocab, maxCount) {
    const cap = Math.max(1, Math.min(3, Number(maxCount) || 2));
    const given = Array.isArray(rawTargetVocab)
      ? rawTargetVocab.filter(w => w && w.word).map(w => ({ word: String(w.word).trim(), isWeak: true }))
      : [];

    let globalWords = [];
    const candidates = [window.ALL_WORDS, window.WORDS, window.toeicWords, window.vocabList];
    for (let i = 0; i < candidates.length; i++) {
      if (Array.isArray(candidates[i]) && candidates[i].length > 10) {
        globalWords = candidates[i];
        break;
      }
    }

    const useWeak = Math.random() < 0.4;
    const picked = [];
    const seen = new Set();

    function addWord(wObj) {
      if (!wObj || !wObj.word) return;
      const k = String(wObj.word).toLowerCase().trim();
      if (!k || seen.has(k)) return;
      seen.add(k);
      picked.push({ word: String(wObj.word).trim() });
    }

    const pickRandomGlobal = () => {
      if (!globalWords.length) return null;
      const item = globalWords[Math.floor(Math.random() * globalWords.length)];
      if (!item) return null;
      return { word: item.word || item.en || item.term || '' };
    };

    const pickWeak = () => {
      if (!given.length) return null;
      return given[Math.floor(Math.random() * given.length)];
    };

    if (useWeak) {
      addWord(pickWeak());
    } else if (globalWords.length) {
      addWord(pickRandomGlobal());
    } else {
      addWord(pickWeak());
    }

    let tries = 0;
    while (picked.length < cap && tries < 6) {
      tries++;
      if (globalWords.length && Math.random() < 0.6) addWord(pickRandomGlobal());
      else addWord(pickWeak());
    }
    return picked;
  }

  function getSettings() {
    const saved = readJson(SKEYS.SETTINGS, {});
    return Object.assign({}, DEFAULT_SUITE_SETTINGS, saved);
  }

  function saveSettings(patch) {
    const next = Object.assign(getSettings(), patch);
    writeJson(SKEYS.SETTINGS, next);
    return next;
  }

  function getActiveModel() {
    const s = getSettings();
    const custom = String(s.customModel || '').trim();
    return custom || s.modelPreset || 'gemini-4-hydrogen';
  }

  function getStats() {
    const saved = readJson(SKEYS.STATS, DEFAULT_PART_STATS);
    const base = DEFAULT_PART_STATS();
    [2, 3, 4, 5, 6, 7].forEach(p => {
      if (saved[p]) {
        base[p] = {
          attempts: Number(saved[p].attempts) || 0,
          correct: Number(saved[p].correct) || 0
        };
      }
    });
    return base;
  }

  function getDiffStats() {
    const saved = readJson(SKEYS.DIFF_STATS, DEFAULT_DIFF_STATS);
    const base = DEFAULT_DIFF_STATS();
    SCORE_BANDS.forEach(b => {
      if (saved[b]) {
        base[b] = {
          attempts: Number(saved[b].attempts) || 0,
          correct: Number(saved[b].correct) || 0
        };
      }
    });
    return base;
  }

  function recordAttempt(part, correctCount, totalCount, meta) {
    const stats = getStats();
    const p = Number(part);
    const tot = Number(totalCount) || 0;
    const cor = Number(correctCount) || 0;
    if (stats[p]) {
      stats[p].attempts += tot;
      stats[p].correct += cor;
      writeJson(SKEYS.STATS, stats);
    }

    const actualBand = (meta && meta.actualScoreBand) || (meta && meta.scoreBand);
    if (actualBand && SCORE_BANDS.includes(actualBand)) {
      const ds = getDiffStats();
      ds[actualBand].attempts += tot;
      ds[actualBand].correct += cor;
      writeJson(SKEYS.DIFF_STATS, ds);
    }

    const hist = getHistory();
    hist.unshift({
      id: 'h_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      at: Date.now(),
      part: p,
      scoreBand: actualBand || getSettings().targetScore,
      correct: cor,
      total: tot,
      title: (meta && meta.title) || `Part ${p}`
    });
    writeJson(SKEYS.HISTORY, hist.slice(0, 300));
  }

  function getHistory() {
    const arr = readJson(SKEYS.HISTORY, []);
    return Array.isArray(arr) ? arr : [];
  }

  function getReviewQueue() {
    const arr = readJson(SKEYS.REVIEW, []);
    return Array.isArray(arr) ? arr : [];
  }

  function saveReviewQueue(arr) {
    writeSavedArraySafe(SKEYS.REVIEW, arr.slice(0, 150));
  }

  function enqueueReview(part, problemObj, summary) {
    const queue = getReviewQueue();
    const uid = problemObj._uid || ('q_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
    const existingIdx = queue.findIndex(item => item.id === uid);
    const now = Date.now();
    if (existingIdx >= 0) {
      const it = queue[existingIdx];
      it.missCount = (it.missCount || 1) + 1;
      it.stage = 0;
      it.nextDueAt = now + 10 * 60 * 1000;
      it.updatedAt = now;
    } else {
      queue.unshift({
        id: uid,
        part: Number(part),
        scoreBand: problemObj._actualScoreBand || problemObj._scoreBand || getSettings().targetScore,
        summary: summary || `Part ${part} 復習問題`,
        problem: problemObj,
        stage: 0,
        missCount: 1,
        nextDueAt: now + 10 * 60 * 1000,
        createdAt: now,
        updatedAt: now
      });
    }
    saveReviewQueue(queue);
  }

  // 忘却曲線ベース：正解ごとに復習間隔を延長（1日 → 3日 → 7日 → 14日 → キュー卒業）
  function markReviewResult(reviewId, isAllCorrect) {
    const queue = getReviewQueue();
    const idx = queue.findIndex(i => i.id === reviewId);
    if (idx < 0) return;
    const item = queue[idx];
    const intervalsHours = [24, 72, 168, 336];
    if (isAllCorrect) {
      item.stage = (item.stage || 0) + 1;
      if (item.stage > intervalsHours.length) {
        queue.splice(idx, 1);
      } else {
        const hrs = intervalsHours[item.stage - 1];
        item.nextDueAt = Date.now() + hrs * 3600 * 1000;
        item.updatedAt = Date.now();
      }
    } else {
      item.stage = 0;
      item.missCount = (item.missCount || 1) + 1;
      item.nextDueAt = Date.now() + 10 * 60 * 1000;
      item.updatedAt = Date.now();
    }
    saveReviewQueue(queue);
  }

  function removeReviewItem(reviewId) {
    const queue = getReviewQueue().filter(i => i.id !== reviewId);
    saveReviewQueue(queue);
  }

  function getDueReviewCount() {
    const now = Date.now();
    return getReviewQueue().filter(i => (i.nextDueAt || 0) <= now).length;
  }

  // ===== 全問保存アーカイブ（正解・不正解・一部正解すべて保存） =====
  function getSavedProblems() {
    const arr = readJson(SKEYS.SAVED_PROBLEMS, []);
    const list = Array.isArray(arr) ? arr.slice() : [];
    const seen = new Set(list.map(x => x.id));

    // 旧バージョンでreviewQueueのみに存在していた問題も自動統合
    const legacyQueue = getReviewQueue();
    let migrated = false;
    legacyQueue.forEach(q => {
      if (!q || !q.id || !q.problem || seen.has(q.id)) return;
      seen.add(q.id);
      list.push({
        id: q.id,
        part: Number(q.part) || 5,
        scoreBand: q.scoreBand || (q.problem && (q.problem._actualScoreBand || q.problem._scoreBand)) || '730',
        requestedMode: (q.problem && q.problem._requestedMode) || q.scoreBand || '730',
        correct: 0,
        total: 1,
        allCorrect: false,
        status: 'wrong',
        userPicks: {},
        summary: q.summary || `Part ${q.part} 問題`,
        summaryJa: (q.problem && (q.problem.translationJa || q.problem.scenarioJa || q.problem.questionJa || '')).slice(0, 80),
        problem: q.problem,
        pinned: false,
        solveCount: q.missCount || 1,
        missCount: q.missCount || 1,
        at: q.createdAt || Date.now(),
        lastSolvedAt: q.updatedAt || q.createdAt || Date.now()
      });
      migrated = true;
    });

    if (migrated) {
      list.sort((a, b) => (b.lastSolvedAt || b.at || 0) - (a.lastSolvedAt || a.at || 0));
      writeSavedArraySafe(SKEYS.SAVED_PROBLEMS, list);
    }
    return list;
  }

  function saveSolvedProblem({ part, problemObj, correct, total, userPicks, summary, summaryJa }) {
    if (!problemObj) return null;
    const list = getSavedProblems();
    const uid = problemObj._uid || ('p' + part + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
    problemObj._uid = uid;
    const now = Date.now();
    const cor = Number(correct) || 0;
    const tot = Math.max(1, Number(total) || 1);
    const allCorrect = cor === tot;
    const status = allCorrect ? 'correct' : (cor === 0 ? 'wrong' : 'partial');
    const actualBand = problemObj._actualScoreBand || problemObj._scoreBand || '730';
    const reqMode = problemObj._requestedMode || actualBand;

    const cleanSummaryJa = String(summaryJa || '').replace(/\s+/g, ' ').trim().slice(0, 90);
    const existingIdx = list.findIndex(item => item.id === uid);

    let savedRecord;
    if (existingIdx >= 0) {
      const prev = list[existingIdx];
      savedRecord = Object.assign({}, prev, {
        part: Number(part),
        scoreBand: actualBand,
        requestedMode: reqMode,
        correct: cor,
        total: tot,
        allCorrect,
        status,
        userPicks: Object.assign({}, userPicks || {}),
        summary: summary || prev.summary || `Part ${part} 問題`,
        summaryJa: cleanSummaryJa || prev.summaryJa || '',
        problem: problemObj,
        solveCount: (prev.solveCount || 1) + 1,
        missCount: (prev.missCount || 0) + (allCorrect ? 0 : 1),
        lastSolvedAt: now
      });
      list.splice(existingIdx, 1);
      list.unshift(savedRecord);
    } else {
      savedRecord = {
        id: uid,
        part: Number(part),
        scoreBand: actualBand,
        requestedMode: reqMode,
        correct: cor,
        total: tot,
        allCorrect,
        status,
        userPicks: Object.assign({}, userPicks || {}),
        summary: summary || `Part ${part} 問題`,
        summaryJa: cleanSummaryJa,
        problem: problemObj,
        pinned: false,
        solveCount: 1,
        missCount: allCorrect ? 0 : 1,
        at: now,
        lastSolvedAt: now
      };
      list.unshift(savedRecord);
    }

    writeSavedArraySafe(SKEYS.SAVED_PROBLEMS, list);

    // NGリスト（直近の出題履歴）にも自動記録
    if (!problemObj._recordedDiversity) {
      const divEntry = extractDiversityFromProblem(part, problemObj, summary);
      if (divEntry) {
        recordDiversityEntry(part, divEntry);
        problemObj._recordedDiversity = true;
      }
    }
    return savedRecord;
  }

  function getSavedProblemById(id) {
    return getSavedProblems().find(x => x.id === id) || null;
  }

  function togglePinSavedProblem(id) {
    const list = getSavedProblems();
    const item = list.find(x => x.id === id);
    if (!item) return false;
    item.pinned = !item.pinned;
    writeSavedArraySafe(SKEYS.SAVED_PROBLEMS, list);
    return item.pinned;
  }

  function removeSavedProblem(id) {
    const list = getSavedProblems().filter(x => x.id !== id);
    writeSavedArraySafe(SKEYS.SAVED_PROBLEMS, list);
    removeReviewItem(id);
  }

  function exportBackupJson() {
    const settingsCopy = getSettings();
    delete settingsCopy.apiKey;
    return JSON.stringify({
      schema: 'toeic_suite_p27_v1',
      version: 2,
      exportedAt: new Date().toISOString(),
      settings: settingsCopy,
      stats: getStats(),
      diffStats: getDiffStats(),
      history: getHistory(),
      reviewQueue: getReviewQueue(),
      savedProblems: getSavedProblems(),
      diversityLog: getDiversityLog()
    }, null, 2);
  }

  function importBackupJson(jsonText) {
    const data = JSON.parse(jsonText);
    if (!data || data.schema !== 'toeic_suite_p27_v1') {
      throw new Error('Part 2〜7用のバックアップJSONではありません');
    }
    if (data.settings) {
      const curKey = getSettings().apiKey;
      saveSettings(Object.assign({}, data.settings, { apiKey: curKey }));
    }
    if (data.stats) writeJson(SKEYS.STATS, data.stats);
    if (data.diffStats) writeJson(SKEYS.DIFF_STATS, data.diffStats);
    if (Array.isArray(data.history)) writeJson(SKEYS.HISTORY, data.history);
    if (Array.isArray(data.reviewQueue)) writeJson(SKEYS.REVIEW, data.reviewQueue);
    if (Array.isArray(data.savedProblems)) writeSavedArraySafe(SKEYS.SAVED_PROBLEMS, data.savedProblems);
    if (data.diversityLog && typeof data.diversityLog === 'object') writeJson(SKEYS.DIVERSITY_LOG, data.diversityLog);
    return {
      savedCount: Array.isArray(data.savedProblems) ? data.savedProblems.length : (Array.isArray(data.reviewQueue) ? data.reviewQueue.length : 0)
    };
  }

  // ===== 永続ストックキュー（アプリ再起動後も待ち時間0秒で開く用） =====
  function getPrefetchPool() {
    const raw = readJson(SKEYS.PREFETCH_POOL, {});
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  }

  function savePrefetchPool(poolObj) {
    if (!poolObj || typeof poolObj !== 'object') return false;
    // 全体の保存件数を抑えて既存データ領域を圧迫しないようにする
    const keys = Object.keys(poolObj);
    const cleaned = {};
    let total = 0;
    const flat = [];
    keys.forEach(k => {
      const arr = Array.isArray(poolObj[k]) ? poolObj[k].filter(Boolean).slice(0, 4) : [];
      if (arr.length) {
        cleaned[k] = arr;
        total += arr.length;
        arr.forEach((item, idx) => flat.push({ k, idx, ts: (item && item._cachedAt) || 0 }));
      }
    });

    if (total > 18) {
      flat.sort((a, b) => a.ts - b.ts);
      const dropCount = total - 18;
      const dropSet = new Set(flat.slice(0, dropCount).map(x => `${x.k}#${x.idx}`));
      Object.keys(cleaned).forEach(k => {
        cleaned[k] = cleaned[k].filter((_, idx) => !dropSet.has(`${k}#${idx}`));
        if (!cleaned[k].length) delete cleaned[k];
      });
    }

    if (writeJson(SKEYS.PREFETCH_POOL, cleaned)) return true;
    // 容量不足なら各キー最新1問だけにして再試行
    const slim = {};
    Object.keys(cleaned).forEach(k => {
      if (cleaned[k].length) slim[k] = [cleaned[k][0]];
    });
    return writeJson(SKEYS.PREFETCH_POOL, slim);
  }

  function clearPrefetchPool() {
    localStorage.removeItem(SKEYS.PREFETCH_POOL);
  }

  function resetAllData() {
    localStorage.removeItem(SKEYS.HISTORY);
    localStorage.removeItem(SKEYS.REVIEW);
    localStorage.removeItem(SKEYS.STATS);
    localStorage.removeItem(SKEYS.DIFF_STATS);
    localStorage.removeItem(SKEYS.SAVED_PROBLEMS);
    localStorage.removeItem(SKEYS.DIVERSITY_LOG);
    localStorage.removeItem(SKEYS.DIVERSITY_ROT);
  }

  return {
    SKEYS,
    SCORE_BANDS,
    DEFAULT_SUITE_SETTINGS,
    DIVERSITY_SCENARIOS,
    DIVERSITY_PATTERNS,
    DIVERSITY_TRAPS,
    getSettings,
    saveSettings,
    getActiveModel,
    getStats,
    getDiffStats,
    recordAttempt,
    getHistory,
    getReviewQueue,
    enqueueReview,
    markReviewResult,
    removeReviewItem,
    getDueReviewCount,
    getSavedProblems,
    saveSolvedProblem,
    getSavedProblemById,
    togglePinSavedProblem,
    removeSavedProblem,
    exportBackupJson,
    importBackupJson,
    getPrefetchPool,
    savePrefetchPool,
    clearPrefetchPool,
    getDiversityLog,
    getDiversityNgList,
    recordDiversityEntry,
    extractDiversityFromProblem,
    pickDiversitySeed,
    buildBatchSeeds,
    formatDiversityPrompt,
    mixTargetVocab,
    resetAllData
  };
})();
