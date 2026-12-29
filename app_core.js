'use strict';

/* app_core.js : 定数・ストレージ・状態管理・単語読込・ユーティリティ */

/* =========================================================
   1. ストレージキー & デフォルト設定
   ========================================================= */
const BACKUP_SCHEMA_VERSION = 2;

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

// Web Speech API 英語発音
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
    const enVoice = voices.find(v => v.lang === 'en-US') || voices.find(v => v.lang && v.lang.startsWith('en'));
    if (enVoice) utter.voice = enVoice;
    window.speechSynthesis.speak(utter);
  } catch (e) {
    if (notifyUnsupported) showToast('音声を再生できませんでした');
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
   6-B. 発音記号（IPA）管理・自動取得
   ========================================================= */
function normalizePhoneticKey(wordStr) {
  return String(wordStr || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getWordPhonetic(w) {
  if (!w) return '';
  if (w.phonetic && String(w.phonetic).trim()) return String(w.phonetic).trim();
  const key = normalizePhoneticKey(w.word);
  return phoneticCache[key] || '';
}

function updatePhoneticDomElements(wordStr, phonetic) {
  if (!phonetic) return;
  const key = normalizePhoneticKey(wordStr);
  document.querySelectorAll('[data-phonetic-word]').forEach(el => {
    if (el.dataset.phoneticWord === key) {
      el.textContent = phonetic;
      el.classList.remove('hidden', 'empty');
    }
  });
}

function renderPhoneticInlineHtml(w, extraClass) {
  const key = normalizePhoneticKey(w && w.word);
  const ph = getWordPhonetic(w);
  const cls = 'phonetic-inline' + (extraClass ? ' ' + extraClass : '') + (ph ? '' : ' empty');
  return `<span class="${cls}" data-phonetic-word="${escapeHtml(key)}">${escapeHtml(ph)}</span>`;
}

function extractPhoneticFromApiEntry(data) {
  if (!Array.isArray(data) || data.length === 0) return '';
  let fallback = '';
  for (let i = 0; i < data.length; i++) {
    const entry = data[i];
    if (entry && Array.isArray(entry.phonetics)) {
      // US発音優先
      for (let j = 0; j < entry.phonetics.length; j++) {
        const p = entry.phonetics[j];
        const txt = p && p.text ? String(p.text).trim() : '';
        if (!txt) continue;
        const audio = String(p.audio || '').toLowerCase();
        if (audio.includes('-us.') || audio.includes('_us')) return txt;
        if (!fallback) fallback = txt;
      }
    }
    if (!fallback && entry && entry.phonetic && String(entry.phonetic).trim()) {
      fallback = String(entry.phonetic).trim();
    }
  }
  return fallback;
}

async function fetchSingleTokenPhonetic(token) {
  const clean = String(token || '').trim().toLowerCase().replace(/^[^a-z]+|[^a-z']+$/g, '');
  if (!clean) return '';
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`;
  const res = await fetch(url);
  if (!res.ok) return '';
  const data = await res.json();
  return extractPhoneticFromApiEntry(data);
}

async function fetchPhoneticOnline(wordStr, force) {
  const key = normalizePhoneticKey(wordStr);
  if (!key) return '';
  if (!force && phoneticCache[key]) return phoneticCache[key];
  if (!force && phoneticNotFound.has(key)) return '';
  if (phoneticPending.has(key)) return phoneticPending.get(key);

  const task = (async () => {
    try {
      // 括弧やスラッシュの前の主見出し語を抽出
      const primary = key.replace(/\([^)]*\)/g, '').split('/')[0].trim();
      if (!primary) return '';

      let found = '';
      if (!primary.includes(' ')) {
        found = await fetchSingleTokenPhonetic(primary);
      } else {
        // 熟語・複数語：まずそのまま問い合わせ、無ければ3語以内なら各語を結合
        found = await fetchSingleTokenPhonetic(primary);
        if (!found) {
          const parts = primary.split(/\s+/).filter(Boolean);
          if (parts.length <= 3) {
            const results = [];
            for (let i = 0; i < parts.length; i++) {
              const p = await fetchSingleTokenPhonetic(parts[i]);
              if (p) results.push(p.replace(/^\/|\/$/g, ''));
            }
            if (results.length === parts.length) {
              found = '/' + results.join(' ') + '/';
            }
          }
        }
      }

      if (found) {
        phoneticCache[key] = found;
        storageSet(KEYS.PHONETICS, phoneticCache);
        phoneticNotFound.delete(key);
        updatePhoneticDomElements(wordStr, found);
        return found;
      } else {
        phoneticNotFound.add(key);
        return '';
      }
    } catch (e) {
      return '';
    } finally {
      phoneticPending.delete(key);
    }
  })();

  phoneticPending.set(key, task);
  return task;
}

function ensurePhoneticForWord(w) {
  if (!w || !w.word) return;
  if (getWordPhonetic(w)) return;
  fetchPhoneticOnline(w.word, false);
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
