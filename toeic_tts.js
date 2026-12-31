'use strict';

/* toeic_tts.js : Web Speech API音声読み上げエンジン（0.75x〜1.5x・話者別声分け/ピッチ・再生/一時停止/1文リピート） */

window.ToeicTTS = (() => {
  const RATES = [0.75, 0.9, 1.0, 1.15, 1.25, 1.5];
  let queue = [];
  let queueIndex = -1;
  let playing = false;
  let paused = false;
  let sessionToken = 0;
  let onStateCb = null;

  function isSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  function getEnglishVoices() {
    if (!isSupported()) return [];
    const all = window.speechSynthesis.getVoices() || [];
    const en = all.filter(v => /^en[-_]/i.test(v.lang));
    return en.length ? en : all;
  }

  function pickVoiceForSpeaker(gender, speakerIdx) {
    const voices = getEnglishVoices();
    const diversity = ToeicStorage.getSettings().ttsVoiceDiversity;
    const defaultPitch = diversity ? (gender === 'female' ? 1.12 : (gender === 'male' ? 0.88 : 1.0)) : 1.0;
    if (!voices.length) return { voice: null, pitch: defaultPitch };

    const femaleRe = /(samantha|victoria|karen|moira|tessa|fiona|ava|allison|zira|aria|jenny|sara|female|woman)/i;
    const maleRe = /(alex|daniel|fred|oliver|tom|aaron|david|guy|mark|arthur|male|man)/i;
    const usVoices = voices.filter(v => /^en[-_]US/i.test(v.lang));
    const pool = usVoices.length >= 2 ? usVoices : voices;

    let matched = null;
    if (gender === 'female') matched = pool.find(v => femaleRe.test(v.name));
    else if (gender === 'male') matched = pool.find(v => maleRe.test(v.name));

    if (!matched) {
      matched = pool[speakerIdx % pool.length] || pool[0];
    }

    let pitch = 1.0;
    if (diversity) {
      if (gender === 'female') pitch = 1.12;
      else if (gender === 'male') pitch = 0.88;
      else pitch = [1.0, 1.12, 0.88][speakerIdx % 3];
    }
    return { voice: matched, pitch };
  }

  function emitState(extra) {
    if (typeof onStateCb === 'function') {
      onStateCb(Object.assign({ playing, paused, index: queueIndex }, extra || {}));
    }
  }

  function stop() {
    sessionToken++;
    playing = false;
    paused = false;
    queue = [];
    queueIndex = -1;
    if (isSupported()) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    emitState();
  }

  function pauseOrResume() {
    if (!isSupported() || !playing) return;
    if (paused) {
      paused = false;
      try { window.speechSynthesis.resume(); } catch (e) {}
      emitState();
    } else {
      paused = true;
      try { window.speechSynthesis.pause(); } catch (e) {}
      emitState();
    }
  }

  function speakNext(token) {
    if (token !== sessionToken) return;
    if (queueIndex >= queue.length) {
      playing = false;
      paused = false;
      queueIndex = -1;
      emitState({ finished: true });
      return;
    }
    const item = queue[queueIndex];
    const rate = Number(ToeicStorage.getSettings().ttsRate) || 1.0;
    const { voice, pitch } = pickVoiceForSpeaker(item.gender, item.speakerIdx || 0);

    const utter = new SpeechSynthesisUtterance(item.text);
    utter.lang = (voice && voice.lang) || 'en-US';
    utter.rate = rate;
    utter.pitch = pitch;
    if (voice) utter.voice = voice;

    emitState({ currentItem: item });

    utter.onend = () => {
      if (token !== sessionToken) return;
      const gap = item.pauseMs || 350;
      setTimeout(() => {
        if (token !== sessionToken) return;
        queueIndex++;
        speakNext(token);
      }, gap);
    };
    utter.onerror = () => {
      if (token !== sessionToken) return;
      queueIndex++;
      speakNext(token);
    };
    try {
      window.speechSynthesis.speak(utter);
    } catch (e) {
      stop();
    }
  }

  function playSequence(items, cb) {
    if (!isSupported()) {
      if (typeof showToast === 'function') showToast('このブラウザは音声読み上げに非対応です');
      return;
    }
    stop();
    onStateCb = cb || null;
    queue = (items || []).filter(it => it && String(it.text || '').trim());
    if (!queue.length) return;
    playing = true;
    paused = false;
    queueIndex = 0;
    const token = ++sessionToken;
    speakNext(token);
  }

  function speakSentence(text, gender, speakerIdx) {
    if (!text) return;
    playSequence([{ text, gender: gender || 'neutral', speakerIdx: speakerIdx || 0, pauseMs: 100 }], null);
  }

  return {
    RATES,
    isSupported,
    getCurrentRate: () => Number(ToeicStorage.getSettings().ttsRate) || 1.0,
    playSequence,
    speakSentence,
    pauseOrResume,
    stop,
    isPlaying: () => playing,
    isPaused: () => paused
  };
})();
