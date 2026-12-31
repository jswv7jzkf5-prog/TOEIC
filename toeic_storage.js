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
    PREFETCH_POOL: PREFIX + 'prefetch_pool'
  };

  const MAX_SAVED_PROBLEMS = 300;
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
      savedProblems: getSavedProblems()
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
  }

  return {
    SKEYS,
    SCORE_BANDS,
    DEFAULT_SUITE_SETTINGS,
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
    resetAllData
  };
})();
