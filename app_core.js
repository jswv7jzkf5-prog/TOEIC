'use strict';

/* app_core.js : 定数・ストレージ・状態管理・単語読込・ユーティリティ */

/* =========================================================
   1. ストレージキー & デフォルト設定
   ========================================================= */
const BACKUP_SCHEMA_VERSION = 3;

const KEYS = {
  CUSTOM_WORDS: 'toeic_custom_words_v2',
  DELETED_IDS: 'toeic_deleted_ids_v2',
  SETTINGS: 'toeic_settings_v2',
  STATS: 'toeic_stats_v2',
  REVIEW: 'toeic_review_v2',
  BOOKMARKS: 'toeic_bookmarks_v2',
  MASTERED: 'toeic_mastered_v2',
  NOTES: 'toeic_notes_v2',
  HISTORY: 'toeic_history_v2',
  SESSION: 'toeic_session_v2',
  DAILY_LOG: 'toeic_daily_log_v2',
  PHONETICS: 'toeic_phonetics_v2'
};

const DEFAULT_SETTINGS = {
  mode: 'level',          // 'level' | 'range'
  levelKey: 'all',        // '0','1'... | 'all' | 'due' | 'review' | 'acquired' | 'slow' | 'bookmark'
  rangeStart: 1,
  rangeEnd: 100,
  posFilter: 'all',       // 'all' | 'verb' | 'noun' | 'adj' | 'other'
  excludeAcquired: true,
  requireInstantForAcquired: true,
  instantThresholdSec: 3, // 2 | 3 | 5
  excludeMastered: true,
  quizType: 'en2ja',      // 'en2ja' | 'ja2en' | 'random' | 'cloze' | 'listening' | 'writing'
  questionCount: '10',    // '5' | '10' | '20' | 'all'
  sortOrder: 'smart',     // 'smart' | 'random'
  autoSpeak: false,
  speechRate: 1.0,        // 0.8 | 1.0 | 1.2
  soundOn: true,
  smartMode: false,
  smartDelay: 500,        // 300 | 500 | 800 | 1200
  memoryMode: false,
  showChoiceId: true,
  showQuizEtymology: true,
  practiceMode: false,
  highContrast: false,
  theme: 'light',
  // 聞き流し設定
  audioJa: true,
  audioEx: false,
  audioShuffle: false,
  audioLoop: true,
  audioGap: 1000          // 500 | 1000 | 2000
};

// 例文穴埋め用：不規則動詞・不規則変化テーブル（110語以上）
const IRREGULAR_FORMS = {
  arise: ['arose', 'arisen', 'arising'],
  awake: ['awoke', 'awoken', 'awaked', 'awaking'],
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  bear: ['bore', 'borne', 'born', 'bearing'],
  beat: ['beat', 'beaten', 'beating'],
  become: ['became', 'become', 'becoming'],
  begin: ['began', 'begun', 'beginning'],
  bend: ['bent', 'bending'],
  bet: ['bet', 'betted', 'betting'],
  bid: ['bid', 'bade', 'bidden', 'bidding'],
  bind: ['bound', 'binding'],
  bite: ['bit', 'bitten', 'biting'],
  bleed: ['bled', 'bleeding'],
  blow: ['blew', 'blown', 'blowing'],
  break: ['broke', 'broken', 'breaking'],
  breed: ['bred', 'breeding'],
  bring: ['brought', 'bringing'],
  build: ['built', 'building'],
  burn: ['burnt', 'burned', 'burning'],
  burst: ['burst', 'bursting'],
  buy: ['bought', 'buying'],
  cast: ['cast', 'casting'],
  catch: ['caught', 'catching'],
  choose: ['chose', 'chosen', 'choosing'],
  cling: ['clung', 'clinging'],
  come: ['came', 'come', 'coming'],
  cost: ['cost', 'costing'],
  creep: ['crept', 'creeping'],
  cut: ['cut', 'cutting'],
  deal: ['dealt', 'dealing'],
  dig: ['dug', 'digging'],
  do: ['does', 'did', 'done', 'doing'],
  draw: ['drew', 'drawn', 'drawing'],
  dream: ['dreamt', 'dreamed', 'dreaming'],
  drink: ['drank', 'drunk', 'drinking'],
  drive: ['drove', 'driven', 'driving'],
  eat: ['ate', 'eaten', 'eating'],
  fall: ['fell', 'fallen', 'falling'],
  feed: ['fed', 'feeding'],
  feel: ['felt', 'feeling'],
  fight: ['fought', 'fighting'],
  find: ['found', 'finding'],
  flee: ['fled', 'fleeing'],
  fling: ['flung', 'flinging'],
  fly: ['flew', 'flown', 'flying', 'flies'],
  forbid: ['forbade', 'forbidden', 'forbidding'],
  forecast: ['forecast', 'forecasted', 'forecasting'],
  forget: ['forgot', 'forgotten', 'forgetting'],
  forgive: ['forgave', 'forgiven', 'forgiving'],
  freeze: ['froze', 'frozen', 'freezing'],
  get: ['got', 'gotten', 'getting'],
  give: ['gave', 'given', 'giving'],
  go: ['goes', 'went', 'gone', 'going'],
  grind: ['ground', 'grinding'],
  grow: ['grew', 'grown', 'growing'],
  hang: ['hung', 'hanged', 'hanging'],
  have: ['has', 'had', 'having'],
  hear: ['heard', 'hearing'],
  hide: ['hid', 'hidden', 'hiding'],
  hit: ['hit', 'hitting'],
  hold: ['held', 'holding'],
  hurt: ['hurt', 'hurting'],
  keep: ['kept', 'keeping'],
  kneel: ['knelt', 'kneeled', 'kneeling'],
  knit: ['knit', 'knitted', 'knitting'],
  know: ['knew', 'known', 'knowing'],
  lay: ['laid', 'laying'],
  lead: ['led', 'leading'],
  lean: ['leant', 'leaned', 'leaning'],
  leap: ['leapt', 'leaped', 'leaping'],
  learn: ['learnt', 'learned', 'learning'],
  leave: ['left', 'leaving'],
  lend: ['lent', 'lending'],
  let: ['let', 'letting'],
  lie: ['lay', 'lain', 'lied', 'lying'],
  light: ['lit', 'lighted', 'lighting'],
  lose: ['lost', 'losing'],
  make: ['made', 'making'],
  mean: ['meant', 'meaning'],
  meet: ['met', 'meeting'],
  mislead: ['misled', 'misleading'],
  misunderstand: ['misunderstood', 'misunderstanding'],
  overcome: ['overcame', 'overcome', 'overcoming'],
  overtake: ['overtook', 'overtaken', 'overtaking'],
  pay: ['paid', 'paying'],
  prove: ['proved', 'proven', 'proving'],
  put: ['put', 'putting'],
  quit: ['quit', 'quitted', 'quitting'],
  read: ['read', 'reading'],
  rid: ['rid', 'ridded', 'ridding'],
  ride: ['rode', 'ridden', 'riding'],
  ring: ['rang', 'rung', 'ringing'],
  rise: ['rose', 'risen', 'rising'],
  run: ['ran', 'run', 'running'],
  say: ['said', 'saying'],
  see: ['saw', 'seen', 'seeing'],
  seek: ['sought', 'seeking'],
  sell: ['sold', 'selling'],
  send: ['sent', 'sending'],
  set: ['set', 'setting'],
  shake: ['shook', 'shaken', 'shaking'],
  shed: ['shed', 'shedding'],
  shine: ['shone', 'shined', 'shining'],
  shoot: ['shot', 'shooting'],
  show: ['showed', 'shown', 'showing'],
  shrink: ['shrank', 'shrunk', 'shrinking'],
  shut: ['shut', 'shutting'],
  sing: ['sang', 'sung', 'singing'],
  sink: ['sank', 'sunk', 'sinking'],
  sit: ['sat', 'sitting'],
  sleep: ['slept', 'sleeping'],
  slide: ['slid', 'sliding'],
  speak: ['spoke', 'spoken', 'speaking'],
  spend: ['spent', 'spending'],
  spill: ['spilt', 'spilled', 'spilling'],
  spin: ['spun', 'spinning'],
  split: ['split', 'splitting'],
  spoil: ['spoilt', 'spoiled', 'spoiling'],
  spread: ['spread', 'spreading'],
  spring: ['sprang', 'sprung', 'springing'],
  stand: ['stood', 'standing'],
  steal: ['stole', 'stolen', 'stealing'],
  stick: ['stuck', 'sticking'],
  sting: ['stung', 'stinging'],
  strike: ['struck', 'stricken', 'striking'],
  string: ['strung', 'stringing'],
  strive: ['strove', 'striven', 'strived', 'striving'],
  swear: ['swore', 'sworn', 'swearing'],
  sweep: ['swept', 'sweeping'],
  swell: ['swelled', 'swollen', 'swelling'],
  swim: ['swam', 'swum', 'swimming'],
  swing: ['swung', 'swinging'],
  take: ['took', 'taken', 'taking'],
  teach: ['taught', 'teaching'],
  tear: ['tore', 'torn', 'tearing'],
  tell: ['told', 'telling'],
  think: ['thought', 'thinking'],
  throw: ['threw', 'thrown', 'throwing'],
  thrust: ['thrust', 'thrusting'],
  tread: ['trod', 'trodden', 'treading'],
  undergo: ['undergoes', 'underwent', 'undergone', 'undergoing'],
  underlie: ['underlay', 'underlain', 'underlying'],
  understand: ['understood', 'understanding'],
  undertake: ['undertook', 'undertaken', 'undertaking'],
  wake: ['woke', 'woken', 'waked', 'waking'],
  wear: ['wore', 'worn', 'wearing'],
  weave: ['wove', 'woven', 'weaved', 'weaving'],
  wed: ['wed', 'wedded', 'wedding'],
  weep: ['wept', 'weeping'],
  win: ['won', 'winning'],
  wind: ['wound', 'winding'],
  withdraw: ['withdrew', 'withdrawn', 'withdrawing'],
  withstand: ['withstood', 'withstanding'],
  write: ['wrote', 'written', 'writing']
};

/* =========================================================
   2. 安全な localStorage ヘルパー
   ========================================================= */
function storageGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (window.ToeicCloudSync && typeof window.ToeicCloudSync.notifyLocalChange === 'function') {
      window.ToeicCloudSync.notifyLocalChange(key);
    }
  } catch (e) {}
}

function storageRemove(key) {
  try {
    localStorage.removeItem(key);
    if (window.ToeicCloudSync && typeof window.ToeicCloudSync.notifyLocalChange === 'function') {
      window.ToeicCloudSync.notifyLocalChange(key);
    }
  } catch (e) {}
}

/* =========================================================
   3. アプリ状態
   ========================================================= */
let builtInWords = [];
let chunkCounts = [];   // 各チャンクファイルの読み込み語数
let customWords = [];   // ユーザー追加・編集・CSV追加単語
let deletedIds = [];    // ユーザーが削除した内蔵単語ID
let words = [];         // 結合・ソート済み全単語

let settings = Object.assign({}, DEFAULT_SETTINGS);
let stats = {};         // { [id]: { attempts, correct, lastAnsweredAt, streak } }
let reviewIds = [];     // number[]
let bookmarkedIds = []; // number[]
let masteredIds = [];   // number[]
let notes = {};         // { [id]: string }
let historyList = [];
let dailyLog = {};      // { "YYYY-MM-DD": number }
let phoneticCache = {}; // { [wordLower]: "/.../" }
const phoneticPending = new Map();
const phoneticNotFound = new Set();
let bulkPhoneticRunning = false;
let savedSession = null;

let vocabState = {
  search: '',
  level: 'all',
  pos: 'all',
  flag: 'all',
  sort: 'id-asc',
  limit: 50,
  hideAllMeanings: false,
  hiddenMeaningIds: new Set()
};
let pendingDeleteId = null;
let pendingBackupData = null;
let resultJumpReturn = null; // { active, scrollY, wordId, prevVocabState }

let quiz = null;
let smartTimer = null;

// フラッシュカード状態
let fc = null;

// 聞き流しプレイヤー状態
let audioPlayer = {
  list: [],
  index: 0,
  playing: false,
  step: 'idle', // 'idle' | 'word' | 'meaning' | 'example'
  timer: null,
  token: 0,
  label: '聞き流し'
};

/* =========================================================
   4. 単語データ読み込み・結合（words_01.js 〜 words_07.js）
   ========================================================= */
function rawToObj(arr) {
  if (!Array.isArray(arr) || arr.length < 3) return null;
  const id = Number(arr[0]);
  if (!id || isNaN(id)) return null;
  return {
    id,
    word: String(arr[1] || '').trim(),
    meaning: String(arr[2] || '').trim(),
    pos: String(arr[3] || '').trim(),
    example: String(arr[4] || '').trim(),
    exampleJa: String(arr[5] || '').trim(),
    phonetic: String(arr[6] || '').trim(),
    isCustom: false
  };
}

function loadBuiltInChunks() {
  const chunks = Array.isArray(window.VOCAB_CHUNKS) ? window.VOCAB_CHUNKS : [];
  const map = new Map();
  chunkCounts = [];
  chunks.forEach(chunk => {
    if (!Array.isArray(chunk)) return;
    let validInChunk = 0;
    chunk.forEach(item => {
      const obj = rawToObj(item);
      if (obj) {
        validInChunk++;
        if (!map.has(obj.id)) {
          map.set(obj.id, obj);
        }
      }
    });
    chunkCounts.push(validInChunk);
  });
  builtInWords = Array.from(map.values()).sort((a, b) => a.id - b.id);
}

function rebuildWordsList() {
  const delSet = new Set(deletedIds);
  const map = new Map();
  builtInWords.forEach(w => {
    if (!delSet.has(w.id)) map.set(w.id, w);
  });
  customWords.forEach(cw => {
    if (cw && typeof cw.id === 'number') {
      map.set(cw.id, Object.assign({}, cw, { isCustom: true }));
    }
  });
  words = Array.from(map.values()).sort((a, b) => a.id - b.id);
  if (typeof invalidateWordRelationCache === 'function') {
    invalidateWordRelationCache();
  }
}

function initData() {
  loadBuiltInChunks();

  const savedSet = storageGet(KEYS.SETTINGS, null);
  if (savedSet && typeof savedSet === 'object') {
    settings = Object.assign({}, DEFAULT_SETTINGS, savedSet);
  } else {
    settings = Object.assign({}, DEFAULT_SETTINGS);
  }

  const cWords = storageGet(KEYS.CUSTOM_WORDS, []);
  customWords = Array.isArray(cWords) ? cWords.filter(w => w && typeof w.id === 'number') : [];

  const dIds = storageGet(KEYS.DELETED_IDS, []);
  deletedIds = Array.isArray(dIds) ? dIds.map(Number).filter(n => !isNaN(n)) : [];

  const st = storageGet(KEYS.STATS, {});
  stats = (st && typeof st === 'object') ? st : {};

  const rev = storageGet(KEYS.REVIEW, []);
  reviewIds = Array.isArray(rev) ? rev.map(Number).filter(n => !isNaN(n)) : [];

  const bm = storageGet(KEYS.BOOKMARKS, []);
  bookmarkedIds = Array.isArray(bm) ? bm.map(Number).filter(n => !isNaN(n)) : [];

  const ms = storageGet(KEYS.MASTERED, []);
  masteredIds = Array.isArray(ms) ? ms.map(Number).filter(n => !isNaN(n)) : [];

  const nt = storageGet(KEYS.NOTES, {});
  notes = (nt && typeof nt === 'object') ? nt : {};

  const hs = storageGet(KEYS.HISTORY, []);
  historyList = Array.isArray(hs) ? hs : [];

  const dl = storageGet(KEYS.DAILY_LOG, {});
  dailyLog = (dl && typeof dl === 'object') ? dl : {};

  const ph = storageGet(KEYS.PHONETICS, {});
  phoneticCache = (ph && typeof ph === 'object') ? ph : {};

  const sess = storageGet(KEYS.SESSION, null);
  savedSession = (sess && Array.isArray(sess.questionIds) && sess.questionIds.length > 0) ? sess : null;

  rebuildWordsList();
}

window.reloadVocabAppFromStorage = function (opts) {
  const o = opts || {};
  if (o.resetActiveSession) {
    clearTimeout(smartTimer);
    smartTimer = null;
    if (typeof stopQuizTimer === 'function') stopQuizTimer();
    quiz = null;
    fc = null;
    resultJumpReturn = null;
    if (typeof stopAudioPlayer === 'function') stopAudioPlayer();
  }
  initData();
  if (typeof applyTheme === 'function') applyTheme();
  if (typeof renderHome === 'function') renderHome();
  const histView = document.getElementById('view-history');
  if (histView && histView.classList.contains('active') && typeof renderHistory === 'function') {
    renderHistory();
  }
  const vocabView = document.getElementById('view-vocab');
  if (vocabView && vocabView.classList.contains('active') && typeof renderVocab === 'function') {
    renderVocab();
  }
};

/* =========================================================
   5. ユーティリティ（品詞・同義語・忘却判定・穴埋め・日別ログ・音声・効果音）
   ========================================================= */
function normalizePos(posStr) {
  const s = String(posStr || '').trim().toLowerCase();
  if (/^(v\.?|vt\.?|vi\.?|verb|動|動詞)/.test(s) || s.includes('動詞')) return 'verb';
  if (/^(n\.?|noun|名|名詞)/.test(s) || s.includes('名詞')) return 'noun';
  if (/^(adj\.?|a\.?|adjective|形|形容詞)/.test(s) || s.includes('形容詞')) return 'adj';
  return 'other';
}

// 類義語判定：メモ化キャッシュ & 汎用除外語
const meaningParseCache = new Map();
const MEANING_STOPWORDS = new Set([
  'こと', 'もの', 'ある', 'なる', 'いる', 'する', 'ため', 'よう', 'ほう'
]);

// 意味パーツの表記ゆれ正規化（先頭助詞・末尾語尾の安全な除去）
function normalizeMeaningPart(str) {
  let s = String(str || '').replace(/[\s\u3000]+/g, '');
  if (!s) return '';

  // 先頭の波線・記号を除去
  s = s.replace(/^[〜～~…\.]+/, '');
  if (!s) return '';

  // 先頭の定型接頭語・助詞を除去（除去後に2文字以上残る場合のみ）
  const prefixRegex = /^(?:から|より|する|を|に|の|が|と|で|へ)/;
  let prev;
  do {
    prev = s;
    const m = s.match(prefixRegex);
    if (m && (s.length - m[0].length) >= 2) {
      s = s.slice(m[0].length);
    }
  } while (s !== prev);

  // 末尾の活用語尾・接尾語を長いものから順に除去（除去後に2文字以上残る場合のみ）
  const suffixes = ['している', 'である', '的な', '的に', 'した', 'する', '的', 'な', 'の'];
  do {
    prev = s;
    for (let i = 0; i < suffixes.length; i++) {
      const suf = suffixes[i];
      if (s.endsWith(suf) && (s.length - suf.length) >= 2) {
        s = s.slice(0, -suf.length);
        break;
      }
    }
  } while (s !== prev);

  if (!s || MEANING_STOPWORDS.has(s)) return '';
  return s;
}

function parseMeaning(meaningStr) {
  const raw = String(meaningStr || '');
  if (meaningParseCache.has(raw)) {
    return meaningParseCache.get(raw);
  }

  // ≒ / ＝ / = の後に続く類義英単語（カンマ区切り複数にも対応）を抽出
  const approxSet = new Set();
  const approxRegex = /[≒＝=]\s*([a-zA-Z][a-zA-Z\-']*(?:\s*,\s*[a-zA-Z][a-zA-Z\-']*)*)/g;
  let m;
  while ((m = approxRegex.exec(raw)) !== null) {
    m[1].split(',').forEach(token => {
      const w = token.trim().toLowerCase();
      if (w) approxSet.add(w);
    });
  }

  // 括弧書きおよび ≒/＝/= 以降を除去して意味パーツを分割・正規化
  const cleaned = raw
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/［[^］]*］/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[≒＝=][^；;、・\/]*/g, '');

  const partSet = new Set();
  cleaned.split(/[；;、,・\/]/).forEach(p => {
    const norm = normalizeMeaningPart(p);
    if (norm) partSet.add(norm);
  });

  const result = {
    parts: Array.from(partSet),
    approxWords: Array.from(approxSet)
  };
  meaningParseCache.set(raw, result);
  return result;
}

function isSynonymPair(w1, w2) {
  if (!w1 || !w2 || w1.id === w2.id) return false;
  const p1 = parseMeaning(w1.meaning);
  const p2 = parseMeaning(w2.meaning);
  const word1 = String(w1.word || '').trim().toLowerCase();
  const word2 = String(w2.word || '').trim().toLowerCase();

  // ≒ / ＝ / = で明示された類義英単語の相互一致
  if (p1.approxWords.includes(word2) || p2.approxWords.includes(word1)) return true;

  // 正規化済み意味パーツの1つ以上一致
  for (let i = 0; i < p1.parts.length; i++) {
    if (p2.parts.includes(p1.parts[i])) return true;
  }
  return false;
}

function getSynonymsForWord(targetWord) {
  return words.filter(w => isSynonymPair(targetWord, w));
}

function getWordStat(id) {
  const s = stats[id];
  if (!s) return { attempts: 0, correct: 0, lastAnsweredAt: 0, streak: 0 };
  return s;
}

function getInstantThresholdMs() {
  return (Number(settings.instantThresholdSec) || 3) * 1000;
}

function formatResponseSec(ms) {
  if (typeof ms !== 'number' || isNaN(ms)) return '';
  return `${(ms / 1000).toFixed(1)}秒`;
}

// 正解したものの基準時間より遅かった（悩んで正解）判定
function isSlowWord(wordId) {
  const s = getWordStat(wordId);
  if (s.correct <= 0 || s.streak <= 0 || reviewIds.includes(wordId)) return false;
  if (typeof s.lastResponseMs !== 'number') return false;
  return s.lastResponseMs > getInstantThresholdMs();
}

// 正解済み・直近正解かつ復習リスト外の自動「習得済み」判定
function isAcquiredWord(wordId) {
  const s = getWordStat(wordId);
  if (!(s.correct > 0 && s.streak > 0 && !reviewIds.includes(wordId))) return false;
  if (settings.requireInstantForAcquired && typeof s.lastResponseMs === 'number') {
    return s.lastResponseMs <= getInstantThresholdMs();
  }
  return true;
}

// 忘却曲線ベース：今日の復習（期限切れ）判定
function isDueForReview(wordId) {
  const s = getWordStat(wordId);
  if (s.attempts === 0) return false;
  if (s.streak === 0) return true;
  const elapsedMin = s.lastAnsweredAt ? (Date.now() - s.lastAnsweredAt) / 60000 : 999999;
  const rate = s.correct / s.attempts;
  if (rate < 0.5 && elapsedMin >= 5) return true;
  const intervals = [5, 15, 60, 360, 1440, 4320];
  const targetMin = intervals[Math.min(s.streak, intervals.length - 1)];
  return elapsedMin >= targetMin;
}

// 例文穴埋め（不規則変化・子音重複・e落ち・y変化・比較級/最上級対応）
function makeClozeSentence(example, word) {
  if (!example || !word) return null;
  const base = word.trim();
  if (!base) return null;
  const lower = base.toLowerCase();
  const formSet = new Set([base, lower]);

  // 不規則変化テーブル
  if (IRREGULAR_FORMS[lower]) {
    IRREGULAR_FORMS[lower].forEach(f => formSet.add(f));
  }

  // 基本規則変化
  formSet.add(lower + 's');
  formSet.add(lower + 'es');
  formSet.add(lower + 'ed');
  formSet.add(lower + 'ing');
  formSet.add(lower + 'er');
  formSet.add(lower + 'est');

  // e落ち
  if (lower.endsWith('e') && lower.length > 2) {
    const stem = lower.slice(0, -1);
    formSet.add(lower + 'd');
    formSet.add(lower + 'r');
    formSet.add(lower + 'st');
    formSet.add(stem + 'ing');
  }

  // y変化
  if (lower.endsWith('y') && lower.length > 2) {
    const stem = lower.slice(0, -1);
    formSet.add(stem + 'ies');
    formSet.add(stem + 'ied');
    formSet.add(stem + 'ier');
    formSet.add(stem + 'iest');
  }

  // 末尾子音重ね（例: stop->stopped, occur->occurred, commit->committed）
  const lastChar = lower.slice(-1);
  if (/^[bcdfghjklmnpqrstvwxz]$/.test(lastChar) && lower.length >= 3) {
    formSet.add(lower + lastChar + 'ed');
    formSet.add(lower + lastChar + 'ing');
    formSet.add(lower + lastChar + 'er');
    formSet.add(lower + lastChar + 'est');
  }

  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // 長い語形を先にマッチさせる
  const sortedForms = Array.from(formSet).sort((a, b) => b.length - a.length);
  const pattern = new RegExp('\\b(' + sortedForms.map(esc).join('|') + ')\\b', 'gi');
  if (!pattern.test(example)) return null;
  return example.replace(pattern, '(　　　)');
}

function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function recordDailyAnswer() {
  const key = formatDateKey(new Date());
  dailyLog[key] = (Number(dailyLog[key]) || 0) + 1;
  storageSet(KEYS.DAILY_LOG, dailyLog);
}

function formatStatShort(id) {
  const s = getWordStat(id);
  if (s.attempts === 0) return '初出題';
  return `${s.correct}/${s.attempts}正解`;
}

function formatDuration(sec) {
  const sTotal = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(sTotal / 60);
  const s = sTotal % 60;
  return `${m}分${String(s).padStart(2, '0')}秒`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, isStreak) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast' + (isStreak ? ' streak' : '');
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 2200);
}

// Web Speech API 英語発音（米音 en-US 優先選択）
function pickPreferredUsVoice(voices) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const preferredNames = [
    'Google US English', 'Samantha', 'Ava', 'Allison', 'Aaron', 'Nicky',
    'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Guy', 'Alex', 'Zoe', 'Evan'
  ];
  const usVoices = voices.filter(v => {
    const lang = String(v.lang || '').replace('_', '-').toLowerCase();
    return lang === 'en-us';
  });
  for (let i = 0; i < preferredNames.length; i++) {
    const pName = preferredNames[i].toLowerCase();
    const hit = usVoices.find(v => String(v.name || '').toLowerCase().includes(pName));
    if (hit) return hit;
  }
  if (usVoices.length > 0) return usVoices[0];
  // en-GB / en-AU / en-IE / en-IN を避け、他 en-CA 等を次点にする
  const nonUk = voices.find(v => {
    const lang = String(v.lang || '').replace('_', '-').toLowerCase();
    return lang.startsWith('en-') && !/^en-(gb|au|nz|ie|in|za|sg)/.test(lang);
  });
  return nonUk || voices.find(v => String(v.lang || '').toLowerCase().startsWith('en')) || null;
}

let speakEndFallbackTimer = null;
let speakInvocationSeq = 0;

function speakEnglish(text, notifyUnsupported, onEnd) {
  if (speakEndFallbackTimer) {
    clearTimeout(speakEndFallbackTimer);
    speakEndFallbackTimer = null;
  }
  const seq = ++speakInvocationSeq;
  let ended = false;
  const finishEnd = () => {
    if (ended) return;
    ended = true;
    if (speakEndFallbackTimer) {
      clearTimeout(speakEndFallbackTimer);
      speakEndFallbackTimer = null;
    }
    if (seq === speakInvocationSeq && typeof onEnd === 'function') {
      onEnd();
    }
  };

  if (!text) {
    finishEnd();
    return;
  }
  if (!('speechSynthesis' in window)) {
    if (notifyUnsupported) showToast('このブラウザは音声読み上げに非対応です');
    finishEnd();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    const rate = Number(settings.speechRate) || 1.0;
    utter.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const enVoice = pickPreferredUsVoice(voices);
    if (enVoice) utter.voice = enVoice;
    if (typeof onEnd === 'function') {
      utter.onend = finishEnd;
      utter.onerror = finishEnd;
      const estMs = Math.min(4800, Math.max(1400, Math.round((String(text).length * 145 + 650) / Math.max(0.6, rate))));
      speakEndFallbackTimer = setTimeout(finishEnd, estMs);
    }
    window.speechSynthesis.speak(utter);
  } catch (e) {
    if (notifyUnsupported) showToast('音声を再生できませんでした');
    finishEnd();
  }
}

function playPhoneticAudioUrl(url, fallbackText) {
  if (!url || !/^https?:\/\//i.test(url)) {
    speakEnglish(fallbackText, true);
    return;
  }
  try {
    const audio = new Audio(url);
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => speakEnglish(fallbackText, true));
    }
  } catch (e) {
    speakEnglish(fallbackText, true);
  }
}

// Web Audio API 効果音（iPhone Safari対策付き）
let audioCtx = null;
function ensureAudioContext() {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  } catch (e) {}
}

function playTone(freq, startOffset, duration, type, volume) {
  if (!audioCtx) return;
  try {
    const now = audioCtx.currentTime + startOffset;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume || 0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch (e) {}
}

function playSoundCorrect(streak) {
  if (!settings.soundOn) return;
  ensureAudioContext();
  const s = Number(streak) || 1;
  if (s >= 15) {
    // 15連続以上：上昇アルペジオ＋和音フィナーレ
    playTone(523.25, 0.00, 0.11, 'triangle', 0.14);
    playTone(659.25, 0.07, 0.11, 'triangle', 0.14);
    playTone(783.99, 0.14, 0.12, 'triangle', 0.15);
    playTone(1046.50, 0.21, 0.14, 'triangle', 0.16);
    playTone(1318.51, 0.29, 0.34, 'triangle', 0.17);
    playTone(1046.50, 0.29, 0.34, 'sine', 0.11);
    playTone(783.99, 0.29, 0.34, 'sine', 0.09);
  } else if (s >= 10) {
    // 10〜14連続：5音ファンファーレ
    playTone(523.25, 0.00, 0.10, 'triangle', 0.14);
    playTone(659.25, 0.07, 0.10, 'triangle', 0.14);
    playTone(783.99, 0.14, 0.12, 'triangle', 0.15);
    playTone(987.77, 0.21, 0.12, 'triangle', 0.15);
    playTone(1046.50, 0.29, 0.30, 'triangle', 0.17);
  } else if (s >= 5) {
    // 5〜9連続：4音ファンファーレ
    playTone(523.25, 0.00, 0.11, 'triangle', 0.14);
    playTone(659.25, 0.08, 0.11, 'triangle', 0.15);
    playTone(783.99, 0.16, 0.13, 'triangle', 0.16);
    playTone(1046.50, 0.24, 0.26, 'triangle', 0.17);
  } else if (s >= 3) {
    // 3〜4連続：軽快な3音アルペジオ
    playTone(523.25, 0.00, 0.10, 'sine', 0.14);
    playTone(659.25, 0.07, 0.11, 'sine', 0.14);
    playTone(783.99, 0.14, 0.18, 'sine', 0.15);
  } else {
    // 1〜2連続：基本の2音チャイム
    playTone(523.25, 0.00, 0.11, 'sine', 0.13);
    playTone(659.25, 0.08, 0.16, 'sine', 0.13);
  }
}

function playSoundWrong() {
  if (!settings.soundOn) return;
  ensureAudioContext();
  playTone(311.13, 0.00, 0.13, 'sine', 0.11);
  playTone(261.63, 0.10, 0.18, 'sine', 0.11);
}

/* =========================================================
   6. フラグ操作ヘルパー
   ========================================================= */
function toggleIdInArray(arr, id, storageKey) {
  const idx = arr.indexOf(id);
  let added = false;
  if (idx >= 0) {
    arr.splice(idx, 1);
  } else {
    arr.push(id);
    added = true;
  }
  storageSet(storageKey, arr);
  return added;
}

function saveWordNote(id, text) {
  const trimmed = String(text || '').trim();
  if (trimmed) notes[id] = trimmed;
  else delete notes[id];
  storageSet(KEYS.NOTES, notes);
}

/* =========================================================
   6-B. 発音記号（IPA）高精度エンジン（品詞照合・米音優先・複数ソース交差検証）
   ========================================================= */

// 1) 品詞を詳細に配列抽出（例: "名・動" -> ['noun', 'verb']）
function parsePosList(posStr) {
  const raw = String(posStr || '').trim();
  if (!raw) return [];
  const lower = raw.toLowerCase();
  const found = [];
  const add = (p) => { if (!found.includes(p)) found.push(p); };

  // 先にトークン分割して順序を尊重
  const tokens = lower.split(/[\/／・,、；;\s（）()\[\]［］]+/).filter(Boolean);
  tokens.forEach(t => {
    if (/^(?:vt|vi|v|verb|他動詞|自動詞|動詞|他動|自動|動|他|自)\.?$/.test(t) || t.includes('動詞')) add('verb');
    else if (/^(?:n|noun|名詞|可算|不可算|複数|名)\.?$/.test(t) || t.includes('名詞')) add('noun');
    else if (/^(?:adj|a|adjective|形容詞|形容|形)\.?$/.test(t) || t.includes('形容詞')) add('adj');
    else if (/^(?:adv|adverb|副詞|副)\.?$/.test(t) || t.includes('副詞')) add('adv');
    else if (/^(?:prep|preposition|前置詞|前)\.?$/.test(t) || t.includes('前置詞')) add('prep');
    else if (/^(?:conj|conjunction|接続詞|接)\.?$/.test(t) || t.includes('接続詞')) add('conj');
    else if (/^(?:pron|pronoun|代名詞|代)\.?$/.test(t) || t.includes('代名詞')) add('pron');
    else if (/^(?:interj|int|interjection|間投詞|感嘆詞|間)\.?$/.test(t)) add('interj');
  });

  if (found.length === 0) {
    const basic = normalizePos(raw);
    if (basic === 'verb' || basic === 'noun' || basic === 'adj') add(basic);
  }
  return found;
}

function getPrimaryPos(posStr) {
  const list = parsePosList(posStr);
  return list.length > 0 ? list[0] : '';
}

function normalizePhoneticKey(wordStr) {
  return String(wordStr || '')
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ');
}

function getPhoneticCacheKey(wordStr, posStr) {
  const wKey = normalizePhoneticKey(wordStr);
  const p = getPrimaryPos(posStr);
  return p ? `${wKey}|${p}` : wKey;
}

// 2) 内蔵 General American (US) IPA 辞書（品詞で発音が変わる同形異音語・TOEIC頻出の英米差・黙字語）
const CURATED_US_PHONETICS = {
  // 2音節の名詞/形容詞 vs 動詞 アクセント移動語
  'record|noun': '/ˈrɛkərd/',      'record|verb': '/rɪˈkɔːrd/',
  'present|noun': '/ˈprɛzənt/',    'present|adj': '/ˈprɛzənt/',    'present|verb': '/prɪˈzɛnt/',
  'contract|noun': '/ˈkɑːntrækt/', 'contract|verb': '/kənˈtrækt/',
  'increase|noun': '/ˈɪnkriːs/',   'increase|verb': '/ɪnˈkriːs/',
  'decrease|noun': '/ˈdiːkriːs/',  'decrease|verb': '/dɪˈkriːs/',
  'permit|noun': '/ˈpɜːrmɪt/',     'permit|verb': '/pərˈmɪt/',
  'refund|noun': '/ˈriːfʌnd/',     'refund|verb': '/rɪˈfʌnd/',
  'export|noun': '/ˈɛkspɔːrt/',    'export|verb': '/ɪkˈspɔːrt/',
  'import|noun': '/ˈɪmpɔːrt/',     'import|verb': '/ɪmˈpɔːrt/',
  'produce|noun': '/ˈproʊduːs/',   'produce|verb': '/prəˈduːs/',
  'progress|noun': '/ˈprɑːɡrəs/',  'progress|verb': '/prəˈɡrɛs/',
  'project|noun': '/ˈprɑːdʒɛkt/',  'project|verb': '/prəˈdʒɛkt/',
  'object|noun': '/ˈɑːbdʒɛkt/',    'object|verb': '/əbˈdʒɛkt/',
  'subject|noun': '/ˈsʌbdʒɛkt/',   'subject|adj': '/ˈsʌbdʒɛkt/',   'subject|verb': '/səbˈdʒɛkt/',
  'suspect|noun': '/ˈsʌspɛkt/',    'suspect|adj': '/ˈsʌspɛkt/',    'suspect|verb': '/səˈspɛkt/',
  'conduct|noun': '/ˈkɑːndʌkt/',   'conduct|verb': '/kənˈdʌkt/',
  'conflict|noun': '/ˈkɑːnflɪkt/', 'conflict|verb': '/kənˈflɪkt/',
  'content|noun': '/ˈkɑːntɛnt/',   'content|adj': '/kənˈtɛnt/',    'content|verb': '/kənˈtɛnt/',
  'contest|noun': '/ˈkɑːntɛst/',   'contest|verb': '/kənˈtɛst/',
  'convert|noun': '/ˈkɑːnvɜːrt/',  'convert|verb': '/kənˈvɜːrt/',
  'convict|noun': '/ˈkɑːnvɪkt/',   'convict|verb': '/kənˈvɪkt/',
  'defect|noun': '/ˈdiːfɛkt/',     'defect|verb': '/dɪˈfɛkt/',
  'desert|noun': '/ˈdɛzərt/',      'desert|verb': '/dɪˈzɜːrt/',
  'digest|noun': '/ˈdaɪdʒɛst/',    'digest|verb': '/daɪˈdʒɛst/',
  'escort|noun': '/ˈɛskɔːrt/',     'escort|verb': '/ɪˈskɔːrt/',
  'exploit|noun': '/ˈɛksplɔɪt/',   'exploit|verb': '/ɪkˈsplɔɪt/',
  'extract|noun': '/ˈɛkstrækt/',   'extract|verb': '/ɪkˈstrækt/',
  'frequent|adj': '/ˈfriːkwənt/',  'frequent|verb': '/frɪˈkwɛnt/',
  'imprint|noun': '/ˈɪmprɪnt/',    'imprint|verb': '/ɪmˈprɪnt/',
  'incline|noun': '/ˈɪnklaɪn/',    'incline|verb': '/ɪnˈklaɪn/',
  'insert|noun': '/ˈɪnsɜːrt/',     'insert|verb': '/ɪnˈsɜːrt/',
  'insult|noun': '/ˈɪnsʌlt/',      'insult|verb': '/ɪnˈsʌlt/',
  'intern|noun': '/ˈɪntɜːrn/',     'intern|verb': '/ɪnˈtɜːrn/',
  'perfect|adj': '/ˈpɜːrfɪkt/',    'perfect|verb': '/pərˈfɛkt/',
  'protest|noun': '/ˈproʊtɛst/',   'protest|verb': '/prəˈtɛst/',
  'rebel|noun': '/ˈrɛbəl/',        'rebel|verb': '/rɪˈbɛl/',
  'recess|noun': '/ˈriːsɛs/',      'recess|verb': '/rɪˈsɛs/',
  'refill|noun': '/ˈriːfɪl/',      'refill|verb': '/riːˈfɪl/',
  'refuse|noun': '/ˈrɛfjuːs/',     'refuse|verb': '/rɪˈfjuːz/',
  'reject|noun': '/ˈriːdʒɛkt/',    'reject|verb': '/rɪˈdʒɛkt/',
  'survey|noun': '/ˈsɜːrveɪ/',     'survey|verb': '/sərˈveɪ/',
  'torment|noun': '/ˈtɔːrmɛnt/',   'torment|verb': '/tɔːrˈmɛnt/',
  'transfer|noun': '/ˈtrænsfɜːr/', 'transfer|verb': '/trænsˈfɜːr/',
  'transport|noun': '/ˈtrænspɔːrt/', 'transport|verb': '/trænˈspɔːrt/',
  'accent|noun': '/ˈæksɛnt/',      'accent|verb': '/ækˈsɛnt/',
  'address|noun': '/ˈædrɛs/',      'address|verb': '/əˈdrɛs/',
  'affix|noun': '/ˈæfɪks/',        'affix|verb': '/əˈfɪks/',
  'annex|noun': '/ˈænɛks/',        'annex|verb': '/əˈnɛks/',
  'attribute|noun': '/ˈætrəbjuːt/', 'attribute|verb': '/əˈtrɪbjuːt/',
  'combat|noun': '/ˈkɑːmbæt/',     'combat|verb': '/kəmˈbæt/',
  'commune|noun': '/ˈkɑːmjuːn/',   'commune|verb': '/kəˈmjuːn/',
  'compound|noun': '/ˈkɑːmpaʊnd/', 'compound|adj': '/ˈkɑːmpaʊnd/', 'compound|verb': '/kəmˈpaʊnd/',
  'compress|noun': '/ˈkɑːmprɛs/',  'compress|verb': '/kəmˈprɛs/',
  'console|noun': '/ˈkɑːnsoʊl/',   'console|verb': '/kənˈsoʊl/',
  'converse|noun': '/ˈkɑːnvɜːrs/', 'converse|adj': '/kənˈvɜːrs/',  'converse|verb': '/kənˈvɜːrs/',
  'invalid|noun': '/ˈɪnvəlɪd/',    'invalid|adj': '/ɪnˈvælɪd/',
  'proceeds|noun': '/ˈproʊsiːdz/', 'proceed|verb': '/prəˈsiːd/',
  'upset|noun': '/ˈʌpsɛt/',        'upset|adj': '/ʌpˈsɛt/',       'upset|verb': '/ʌpˈsɛt/',

  // -ate 語尾の品詞別発音（名詞・形容詞 /-ət/ vs 動詞 /-eɪt/）
  'advocate|noun': '/ˈædvəkət/',       'advocate|verb': '/ˈædvəkeɪt/',
  'aggregate|noun': '/ˈæɡrɪɡət/',      'aggregate|adj': '/ˈæɡrɪɡət/',    'aggregate|verb': '/ˈæɡrɪɡeɪt/',
  'alternate|noun': '/ˈɔːltərnət/',    'alternate|adj': '/ˈɔːltərnət/',  'alternate|verb': '/ˈɔːltərneɪt/',
  'appropriate|adj': '/əˈproʊpriət/',  'appropriate|verb': '/əˈproʊprieɪt/',
  'approximate|adj': '/əˈprɑːksəmət/', 'approximate|verb': '/əˈprɑːksəmeɪt/',
  'articulate|adj': '/ɑːrˈtɪkjələt/',  'articulate|verb': '/ɑːrˈtɪkjəleɪt/',
  'associate|noun': '/əˈsoʊsiət/',     'associate|adj': '/əˈsoʊsiət/',   'associate|verb': '/əˈsoʊsieɪt/',
  'certificate|noun': '/sərˈtɪfɪkət/', 'certificate|verb': '/sərˈtɪfɪkeɪt/',
  'coordinate|noun': '/koʊˈɔːrdɪnət/', 'coordinate|verb': '/koʊˈɔːrdɪneɪt/',
  'delegate|noun': '/ˈdɛləɡət/',       'delegate|verb': '/ˈdɛləɡeɪt/',
  'deliberate|adj': '/dɪˈlɪbərət/',    'deliberate|verb': '/dɪˈlɪbəreɪt/',
  'duplicate|noun': '/ˈduːplɪkət/',    'duplicate|adj': '/ˈduːplɪkət/',  'duplicate|verb': '/ˈduːplɪkeɪt/',
  'elaborate|adj': '/ɪˈlæbərət/',      'elaborate|verb': '/ɪˈlæbəreɪt/',
  'estimate|noun': '/ˈɛstəmət/',       'estimate|verb': '/ˈɛstəmeɪt/',
  'graduate|noun': '/ˈɡrædʒuət/',      'graduate|verb': '/ˈɡrædʒueɪt/',
  'incorporate|adj': '/ɪnˈkɔːrpərət/', 'incorporate|verb': '/ɪnˈkɔːrpəreɪt/',
  'initiate|noun': '/ɪˈnɪʃiət/',       'initiate|verb': '/ɪˈnɪʃieɪt/',
  'intimate|adj': '/ˈɪntɪmət/',        'intimate|verb': '/ˈɪntɪmeɪt/',
  'moderate|adj': '/ˈmɑːdərət/',       'moderate|verb': '/ˈmɑːdəreɪt/',
  'separate|adj': '/ˈsɛprət/',         'separate|verb': '/ˈsɛpəreɪt/',
  'subordinate|noun': '/səˈbɔːrdənət/', 'subordinate|adj': '/səˈbɔːrdənət/', 'subordinate|verb': '/səˈbɔːrdəneɪt/',
  'syndicate|noun': '/ˈsɪndɪkət/',     'syndicate|verb': '/ˈsɪndɪkeɪt/',

  // 子音有声/無声・母音変化の同形異音語
  'abuse|noun': '/əˈbjuːs/',      'abuse|verb': '/əˈbjuːz/',
  'close|adj': '/kloʊs/',         'close|adv': '/kloʊs/',        'close|verb': '/kloʊz/',
  'excuse|noun': '/ɪkˈskjuːs/',   'excuse|verb': '/ɪkˈskjuːz/',
  'house|noun': '/haʊs/',         'house|verb': '/haʊz/',
  'live|adj': '/laɪv/',           'live|adv': '/laɪv/',          'live|verb': '/lɪv/',
  'minute|noun': '/ˈmɪnɪt/',      'minute|adj': '/maɪˈnuːt/',
  'resume|noun': '/ˈrɛzəmeɪ/',    'resume|verb': '/rɪˈzuːm/',
  'résumé|noun': '/ˈrɛzəmeɪ/',    'résumé|*': '/ˈrɛzəmeɪ/',
  'use|noun': '/juːs/',           'use|verb': '/juːz/',
  'wind|noun': '/wɪnd/',          'wind|verb': '/waɪnd/',

  // TOEIC頻出：英米差が大きく API が UK を返しやすい語・黙字/外来語トラップ
  'schedule|*': '/ˈskɛdʒuːl/',
  'advertisement|*': '/ˌædvərˈtaɪzmənt/',
  'clerk|*': '/klɜːrk/',
  'brochure|*': '/broʊˈʃʊr/',
  'itinerary|*': '/aɪˈtɪnəˌrɛri/',
  'reimburse|*': '/ˌriːɪmˈbɜːrs/',
  'liaison|*': '/ˈliːəˌzɑːn/',
  'entrepreneur|*': '/ˌɑːntrəprəˈnɜːr/',
  'colleague|*': '/ˈkɑːliːɡ/',
  'thorough|*': '/ˈθɜːroʊ/',
  'laboratory|*': '/ˈlæbrətɔːri/',
  'controversy|*': '/ˈkɑːntrəˌvɜːrsi/',
  'inventory|*': '/ˈɪnvəntɔːri/',
  'category|*': '/ˈkætəɡɔːri/',
  'secretary|*': '/ˈsɛkrətɛri/',
  'temporary|*': '/ˈtɛmpərɛri/',
  'mandatory|*': '/ˈmændətɔːri/',
  'garage|*': '/ɡəˈrɑːʒ/',
  'privacy|*': '/ˈpraɪvəsi/',
  'leisure|*': '/ˈliːʒər/',
  'mobile|*': '/ˈmoʊbəl/',
  'fragile|*': '/ˈfrædʒəl/',
  'depot|*': '/ˈdiːpoʊ/',
  'vitamin|*': '/ˈvaɪtəmɪn/',
  'process|*': '/ˈprɑːsɛs/',
  'debris|*': '/dəˈbriː/',
  'corps|*': '/kɔːr/',
  'buffet|*': '/bəˈfeɪ/',
  'rapport|*': '/ræˈpɔːr/',
  'subtle|*': '/ˈsʌtəl/',
  'debt|*': '/dɛt/',
  'doubt|*': '/daʊt/',
  'plumber|*': '/ˈplʌmər/',
  'mortgage|*': '/ˈmɔːrɡɪdʒ/',
  'ballet|*': '/bæˈleɪ/',
  'chauffeur|*': '/ˈʃoʊfər/',
  'cuisine|*': '/kwɪˈziːn/',
  'niche|*': '/niːʃ/',
  'genre|*': '/ˈʒɑːnrə/',
  'suite|*': '/swiːt/',
  'salmon|*': '/ˈsæmən/',
  'heir|*': '/ɛr/',
  'vehicle|*': '/ˈviːɪkəl/',
  'exhibit|*': '/ɪɡˈzɪbɪt/',
  'exhaust|*': '/ɪɡˈzɔːst/',
  'receipt|*': '/rɪˈsiːt/',
  'aisle|*': '/aɪl/',
  'campaign|*': '/kæmˈpeɪn/',
  'resign|*': '/rɪˈzaɪn/',
  'foreign|*': '/ˈfɔːrən/',
  'island|*': '/ˈaɪlənd/',
  'facade|*': '/fəˈsɑːd/',
  'gauge|*': '/ɡeɪdʒ/',
  'cache|*': '/kæʃ/',
  'yacht|*': '/jɑːt/',
  'queue|*': '/kjuː/',
  'bouquet|*': '/buːˈkeɪ/',
  'coup|*': '/kuː/',
  'chassis|*': '/ˈʃæsi/',
  'wednesday|*': '/ˈwɛnzdeɪ/'
};

function resolveCuratedPhonetic(wordStr, posStr, meaningStr) {
  const wKey = normalizePhoneticKey(wordStr).replace(/\([^)]*\)/g, '').split('/')[0].trim();
  if (!wKey) return null;
  const posList = parsePosList(posStr);
  const pPos = posList[0] || '';
  const mean = String(meaningStr || '');

  // 意味で判別が必要な同形異音語（同品詞で複数発音がある語）
  if (wKey === 'lead') {
    if (mean.includes('鉛')) return { ipa: '/lɛd/', pos: 'noun', note: '意味照合（鉛）' };
    if (mean) return { ipa: '/liːd/', pos: pPos || 'verb', note: '意味照合（導く/先導）' };
  }
  if (wKey === 'tear') {
    if (mean.includes('涙')) return { ipa: '/tɪr/', pos: 'noun', note: '意味照合（涙）' };
    if (pPos === 'verb' || /破|裂|引きちぎ/.test(mean)) return { ipa: '/tɛr/', pos: pPos || 'verb', note: '意味照合（破る/裂く）' };
  }
  if (wKey === 'bow') {
    if (/お辞儀|おじぎ|頭を下げ|会釈/.test(mean)) return { ipa: '/baʊ/', pos: pPos || 'verb', note: '意味照合（お辞儀）' };
    if (/弓|リボン|蝶結/.test(mean)) return { ipa: '/boʊ/', pos: 'noun', note: '意味照合（弓/リボン）' };
  }
  if (wKey === 'row') {
    if (/口論|言い争|喧嘩/.test(mean)) return { ipa: '/raʊ/', pos: 'noun', note: '意味照合（口論）' };
    if (/列|並び|漕|こぐ/.test(mean)) return { ipa: '/roʊ/', pos: pPos || 'noun', note: '意味照合（列/漕ぐ）' };
  }
  if (wKey === 'minute') {
    if (/微細|極小|詳細|精密|微小/.test(mean)) return { ipa: '/maɪˈnuːt/', pos: 'adj', note: '意味照合（微細な）' };
    if (/分|瞬間|議事録/.test(mean)) return { ipa: '/ˈmɪnɪt/', pos: 'noun', note: '意味照合（分/議事録）' };
  }
  if (wKey === 'resume' || wKey === 'résumé') {
    if (/履歴書|経歴書|レジュメ/.test(mean)) return { ipa: '/ˈrɛzəmeɪ/', pos: 'noun', note: '意味照合（履歴書）' };
    if (/再開|取り戻|戻る/.test(mean)) return { ipa: '/rɪˈzuːm/', pos: 'verb', note: '意味照合（再開する）' };
  }
  if (wKey === 'wind') {
    if (/巻|ゼンマイ|曲がりくね/.test(mean)) return { ipa: '/waɪnd/', pos: 'verb', note: '意味照合（巻く）' };
    if (/風|息/.test(mean)) return { ipa: '/wɪnd/', pos: 'noun', note: '意味照合（風）' };
  }
  if (wKey === 'desert') {
    if (/砂漠|荒野/.test(mean)) return { ipa: '/ˈdɛzərt/', pos: 'noun', note: '意味照合（砂漠）' };
    if (/見捨てる|放棄|脱走/.test(mean)) return { ipa: '/dɪˈzɜːrt/', pos: 'verb', note: '意味照合（見捨てる）' };
  }
  if (wKey === 'content') {
    if (/満足|甘んじ/.test(mean)) return { ipa: '/kənˈtɛnt/', pos: 'adj', note: '意味照合（満足して）' };
    if (/内容|中身|容量|コンテンツ/.test(mean)) return { ipa: '/ˈkɑːntɛnt/', pos: 'noun', note: '意味照合（内容）' };
  }
  if (wKey === 'object') {
    if (/反対|異議|抗議/.test(mean)) return { ipa: '/əbˈdʒɛkt/', pos: 'verb', note: '意味照合（反対する）' };
    if (/物体|対象|目的|品物/.test(mean)) return { ipa: '/ˈɑːbdʒɛkt/', pos: 'noun', note: '意味照合（物体/対象）' };
  }
  if (wKey === 'present') {
    if (/提示|提出|贈|発表|披露|紹介/.test(mean) && pPos === 'verb') return { ipa: '/prɪˈzɛnt/', pos: 'verb', note: '意味照合（動詞）' };
    if (/現在|出席|贈り物|プレゼント/.test(mean) && (pPos === 'noun' || pPos === 'adj')) return { ipa: '/ˈprɛzənt/', pos: pPos, note: '意味照合（名詞/形容詞）' };
  }
  if (wKey === 'read') {
    if (/読んだ|既読/.test(mean)) return { ipa: '/rɛd/', pos: 'verb', note: '意味照合（過去/過去分詞）' };
  }

  // 品詞一致で検索
  for (let i = 0; i < posList.length; i++) {
    const k = `${wKey}|${posList[i]}`;
    if (CURATED_US_PHONETICS[k]) {
      return { ipa: CURATED_US_PHONETICS[k], pos: posList[i], note: `内蔵US辞書（品詞:${posList[i]}一致）` };
    }
  }
  // 品詞不問エントリ
  const starKey = `${wKey}|*`;
  if (CURATED_US_PHONETICS[starKey]) {
    return { ipa: CURATED_US_PHONETICS[starKey], pos: pPos, note: '内蔵US辞書（米音基準）' };
  }
  return null;
}

// 3) 2音節ストレス移動語かどうか（APIスコア補正用）
const STRESS_SHIFT_WORDS = new Set([
  'record', 'present', 'contract', 'increase', 'decrease', 'permit', 'refund',
  'export', 'import', 'produce', 'progress', 'project', 'object', 'subject',
  'suspect', 'conduct', 'conflict', 'content', 'contest', 'convert', 'convict',
  'defect', 'desert', 'digest', 'discount', 'escort', 'exploit', 'extract',
  'frequent', 'imprint', 'incline', 'insert', 'insult', 'intern', 'perfect',
  'protest', 'rebel', 'recess', 'refill', 'refuse', 'reject', 'relay', 'segment',
  'survey', 'torment', 'transfer', 'transport', 'update', 'upgrade', 'upset',
  'accent', 'address', 'affix', 'annex', 'attribute', 'combat', 'commune',
  'compound', 'compress', 'console', 'converse', 'invalid'
]);

// 4) IPA 表記ゆれの正規化（標準米音 r / ər / ɜːr / oʊ 表記へ統一）
function normalizeIpaDisplay(rawIpa) {
  let s = String(rawIpa || '').trim();
  if (!s) return '';
  // 外枠の /.../ または [...] を一時除去
  s = s.replace(/^[\[\(\/]+|[\]\)\/]+$/g, '').trim();
  if (!s) return '';
  s = s
    .replace(/\u0361|\u035c/g, '') // tie bar 除去 (t͡ʃ -> tʃ)
    .replace(/:/g, 'ː')
    .replace(/[ɹɻ]/g, 'r')
    .replace(/ɝː/g, 'ɜːr')
    .replace(/ɝ/g, 'ɜːr')
    .replace(/ɚ/g, 'ər')
    .replace(/g/g, 'ɡ')
    .replace(/ˈ\./g, 'ˈ')
    .replace(/ˌ\./g, 'ˌ')
    .replace(/\s+/g, ' ')
    .trim();
  // 不要な長音前の重複 r を抑制
  s = s.replace(/ɜːrː/g, 'ɜːr').replace(/ərr/g, 'ər');
  return '/' + s + '/';
}

function isValidIpaText(raw) {
  const s = String(raw || '').trim();
  if (!s || s.length < 2 || s.length > 90) return false;
  if (/https?:|www\.|[<>]/.test(s)) return false;
  if (!/^[\/\[].+[\/\]]$/.test(s)) return false;
  const inner = s.slice(1, -1).trim();
  return /[a-zA-Zɑæɔəɛɜɪʊʌθðʃʒŋɡɹɚɝː]/.test(inner);
}

function isUkLikelyIpa(ipa) {
  const s = String(ipa || '');
  return /[ɒ]/.test(s) || /əʊ/.test(s) || /ɜː(?!r)/.test(s) || /ɪə(?!r)/.test(s) || /eə(?!r)/.test(s) || /ʊə(?!r)/.test(s);
}

function isUsLikelyIpa(ipa) {
  const s = String(ipa || '');
  return /[ɹɻɚɝ]/.test(s) || /oʊ/.test(s) || /[ɑɔɜəɛɪʊ]ː?r/.test(s);
}

// ソース間比較用のストレス音節インデックス & 骨格抽出
function getPrimaryStressInfo(ipaStr) {
  const s = normalizeIpaDisplay(ipaStr).slice(1, -1).replace(/\./g, '').replace(/[()]/g, '');
  const vowelRe = /(?:aɪ|aʊ|eɪ|oʊ|ɔɪ|əʊ|ɪə|eə|ʊə|ɑː|ɔː|ɜː|iː|uː|[ɑæɔəɛɜɪʊʌaeiou])/g;
  const vowels = [];
  let m;
  while ((m = vowelRe.exec(s)) !== null) {
    vowels.push({ idx: m.index, v: m[0] });
  }
  if (vowels.length === 0) return { sylCount: 0, stressSyl: -1, stressedVowel: '' };
  if (vowels.length === 1) return { sylCount: 1, stressSyl: 0, stressedVowel: vowels[0].v };

  const pIdx = s.indexOf('ˈ');
  if (pIdx < 0) return { sylCount: vowels.length, stressSyl: -1, stressedVowel: '' };
  for (let i = 0; i < vowels.length; i++) {
    if (vowels[i].idx > pIdx) {
      return { sylCount: vowels.length, stressSyl: i, stressedVowel: vowels[i].v };
    }
  }
  return { sylCount: vowels.length, stressSyl: -1, stressedVowel: '' };
}

function stressMatches(ipaA, ipaB) {
  const a = getPrimaryStressInfo(ipaA);
  const b = getPrimaryStressInfo(ipaB);
  if (a.sylCount === 0 || b.sylCount === 0) return false;
  if (a.sylCount === 1 && b.sylCount === 1) return true;
  if (a.stressSyl < 0 || b.stressSyl < 0) return false;
  return a.stressSyl === b.stressSyl;
}

// 5) ARPAbet (CMUdict) -> General American IPA 変換（音節オンセット考慮）
const ARPA_CONSONANTS = {
  B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', F: 'f', G: 'ɡ', HH: 'h', JH: 'dʒ',
  K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ', P: 'p', R: 'r', S: 's',
  SH: 'ʃ', T: 't', TH: 'θ', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ'
};
const VALID_ONSETS_2 = new Set([
  'pl', 'pr', 'bl', 'br', 'tr', 'dr', 'kl', 'kr', 'ɡl', 'ɡr', 'fl', 'fr',
  'θr', 'ʃr', 'kw', 'tw', 'dw', 'ɡw', 'sw', 'sk', 'sl', 'sm', 'sn', 'sp',
  'st', 'sf', 'θw', 'pj', 'bj', 'tj', 'dj', 'kj', 'ɡj', 'fj', 'vj', 'mj', 'nj', 'hj'
]);
const VALID_ONSETS_3 = new Set(['str', 'spr', 'spl', 'skr', 'skw', 'skl']);

function arpaVowelToIpa(base, stress) {
  if (base === 'AA') return stress === '0' ? 'ɑ' : 'ɑː';
  if (base === 'AE') return 'æ';
  if (base === 'AH') return stress === '0' ? 'ə' : 'ʌ';
  if (base === 'AO') return stress === '0' ? 'ɔ' : 'ɔː';
  if (base === 'AW') return 'aʊ';
  if (base === 'AY') return 'aɪ';
  if (base === 'EH') return 'ɛ';
  if (base === 'ER') return stress === '0' ? 'ər' : 'ɜːr';
  if (base === 'EY') return 'eɪ';
  if (base === 'IH') return 'ɪ';
  if (base === 'IY') return stress === '0' ? 'i' : 'iː';
  if (base === 'OW') return 'oʊ';
  if (base === 'OY') return 'ɔɪ';
  if (base === 'UH') return 'ʊ';
  if (base === 'UW') return stress === '0' ? 'u' : 'uː';
  return '';
}

function arpabetToIpa(pronStr) {
  const tokens = String(pronStr || '').trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return '';
  const items = [];
  let vowelCount = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    const m = tk.match(/^([A-Z]+)([012])?$/);
    if (!m) return '';
    const base = m[1];
    const stress = m[2];
    if (ARPA_CONSONANTS[base]) {
      items.push({ ipa: ARPA_CONSONANTS[base], isVowel: false, stress: null });
    } else {
      const vIpa = arpaVowelToIpa(base, stress || '0');
      if (!vIpa) return '';
      vowelCount++;
      items.push({ ipa: vIpa, isVowel: true, stress: stress || '0' });
    }
  }
  if (vowelCount === 0) return '';

  const out = items.map(x => x.ipa);
  // 2音節以上ならオンセット子音群の直前にストレス記号を配置
  if (vowelCount >= 2) {
    const insertMarks = []; // { pos, mark }
    for (let i = 0; i < items.length; i++) {
      if (!items[i].isVowel) continue;
      const st = items[i].stress;
      if (st !== '1' && st !== '2') continue;
      const mark = st === '1' ? 'ˈ' : 'ˌ';

      // 直前の子音列を集める
      let start = i;
      while (start > 0 && !items[start - 1].isVowel) {
        start--;
      }
      const consCount = i - start;
      let onsetStart = i;
      if (start === 0) {
        onsetStart = 0;
      } else if (consCount === 1) {
        onsetStart = start;
      } else if (consCount >= 2) {
        const c2 = items[i - 2].ipa + items[i - 1].ipa;
        if (consCount >= 3) {
          const c3 = items[i - 3].ipa + c2;
          if (VALID_ONSETS_3.has(c3)) onsetStart = i - 3;
          else if (VALID_ONSETS_2.has(c2)) onsetStart = i - 2;
          else onsetStart = i - 1;
        } else {
          onsetStart = VALID_ONSETS_2.has(c2) ? i - 2 : i - 1;
        }
      }
      insertMarks.push({ pos: onsetStart, mark });
    }
    // 後ろから挿入してインデックスずれを防ぐ
    insertMarks.sort((a, b) => b.pos - a.pos);
    insertMarks.forEach(im => {
      out[im.pos] = im.mark + out[im.pos];
    });
  }
  return normalizeIpaDisplay(out.join(''));
}

// 6) 構造化キャッシュ互換ヘルパー
function coercePhoneticEntry(rawVal, fallbackPos) {
  if (!rawVal) return null;
  if (typeof rawVal === 'string') {
    const ipa = rawVal.trim();
    if (!ipa) return null;
    return {
      ipa,
      src: 'legacy',
      dialect: isUkLikelyIpa(ipa) && !isUsLikelyIpa(ipa) ? 'UK' : 'neutral',
      confidence: 'legacy',
      pos: fallbackPos || '',
      note: '旧キャッシュ（再検証推奨）',
      audioUrl: ''
    };
  }
  if (typeof rawVal === 'object' && rawVal.ipa) {
    return {
      ipa: String(rawVal.ipa).trim(),
      src: rawVal.src || 'dictapi',
      dialect: rawVal.dialect || 'neutral',
      confidence: rawVal.confidence || 'mid',
      pos: rawVal.pos || fallbackPos || '',
      note: rawVal.note || '',
      audioUrl: rawVal.audioUrl || '',
      checkedAt: rawVal.checkedAt || 0
    };
  }
  return null;
}

function getPhoneticEntry(w) {
  if (!w) return { ipa: '', src: 'none', dialect: 'neutral', confidence: 'none', pos: '', note: '', audioUrl: '' };
  const pPos = getPrimaryPos(w.pos);

  // 1. 単語データ・手動編集・CSV の明示登録が最優先
  if (w.phonetic && String(w.phonetic).trim()) {
    const raw = String(w.phonetic).trim();
    return {
      ipa: raw,
      src: 'manual',
      dialect: 'US',
      confidence: 'high',
      pos: pPos,
      note: '手動/データ登録',
      audioUrl: ''
    };
  }

  // 2. 内蔵 US 同形異音語・TOEIC 重要語辞書
  const curated = resolveCuratedPhonetic(w.word, w.pos, w.meaning);
  if (curated) {
    return {
      ipa: curated.ipa,
      src: 'curated',
      dialect: 'US',
      confidence: 'high',
      pos: curated.pos || pPos,
      note: curated.note,
      audioUrl: ''
    };
  }

  // 3. word|pos キーの精密キャッシュ
  const exactKey = getPhoneticCacheKey(w.word, w.pos);
  if (phoneticCache[exactKey]) {
    const coerced = coercePhoneticEntry(phoneticCache[exactKey], pPos);
    if (coerced) return coerced;
  }

  // 4. 旧 word 単体キャッシュ（後方互換：再検証対象として legacy 表示）
  const bareKey = normalizePhoneticKey(w.word);
  if (exactKey !== bareKey && phoneticCache[bareKey]) {
    const legacyRaw = phoneticCache[bareKey];
    const coerced = coercePhoneticEntry(legacyRaw, pPos);
    if (coerced) {
      // 同形異音語なのに旧非品詞キーしかない場合は強制的に要確認扱い
      if (STRESS_SHIFT_WORDS.has(bareKey) && coerced.src !== 'curated') {
        coerced.confidence = 'low';
        coerced.src = 'legacy';
        coerced.note = '品詞違い注意（再検証推奨）';
      }
      return coerced;
    }
  }

  return { ipa: '', src: 'none', dialect: 'neutral', confidence: 'none', pos: pPos, note: '', audioUrl: '' };
}

function getWordPhonetic(w) {
  return getPhoneticEntry(w).ipa;
}

function getPhoneticBadgeInfo(entry) {
  if (!entry || !entry.ipa || entry.src === 'none') return { text: '', cls: 'empty', title: '' };
  if (entry.src === 'manual') return { text: '', cls: 'empty', title: entry.note || '手動/データ登録' };
  if (entry.src === 'phrase') return { text: '合成', cls: 'is-phrase', title: entry.note || '単語結合推定（弱形補正あり）' };
  if (entry.dialect === 'UK') return { text: 'UK', cls: 'is-uk', title: entry.note || '英音表記（米音と異なる可能性あり）' };
  if (entry.src === 'legacy') return { text: '要確認', cls: 'is-legacy', title: entry.note || '旧方式で取得（高精度再検証を推奨）' };
  if (entry.confidence === 'high') return { text: 'US✓', cls: 'is-high', title: entry.note || '米音・品詞照合済' };
  if (entry.src === 'cmudict') return { text: 'US', cls: 'is-mid', title: entry.note || 'CMUdict（米音・品詞未判別）' };
  if (entry.confidence === 'mid') return { text: 'US', cls: 'is-mid', title: entry.note || '米音（単一ソース）' };
  return { text: '要確認', cls: 'is-low', title: entry.note || '推定・ソース不一致（編集画面で候補比較可）' };
}

function applyPhoneticBlockElement(el, w) {
  if (!el) return;
  if (!w) {
    el.classList.add('hidden');
    el.innerHTML = '';
    el.removeAttribute('data-phonetic-key');
    return;
  }
  const key = getPhoneticCacheKey(w.word, w.pos);
  const entry = getPhoneticEntry(w);
  const badge = getPhoneticBadgeInfo(entry);
  el.dataset.phoneticKey = key;
  if (!entry.ipa) {
    el.classList.add('hidden');
    el.innerHTML = `<span class="ph-ipa-val" data-phonetic-text-key="${escapeHtml(key)}"></span><span class="ph-badge empty" data-phonetic-badge-key="${escapeHtml(key)}"></span>`;
    ensurePhoneticForWord(w);
    return;
  }
  el.classList.remove('hidden');
  el.innerHTML = `<span class="ph-ipa-val" data-phonetic-text-key="${escapeHtml(key)}">${escapeHtml(entry.ipa)}</span><span class="ph-badge ${badge.cls}" data-phonetic-badge-key="${escapeHtml(key)}" title="${escapeHtml(badge.title)}">${escapeHtml(badge.text)}</span>`;
}

function updatePhoneticDomElements(wordStr, posStr, entry) {
  if (!entry || !entry.ipa) return;
  const key = getPhoneticCacheKey(wordStr, posStr);
  const badge = getPhoneticBadgeInfo(entry);

  document.querySelectorAll('[data-phonetic-key]').forEach(el => {
    if (el.dataset.phoneticKey === key) {
      el.classList.remove('hidden');
    }
  });
  document.querySelectorAll('[data-phonetic-text-key]').forEach(el => {
    if (el.dataset.phoneticTextKey === key) {
      el.textContent = entry.ipa;
      el.classList.remove('hidden', 'empty');
    }
  });
  document.querySelectorAll('[data-phonetic-badge-key]').forEach(el => {
    if (el.dataset.phoneticBadgeKey === key) {
      el.textContent = badge.text;
      el.className = 'ph-badge ' + badge.cls;
      if (badge.title) el.title = badge.title;
    }
  });
}

function renderPhoneticInlineHtml(w, extraClass) {
  const key = getPhoneticCacheKey(w && w.word, w && w.pos);
  const entry = getPhoneticEntry(w);
  const badge = getPhoneticBadgeInfo(entry);
  const cls = 'phonetic-inline' + (extraClass ? ' ' + extraClass : '') + (entry.ipa ? '' : ' empty');
  return `<span class="${cls}" data-phonetic-text-key="${escapeHtml(key)}">${escapeHtml(entry.ipa)}</span><span class="ph-badge ${badge.cls}" data-phonetic-badge-key="${escapeHtml(key)}" title="${escapeHtml(badge.title)}">${escapeHtml(badge.text)}</span>`;
}

function needsPhoneticReverify(w) {
  if (!w) return false;
  if (w.phonetic && String(w.phonetic).trim()) return false; // 手動/データ登録は上書きしない
  const entry = getPhoneticEntry(w);
  if (!entry.ipa) return true;
  if (entry.src === 'curated' || entry.src === 'manual' || entry.src === 'phrase') return false;
  if (entry.src === 'legacy') return true;
  if (entry.dialect === 'UK') return true;
  if (entry.confidence === 'low' || entry.confidence === 'mid') return true;
  return false;
}

// 7) タイムアウト付き fetch
async function fetchJsonWithTimeout(url, timeoutMs) {
  const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 5500) : null;
  try {
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (res.status === 429) {
      const err = new Error('rate_limit');
      err.isRateLimit = true;
      throw err;
    }
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    if (e && e.isRateLimit) throw e;
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// 8) ソースA: Wiktionary Action API（HTML解析で US/GA と品詞見出しを厳密照合）
const WIKT_POS_MAP = {
  noun: 'noun',
  verb: 'verb',
  adjective: 'adj',
  adverb: 'adv',
  preposition: 'prep',
  conjunction: 'conj',
  pronoun: 'pron',
  interjection: 'interj',
  determiner: 'other'
};

function detectDialectFromText(text) {
  const t = String(text || '');
  if (/\b(?:US|U\.S\.|General American|GA|AmE|American English|United States)\b/i.test(t)) return 'US';
  if (/\b(?:UK|U\.K\.|RP|Received Pronunciation|BrE|British|England|SSBE)\b/i.test(t)) return 'UK';
  if (/\b(?:Aus|Australia|Australian|AU|NZ|New Zealand|Canada|Canadian|CA|Ireland|Irish|Scotland|Scottish)\b/i.test(t)) return 'other';
  return 'neutral';
}

function detectPosFromQualifier(text) {
  const t = String(text || '').toLowerCase();
  const list = [];
  if (/\bnouns?\b/.test(t)) list.push('noun');
  if (/\bverbs?\b/.test(t)) list.push('verb');
  if (/\badj(?:ective)?s?\b/.test(t)) list.push('adj');
  if (/\badv(?:erb)?s?\b/.test(t)) list.push('adv');
  if (/\bprep(?:osition)?s?\b/.test(t)) list.push('prep');
  return list;
}

function getHeadingTagAndText(node) {
  if (!node || node.nodeType !== 1) return null;
  const tag = node.tagName ? node.tagName.toLowerCase() : '';
  if (/^h[2345]$/.test(tag)) {
    const txt = String(node.textContent || '').replace(/\[edit\]/gi, '').trim();
    return { level: Number(tag[1]), text: txt };
  }
  if (node.classList && node.classList.contains('mw-heading')) {
    const h = node.querySelector('h2, h3, h4, h5');
    if (h) {
      const txt = String(h.textContent || '').replace(/\[edit\]/gi, '').trim();
      return { level: Number(h.tagName[1]), text: txt };
    }
  }
  return null;
}

async function fetchWiktionaryPhoneticCandidates(cleanWord, posList) {
  const url = `https://en.wiktionary.org/w/api.php?action=parse&page=${encodeURIComponent(cleanWord)}&prop=text&format=json&origin=*`;
  const json = await fetchJsonWithTimeout(url, 6000);
  const rawHtml = json && json.parse && json.parse.text && json.parse.text['*'];
  if (!rawHtml || typeof DOMParser === 'undefined') return [];

  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  if (!root) return [];

  // English セクションのノード範囲を抽出（.mw-heading ラッパー両対応）
  const children = Array.from(root.children);
  let inEnglish = false;
  const engNodes = [];
  for (let i = 0; i < children.length; i++) {
    const ch = children[i];
    const hd = getHeadingTagAndText(ch);
    if (hd && hd.level === 2) {
      if (hd.text.toLowerCase() === 'english') {
        inEnglish = true;
        continue;
      } else if (inEnglish) {
        break;
      }
    }
    if (inEnglish) engNodes.push(ch);
  }
  if (engNodes.length === 0) return [];

  // Etymology ごとにブロック分割し、そのブロック内の Pronunciation と POS 見出しを紐付ける
  const blocks = [];
  let curBlock = { posSet: new Set(), pronLists: [] };
  let curSub = '';
  for (let i = 0; i < engNodes.length; i++) {
    const node = engNodes[i];
    const hd = getHeadingTagAndText(node);
    if (hd) {
      const hLower = hd.text.toLowerCase();
      if (hLower.startsWith('etymology')) {
        if (curBlock.pronLists.length > 0 || curBlock.posSet.size > 0) {
          blocks.push(curBlock);
        }
        curBlock = { posSet: new Set(), pronLists: [] };
        curSub = 'etym';
      } else if (hLower === 'pronunciation') {
        curSub = 'pron';
      } else {
        const mapped = WIKT_POS_MAP[hLower];
        if (mapped) curBlock.posSet.add(mapped);
        curSub = 'other';
      }
      continue;
    }
    if (curSub === 'pron') {
      if (node.tagName && node.tagName.toLowerCase() === 'ul') {
        curBlock.pronLists.push(node);
      } else {
        const uls = node.querySelectorAll ? node.querySelectorAll(':scope > ul') : [];
        uls.forEach(u => curBlock.pronLists.push(u));
      }
    }
  }
  if (curBlock.pronLists.length > 0 || curBlock.posSet.size > 0) {
    blocks.push(curBlock);
  }

  const targetPrimary = posList[0] || '';
  const candidates = [];

  blocks.forEach(blk => {
    const blkHasTarget = targetPrimary && blk.posSet.has(targetPrimary);
    const blkMatchesAny = posList.length > 0 && posList.some(p => blk.posSet.has(p));
    const blkOnlyTarget = blk.posSet.size === 1 && blkHasTarget;

    blk.pronLists.forEach(ul => {
      const lis = ul.querySelectorAll('li');
      lis.forEach(li => {
        const ipaSpans = Array.from(li.querySelectorAll('.IPA')).filter(sp => sp.closest('li') === li);
        if (!ipaSpans || ipaSpans.length === 0) return;

        // 自分自身の行（子 <ul> 除外）のテキストで方言・品詞判定
        const clone = li.cloneNode(true);
        clone.querySelectorAll('ul').forEach(u => u.remove());
        const ownText = String(clone.textContent || '');

        // 韻・分綴・同音異義語行をスキップ
        if (/^\s*(?:rhymes?|hyphenation|homophones?|audio)/i.test(ownText)) return;

        // 親 <li> のラベルも継承
        let ancestorText = '';
        let p = li.parentElement;
        while (p && p !== ul.parentElement) {
          if (p.tagName && p.tagName.toLowerCase() === 'li') {
            const pClone = p.cloneNode(true);
            pClone.querySelectorAll('ul').forEach(u => u.remove());
            ancestorText += ' ' + String(pClone.textContent || '');
          }
          p = p.parentElement;
        }
        const combinedCtx = (ownText + ' ' + ancestorText).trim();

        const dialect = detectDialectFromText(combinedCtx);
        const linePosList = detectPosFromQualifier(combinedCtx);
        const isWeak = /\b(?:weak|unstressed|fast speech|reduced|allegro)\b/i.test(combinedCtx);
        const isRegional = /\b(?:Boston|New York|NYC|Southern|Appalachian|AAVE|Cockney|Scouse|Geordie|Estuary|archaic|obsolete|nonstandard|rare|dated|humorous|eye dialect|jocular)\b/i.test(combinedCtx);

        // 音声 URL があれば拾う
        let audioUrl = '';
        li.querySelectorAll('source[src], a[href]').forEach(el => {
          const src = el.getAttribute('src') || el.getAttribute('href') || '';
          if (/(?:en-us|US)[-_].*\.(?:ogg|mp3)/i.test(src) && !audioUrl) {
            audioUrl = src.startsWith('//') ? ('https:' + src) : src;
          }
        });

        ipaSpans.forEach(sp => {
          const rawIpa = String(sp.textContent || '').trim();
          if (!isValidIpaText(rawIpa)) return;
          const isPhonemic = rawIpa.startsWith('/') && rawIpa.endsWith('/');
          const normIpa = normalizeIpaDisplay(rawIpa);
          if (!normIpa) return;

          let score = 100; // Wiktionary ベース
          if (dialect === 'US') score += 100;
          else if (dialect === 'neutral') score += 10;
          else if (dialect === 'UK') score -= 85;
          else score -= 60;

          let posMatched = false;
          if (linePosList.length > 0 && posList.length > 0) {
            if (linePosList.includes(targetPrimary)) { score += 120; posMatched = true; }
            else if (linePosList.some(lp => posList.includes(lp))) { score += 85; posMatched = true; }
            else score -= 105;
          } else if (posList.length > 0 && blk.posSet.size > 0) {
            if (blkOnlyTarget) { score += 95; posMatched = true; }
            else if (blkHasTarget) { score += 60; posMatched = true; }
            else if (blkMatchesAny) { score += 40; posMatched = true; }
            else score -= 75;
          }

          if (isPhonemic) score += 15;
          if (isWeak) score -= 55;
          if (isRegional) score -= 70;
          if (dialect === 'neutral' && isUkLikelyIpa(rawIpa) && !isUsLikelyIpa(rawIpa)) score -= 30;
          if (isUsLikelyIpa(rawIpa)) score += 12;

          // 2音節ストレス移動語の最終安全補正
          if (STRESS_SHIFT_WORDS.has(cleanWord) && targetPrimary) {
            const st = getPrimaryStressInfo(normIpa);
            if ((targetPrimary === 'noun' || targetPrimary === 'adj') && st.stressSyl === 0) score += 25;
            if (targetPrimary === 'verb' && st.stressSyl === 1) score += 25;
            if ((targetPrimary === 'noun' || targetPrimary === 'adj') && st.stressSyl === 1) score -= 25;
            if (targetPrimary === 'verb' && st.stressSyl === 0) score -= 25;
          }

          candidates.push({
            ipa: normIpa,
            src: 'wiktionary',
            dialect: dialect === 'other' ? 'neutral' : dialect,
            pos: posMatched ? targetPrimary : (linePosList[0] || ''),
            posMatched,
            score,
            audioUrl,
            note: `Wiktionary${dialect === 'US' ? '(US)' : (dialect === 'UK' ? '(UK)' : '')}${posMatched ? '・品詞一致' : ''}`
          });
        });
      });
    });
  });

  return candidates;
}

// 9) ソースB: Free Dictionary API（品詞・US音声URL・英米差・-ate語尾・アクセント移動をスコアリング）
async function fetchDictApiPhoneticCandidates(cleanWord, posList) {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord)}`;
  const data = await fetchJsonWithTimeout(url, 5500);
  if (!Array.isArray(data) || data.length === 0) return [];

  const targetPrimary = posList[0] || '';
  const candidates = [];

  for (let i = 0; i < data.length; i++) {
    const entry = data[i];
    if (!entry) continue;
    const entryPosSet = new Set();
    if (Array.isArray(entry.meanings)) {
      entry.meanings.forEach(m => {
        const mp = String(m && m.partOfSpeech || '').toLowerCase();
        if (WIKT_POS_MAP[mp]) entryPosSet.add(WIKT_POS_MAP[mp]);
      });
    }
    const entryHasTarget = targetPrimary && entryPosSet.has(targetPrimary);
    const entryOnlyTarget = entryPosSet.size === 1 && entryHasTarget;
    const entryMatchesAny = posList.length > 0 && posList.some(p => entryPosSet.has(p));

    const phItems = [];
    if (Array.isArray(entry.phonetics)) {
      entry.phonetics.forEach(p => {
        if (p && p.text) phItems.push({ text: String(p.text).trim(), audio: String(p.audio || '').trim() });
      });
    }
    if (entry.phonetic && String(entry.phonetic).trim()) {
      phItems.push({ text: String(entry.phonetic).trim(), audio: '' });
    }

    phItems.forEach(p => {
      if (!isValidIpaText(p.text)) return;
      const normIpa = normalizeIpaDisplay(p.text);
      if (!normIpa) return;
      const audioLower = p.audio.toLowerCase();

      let dialect = 'neutral';
      if (/[-_\/]us(?:[-_.]|$)/.test(audioLower)) dialect = 'US';
      else if (/[-_\/](?:uk|gb)(?:[-_.]|$)/.test(audioLower)) dialect = 'UK';
      else if (/[-_\/](?:au|ca|nz|in)(?:[-_.]|$)/.test(audioLower)) dialect = 'other';

      let score = 70;
      if (dialect === 'US') score += 65;
      else if (dialect === 'UK') score -= 45;
      else if (dialect === 'other') score -= 25;

      // 音声ファイル名に品詞ヒントが含まれる場合がある
      let posMatched = false;
      if (targetPrimary) {
        const filePosHit =
          (targetPrimary === 'noun' && /[-_]noun/.test(audioLower)) ||
          (targetPrimary === 'verb' && /[-_]verb/.test(audioLower)) ||
          (targetPrimary === 'adj' && /[-_]adj/.test(audioLower));
        const filePosOpp =
          (targetPrimary === 'noun' && /[-_](?:verb|adj)/.test(audioLower)) ||
          (targetPrimary === 'verb' && /[-_](?:noun|adj)/.test(audioLower));
        if (filePosHit) { score += 50; posMatched = true; }
        else if (filePosOpp) score -= 50;
      }

      if (posList.length > 0 && entryPosSet.size > 0) {
        if (entryOnlyTarget) { score += 85; posMatched = true; }
        else if (entryHasTarget) { score += 55; posMatched = true; }
        else if (entryMatchesAny) { score += 35; posMatched = true; }
        else score -= 80;
      }

      // -ate 語尾の品詞ヒューリスティック
      if (cleanWord.endsWith('ate') && cleanWord.length >= 5 && targetPrimary) {
        const inner = normIpa.slice(1, -1);
        if (targetPrimary === 'verb' && /eɪt$/.test(inner)) score += 40;
        else if (targetPrimary === 'verb' && /[əɪ]t$/.test(inner)) score -= 40;
        else if ((targetPrimary === 'noun' || targetPrimary === 'adj') && /[əɪ]t$/.test(inner)) score += 40;
        else if ((targetPrimary === 'noun' || targetPrimary === 'adj') && /eɪt$/.test(inner)) score -= 40;
      }

      // 2音節アクセント移動語ヒューリスティック
      if (STRESS_SHIFT_WORDS.has(cleanWord) && targetPrimary) {
        const st = getPrimaryStressInfo(normIpa);
        if ((targetPrimary === 'noun' || targetPrimary === 'adj') && st.stressSyl === 0) score += 35;
        if (targetPrimary === 'verb' && st.stressSyl === 1) score += 35;
        if ((targetPrimary === 'noun' || targetPrimary === 'adj') && st.stressSyl === 1) score -= 35;
        if (targetPrimary === 'verb' && st.stressSyl === 0) score -= 35;
      }

      if (isUsLikelyIpa(p.text)) score += 20;
      if (dialect === 'neutral' && isUkLikelyIpa(p.text) && !isUsLikelyIpa(p.text)) {
        score -= 25;
        dialect = 'UK';
      }

      candidates.push({
        ipa: normIpa,
        src: 'dictapi',
        dialect: dialect === 'other' ? 'neutral' : dialect,
        pos: posMatched ? targetPrimary : '',
        posMatched,
        score,
        audioUrl: (dialect === 'US' && /^https?:\/\//i.test(p.audio)) ? p.audio : '',
        note: `DictAPI${dialect === 'US' ? '(US音声)' : (dialect === 'UK' ? '(UK)' : '')}${posMatched ? '・品詞一致' : ''}`
      });
    });
  }

  return candidates;
}

// 10) ソースC: Datamuse API 経由 CMU Pronouncing Dictionary（純米音 ARPAbet -> IPA）
async function fetchCmudictPhoneticCandidate(cleanWord) {
  const url = `https://api.datamuse.com/words?sp=${encodeURIComponent(cleanWord)}&md=r&max=3`;
  const data = await fetchJsonWithTimeout(url, 5000);
  if (!Array.isArray(data) || data.length === 0) return null;
  const hit = data.find(x => x && String(x.word || '').toLowerCase() === cleanWord.toLowerCase());
  if (!hit || !Array.isArray(hit.tags)) return null;
  const pronTag = hit.tags.find(t => typeof t === 'string' && t.startsWith('pron:'));
  if (!pronTag) return null;
  const arpa = pronTag.slice(5).trim();
  const ipa = arpabetToIpa(arpa);
  if (!ipa) return null;
  return {
    ipa,
    src: 'cmudict',
    dialect: 'US',
    pos: '',
    posMatched: false,
    score: 145, // 米音だが品詞区別なしのため Wiktionary(US+品詞一致) より下位に置く
    audioUrl: '',
    note: 'CMUdict（米音・品詞未判別）'
  };
}

// 11) 複数ソースの候補統合・交差検証・最良候補選定
function mergeAndRankCandidates(rawCandidates) {
  const byIpa = new Map();
  let cmuCand = null;

  rawCandidates.forEach(c => {
    if (!c || !c.ipa) return;
    if (c.src === 'cmudict' && !cmuCand) cmuCand = c;
    const dedupKey = c.ipa.replace(/\./g, '');
    const prev = byIpa.get(dedupKey);
    if (!prev) {
      byIpa.set(dedupKey, Object.assign({}, c, { sources: [c.src] }));
    } else {
      if (!prev.sources.includes(c.src)) prev.sources.push(c.src);
      if (c.score > prev.score) {
        const audio = prev.audioUrl || c.audioUrl;
        const srcs = prev.sources;
        const posM = prev.posMatched || c.posMatched;
        const bestIpa = (c.src === 'curated' || !c.ipa.includes('.')) ? c.ipa : (prev.ipa.includes('.') ? c.ipa : prev.ipa);
        Object.assign(prev, c, { ipa: bestIpa, audioUrl: audio, sources: srcs, posMatched: posM });
      } else {
        if (!prev.audioUrl && c.audioUrl) prev.audioUrl = c.audioUrl;
        if (c.posMatched) prev.posMatched = true;
      }
      if (c.dialect === 'US') prev.dialect = 'US';
    }
  });

  const list = Array.from(byIpa.values());
  list.forEach(c => {
    // 独立2ソース以上で一致している場合は強い信頼度ボーナス
    const independentCount = c.sources.length;
    if (independentCount >= 2) {
      c.score += 35;
      if (c.note && !c.note.includes('一致')) c.note += '＋他ソース一致';
    }
    // CMUdict とのストレス位置照合
    const cmuAgree = cmuCand ? stressMatches(c.ipa, cmuCand.ipa) : null;
    if (c.src !== 'cmudict' && cmuAgree === true) {
      c.score += 20;
    }

    // 信頼度ラベル決定
    if (c.src === 'curated') {
      c.confidence = 'high';
    } else if (c.dialect === 'UK') {
      c.confidence = 'low';
    } else if (c.src === 'wiktionary' && c.dialect === 'US' && (c.posMatched || cmuAgree === true)) {
      c.confidence = 'high';
      if (cmuAgree === true && !c.note.includes('CMUdict')) c.note += '+CMUdict一致';
    } else if (c.src === 'wiktionary' && c.dialect === 'US') {
      c.confidence = 'mid';
    } else if (c.src === 'dictapi' && c.dialect === 'US' && c.posMatched && cmuAgree !== false) {
      c.confidence = 'high';
      if (cmuAgree === true && !c.note.includes('CMUdict')) c.note += '+CMUdict一致';
    } else if (c.src === 'dictapi' && c.dialect === 'US' && cmuAgree === false) {
      c.confidence = 'low';
      c.note += '（CMUdictとアクセント差異あり・要確認）';
    } else if (c.src === 'cmudict') {
      c.confidence = 'mid';
    } else if (c.dialect === 'US' || c.posMatched) {
      c.confidence = 'mid';
    } else {
      c.confidence = 'low';
    }
  });

  list.sort((a, b) => b.score - a.score);
  return list;
}

// 12) 熟語・プレースホルダー除去 & 弱形補正
function cleanHeadwordForLookup(wordStr) {
  let s = String(wordStr || '').trim();
  if (!s) return '';
  s = s.replace(/\([^)]*\)/g, ' ').replace(/（[^）]*）/g, ' ');
  s = s.split('/')[0];
  s = s.replace(/[〜～~….,!?;:"“”]+/g, ' ');
  // TOEIC熟語のプレースホルダー除去（小文字冠詞 a は残す！）
  const rawTokens = s.trim().split(/\s+/).filter(Boolean);
  const cleanedTokens = rawTokens.filter(tk => {
    const tLow = tk.toLowerCase();
    if (tk === 'A' || tk === 'B' || tk === 'C') return false;
    if (/^(?:sb|sth|sb's|sth's|someone|someone's|something|one's|oneself)$/.test(tLow)) return false;
    return /[a-zA-Z]/.test(tk);
  });
  return cleanedTokens.join(' ').trim();
}

const WEAK_FORM_MAP = {
  of: 'əv',
  a: 'ə',
  an: 'ən',
  for: 'fər',
  and: 'ən',
  at: 'ət',
  as: 'əz',
  from: 'frəm',
  than: 'ðən',
  or: 'ər',
  but: 'bət'
};

function startsWithVowelSound(ipaBody) {
  return /^[ˈˌ]?[ɑæɔəɛɜɪʊʌaeiou]/.test(String(ipaBody || ''));
}

function applyPhraseWeakForms(tokens, ipaBodies) {
  return ipaBodies.map((body, idx) => {
    const tk = String(tokens[idx] || '').toLowerCase();
    const isLast = (idx === tokens.length - 1);
    const nextBody = ipaBodies[idx + 1] || '';
    if (!isLast && tk === 'the') return startsWithVowelSound(nextBody) ? 'ði' : 'ðə';
    if (!isLast && tk === 'to') return startsWithVowelSound(nextBody) ? 'tu' : 'tə';
    if (!isLast && WEAK_FORM_MAP[tk]) return WEAK_FORM_MAP[tk];
    return body;
  });
}

async function fetchBestSingleWordCandidates(cleanToken, posList, deepMode) {
  const curated = resolveCuratedPhonetic(cleanToken, posList.join('/'), '');
  const list = [];
  if (curated) {
    list.push({
      ipa: curated.ipa,
      src: 'curated',
      dialect: 'US',
      pos: curated.pos || posList[0] || '',
      posMatched: true,
      score: 400,
      audioUrl: '',
      note: curated.note
    });
    if (!deepMode) return list;
  }

  const isHeteronymRisk = STRESS_SHIFT_WORDS.has(cleanToken) || (cleanToken.endsWith('ate') && posList.length > 0);

  if (deepMode || isHeteronymRisk) {
    const [wiktRes, dictRes, cmuRes] = await Promise.allSettled([
      fetchWiktionaryPhoneticCandidates(cleanToken, posList),
      fetchDictApiPhoneticCandidates(cleanToken, posList),
      fetchCmudictPhoneticCandidate(cleanToken)
    ]);
    if (wiktRes.status === 'rejected' && wiktRes.reason && wiktRes.reason.isRateLimit) throw wiktRes.reason;
    if (dictRes.status === 'rejected' && dictRes.reason && dictRes.reason.isRateLimit) throw dictRes.reason;
    if (cmuRes.status === 'rejected' && cmuRes.reason && cmuRes.reason.isRateLimit) throw cmuRes.reason;
    if (wiktRes.status === 'fulfilled' && Array.isArray(wiktRes.value)) list.push.apply(list, wiktRes.value);
    if (dictRes.status === 'fulfilled' && Array.isArray(dictRes.value)) list.push.apply(list, dictRes.value);
    if (cmuRes.status === 'fulfilled' && cmuRes.value) list.push(cmuRes.value);
    return list;
  }

  // fast モード：まず DictAPI + CMUdict を並列取得、US+品詞一致でなければ Wiktionary へエスカレーション
  const [dictRes, cmuRes] = await Promise.allSettled([
    fetchDictApiPhoneticCandidates(cleanToken, posList),
    fetchCmudictPhoneticCandidate(cleanToken)
  ]);
  if (dictRes.status === 'rejected' && dictRes.reason && dictRes.reason.isRateLimit) throw dictRes.reason;
  if (cmuRes.status === 'rejected' && cmuRes.reason && cmuRes.reason.isRateLimit) throw cmuRes.reason;
  const dictList = (dictRes.status === 'fulfilled' && Array.isArray(dictRes.value)) ? dictRes.value : [];
  const cmuItem = (cmuRes.status === 'fulfilled' && cmuRes.value) ? cmuRes.value : null;
  list.push.apply(list, dictList);
  if (cmuItem) list.push(cmuItem);

  const prelim = mergeAndRankCandidates(list);
  const top = prelim[0];
  if (!top || top.confidence !== 'high' || top.dialect !== 'US') {
    const wiktList = await fetchWiktionaryPhoneticCandidates(cleanToken, posList);
    list.push.apply(list, wiktList);
  }
  return list;
}

async function fetchPhoneticOnline(wordStr, force, posStr, meaningStr, options) {
  const opts = options || {};
  const deepMode = (opts.mode === 'deep');
  const returnCandidates = !!opts.returnCandidates;
  const posList = parsePosList(posStr);
  const primaryPos = posList[0] || '';
  const cacheKey = getPhoneticCacheKey(wordStr, posStr);
  if (!cacheKey) return returnCandidates ? { best: null, candidates: [] } : '';

  if (!force && phoneticCache[cacheKey]) {
    const existing = coercePhoneticEntry(phoneticCache[cacheKey], primaryPos);
    if (existing && existing.src !== 'legacy') {
      return returnCandidates ? { best: existing, candidates: [existing] } : existing.ipa;
    }
  }
  if (!force && phoneticNotFound.has(cacheKey)) {
    return returnCandidates ? { best: null, candidates: [] } : '';
  }
  if (!returnCandidates && phoneticPending.has(cacheKey)) {
    return phoneticPending.get(cacheKey);
  }

  const task = (async () => {
    try {
      const curatedFull = resolveCuratedPhonetic(wordStr, posStr, meaningStr);
      const cleaned = cleanHeadwordForLookup(wordStr);
      if (!cleaned) {
        if (curatedFull) {
          const ce = {
            ipa: curatedFull.ipa, src: 'curated', dialect: 'US',
            confidence: 'high', pos: curatedFull.pos || primaryPos,
            note: curatedFull.note, audioUrl: '', checkedAt: Date.now()
          };
          return returnCandidates ? { best: ce, candidates: [ce] } : ce.ipa;
        }
        return returnCandidates ? { best: null, candidates: [] } : '';
      }

      const lowerClean = cleaned.toLowerCase();
      let allCandidates = [];

      if (curatedFull) {
        allCandidates.push({
          ipa: curatedFull.ipa, src: 'curated', dialect: 'US',
          pos: curatedFull.pos || primaryPos, posMatched: true,
          score: 450, audioUrl: '', note: curatedFull.note
        });
      }

      const tokens = lowerClean.split(/\s+/).filter(Boolean);
      if (tokens.length === 1) {
        const fetched = await fetchBestSingleWordCandidates(tokens[0], posList, deepMode || returnCandidates);
        allCandidates.push.apply(allCandidates, fetched);
      } else {
        // 熟語・複数語：まず Wiktionary で熟語ページ自体を検索
        const wiktPhrase = await fetchWiktionaryPhoneticCandidates(lowerClean, posList);
        allCandidates.push.apply(allCandidates, wiktPhrase);

        // 見つからなければ各語を取得し、弱形補正付きで合成
        if (allCandidates.length === 0 && tokens.length <= 4) {
          const bodies = [];
          let ok = true;
          for (let i = 0; i < tokens.length; i++) {
            const tCands = await fetchBestSingleWordCandidates(tokens[i], [], false);
            const tRanked = mergeAndRankCandidates(tCands);
            if (!tRanked[0] || !tRanked[0].ipa) { ok = false; break; }
            bodies.push(tRanked[0].ipa.slice(1, -1));
          }
          if (ok && bodies.length === tokens.length) {
            const weakAdjusted = applyPhraseWeakForms(tokens, bodies);
            allCandidates.push({
              ipa: '/' + weakAdjusted.join(' ') + '/',
              src: 'phrase',
              dialect: 'US',
              pos: primaryPos,
              posMatched: false,
              score: 50,
              audioUrl: '',
              note: '単語結合推定（弱形補正あり）'
            });
          }
        }
      }

      const ranked = mergeAndRankCandidates(allCandidates);
      const best = ranked[0] || null;

      if (best && best.ipa) {
        const savedEntry = {
          ipa: best.ipa,
          src: best.src,
          dialect: best.dialect,
          confidence: best.confidence,
          pos: primaryPos,
          note: best.note || '',
          audioUrl: best.audioUrl || '',
          checkedAt: Date.now()
        };
        phoneticCache[cacheKey] = savedEntry;
        storageSet(KEYS.PHONETICS, phoneticCache);
        phoneticNotFound.delete(cacheKey);
        updatePhoneticDomElements(wordStr, posStr, savedEntry);
        return returnCandidates ? { best: savedEntry, candidates: ranked.slice(0, 6) } : savedEntry.ipa;
      } else {
        phoneticNotFound.add(cacheKey);
        return returnCandidates ? { best: null, candidates: [] } : '';
      }
    } catch (e) {
      if (e && e.isRateLimit) throw e;
      return returnCandidates ? { best: null, candidates: [] } : '';
    } finally {
      if (!returnCandidates) phoneticPending.delete(cacheKey);
    }
  })();

  if (!returnCandidates) phoneticPending.set(cacheKey, task);
  return task;
}

function ensurePhoneticForWord(w) {
  if (!w || !w.word) return;
  const entry = getPhoneticEntry(w);
  if (entry.ipa && entry.src !== 'legacy') return;
  fetchPhoneticOnline(w.word, false, w.pos, w.meaning, { mode: 'fast' }).catch(() => {});
}

/* =========================================================
   6-C. 単語帳・結果画面 共通色分けステータス判定
   ========================================================= */
function getWordColorCategory(wordId) {
  const s = getWordStat(wordId);
  const inReview = reviewIds.includes(wordId);
  if (s.attempts === 0 && !inReview) return 'unseen';
  if (inReview || s.streak === 0) return 'wrong';
  if (isSlowWord(wordId)) return 'slow';
  return 'instant';
}

/* =========================================================
   6-D. ライティング（スペリング）判定・ヒント・差分表示
   ========================================================= */
function normalizeWritingText(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ');
}

function isWritingAnswerCorrect(userInput, targetWordStr) {
  const u = normalizeWritingText(userInput);
  if (!u) return false;
  const raw = String(targetWordStr || '');
  const candidates = new Set();
  candidates.add(normalizeWritingText(raw));
  // 括弧除去版・スラッシュ分割版も許容
  const noParen = raw.replace(/\([^)]*\)/g, '').replace(/（[^）]*）/g, '');
  candidates.add(normalizeWritingText(noParen));
  noParen.split('/').forEach(part => {
    const n = normalizeWritingText(part);
    if (n) candidates.add(n);
  });
  return candidates.has(u);
}

function buildWritingHintText(wordStr, level) {
  const raw = String(wordStr || '').trim();
  if (!raw) return '';
  const chars = Array.from(raw);
  const letterIndices = [];
  chars.forEach((ch, idx) => {
    if (/[a-zA-Z]/.test(ch)) letterIndices.push(idx);
  });
  const totalLetters = letterIndices.length;
  const revealSet = new Set();

  if (level >= 1 && totalLetters >= 1) {
    revealSet.add(letterIndices[0]);
  }
  if (level >= 2 && totalLetters >= 3) {
    revealSet.add(letterIndices[1]);
  }
  if (level >= 3 && totalLetters >= 4) {
    const half = Math.ceil(totalLetters / 2);
    for (let i = 0; i < half; i++) revealSet.add(letterIndices[i]);
    revealSet.add(letterIndices[totalLetters - 1]);
  }

  const masked = chars.map((ch, idx) => {
    if (!/[a-zA-Z]/.test(ch)) return ch === ' ' ? '  ' : ch;
    return revealSet.has(idx) ? ch : '_';
  }).join(' ');

  return `${masked}（${totalLetters}文字）`;
}

function renderWritingDiffHtml(userInput, correctWord) {
  const u = String(userInput || '').trim();
  const c = String(correctWord || '').trim();
  if (!u) {
    return `<span class="diff-ng">（未入力）</span>`;
  }
  const uChars = Array.from(u);
  const cChars = Array.from(c);
  const maxLen = Math.max(uChars.length, cChars.length);
  let out = '';
  for (let i = 0; i < maxLen; i++) {
    const uc = uChars[i];
    const cc = cChars[i];
    if (uc !== undefined && cc !== undefined && uc.toLowerCase() === cc.toLowerCase()) {
      out += `<span class="diff-ok">${escapeHtml(uc)}</span>`;
    } else if (uc !== undefined) {
      out += `<span class="diff-ng">${escapeHtml(uc)}</span>`;
    } else {
      out += `<span class="diff-miss">_</span>`;
    }
  }
  return out;
}
/* =========================================================
   6-E. 語源解析エンジン（辞書＋形態素分解＋解説生成）
   ========================================================= */
const ETYMOLOGY_CACHE = new Map();

// 頻出語・同化変化が大きい語のキュレーション語源辞書
// [テキスト, 種別('prefix'|'root'|'suffix'|'word'), 意味]
const CURATED_ETYMOLOGY = {
  abandon: [['a', 'prefix', '〜へ（ad-）'], ['bandon', 'root', '支配・管理（支配下に手放す→捨てる）']],
  ability: [['ab', 'root', '持つ・できる（hab/able）'], ['ility', 'suffix', '性質・能力（名詞）']],
  abroad: [['a', 'prefix', '〜の状態に'], ['broad', 'word', '広い（広く外へ→海外へ）']],
  absence: [['ab', 'prefix', '離れて'], ['s', 'root', 'ある（ess：離れている）'], ['ence', 'suffix', '状態（名詞）']],
  absolute: [['ab', 'prefix', '完全に・離れて'], ['solute', 'root', '解く（solv：制限から解かれた→絶対的な）']],
  absorb: [['ab', 'prefix', '離れて・すっかり'], ['sorb', 'root', '吸い込む']],
  abstract: [['abs', 'prefix', '離れて'], ['tract', 'root', '引く（本質だけ引き抜く→抽象的な）']],
  abundant: [['ab', 'prefix', '離れて・あふれて'], ['und', 'root', '波（波があふれる→豊富な）'], ['ant', 'suffix', '〜な']],
  accelerate: [['ac', 'prefix', '〜へ（ad-）'], ['celer', 'root', '速い'], ['ate', 'suffix', '〜する']],
  accept: [['ac', 'prefix', '〜へ（ad-）'], ['cept', 'root', '取る（cap：受け取る）']],
  access: [['ac', 'prefix', '〜へ（ad-）'], ['cess', 'root', '行く（ced：近づく道）']],
  accommodate: [['ac', 'prefix', '〜へ（ad-）'], ['com', 'prefix', '共に'], ['mod', 'root', '尺度・合わせる'], ['ate', 'suffix', '〜する']],
  accompany: [['ac', 'prefix', '〜へ（ad-）'], ['com', 'prefix', '共に'], ['pan', 'root', 'パン（仲間）'], ['y', 'suffix', '動詞語尾']],
  accomplish: [['ac', 'prefix', '完全に（ad-）'], ['com', 'prefix', '共に'], ['plish', 'root', '満たす（ple）']],
  accord: [['ac', 'prefix', '〜へ（ad-）'], ['cord', 'root', '心（心を合わせる→一致する）']],
  account: [['ac', 'prefix', '〜へ（ad-）'], ['count', 'root', '数える（comput）']],
  accumulate: [['ac', 'prefix', '〜へ（ad-）'], ['cumul', 'root', '山積み'], ['ate', 'suffix', '〜する']],
  accurate: [['ac', 'prefix', '〜へ（ad-）'], ['cur', 'root', '注意・世話'], ['ate', 'suffix', '〜の状態の']],
  accuse: [['ac', 'prefix', '〜に対して（ad-）'], ['cuse', 'root', '原因・理由（caus：責任を問う）']],
  achieve: [['a', 'prefix', '〜へ（ad-）'], ['chieve', 'root', '頭・頂点（cap/chief：頂点に達する）']],
  acknowledge: [['ac', 'prefix', '〜へ（ad-）'], ['know', 'word', '知る'], ['ledge', 'suffix', '状態・行為']],
  acquire: [['ac', 'prefix', '〜の方へ（ad-）'], ['quire', 'root', '求める・探す（quir）']],
  adapt: [['ad', 'prefix', '〜へ'], ['apt', 'root', '適した（ぴったり合わせる）']],
  addict: [['ad', 'prefix', '〜へ'], ['dict', 'root', '言う・捧げる（身を委ねる）']],
  address: [['ad', 'prefix', '〜へ'], ['dress', 'root', 'まっすぐ向ける（direct）']],
  adequate: [['ad', 'prefix', '〜へ'], ['equ', 'root', '等しい'], ['ate', 'suffix', '〜の性質の']],
  adhere: [['ad', 'prefix', '〜へ'], ['here', 'root', 'くっつく（her）']],
  adjacent: [['ad', 'prefix', '〜のそばへ'], ['jac', 'root', '横たわる'], ['ent', 'suffix', '〜している']],
  adjust: [['ad', 'prefix', '〜へ'], ['just', 'root', '正しい・ぴったりにする']],
  administer: [['ad', 'prefix', '〜へ'], ['minister', 'root', '仕える・管理する']],
  admire: [['ad', 'prefix', '〜に対して'], ['mire', 'root', '驚く（mir）']],
  admit: [['ad', 'prefix', '〜の中へ'], ['mit', 'root', '送る（入れることを認める）']],
  adopt: [['ad', 'prefix', '〜の方へ'], ['opt', 'root', '選ぶ']],
  advance: [['ad', 'prefix', '〜へ'], ['vance', 'root', '前（ante）']],
  advantage: [['ad', 'prefix', '前へ（avant）'], ['age', 'suffix', '状態・こと']],
  advertise: [['ad', 'prefix', '〜の方へ'], ['vert', 'root', '向ける（注意を向ける）'], ['ise', 'suffix', '〜する']],
  advice: [['ad', 'prefix', '〜へ'], ['vice', 'root', '見る・見解（vis）']],
  advise: [['ad', 'prefix', '〜へ'], ['vise', 'root', '見る・見解（vis）']],
  advocate: [['ad', 'prefix', '〜の方へ'], ['voc', 'root', '呼ぶ・声（味方として声を上げる）'], ['ate', 'suffix', '〜する・人']],
  affect: [['af', 'prefix', '〜へ（ad-）'], ['fect', 'root', '作る・作用する（fac）']],
  affiliate: [['af', 'prefix', '〜へ（ad-）'], ['fili', 'root', '子ども（養子縁組→提携）'], ['ate', 'suffix', '〜する']],
  afford: [['af', 'prefix', '前へ（forth）'], ['ford', 'root', '運ぶ・やり遂げる']],
  agenda: [['ag', 'root', '行う・動かす（act）'], ['enda', 'suffix', '〜されるべきこと（議題）']],
  aggregate: [['ag', 'prefix', '〜へ（ad-）'], ['greg', 'root', '群れ（群れに集める）'], ['ate', 'suffix', '〜する・合計']],
  allocate: [['al', 'prefix', '〜へ（ad-）'], ['loc', 'root', '場所（場所を割り当てる）'], ['ate', 'suffix', '〜する']],
  allow: [['al', 'prefix', '〜へ（ad-）'], ['low', 'root', '認める・場所を与える']],
  alter: [['alter', 'root', '他の・別にする']],
  alternative: [['alter', 'root', '他の・別の'], ['native', 'suffix', '〜の性質の']],
  amend: [['a', 'prefix', '離れて（ex-）'], ['mend', 'root', '欠点（欠点を取り除く→修正する）']],
  amount: [['a', 'prefix', '〜へ（ad-）'], ['mount', 'root', '山・登る（積み上がった総計）']],
  analyze: [['ana', 'prefix', 'バラバラに'], ['lyze', 'root', '解く（lys：解きほぐす）']],
  announce: [['an', 'prefix', '〜へ（ad-）'], ['nounce', 'root', '知らせる・報告する']],
  annual: [['ann', 'root', '年'], ['ual', 'suffix', '〜の（形容詞）']],
  anticipate: [['anti', 'prefix', '前に（ante-）'], ['cip', 'root', '取る（cap：先取りする）'], ['ate', 'suffix', '〜する']],
  apologize: [['apo', 'prefix', '離れて'], ['log', 'root', '言葉・理由'], ['ize', 'suffix', '〜する']],
  appeal: [['ap', 'prefix', '〜へ（ad-）'], ['peal', 'root', '押す・呼びかける（pel）']],
  appear: [['ap', 'prefix', '〜へ（ad-）'], ['pear', 'root', '見える・現れる（par）']],
  applicant: [['ap', 'prefix', '〜へ（ad-）'], ['plic', 'root', '折る・重ねる'], ['ant', 'suffix', '〜する人']],
  apply: [['ap', 'prefix', '〜へ（ad-）'], ['ply', 'root', '折る・当てる（plic）']],
  appoint: [['ap', 'prefix', '〜へ（ad-）'], ['point', 'root', '点・指し示す']],
  appreciate: [['ap', 'prefix', '〜へ（ad-）'], ['preci', 'root', '価値・値段（price）'], ['ate', 'suffix', '〜する']],
  approach: [['ap', 'prefix', '〜へ（ad-）'], ['proach', 'root', '近い（prope）']],
  appropriate: [['ap', 'prefix', '〜へ（ad-）'], ['propri', 'root', '固有の・適切な'], ['ate', 'suffix', '〜の']],
  approve: [['ap', 'prefix', '〜へ（ad-）'], ['prove', 'root', '良いと認める（prob）']],
  approximate: [['ap', 'prefix', '〜へ（ad-）'], ['proxim', 'root', '最も近い'], ['ate', 'suffix', '〜の']],
  arrange: [['ar', 'prefix', '〜へ（ad-）'], ['range', 'root', '列・並べる']],
  arrive: [['ar', 'prefix', '〜へ（ad-）'], ['rive', 'root', '岸（river：岸に着く）']],
  aspect: [['a', 'prefix', '〜の方へ（ad-）'], ['spect', 'root', '見る（見える側面）']],
  assemble: [['as', 'prefix', '〜へ（ad-）'], ['semble', 'root', '同じ・一緒（simul）']],
  assess: [['as', 'prefix', 'そばに（ad-）'], ['sess', 'root', '座る（sed：裁判官の隣に座って評価）']],
  asset: [['as', 'prefix', '十分に（ad-satis）'], ['set', 'root', '満たす（借金を返せる資産）']],
  assign: [['as', 'prefix', '〜へ（ad-）'], ['sign', 'root', '印をつける（割り当てる）']],
  assist: [['as', 'prefix', 'そばに（ad-）'], ['sist', 'root', '立つ（sta：そばに立って助ける）']],
  associate: [['as', 'prefix', '〜へ（ad-）'], ['soci', 'root', '仲間'], ['ate', 'suffix', '〜する']],
  assume: [['as', 'prefix', '〜へ（ad-）'], ['sume', 'root', '取る（引き受ける・仮定する）']],
  assure: [['as', 'prefix', '〜へ（ad-）'], ['sure', 'root', '確かな']],
  attach: [['at', 'prefix', '〜へ（ad-）'], ['tach', 'root', '杭・留める']],
  attain: [['at', 'prefix', '〜へ（ad-）'], ['tain', 'root', '触れる・達する（tang）']],
  attempt: [['at', 'prefix', '〜へ（ad-）'], ['tempt', 'root', '試す']],
  attend: [['at', 'prefix', '〜の方へ（ad-）'], ['tend', 'root', '伸ばす・向ける（心を向ける→出席）']],
  attract: [['at', 'prefix', '〜の方へ（ad-）'], ['tract', 'root', '引く']],
  attribute: [['at', 'prefix', '〜へ（ad-）'], ['tribute', 'root', '与える（trib）']],
  audience: [['audi', 'root', '聞く'], ['ence', 'suffix', '〜すること・人々']],
  audit: [['aud', 'root', '聞く（会計報告を聞いて監査する）'], ['it', 'suffix', '行為']],
  authorize: [['author', 'root', '生み出す人・権威（aug）'], ['ize', 'suffix', '〜する']],
  available: [['a', 'prefix', '〜へ（ad-）'], ['vail', 'root', '価値・力（val）'], ['able', 'suffix', '〜できる']],
  avoid: [['a', 'prefix', '外へ（ex-）'], ['void', 'root', '空にする（避けて空ける）']],
  balance: [['bi', 'prefix', '2つの'], ['lance', 'root', '皿（天秤の2枚の皿）']],
  benefit: [['bene', 'prefix', '良い'], ['fit', 'root', '作る・行う（fac）']],
  budget: [['budg', 'root', '革袋（中のお金）'], ['et', 'suffix', '小さいもの']],
  calculate: [['calcul', 'root', '小石（小石で計算した）'], ['ate', 'suffix', '〜する']],
  cancel: [['cancel', 'root', '格子（格子線を引いて取り消す）']],
  candidate: [['candid', 'root', '白い（古代ローマの白い服）'], ['ate', 'suffix', '〜の人']],
  capable: [['cap', 'root', 'つかむ・収容する'], ['able', 'suffix', '〜できる']],
  capacity: [['cap', 'root', 'つかむ・収容する'], ['acity', 'suffix', '性質・能力']],
  capital: [['capit', 'root', '頭（cap：主要な都市・元手）'], ['al', 'suffix', '〜の']],
  category: [['cata', 'prefix', '下に・完全に'], ['gory', 'root', '公に語る（agora）']],
  celebrate: [['celebr', 'root', '大勢集まる・有名な'], ['ate', 'suffix', '〜する']],
  certificate: [['cert', 'root', '確かな'], ['fic', 'root', '作る（fac）'], ['ate', 'suffix', 'もの・証明書']],
  challenge: [['chal', 'root', '異議を唱える（calumnia）'], ['lenge', 'suffix', '行為']],
  circumstance: [['circum', 'prefix', '周囲に'], ['st', 'root', '立つ（sta：周囲に立つ状況）'], ['ance', 'suffix', '状態']],
  collaborate: [['col', 'prefix', '共に（con-）'], ['labor', 'root', '働く'], ['ate', 'suffix', '〜する']],
  collapse: [['col', 'prefix', '完全に（con-）'], ['lapse', 'root', '滑る・落ちる']],
  colleague: [['col', 'prefix', '共に（con-）'], ['league', 'root', '選ばれた・結ばれた（leg）']],
  collect: [['col', 'prefix', '共に（con-）'], ['lect', 'root', '集める・選ぶ']],
  combine: [['com', 'prefix', '共に'], ['bi', 'root', '2つ'], ['ne', 'suffix', '動詞語尾']],
  commence: [['com', 'prefix', '共に'], ['mence', 'root', '始める（init）']],
  commerce: [['com', 'prefix', '共に'], ['merce', 'root', '商品・取引（merc）']],
  commit: [['com', 'prefix', '共に・完全に'], ['mit', 'root', '送る・委ねる']],
  committee: [['com', 'prefix', '共に'], ['mit', 'root', '委ねる'], ['tee', 'suffix', '〜される側・団']],
  communicate: [['com', 'prefix', '共に'], ['mun', 'root', '共有する・義務'], ['ic', 'suffix', '〜の'], ['ate', 'suffix', '〜する']],
  commute: [['com', 'prefix', '完全に'], ['mute', 'root', '変える・交換する（mut）']],
  company: [['com', 'prefix', '共に'], ['pan', 'root', 'パン（一緒にパンを食べる仲間）'], ['y', 'suffix', '集合・状態']],
  compare: [['com', 'prefix', '共に'], ['pare', 'root', '等しい（par）']],
  compatible: [['com', 'prefix', '共に'], ['pat', 'root', '感じる・耐える（path）'], ['ible', 'suffix', '〜できる']],
  compensate: [['com', 'prefix', '共に・完全に'], ['pens', 'root', '重さを量る・払う'], ['ate', 'suffix', '〜する']],
  compete: [['com', 'prefix', '共に'], ['pete', 'root', '求める・目指す（pet）']],
  compile: [['com', 'prefix', '共に'], ['pile', 'root', '積み上げる']],
  complain: [['com', 'prefix', '強く'], ['plain', 'root', '胸を打つ・嘆く']],
  complement: [['com', 'prefix', '完全に'], ['ple', 'root', '満たす（欠けを補う）'], ['ment', 'suffix', 'もの']],
  complete: [['com', 'prefix', '完全に'], ['plete', 'root', '満たす（ple）']],
  complex: [['com', 'prefix', '共に'], ['plex', 'root', '折る・編む（plic：絡み合った）']],
  compliment: [['com', 'prefix', '完全に'], ['pli', 'root', '満たす（礼儀を果たす→褒め言葉）'], ['ment', 'suffix', 'こと']],
  comply: [['com', 'prefix', '完全に'], ['ply', 'root', '満たす（ple：要望を満たす→従う）']],
  component: [['com', 'prefix', '共に'], ['pon', 'root', '置く（pos）'], ['ent', 'suffix', '〜するもの']],
  compose: [['com', 'prefix', '共に'], ['pose', 'root', '置く']],
  comprehensive: [['com', 'prefix', '完全に'], ['prehens', 'root', 'つかむ（すべてをつかむ→包括的）'], ['ive', 'suffix', '〜の性質の']],
  compromise: [['com', 'prefix', '共に'], ['pro', 'prefix', '前もって'], ['mise', 'root', '送る・約束する（mit）']],
  concentrate: [['con', 'prefix', '共に'], ['centr', 'root', '中心'], ['ate', 'suffix', '〜する']],
  concept: [['con', 'prefix', '共に'], ['cept', 'root', 'つかむ（cap：頭の中でつかんだ概念）']],
  concern: [['con', 'prefix', '共に'], ['cern', 'root', '分ける・関わる']],
  conclude: [['con', 'prefix', '完全に'], ['clude', 'root', '閉じる（clud）']],
  condition: [['con', 'prefix', '共に'], ['dit', 'root', '言う・定める（dic）'], ['ion', 'suffix', '状態']],
  conduct: [['con', 'prefix', '共に'], ['duct', 'root', '導く']],
  conference: [['con', 'prefix', '共に'], ['fer', 'root', '運ぶ・持ち寄る'], ['ence', 'suffix', 'こと・場']],
  confident: [['con', 'prefix', '完全に'], ['fid', 'root', '信じる'], ['ent', 'suffix', '〜な']],
  confirm: [['con', 'prefix', '完全に'], ['firm', 'root', '堅固な・確かな']],
  conflict: [['con', 'prefix', '共に'], ['flict', 'root', '打つ（ぶつかり合う）']],
  conform: [['con', 'prefix', '共に'], ['form', 'root', '形（同じ形に合わせる→従う）']],
  confront: [['con', 'prefix', '共に'], ['front', 'root', '額・正面（正面から向き合う）']],
  confuse: [['con', 'prefix', '共に'], ['fuse', 'root', '注ぐ（混ぜ合わせる→混乱させる）']],
  congratulate: [['con', 'prefix', '共に'], ['gratul', 'root', '喜ぶ（grat）'], ['ate', 'suffix', '〜する']],
  connect: [['con', 'prefix', '共に'], ['nect', 'root', '結ぶ']],
  consecutive: [['con', 'prefix', '共に・続いて'], ['secut', 'root', '続く（sequ）'], ['ive', 'suffix', '〜の']],
  consensus: [['con', 'prefix', '共に'], ['sens', 'root', '感じる（意見が一致）'], ['us', 'suffix', '名詞語尾']],
  consent: [['con', 'prefix', '共に'], ['sent', 'root', '感じる（同意する）']],
  consequence: [['con', 'prefix', '共に'], ['sequ', 'root', '続く（後から続いて起きる結果）'], ['ence', 'suffix', 'こと']],
  conserve: [['con', 'prefix', '完全に'], ['serve', 'root', '守る・保つ']],
  consider: [['con', 'prefix', 'じっくり'], ['sider', 'root', '星（星を観察する→熟考する）']],
  consist: [['con', 'prefix', '共に'], ['sist', 'root', '立つ（sta）']],
  consistent: [['con', 'prefix', '共に'], ['sist', 'root', '立つ（sta：一貫して立つ）'], ['ent', 'suffix', '〜な']],
  consolidate: [['con', 'prefix', '共に'], ['solid', 'root', '固い（固めて統合する）'], ['ate', 'suffix', '〜する']],
  constant: [['con', 'prefix', '共に'], ['st', 'root', '立つ（sta：変わらず立ち続ける）'], ['ant', 'suffix', '〜な']],
  constitute: [['con', 'prefix', '共に'], ['stitute', 'root', '立てる（sta）']],
  construct: [['con', 'prefix', '共に'], ['struct', 'root', '建てる・積む']],
  consult: [['con', 'prefix', '共に'], ['sult', 'root', '座る・熟考する']],
  consume: [['con', 'prefix', '完全に'], ['sume', 'root', '取る']],
  contact: [['con', 'prefix', '共に'], ['tact', 'root', '触れる']],
  contain: [['con', 'prefix', '共に・中に'], ['tain', 'root', '保つ（ten）']],
  contemporary: [['con', 'prefix', '共に'], ['tempor', 'root', '時間（同じ時代の）'], ['ary', 'suffix', '〜の']],
  content: [['con', 'prefix', '中に'], ['tent', 'root', '保つ（ten：中に収まった内容／満足）']],
  continue: [['con', 'prefix', '共に'], ['tin', 'root', '保つ（ten：つなぎ続ける）'], ['ue', 'suffix', '動詞語尾']],
  contract: [['con', 'prefix', '共に'], ['tract', 'root', '引く（引き合わせる→契約・縮む）']],
  contrary: [['contra', 'prefix', '反対に'], ['ary', 'suffix', '〜の']],
  contrast: [['contra', 'prefix', '反対に'], ['st', 'root', '立つ（sta：向かい合って立つ→対比）']],
  contribute: [['con', 'prefix', '共に'], ['tribute', 'root', '与える（trib）']],
  control: [['contra', 'prefix', '照らし合わせて'], ['rol', 'root', '巻物（帳簿を照合して管理）']],
  controversy: [['contro', 'prefix', '反対に'], ['vers', 'root', '向ける（意見が向かい合う→論争）'], ['y', 'suffix', '状態']],
  convenient: [['con', 'prefix', '共に'], ['ven', 'root', '来る（都合よく集まる）'], ['ient', 'suffix', '〜な']],
  convention: [['con', 'prefix', '共に'], ['vent', 'root', '来る（集まる→大会・慣習）'], ['ion', 'suffix', 'こと']],
  convert: [['con', 'prefix', '完全に'], ['vert', 'root', '向ける・変える']],
  convey: [['con', 'prefix', '共に'], ['vey', 'root', '道（via：道を通って運ぶ→伝える）']],
  convince: [['con', 'prefix', '完全に'], ['vince', 'root', '打ち勝つ（vinc）']],
  cooperate: [['co', 'prefix', '共に（con-）'], ['oper', 'root', '働く'], ['ate', 'suffix', '〜する']],
  coordinate: [['co', 'prefix', '共に'], ['ordin', 'root', '順序・整える'], ['ate', 'suffix', '〜する']],
  corporate: [['corpor', 'root', '体・団体（corp）'], ['ate', 'suffix', '〜の']],
  correct: [['cor', 'prefix', '完全に（con-）'], ['rect', 'root', 'まっすぐ・正しい']],
  correspond: [['cor', 'prefix', '共に（con-）'], ['re', 'prefix', '返して'], ['spond', 'root', '約束する・答える']],
  crucial: [['cruc', 'root', '十字（十字路の重大な岐路）'], ['ial', 'suffix', '〜の']],
  currency: [['curr', 'root', '走る・流れる（流通するお金）'], ['ency', 'suffix', '状態・もの']],
  current: [['curr', 'root', '走る・流れる（今流れている→現在の）'], ['ent', 'suffix', '〜な']],
  deadline: [['dead', 'word', '死んだ・動かない'], ['line', 'word', '線（越えられない限界線）']],
  debate: [['de', 'prefix', '下に・徹底的に'], ['bate', 'root', '打つ（bat：言葉を打ち合う）']],
  decade: [['dec', 'root', '10'], ['ade', 'suffix', '集合（10年間）']],
  decide: [['de', 'prefix', '離れて・完全に'], ['cide', 'root', '切る（迷いを断ち切る）']],
  declare: [['de', 'prefix', '完全に'], ['clare', 'root', '明らかな（clar）']],
  decline: [['de', 'prefix', '下に'], ['cline', 'root', '傾く']],
  decorate: [['decor', 'root', '適した・美しい（dec）'], ['ate', 'suffix', '〜する']],
  decrease: [['de', 'prefix', '下に'], ['crease', 'root', '増える（cre：下向きに変化→減少）']],
  dedicate: [['de', 'prefix', '完全に'], ['dic', 'root', '宣言する・捧げる'], ['ate', 'suffix', '〜する']],
  deduct: [['de', 'prefix', '離れて・下へ'], ['duct', 'root', '導く（差し引く）']],
  defect: [['de', 'prefix', '離れて・欠けて'], ['fect', 'root', '作る（fac）']],
  defend: [['de', 'prefix', '離れて'], ['fend', 'root', '打つ（打ち払って守る）']],
  defer: [['de', 'prefix', '離れて・後ろへ'], ['fer', 'root', '運ぶ（先延ばしにする）']],
  deficit: [['de', 'prefix', '欠けて'], ['fic', 'root', '作る・足りる（fac：不足している）'], ['it', 'suffix', '状態']],
  define: [['de', 'prefix', '完全に'], ['fine', 'root', '境界・終わり（fin）']],
  definite: [['de', 'prefix', '完全に'], ['fin', 'root', '境界（境界が明確な）'], ['ite', 'suffix', '〜の']],
  degree: [['de', 'prefix', '下に・段階'], ['gree', 'root', '歩み・段階（grad）']],
  delay: [['de', 'prefix', '後ろへ'], ['lay', 'root', '緩める・残す（lax）']],
  delegate: [['de', 'prefix', '離れて'], ['leg', 'root', '送る・任命する'], ['ate', 'suffix', '〜する・人']],
  deliberate: [['de', 'prefix', '完全に'], ['liber', 'root', '天秤で量る（よく量って決めた→意図的な）'], ['ate', 'suffix', '〜の']],
  deliver: [['de', 'prefix', '完全に'], ['liver', 'root', '自由にする・引き渡す（liber）']],
  demand: [['de', 'prefix', '完全に'], ['mand', 'root', '命じる・委ねる']],
  demonstrate: [['de', 'prefix', '完全に'], ['monstr', 'root', '示す'], ['ate', 'suffix', '〜する']],
  deny: [['de', 'prefix', '完全に'], ['ny', 'root', '否定する（neg）']],
  depart: [['de', 'prefix', '離れて'], ['part', 'root', '分ける・部分']],
  department: [['de', 'prefix', '分けて'], ['part', 'root', '部分'], ['ment', 'suffix', '組織・こと']],
  depend: [['de', 'prefix', '下に'], ['pend', 'root', 'ぶら下がる']],
  deposit: [['de', 'prefix', '下に'], ['posit', 'root', '置く（pos）']],
  depress: [['de', 'prefix', '下に'], ['press', 'root', '押す（気分や景気を押し下げる）']],
  derive: [['de', 'prefix', '離れて'], ['rive', 'root', '川・流れ（川から水を引く→由来する）']],
  describe: [['de', 'prefix', '下に・書き写して'], ['scribe', 'root', '書く']],
  deserve: [['de', 'prefix', '完全に'], ['serve', 'root', '仕える']],
  design: [['de', 'prefix', '下に・離れて'], ['sign', 'root', '印をつける']],
  designate: [['de', 'prefix', 'はっきりと'], ['sign', 'root', '印をつける'], ['ate', 'suffix', '〜する']],
  desire: [['de', 'prefix', '離れて'], ['sire', 'root', '星（sider：星に願う→強く望む）']],
  despite: [['de', 'prefix', '下に'], ['spite', 'root', '見る（spect：見下す→〜にもかかわらず）']],
  destination: [['de', 'prefix', '完全に'], ['stin', 'root', '立てる・定める（sta）'], ['ation', 'suffix', 'こと・場所']],
  destroy: [['de', 'prefix', '逆・崩す'], ['stroy', 'root', '建てる（struct）']],
  detail: [['de', 'prefix', '完全に'], ['tail', 'root', '切る（細かく切り分ける）']],
  detect: [['de', 'prefix', '取り除く'], ['tect', 'root', '覆う（覆いを取る→発見する）']],
  deteriorate: [['deterior', 'root', 'より悪い'], ['ate', 'suffix', '〜になる']],
  determine: [['de', 'prefix', '完全に'], ['termin', 'root', '境界・終わり'], ['e', 'suffix', '動詞語尾']],
  develop: [['de', 'prefix', '逆・開く'], ['velop', 'root', '包む（包みを開く→発展）']],
  device: [['de', 'prefix', '分けて'], ['vice', 'root', '分ける・工夫する（divid）']],
  devote: [['de', 'prefix', '完全に'], ['vote', 'root', '誓う（vow）']],
  diagnose: [['dia', 'prefix', '通して・離れて'], ['gnose', 'root', '知る（gno：見抜いて診断する）']],
  differ: [['dif', 'prefix', '離れて（dis-）'], ['fer', 'root', '運ぶ（別々に運ぶ→異なる）']],
  difficult: [['dif', 'prefix', '否定（dis-）'], ['fic', 'root', '作る・しやすい（fac）'], ['ult', 'suffix', '性質']],
  dimension: [['di', 'prefix', '離れて'], ['mens', 'root', '測る'], ['ion', 'suffix', 'こと・寸法']],
  diminish: [['di', 'prefix', '離れて'], ['min', 'root', '小さい'], ['ish', 'suffix', '〜する']],
  direct: [['di', 'prefix', '完全に'], ['rect', 'root', 'まっすぐ']],
  disappoint: [['dis', 'prefix', '否定・逆'], ['ap', 'prefix', '〜へ'], ['point', 'root', '定める（期待を外す）']],
  disaster: [['dis', 'prefix', '悪い・離れて'], ['aster', 'root', '星（星回りが悪い→災難）']],
  discard: [['dis', 'prefix', '離れて'], ['card', 'word', 'カード（手札を捨てる）']],
  discharge: [['dis', 'prefix', '離れて・下ろす'], ['charge', 'word', '荷を積む（荷を下ろす→放出・解雇）']],
  discipline: [['discip', 'root', '学ぶ（disciple）'], ['line', 'suffix', '教え・規律']],
  disclose: [['dis', 'prefix', '逆・開く'], ['close', 'word', '閉じる（閉じたものを開く→開示）']],
  discount: [['dis', 'prefix', '離れて・除く'], ['count', 'root', '数える（勘定から引く）']],
  discourage: [['dis', 'prefix', '奪う・逆'], ['courage', 'word', '勇気']],
  discover: [['dis', 'prefix', '逆・外す'], ['cover', 'word', '覆う（覆いを外す→発見する）']],
  discriminate: [['dis', 'prefix', '離れて'], ['crimin', 'root', '分ける・判断する（cern）'], ['ate', 'suffix', '〜する']],
  discuss: [['dis', 'prefix', 'バラバラに'], ['cuss', 'root', '揺さぶる・打つ']],
  disease: [['dis', 'prefix', '否定'], ['ease', 'word', '安楽（安楽でない状態→病気）']],
  dismiss: [['dis', 'prefix', '離れて'], ['miss', 'root', '送る（mit）']],
  dispatch: [['dis', 'prefix', '離れて'], ['patch', 'root', '足かせ（足かせを外して急派する）']],
  display: [['dis', 'prefix', '広げて'], ['play', 'root', '折る（plic：折りを広げる）']],
  dispose: [['dis', 'prefix', 'あちこちに'], ['pose', 'root', '置く']],
  dispute: [['dis', 'prefix', '別々に'], ['pute', 'root', '考える（put：意見が分かれる→論争）']],
  disrupt: [['dis', 'prefix', 'バラバラに'], ['rupt', 'root', '壊す・割る']],
  distinct: [['di', 'prefix', '離れて'], ['stinct', 'root', '刺す・印をつける（はっきり区別された）']],
  distinguish: [['di', 'prefix', '離れて'], ['stingu', 'root', '刺して印をつける'], ['ish', 'suffix', '〜する']],
  distribute: [['dis', 'prefix', 'あちこちに'], ['tribute', 'root', '与える（trib）']],
  district: [['dis', 'prefix', '離れて'], ['strict', 'root', '引く・縛る（管轄区）']],
  disturb: [['dis', 'prefix', '完全に'], ['turb', 'root', 'かき乱す']],
  diverse: [['di', 'prefix', '離れて（dis-）'], ['verse', 'root', '向ける（vert）']],
  divide: [['di', 'prefix', '2つに'], ['vide', 'root', '分ける']],
  document: [['doc', 'root', '教える・示す'], ['ment', 'suffix', 'もの・記録']],
  domestic: [['dom', 'root', '家'], ['estic', 'suffix', '〜に関する']],
  dominate: [['domin', 'root', '主人・家（dom）'], ['ate', 'suffix', '〜する']],
  donate: [['don', 'root', '与える'], ['ate', 'suffix', '〜する']],
  duplicate: [['du', 'prefix', '2つ'], ['plic', 'root', '折る・重ねる'], ['ate', 'suffix', '〜する']],
  durable: [['dur', 'root', '硬い・持ちこたえる'], ['able', 'suffix', '〜できる']],
  during: [['dur', 'root', '続く'], ['ing', 'suffix', '〜の間']],
  economy: [['eco', 'root', '家（oikos）'], ['nomy', 'root', '管理・法則']],
  edit: [['e', 'prefix', '外へ（ex-）'], ['dit', 'root', '与える・出す（dat）']],
  educate: [['e', 'prefix', '外へ（ex-）'], ['duc', 'root', '導く（才能を引き出す）'], ['ate', 'suffix', '〜する']],
  effect: [['ef', 'prefix', '外へ（ex-）'], ['fect', 'root', '作る（fac）']],
  efficient: [['ef', 'prefix', '外へ（ex-）'], ['fici', 'root', '作る・成す（fac）'], ['ent', 'suffix', '〜な']],
  effort: [['ef', 'prefix', '外へ（ex-）'], ['fort', 'root', '力・強い']],
  elaborate: [['e', 'prefix', '外へ・完全に（ex-）'], ['labor', 'root', '働く'], ['ate', 'suffix', '〜した']],
  elect: [['e', 'prefix', '外へ（ex-）'], ['lect', 'root', '選ぶ']],
  element: [['ele', 'root', '基本要素（L-M-Nの文字順とも）'], ['ment', 'suffix', 'もの']],
  elevate: [['e', 'prefix', '外へ・上へ'], ['lev', 'root', '軽い・持ち上げる'], ['ate', 'suffix', '〜する']],
  eligible: [['e', 'prefix', '外へ（ex-）'], ['lig', 'root', '選ぶ（lect）'], ['ible', 'suffix', '〜されうる']],
  eliminate: [['e', 'prefix', '外へ（ex-）'], ['limin', 'root', '敷居（敷居の外へ出す）'], ['ate', 'suffix', '〜する']],
  emerge: [['e', 'prefix', '外へ（ex-）'], ['merge', 'root', '沈む（水から出る）']],
  emit: [['e', 'prefix', '外へ（ex-）'], ['mit', 'root', '送る（放出する）']],
  emotion: [['e', 'prefix', '外へ'], ['mot', 'root', '動かす（心が動く）'], ['ion', 'suffix', 'こと']],
  emphasize: [['em', 'prefix', '中に'], ['phas', 'root', '見せる・光（はっきり見せる）'], ['ize', 'suffix', '〜する']],
  employ: [['em', 'prefix', '中に（en-）'], ['ploy', 'root', '折る・巻き込む（plic）']],
  enable: [['en', 'prefix', '〜にする'], ['able', 'root', 'できる']],
  enclose: [['en', 'prefix', '中に'], ['close', 'word', '閉じる']],
  encounter: [['en', 'prefix', '中に・向かって'], ['counter', 'prefix', '反対に（正面から出会う）']],
  encourage: [['en', 'prefix', '〜を与える'], ['courage', 'root', '勇気（cor＝心）']],
  endorse: [['en', 'prefix', '上に'], ['dorse', 'root', '背中（裏書きする→支持する）']],
  endure: [['en', 'prefix', '〜にする'], ['dure', 'root', '硬い・耐える（dur）']],
  enforce: [['en', 'prefix', '中に・〜にする'], ['force', 'word', '力']],
  engage: [['en', 'prefix', '中に'], ['gage', 'root', '誓約・約束']],
  enhance: [['en', 'prefix', '上に'], ['hance', 'root', '高い（alt）']],
  enormous: [['e', 'prefix', '外へ（ex-）'], ['norm', 'root', '基準・標準（基準を超えた）'], ['ous', 'suffix', '〜の']],
  enquire: [['en', 'prefix', '中に（in-）'], ['quire', 'root', '探す・尋ねる（quir）']],
  enroll: [['en', 'prefix', '中に'], ['roll', 'word', '名簿・巻物（名簿に載せる）']],
  ensure: [['en', 'prefix', '〜にする'], ['sure', 'word', '確かな']],
  enterprise: [['enter', 'prefix', '間に（inter-）'], ['prise', 'root', 'つかむ（prehend）']],
  entertain: [['enter', 'prefix', '間に（inter-）'], ['tain', 'root', '保つ（ten：客をもてなし引き留める）']],
  entire: [['in', 'prefix', '否定（不）'], ['tire', 'root', '触れる（無傷の→全体の）']],
  entitle: [['en', 'prefix', '〜を与える'], ['title', 'word', '称号・権利']],
  entrepreneur: [['entre', 'prefix', '間に（inter-）'], ['pren', 'root', 'つかむ（prehend：事業を引き受ける人）'], ['eur', 'suffix', '〜する人']],
  environment: [['en', 'prefix', '中に'], ['viron', 'root', '輪・囲む'], ['ment', 'suffix', 'こと・状態']],
  equip: [['e', 'prefix', '外へ'], ['quip', 'root', '船（船の装備を整える）']],
  equivalent: [['equi', 'root', '等しい'], ['val', 'root', '価値'], ['ent', 'suffix', '〜な']],
  establish: [['e', 'prefix', '強意'], ['stabl', 'root', '立つ・安定した（sta）'], ['ish', 'suffix', '〜する']],
  estate: [['e', 'prefix', '強意'], ['state', 'root', '立つ状態・財産（sta）']],
  estimate: [['estim', 'root', '価値を定める'], ['ate', 'suffix', '〜する']],
  evaluate: [['e', 'prefix', '外へ（ex-）'], ['valu', 'root', '価値（val）'], ['ate', 'suffix', '〜する']],
  event: [['e', 'prefix', '外へ（ex-）'], ['vent', 'root', '来る（外に現れた出来事）']],
  eventually: [['e', 'prefix', '外へ（ex-）'], ['vent', 'root', '来る（結果として出る）'], ['ual', 'suffix', '〜の'], ['ly', 'suffix', '〜に']],
  evidence: [['e', 'prefix', '外へ（ex-）'], ['vid', 'root', '見る（はっきり見える証拠）'], ['ence', 'suffix', 'こと']],
  evolve: [['e', 'prefix', '外へ（ex-）'], ['volve', 'root', '巻く・転がる（巻物を広げる→進化）']],
  exact: [['ex', 'prefix', '完全に'], ['act', 'root', '行う・測る（正確に量り出した）']],
  examine: [['ex', 'prefix', '外へ'], ['amin', 'root', '秤の針（正確に量る）'], ['e', 'suffix', '動詞語尾']],
  example: [['ex', 'prefix', '外へ'], ['ample', 'root', '取る（em：代表として取り出したもの）']],
  exceed: [['ex', 'prefix', '外へ・超えて'], ['ceed', 'root', '行く（ced）']],
  excel: [['ex', 'prefix', '外へ・超えて'], ['cel', 'root', '高い・そびえる']],
  except: [['ex', 'prefix', '外へ'], ['cept', 'root', '取る（cap：外に取り除く）']],
  excess: [['ex', 'prefix', '外へ・超えて'], ['cess', 'root', '行く（ced）']],
  exchange: [['ex', 'prefix', '外へ・互いに'], ['change', 'word', '変える']],
  excite: [['ex', 'prefix', '外へ'], ['cite', 'root', '呼び起こす（cit）']],
  exclude: [['ex', 'prefix', '外へ'], ['clude', 'root', '閉じる（clud：閉め出す）']],
  exclusive: [['ex', 'prefix', '外へ'], ['clus', 'root', '閉じる（他を閉め出す→独占的な）'], ['ive', 'suffix', '〜の']],
  excuse: [['ex', 'prefix', '外へ'], ['cuse', 'root', '原因・罪（caus：罪から解放する）']],
  execute: [['ex', 'prefix', '最後まで'], ['secute', 'root', '続く・追う（sequ）']],
  executive: [['ex', 'prefix', '最後まで'], ['secut', 'root', '続く・実行する（sequ）'], ['ive', 'suffix', '〜する人']],
  exempt: [['ex', 'prefix', '外へ'], ['empt', 'root', '取る（外に取り出して免除する）']],
  exercise: [['ex', 'prefix', '外へ'], ['erc', 'root', '囲い（囲いから出して動かす）'], ['ise', 'suffix', '動詞語尾']],
  exhaust: [['ex', 'prefix', '完全に'], ['haust', 'root', '汲み出す（すっかり汲み尽くす）']],
  exhibit: [['ex', 'prefix', '外へ'], ['hibit', 'root', '持つ（hab：外に掲げる→展示する）']],
  exist: [['ex', 'prefix', '外へ'], ['sist', 'root', '立つ（sta）']],
  expand: [['ex', 'prefix', '外へ'], ['pand', 'root', '広げる']],
  expect: [['ex', 'prefix', '外へ'], ['spect', 'root', '見る（外を見て待ち望む）']],
  expedite: [['ex', 'prefix', '外へ'], ['ped', 'root', '足（足の束縛を外す→促進する）'], ['ite', 'suffix', '〜する']],
  expense: [['ex', 'prefix', '外へ'], ['pense', 'root', '量る・払う（pend）']],
  experience: [['ex', 'prefix', '外へ'], ['peri', 'root', '試す'], ['ence', 'suffix', 'こと']],
  experiment: [['ex', 'prefix', '外へ'], ['peri', 'root', '試す'], ['ment', 'suffix', 'こと']],
  expert: [['ex', 'prefix', '完全に'], ['pert', 'root', '試した（peri：試して熟達した人）']],
  expire: [['ex', 'prefix', '外へ'], ['spire', 'root', '息をする（息が尽きる→期限切れ）']],
  explain: [['ex', 'prefix', '外へ'], ['plain', 'root', '平らな（平らにして分かりやすく）']],
  explicit: [['ex', 'prefix', '外へ'], ['plic', 'root', '折る（折りを広げた→明白な）'], ['it', 'suffix', '状態']],
  explore: [['ex', 'prefix', '外へ'], ['plore', 'root', '叫ぶ・探す']],
  export: [['ex', 'prefix', '外へ'], ['port', 'root', '運ぶ']],
  expose: [['ex', 'prefix', '外へ'], ['pose', 'root', '置く']],
  express: [['ex', 'prefix', '外へ'], ['press', 'root', '押す（押し出す→表現・急行）']],
  extend: [['ex', 'prefix', '外へ'], ['tend', 'root', '伸ばす']],
  extensive: [['ex', 'prefix', '外へ'], ['tens', 'root', '伸ばす（tend）'], ['ive', 'suffix', '〜の']],
  extent: [['ex', 'prefix', '外へ'], ['tent', 'root', '伸ばす（広がりの程度）']],
  external: [['exter', 'prefix', '外の（ex-）'], ['nal', 'suffix', '〜の']],
  extract: [['ex', 'prefix', '外へ'], ['tract', 'root', '引く']],
  extraordinary: [['extra', 'prefix', '外に・超えて'], ['ordin', 'root', '順序・普通'], ['ary', 'suffix', '〜の']],
  facility: [['fac', 'root', '作る・しやすい'], ['ility', 'suffix', '性質・設備']],
  factor: [['fact', 'root', '作る・行う（fac）'], ['or', 'suffix', '〜するもの']],
  faculty: [['fac', 'root', '行う力'], ['ulty', 'suffix', '能力・学部']],
  familiar: [['famil', 'root', '家族'], ['iar', 'suffix', '〜の（家族のように親しい）']],
  feature: [['feat', 'root', '作る（fac）'], ['ure', 'suffix', '状態・特徴']],
  finance: [['fin', 'root', '終わり（精算・支払い）'], ['ance', 'suffix', 'こと']],
  flexible: [['flex', 'root', '曲げる'], ['ible', 'suffix', '〜できる']],
  fluctuate: [['fluctu', 'root', '波（flu：波のように上下する）'], ['ate', 'suffix', '〜する']],
  forecast: [['fore', 'prefix', '前もって'], ['cast', 'word', '投げる・計算する']],
  former: [['form', 'prefix', '前の（fore-）'], ['er', 'suffix', 'より〜']],
  formula: [['form', 'root', '形・型'], ['ula', 'suffix', '小さいもの（決まった型・公式）']],
  fortune: [['fort', 'root', '偶然・運'], ['une', 'suffix', '状態']],
  frequent: [['frequ', 'root', '詰め込む・多い'], ['ent', 'suffix', '〜な']],
  fulfill: [['ful', 'word', '満ちた（full）'], ['fill', 'word', '満たす']],
  function: [['funct', 'root', '果たす・行う'], ['ion', 'suffix', 'こと・働き']],
  fundamental: [['fund', 'root', '底・基礎'], ['ment', 'suffix', 'もの'], ['al', 'suffix', '〜の']],
  furnish: [['furn', 'root', '整える・備える'], ['ish', 'suffix', '〜する']],
  generate: [['gener', 'root', '生む（gen）'], ['ate', 'suffix', '〜する']],
  generous: [['gener', 'root', '生まれ・高貴（gen）'], ['ous', 'suffix', '〜に満ちた']],
  genuine: [['genu', 'root', '生まれつきの（gen：本物の）'], ['ine', 'suffix', '〜の']],
  global: [['glob', 'root', '球（地球）'], ['al', 'suffix', '〜の']],
  gradual: [['grad', 'root', '歩み・段階'], ['ual', 'suffix', '〜の']],
  graduate: [['grad', 'root', '段階（学位の段階に進む）'], ['ate', 'suffix', '〜する・人']],
  grateful: [['grate', 'root', '喜ぶ・感謝（grat）'], ['ful', 'suffix', '〜に満ちた']],
  guarantee: [['guarant', 'root', '守る・保証（ward）'], ['ee', 'suffix', '名詞語尾']],
  hesitate: [['hes', 'root', 'くっつく・立ち止まる（her）'], ['itate', 'suffix', '〜する']],
  hospitality: [['hospit', 'root', '客（host）'], ['ality', 'suffix', '性質（もてなし）']],
  identify: [['ident', 'root', '同じ'], ['ify', 'suffix', '〜にする（同一と認める）']],
  ignore: [['ig', 'prefix', '否定（in-）'], ['nore', 'root', '知る（gno：知らないふりをする）']],
  illustrate: [['il', 'prefix', '中に（in-）'], ['lustr', 'root', '光・明るくする'], ['ate', 'suffix', '〜する']],
  immediate: [['im', 'prefix', '否定（in-）'], ['medi', 'root', '中間（間を置かない）'], ['ate', 'suffix', '〜の']],
  impact: [['im', 'prefix', '中に（in-）'], ['pact', 'root', '打ち込む・固める']],
  implement: [['im', 'prefix', '中に（in-）'], ['ple', 'root', '満たす'], ['ment', 'suffix', '道具・実行']],
  imply: [['im', 'prefix', '中に（in-）'], ['ply', 'root', '折る（plic：折り込む→ほのめかす）']],
  import: [['im', 'prefix', '中に（in-）'], ['port', 'root', '運ぶ']],
  impose: [['im', 'prefix', '上に（in-）'], ['pose', 'root', '置く（負担や税を上に置く→課す）']],
  impress: [['im', 'prefix', '中に（in-）'], ['press', 'root', '押す（心に押し付ける→印象づける）']],
  improve: [['im', 'prefix', '中に（in-）'], ['prove', 'root', '利益（prow：価値を高める）']],
  incentive: [['in', 'prefix', '中に'], ['cent', 'root', '歌う（cant：歌って鼓舞する→動機づけ）'], ['ive', 'suffix', '〜するもの']],
  incident: [['in', 'prefix', '上に'], ['cid', 'root', '落ちる（cad：降りかかる出来事）'], ['ent', 'suffix', 'こと']],
  incline: [['in', 'prefix', '〜の方へ'], ['cline', 'root', '傾く']],
  include: [['in', 'prefix', '中に'], ['clude', 'root', '閉じる（clud）']],
  income: [['in', 'prefix', '中へ'], ['come', 'word', '来る']],
  incorporate: [['in', 'prefix', '中に'], ['corpor', 'root', '体・団体（corp：1つの体に組み込む）'], ['ate', 'suffix', '〜する']],
  increase: [['in', 'prefix', '中に・増して'], ['crease', 'root', '成長する（cre）']],
  incredible: [['in', 'prefix', '否定（〜ない）'], ['cred', 'root', '信じる'], ['ible', 'suffix', '〜できる']],
  incur: [['in', 'prefix', '中に'], ['cur', 'root', '走る（損失などに突っ込む→被る）']],
  indicate: [['in', 'prefix', '〜に向かって'], ['dic', 'root', '言う・示す'], ['ate', 'suffix', '〜する']],
  individual: [['in', 'prefix', '否定（不）'], ['divid', 'root', '分ける（分けられない1人）'], ['ual', 'suffix', '〜の']],
  induce: [['in', 'prefix', '中へ'], ['duce', 'root', '導く（duct）']],
  industry: [['indu', 'prefix', '中に'], ['str', 'root', '積む・築く（struct）'], ['y', 'suffix', '状態']],
  inevitable: [['in', 'prefix', '否定'], ['e', 'prefix', '外へ'], ['vit', 'root', '避ける（避けられない）'], ['able', 'suffix', '〜できる']],
  infer: [['in', 'prefix', '中へ'], ['fer', 'root', '運ぶ（結論を導き出す）']],
  inflate: [['in', 'prefix', '中に'], ['flate', 'root', '吹く（空気を吹き込む→膨張）']],
  influence: [['in', 'prefix', '中に'], ['flu', 'root', '流れる'], ['ence', 'suffix', 'こと']],
  inform: [['in', 'prefix', '中に'], ['form', 'root', '形づくる（心に形を与える）']],
  ingredient: [['in', 'prefix', '中に'], ['gred', 'root', '歩む（grad：中に入る材料）'], ['ient', 'suffix', '〜するもの']],
  inhabit: [['in', 'prefix', '中に'], ['habit', 'root', '持つ・住む（hab）']],
  inherit: [['in', 'prefix', '中に'], ['her', 'root', '継ぐ・くっつく'], ['it', 'suffix', '動詞語尾']],
  initial: [['in', 'prefix', '中へ'], ['it', 'root', '行く（入り始め）'], ['ial', 'suffix', '〜の']],
  initiate: [['in', 'prefix', '中へ'], ['it', 'root', '行く'], ['iate', 'suffix', '〜する']],
  initiative: [['in', 'prefix', '中へ'], ['it', 'root', '行く'], ['ive', 'suffix', '〜する力・主導権']],
  inject: [['in', 'prefix', '中に'], ['ject', 'root', '投げる']],
  innovate: [['in', 'prefix', '中に'], ['nov', 'root', '新しい'], ['ate', 'suffix', '〜する']],
  inquire: [['in', 'prefix', '中に'], ['quire', 'root', '探す・求める（quir）']],
  insert: [['in', 'prefix', '中に'], ['sert', 'root', 'つなぐ・差し込む']],
  insight: [['in', 'prefix', '中を'], ['sight', 'word', '見る力（内側を見抜く洞察）']],
  insist: [['in', 'prefix', '上に'], ['sist', 'root', '立つ（sta：譲らず立ち続ける→主張）']],
  inspect: [['in', 'prefix', '中を'], ['spect', 'root', '見る']],
  inspire: [['in', 'prefix', '中に'], ['spire', 'root', '息を吹き込む']],
  install: [['in', 'prefix', '中に'], ['stall', 'root', '場所・席（sta）']],
  instance: [['in', 'prefix', '上に'], ['st', 'root', '立つ（sta：目の前に立つ例）'], ['ance', 'suffix', 'こと']],
  instant: [['in', 'prefix', '上に・すぐそばに'], ['st', 'root', '立つ（sta：切迫した→即座の）'], ['ant', 'suffix', '〜な']],
  instead: [['in', 'prefix', '〜に'], ['stead', 'root', '場所（〜の代わりに）']],
  institute: [['in', 'prefix', '中に'], ['stitute', 'root', '立てる（sta）']],
  instruct: [['in', 'prefix', '中に'], ['struct', 'root', '築く（知識を築く）']],
  instrument: [['in', 'prefix', '中に'], ['stru', 'root', '築く（struct）'], ['ment', 'suffix', '道具']],
  insurance: [['in', 'prefix', '〜にする'], ['sur', 'root', '確かな（sure）'], ['ance', 'suffix', 'こと']],
  integrate: [['integr', 'root', '完全な・損なわれていない'], ['ate', 'suffix', '〜する']],
  integrity: [['integr', 'root', '完全な・欠けのない（誠実さ）'], ['ity', 'suffix', '性質']],
  intellectual: [['inter', 'prefix', '間から'], ['lect', 'root', '選ぶ（知性で選び取る）'], ['ual', 'suffix', '〜の']],
  intend: [['in', 'prefix', '〜に向けて'], ['tend', 'root', '伸ばす']],
  intense: [['in', 'prefix', '強く'], ['tense', 'root', '伸ばす・張る（張り詰めた→激しい）']],
  interact: [['inter', 'prefix', '互いに'], ['act', 'root', '行う・働く']],
  interest: [['inter', 'prefix', '間に'], ['est', 'root', 'ある（be：間にある利害・関心）']],
  interfere: [['inter', 'prefix', '間に'], ['fere', 'root', '打つ（割り込んでぶつかる→干渉）']],
  interim: [['inter', 'prefix', '間に'], ['im', 'suffix', 'その間（暫定の）']],
  interior: [['inter', 'prefix', '内の'], ['ior', 'suffix', 'より〜（内部の）']],
  internal: [['inter', 'prefix', '内の'], ['nal', 'suffix', '〜の']],
  interpret: [['inter', 'prefix', '間に'], ['pret', 'root', '仲介する・価格（間に入って通訳・解釈）']],
  interrupt: [['inter', 'prefix', '間に'], ['rupt', 'root', '壊す・割る']],
  interval: [['inter', 'prefix', '間に'], ['val', 'root', '壁（壁と壁の間の間隔）']],
  intervene: [['inter', 'prefix', '間に'], ['vene', 'root', '来る（ven：間に入る→介入）']],
  introduce: [['intro', 'prefix', '中へ'], ['duce', 'root', '導く（duct）']],
  invent: [['in', 'prefix', '上に'], ['vent', 'root', '来る（偶然出くわす→発明する）']],
  inventory: [['in', 'prefix', '上に'], ['vent', 'root', '来る（見つけたもの一覧）'], ['ory', 'suffix', '場所・一覧']],
  invest: [['in', 'prefix', '中に'], ['vest', 'root', '衣服（資金をまとわせる）']],
  investigate: [['in', 'prefix', '中に'], ['vestig', 'root', '足跡（足跡を追う）'], ['ate', 'suffix', '〜する']],
  invite: [['in', 'prefix', '中へ'], ['vite', 'root', '望む・呼ぶ']],
  invoice: [['in', 'prefix', '送る（en-）'], ['voice', 'root', '道（via：発送品目書）']],
  involve: [['in', 'prefix', '中に'], ['volve', 'root', '巻く・回す']],
  isolate: [['isol', 'root', '島（insula：島のように切り離す）'], ['ate', 'suffix', '〜する']],
  issue: [['is', 'prefix', '外へ（ex-）'], ['sue', 'root', '行く（外へ出る→発行・問題）']],
  itinerary: [['itiner', 'root', '旅・道（it＝行く）'], ['ary', 'suffix', 'もの（旅程表）']],
  justify: [['just', 'root', '正しい'], ['ify', 'suffix', '〜にする（正当化する）']],
  legislation: [['leg', 'root', '法'], ['is', 'suffix', '連結'], ['lat', 'root', '運ぶ・提案する'], ['ion', 'suffix', 'こと']],
  legitimate: [['leg', 'root', '法'], ['itim', 'suffix', '〜にかなった'], ['ate', 'suffix', '〜の']],
  liable: [['li', 'root', '縛る（lig：法的義務に縛られる）'], ['able', 'suffix', '〜されうる']],
  liaison: [['liais', 'root', '結ぶ（lig：人と人をつなぐ連絡係）'], ['on', 'suffix', '名詞語尾']],
  license: [['lic', 'root', '許される'], ['ense', 'suffix', 'こと・許可証']],
  locate: [['loc', 'root', '場所'], ['ate', 'suffix', '〜する']],
  luxury: [['lux', 'root', '過剰・豊かさ'], ['ury', 'suffix', '状態']],
  magnificent: [['magn', 'root', '大きい'], ['fic', 'root', '作る（fac）'], ['ent', 'suffix', '〜な']],
  maintain: [['main', 'root', '手（man）'], ['tain', 'root', '保つ（ten：手で支え続ける）']],
  major: [['maj', 'root', 'より大きい（magn）'], ['or', 'suffix', '比較級']],
  manage: [['man', 'root', '手（手綱をさばく）'], ['age', 'suffix', '行為']],
  mandatory: [['mand', 'root', '命じる'], ['atory', 'suffix', '〜の性質の']],
  manual: [['manu', 'root', '手'], ['al', 'suffix', '〜の（手作業の・手引き）']],
  manufacture: [['manu', 'root', '手（man）'], ['fact', 'root', '作る（fac）'], ['ure', 'suffix', 'こと']],
  material: [['mater', 'root', '母・元になる木'], ['ial', 'suffix', '〜の']],
  mature: [['matur', 'root', '熟した']],
  maximum: [['max', 'root', '最大の'], ['imum', 'suffix', '最上級']],
  measure: [['meas', 'root', '測る（mens）'], ['ure', 'suffix', 'こと・尺度']],
  mechanism: [['mechan', 'root', '機械・仕掛け'], ['ism', 'suffix', '仕組み']],
  mediate: [['medi', 'root', '中間（間に入る→仲介する）'], ['ate', 'suffix', '〜する']],
  medium: [['medi', 'root', '中間'], ['um', 'suffix', 'もの（媒体）']],
  mention: [['ment', 'root', '心・思い出す（mem）'], ['ion', 'suffix', 'こと']],
  merchandise: [['merch', 'root', '商品・取引（merc）'], ['and', 'suffix', '名詞形成'], ['ise', 'suffix', '集合']],
  merge: [['merge', 'root', '沈む・溶け込む（合併する）']],
  merit: [['mer', 'root', '稼ぐ・値する'], ['it', 'suffix', 'こと']],
  method: [['meta', 'prefix', '後に・沿って'], ['hod', 'root', '道（道筋→方法）']],
  migrate: [['migr', 'root', '移動する'], ['ate', 'suffix', '〜する']],
  minimum: [['min', 'root', '小さい'], ['imum', 'suffix', '最上級']],
  minor: [['min', 'root', 'より小さい'], ['or', 'suffix', '比較級']],
  mission: [['miss', 'root', '送る（mit：送り出された使命）'], ['ion', 'suffix', 'こと']],
  mobile: [['mob', 'root', '動く'], ['ile', 'suffix', '〜できる']],
  moderate: [['moder', 'root', '尺度・節度（mod）'], ['ate', 'suffix', '〜の']],
  modify: [['mod', 'root', '尺度・形'], ['ify', 'suffix', '〜にする']],
  monitor: [['mon', 'root', '警告する・見守る'], ['itor', 'suffix', '〜する人・装置']],
  monopoly: [['mono', 'prefix', '1つの'], ['poly', 'root', '売る（1社だけで売る→独占）']],
  mortgage: [['mort', 'root', '死'], ['gage', 'root', '誓約・抵当（返済で消滅する抵当）']],
  motivate: [['mot', 'root', '動かす'], ['iv', 'suffix', '〜の性質'], ['ate', 'suffix', '〜する']],
  multiple: [['multi', 'prefix', '多くの'], ['ple', 'root', '折る・倍（plic）']],
  municipal: [['muni', 'root', '義務・公（mun）'], ['cip', 'root', '取る（cap：自治を担う市の）'], ['al', 'suffix', '〜の']],
  mutual: [['mut', 'root', '交換する（互いにやり取りする）'], ['ual', 'suffix', '〜の']],
  necessary: [['ne', 'prefix', '否定'], ['cess', 'root', '譲る（ced：譲れない→必要な）'], ['ary', 'suffix', '〜の']],
  neglect: [['neg', 'prefix', '否定（〜ない）'], ['lect', 'root', '選ぶ・拾う（拾い上げない→無視）']],
  negotiate: [['neg', 'prefix', '否定（〜でない）'], ['oti', 'root', '暇（暇をなくして仕事・交渉する）'], ['ate', 'suffix', '〜する']],
  neutral: [['neutr', 'root', 'どちらでもない'], ['al', 'suffix', '〜の']],
  nominate: [['nomin', 'root', '名前'], ['ate', 'suffix', '〜する（名前を挙げる）']],
  notify: [['not', 'root', '知る・印'], ['ify', 'suffix', '〜にする']],
  notion: [['not', 'root', '知る'], ['ion', 'suffix', 'こと（考え・概念）']],
  novel: [['nov', 'root', '新しい'], ['el', 'suffix', '名詞・形容詞']],
  numerous: [['numer', 'root', '数'], ['ous', 'suffix', '〜に満ちた']],
  object: [['ob', 'prefix', '向かって・反対に'], ['ject', 'root', '投げる']],
  oblige: [['ob', 'prefix', '〜に向かって'], ['lige', 'root', '縛る（lig）']],
  observe: [['ob', 'prefix', '〜に向かって'], ['serve', 'root', '守る・見守る']],
  obsolete: [['ob', 'prefix', '離れて'], ['sol', 'root', '慣れる（使われなくなった→時代遅れの）'], ['ete', 'suffix', '状態']],
  obstacle: [['ob', 'prefix', '前に・反対に'], ['st', 'root', '立つ（sta：前に立ちふさがる障害）'], ['acle', 'suffix', 'もの']],
  obtain: [['ob', 'prefix', '〜に向かって'], ['tain', 'root', '保つ（ten）']],
  obvious: [['ob', 'prefix', '前に'], ['vi', 'root', '道（via：道の上にあって丸見え）'], ['ous', 'suffix', '〜な']],
  occasion: [['oc', 'prefix', '〜に向かって（ob-）'], ['cas', 'root', '落ちる（cad：降りかかる出来事）'], ['ion', 'suffix', 'こと']],
  occupy: [['oc', 'prefix', '〜に向かって（ob-）'], ['cup', 'root', 'つかむ（cap）'], ['y', 'suffix', '動詞語尾']],
  occur: [['oc', 'prefix', '〜に向かって（ob-）'], ['cur', 'root', '走る（偶然ぶつかる→起こる）']],
  offend: [['of', 'prefix', '向かって（ob-）'], ['fend', 'root', '打つ（感情を傷つける）']],
  offer: [['of', 'prefix', '前に（ob-）'], ['fer', 'root', '運ぶ']],
  office: [['of', 'prefix', '〜へ（ob-）'], ['fice', 'root', '行う（fac：職務・事務所）']],
  omit: [['o', 'prefix', '離れて（ob-）'], ['mit', 'root', '送る（放っておく→省く）']],
  operate: [['oper', 'root', '働く'], ['ate', 'suffix', '〜する']],
  opinion: [['opin', 'root', '考える・思う'], ['ion', 'suffix', 'こと']],
  opponent: [['op', 'prefix', '反対に（ob-）'], ['pon', 'root', '置く（pos）'], ['ent', 'suffix', '〜する人']],
  opportunity: [['op', 'prefix', '〜に向かって（ob-）'], ['port', 'root', '港（港へ吹く順風）'], ['unity', 'suffix', '状態']],
  oppose: [['op', 'prefix', '反対に（ob-）'], ['pose', 'root', '置く']],
  optimistic: [['optim', 'root', '最良の'], ['istic', 'suffix', '〜の性質の']],
  option: [['opt', 'root', '選ぶ'], ['ion', 'suffix', 'こと']],
  ordinary: [['ordin', 'root', '順序・規則'], ['ary', 'suffix', '〜の']],
  organize: [['organ', 'root', '道具・器官'], ['ize', 'suffix', '〜する']],
  orient: [['ori', 'root', '昇る（太陽の昇る東→方向づけ）'], ['ent', 'suffix', '名詞・動詞']],
  origin: [['ori', 'root', '昇る・生じる'], ['gin', 'suffix', '名詞語尾']],
  outcome: [['out', 'prefix', '外へ'], ['come', 'word', '来る（結果として出てくるもの）']],
  outline: [['out', 'prefix', '外の'], ['line', 'word', '線（輪郭・概要）']],
  outlook: [['out', 'prefix', '外を'], ['look', 'word', '見る（見通し・眺め）']],
  output: [['out', 'prefix', '外へ'], ['put', 'word', '出す（産出・出力）']],
  outstanding: [['out', 'prefix', '外へ・超えて'], ['stand', 'word', '立つ（抜きん出て立つ→傑出した・未払いの）'], ['ing', 'suffix', '〜している']],
  overcome: [['over', 'prefix', '越えて'], ['come', 'word', '来る（乗り越える）']],
  overlook: [['over', 'prefix', '上から・越えて'], ['look', 'word', '見る（見下ろす・見落とす）']],
  oversee: [['over', 'prefix', '上から'], ['see', 'word', '見る（監督する）']],
  overwhelm: [['over', 'prefix', '上から覆って'], ['whelm', 'root', '覆う・ひっくり返す']],
  participate: [['part', 'root', '部分'], ['cip', 'root', '取る（cap）'], ['ate', 'suffix', '〜する']],
  particular: [['part', 'root', '部分'], ['icul', 'suffix', '小さい'], ['ar', 'suffix', '〜の']],
  passenger: [['pass', 'root', '通る'], ['enger', 'suffix', '〜する人']],
  patient: [['pat', 'root', '耐える・苦しむ（path）'], ['ient', 'suffix', '〜な・人']],
  patron: [['patr', 'root', '父（保護者→後援者・常連客）'], ['on', 'suffix', '人']],
  penalty: [['pen', 'root', '罰（pain）'], ['alty', 'suffix', '状態・もの']],
  pending: [['pend', 'root', 'ぶら下がる（宙吊りで未決の）'], ['ing', 'suffix', '〜している']],
  penetrate: [['penetr', 'root', '奥へ入る'], ['ate', 'suffix', '〜する']],
  pension: [['pens', 'root', '量る・払う（pend：定期的に払う年金）'], ['ion', 'suffix', 'こと']],
  perceive: [['per', 'prefix', '完全に・通して'], ['ceive', 'root', 'つかむ（cap）']],
  percent: [['per', 'prefix', '〜ごとに'], ['cent', 'root', '100']],
  perfect: [['per', 'prefix', '完全に'], ['fect', 'root', '作る（fac）']],
  perform: [['per', 'prefix', '完全に'], ['form', 'root', '形づくる・果たす']],
  permanent: [['per', 'prefix', '通して・ずっと'], ['man', 'root', '留まる'], ['ent', 'suffix', '〜な']],
  permit: [['per', 'prefix', '通して'], ['mit', 'root', '送る（通すことを許す）']],
  persist: [['per', 'prefix', '最後まで'], ['sist', 'root', '立つ（sta：最後まで立ち続ける）']],
  personal: [['person', 'root', '人・仮面'], ['al', 'suffix', '〜の']],
  personnel: [['person', 'root', '人'], ['nel', 'suffix', '集合（全職員・人事）']],
  perspective: [['per', 'prefix', '通して'], ['spect', 'root', '見る（見通し・視点）'], ['ive', 'suffix', 'もの']],
  persuade: [['per', 'prefix', '完全に'], ['suade', 'root', '勧める（甘い言葉で説く）']],
  phenomenon: [['phen', 'root', '現れる・見える'], ['omenon', 'suffix', 'もの（現象）']],
  pioneer: [['pion', 'root', '歩兵・足（ped：先陣を切る人）'], ['eer', 'suffix', '〜する人']],
  pledge: [['pledge', 'root', '保証・誓約']],
  policy: [['poli', 'root', '都市・国家（polis）'], ['cy', 'suffix', '状態・方針']],
  pollute: [['pol', 'prefix', '前へ'], ['lute', 'root', '泥・汚す']],
  popular: [['popul', 'root', '人々（pop）'], ['ar', 'suffix', '〜の']],
  portable: [['port', 'root', '運ぶ'], ['able', 'suffix', '〜できる']],
  portion: [['port', 'root', '部分（part）'], ['ion', 'suffix', 'もの']],
  position: [['pos', 'root', '置く'], ['ition', 'suffix', 'こと・位置']],
  positive: [['pos', 'root', '置く（明確に据えられた→前向き・確実）'], ['itive', 'suffix', '〜の']],
  possess: [['pos', 'root', '力（pot）'], ['sess', 'root', '座る（sed：主人として座る→所有する）']],
  possible: [['poss', 'root', '力・できる（pot）'], ['ible', 'suffix', '〜できる']],
  postpone: [['post', 'prefix', '後ろへ'], ['pone', 'root', '置く（pos）']],
  potential: [['pot', 'root', '力・できる'], ['ent', 'suffix', '〜な'], ['ial', 'suffix', '〜の']],
  practical: [['pract', 'root', '行う・実践'], ['ical', 'suffix', '〜に関する']],
  precaution: [['pre', 'prefix', '前もって'], ['caut', 'root', '用心する'], ['ion', 'suffix', 'こと']],
  precede: [['pre', 'prefix', '前に'], ['cede', 'root', '行く（ced）']],
  precious: [['preci', 'root', '価値（price）'], ['ous', 'suffix', '〜に満ちた']],
  precise: [['pre', 'prefix', '前もって・先端を'], ['cise', 'root', '切る（cis：きっちり切りそろえた→正確な）']],
  predict: [['pre', 'prefix', '前に'], ['dict', 'root', '言う']],
  prefer: [['pre', 'prefix', '前に'], ['fer', 'root', '運ぶ（前に持ち出す→好む）']],
  prejudice: [['pre', 'prefix', '前に'], ['jud', 'root', '判断する（調べる前に判断→偏見）'], ['ice', 'suffix', 'こと']],
  preliminary: [['pre', 'prefix', '前に'], ['limin', 'root', '敷居（本題の敷居の前→予備の）'], ['ary', 'suffix', '〜の']],
  premise: [['pre', 'prefix', '前に'], ['mise', 'root', '送る・置く（mit：前提／構内）']],
  premium: [['pre', 'prefix', '前に'], ['em', 'root', '取る（取り分・割増金・保険料）'], ['ium', 'suffix', 'もの']],
  prepare: [['pre', 'prefix', '前もって'], ['pare', 'root', '整える（par）']],
  prescribe: [['pre', 'prefix', '前もって'], ['scribe', 'root', '書く（処方・規定する）']],
  present: [['pre', 'prefix', '前に'], ['sent', 'root', 'ある（目の前にある）']],
  preserve: [['pre', 'prefix', '前もって'], ['serve', 'root', '守る']],
  preside: [['pre', 'prefix', '前に'], ['side', 'root', '座る（sed：先頭に座って議長を務める）']],
  president: [['pre', 'prefix', '前に'], ['sid', 'root', '座る（sed）'], ['ent', 'suffix', '〜する人']],
  presume: [['pre', 'prefix', '前もって'], ['sume', 'root', '取る（先取りして推定する）']],
  pretend: [['pre', 'prefix', '前に'], ['tend', 'root', '伸ばす（言い訳を前に広げる→ふりをする）']],
  prevail: [['pre', 'prefix', '前に・超えて'], ['vail', 'root', '強い（val：優勢になる・普及する）']],
  prevent: [['pre', 'prefix', '前に'], ['vent', 'root', '来る（先回りして防ぐ）']],
  previous: [['pre', 'prefix', '前に'], ['vi', 'root', '道（via）'], ['ous', 'suffix', '〜の']],
  primary: [['prim', 'root', '第一の'], ['ary', 'suffix', '〜の']],
  principal: [['prin', 'root', '第一の（prim）'], ['cip', 'root', '取る（cap：第一の地位→主要な・校長）'], ['al', 'suffix', '〜の']],
  principle: [['prin', 'root', '第一の'], ['cip', 'root', '取る（基本となる原則）'], ['le', 'suffix', '名詞語尾']],
  prior: [['prior', 'root', 'より前の']],
  priority: [['prior', 'root', 'より前の'], ['ity', 'suffix', '状態・こと']],
  private: [['priv', 'root', '個人の・公から離した'], ['ate', 'suffix', '〜の']],
  privilege: [['priv', 'root', '個人の'], ['leg', 'root', '法（個人に与えられた特別な法→特権）'], ['e', 'suffix', '名詞語尾']],
  probable: [['prob', 'root', '試す・証明できる'], ['able', 'suffix', '〜できる']],
  procedure: [['pro', 'prefix', '前へ'], ['ced', 'root', '行く（進む手順）'], ['ure', 'suffix', 'こと']],
  proceed: [['pro', 'prefix', '前へ'], ['ceed', 'root', '行く（ced）']],
  process: [['pro', 'prefix', '前へ'], ['cess', 'root', '行く（ced）']],
  produce: [['pro', 'prefix', '前へ'], ['duce', 'root', '導く（duct）']],
  profession: [['pro', 'prefix', '公に・前で'], ['fess', 'root', '語る（公言する専門職）'], ['ion', 'suffix', 'こと']],
  proficient: [['pro', 'prefix', '前へ'], ['fici', 'root', '作る・進む（fac）'], ['ent', 'suffix', '〜な']],
  profile: [['pro', 'prefix', '前に'], ['file', 'root', '線（fil：輪郭線→横顔・概要）']],
  profit: [['pro', 'prefix', '前へ'], ['fit', 'root', '作る・進む（fac）']],
  profound: [['pro', 'prefix', '前へ・遠く'], ['found', 'root', '底（fund：底が深い→深い）']],
  program: [['pro', 'prefix', '前に'], ['gram', 'root', '書く（事前に書かれた予定表）']],
  progress: [['pro', 'prefix', '前へ'], ['gress', 'root', '歩む（grad）']],
  prohibit: [['pro', 'prefix', '前で'], ['hibit', 'root', '持つ・止める（hab）']],
  project: [['pro', 'prefix', '前へ'], ['ject', 'root', '投げる']],
  prominent: [['pro', 'prefix', '前へ'], ['min', 'root', '突き出る（目立つ・著名な）'], ['ent', 'suffix', '〜な']],
  promise: [['pro', 'prefix', '前もって'], ['mise', 'root', '送る（mit）']],
  promote: [['pro', 'prefix', '前へ'], ['mote', 'root', '動かす（mov）']],
  prompt: [['pro', 'prefix', '前へ'], ['mpt', 'root', '取り出す（すぐに出せる→迅速な）']],
  pronounce: [['pro', 'prefix', '前へ・外へ'], ['nounce', 'root', '知らせる・発声する']],
  property: [['proper', 'root', '固有の・自分の'], ['ty', 'suffix', '性質・財産']],
  proportion: [['pro', 'prefix', '〜に応じて'], ['port', 'root', '部分（part：割り当てられた比率）'], ['ion', 'suffix', 'こと']],
  propose: [['pro', 'prefix', '前へ'], ['pose', 'root', '置く']],
  prospect: [['pro', 'prefix', '前を'], ['spect', 'root', '見る']],
  prosper: [['pro', 'prefix', '〜に従って'], ['sper', 'root', '希望（希望どおりに栄える）']],
  protect: [['pro', 'prefix', '前で'], ['tect', 'root', '覆う']],
  protest: [['pro', 'prefix', '公に・前で'], ['test', 'root', '証言する']],
  provide: [['pro', 'prefix', '前もって'], ['vide', 'root', '見る（vis：先を見越して備える）']],
  provision: [['pro', 'prefix', '前もって'], ['vis', 'root', '見る（備え・規定・供給）'], ['ion', 'suffix', 'こと']],
  provoke: [['pro', 'prefix', '外へ'], ['voke', 'root', '呼ぶ（voc：感情を呼び起こす→挑発）']],
  publish: [['publ', 'root', '人々・公（pop）'], ['ish', 'suffix', '〜する']],
  punctual: [['punct', 'root', '点（ぴったりその時刻の）'], ['ual', 'suffix', '〜の']],
  purchase: [['pur', 'prefix', '前へ（pro-）'], ['chase', 'root', '追いかける（手に入れる）']],
  purpose: [['pur', 'prefix', '前へ（pro-）'], ['pose', 'root', '置く（前に据えた目標）']],
  pursue: [['pur', 'prefix', '前へ（pro-）'], ['sue', 'root', '追う（sequ）']],
  qualify: [['qual', 'root', '質・どのような'], ['ify', 'suffix', '〜にする']],
  quality: [['qual', 'root', '質'], ['ity', 'suffix', '性質']],
  quantity: [['quant', 'root', 'どれくらいの量'], ['ity', 'suffix', '状態・量']],
  quarter: [['quart', 'root', '4分の1'], ['er', 'suffix', '名詞語尾']],
  quote: [['quote', 'root', 'いくつ・番号をつける（箇所を引く→引用・見積もり）']],
  radical: [['rad', 'root', '根（根っこからの→根本的な）'], ['ical', 'suffix', '〜の']],
  ratio: [['rat', 'root', '計算・理性（割合）'], ['io', 'suffix', '名詞語尾']],
  rational: [['rat', 'root', '計算・理性'], ['ional', 'suffix', '〜の']],
  react: [['re', 'prefix', '返して'], ['act', 'root', '行う・動く']],
  realize: [['real', 'word', '現実の'], ['ize', 'suffix', '〜にする（現実と悟る・実現する）']],
  recall: [['re', 'prefix', '戻して'], ['call', 'word', '呼ぶ（呼び戻す→思い出す・回収）']],
  receipt: [['re', 'prefix', '戻って'], ['ceipt', 'root', '取る（cap：受け取った証）']],
  receive: [['re', 'prefix', '戻って'], ['ceive', 'root', '取る（cap）']],
  recent: [['rec', 'root', '新しい・新鮮な'], ['ent', 'suffix', '〜な']],
  reception: [['re', 'prefix', '戻って'], ['cept', 'root', '取る（cap：迎え入れ→受付）'], ['ion', 'suffix', 'こと']],
  recession: [['re', 'prefix', '後ろへ'], ['cess', 'root', '行く（ced：後退→不況）'], ['ion', 'suffix', 'こと']],
  recognize: [['re', 'prefix', '再び'], ['cogn', 'root', '知る'], ['ize', 'suffix', '〜する']],
  recommend: [['re', 'prefix', '強意・再び'], ['com', 'prefix', '共に'], ['mend', 'root', '委ねる（mand）']],
  record: [['re', 'prefix', '再び'], ['cord', 'root', '心（心に留め直す）']],
  recover: [['re', 'prefix', '再び'], ['cover', 'root', '取る・手に入れる（cap）']],
  recruit: [['re', 'prefix', '再び'], ['cruit', 'root', '成長する・増やす（cre）']],
  reduce: [['re', 'prefix', '後ろへ・下へ'], ['duce', 'root', '導く（duct）']],
  refer: [['re', 'prefix', '戻して'], ['fer', 'root', '運ぶ']],
  refine: [['re', 'prefix', '再び'], ['fine', 'root', '終わらせる・純粋にする（洗練する）']],
  reflect: [['re', 'prefix', '跳ね返って'], ['flect', 'root', '曲げる']],
  reform: [['re', 'prefix', '再び'], ['form', 'root', '形づくる（作り直す→改革）']],
  refresh: [['re', 'prefix', '再び'], ['fresh', 'word', '新鮮な']],
  refund: [['re', 'prefix', '戻して'], ['fund', 'root', '注ぐ（お金を注ぎ返す）']],
  refuse: [['re', 'prefix', '後ろへ'], ['fuse', 'root', '注ぐ（突き返す）']],
  regard: [['re', 'prefix', '再び・じっと'], ['gard', 'root', '見る・見守る（ward）']],
  region: [['reg', 'root', '支配する・線を引く（領土・地域）'], ['ion', 'suffix', '場所']],
  register: [['re', 'prefix', '戻して'], ['gister', 'root', '運ぶ（gest：書き写して記録）']],
  regret: [['re', 'prefix', '再び'], ['gret', 'root', '嘆く']],
  regular: [['regul', 'root', '規則・定規（reg）'], ['ar', 'suffix', '〜の']],
  regulate: [['regul', 'root', '規則・まっすぐ（reg）'], ['ate', 'suffix', '〜する']],
  reimburse: [['re', 'prefix', '戻して'], ['im', 'prefix', '中に'], ['burse', 'root', '財布（財布に戻す→払い戻す）']],
  reinforce: [['re', 'prefix', '再び'], ['in', 'prefix', '中に'], ['force', 'word', '力（力を補強する）']],
  reject: [['re', 'prefix', '後ろへ'], ['ject', 'root', '投げる']],
  relate: [['re', 'prefix', '戻して'], ['late', 'root', '運ぶ（ferの過去分詞）']],
  relax: [['re', 'prefix', '再び・後ろへ'], ['lax', 'root', '緩める']],
  release: [['re', 'prefix', '後ろへ'], ['lease', 'root', '緩める（lax）']],
  relevant: [['re', 'prefix', '再び'], ['lev', 'root', '持ち上げる（助け起こす→関連する）'], ['ant', 'suffix', '〜な']],
  reliable: [['re', 'prefix', '完全に'], ['li', 'root', '結ぶ（lig：結びついて頼れる）'], ['able', 'suffix', '〜できる']],
  relief: [['re', 'prefix', '再び'], ['lief', 'root', '持ち上げる（lev：重荷を下ろす→安心）']],
  relieve: [['re', 'prefix', '再び'], ['lieve', 'root', '持ち上げる（lev）']],
  relocate: [['re', 'prefix', '再び'], ['loc', 'root', '場所'], ['ate', 'suffix', '〜する']],
  reluctant: [['re', 'prefix', '反対に'], ['luct', 'root', 'もがく（抵抗する→気が進まない）'], ['ant', 'suffix', '〜な']],
  rely: [['re', 'prefix', '完全に'], ['ly', 'root', '結ぶ（lig）']],
  remain: [['re', 'prefix', '後ろに'], ['main', 'root', '留まる（man）']],
  remark: [['re', 'prefix', '再び'], ['mark', 'word', '印（印をつけて注目・発言する）']],
  remedy: [['re', 'prefix', '再び'], ['med', 'root', '癒す（医療・対策）'], ['y', 'suffix', 'こと']],
  remember: [['re', 'prefix', '再び'], ['member', 'root', '記憶する（mem）']],
  remind: [['re', 'prefix', '再び'], ['mind', 'word', '心（心に浮かばせる）']],
  remote: [['re', 'prefix', '後ろへ・遠くへ'], ['mote', 'root', '動かす（mov）']],
  remove: [['re', 'prefix', '後ろへ・離れて'], ['move', 'word', '動かす']],
  renew: [['re', 'prefix', '再び'], ['new', 'word', '新しい']],
  renovate: [['re', 'prefix', '再び'], ['nov', 'root', '新しい'], ['ate', 'suffix', '〜する']],
  repair: [['re', 'prefix', '再び'], ['pair', 'root', '整える（par）']],
  repeat: [['re', 'prefix', '再び'], ['peat', 'root', '求める（pet）']],
  replace: [['re', 'prefix', '再び・元へ'], ['place', 'word', '置く']],
  reply: [['re', 'prefix', '返して'], ['ply', 'root', '折る（plic）']],
  report: [['re', 'prefix', '戻して'], ['port', 'root', '運ぶ']],
  represent: [['re', 'prefix', '再び'], ['pre', 'prefix', '前に'], ['sent', 'root', 'ある（目の前に示す）']],
  reputation: [['re', 'prefix', '繰り返し'], ['put', 'root', '考える（人々からどう思われるか→評判）'], ['ation', 'suffix', 'こと']],
  request: [['re', 'prefix', '再び・強く'], ['quest', 'root', '求める（quir）']],
  require: [['re', 'prefix', '再び・強く'], ['quire', 'root', '求める（quir）']],
  rescue: [['re', 'prefix', '完全に'], ['scue', 'root', '振り払う（ex-cuss：危険から救い出す）']],
  research: [['re', 'prefix', '何度も'], ['search', 'word', '探す']],
  resemble: [['re', 'prefix', '強意'], ['semble', 'root', '似ている（simil）']],
  reserve: [['re', 'prefix', '後ろに'], ['serve', 'root', '守る・取っておく']],
  reside: [['re', 'prefix', '後ろに・腰を下ろして'], ['side', 'root', '座る（sed：定住する）']],
  resign: [['re', 'prefix', '逆・戻す'], ['sign', 'root', '署名（署名を返上→辞職）']],
  resist: [['re', 'prefix', '反対に'], ['sist', 'root', '立つ（sta）']],
  resolve: [['re', 'prefix', '完全に'], ['solve', 'root', '解く']],
  resort: [['re', 'prefix', '再び'], ['sort', 'root', '出る・行く（頼って出向く場所・手段）']],
  resource: [['re', 'prefix', '再び'], ['source', 'root', '湧き上がる（surg）']],
  respect: [['re', 'prefix', '振り返って'], ['spect', 'root', '見る']],
  respond: [['re', 'prefix', '返して'], ['spond', 'root', '約束する・答える']],
  responsible: [['re', 'prefix', '返して'], ['spons', 'root', '答える（spond）'], ['ible', 'suffix', '〜できる']],
  restore: [['re', 'prefix', '再び'], ['store', 'root', '立てる・蓄える']],
  restrain: [['re', 'prefix', '後ろに'], ['strain', 'root', 'きつく引く（抑える）']],
  restrict: [['re', 'prefix', '後ろに'], ['strict', 'root', '引く・縛る']],
  result: [['re', 'prefix', '跳ね返って'], ['sult', 'root', '跳ぶ（sal）']],
  resume: [['re', 'prefix', '再び'], ['sume', 'root', '取る']],
  retail: [['re', 'prefix', '再び'], ['tail', 'root', '切る（小分けにして売る）']],
  retain: [['re', 'prefix', '後ろに'], ['tain', 'root', '保つ（ten）']],
  retire: [['re', 'prefix', '後ろへ'], ['tire', 'root', '引く（身を引く）']],
  retreat: [['re', 'prefix', '後ろへ'], ['treat', 'root', '引く（tract：退却する）']],
  retrieve: [['re', 'prefix', '再び'], ['trieve', 'root', '見つける（見つけ戻す→回収・検索）']],
  reveal: [['re', 'prefix', '逆（外す）'], ['veal', 'root', 'ベール（覆いを取る）']],
  revenue: [['re', 'prefix', '戻って'], ['ven', 'root', '来る'], ['ue', 'suffix', 'もの（戻ってくる収入）']],
  reverse: [['re', 'prefix', '後ろへ'], ['verse', 'root', '向ける（vert）']],
  review: [['re', 'prefix', '再び'], ['view', 'root', '見る（vis）']],
  revise: [['re', 'prefix', '再び'], ['vise', 'root', '見る（vis：見直す）']],
  revive: [['re', 'prefix', '再び'], ['vive', 'root', '生きる（viv）']],
  revolve: [['re', 'prefix', '再び・回って'], ['volve', 'root', '巻く・回る']],
  reward: [['re', 'prefix', '返して'], ['ward', 'root', '見守る・報いる']],
  satisfy: [['satis', 'root', '十分な（sat）'], ['fy', 'suffix', '〜にする（fac）']],
  schedule: [['sched', 'root', '切り離した紙片'], ['ule', 'suffix', '小さいもの（予定表の紙）']],
  section: [['sect', 'root', '切る（切り分けた部門）'], ['ion', 'suffix', 'こと・部分']],
  sector: [['sect', 'root', '切る（切り分けた分野）'], ['or', 'suffix', 'もの']],
  secure: [['se', 'prefix', '離れて・なしで'], ['cure', 'root', '心配（心配がない→安全な）']],
  segment: [['seg', 'root', '切る（sect）'], ['ment', 'suffix', 'もの（区分）']],
  select: [['se', 'prefix', '離れて'], ['lect', 'root', '選ぶ']],
  seminar: [['semin', 'root', '種（知識の種をまく場）'], ['ar', 'suffix', '場所']],
  senior: [['sen', 'root', '年老いた'], ['ior', 'suffix', 'より〜（年上の・上級の）']],
  sensitive: [['sens', 'root', '感じる'], ['itive', 'suffix', '〜しやすい']],
  separate: [['se', 'prefix', '離れて'], ['par', 'root', '整える・分ける'], ['ate', 'suffix', '〜する']],
  sequence: [['sequ', 'root', '続く'], ['ence', 'suffix', 'こと（連続・順序）']],
  series: [['ser', 'root', 'つなぐ（つながった連続）'], ['ies', 'suffix', '集合']],
  session: [['sess', 'root', '座る（sed：座って開く会議・期間）'], ['ion', 'suffix', 'こと']],
  severe: [['se', 'prefix', 'なしで'], ['vere', 'root', '敬意・優しさ（厳格な・厳しい）']],
  significant: [['sign', 'root', '印'], ['fic', 'root', '作る（fac）'], ['ant', 'suffix', '〜な']],
  similar: [['simil', 'root', '似ている'], ['ar', 'suffix', '〜の']],
  simultaneous: [['simul', 'root', '同時に'], ['taneous', 'suffix', '〜の']],
  sincere: [['sin', 'prefix', 'なしで（sine）'], ['cere', 'root', '蝋（傷を隠す蝋がない→誠実な）']],
  situation: [['situ', 'root', '場所（site）'], ['ation', 'suffix', '状態']],
  solution: [['solut', 'root', '解く（solv）'], ['ion', 'suffix', 'こと']],
  sophisticated: [['soph', 'root', '知恵（洗練された・高度な）'], ['istic', 'suffix', '〜の'], ['ated', 'suffix', '〜された']],
  special: [['spec', 'root', '見る・種類（特別な種類）'], ['ial', 'suffix', '〜の']],
  specific: [['spec', 'root', '種類'], ['fic', 'root', '作る（fac：特定された）']],
  specify: [['spec', 'root', '見る・種類'], ['ify', 'suffix', '〜にする']],
  spectacular: [['spect', 'root', '見る（見る価値のある壮観な）'], ['acular', 'suffix', '〜の']],
  speculate: [['spec', 'root', '見る（見張り台から先を見通す→推測・投機）'], ['ul', 'suffix', '縮小'], ['ate', 'suffix', '〜する']],
  sponsor: [['spons', 'root', '約束する・保証する（spond）'], ['or', 'suffix', '〜する人']],
  spontaneous: [['spont', 'root', '自由意志'], ['aneous', 'suffix', '〜の（自発的な）']],
  stable: [['sta', 'root', '立つ（しっかり立つ→安定した）'], ['ble', 'suffix', '〜できる']],
  standard: [['stand', 'root', '立つ（基準として立てた旗）'], ['ard', 'suffix', '名詞語尾']],
  statistic: [['stat', 'root', '状態・国家（sta：国家の数値データ）'], ['istic', 'suffix', '〜に関する']],
  status: [['stat', 'root', '立つ状態（sta）'], ['us', 'suffix', '名詞語尾']],
  stimulate: [['stimul', 'root', '突き棒・刺激'], ['ate', 'suffix', '〜する']],
  strategy: [['strat', 'root', '軍隊'], ['egy', 'root', '導く（ag）']],
  strict: [['strict', 'root', 'きつく引く・縛る']],
  structure: [['struct', 'root', '建てる・積む'], ['ure', 'suffix', 'こと・構造']],
  subject: [['sub', 'prefix', '下に'], ['ject', 'root', '投げる（支配下に置く→主題・対象）']],
  submit: [['sub', 'prefix', '下に'], ['mit', 'root', '送る（目上の人の下に差し出す）']],
  subordinate: [['sub', 'prefix', '下に'], ['ordin', 'root', '順序・位'], ['ate', 'suffix', '〜の・人']],
  subscribe: [['sub', 'prefix', '下に'], ['scribe', 'root', '書く（下に署名する→定期購読）']],
  subsequent: [['sub', 'prefix', '下に・すぐ後に'], ['sequ', 'root', '続く'], ['ent', 'suffix', '〜な']],
  subsidiary: [['sub', 'prefix', '下に'], ['sid', 'root', '座る（sed：控えて支える→子会社・補助の）'], ['iary', 'suffix', '〜のもの']],
  subsidy: [['sub', 'prefix', '下に'], ['sid', 'root', '座る（後ろから支える補助金）'], ['y', 'suffix', 'こと']],
  substance: [['sub', 'prefix', '下に'], ['st', 'root', '立つ（sta：根底に立つ実体・物質）'], ['ance', 'suffix', 'こと']],
  substantial: [['sub', 'prefix', '下に'], ['st', 'root', '立つ（sta：土台・実体）'], ['ant', 'suffix', '〜な'], ['ial', 'suffix', '〜の']],
  substitute: [['sub', 'prefix', '下に・代わりに'], ['stitute', 'root', '立てる（sta）']],
  subtle: [['sub', 'prefix', '下に'], ['tle', 'root', '織る（text：細い糸で織った→微妙な）']],
  suburb: [['sub', 'prefix', '下に・近くに'], ['urb', 'root', '都市（都市のすぐ外→郊外）']],
  succeed: [['suc', 'prefix', '下に・続いて（sub-）'], ['ceed', 'root', '行く（ced）']],
  sufficient: [['suf', 'prefix', '下に（sub-）'], ['fici', 'root', '作る・満たす（fac）'], ['ent', 'suffix', '〜な']],
  suggest: [['sug', 'prefix', '下に（sub-）'], ['gest', 'root', '運ぶ（そっと下に持ち込む）']],
  summary: [['sum', 'root', '合計・頂点'], ['ary', 'suffix', 'もの（要約）']],
  summit: [['summ', 'root', '最も高い（sum）'], ['it', 'suffix', '点（頂上・首脳会議）']],
  superb: [['super', 'prefix', '上に・超えて'], ['b', 'root', '優れて（素晴らしい）']],
  superficial: [['super', 'prefix', '上に'], ['fic', 'root', '顔・表面（fac：表面だけの）'], ['ial', 'suffix', '〜の']],
  superior: [['super', 'prefix', '上の'], ['ior', 'suffix', 'より〜']],
  supervise: [['super', 'prefix', '上から'], ['vise', 'root', '見る（vis）']],
  supplement: [['sup', 'prefix', '下から（sub-）'], ['ple', 'root', '満たす（不足を補う）'], ['ment', 'suffix', 'もの']],
  supply: [['sup', 'prefix', '下から（sub-）'], ['ply', 'root', '満たす（ple）']],
  support: [['sup', 'prefix', '下から（sub-）'], ['port', 'root', '運ぶ・支える']],
  suppose: [['sup', 'prefix', '下に（sub-）'], ['pose', 'root', '置く（前提として下に置く）']],
  suppress: [['sup', 'prefix', '下に（sub-）'], ['press', 'root', '押す（押し殺す→抑圧）']],
  surface: [['sur', 'prefix', '上に（super-）'], ['face', 'word', '面・顔']],
  surpass: [['sur', 'prefix', '超えて（super-）'], ['pass', 'word', '通る（上回る）']],
  surplus: [['sur', 'prefix', '超えて（super-）'], ['plus', 'word', 'より多い（余剰）']],
  surprise: [['sur', 'prefix', '上から（super-）'], ['prise', 'root', 'つかむ（prehend：不意を突く）']],
  surrender: [['sur', 'prefix', '上に・渡して'], ['render', 'root', '返す・与える（引き渡す→降伏）']],
  surround: [['sur', 'prefix', '上に（super-）'], ['round', 'root', '波・周囲（取り囲む）']],
  survey: [['sur', 'prefix', '上から（super-）'], ['vey', 'root', '見る（vis）']],
  survive: [['sur', 'prefix', '超えて（super-）'], ['vive', 'root', '生きる（viv）']],
  suspect: [['su', 'prefix', '下から（sub-）'], ['spect', 'root', '見る（疑わしげに見る）']],
  suspend: [['sus', 'prefix', '下に（sub-）'], ['pend', 'root', '吊るす（宙吊りにする）']],
  sustain: [['sus', 'prefix', '下から（sub-）'], ['tain', 'root', '保つ（ten）']],
  symptom: [['sym', 'prefix', '共に'], ['ptom', 'root', '落ちる（一緒に起こる症状）']],
  technique: [['techn', 'root', '技術'], ['ique', 'suffix', '名詞語尾']],
  temporary: [['tempor', 'root', '時間（temp）'], ['ary', 'suffix', '〜の（一時的な）']],
  tenant: [['ten', 'root', '保つ・借りる'], ['ant', 'suffix', '〜する人（賃借人）']],
  tend: [['tend', 'root', '伸ばす・向かう']],
  tentative: [['tent', 'root', '試す（tempt）'], ['ative', 'suffix', '〜の性質の']],
  terminal: [['termin', 'root', '境界・終わり'], ['al', 'suffix', '〜の・終点']],
  terminate: [['termin', 'root', '境界・終わり'], ['ate', 'suffix', '〜する']],
  territory: [['terr', 'root', '土地'], ['itory', 'suffix', '場所・領域']],
  testify: [['test', 'root', '証人・証言'], ['ify', 'suffix', '〜する']],
  textile: [['text', 'root', '織る'], ['ile', 'suffix', 'もの（織物）']],
  theory: [['theor', 'root', '見る・観察する'], ['y', 'suffix', 'こと（理論）']],
  tolerate: [['toler', 'root', '持ち上げる・耐える'], ['ate', 'suffix', '〜する']],
  tradition: [['tra', 'prefix', '越えて（trans-）'], ['dit', 'root', '渡す（dat：世代を超えて渡す）'], ['ion', 'suffix', 'こと']],
  transaction: [['trans', 'prefix', '越えて・やり取り'], ['act', 'root', '行う'], ['ion', 'suffix', 'こと']],
  transfer: [['trans', 'prefix', '越えて・向こうへ'], ['fer', 'root', '運ぶ']],
  transform: [['trans', 'prefix', '越えて・変えて'], ['form', 'root', '形']],
  transit: [['trans', 'prefix', '越えて'], ['it', 'root', '行く']],
  transition: [['trans', 'prefix', '越えて'], ['it', 'root', '行く（移り変わり）'], ['ion', 'suffix', 'こと']],
  translate: [['trans', 'prefix', '越えて'], ['late', 'root', '運ぶ（別言語へ運ぶ）']],
  transmit: [['trans', 'prefix', '越えて'], ['mit', 'root', '送る']],
  transparent: [['trans', 'prefix', '通して'], ['par', 'root', '見える（透けて見える→透明な）'], ['ent', 'suffix', '〜な']],
  transport: [['trans', 'prefix', '越えて'], ['port', 'root', '運ぶ']],
  tremendous: [['trem', 'root', '震える（震えるほど巨大な）'], ['endous', 'suffix', '〜な']],
  tribute: [['tribute', 'root', '与える・割り当て（賛辞・貢ぎ物）']],
  ultimate: [['ultim', 'root', '最も遠い・最後の（ult）'], ['ate', 'suffix', '〜の']],
  unanimous: [['un', 'prefix', '1つの（uni-）'], ['anim', 'root', '心・魂'], ['ous', 'suffix', '〜な（心が1つ）']],
  undergo: [['under', 'prefix', '下で'], ['go', 'word', '行く（経験する）']],
  underline: [['under', 'prefix', '下に'], ['line', 'word', '線（下線を引く→強調する）']],
  undermine: [['under', 'prefix', '下に'], ['mine', 'word', '坑道（下を掘って土台を弱める）']],
  understand: [['under', 'prefix', '下に・中に'], ['stand', 'word', '立つ（中に入り込んで理解する）']],
  undertake: [['under', 'prefix', '下に'], ['take', 'word', '取る（引き受ける）']],
  uniform: [['uni', 'prefix', '1つの'], ['form', 'root', '形（同じ形の→均一な・制服）']],
  unique: [['uni', 'prefix', '1つの'], ['que', 'suffix', '〜の（唯一の）']],
  unite: [['uni', 'prefix', '1つの'], ['te', 'suffix', '〜にする']],
  universal: [['uni', 'prefix', '1つの'], ['vers', 'root', '向ける（すべてが1つに向く→普遍的）'], ['al', 'suffix', '〜の']],
  update: [['up', 'prefix', '上へ・最新へ'], ['date', 'word', '日付']],
  upgrade: [['up', 'prefix', '上へ'], ['grade', 'root', '段階（grad）']],
  uphold: [['up', 'prefix', '上へ'], ['hold', 'word', '保つ（支える・支持する）']],
  urban: [['urb', 'root', '都市'], ['an', 'suffix', '〜の']],
  urgent: [['urg', 'root', '押す・急き立てる'], ['ent', 'suffix', '〜な']],
  utilize: [['util', 'root', '使う（us）'], ['ize', 'suffix', '〜する']],
  vacant: [['vac', 'root', '空（から）'], ['ant', 'suffix', '〜な']],
  vacation: [['vac', 'root', '空（仕事が空く→休暇）'], ['ation', 'suffix', 'こと']],
  valid: [['val', 'root', '強い・価値がある'], ['id', 'suffix', '〜な']],
  value: [['val', 'root', '価値・強い'], ['ue', 'suffix', '名詞語尾']],
  vanish: [['van', 'root', '空しい・消える'], ['ish', 'suffix', '〜する']],
  variable: [['vari', 'root', '変わる'], ['able', 'suffix', '〜できる']],
  variety: [['vari', 'root', '様々な・変わる'], ['ety', 'suffix', '状態']],
  various: [['vari', 'root', '様々な'], ['ous', 'suffix', '〜に満ちた']],
  vehicle: [['veh', 'root', '運ぶ'], ['icle', 'suffix', '道具・乗り物']],
  vendor: [['vend', 'root', '売る'], ['or', 'suffix', '〜する人（売り手）']],
  venture: [['vent', 'root', '来る（ad-venture：運を天に任せて進む冒険）'], ['ure', 'suffix', 'こと']],
  venue: [['ven', 'root', '来る（人々が集まる会場）'], ['ue', 'suffix', '場所']],
  verbal: [['verb', 'root', '言葉'], ['al', 'suffix', '〜の']],
  verify: [['ver', 'root', '真実'], ['ify', 'suffix', '〜にする（真実と確かめる）']],
  versatile: [['vers', 'root', '向きを変える（vert：多方向に使える→多才な）'], ['atile', 'suffix', '〜できる']],
  version: [['vers', 'root', '変える・翻訳する'], ['ion', 'suffix', 'もの']],
  vertical: [['vert', 'root', '回転軸・頂点（真上に伸びる垂直の）'], ['ical', 'suffix', '〜の']],
  viable: [['vi', 'root', '命（vit：生き残れる→実行可能な）'], ['able', 'suffix', '〜できる']],
  vicinity: [['vicin', 'root', '近所'], ['ity', 'suffix', '状態（近隣）']],
  victim: [['vict', 'root', 'いけにえ・犠牲'], ['im', 'suffix', '名詞語尾']],
  victory: [['vict', 'root', '勝つ'], ['ory', 'suffix', 'こと']],
  violate: [['viol', 'root', '力・乱暴（力で破る→違反する）'], ['ate', 'suffix', '〜する']],
  virtual: [['virt', 'root', '力・実質（実質上の・仮想の）'], ['ual', 'suffix', '〜の']],
  visible: [['vis', 'root', '見る'], ['ible', 'suffix', '〜できる']],
  vision: [['vis', 'root', '見る'], ['ion', 'suffix', 'こと']],
  visit: [['vis', 'root', '見に行く'], ['it', 'suffix', '行為']],
  visual: [['vis', 'root', '見る'], ['ual', 'suffix', '〜の']],
  vital: [['vit', 'root', '命（命に関わるほど重要な）'], ['al', 'suffix', '〜の']],
  vivid: [['viv', 'root', '生きる（生き生きした）'], ['id', 'suffix', '〜な']],
  vocabulary: [['voc', 'root', '声・言葉'], ['abul', 'suffix', '道具'], ['ary', 'suffix', '集合']],
  vocation: [['voc', 'root', '呼ぶ（天から呼ばれた仕事→天職）'], ['ation', 'suffix', 'こと']],
  volume: [['vol', 'root', '巻く（volv：巻物1本→量・巻・音量）'], ['ume', 'suffix', 'もの']],
  voluntary: [['vol', 'root', '意志（自らの意志による）'], ['unt', 'suffix', '〜する'], ['ary', 'suffix', '〜の']],
  volunteer: [['vol', 'root', '意志'], ['unt', 'suffix', '〜する'], ['eer', 'suffix', '〜する人']],
  warehouse: [['ware', 'word', '商品・品物'], ['house', 'word', '家・建物']],
  warranty: [['warrant', 'root', '守る・保証（ward）'], ['y', 'suffix', 'こと']],
  widespread: [['wide', 'word', '広い'], ['spread', 'word', '広げる（広く行き渡った）']],
  withdraw: [['with', 'prefix', '後ろへ・離れて'], ['draw', 'word', '引く']],
  withstand: [['with', 'prefix', '対抗して'], ['stand', 'word', '立つ（立ち向かって耐える）']],
  witness: [['wit', 'root', '知る（知っていて証言する人）'], ['ness', 'suffix', '状態・人']]
};

// 接頭辞辞書（最長一致用に長い順）
const ETY_PREFIXES = [
  ['counter', '反対に・対抗して'], ['contra', '反対に'], ['contro', '反対に'],
  ['circum', '周囲に'], ['extra', '外に・超えて'], ['inter', '間に・互いに'],
  ['intro', '中へ'], ['intra', '内部に'], ['multi', '多くの'],
  ['super', '上に・超えて'], ['trans', '越えて・向こうへ'], ['under', '下に・不足して'],
  ['micro', '小さい'], ['macro', '大きい'], ['hydro', '水'],
  ['photo', '光'], ['tele', '遠く'], ['auto', '自ら・自動'],
  ['anti', '反対・対抗'], ['ante', '前に'], ['arch', '主要な・頭'],
  ['bene', '良い'], ['fore', '前に・あらかじめ'], ['hemi', '半分'],
  ['homo', '同じ'], ['hyper', '過度に・超'], ['hypo', '下に・不足'],
  ['meta', '変化・超えて'], ['mini', '小さい'], ['mono', '単一の'],
  ['omni', 'すべての'], ['over', '上に・過度に'], ['para', 'そばに・超えて'],
  ['peri', '周囲に'], ['poly', '多くの'], ['post', '後に'],
  ['semi', '半分'], ['self', '自己の'], ['with', '離れて・対抗して'],
  ['out', '外へ・上回って'], ['mis', '誤って・悪く'], ['mal', '悪い'],
  ['dis', '離れて・否定'], ['dif', '離れて（dis-）'], ['com', '共に・完全に'],
  ['con', '共に・完全に'], ['col', '共に（con-）'], ['cor', '共に（con-）'],
  ['pre', '前に・あらかじめ'], ['pro', '前へ・賛成'], ['per', '通して・完全に'],
  ['sub', '下に・補助の'], ['suc', '下に（sub-）'], ['suf', '下に（sub-）'],
  ['sug', '下に（sub-）'], ['sup', '下に（sub-）'], ['sus', '下に（sub-）'],
  ['sur', '上に（super-）'], ['sym', '共に'], ['syn', '共に'],
  ['non', '〜でない'], ['tri', '3つの'], ['uni', '1つの'],
  ['bio', '生命'], ['geo', '地球・土地'], ['neo', '新しい'],
  ['mid', '真ん中の'], ['abs', '離れて'], ['ad', '〜へ・方向'],
  ['ac', '〜へ（ad-）'], ['af', '〜へ（ad-）'], ['ag', '〜へ（ad-）'],
  ['al', '〜へ（ad-）'], ['ap', '〜へ（ad-）'], ['ar', '〜へ（ad-）'],
  ['as', '〜へ（ad-）'], ['at', '〜へ（ad-）'], ['ab', '離れて'],
  ['be', '〜にする・周りに'], ['bi', '2つの'], ['co', '共に（con-）'],
  ['de', '下に・離れて・完全に'], ['di', '離れて・2つ'], ['ef', '外へ（ex-）'],
  ['em', '中に・〜にする（en-）'], ['en', '中に・〜にする'], ['ex', '外へ・元〜'],
  ['il', '否定・中に（in-）'], ['im', '否定・中に（in-）'], ['in', '中に・否定'],
  ['ir', '否定・中に（in-）'], ['ob', '向かって・反対に'], ['oc', '向かって（ob-）'],
  ['of', '向かって（ob-）'], ['op', '反対に（ob-）'], ['re', '再び・後ろへ'],
  ['se', '離れて'], ['un', '否定・逆'], ['up', '上へ'], ['e', '外へ（ex-）']
];

// 接尾辞辞書（最長一致用に長い順）
const ETY_SUFFIXES = [
  ['ability', '〜できる性質'], ['ibility', '〜できる性質'],
  ['ization', '〜化すること'], ['isation', '〜化すること'],
  ['ational', '〜することに関する'], ['ication', '〜にすること'],
  ['fulness', '〜に満ちた状態'], ['lessness', '〜がない状態'],
  ['atively', '〜の性質で（副詞）'], ['itively', '〜の性質で（副詞）'],
  ['ically', '〜的に（副詞）'], ['ation', '〜すること（名詞）'],
  ['ition', '〜すること（名詞）'], ['ution', '〜すること（名詞）'],
  ['ative', '〜の性質の（形容詞）'], ['itive', '〜の性質の（形容詞）'],
  ['atory', '〜に関する・場所'], ['itory', '〜に関する・場所'],
  ['ology', '〜学・理論'], ['graph', '書く・記録'],
  ['scope', '見る道具'], ['meter', '測るもの'],
  ['phone', '音・声'], ['ment', '行為・結果（名詞）'],
  ['ness', '状態・性質（名詞）'], ['tion', '行為・状態（名詞）'],
  ['sion', '行為・状態（名詞）'], ['ance', '状態・行為（名詞）'],
  ['ence', '状態・行為（名詞）'], ['able', '〜できる（形容詞）'],
  ['ible', '〜できる（形容詞）'], ['less', '〜がない（形容詞）'],
  ['ship', '関係・地位（名詞）'], ['hood', '状態・時期（名詞）'],
  ['ward', '〜の方向へ'], ['wise', '〜のやり方で'],
  ['like', '〜のような'], ['most', '最も〜'],
  ['some', '〜しやすい'], ['eous', '〜の性質の'],
  ['ious', '〜に満ちた'], ['ical', '〜に関する'],
  ['ual', '〜の（形容詞）'], ['ial', '〜の（形容詞）'],
  ['ful', '〜に満ちた'], ['ous', '〜に満ちた（形容詞）'],
  ['ive', '〜の性質の（形容詞）'], ['ist', '〜する人・専門家'],
  ['ism', '〜主義・状態'], ['ity', '性質・状態（名詞）'],
  ['ize', '〜にする（動詞）'], ['ise', '〜にする（動詞）'],
  ['ify', '〜にする（動詞）'], ['ate', '〜する・〜の'],
  ['ant', '〜する人・〜な'], ['ent', '〜する人・〜な'],
  ['ary', '〜の・人・場所'], ['ery', '場所・集合'],
  ['ory', '場所・性質'], ['ure', '行為・状態（名詞）'],
  ['age', '行為・集合・料金'], ['dom', '領域・状態'],
  ['ish', '〜っぽい・〜する'], ['ing', '〜すること・〜している'],
  ['al', '〜の・こと'], ['ic', '〜の（形容詞）'],
  ['er', '〜する人・もの'], ['or', '〜する人・もの'],
  ['ee', '〜される人'], ['ly', '〜に（副詞）'],
  ['ty', '状態・性質'], ['en', '〜にする'],
  ['ed', '〜された・〜した'], ['y', '状態・〜な']
];

// ラテン・ギリシャ頻出語根辞書
const ETY_ROOTS = {
  act: '行う・動かす', ag: '行う・動かす', alter: '他の・変える', am: '愛する',
  anim: '心・命', ann: '年', enn: '年', apt: '適した', aqu: '水',
  art: '技術・作る', aud: '聞く', audi: '聞く', aug: '増やす', auct: '増やす',
  band: '縛る・群れ', bar: '棒・遮る', bas: '底・低い', bat: '打つ',
  bio: '生命', brev: '短い', cad: '落ちる', cas: '落ちる', cid: '落ちる・切る',
  calc: '石・計算する', camp: '野原', cand: '白く輝く', cant: '歌う',
  cap: 'つかむ・頭', capt: 'つかむ', cept: 'つかむ', ceive: 'つかむ', cip: 'つかむ',
  car: '車・走る', carn: '肉', cav: 'くぼみ', ced: '行く・譲る', ceed: '行く', cess: '行く',
  celer: '速い', cent: '百', centr: '中心', cern: '分ける・見分ける', cert: '確かな',
  chron: '時間', cide: '切る・殺す', cis: '切る', cit: '呼び起こす', civ: '市民',
  claim: '叫ぶ', clam: '叫ぶ', clar: '明らかな', clin: '傾く', cline: '傾く',
  clos: '閉じる', clud: '閉じる', clude: '閉じる', clus: '閉じる',
  cogn: '知る', corp: '体・団体', corpor: '体', cord: '心', cour: '心・走る',
  cre: '生む・増やす', creas: '増やす', cred: '信じる', crit: '判断する',
  cruc: '十字', cult: '耕す・育てる', cur: '走る・注意する', curr: '走る', curs: '走る',
  cycl: '輪・回る', dat: '与える', deb: '借りがある', dec: '十・適した',
  dem: '人々', dent: '歯', dic: '言う・示す', dict: '言う', dign: '価値ある',
  divid: '分ける', doc: '教える', doct: '教える', dom: '家・支配', don: '与える',
  dorm: '眠る', duc: '導く', duce: '導く', duct: '導く', dur: '硬い・続く',
  dyn: '力', equ: '等しい', err: 'さまよう・誤る', ess: '存在する',
  estim: '価値を定める', fac: '作る・行う', fact: '作る', fect: '作る', fic: '作る', fici: '作る',
  fall: '欺く・誤る', fals: '偽の', fam: '噂・話す', fan: '示す・神殿',
  fend: '打つ・防ぐ', fer: '運ぶ', ferv: '沸く・熱い', fid: '信じる',
  fig: '形づくる', fil: '糸・満たす', fin: '終わり・境界', fine: '終わり・境界',
  firm: '堅固な', fix: '固定する', flam: '炎', flect: '曲げる', flex: '曲げる',
  flict: '打つ', flor: '花', flu: '流れる', flux: '流れる',
  forc: '力', form: '形', fort: '強い・力', found: '底・築く', frag: '壊す', fract: '壊す',
  fug: '逃げる', funct: '果たす', fund: '底・注ぐ', fus: '注ぐ', fuse: '注ぐ',
  gen: '生む・種類', gener: '生む・種類', gest: '運ぶ', gno: '知る',
  grad: '歩む・段階', grade: '段階', gress: '歩む', gram: '書く・文字', graph: '書く',
  grat: '喜ぶ・感謝', grav: '重い', greg: '群れ', hab: '持つ', habit: '持つ・住む', hibit: '持つ',
  her: 'くっつく・継ぐ', hes: 'くっつく', hosp: '客', hum: '土・人間',
  ident: '同じ', it: '行く', jac: '投げる・横たわる', ject: '投げる',
  join: '結ぶ', junct: '結ぶ', jud: '判断する', jur: '法・誓う', just: '正しい',
  labor: '働く', laps: '滑る', lat: '運ぶ・広い', late: '運ぶ', lax: '緩い',
  lect: '集める・選ぶ・読む', leg: '選ぶ・法・送る', lev: '軽い・持ち上げる',
  liber: '自由な', lig: '結ぶ・選ぶ', limin: '敷居', lin: '線', line: '線',
  ling: '舌・言語', liqu: '液体', liter: '文字', loc: '場所', log: '言葉・論理',
  long: '長い', loqu: '話す', locut: '話す', luc: '光', lum: '光', lustr: '光',
  magn: '大きい', major: 'より大きい', man: '手・留まる', manu: '手',
  mand: '命じる', mar: '海', mark: '印', mater: '母', matr: '母',
  max: '最大の', mech: '機械', med: '中間・癒す', medi: '中間',
  mem: '記憶する', mend: '欠点・直す', mens: '測る', ment: '心',
  merc: '商品・取引', merch: '商品', merg: '沈む', mers: '沈む', meter: '測る',
  migr: '移動する', milit: '兵士', min: '小さい・突き出る', mini: '小さい',
  mir: '驚く・見る', mis: '送る', miss: '送る', mit: '送る',
  mob: '動く', mod: '尺度・型', mon: '警告する・示す', monstr: '示す',
  mor: '習慣・死', morph: '形', mort: '死', mot: '動く', mote: '動く', mov: '動く',
  mult: '多い', mun: '共有・奉仕', mut: '変える', mute: '変える',
  nat: '生まれる', nav: '船', nect: '結ぶ', neg: '否定', neutr: '中立',
  noc: '害する', nom: '名前・法則', nomin: '名前', norm: '基準',
  not: '知る・印', nounc: '知らせる', nov: '新しい', numer: '数',
  nutr: '養う', oper: '働く', opt: '選ぶ・目', ord: '順序', ordin: '順序',
  ori: '昇る・始まる', pac: '平和', pact: '固める・約束', pan: 'すべて・パン',
  pand: '広げる', par: '等しい・整える・現れる', pare: '整える', part: '部分・分ける',
  pass: '通る・感じる', pat: '耐える・感じる', path: '感情・苦しみ', patr: '父',
  ped: '足・子ども', pel: '押す・駆る', puls: '押す', pend: '吊るす・量る・払う', pens: '量る・払う',
  peri: '試す', pet: '求める', phil: '愛する', phon: '音', phot: '光',
  plac: '喜ばせる・平らな', plain: '平らな', plan: '平らな', plant: '植える',
  ple: '満たす', plen: '満ちた', plet: '満たす', plete: '満たす',
  plic: '折る・重ねる', ply: '折る・満たす', ploy: '折る',
  poli: '都市・市民', pon: '置く', pone: '置く', pop: '人々',
  port: '運ぶ・港', pos: '置く', pose: '置く', posit: '置く',
  pot: '力・できる', preci: '価値', prehend: 'つかむ', prehens: 'つかむ',
  press: '押す', prim: '第一の', prin: '第一の', priv: '個人の・奪う',
  prob: '試す・良い', prov: '試す・証明', propri: '固有の', psych: '心',
  publ: '公の', punct: '点・刺す', point: '点', pur: '純粋な', put: '考える・計算',
  qual: '質', quant: '量', quer: '求める', quest: '求める', quir: '求める', quire: '求める',
  rad: '根・光線', rang: '列', rat: '計算・理性', rect: 'まっすぐ・正しい',
  reg: '導く・規則', regul: '規則', rid: '笑う', rog: '尋ねる',
  rot: '輪・回る', rupt: '壊す・破る', sacr: '神聖な', sal: '跳ぶ・塩',
  san: '健康な', sat: '十分な', scend: '登る', sci: '知る', scrib: '書く', scribe: '書く', script: '書く',
  sec: '切る・続く', sect: '切る', secut: '続く', sed: '座る', sess: '座る', sid: '座る',
  sens: '感じる', sent: '感じる・ある', seq: '続く', sequ: '続く',
  ser: 'つなぐ', sert: 'つなぐ', serv: '守る・仕える', serve: '守る・仕える',
  sign: '印', simil: '似ている', simul: '同時に', sist: '立つ',
  soci: '仲間', sol: '太陽・ひとり', solid: '固い', solv: '解く', solve: '解く', solut: '解く',
  son: '音', soph: '知恵', sort: '種類・くじ', spec: '見る・種類', spect: '見る', spic: '見る',
  spher: '球', spir: '息をする', spire: '息をする', spond: '約束する・答える', spons: '答える',
  sta: '立つ', stabl: '立つ・安定', stand: '立つ', stat: '立つ・状態', stit: '立てる', stitute: '立てる',
  strain: 'きつく引く', strict: 'きつく引く', string: 'きつく引く',
  struct: '建てる・積む', suad: '勧める', sum: '取る・合計', sume: '取る', sumpt: '取る',
  sur: '確かな', sure: '確かな', surg: '湧き上がる', tact: '触れる', tang: '触れる',
  tail: '切る', tain: '保つ', ten: '保つ', tin: '保つ',
  techn: '技術', tect: '覆う', tempor: '時間', temp: '時間',
  tend: '伸ばす', tens: '伸ばす', tent: '伸ばす・試す',
  term: '境界・終わり', termin: '境界・終わり', terr: '土地・恐れ', test: '証言する',
  text: '織る', the: '神・置く', therm: '熱', tom: '切る', ton: '音・張る',
  tort: 'ねじる', tot: '全体の', tract: '引く', trad: '渡す',
  trib: '与える・部族', tribute: '与える', trud: '押す', trus: '押す',
  turb: 'かき乱す', typ: '型', ult: '究極の', und: '波', un: '1つ',
  urb: '都市', us: '使う', util: '使う', vac: '空（から）', vad: '行く', vas: '行く',
  vail: '価値・力', val: '価値・強い', valu: '価値', van: '空しい',
  var: '変える・様々', vari: '様々', veh: '運ぶ', ven: '来る', vent: '来る',
  ver: '真実', verb: '言葉', vers: '向ける', verse: '向ける', vert: '向ける',
  vest: '衣服', vestig: '足跡', vi: '道', via: '道',
  vict: '勝つ', vinc: '勝つ', vince: '勝つ', vid: '見る', vide: '見る', vis: '見る', vise: '見る', view: '見る',
  vit: '命', viv: '生きる', vive: '生きる', voc: '声・呼ぶ', vok: '呼ぶ',
  vol: '意志・飛ぶ', volv: '巻く・回す', volve: '巻く', volut: '巻く',
  vot: '誓う', vote: '誓う', ward: '見守る', work: '働く'
};

// 複合語・熟語用の基本英単語・前置詞辞書
const ETY_COMPOUND_WORDS = {
  about: '周囲に・〜について', above: '上に', across: '横切って', after: '後に',
  again: '再び', against: '対して', ahead: '前へ', all: 'すべて', along: '沿って',
  apart: '離れて', around: '周囲に', as: '〜として', aside: '脇へ', at: '点で・〜に',
  away: '離れて', back: '後ろ・戻す', before: '前に', behind: '後ろに', below: '下に',
  between: '間に', beyond: '越えて', board: '板・委員会', book: '本・予約',
  break: '壊す・区切り', bring: '持ってくる', broad: '広い', build: '建てる',
  by: 'そば・経由', call: '呼ぶ', carry: '運ぶ', cast: '投げる', catch: '捕まえる',
  change: '変える', charge: '荷・責任・請求', check: '確認', clear: '澄んだ・はっきり',
  close: '閉じる・近い', come: '来る', cost: '費用', count: '数える', cover: '覆う',
  cross: '横切る', cut: '切る', date: '日付', day: '日', dead: '死・動かない',
  deal: '扱う・取引', do: '行う', down: '下へ', draw: '引く', drop: '落とす',
  due: '期限の・当然の', end: '終わり', even: '平らな・さえ', ever: 'いつでも',
  face: '顔・面', fact: '事実', fair: '公正な', fall: '落ちる', far: '遠く',
  fast: '速い・固定', feed: '供給する', feel: '感じる', figure: '姿・数値',
  fill: '満たす', find: '見つける', fine: '細かい・罰金', fire: '火・解雇',
  first: '最初', fit: '合う', fix: '固定する・直す', floor: '床', flow: '流れ',
  follow: '追う', foot: '足', for: '〜に向けて・ため', force: '力', form: '形',
  forth: '前へ', forward: '前方へ', frame: '枠組み', free: '自由・無料',
  from: '〜から離れて', front: '正面', full: '満ちた', fund: '資金',
  get: '得る', give: '与える', go: '行く', good: '良い', grand: '壮大な',
  grant: '与える', ground: '地面・根拠', grow: '育つ', guard: '守る', guide: '案内',
  half: '半分', hand: '手', hang: '掛ける', hard: '硬い・熱心に', have: '持つ',
  head: '頭・主任', hear: '聞く', heart: '心', heat: '熱', heavy: '重い',
  help: '助ける', high: '高い', hit: '打つ', hold: '保つ', home: '家',
  hope: '希望', house: '建物', in: '中に', into: '中へ', issue: '問題・発行',
  join: '加わる', judge: '判断する', jump: '跳ぶ', just: 'ちょうど・正しい',
  keep: '保つ', key: '鍵・重要', kind: '種類・親切', know: '知る',
  land: '土地', large: '大きい', last: '最後・続く', late: '遅い', law: '法',
  lay: '置く', lead: '導く', learn: '学ぶ', least: '最小', leave: '去る・残す',
  left: '左・残り', length: '長さ', less: 'より少ない', let: 'させる', level: '水準',
  life: '命・生活', lift: '持ち上げる', light: '光・軽い', like: '似た・好む',
  line: '線・列', link: 'つなぐ', list: '一覧', live: '生きる', load: '荷物・積む',
  loan: '貸付', lock: '鍵・固定', long: '長い', look: '見る', loose: '緩い',
  lose: '失う', loss: '損失', lot: '区画・多く', low: '低い',
  mail: '郵便', main: '主要な', make: '作る', man: '人', mark: '印',
  market: '市場', mass: '塊・大衆', master: '熟達者', match: '合う・試合',
  mate: '仲間', matter: '物質・問題', mean: '意味する・手段', meet: '会う・満たす',
  mile: 'マイル', mind: '心', mine: '鉱山・掘る', miss: '逃す', mix: '混ぜる',
  mode: '様式', money: 'お金', month: '月', more: 'もっと', most: '最も',
  move: '動かす', much: '多く', name: '名前', near: '近く', need: '必要',
  net: '網・正味', new: '新しい', news: '知らせ', next: '次', night: '夜',
  no: 'ない', note: 'メモ・注目', now: '今', number: '数',
  of: '〜の・分離', off: '離れて・オフ', on: '上に・接触・継続', once: '一度',
  one: '1つ', onto: '〜の上へ', open: '開く', or: 'または', order: '順序・注文',
  other: '他の', out: '外へ', over: '上に・越えて', own: '自分の',
  pack: '包む', page: 'ページ', paid: '支払われた', pain: '痛み', pair: '組',
  paper: '紙', part: '部分', pass: '通る', past: '過去・過ぎて', path: '小道',
  pay: '支払う', peak: '頂点', people: '人々', per: '〜につき', phase: '段階',
  phone: '電話', pick: '摘む・選ぶ', piece: 'かけら', pile: '積み重ね',
  place: '場所・置く', plain: '平らな・明白', plan: '計画', plant: '植える・工場',
  play: '遊ぶ・演じる', plus: '加えて', point: '点', pool: '共同出資・水たまり',
  post: '郵便・柱・後', power: '力', press: '押す・報道', price: '価格',
  prime: '第一の', print: '印刷', prize: '賞', proof: '証明・耐〜',
  pull: '引く', pure: '純粋な', push: '押す', put: '置く',
  quick: '速い', quite: 'かなり',
  race: '競争', raise: '上げる', range: '範囲・列', rank: '順位', rare: 'まれな',
  rate: '割合・評価', raw: '生の・未加工', reach: '届く', read: '読む', ready: '準備できた',
  real: '現実の', rear: '後ろ', rest: '残り・休む', rich: '豊かな', ride: '乗る',
  right: '正しい・権利', ring: '輪・鳴る', rise: '上がる', risk: '危険',
  road: '道', role: '役割', roll: '巻く・名簿', room: '部屋・余地', root: '根',
  rough: '粗い', round: '丸い・周囲', route: '経路', row: '列', rule: '規則',
  run: '走る・運営', rush: '急ぐ',
  safe: '安全', sale: '販売', same: '同じ', save: '救う・節約', say: '言う',
  scale: '規模・目盛り', scan: '精査する', scene: '場面', scope: '範囲', score: '得点',
  screen: '画面・ふるい', seal: '封・印', search: '探す', seat: '席', second: '2番目・秒',
  see: '見る', seed: '種', seek: '求める', seem: '〜のように見える', self: '自己',
  sell: '売る', send: '送る', sense: '感覚', serve: '仕える', set: '置く・整える',
  shape: '形', share: '分ける', sharp: '鋭い', sheet: '紙・表', shelf: '棚',
  shift: '移す・交代', ship: '船・発送', shock: '衝撃', shop: '店', shore: '岸',
  short: '短い', shot: '撃つ・試み', show: '見せる', shut: '閉じる', side: '側',
  sight: '視界', sign: '印', since: '〜以来', single: '単一の', sink: '沈む',
  sit: '座る', site: '場所', size: '大きさ', skill: '技能', skip: '飛ばす',
  slide: '滑る', slight: 'わずかな', slip: '滑る', slow: '遅い', small: '小さい',
  smart: '賢い', smooth: '滑らか', snap: 'パチンと折る', soft: '柔らかい',
  solid: '固体の', some: 'いくつかの', soon: 'すぐに', sort: '種類・仕分ける',
  sound: '音・健全な', source: '源', space: '空間', span: '期間・幅', spare: '予備の',
  speak: '話す', speed: '速度', spend: '費やす', spin: '回す', split: '割る',
  spot: '場所・見つける', spread: '広げる', spring: '跳ねる・春', square: '四角・広場',
  staff: '職員', stage: '段階', stake: '杭・利害', stamp: '印・切手', stand: '立つ',
  star: '星', start: '開始', state: '状態・述べる', stay: '留まる', steady: '安定した',
  steep: '急な', stem: '茎・由来する', step: '歩み', stick: '棒・くっつく',
  still: 'まだ・静止した', stock: '在庫・株', stone: '石', stop: '止める',
  store: '店・蓄える', storm: '嵐', straight: 'まっすぐ', strain: '緊張・負荷',
  stream: '流れ', street: '通り', stress: '強調・圧力', stretch: '伸ばす',
  strike: '打つ', string: 'ひも', strip: '細長い片・剥ぐ', strong: '強い',
  study: '学ぶ', stuff: '詰め込む・もの', style: '様式', such: 'そのような',
  suit: '合う', sum: '合計', sure: '確かな', surge: '急増', swap: '交換',
  sweep: '掃く', swift: '速い', swing: '揺れる', switch: '切替',
  table: '表・机', tag: '札', tail: '尾', take: '取る', talk: '話す',
  tall: '高い', tap: '軽く叩く・活用', tape: 'テープ', target: '標的', task: '仕事',
  taste: '味', tax: '税', teach: '教える', team: 'チーム', tear: '破る・涙',
  tell: '伝える', term: '期間・用語・条件', test: '試す', text: '本文',
  than: '〜より', that: 'それ', the: 'その', their: '彼らの', them: '彼らを',
  then: 'その時', there: 'そこに', thing: 'もの', think: '考える', third: '第3の',
  this: 'これ', thorough: '徹底的な', thought: '考え', thread: '糸', threat: '脅威',
  three: '3', through: '通して', throw: '投げる', thrust: '押し込む',
  ticket: '切符', tide: '潮の流れ', tie: '結ぶ', tight: 'きつい', till: '〜まで',
  time: '時間', tip: '先端・助言', tire: '疲れさせる', title: '題名', to: '〜へ・到達',
  today: '今日', together: '一緒に', tone: '調子', tool: '道具', top: '頂上',
  total: '合計', touch: '触れる', tough: '頑丈な', tour: '巡る', toward: '〜の方へ',
  town: '町', trace: '跡を追う', track: '跡・進路', trade: '取引', trail: '小道・跡',
  train: '訓練・列車', trap: '罠', treat: '扱う', trend: '傾向', trial: '試み・裁判',
  trick: '仕掛け', trigger: '引き金', trim: '切り整える', trip: '旅',
  trouble: '困難', true: '真実の', trust: '信頼', try: '試す', tune: '調子を整える',
  turn: '回す・変化', twice: '2回', twist: 'ねじる', two: '2', type: '型',
  under: '下に', unit: '単位', until: '〜まで', up: '上へ・完全に', upon: '〜の上に',
  upper: '上の', urge: '強く促す', use: '使う',
  valid: '有効な', value: '価値', vast: '広大な', view: '見る・眺め', voice: '声',
  void: '空の・無効', vote: '投票',
  wage: '賃金', wait: '待つ', wake: '目覚める', walk: '歩く', wall: '壁',
  want: '欲する', ward: '守る・区', ware: '品物', warm: '温かい', warn: '警告する',
  wash: '洗う', waste: '浪費', watch: '見守る', water: '水', wave: '波',
  way: '道・方法', weak: '弱い', wealth: '富', wear: '着る・摩耗', weather: '天気・乗り切る',
  web: '網', week: '週', weigh: '重さを量る', weight: '重さ', well: 'よく・良い',
  west: '西', what: '何', wheel: '車輪', when: 'いつ', where: 'どこ',
  which: 'どちら', while: '〜の間', white: '白', whole: '全体', wide: '広い',
  will: '意志', win: '勝つ', wind: '風・巻く', window: '窓', wing: '翼',
  wire: '線', wise: '賢い', wish: '願う', with: '共に・〜を使って', within: '〜以内で',
  without: '〜なしで', wood: '木', word: '言葉', work: '働く', world: '世界',
  worry: '心配', worse: 'より悪い', worst: '最悪', worth: '価値', wrap: '包む',
  write: '書く', wrong: '誤った', yard: '庭・ヤード', year: '年', yield: '生み出す・譲る',
  young: '若い', zero: 'ゼロ', zone: '区域'
};

function findRootMeaning(stem) {
  const s = String(stem || '').toLowerCase();
  if (!s) return '';
  if (ETY_ROOTS[s]) return ETY_ROOTS[s];
  if (ETY_COMPOUND_WORDS[s]) return ETY_COMPOUND_WORDS[s];
  if (ETY_ROOTS[s + 'e']) return ETY_ROOTS[s + 'e'];
  if (ETY_COMPOUND_WORDS[s + 'e']) return ETY_COMPOUND_WORDS[s + 'e'];
  if (s.endsWith('e') && ETY_ROOTS[s.slice(0, -1)]) return ETY_ROOTS[s.slice(0, -1)];
  if (s.endsWith('i') && ETY_ROOTS[s.slice(0, -1) + 'y']) return ETY_ROOTS[s.slice(0, -1) + 'y'];
  if (s.endsWith('i') && ETY_COMPOUND_WORDS[s.slice(0, -1) + 'y']) return ETY_COMPOUND_WORDS[s.slice(0, -1) + 'y'];
  if (s.endsWith('s') && s.length > 3 && ETY_ROOTS[s.slice(0, -1)]) return ETY_ROOTS[s.slice(0, -1)];
  if (s.length >= 4 && s[s.length - 1] === s[s.length - 2]) {
    const dedup = s.slice(0, -1);
    if (ETY_ROOTS[dedup]) return ETY_ROOTS[dedup];
    if (ETY_COMPOUND_WORDS[dedup]) return ETY_COMPOUND_WORDS[dedup];
  }
  return '';
}

function analyzeSingleTokenEtymology(rawToken) {
  const token = String(rawToken || '').trim();
  const lower = token.toLowerCase().replace(/[^a-z]/g, '');
  if (!lower) return null;

  // 1. キュレーション辞書に完全一致
  if (CURATED_ETYMOLOGY[lower]) {
    const parts = CURATED_ETYMOLOGY[lower].map(([text, kind, meaning]) => ({ text, kind, meaning }));
    return { parts, curated: true };
  }

  // 2. 屈折形・派生語尾を外してキュレーション辞書へフォールバック
  const derivTry = [
    ['ability', ['ability', 'suffix', '〜できる性質']],
    ['ibility', ['ibility', 'suffix', '〜できる性質']],
    ['ization', ['ization', 'suffix', '〜化すること']],
    ['isation', ['isation', 'suffix', '〜化すること']],
    ['ingly', ['ingly', 'suffix', '〜するように（副詞）']],
    ['edly', ['edly', 'suffix', '〜されて（副詞）']],
    ['ation', ['ation', 'suffix', '行為・状態（名詞）']],
    ['ition', ['ition', 'suffix', '行為・状態（名詞）']],
    ['ative', ['ative', 'suffix', '〜の性質の（形容詞）']],
    ['itive', ['itive', 'suffix', '〜の性質の（形容詞）']],
    ['ment', ['ment', 'suffix', '行為・結果（名詞）']],
    ['ness', ['ness', 'suffix', '状態・性質（名詞）']],
    ['able', ['able', 'suffix', '〜できる（形容詞）']],
    ['ible', ['ible', 'suffix', '〜できる（形容詞）']],
    ['tion', ['tion', 'suffix', '行為・状態（名詞）']],
    ['sion', ['sion', 'suffix', '行為・状態（名詞）']],
    ['ance', ['ance', 'suffix', '状態・行為（名詞）']],
    ['ence', ['ence', 'suffix', '状態・行為（名詞）']],
    ['less', ['less', 'suffix', '〜がない（形容詞）']],
    ['ful', ['ful', 'suffix', '〜に満ちた（形容詞）']],
    ['ous', ['ous', 'suffix', '〜に満ちた（形容詞）']],
    ['ive', ['ive', 'suffix', '〜の性質の（形容詞）']],
    ['ity', ['ity', 'suffix', '性質・状態（名詞）']],
    ['ize', ['ize', 'suffix', '〜にする（動詞）']],
    ['ise', ['ise', 'suffix', '〜にする（動詞）']],
    ['ing', ['ing', 'suffix', '〜すること・〜している']],
    ['ied', ['ed', 'suffix', '〜された・〜した']],
    ['ies', ['s', 'suffix', '複数・三単現']],
    ['ed', ['ed', 'suffix', '〜された・〜した']],
    ['ly', ['ly', 'suffix', '〜に（副詞）']],
    ['er', ['er', 'suffix', '〜する人・もの']],
    ['or', ['or', 'suffix', '〜する人・もの']],
    ['al', ['al', 'suffix', '〜の（形容詞）']],
    ['es', ['es', 'suffix', '複数・三単現']],
    ['s', ['s', 'suffix', '複数・三単現']]
  ];
  for (let i = 0; i < derivTry.length; i++) {
    const [suf, sufMeta] = derivTry[i];
    if (lower.length > suf.length + 3 && lower.endsWith(suf)) {
      const baseRaw = lower.slice(0, -suf.length);
      const candidates = [baseRaw, baseRaw + 'e'];
      if (suf === 'ied' || suf === 'ies') candidates.push(baseRaw + 'y');
      if (baseRaw.endsWith('i')) candidates.push(baseRaw.slice(0, -1) + 'y');
      if (baseRaw.length >= 3 && baseRaw[baseRaw.length - 1] === baseRaw[baseRaw.length - 2]) {
        candidates.push(baseRaw.slice(0, -1));
      }
      if (suf === 'tion' || suf === 'ation') candidates.push(baseRaw + 't', baseRaw + 'te', baseRaw + 'ate');
      if (suf === 'sion') candidates.push(baseRaw + 'd', baseRaw + 'de', baseRaw + 's', baseRaw + 'se', baseRaw + 't');
      if (suf === 'ive') candidates.push(baseRaw + 'e', baseRaw.replace(/s$/, 'd'), baseRaw.replace(/s$/, 'de'));
      for (let c = 0; c < candidates.length; c++) {
        if (CURATED_ETYMOLOGY[candidates[c]]) {
          const baseParts = CURATED_ETYMOLOGY[candidates[c]].map(([t, k, m]) => ({ text: t, kind: k, meaning: m }));
          const last = baseParts[baseParts.length - 1];
          // 既に同じ接尾辞が付いている重複を避ける
          if (!last || last.text !== sufMeta[0]) {
            baseParts.push({ text: sufMeta[0], kind: sufMeta[1], meaning: sufMeta[2] });
          }
          return { parts: baseParts, curated: true };
        }
      }
    }
  }

  // 2-B. 否定接頭辞 un-/in-/im-/dis-/non-/re-/over-/under- + キュレーション語（例: unavailable, unsuccessful）
  const wrapPrefixes = [
    ['under', '下に・不足して'], ['over', '過度に・上に'], ['mis', '誤って'],
    ['dis', '否定・離れて'], ['non', '〜でない'], ['pre', '前もって'],
    ['un', '否定・逆'], ['in', '否定・中に'], ['im', '否定・中に'],
    ['ir', '否定（in-）'], ['il', '否定（in-）'], ['re', '再び']
  ];
  for (let i = 0; i < wrapPrefixes.length; i++) {
    const [wp, wm] = wrapPrefixes[i];
    if (lower.startsWith(wp) && lower.length - wp.length >= 4) {
      const rest = lower.slice(wp.length);
      if (CURATED_ETYMOLOGY[rest]) {
        const parts = [{ text: wp, kind: 'prefix', meaning: wm }]
          .concat(CURATED_ETYMOLOGY[rest].map(([t, k, m]) => ({ text: t, kind: k, meaning: m })));
        return { parts, curated: true };
      }
    }
  }

  // 3. 複合語チェック（例: deadline, feedback, warehouse, overtime, breakdown, workflow）
  if (lower.length >= 6) {
    for (let cut = 3; cut <= lower.length - 3; cut++) {
      const left = lower.slice(0, cut);
      const right = lower.slice(cut);
      const lm = ETY_COMPOUND_WORDS[left];
      const rm = ETY_COMPOUND_WORDS[right];
      if (lm && rm) {
        return {
          parts: [
            { text: left, kind: 'word', meaning: lm },
            { text: right, kind: 'word', meaning: rm }
          ],
          curated: false,
          isCompound: true
        };
      }
    }
  }

  // 4. 接頭辞＋語根＋接尾辞の自動分解（スコアリング最良一致）
  let best = null;
  let bestScore = -1;

  const prefixOpts = [null];
  for (let i = 0; i < ETY_PREFIXES.length; i++) {
    const [p, pm] = ETY_PREFIXES[i];
    if (lower.startsWith(p) && lower.length - p.length >= 3) {
      prefixOpts.push({ text: p, kind: 'prefix', meaning: pm, strict: p.length === 1 });
    }
  }

  const suffixOpts = [null];
  for (let i = 0; i < ETY_SUFFIXES.length; i++) {
    const [s, sm] = ETY_SUFFIXES[i];
    if (lower.endsWith(s) && lower.length - s.length >= 3) {
      suffixOpts.push({ text: s, kind: 'suffix', meaning: sm, strict: s.length === 1 });
    }
  }

  for (let pi = 0; pi < prefixOpts.length; pi++) {
    const pre = prefixOpts[pi];
    const startIdx = pre ? pre.text.length : 0;
    for (let si = 0; si < suffixOpts.length; si++) {
      const suf = suffixOpts[si];
      const endIdx = suf ? lower.length - suf.text.length : lower.length;
      if (endIdx - startIdx < 2) continue;

      const core = lower.slice(startIdx, endIdx);
      const rootMeaning = findRootMeaning(core);

      if (pre && pre.strict && !rootMeaning) continue;
      if (suf && suf.strict && !rootMeaning && !pre) continue;
      if (!pre && !suf && !rootMeaning) continue;
      if (!rootMeaning && core.length < 3) continue;

      let score = 0;
      if (rootMeaning) score += 10 + Math.min(core.length, 6);
      if (pre) score += (pre.text.length >= 3 ? 4 : 2.5);
      if (suf) score += (suf.text.length >= 3 ? 4 : 2.5);
      if (!rootMeaning && pre && !suf && pre.text.length <= 2 && core.length < 4) score -= 5;

      if (score > bestScore) {
        bestScore = score;
        const parts = [];
        if (pre) parts.push({ text: pre.text, kind: 'prefix', meaning: pre.meaning });
        parts.push({
          text: core,
          kind: 'root',
          meaning: rootMeaning || '核となる語幹'
        });
        if (suf) parts.push({ text: suf.text, kind: 'suffix', meaning: suf.meaning });
        best = { parts, curated: false, hasKnownRoot: !!rootMeaning };
      }
    }
  }

  if (best && bestScore >= 4) {
    return best;
  }

  // 5. 最小単位の単独語根（基本語）
  const singleMeaning = findRootMeaning(lower);
  return {
    parts: [{ text: lower, kind: 'root', meaning: singleMeaning || 'それ以上分解しない基本語幹' }],
    curated: false,
    isSingleRoot: true
  };
}

function analyzeWordEtymology(wordObj) {
  const rawWord = typeof wordObj === 'string' ? wordObj : (wordObj && wordObj.word ? wordObj.word : '');
  const meaning = (wordObj && typeof wordObj === 'object' && wordObj.meaning) ? String(wordObj.meaning) : '';
  const cacheKey = `${rawWord.trim().toLowerCase()}|${meaning}`;
  if (ETYMOLOGY_CACHE.has(cacheKey)) return ETYMOLOGY_CACHE.get(cacheKey);

  // 括弧注記やスラッシュ併記は先頭の主表記で解析
  const cleaned = rawWord
    .replace(/\([^)]*\)/g, ' ')
    .replace(/（[^）]*）/g, ' ')
    .split('/')[0]
    .trim();

  if (!cleaned) {
    const empty = { word: '', parts: [], canSplit: false, explanation: '', searchText: '' };
    ETYMOLOGY_CACHE.set(cacheKey, empty);
    return empty;
  }

  const tokens = cleaned.split(/[\s\-]+/).filter(t => /[a-zA-Z]/.test(t));
  let allParts = [];
  let canSplit = false;

  if (tokens.length > 1) {
    tokens.forEach((tk, idx) => {
      // プレースホルダー A / B / sb / sth 等は区切りとしてスキップ
      if (tk === 'A' || tk === 'B' || /^(?:sb|sth|someone|something|one's|oneself)$/i.test(tk)) return;
      const sub = analyzeSingleTokenEtymology(tk);
      if (sub && sub.parts.length > 0) {
        if (allParts.length > 0) allParts.push({ text: '＋', kind: 'sep', meaning: '' });
        sub.parts.forEach(p => allParts.push(p));
        if (sub.parts.length > 1) canSplit = true;
      }
    });
    if (allParts.some(p => p.kind === 'sep')) canSplit = true;
  } else if (tokens.length === 1) {
    const single = analyzeSingleTokenEtymology(tokens[0]);
    allParts = single ? single.parts : [];
    canSplit = allParts.length > 1;
  }

  const realParts = allParts.filter(p => p.kind !== 'sep');
  const partDesc = realParts.map(p => {
    const label = p.kind === 'prefix' ? `${p.text}-` : (p.kind === 'suffix' ? `-${p.text}` : p.text);
    return `「${label}（${p.meaning}）」`;
  }).join(' ＋ ');

  let explanation = '';
  if (realParts.length > 1) {
    explanation = meaning
      ? `${partDesc} の組み合わせ。各パーツのイメージを足し合わせると「${meaning}」につながる。`
      : `${partDesc} から成り立つ単語。`;
  } else if (realParts.length === 1) {
    const p = realParts[0];
    explanation = p.meaning === 'それ以上分解しない基本語幹'
      ? `「${p.text}」はこれ以上パーツ分けしない基本語幹。${meaning ? `そのまま「${meaning}」の核として押さえよう。` : ''}`
      : `語根「${p.text}（${p.meaning}）」がそのまま核になっている。${meaning ? `「${meaning}」のイメージと直結する。` : ''}`;
  }

  const searchText = (realParts.map(p => `${p.text} ${p.meaning}`).join(' ') + ' ' + explanation).toLowerCase();

  const res = {
    word: cleaned,
    parts: allParts,
    canSplit,
    explanation,
    searchText
  };
  ETYMOLOGY_CACHE.set(cacheKey, res);
  return res;
}

// 問題出題用：単語の下に出す語源分割のみ（意味はネタバレ防止で非表示）
function renderEtymologySplitHtml(wordObj) {
  const info = analyzeWordEtymology(wordObj);
  if (!info || !info.parts || info.parts.length === 0) return '';
  return info.parts.map((p, idx) => {
    if (p.kind === 'sep') return '<span class="ety-split-sep">／</span>';
    const prev = info.parts[idx - 1];
    const dot = (idx > 0 && prev && prev.kind !== 'sep') ? '<span class="ety-split-dot">·</span>' : '';
    const txt = p.kind === 'prefix' ? `${p.text}-` : (p.kind === 'suffix' ? `-${p.text}` : p.text);
    return `${dot}<span class="ety-split-chip kind-${p.kind}">${escapeHtml(txt)}</span>`;
  }).join('');
}

// 単語帳・解答後解説用：各語源パーツ＋語源の意味＋成り立ち解説文
function renderEtymologyDetailHtml(wordObj) {
  const info = analyzeWordEtymology(wordObj);
  if (!info || !info.parts || info.parts.length === 0) return '';
  const kindLabelMap = { prefix: '接頭辞', root: '語根', suffix: '接尾辞', word: '語' };
  const partsHtml = info.parts.map(p => {
    if (p.kind === 'sep') return '<span class="ety-part-plus">＋</span>';
    const txt = p.kind === 'prefix' ? `${p.text}-` : (p.kind === 'suffix' ? `-${p.text}` : p.text);
    const kLabel = kindLabelMap[p.kind] || '語幹';
    return `<span class="ety-part-pill kind-${p.kind}">
      <span class="ety-part-tag">${kLabel}</span>
      <strong class="ety-part-text">${escapeHtml(txt)}</strong>
      <span class="ety-part-mean">${escapeHtml(p.meaning)}</span>
    </span>`;
  }).join('');

  return `<div class="vocab-etymology">
    <div class="ety-parts-row">${partsHtml}</div>
    <div class="ety-explain">${escapeHtml(info.explanation)}</div>
  </div>`;
}
/* =========================================================
   6-F. スペル類似語（≠ スペル注意）＆派生語（⑂ 派生語）自動抽出・キャッシュ
   ========================================================= */
let wordRelationCache = null;

function invalidateWordRelationCache() {
  wordRelationCache = null;
}

const REL_DERIV_SUFFIXES = [
  'ization', 'isation', 'ational', 'itional', 'ability', 'ibility',
  'atively', 'itively', 'ically', 'ication', 'fulness', 'lessness',
  'ation', 'ition', 'ution', 'ative', 'itive', 'atory', 'itory',
  'ement', 'iness', 'ious', 'eous', 'ical', 'ment', 'ness',
  'ance', 'ence', 'ancy', 'ency', 'able', 'ible', 'tion', 'sion',
  'less', 'ship', 'hood', 'ward', 'wise', 'ful', 'ive', 'ous',
  'ity', 'ist', 'ism', 'ize', 'ise', 'ify', 'ate', 'ant', 'ent',
  'ary', 'ery', 'ory', 'ure', 'age', 'ual', 'ial', 'ing', 'ish',
  'ic', 'al', 'ty', 'ly', 'er', 'or', 'ee', 'ed', 'en', 'y'
];

const REL_VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
let irregularFormToBaseMap = null;

function getIrregularFormToBaseMap() {
  if (irregularFormToBaseMap) return irregularFormToBaseMap;
  irregularFormToBaseMap = new Map();
  if (typeof IRREGULAR_FORMS === 'object' && IRREGULAR_FORMS) {
    Object.keys(IRREGULAR_FORMS).forEach(base => {
      const b = base.toLowerCase();
      irregularFormToBaseMap.set(b, b);
      (IRREGULAR_FORMS[base] || []).forEach(f => {
        const fl = String(f || '').toLowerCase();
        if (fl && !irregularFormToBaseMap.has(fl)) irregularFormToBaseMap.set(fl, b);
      });
    });
  }
  return irregularFormToBaseMap;
}

function normalizeSingleEnglishWord(raw) {
  const cleaned = String(raw || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/（[^）]*）/g, ' ')
    .split('/')[0]
    .trim()
    .toLowerCase();
  if (!cleaned || /[^a-z]/.test(cleaned)) return '';
  return cleaned;
}

function canonicalizeUsUkSpelling(w) {
  let s = String(w || '');
  if (!s) return '';
  s = s
    .replace(/ization$/, 'isation')
    .replace(/izing$/, 'ising')
    .replace(/ized$/, 'ised')
    .replace(/izer$/, 'iser')
    .replace(/ize$/, 'ise')
    .replace(/yzing$/, 'ysing')
    .replace(/yzed$/, 'ysed')
    .replace(/yze$/, 'yse')
    .replace(/ence$/, 'ense')
    .replace(/ogue$/, 'og')
    .replace(/mme$/, 'm')
    .replace(/lling$/, 'ling')
    .replace(/lled$/, 'led')
    .replace(/ller$/, 'ler')
    .replace(/llor$/, 'lor');
  if (s.length >= 5) {
    s = s
      .replace(/ourable$/, 'orable')
      .replace(/ourite$/, 'orite')
      .replace(/ouring$/, 'oring')
      .replace(/oured$/, 'ored')
      .replace(/our$/, 'or');
    if (/[bcdfghjklmnpqrstvwxz]re$/.test(s)) {
      s = s.slice(0, -2) + 'er';
    }
  }
  if (s.length >= 6) {
    s = s.replace(/ae/g, 'e').replace(/oe/g, 'e');
  }
  return s;
}

function isBritishAmericanVariant(a, b) {
  if (!a || !b || a === b) return false;
  return canonicalizeUsUkSpelling(a) === canonicalizeUsUkSpelling(b);
}

function buildRegularInflections(base) {
  const set = new Set();
  if (!base || base.length < 3) return set;
  set.add(base + 's');
  set.add(base + 'es');
  set.add(base + 'ed');
  set.add(base + 'ing');
  set.add(base + 'er');
  set.add(base + 'est');
  if (base.endsWith('e')) {
    const st = base.slice(0, -1);
    set.add(base + 'd');
    set.add(base + 'r');
    set.add(base + 'st');
    set.add(st + 'ing');
  }
  if (base.endsWith('y')) {
    const st = base.slice(0, -1);
    set.add(st + 'ies');
    set.add(st + 'ied');
    set.add(st + 'ier');
    set.add(st + 'iest');
  }
  const last = base[base.length - 1];
  if (/[bcdfghjklmnpqrstvwxz]/.test(last)) {
    set.add(base + last + 'ed');
    set.add(base + last + 'ing');
    set.add(base + last + 'er');
    set.add(base + last + 'est');
  }
  return set;
}

function isSimpleInflectionPair(a, b, inflMap) {
  if (!a || !b || a === b) return false;
  const irr = getIrregularFormToBaseMap();
  const ba = irr.get(a);
  const bb = irr.get(b);
  if (ba && bb && ba === bb) return true;
  const sa = inflMap.get(a);
  if (sa && sa.has(b)) return true;
  const sb = inflMap.get(b);
  if (sb && sb.has(a)) return true;
  return false;
}

function addNormalizedStemForms(targetSet, rawStem) {
  const st = String(rawStem || '');
  if (st.length < 4) return;
  targetSet.add(st);
  if (st.endsWith('e') && st.length >= 5) {
    targetSet.add(st.slice(0, -1));
  }
  if (st.endsWith('i') && st.length >= 4) {
    targetSet.add(st.slice(0, -1) + 'y');
  }
  if (st.endsWith('y') && st.length >= 4) {
    targetSet.add(st.slice(0, -1) + 'i');
  }
  if (st.length >= 5 && st[st.length - 1] === st[st.length - 2] && /[bcdfghjklmnpqrstvwxz]/.test(st[st.length - 1])) {
    targetSet.add(st.slice(0, -1));
  }
}

function extractDerivationStems(word) {
  const stems = new Set();
  if (!word || word.length < 4) return stems;

  // 元の語自身および末尾e/y正規化形を登録
  addNormalizedStemForms(stems, word);

  // 形態音韻変化の頻出パターンを吸収
  const morphReplacements = [
    [/plication$/, 'ply'],
    [/plicable$/, 'ply'],
    [/plicative$/, 'ply'],
    [/fication$/, 'fy'],
    [/ficatory$/, 'fy'],
    [/fying$/, 'fy'],
    [/fied$/, 'fy'],
    [/ception$/, 'ceiv'],
    [/ceptive$/, 'ceiv'],
    [/sumption$/, 'sum'],
    [/sumptive$/, 'sum'],
    [/scription$/, 'scrib'],
    [/scriptive$/, 'scrib'],
    [/ssion$/, 't'],
    [/ssion$/, 'ss'],
    [/sion$/, 'd'],
    [/sion$/, 's'],
    [/ability$/, 'abl'],
    [/ibility$/, 'ibl'],
    [/bility$/, 'bl'],
    [/tial$/, 't'],
    [/cial$/, 'c']
  ];
  morphReplacements.forEach(([re, rep]) => {
    if (re.test(word)) {
      const cand = word.replace(re, rep);
      if (cand.length >= 4) addNormalizedStemForms(stems, cand);
    }
  });

  // 接尾辞剥離（最大2段階まで反復）
  let frontier = [word];
  const visited = new Set([word]);
  for (let depth = 0; depth < 2; depth++) {
    const nextFrontier = [];
    for (let fi = 0; fi < frontier.length; fi++) {
      const cur = frontier[fi];
      for (let si = 0; si < REL_DERIV_SUFFIXES.length; si++) {
        const suf = REL_DERIV_SUFFIXES[si];
        if (cur.length > suf.length + 3 && cur.endsWith(suf)) {
          const base = cur.slice(0, -suf.length);
          if (base.length < 4) continue;
          addNormalizedStemForms(stems, base);
          if (suf === 'tion' || suf === 'ation' || suf === 'ition') {
            if (base.length >= 4) addNormalizedStemForms(stems, base + 't');
            if (base.endsWith('ic') && base.length >= 6) {
              addNormalizedStemForms(stems, base.slice(0, -2) + 'y');
            }
          }
          if (!visited.has(base)) {
            visited.add(base);
            nextFrontier.push(base);
          }
          // 末尾i→yや二重子音解除版も次段へ渡す
          if (base.endsWith('i')) {
            const yForm = base.slice(0, -1) + 'y';
            if (!visited.has(yForm)) { visited.add(yForm); nextFrontier.push(yForm); }
          }
          if (base.length >= 5 && base[base.length - 1] === base[base.length - 2]) {
            const dedup = base.slice(0, -1);
            if (!visited.has(dedup)) { visited.add(dedup); nextFrontier.push(dedup); }
          }
        }
      }
    }
    frontier = nextFrontier;
    if (!frontier.length) break;
  }

  return stems;
}

function damerauLevenshteinBounded(a, b, maxDist) {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const d = new Array(m + 1);
  for (let i = 0; i <= m; i++) {
    d[i] = new Int16Array(n + 1);
    d[i][0] = i;
  }
  for (let j = 0; j <= n; j++) d[0][j] = j;

  for (let i = 1; i <= m; i++) {
    let rowMin = maxDist + 1;
    const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const bj = b.charCodeAt(j - 1);
      const cost = ai === bj ? 0 : 1;
      let val = d[i - 1][j] + 1;
      const ins = d[i][j - 1] + 1;
      const sub = d[i - 1][j - 1] + cost;
      if (ins < val) val = ins;
      if (sub < val) val = sub;
      if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === bj) {
        const trans = d[i - 2][j - 2] + 1;
        if (trans < val) val = trans;
      }
      d[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return d[m][n];
}

function isSingleAdjacentTransposition(a, b) {
  if (a.length !== b.length || a.length < 2) return false;
  const diffs = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      diffs.push(i);
      if (diffs.length > 2) return false;
    }
  }
  if (diffs.length !== 2) return false;
  const [i, j] = diffs;
  return j === i + 1 && a[i] === b[j] && a[j] === b[i];
}

function isVowelOnlyDiff(a, b) {
  if (a.length !== b.length) return false;
  let diffCnt = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      diffCnt++;
      if (!REL_VOWELS.has(a[i]) || !REL_VOWELS.has(b[i])) return false;
    }
  }
  return diffCnt >= 1 && diffCnt <= 2;
}

function isDoubleLetterDiff(a, b) {
  if (Math.abs(a.length - b.length) !== 1) return false;
  const shorter = a.length < b.length ? a : b;
  const longer = a.length < b.length ? b : a;
  for (let i = 0; i < longer.length; i++) {
    if (shorter[i] !== longer[i]) {
      const removed = longer.slice(0, i) + longer.slice(i + 1);
      if (removed !== shorter) return false;
      return (i > 0 && longer[i] === longer[i - 1]) || (i + 1 < longer.length && longer[i] === longer[i + 1]);
    }
  }
  return false;
}

function ensureWordRelationIndex() {
  if (wordRelationCache) return wordRelationCache;

  const derivMap = new Map();
  const confMap = new Map();
  const entries = [];
  const inflMap = new Map();

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w || typeof w.id !== 'number') continue;
    derivMap.set(w.id, []);
    confMap.set(w.id, []);
    const clean = normalizeSingleEnglishWord(w.word);
    if (!clean) continue;
    if (!inflMap.has(clean)) inflMap.set(clean, buildRegularInflections(clean));
    entries.push({
      wordObj: w,
      clean,
      len: clean.length,
      posNorm: normalizePos(w.pos),
      stems: clean.length >= 4 ? extractDerivationStems(clean) : new Set()
    });
  }

  // 1) 派生語インデックス構築（共有語幹逆引きで高速化）
  const stemToEntries = new Map();
  entries.forEach((ent, idx) => {
    if (ent.len < 4) return;
    ent.stems.forEach(st => {
      if (st.length < 4) return;
      let arr = stemToEntries.get(st);
      if (!arr) { arr = []; stemToEntries.set(st, arr); }
      arr.push(idx);
    });
  });

  const derivPairSet = new Set(); // "minId:maxId"
  const derivScoreMap = new Map(); // id -> Map<otherId, { wordObj, score }>

  stemToEntries.forEach((idxList, stem) => {
    if (idxList.length < 2 || idxList.length > 60) return;
    for (let a = 0; a < idxList.length; a++) {
      const e1 = entries[idxList[a]];
      for (let b = a + 1; b < idxList.length; b++) {
        const e2 = entries[idxList[b]];
        if (e1.wordObj.id === e2.wordObj.id) continue;
        if (e1.clean === e2.clean) continue;
        const minLen = Math.min(e1.len, e2.len);
        if (minLen < 4) continue;
        // 誤爆対策：先頭3文字一致＋共通語幹が4文字以上かつ短い方の60%以上
        if (e1.clean.slice(0, 3) !== e2.clean.slice(0, 3)) continue;
        if (stem.length < 4 || (stem.length / minLen) < 0.6) continue;
        if (isBritishAmericanVariant(e1.clean, e2.clean)) continue;
        if (isSimpleInflectionPair(e1.clean, e2.clean, inflMap)) continue;

        const lo = Math.min(e1.wordObj.id, e2.wordObj.id);
        const hi = Math.max(e1.wordObj.id, e2.wordObj.id);
        derivPairSet.add(`${lo}:${hi}`);

        const score = stem.length * 10 - Math.abs(e1.len - e2.len);
        const reg = (srcId, targetObj) => {
          let m = derivScoreMap.get(srcId);
          if (!m) { m = new Map(); derivScoreMap.set(srcId, m); }
          const prev = m.get(targetObj.id);
          if (!prev || score > prev.score) m.set(targetObj.id, { wordObj: targetObj, score });
        };
        reg(e1.wordObj.id, e2.wordObj);
        reg(e2.wordObj.id, e1.wordObj);
      }
    }
  });

  derivScoreMap.forEach((m, id) => {
    const arr = Array.from(m.values())
      .sort((x, y) => y.score - x.score || x.wordObj.id - y.wordObj.id)
      .map(x => x.wordObj);
    derivMap.set(id, arr);
  });

  // 2) スペル類似語インデックス構築（文字数バケット差2以内のみ比較）
  const buckets = new Map();
  entries.forEach((ent, idx) => {
    if (ent.len < 4) return;
    let arr = buckets.get(ent.len);
    if (!arr) { arr = []; buckets.set(ent.len, arr); }
    arr.push(idx);
  });

  const confScoredMap = new Map(); // id -> Array<{ wordObj, score }>
  const addConf = (srcId, targetObj, score) => {
    let arr = confScoredMap.get(srcId);
    if (!arr) { arr = []; confScoredMap.set(srcId, arr); }
    arr.push({ wordObj: targetObj, score });
  };

  const lengths = Array.from(buckets.keys()).sort((a, b) => a - b);
  for (let li = 0; li < lengths.length; li++) {
    const len1 = lengths[li];
    const list1 = buckets.get(len1);
    for (let lj = li; lj < lengths.length; lj++) {
      const len2 = lengths[lj];
      if (len2 - len1 > 2) break;
      const list2 = buckets.get(len2);
      const sameBucket = (len1 === len2);

      for (let i = 0; i < list1.length; i++) {
        const e1 = entries[list1[i]];
        const startJ = sameBucket ? (i + 1) : 0;
        for (let j = startJ; j < list2.length; j++) {
          const e2 = entries[list2[j]];
          if (e1.wordObj.id === e2.wordObj.id) continue;
          if (e1.clean === e2.clean) continue;

          const minLen = len1; // len1 <= len2
          const maxLen = len2;
          if (minLen <= 3) continue;

          // 距離上限判定
          const maxDistAllowed = (minLen >= 6 && maxLen >= 8 && e1.clean.slice(0, 2) === e2.clean.slice(0, 2)) ? 2 : 1;
          if (maxLen - minLen > maxDistAllowed) continue;

          const dist = damerauLevenshteinBounded(e1.clean, e2.clean, maxDistAllowed);
          if (dist <= 0 || dist > maxDistAllowed) continue;

          const isTrans = (dist === 1) && isSingleAdjacentTransposition(e1.clean, e2.clean);
          const sameFirst = e1.clean[0] === e2.clean[0];

          // 文字数ごとのしきい値
          if (maxLen <= 5) {
            if (dist !== 1 || (!sameFirst && !isTrans)) continue;
          } else {
            if (dist === 1) {
              if (minLen <= 4 && !sameFirst && !isTrans) continue;
            } else if (dist === 2) {
              if (minLen < 6) continue;
              if (e1.clean.slice(0, 2) !== e2.clean.slice(0, 2)) continue;
              if ((1 - dist / maxLen) < 0.75) continue;
            }
          }

          // ノイズ除外フィルタ
          const lo = Math.min(e1.wordObj.id, e2.wordObj.id);
          const hi = Math.max(e1.wordObj.id, e2.wordObj.id);
          if (derivPairSet.has(`${lo}:${hi}`)) continue;
          if (isBritishAmericanVariant(e1.clean, e2.clean)) continue;
          if (isSimpleInflectionPair(e1.clean, e2.clean, inflMap)) continue;
          if (isSynonymPair(e1.wordObj, e2.wordObj)) continue;

          // 見間違いやすさスコア計算
          let score = (dist === 1 ? 45 : 20);
          if (isTrans) score += 18;
          if (isVowelOnlyDiff(e1.clean, e2.clean)) score += 16;
          if (isDoubleLetterDiff(e1.clean, e2.clean)) score += 16;
          if (sameFirst && e1.clean[e1.len - 1] === e2.clean[e2.len - 1]) score += 14;
          else if (sameFirst) score += 5;
          if (e1.posNorm === e2.posNorm && e1.posNorm !== 'other') score += 10;
          if (e1.len === e2.len) score += 6;
          score += Math.round((1 - dist / maxLen) * 15);

          addConf(e1.wordObj.id, e2.wordObj, score);
          addConf(e2.wordObj.id, e1.wordObj, score);
        }
      }
    }
  }

  confScoredMap.forEach((arr, id) => {
    arr.sort((a, b) => b.score - a.score || a.wordObj.id - b.wordObj.id);
    const dedup = [];
    const seen = new Set();
    for (let i = 0; i < arr.length && dedup.length < 3; i++) {
      if (!seen.has(arr[i].wordObj.id)) {
        seen.add(arr[i].wordObj.id);
        dedup.push(arr[i].wordObj);
      }
    }
    confMap.set(id, dedup);
  });

  wordRelationCache = { derivMap, confMap };
  return wordRelationCache;
}

function getConfusablesForWord(targetWord, limit) {
  if (!targetWord || typeof targetWord.id !== 'number') return [];
  const idx = ensureWordRelationIndex();
  const list = idx.confMap.get(targetWord.id) || [];
  const cap = typeof limit === 'number' ? limit : 3;
  return list.slice(0, cap);
}

function getDerivativesForWord(targetWord) {
  if (!targetWord || typeof targetWord.id !== 'number') return [];
  const idx = ensureWordRelationIndex();
  return idx.derivMap.get(targetWord.id) || [];
}

function shortenMeaningForRel(meaningStr, maxLen) {
  const cap = maxLen || 16;
  const cleaned = String(meaningStr || '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[≒＝=][^；;、・\/]*/g, '')
    .trim();
  const first = cleaned.split(/[；;]/)[0].trim() || cleaned;
  if (first.length <= cap) return first;
  return first.slice(0, cap) + '…';
}

function formatShortPosBadge(posStr) {
  const p = normalizePos(posStr);
  if (p === 'verb') return '動';
  if (p === 'noun') return '名';
  if (p === 'adj') return '形';
  const raw = String(posStr || '').trim();
  if (!raw) return '他';
  if (raw.includes('副')) return '副';
  if (raw.includes('前')) return '前';
  if (raw.includes('接')) return '接';
  return raw.slice(0, 1);
}

// 共通レンダラ：≠ スペル注意・⑂ 派生語・（任意で）≒ 類義語を3枠で分かりやすく描画
function renderWordRelationPanelsHtml(targetWord, opts) {
  if (!targetWord) return '';
  const o = opts || {};
  const ctx = o.context || 'vocab'; // 'feedback' | 'vocab' | 'modal'
  const includeSynonyms = !!o.includeSynonyms;
  const confs = getConfusablesForWord(targetWord, 3);
  const derivs = getDerivativesForWord(targetWord);
  const syns = includeSynonyms ? getSynonymsForWord(targetWord) : [];

  if (confs.length === 0 && derivs.length === 0 && syns.length === 0) return '';

  const parts = [];

  // ≒ 類義語枠（includeSynonyms時）
  if (includeSynonyms && syns.length > 0) {
    const visibleCount = 3;
    const hasMore = syns.length > visibleCount;
    const synUid = `rel-syn-${ctx}-${targetWord.id}`;
    parts.push(`
      <div class="rel-box rel-box-syn">
        <div class="rel-box-head">
          <span class="rel-box-title">≒ 類義語（${syns.length}件）</span>
        </div>
        <div class="rel-syn-list" id="${synUid}">
          ${syns.map((sw, idx) => `
            <button type="button" class="rel-line-item rel-syn-item${idx >= visibleCount ? ' rel-extra-item hidden' : ''}" data-rel-word-id="${sw.id}" data-rel-ctx="${ctx}">
              <span class="rel-line-word">${escapeHtml(sw.word)}</span>
              ${sw.pos ? `<span class="rel-pos-badge">${escapeHtml(formatShortPosBadge(sw.pos))}</span>` : ''}
              <span class="rel-line-mean">${escapeHtml(shortenMeaningForRel(sw.meaning, 18))}</span>
              <span class="rel-line-id">No.${sw.id}</span>
            </button>
          `).join('')}
        </div>
        ${hasMore ? `<button type="button" class="rel-more-btn" data-rel-more="${synUid}" data-more-count="${syns.length - visibleCount}">他${syns.length - visibleCount}件を表示</button>` : ''}
      </div>
    `);
  }

  // ≠ スペル注意（意味は別！）枠：アンバー／オレンジ系・1行コンパクト表示
  if (confs.length > 0) {
    parts.push(`
      <div class="rel-box rel-box-conf">
        <div class="rel-box-head">
          <span class="rel-box-title">≠ スペル注意（意味は別！）</span>
        </div>
        <div class="rel-conf-list">
          ${confs.map(cw => `
            <button type="button" class="rel-line-item rel-conf-item" data-rel-word-id="${cw.id}" data-rel-ctx="${ctx}">
              <span class="rel-line-word">${escapeHtml(cw.word)}</span>
              ${cw.pos ? `<span class="rel-pos-badge conf">${escapeHtml(formatShortPosBadge(cw.pos))}</span>` : ''}
              <span class="rel-line-mean">${escapeHtml(shortenMeaningForRel(cw.meaning, 18))}</span>
              <span class="rel-line-id">No.${cw.id}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `);
  }

  // ⑂ 派生語枠：ブルー／グレー系・チップ横並び折り返し・4件以上折りたたみ
  if (derivs.length > 0) {
    const visibleCount = 3;
    const hasMore = derivs.length > visibleCount;
    const derivUid = `rel-deriv-${ctx}-${targetWord.id}`;
    parts.push(`
      <div class="rel-box rel-box-deriv">
        <div class="rel-box-head">
          <span class="rel-box-title">⑂ 派生語（${derivs.length}件）</span>
        </div>
        <div class="rel-deriv-chips" id="${derivUid}">
          ${derivs.map((dw, idx) => `
            <button type="button" class="rel-deriv-chip${idx >= visibleCount ? ' rel-extra-item hidden' : ''}" data-rel-word-id="${dw.id}" data-rel-ctx="${ctx}">
              <span class="rel-pos-badge deriv">${escapeHtml(formatShortPosBadge(dw.pos))}</span>
              <span class="rel-chip-word">${escapeHtml(dw.word)}</span>
              <span class="rel-chip-mean">${escapeHtml(shortenMeaningForRel(dw.meaning, 12))}</span>
            </button>
          `).join('')}
        </div>
        ${hasMore ? `<button type="button" class="rel-more-btn deriv" data-rel-more="${derivUid}" data-more-count="${derivs.length - visibleCount}">他${derivs.length - visibleCount}件を表示</button>` : ''}
      </div>
    `);
  }

  return `<div class="rel-panels-wrap rel-ctx-${ctx}">${parts.join('')}</div>`;
}
