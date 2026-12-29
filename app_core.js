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
  } catch (e) {}
}

function storageRemove(key) {
  try {
    localStorage.removeItem(key);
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
  limit: 50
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
}

function initData() {
  loadBuiltInChunks();

  const savedSet = storageGet(KEYS.SETTINGS, null);
  if (savedSet && typeof savedSet === 'object') {
    settings = Object.assign({}, DEFAULT_SETTINGS, savedSet);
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

function speakEnglish(text, notifyUnsupported) {
  if (!text) return;
  if (!('speechSynthesis' in window)) {
    if (notifyUnsupported) showToast('このブラウザは音声読み上げに非対応です');
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = Number(settings.speechRate) || 1.0;
    const voices = window.speechSynthesis.getVoices();
    const enVoice = pickPreferredUsVoice(voices);
    if (enVoice) utter.voice = enVoice;
    window.speechSynthesis.speak(utter);
  } catch (e) {
    if (notifyUnsupported) showToast('音声を再生できませんでした');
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
