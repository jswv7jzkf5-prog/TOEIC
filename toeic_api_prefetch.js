'use strict';

/* toeic_api_prefetch.js : Gemini REST API通信（構造化JSON・リトライ・単語辞書自動取得・追加質問）＋先読み生成 */

window.ToeicAPI = (() => {
  const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';

  const MODEL_PRESETS = [
    { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash（推奨・高速＆高コスパ）' },
    { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro（高精度・解説充実）' },
    { id: 'gemini-2.0-flash', label: 'gemini-2.0-flash（軽量・安定）' },
    { id: 'gemini-2.0-flash-lite', label: 'gemini-2.0-flash-lite（超軽量）' }
  ];

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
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
    if (status === 429) return 'APIの利用上限（レート制限）に達しました。少し待つか、軽量モデルへ切り替えてください。';
    return msg ? `APIエラー (${status}): ${msg}` : `通信エラーが発生しました (${status})`;
  }

  async function requestGemini({ contents, systemInstruction, expectJson = false, temperature = 0.8, maxOutputTokens, retries = 2 }) {
    const settings = ToeicStorage.getSettings();
    const apiKey = String(settings.apiKey || '').trim();
    if (!apiKey) {
      throw new Error('Gemini APIキーが未設定です。「設定」タブでAPIキーを入力してください。');
    }
    const model = ToeicStorage.getActiveModel();
    const url = `${BASE_URL}${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const payload = {
      contents,
      generationConfig: {
        temperature,
        maxOutputTokens: maxOutputTokens || (expectJson ? 5120 : 1200)
      }
    };
    if (systemInstruction) {
      payload.systemInstruction = { parts: [{ text: systemInstruction }] };
    }
    if (expectJson) {
      payload.generationConfig.responseMimeType = 'application/json';
    }

    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const err = new Error(formatApiError(res.status, data));
          err.status = res.status;
          if ((res.status === 429 || res.status >= 500) && attempt < retries) {
            lastErr = err;
            await sleep(900 * Math.pow(2, attempt));
            continue;
          }
          throw err;
        }
        const cand = data.candidates && data.candidates[0];
        const parts = cand && cand.content && cand.content.parts;
        const text = parts ? parts.map(p => p.text || '').join('') : '';
        if (!text) throw new Error('AIから空の応答が返りました。もう一度お試しください。');
        return expectJson ? extractJson(text) : text.trim();
      } catch (e) {
        lastErr = e;
        if (attempt < retries && (!e.status || e.status === 429 || e.status >= 500)) {
          await sleep(800 * Math.pow(2, attempt));
          continue;
        }
        throw e;
      }
    }
    throw lastErr || new Error('Gemini APIの呼び出しに失敗しました');
  }

  async function generateProblem(promptText, systemText) {
    const sys = systemText || 'You are an expert TOEIC test writer and Japanese English teacher. Return strictly valid JSON only, without markdown fences or extra commentary. Ensure every explanation and Japanese translation is clear, accurate, and beginner-friendly.';
    return requestGemini({
      systemInstruction: sys,
      contents: [{ role: 'user', parts: [{ text: promptText }] }],
      expectJson: true,
      temperature: 0.85,
      maxOutputTokens: 5120,
      retries: 2
    });
  }

  // 未登録単語をその場で単語帳登録するために意味・品詞・米音IPA・例文を自動取得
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
    return requestGemini({
      systemInstruction: 'You are a concise TOEIC English-Japanese lexicographer. Return valid JSON only.',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      expectJson: true,
      temperature: 0.2,
      maxOutputTokens: 600,
      retries: 1
    });
  }

  async function testConnection() {
    const t0 = performance.now();
    const res = await requestGemini({
      contents: [{ role: 'user', parts: [{ text: 'Reply with OK only.' }] }],
      expectJson: false,
      temperature: 0,
      maxOutputTokens: 20,
      retries: 0
    });
    const ms = Math.round(performance.now() - t0);
    return { ok: true, model: ToeicStorage.getActiveModel(), latencyMs: ms, reply: res };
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

    return requestGemini({
      systemInstruction: sys,
      contents,
      expectJson: false,
      temperature: 0.5,
      maxOutputTokens: 1200,
      retries: 1
    });
  }

  return {
    MODEL_PRESETS,
    generateProblem,
    lookupWordInfo,
    testConnection,
    askFollowUp
  };
})();

window.ToeicPrefetch = (() => {
  const cache = new Map();
  const inflight = new Map();
  const statusListeners = [];

  function makeKey(part, opts) {
    return `${part}|${opts.scoreBand}|${opts.weakVocabPriority ? 'w1' : 'w0'}`;
  }

  function notify() {
    statusListeners.forEach(fn => { try { fn(); } catch (e) {} });
  }

  function onStatusChange(fn) {
    statusListeners.push(fn);
  }

  function getStatus(part, opts) {
    const key = makeKey(part, opts);
    if (cache.has(key)) return 'ready';
    if (inflight.has(key)) return 'loading';
    return 'idle';
  }

  function clear() {
    cache.clear();
    inflight.clear();
    notify();
  }

  function warm(part, opts, generatorFn) {
    const s = ToeicStorage.getSettings();
    if (!String(s.apiKey || '').trim()) return;
    const key = makeKey(part, opts);
    if (cache.has(key) || inflight.has(key)) return;

    const p = Promise.resolve()
      .then(() => generatorFn(opts))
      .then(data => {
        inflight.delete(key);
        if (data) cache.set(key, data);
        notify();
        return data;
      })
      .catch(() => {
        inflight.delete(key);
        notify();
        return null;
      });

    inflight.set(key, p);
    notify();
  }

  async function take(part, opts, generatorFn) {
    const key = makeKey(part, opts);
    if (cache.has(key)) {
      const item = cache.get(key);
      cache.delete(key);
      notify();
      return item;
    }
    if (inflight.has(key)) {
      const item = await inflight.get(key);
      cache.delete(key);
      notify();
      if (item) return item;
    }
    return generatorFn(opts);
  }

  return { warm, take, getStatus, clear, onStatusChange };
})();
