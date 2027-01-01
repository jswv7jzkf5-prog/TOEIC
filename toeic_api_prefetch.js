'use strict';

/* toeic_api_prefetch.js : Gemini 4 Hydrogen / Helium 最適化REST通信（thinkingLevel制御・maxOutputTokens無制限・temperature省略・タイムアウト）＋永続ストック＆自動先読み (v4) */

window.ToeicAPI = (() => {
  const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';

  const MODEL_PRESETS = [
    { id: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen（標準・無料枠あり／LOWで高速）' },
    { id: 'gemini-helium', label: 'gemini-helium（Hydrogen後継・MINIMAL対応で最速）' },
    { id: 'gemini-4-neon', label: 'gemini-4-neon（上位精度・解説充実）' },
    { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite（旧2.5 Flash移行先・軽量）' },
    { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite（旧モデル・継続提供中）' }
  ];

  const THINKING_PROFILES = [
    { id: 'auto', label: 'おまかせ(推奨)', desc: '接続/辞書/Part 2・5は LOW（HeliumはMINIMAL）、長文・チャットは MEDIUM で速度と質を両立' },
    { id: 'low', label: 'LOW（最速）', desc: '全パートを思考レベル LOW で生成（既定の HIGH より待ち時間と消費トークンを大幅削減）' },
    { id: 'medium', label: 'MEDIUM（バランス）', desc: 'Part 2〜7・チャットを MEDIUM で生成（ひっかけ・解説の精度重視）' },
    { id: 'high', label: 'HIGH（高精度）', desc: 'Gemini 4 既定の HIGH で丁寧に生成（やや遅め・難問や詳しい解説向き）' }
  ];

  // 非対応と判明したモデルの記憶（無駄な再試行を省く）
  const unsupportedThinkingModels = new Set();
  const unsupportedMinimalModels = new Set();

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  function detectModelFamily(model) {
    const m = String(model || '').toLowerCase();
    if (m.includes('gemini-helium')) return 'helium';
    if (m.includes('gemini-4')) return 'gemini4';
    if (m.includes('gemini-3')) return 'gemini3';
    if (m.includes('gemini-2.5-flash') && !m.includes('pro')) return 'gemini25_flash';
    if (m.includes('gemini-2.5-pro')) return 'gemini25_pro';
    return 'other';
  }

  function resolveThinkingConfig(model, taskType, profileOverride) {
    if (unsupportedThinkingModels.has(model)) return { config: null, label: '標準' };
    const family = detectModelFamily(model);
    const s = ToeicStorage.getSettings();
    const profile = profileOverride || s.thinkingProfile || (s.fastMode === false ? 'high' : 'auto');

    if (family === 'helium' || family === 'gemini4' || family === 'gemini3') {
      const canMinimal = family === 'helium' && !unsupportedMinimalModels.has(model);
      let level = 'MEDIUM';
      if (profile === 'low') {
        level = (canMinimal && (taskType === 'test' || taskType === 'dict')) ? 'MINIMAL' : 'LOW';
      } else if (profile === 'medium') {
        level = (taskType === 'test' || taskType === 'dict') ? 'LOW' : 'MEDIUM';
      } else if (profile === 'high') {
        level = (taskType === 'test') ? 'LOW' : 'HIGH';
      } else {
        // 'auto' : タスク別に最短レベルを自動選択（HydrogenはMINIMAL非対応→LOW、HeliumはMINIMAL対応）
        if (taskType === 'test' || taskType === 'dict') {
          level = canMinimal ? 'MINIMAL' : 'LOW';
        } else if (taskType === 'short_gen') {
          level = 'LOW';
        } else {
          level = 'MEDIUM';
        }
      }
      return { config: { thinkingLevel: level }, label: level };
    }

    if (family === 'gemini25_flash' && profile !== 'high') {
      return { config: { thinkingBudget: 0 }, label: 'Budget:0' };
    }
    return { config: null, label: '標準' };
  }

  function getTaskThinkingLabel(taskType) {
    const model = ToeicStorage.getActiveModel();
    return resolveThinkingConfig(model, taskType).label;
  }

  function extractJson(rawText) {
    let txt = String(rawText || '').trim();
    const fence = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) txt = fence[1].trim();
    const firstBrace = txt.indexOf('{');
    const lastBrace = txt.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      txt = txt.slice(firstBrace, lastBrace + 1);
    }
    return JSON.parse(txt);
  }

  function formatApiError(status, body) {
    const msg = (body && body.error && body.error.message) ? body.error.message : '';
    if (status === 400 && /API_KEY/i.test(msg)) return 'APIキーの形式が正しくありません。設定タブで確認してください。';
    if (status === 401 || status === 403) return 'APIキーが無効か権限がありません。Google AI Studioでキーを確認してください。';
    if (status === 404) return `選択中のモデル（${ToeicStorage.getActiveModel()}）が利用できません。設定タブで別のモデルへ切り替えてください。`;
    if (status === 429) return 'APIの利用上限（レート制限）に達しました。少し待つか、思考レベルを LOW に下げてください。';
    return msg ? `APIエラー (${status}): ${msg}` : `通信エラーが発生しました (${status})`;
  }

  async function requestGemini({ contents, systemInstruction, expectJson = false, temperature, taskType = 'short_gen', retries = 1, timeoutMs = 45000, signal }) {
    const settings = ToeicStorage.getSettings();
    const apiKey = String(settings.apiKey || '').trim();
    if (!apiKey) {
      throw new Error('Gemini APIキーが未設定です。「設定」タブでAPIキーを入力してください。');
    }
    const model = ToeicStorage.getActiveModel();
    const family = detectModelFamily(model);
    const isModernNoTemp = (family === 'gemini4' || family === 'helium' || family === 'gemini3');
    const url = `${BASE_URL}${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    let { config: thinkingCfg, label: thinkingLabel } = resolveThinkingConfig(model, taskType);
    let lastErr = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      const generationConfig = {};
      if (!isModernNoTemp && typeof temperature === 'number') {
        generationConfig.temperature = temperature;
      }
      // Gemini 4 / Helium では thinking トークンも maxOutputTokens に含まれるため、上限を絞らずサーバー既定を使う
      if (thinkingCfg) {
        generationConfig.thinkingConfig = thinkingCfg;
      }
      if (expectJson) {
        generationConfig.responseMimeType = 'application/json';
      }

      const payload = { contents, generationConfig };
      if (systemInstruction) {
        payload.systemInstruction = { parts: [{ text: systemInstruction }] };
      }

      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);

      const onExternalAbort = () => controller.abort();
      if (signal) {
        if (signal.aborted) {
          clearTimeout(timer);
          const abErr = new Error('キャンセルしました');
          abErr.name = 'AbortError';
          throw abErr;
        }
        signal.addEventListener('abort', onExternalAbort, { once: true });
      }

      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const rawMsg = (data && data.error && data.error.message) ? String(data.error.message) : '';
          // thinkingLevel: MINIMAL 非対応の 400 なら自動で LOW へ降格して即再試行
          if (res.status === 400 && thinkingCfg && thinkingCfg.thinkingLevel === 'MINIMAL' && /minimal|thinking|level|unsupported/i.test(rawMsg)) {
            unsupportedMinimalModels.add(model);
            thinkingCfg = { thinkingLevel: 'LOW' };
            thinkingLabel = 'LOW';
            attempt--;
            continue;
          }
          // thinkingConfig / thinkingBudget 非対応の 400 なら外して即再試行
          if (res.status === 400 && thinkingCfg && /thinking|unknown name|not supported|invalid json payload/i.test(rawMsg)) {
            unsupportedThinkingModels.add(model);
            thinkingCfg = null;
            thinkingLabel = '標準';
            attempt--;
            continue;
          }
          const err = new Error(formatApiError(res.status, data));
          err.status = res.status;
          if ((res.status === 429 || res.status >= 500) && attempt < retries) {
            lastErr = err;
            await sleep(res.status === 429 ? 2200 : (900 * Math.pow(2, attempt)));
            continue;
          }
          throw err;
        }

        const cand = data.candidates && data.candidates[0];
        const parts = cand && cand.content && cand.content.parts;
        const text = parts ? parts.map(p => p.text || '').join('') : '';
        const finishReason = (cand && cand.finishReason) || '';
        const thoughtsTokens = (data.usageMetadata && typeof data.usageMetadata.thoughtsTokenCount === 'number')
          ? data.usageMetadata.thoughtsTokenCount
          : null;

        if (!text) {
          if (finishReason === 'MAX_TOKENS') {
            throw new Error('思考トークンが上限に達し、回答本文が空になりました。設定で思考レベルを LOW にして再試行してください。');
          }
          if (data.promptFeedback && data.promptFeedback.blockReason) {
            throw new Error(`リクエストがブロックされました（${data.promptFeedback.blockReason}）。もう一度お試しください。`);
          }
          throw new Error('AIから空の応答が返りました。もう一度お試しください。');
        }

        const parsed = expectJson ? extractJson(text) : text.trim();
        return { value: parsed, thinkingLabel, thoughtsTokens, finishReason };
      } catch (e) {
        if (e && e.name === 'AbortError') {
          if (timedOut) {
            const te = new Error(`応答がタイムアウトしました（${Math.round(timeoutMs / 1000)}秒）。設定で思考レベルを LOW にするか、gemini-helium に切り替えて試してね。`);
            te.isTimeout = true;
            lastErr = te;
            throw te;
          }
          throw e;
        }
        lastErr = e;
        if (attempt < retries && (!e.status || e.status === 429 || e.status >= 500)) {
          await sleep(800 * Math.pow(2, attempt));
          continue;
        }
        throw e;
      } finally {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', onExternalAbort);
      }
    }
    throw lastErr || new Error('Gemini APIの呼び出しに失敗しました');
  }

  async function generateProblem(promptText, opts) {
    const o = typeof opts === 'string' ? { systemText: opts } : (opts || {});
    const sys = o.systemText || 'You are an expert TOEIC test writer and Japanese English teacher. Strictly follow any diversity constraints (scenario, question pattern, trap style, NG list, and varied names). Return strictly valid JSON only, without markdown fences or extra commentary. Keep every Japanese translation and explanation clear, accurate, and concise.';
    const res = await requestGemini({
      systemInstruction: sys,
      contents: [{ role: 'user', parts: [{ text: promptText }] }],
      expectJson: true,
      temperature: typeof o.temperature === 'number' ? o.temperature : 0.9,
      taskType: o.taskType || 'short_gen',
      retries: typeof o.retries === 'number' ? o.retries : 1,
      timeoutMs: o.timeoutMs || 45000,
      signal: o.signal
    });
    return res.value;
  }

  async function lookupWordInfo(rawWord, contextSentence) {
    const w = String(rawWord || '').trim();
    if (!w) throw new Error('単語を入力してください');
    const ctx = contextSentence ? `\nContext sentence where it appeared: "${String(contextSentence).slice(0, 260)}"` : '';
    const prompt = `Provide TOEIC Japanese dictionary entry info for the English word or phrase: "${w}".${ctx}
Return strictly this JSON schema:
{
  "lemma": "base dictionary form in lowercase (keep phrase if multi-word)",
  "meaning": "concise Japanese meaning prioritizing TOEIC/context usage (separate multiple senses with ；)",
  "pos": "動詞 / 名詞 / 形容詞 / 副詞・その他 のいずれか1つ",
  "phonetic": "General American IPA surrounded by slashes, e.g. /ˈskɛdʒuːl/",
  "example": "1 short natural TOEIC business English sentence using the lemma",
  "exampleJa": "natural Japanese translation of example"
}`;
    const res = await requestGemini({
      systemInstruction: 'You are a concise TOEIC English-Japanese lexicographer. Return valid JSON only.',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      expectJson: true,
      temperature: 0.2,
      taskType: 'dict',
      retries: 1,
      timeoutMs: 25000
    });
    return res.value;
  }

  async function testConnection() {
    const t0 = performance.now();
    const res = await requestGemini({
      contents: [{ role: 'user', parts: [{ text: 'Reply with OK only.' }] }],
      expectJson: false,
      temperature: 0,
      taskType: 'test',
      retries: 0,
      timeoutMs: 20000
    });
    const ms = Math.round(performance.now() - t0);
    return {
      ok: true,
      model: ToeicStorage.getActiveModel(),
      latencyMs: ms,
      reply: res.value,
      thinkingLabel: res.thinkingLabel,
      thoughtsTokens: res.thoughtsTokens
    };
  }

  async function askFollowUp(problemSummary, chatHistory, userQuestion) {
    const sys = [
      'あなたは親しみやすく分かりやすいTOEIC講師です。',
      '以下の出題内容と解説の文脈を踏まえて、学習者の追加質問に簡潔・的確に日本語で答えてください。',
      '重要英単語や例文は自然な英語で併記してください。',
      '--- 問題コンテキスト ---',
      problemSummary
    ].join('\n');

    const contents = (chatHistory || []).map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    }));
    contents.push({ role: 'user', parts: [{ text: userQuestion }] });

    const res = await requestGemini({
      systemInstruction: sys,
      contents,
      expectJson: false,
      temperature: 0.5,
      taskType: 'chat',
      retries: 1,
      timeoutMs: 35000
    });
    return res.value;
  }

  return {
    MODEL_PRESETS,
    THINKING_PROFILES,
    detectModelFamily,
    getTaskThinkingLabel,
    generateProblem,
    lookupWordInfo,
    testConnection,
    askFollowUp
  };
})();

window.ToeicPrefetch = (() => {
  let pool = ToeicStorage.getPrefetchPool();
  const inflight = new Map();
  const statusListeners = [];

  let autoRunning = false;
  let autoCancelled = false;
  let autoCurrentPart = null;
  let autoMessage = '';
  let autoCooldownUntil = 0;
  let activeSessionPart = null;
  let autoTimer = null;

  function makeKey(part, opts) {
    return `${part}|${opts.scoreBand}|${opts.weakVocabPriority ? 'w1' : 'w0'}`;
  }

  function notify() {
    statusListeners.forEach(fn => { try { fn(); } catch (e) {} });
  }

  function onStatusChange(fn) {
    statusListeners.push(fn);
  }

  function persist() {
    ToeicStorage.savePrefetchPool(pool);
  }

  function getStockList(key) {
    return Array.isArray(pool[key]) ? pool[key] : [];
  }

  function getStockCount(part, opts) {
    return getStockList(makeKey(part, opts)).length;
  }

  function getTotalStockCount(opts) {
    if (!opts) {
      return Object.values(pool).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0);
    }
    return [2, 3, 4, 5, 6, 7].reduce((sum, p) => sum + getStockCount(p, opts), 0);
  }

  function getStatus(part, opts) {
    const key = makeKey(part, opts);
    if (getStockList(key).length > 0) return 'ready';
    if (inflight.has(key)) return 'loading';
    return 'idle';
  }

  function isLoading(part, opts) {
    return inflight.has(makeKey(part, opts));
  }

  // バッチ取得・先読み結果にシードを紐づけ、重複を軽く回避しつつNG履歴にも反映
  function attachDiversityAndRecord(part, res, seeds) {
    const arr = (Array.isArray(res) ? res : [res]).filter(Boolean);
    const out = [];
    const seenTopics = new Set();
    arr.forEach((it, idx) => {
      const seed = (Array.isArray(seeds) && seeds[idx]) ? seeds[idx] : (it._diversitySeed || null);
      if (seed && !it._diversitySeed) it._diversitySeed = seed;
      const entry = ToeicStorage.extractDiversityFromProblem(part, it, '');
      const topicKey = entry && entry.topic ? entry.topic.toLowerCase() : '';
      if (topicKey && seenTopics.has(topicKey)) {
        if (arr.length > 1) return;
      }
      if (topicKey) seenTopics.add(topicKey);
      if (entry && !it._recordedDiversity) {
        ToeicStorage.recordDiversityEntry(part, entry);
        it._recordedDiversity = true;
      }
      out.push(it);
    });
    return out.length ? out : arr;
  }

  function pushItems(key, items) {
    const valid = (Array.isArray(items) ? items : [items]).filter(Boolean);
    if (!valid.length) return;
    const now = Date.now();
    const stamped = valid.map(it => Object.assign({}, it, { _cachedAt: it._cachedAt || now }));
    const cur = getStockList(key).slice();
    const existingIds = new Set(cur.map(x => x && x._uid).filter(Boolean));
    stamped.forEach(it => {
      if (!it._uid || !existingIds.has(it._uid)) {
        cur.push(it);
        if (it._uid) existingIds.add(it._uid);
      }
    });
    pool[key] = cur.slice(-4);
    persist();
  }

  function shiftItem(key) {
    const cur = getStockList(key);
    if (!cur.length) return null;
    const item = cur.shift();
    if (cur.length) pool[key] = cur;
    else delete pool[key];
    persist();
    return item;
  }

  function clear() {
    stopAutoStock();
    pool = {};
    inflight.clear();
    ToeicStorage.clearPrefetchPool();
    autoMessage = '';
    notify();
  }

  function setActiveSessionPart(partOrNull) {
    activeSessionPart = partOrNull ? Number(partOrNull) : null;
  }

  function warm(part, opts, generatorFn, options) {
    const s = ToeicStorage.getSettings();
    if (!String(s.apiKey || '').trim()) return null;
    const o = options || {};
    const targetCount = o.targetCount || 2;
    const key = makeKey(part, opts);
    const have = getStockList(key).length;
    if (have >= targetCount) return null;
    if (inflight.has(key)) return inflight.get(key);

    const need = targetCount - have;
    const canBatch = (Number(part) === 2 || Number(part) === 5) && need >= 2;
    const reqCount = canBatch ? Math.min(3, need) : 1;

    const existing = getStockList(key);
    const excludeScenarios = existing.map(x => x && x._diversitySeed && x._diversitySeed.scenario).filter(Boolean);
    const excludePatterns = existing.map(x => x && x._diversitySeed && x._diversitySeed.pattern).filter(Boolean);
    const seeds = ToeicStorage.buildBatchSeeds(Number(part), reqCount, { excludeScenarios, excludePatterns });
    const genOpts = Object.assign({}, opts, {
      diversitySeed: seeds[0],
      diversitySeeds: seeds
    });

    const p = Promise.resolve()
      .then(() => generatorFn(genOpts, {
        part: Number(part),
        count: reqCount,
        isBackground: true,
        retries: 0,
        diversitySeed: seeds[0],
        diversitySeeds: seeds
      }))
      .then(res => {
        inflight.delete(key);
        if (res) {
          const stamped = attachDiversityAndRecord(part, res, seeds);
          pushItems(key, stamped);
        }
        notify();
        return Array.isArray(res) ? res : (res ? [res] : []);
      })
      .catch(err => {
        inflight.delete(key);
        if (err && err.status === 429) {
          autoCooldownUntil = Date.now() + 20000;
        }
        notify();
        throw err;
      });

    inflight.set(key, p);
    notify();
    return p;
  }

  async function take(part, opts, generatorFn, options) {
    const o = options || {};
    const key = makeKey(part, opts);

    const cached = shiftItem(key);
    if (cached) {
      notify();
      return cached;
    }

    if (inflight.has(key)) {
      try {
        await inflight.get(key);
      } catch (e) {
        // 下のフォアグラウンド取得で明確なエラーを返す
      }
      const afterInflight = shiftItem(key);
      if (afterInflight) {
        notify();
        return afterInflight;
      }
    }

    const seed = ToeicStorage.pickDiversitySeed(Number(part));
    const genOpts = Object.assign({}, opts, { diversitySeed: seed, diversitySeeds: [seed] });
    const res = await generatorFn(genOpts, {
      part: Number(part),
      count: 1,
      isBackground: false,
      retries: 1,
      signal: o.signal,
      diversitySeed: seed,
      diversitySeeds: [seed]
    });
    const list = attachDiversityAndRecord(part, res, [seed]);
    if (!list.length) throw new Error('問題データを取得できませんでした');
    const first = list.shift();
    if (list.length) pushItems(key, list);
    notify();
    return first;
  }

  function getTargetsForMode(mode, selectedPart) {
    const sp = Number(selectedPart) || 5;
    if (mode === 'off') return [];
    if (mode === 'current_2') return [{ part: sp, target: 2 }];
    const others = [5, 2, 3, 4, 6, 7].filter(p => p !== sp);
    if (mode === 'all_2') {
      return [{ part: sp, target: 3 }, ...others.map(p => ({ part: p, target: 2 }))];
    }
    return [{ part: sp, target: 2 }, ...others.map(p => ({ part: p, target: 1 }))];
  }

  function sleepMs(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  function stopAutoStock() {
    autoCancelled = true;
    autoRunning = false;
    autoCurrentPart = null;
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    notify();
  }

  async function startAutoStock(opts, generatorFn, forceManual) {
    const s = ToeicStorage.getSettings();
    if (!String(s.apiKey || '').trim()) return;
    const mode = forceManual ? (s.autoPrefetchMode === 'off' ? 'all_1' : s.autoPrefetchMode) : s.autoPrefetchMode;
    if (mode === 'off') return;
    if (autoRunning) return;

    const targets = getTargetsForMode(mode, s.selectedPart);
    const hasMissing = targets.some(t => getStockCount(t.part, opts) < t.target);
    if (!hasMissing) {
      autoMessage = '全パート準備OK';
      notify();
      return;
    }

    autoRunning = true;
    autoCancelled = false;
    autoMessage = '裏側で作り置きを開始...';
    notify();

    try {
      for (let i = 0; i < targets.length; i++) {
        if (autoCancelled) break;
        if (activeSessionPart && targets[i].part !== activeSessionPart) {
          continue;
        }
        const { part, target } = targets[i];
        const curCount = getStockCount(part, opts);
        if (curCount >= target) continue;

        if (Date.now() < autoCooldownUntil) {
          const waitSec = Math.ceil((autoCooldownUntil - Date.now()) / 1000);
          autoMessage = `制限回避のため ${waitSec}秒待機中...`;
          notify();
          await sleepMs(Math.min(waitSec * 1000, 5000));
          i--;
          continue;
        }

        autoCurrentPart = part;
        autoMessage = `Part ${part} を作り置き中...`;
        notify();

        try {
          const p = warm(part, opts, generatorFn, { targetCount: target });
          if (p) await p;
        } catch (err) {
          if (err && err.status === 429) {
            autoMessage = 'API制限のため一時休止中（少し待って再開）';
            notify();
            break;
          }
          if (err && (err.status === 401 || err.status === 403 || err.status === 404)) {
            autoMessage = 'API設定を確認してください';
            notify();
            break;
          }
        }

        autoCurrentPart = null;
        if (!autoCancelled && i + 1 < targets.length) {
          await sleepMs(1600);
        }
      }
      if (!autoCancelled) {
        const remaining = getTargetsForMode(mode, s.selectedPart).some(t => getStockCount(t.part, opts) < t.target);
        if (!remaining) autoMessage = '全パート準備OK';
      }
    } finally {
      autoRunning = false;
      autoCurrentPart = null;
      notify();
    }
  }

  function scheduleAutoStock(opts, generatorFn, delayMs) {
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
      autoTimer = null;
      startAutoStock(opts, generatorFn, false);
    }, typeof delayMs === 'number' ? delayMs : 2200);
  }

  function reloadFromStorage() {
    stopAutoStock();
    inflight.clear();
    pool = ToeicStorage.getPrefetchPool();
    autoMessage = '';
    notify();
  }

  return {
    makeKey,
    getStockCount,
    getTotalStockCount,
    getStatus,
    isLoading,
    warm,
    take,
    clear,
    reloadFromStorage,
    setActiveSessionPart,
    startAutoStock,
    stopAutoStock,
    scheduleAutoStock,
    isAutoStockRunning: () => autoRunning,
    getAutoStockState: () => ({ running: autoRunning, currentPart: autoCurrentPart, message: autoMessage }),
    onStatusChange
  };
})();
