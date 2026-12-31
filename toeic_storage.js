'use strict';

/* toeic_storage.js : Part 2〜7専用 localStorage管理・復習キュー（忘却曲線）・統計・JSON入出力 */

window.ToeicStorage = (() => {
  const PREFIX = 'toeic_suite_p27_v1_';
  const SKEYS = {
    SETTINGS: PREFIX + 'settings',
    HISTORY: PREFIX + 'history',
    REVIEW: PREFIX + 'review_queue',
    STATS: PREFIX + 'stats'
  };

  const DEFAULT_SUITE_SETTINGS = {
    apiKey: '',
    modelPreset: 'gemini-2.5-flash',
    customModel: '',
    ttsRate: 1.0,
    ttsAutoPlay: true,
    ttsVoiceDiversity: true,
    targetScore: '730',       // '500' | '600' | '730' | '860+'
    weakVocabPriority: true,
    sessionCount: 'infinite', // '1' | '3' | '5' | 'infinite'
    selectedPart: 5
  };

  const DEFAULT_PART_STATS = () => ({
    2: { attempts: 0, correct: 0 },
    3: { attempts: 0, correct: 0 },
    4: { attempts: 0, correct: 0 },
    5: { attempts: 0, correct: 0 },
    6: { attempts: 0, correct: 0 },
    7: { attempts: 0, correct: 0 }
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
    return custom || s.modelPreset || 'gemini-2.5-flash';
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

  function recordAttempt(part, correctCount, totalCount, meta) {
    const stats = getStats();
    const p = Number(part);
    if (stats[p]) {
      stats[p].attempts += Number(totalCount) || 0;
      stats[p].correct += Number(correctCount) || 0;
      writeJson(SKEYS.STATS, stats);
    }

    const hist = getHistory();
    hist.unshift({
      id: 'h_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      at: Date.now(),
      part: p,
      scoreBand: (meta && meta.scoreBand) || getSettings().targetScore,
      correct: Number(correctCount) || 0,
      total: Number(totalCount) || 0,
      title: (meta && meta.title) || `Part ${p}`
    });
    writeJson(SKEYS.HISTORY, hist.slice(0, 200));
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
    writeJson(SKEYS.REVIEW, arr.slice(0, 120));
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
        scoreBand: problemObj._scoreBand || getSettings().targetScore,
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

  // 忘却曲線ベース：正解ごとに復習間隔を延長（1日 → 3日 → 7日 → 14日 → 卒業）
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

  function exportBackupJson() {
    const settingsCopy = getSettings();
    delete settingsCopy.apiKey; // 安全のためAPIキーは書き出し対象外
    return JSON.stringify({
      schema: 'toeic_suite_p27_v1',
      exportedAt: new Date().toISOString(),
      settings: settingsCopy,
      stats: getStats(),
      history: getHistory(),
      reviewQueue: getReviewQueue()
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
    if (Array.isArray(data.history)) writeJson(SKEYS.HISTORY, data.history);
    if (Array.isArray(data.reviewQueue)) writeJson(SKEYS.REVIEW, data.reviewQueue);
    return true;
  }

  function resetAllData() {
    localStorage.removeItem(SKEYS.HISTORY);
    localStorage.removeItem(SKEYS.REVIEW);
    localStorage.removeItem(SKEYS.STATS);
  }

  return {
    SKEYS,
    DEFAULT_SUITE_SETTINGS,
    getSettings,
    saveSettings,
    getActiveModel,
    getStats,
    recordAttempt,
    getHistory,
    getReviewQueue,
    enqueueReview,
    markReviewResult,
    removeReviewItem,
    getDueReviewCount,
    exportBackupJson,
    importBackupJson,
    resetAllData
  };
})();
