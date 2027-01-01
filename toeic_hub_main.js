'use strict';

/* toeic_hub_main.js : Part選択ホーム・高速化＆自動ストック管理・実戦ミックス・全問保存＆見直し・統合設定・4タブ統括 (v3) */

window.ToeicHubUI = (() => {
  const PARTS_META = [
    { part: 2, name: '応答問題', desc: '音声を聞いて最適な3択応答を選ぶ' },
    { part: 3, name: '会話問題', desc: '男女の会話TTS＋設問3問セット' },
    { part: 4, name: '説明文問題', desc: 'アナウンス・留守電＋設問3問' },
    { part: 5, name: '短文穴埋め', desc: '品詞・文法・語彙の即答トレーニング' },
    { part: 6, name: '長文穴埋め', desc: 'ビジネス文書の4空所＋文挿入問題' },
    { part: 7, name: '長文読解', desc: 'メール・記事・チャットの読解演習' }
  ];

  const DIFF_OPTIONS = [
    { id: 'real_mix', label: '実戦ミックス', desc: '基礎20%・標準30%・応用30%・難問20% を本番風にランダム出題（難易度は解答後に表示）' },
    { id: '500', label: '500点', desc: '目標500点レベル（基礎）に固定して出題' },
    { id: '600', label: '600点', desc: '目標600点レベル（標準）に固定して出題' },
    { id: '730', label: '730点', desc: '目標730点レベル（応用）に固定して出題' },
    { id: '860+', label: '860+点', desc: '目標860+点レベル（難問）に固定して出題' }
  ];

  const PREFETCH_OPTIONS = [
    { id: 'all_1', label: '全Part作り置き(推奨)', desc: '起動後に選択中Partを2問＋他Partを各1問ずつ静かに作成して待ち時間を0秒化' },
    { id: 'all_2', label: '全Part多め(各2〜3問)', desc: '通信やAPI枠に余裕がある人向け。全パートたっぷりストック' },
    { id: 'current_2', label: '選択Partのみ', desc: 'よく使うPartだけ2問先読み（API消費を最小化）' },
    { id: 'off', label: '演習中のみ先読み', desc: '1問目を開いてから解いてる時間で次の問題を生成する' }
  ];

  const reviewFilterState = {
    status: 'all',
    part: 'all',
    search: '',
    limit: 40
  };

  function formatDateShort(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function getStockBadgeInfo(part, opts) {
    const cnt = ToeicPrefetch.getStockCount(part, opts);
    const loading = ToeicPrefetch.isLoading(part, opts);
    if (loading && cnt === 0) return { cls: 'loading', text: '⏳ 作成中' };
    if (loading && cnt > 0) return { cls: 'ready', text: `⚡ ${cnt}問+` };
    if (cnt > 0) return { cls: 'ready', text: `⚡ ${cnt}問済` };
    return { cls: '', text: '未ストック' };
  }

  // ハブ画面の再描画なしでストック表示だけをリアルタイム更新
  function refreshHubStockUI() {
    const hubEl = document.getElementById('view-toeic-hub');
    if (!hubEl || !hubEl.classList.contains('active')) return;
    const s = ToeicStorage.getSettings();
    const opts = { scoreBand: s.targetScore || 'real_mix', weakVocabPriority: !!s.weakVocabPriority };
    const total = ToeicPrefetch.getTotalStockCount(opts);
    const auto = ToeicPrefetch.getAutoStockState();

    const titleEl = hubEl.querySelector('#hub-stock-title');
    const subEl = hubEl.querySelector('#hub-stock-sub');
    const runBtn = hubEl.querySelector('#hub-stock-run');
    if (titleEl) {
      titleEl.textContent = auto.running
        ? `⏳ ${auto.message || '裏側で問題を作り置き中...'}`
        : (total > 0 ? `⚡ 現在の条件で ${total}問 ストック済（即開く）` : '問題ストック：0問');
    }
    if (subEl) {
      subEl.textContent = auto.running
        ? '今ある問題から待ち時間0秒で解けるよ（解き始めると現在Partを優先）'
        : (s.autoPrefetchMode === 'off'
          ? '現在は「演習中のみ先読み」設定だよ。手動補充もOK'
          : (auto.message === '全パート準備OK' ? '全パートの作り置きが完了してるよ！' : '開いてる間に自動で全Partを順番に作り置きするよ'));
    }
    if (runBtn) {
      runBtn.textContent = auto.running ? '停止' : '今すぐ補充';
      runBtn.classList.toggle('primary', !auto.running);
    }

    PARTS_META.forEach(m => {
      const badge = hubEl.querySelector(`#hub-part-stock-${m.part}`);
      if (!badge) return;
      const bi = getStockBadgeInfo(m.part, opts);
      badge.className = 'toeic-part-stock' + (bi.cls ? ' ' + bi.cls : '');
      badge.textContent = bi.text;
    });

    const startBtn = hubEl.querySelector('#hub-start-btn');
    if (startBtn) {
      const curDiff = DIFF_OPTIONS.find(d => d.id === s.targetScore) || DIFF_OPTIONS[0];
      const spCnt = ToeicPrefetch.getStockCount(Number(s.selectedPart), opts);
      startBtn.textContent = spCnt > 0
        ? `⚡ Part ${s.selectedPart}（${curDiff.label}）をすぐ開始`
        : `Part ${s.selectedPart}（${curDiff.label}）をスタート`;
    }
  }

  function renderHub(container) {
    if (!container) return;
    const s = ToeicStorage.getSettings();
    const st = ToeicStorage.getStats();
    const weakCount = ToeicVocabLinker.getWeakVocabPoolCount();
    const hasKey = !!String(s.apiKey || '').trim();
    const curDiff = DIFF_OPTIONS.find(d => d.id === s.targetScore) || DIFF_OPTIONS[0];
    const curPref = PREFETCH_OPTIONS.find(x => x.id === (s.autoPrefetchMode || 'all_1')) || PREFETCH_OPTIONS[0];
    const opts = { scoreBand: s.targetScore || 'real_mix', weakVocabPriority: !!s.weakVocabPriority };
    const spCnt = ToeicPrefetch.getStockCount(Number(s.selectedPart), opts);

    container.innerHTML = `
      ${!hasKey ? `
        <div class="notice-banner" style="margin-bottom:12px;">
          まだGemini APIキーが未設定だよ。「設定」タブでキーを入れると無限AI演習がすぐ使えるよ！
          <div style="margin-top:8px;">
            <button type="button" class="btn-primary" id="hub-go-settings" style="padding:8px 12px;font-size:13px;">設定タブを開く</button>
          </div>
        </div>
      ` : `
        <div class="toeic-stock-bar">
          <div class="toeic-stock-bar-top">
            <div style="min-width:0;flex:1;">
              <div class="toeic-stock-title" id="hub-stock-title">問題ストック確認中...</div>
              <div class="toeic-stock-sub" id="hub-stock-sub"></div>
            </div>
            <div class="toeic-stock-actions">
              <button type="button" class="toeic-audio-btn primary" id="hub-stock-run" style="padding:6px 10px;font-size:11.5px;">今すぐ補充</button>
              <button type="button" class="toeic-audio-btn" id="hub-stock-clear" style="padding:6px 8px;font-size:11.5px;">消去</button>
            </div>
          </div>
        </div>
      `}

      <section class="card">
        <div class="section-label">
          <span>演習するPartを選択</span>
          <span>モデル：${escapeHtml(ToeicStorage.getActiveModel())}</span>
        </div>
        <div class="toeic-part-grid">
          ${PARTS_META.map(m => {
            const ps = st[m.part] || { attempts: 0, correct: 0 };
            const acc = ps.attempts > 0 ? Math.round((ps.correct / ps.attempts) * 100) + '%' : '未実施';
            const bi = getStockBadgeInfo(m.part, opts);
            return `
              <button type="button" class="toeic-part-card ${Number(s.selectedPart) === m.part ? 'selected' : ''}" data-part="${m.part}">
                <div class="toeic-part-top">
                  <span class="toeic-part-num">Part ${m.part}</span>
                  <div class="toeic-part-badges">
                    <span class="toeic-part-stock ${bi.cls}" id="hub-part-stock-${m.part}">${bi.text}</span>
                    <span class="toeic-part-acc">${acc}</span>
                  </div>
                </div>
                <div class="toeic-part-name">${m.name}</div>
                <div class="toeic-part-desc">${m.desc}</div>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <section class="card">
        <div class="section-label">出題・高速化オプション</div>

        <div class="setting-row col">
          <div class="setting-label">難易度・レベル</div>
          <div class="chip-row" id="hub-score-row">
            ${DIFF_OPTIONS.map(d => `
              <button type="button" class="chip ${s.targetScore === d.id ? 'active' : ''}" data-score="${d.id}">${d.label}</button>
            `).join('')}
          </div>
          <div class="setting-desc">${escapeHtml(curDiff.desc)}</div>
        </div>

        <div class="setting-row col">
          <div class="setting-label">起動時の自動作り置き（待ち時間対策）</div>
          <div class="chip-row" id="hub-prefetch-row">
            ${PREFETCH_OPTIONS.map(o => `
              <button type="button" class="chip ${(s.autoPrefetchMode || 'all_1') === o.id ? 'active' : ''}" data-pref="${o.id}">${o.label}</button>
            `).join('')}
          </div>
          <div class="setting-desc">${escapeHtml(curPref.desc)}</div>
        </div>

        <div class="setting-row col">
          <div class="setting-label">思考レベル（Gemini 4 速度調整）</div>
          <div class="chip-row" id="hub-think-row">
            ${ToeicAPI.THINKING_PROFILES.map(tp => `
              <button type="button" class="chip ${(s.thinkingProfile || 'auto') === tp.id ? 'active' : ''}" data-think="${tp.id}">${tp.label}</button>
            `).join('')}
          </div>
          <div class="setting-desc">${escapeHtml((ToeicAPI.THINKING_PROFILES.find(x => x.id === (s.thinkingProfile || 'auto')) || ToeicAPI.THINKING_PROFILES[0]).desc)}</div>
        </div>

        <div class="setting-row col">
          <div class="setting-label">セット数</div>
          <div class="chip-row" id="hub-count-row">
            ${[['1', '1セット'], ['3', '3セット'], ['5', '5セット'], ['infinite', '無限演習']].map(([val, lbl]) => `
              <button type="button" class="chip ${String(s.sessionCount) === val ? 'active' : ''}" data-cnt="${val}">${lbl}</button>
            `).join('')}
          </div>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">単語帳の苦手・未習得単語を優先して含める</div>
            <div class="setting-desc">現在の苦手・未習得候補：${weakCount}語から自動抽出して出題</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="hub-weak-toggle" ${s.weakVocabPriority ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">未登録の英単語に薄い下線を表示</div>
            <div class="setting-desc">タップしてその場で単語帳に即登録しやすくする</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="hub-miss-toggle" ${s.showMissUnderline !== false ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
      </section>

      <button type="button" class="btn-primary" id="hub-start-btn" style="padding:13px 16px;font-size:15px;">
        ${spCnt > 0 ? `⚡ Part ${s.selectedPart}（${escapeHtml(curDiff.label)}）をすぐ開始` : `Part ${s.selectedPart}（${escapeHtml(curDiff.label)}）をスタート`}
      </button>
    `;

    const goSet = container.querySelector('#hub-go-settings');
    if (goSet) goSet.addEventListener('click', () => ToeicMain.switchSuiteTab('toeic-settings'));

    const runBtn = container.querySelector('#hub-stock-run');
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        if (ToeicPrefetch.isAutoStockRunning()) {
          ToeicPrefetch.stopAutoStock();
        } else {
          ToeicMain.triggerAutoStock(true);
        }
        refreshHubStockUI();
      });
    }
    const clrBtn = container.querySelector('#hub-stock-clear');
    if (clrBtn) {
      clrBtn.addEventListener('click', () => {
        ToeicPrefetch.clear();
        refreshHubStockUI();
        if (typeof showToast === 'function') showToast('ストック済みの未解答問題を消去したよ');
      });
    }

    container.querySelectorAll('.toeic-part-card').forEach(card => {
      card.addEventListener('click', () => {
        ToeicStorage.saveSettings({ selectedPart: Number(card.dataset.part) });
        renderHub(container);
      });
    });

    container.querySelector('#hub-score-row').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ targetScore: b.dataset.score });
      ToeicPrefetch.stopAutoStock();
      renderHub(container);
      ToeicMain.triggerAutoStock(false);
    });

    container.querySelector('#hub-prefetch-row').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ autoPrefetchMode: b.dataset.pref });
      if (b.dataset.pref === 'off') ToeicPrefetch.stopAutoStock();
      else ToeicMain.triggerAutoStock(false);
      renderHub(container);
    });

    container.querySelector('#hub-think-row').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ thinkingProfile: b.dataset.think, fastMode: b.dataset.think !== 'high' });
      renderHub(container);
      if (typeof showToast === 'function') showToast(`思考レベル設定：${b.textContent}`);
    });

    container.querySelector('#hub-count-row').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ sessionCount: b.dataset.cnt });
      renderHub(container);
    });

    container.querySelector('#hub-weak-toggle').addEventListener('change', (e) => {
      ToeicStorage.saveSettings({ weakVocabPriority: e.target.checked });
      ToeicPrefetch.stopAutoStock();
      ToeicMain.triggerAutoStock(false);
      refreshHubStockUI();
    });

    container.querySelector('#hub-miss-toggle').addEventListener('change', (e) => {
      ToeicStorage.saveSettings({ showMissUnderline: e.target.checked });
      ToeicVocabLinker.applyMissUnderlineBodyClass();
    });

    container.querySelector('#hub-start-btn').addEventListener('click', () => {
      const cur = ToeicStorage.getSettings();
      ToeicMain.startPracticeSession(Number(cur.selectedPart));
    });

    refreshHubStockUI();
  }

  function getFilteredSavedProblems(allSaved, dueIdSet) {
    const q = reviewFilterState.search.trim().toLowerCase();
    return allSaved.filter(item => {
      if (reviewFilterState.part !== 'all' && Number(item.part) !== Number(reviewFilterState.part)) return false;
      if (reviewFilterState.status === 'wrong' && item.status !== 'wrong') return false;
      if (reviewFilterState.status === 'partial' && item.status !== 'partial') return false;
      if (reviewFilterState.status === 'correct' && item.status !== 'correct') return false;
      if (reviewFilterState.status === 'due' && !dueIdSet.has(item.id)) return false;
      if (reviewFilterState.status === 'pinned' && !item.pinned) return false;
      if (q) {
        const hay = `${item.summary || ''} ${item.summaryJa || ''} part ${item.part} ${item.scoreBand || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderReview(container) {
    if (!container) return;
    const st = ToeicStorage.getStats();
    const diffSt = ToeicStorage.getDiffStats();
    const queue = ToeicStorage.getReviewQueue();
    const allSaved = ToeicStorage.getSavedProblems();
    const now = Date.now();
    const dueItems = queue.filter(i => (i.nextDueAt || 0) <= now);
    const dueIdSet = new Set(dueItems.map(i => i.id));

    let totalAtt = 0, totalCor = 0;
    let weakestPart = null, weakestRate = 101;
    [2, 3, 4, 5, 6, 7].forEach(p => {
      totalAtt += st[p].attempts;
      totalCor += st[p].correct;
      if (st[p].attempts >= 2) {
        const r = Math.round((st[p].correct / st[p].attempts) * 100);
        if (r < weakestRate) { weakestRate = r; weakestPart = p; }
      }
    });
    const overallAcc = totalAtt > 0 ? Math.round((totalCor / totalAtt) * 100) : 0;

    const counts = {
      all: allSaved.length,
      wrong: allSaved.filter(x => x.status === 'wrong').length,
      partial: allSaved.filter(x => x.status === 'partial').length,
      correct: allSaved.filter(x => x.status === 'correct').length,
      due: allSaved.filter(x => dueIdSet.has(x.id)).length,
      pinned: allSaved.filter(x => x.pinned).length
    };
    const filtered = getFilteredSavedProblems(allSaved, dueIdSet);
    const visible = filtered.slice(0, reviewFilterState.limit);

    const diffLabels = [
      ['500', '500点（基礎）'],
      ['600', '600点（標準）'],
      ['730', '730点（応用）'],
      ['860+', '860+点（難問）']
    ];

    container.innerHTML = `
      <section class="card">
        <div class="section-label">Part 2〜7 演習サマリー</div>
        <div class="toeic-summary-grid-4">
          <div class="toeic-kpi-box">
            <div class="toeic-kpi-lbl">総解答数</div>
            <div class="toeic-kpi-val">${totalAtt}</div>
          </div>
          <div class="toeic-kpi-box">
            <div class="toeic-kpi-lbl">総合正答率</div>
            <div class="toeic-kpi-val">${totalAtt ? overallAcc + '%' : '--'}</div>
          </div>
          <div class="toeic-kpi-box">
            <div class="toeic-kpi-lbl">保存問題</div>
            <div class="toeic-kpi-val">${allSaved.length}</div>
          </div>
          <div class="toeic-kpi-box">
            <div class="toeic-kpi-lbl">復習時期</div>
            <div class="toeic-kpi-val" style="color:${dueItems.length ? 'var(--wrong)' : 'var(--text)'};">${dueItems.length}</div>
          </div>
        </div>
        ${weakestPart ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;padding:8px 10px;border-radius:var(--radius-sm);background:var(--warn-bg);color:var(--warn);font-weight:800;flex-wrap:wrap;">
            <span>🎯 現在の弱点：Part ${weakestPart}（正答率 ${weakestRate}%）</span>
            <button type="button" class="toeic-mini-play" id="rev-go-weak" data-part="${weakestPart}">Part ${weakestPart} を解く →</button>
          </div>
        ` : ''}
      </section>

      <section class="card">
        <div class="section-label">Part別 正答率</div>
        ${PARTS_META.map(m => {
          const ps = st[m.part];
          const pct = ps.attempts > 0 ? Math.round((ps.correct / ps.attempts) * 100) : 0;
          const barCls = ps.attempts === 0 ? '' : (pct < 60 ? 'weak' : (pct >= 80 ? 'good' : ''));
          return `
            <div class="toeic-stat-bar-row">
              <div class="toeic-stat-bar-head">
                <span>Part ${m.part}（${m.name}）</span>
                <span>${ps.attempts > 0 ? `${pct}% (${ps.correct}/${ps.attempts})` : '未実施'}</span>
              </div>
              <div class="toeic-stat-track">
                <div class="toeic-stat-fill ${barCls}" style="width:${pct}%;"></div>
              </div>
            </div>
          `;
        }).join('')}
      </section>

      <section class="card">
        <div class="section-label">難易度別 正答率（実戦ミックスの分析にも）</div>
        ${diffLabels.map(([band, lbl]) => {
          const ds = diffSt[band] || { attempts: 0, correct: 0 };
          const pct = ds.attempts > 0 ? Math.round((ds.correct / ds.attempts) * 100) : 0;
          const barCls = ds.attempts === 0 ? '' : (pct < 60 ? 'weak' : (pct >= 80 ? 'good' : ''));
          return `
            <div class="toeic-stat-bar-row">
              <div class="toeic-stat-bar-head">
                <span>${lbl}</span>
                <span>${ds.attempts > 0 ? `${pct}% (${ds.correct}/${ds.attempts})` : '未実施'}</span>
              </div>
              <div class="toeic-stat-track">
                <div class="toeic-stat-fill ${barCls}" style="width:${pct}%;"></div>
              </div>
            </div>
          `;
        }).join('')}
      </section>

      <section class="card">
        <div class="section-label">
          <span>保存した問題すべて（正解・不正解）</span>
          <span>表示 ${filtered.length}件 / 全${allSaved.length}件</span>
        </div>

        <div class="toeic-filter-controls">
          <div class="toeic-filter-row-2">
            <input type="search" id="rev-search" value="${escapeHtml(reviewFilterState.search)}" placeholder="英文・和訳・形式で検索..." style="padding:8px 10px;font-size:15px;">
            <select id="rev-part-filter" style="padding:8px 10px;font-size:14px;">
              <option value="all" ${reviewFilterState.part === 'all' ? 'selected' : ''}>Part：すべて</option>
              ${[2, 3, 4, 5, 6, 7].map(p => `<option value="${p}" ${String(reviewFilterState.part) === String(p) ? 'selected' : ''}>Part ${p}</option>`).join('')}
            </select>
          </div>
          <div class="chip-row" id="rev-status-chips">
            ${[
              ['all', `すべて ${counts.all}`],
              ['wrong', `× 間違い ${counts.wrong}`],
              ['partial', `△ 一部 ${counts.partial}`],
              ['correct', `○ 正解 ${counts.correct}`],
              ['due', `⏰ 復習時期 ${counts.due}`],
              ['pinned', `★ ピン ${counts.pinned}`]
            ].map(([val, lbl]) => `
              <button type="button" class="chip ${reviewFilterState.status === val ? 'active' : ''}" data-st="${val}">${lbl}</button>
            `).join('')}
          </div>
          ${filtered.length > 0 ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <button type="button" class="toeic-audio-btn primary" id="rev-batch-explain" style="text-align:center;">絞り込み${filtered.length}件の解説を見る</button>
              <button type="button" class="toeic-audio-btn" id="rev-batch-retry" style="text-align:center;">絞り込み${filtered.length}件を解き直す</button>
            </div>
          ` : ''}
        </div>

        ${filtered.length === 0 ? `
          <div style="font-size:13px;color:var(--text-sub);padding:12px 0;text-align:center;">
            ${allSaved.length === 0 ? 'まだ保存された問題がないよ。Part 2〜7を解くと正解も間違いも自動でここに全問保存されるよ！' : '条件に合う問題がありません。'}
          </div>
        ` : visible.map(item => {
          const stCls = `status-${item.status || 'wrong'}`;
          const stLabel = item.status === 'correct' ? `○ ${item.correct}/${item.total}` : (item.status === 'partial' ? `△ ${item.correct}/${item.total}` : `× ${item.correct}/${item.total}`);
          const stPillCls = item.status === 'correct' ? 'ok' : (item.status === 'partial' ? 'mix' : 'ng');
          const isDue = dueIdSet.has(item.id);
          return `
            <div class="toeic-saved-card ${stCls}">
              <div class="toeic-saved-meta">
                <span class="toeic-pill accent">Part ${item.part}</span>
                <span class="toeic-pill ${stPillCls}">${stLabel}</span>
                <span class="toeic-pill">${escapeHtml(item.scoreBand || '')}帯${item.requestedMode === 'real_mix' ? '(実戦)' : ''}</span>
                ${isDue ? '<span class="toeic-pill ng">復習時期</span>' : ''}
                ${item.pinned ? '<span class="toeic-pill mix">★</span>' : ''}
                <span class="toeic-saved-date">${formatDateShort(item.lastSolvedAt || item.at)}</span>
              </div>
              <div class="toeic-saved-en">${escapeHtml(item.summary || '')}</div>
              ${item.summaryJa ? `<div class="toeic-saved-ja">${escapeHtml(item.summaryJa)}</div>` : ''}
              <div class="toeic-saved-actions">
                <button type="button" class="toeic-audio-btn primary rev-open-explain" data-id="${item.id}" style="padding:6px 10px;font-size:12px;">解説を見る</button>
                <button type="button" class="toeic-audio-btn rev-open-solve" data-id="${item.id}" style="padding:6px 10px;font-size:12px;">解き直す</button>
                <button type="button" class="toeic-audio-btn ${item.pinned ? 'pinned' : ''} rev-pin-btn" data-id="${item.id}" style="padding:6px 9px;font-size:12px;">${item.pinned ? '★' : '☆'}</button>
                <button type="button" class="toeic-audio-btn rev-del-btn" data-id="${item.id}" style="padding:6px 9px;font-size:12px;">×</button>
              </div>
            </div>
          `;
        }).join('')}

        ${filtered.length > visible.length ? `
          <button type="button" class="btn-secondary" id="rev-more-btn" style="margin-top:8px;">さらに表示（残り${filtered.length - visible.length}件）</button>
        ` : ''}
      </section>
    `;

    const weakBtn = container.querySelector('#rev-go-weak');
    if (weakBtn) {
      weakBtn.addEventListener('click', () => {
        const p = Number(weakBtn.dataset.part);
        ToeicStorage.saveSettings({ selectedPart: p });
        ToeicMain.startPracticeSession(p);
      });
    }

    const searchEl = container.querySelector('#rev-search');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        reviewFilterState.search = e.target.value;
        reviewFilterState.limit = 40;
        const pos = e.target.selectionStart;
        renderReview(container);
        const ref = container.querySelector('#rev-search');
        if (ref) { ref.focus(); try { ref.setSelectionRange(pos, pos); } catch (err) {} }
      });
    }

    const partSel = container.querySelector('#rev-part-filter');
    if (partSel) {
      partSel.addEventListener('change', (e) => {
        reviewFilterState.part = e.target.value;
        reviewFilterState.limit = 40;
        renderReview(container);
      });
    }

    container.querySelector('#rev-status-chips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      reviewFilterState.status = b.dataset.st;
      reviewFilterState.limit = 40;
      renderReview(container);
    });

    const batchExp = container.querySelector('#rev-batch-explain');
    if (batchExp) batchExp.addEventListener('click', () => ToeicMain.startSavedBatch(filtered.map(x => x.id), 'review_graded'));
    const batchRetry = container.querySelector('#rev-batch-retry');
    if (batchRetry) batchRetry.addEventListener('click', () => ToeicMain.startSavedBatch(filtered.map(x => x.id), 'solve'));

    container.querySelectorAll('.rev-open-explain').forEach(btn => {
      btn.addEventListener('click', () => ToeicMain.startSavedItem(btn.dataset.id, 'review_graded'));
    });
    container.querySelectorAll('.rev-open-solve').forEach(btn => {
      btn.addEventListener('click', () => ToeicMain.startSavedItem(btn.dataset.id, 'solve'));
    });
    container.querySelectorAll('.rev-pin-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pinned = ToeicStorage.togglePinSavedProblem(btn.dataset.id);
        if (typeof showToast === 'function') showToast(pinned ? '★ ピン留めしたよ' : 'ピン留めを外したよ');
        renderReview(container);
      });
    });
    container.querySelectorAll('.rev-del-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ToeicStorage.removeSavedProblem(btn.dataset.id);
        renderReview(container);
        ToeicMain.refreshTabBadges();
      });
    });

    const moreBtn = container.querySelector('#rev-more-btn');
    if (moreBtn) {
      moreBtn.addEventListener('click', () => {
        reviewFilterState.limit += 40;
        renderReview(container);
      });
    }
  }

  function formatBytesShort(n) {
    const b = Number(n) || 0;
    if (b <= 0) return '0KB';
    if (b < 1024) return `${b}B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)}KB`;
    return `${(b / (1024 * 1024)).toFixed(2)}MB`;
  }

  function getCloudStatusBadge(st) {
    if (!st) return { cls: '', text: '未接続' };
    switch (st.status) {
      case 'synced': return { cls: 'ok', text: '同期済' };
      case 'syncing': return { cls: 'loading', text: '同期中...' };
      case 'pending': return { cls: 'mix', text: '送信待ち' };
      case 'update': return { cls: 'accent', text: '更新あり' };
      case 'conflict': return { cls: 'mix', text: 'データ選択待ち' };
      case 'offline': return { cls: 'mix', text: 'オフライン' };
      case 'error': return { cls: 'ng', text: '同期エラー' };
      case 'init': return { cls: '', text: '準備中...' };
      default: return { cls: '', text: '未ログイン' };
    }
  }

  function renderCloudPanel(targetEl, badgeEl) {
    if (!targetEl || !window.ToeicCloudSync) return;
    const st = ToeicCloudSync.getState();
    const bi = getCloudStatusBadge(st);
    if (badgeEl) {
      badgeEl.className = 'toeic-pill' + (bi.cls ? ' ' + bi.cls : '');
      badgeEl.textContent = bi.text;
    }

    const esc = (v) => (typeof escapeHtml === 'function' ? escapeHtml(v || '') : String(v || ''));

    if (!st.user) {
      targetEl.innerHTML = `
        <div class="cloud-status-box ${st.status === 'error' ? 'is-error' : ''}">
          ${st.lastError
            ? `<strong>⚠ ${esc(st.lastError)}</strong><br>`
            : 'Googleアカウントでログインすると、単語帳・Part 2〜7の履歴・設定・Gemini APIキーをPCとスマホで自動同期できるよ。友達と別アカウントならデータも完全に分離されるよ！'}
        </div>
        <button type="button" class="cloud-google-btn" data-cloud-action="login" ${st.status === 'syncing' ? 'disabled' : ''}>
          <span>${st.status === 'syncing' ? '接続中...' : 'Googleでログインして自動同期'}</span>
        </button>
      `;
    } else {
      const initial = (st.user.displayName || st.user.email || 'G').trim().slice(0, 1).toUpperCase();
      const avatarHtml = st.user.photoURL
        ? `<img src="${esc(st.user.photoURL)}" alt="" referrerpolicy="no-referrer">`
        : esc(initial);
      const syncTimeText = ToeicCloudSync.formatTime(st.lastSyncedAt);
      const sizeText = st.lastBytes ? ` / ${formatBytesShort(st.lastBytes)}` : '';
      const boxCls = st.status === 'error' ? 'is-error' : (st.status === 'synced' ? 'is-synced' : '');
      const statusDetail = st.lastError
        ? `⚠ ${st.lastError}`
        : (st.status === 'syncing'
          ? 'クラウドと同期中...'
          : (st.status === 'pending'
            ? '変更を検知したよ（まもなく自動送信）'
            : (st.status === 'update'
              ? '他端末からの更新あり（演習終了後または「今すぐ同期」で反映）'
              : `✓ 自動同期ON ・ 最終同期：${syncTimeText}${sizeText}`)));

      targetEl.innerHTML = `
        <div class="cloud-user-card">
          <div class="cloud-avatar">${avatarHtml}</div>
          <div class="cloud-user-info">
            <div class="cloud-user-name">${esc(st.user.displayName || 'Googleアカウント')}</div>
            <div class="cloud-user-email">${esc(st.user.email || st.user.uid)}</div>
          </div>
          <span class="toeic-pill ${bi.cls}">${bi.text}</span>
        </div>

        <div class="cloud-status-box ${boxCls}">${esc(statusDetail)}</div>

        <div class="cloud-btn-grid">
          <button type="button" class="btn-primary" data-cloud-action="sync" style="padding:9px 10px;font-size:13px;" ${st.status === 'syncing' ? 'disabled' : ''}>今すぐ同期</button>
          <button type="button" class="btn-secondary" data-cloud-action="switch" style="padding:9px 10px;font-size:13px;" ${st.status === 'syncing' ? 'disabled' : ''}>別アカウントに切替</button>
        </div>

        <label class="cloud-clear-opt">
          <input type="checkbox" data-cloud-clear-chk>
          <span>ログアウト時にこの端末のデータも初期化する（共有端末向け）</span>
        </label>

        <button type="button" class="btn-secondary" data-cloud-action="logout" style="padding:9px 12px;font-size:13px;" ${st.status === 'syncing' ? 'disabled' : ''}>ログアウト</button>
      `;
    }

    const loginBtn = targetEl.querySelector('[data-cloud-action="login"]');
    if (loginBtn) {
      loginBtn.addEventListener('click', () => ToeicCloudSync.signInWithGoogle({ switchAccount: false }));
    }
    const syncBtn = targetEl.querySelector('[data-cloud-action="sync"]');
    if (syncBtn) {
      syncBtn.addEventListener('click', () => ToeicCloudSync.syncNow());
    }
    const switchBtn = targetEl.querySelector('[data-cloud-action="switch"]');
    if (switchBtn) {
      switchBtn.addEventListener('click', () => ToeicCloudSync.signInWithGoogle({ switchAccount: true }));
    }
    const logoutBtn = targetEl.querySelector('[data-cloud-action="logout"]');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        const chk = targetEl.querySelector('[data-cloud-clear-chk]');
        const clearLocal = !!(chk && chk.checked);
        if (clearLocal && !confirm('ログアウトしてこの端末のローカルデータを初期化しますか？（クラウド上のデータはそのまま残ります）')) {
          return;
        }
        ToeicCloudSync.signOut({ clearLocal });
      });
    }
  }

  function renderSettings(container) {
    if (!container) return;
    const s = ToeicStorage.getSettings();
    const isDark = (typeof settings !== 'undefined') && settings.theme === 'dark';
    const isHighC = (typeof settings !== 'undefined') && settings.highContrast;
    const stockCnt = ToeicPrefetch.getTotalStockCount();

    container.innerHTML = `
      <section class="card">
        <div class="section-label">
          <span>クラウド自動同期（Googleログイン）</span>
          <span class="toeic-pill" id="set-cloud-badge">準備中...</span>
        </div>
        <div id="set-cloud-sync-body"></div>
      </section>

      <section class="card">
        <div class="section-label">Gemini API 設定（Part 2〜7 生成＆単語辞書取得用）</div>
        <div class="form-group">
          <label for="set-api-key">Gemini APIキー（ログイン時は自分のクラウドにも自動同期）</label>
          <div class="input-with-btn">
            <input type="password" id="set-api-key" value="${escapeHtml(s.apiKey)}" placeholder="AIza...">
            <button type="button" class="btn-sm" id="set-toggle-key">表示</button>
          </div>
        </div>

        <div class="form-group">
          <label for="set-model-preset">使用モデル（プリセット）</label>
          <select id="set-model-preset">
            ${ToeicAPI.MODEL_PRESETS.map(m => `<option value="${m.id}" ${s.modelPreset === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}
          </select>
        </div>

        <div class="form-group">
          <label for="set-custom-model">任意のモデル名（手動指定・空欄ならプリセット優先）</label>
          <div class="input-with-btn">
            <input type="text" id="set-custom-model" value="${escapeHtml(s.customModel)}" placeholder="空欄のまま推奨">
            <button type="button" class="btn-sm" id="set-clear-custom-model" style="flex-shrink:0;">クリア</button>
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="btn-primary" id="set-save-api" style="flex:1;padding:10px 12px;font-size:13px;">API設定を保存</button>
          <button type="button" class="btn-secondary" id="set-test-api" style="flex:1;padding:10px 12px;font-size:13px;">接続テスト</button>
        </div>
        <div id="set-test-result" style="font-size:12.5px;margin-top:8px;color:var(--text-sub);"></div>
      </section>

      <section class="card">
        <div class="section-label">待ち時間対策・高速化設定</div>
        <div class="setting-row col">
          <div class="setting-label">思考レベル（Gemini 4 Hydrogen / Helium 最適化）</div>
          <div class="chip-row" id="set-think-profile">
            ${ToeicAPI.THINKING_PROFILES.map(tp => `
              <button type="button" class="chip ${(s.thinkingProfile || 'auto') === tp.id ? 'active' : ''}" data-think="${tp.id}">${tp.label}</button>
            `).join('')}
          </div>
          <div class="setting-desc">※ <code>gemini-4-hydrogen</code> は既定が <code>HIGH</code> で遅くなりやすく、<code>thinkingBudget</code> 非対応のため <code>thinkingLevel</code>（LOW/MEDIUM/HIGH）で制御するよ。後継の <code>gemini-helium</code> なら <code>MINIMAL</code> も自動対応。</div>
        </div>
        <div class="setting-row col">
          <div class="setting-label">起動時の自動作り置き</div>
          <div class="chip-row" id="set-prefetch-mode">
            ${PREFETCH_OPTIONS.map(o => `<button type="button" class="chip ${(s.autoPrefetchMode || 'all_1') === o.id ? 'active' : ''}" data-pref="${o.id}">${o.label}</button>`).join('')}
          </div>
          <div class="setting-desc">現在ストック合計：${stockCnt}問（アプリを閉じても残るよ）</div>
        </div>
        <div style="display:flex;gap:8px;margin-top:6px;">
          <button type="button" class="btn-secondary" id="set-run-stock" style="flex:1;padding:9px;font-size:13px;">今すぐ裏で補充</button>
          <button type="button" class="btn-secondary" id="set-clear-stock" style="flex:1;padding:9px;font-size:13px;">ストックを空にする</button>
        </div>
      </section>

      <section class="card">
        <div class="section-label">表示・音声読み上げ（TTS）設定</div>
        <div class="setting-row">
          <div>
            <div class="setting-label">未登録の英単語に薄い下線を表示</div>
            <div class="setting-desc">ONにすると単語帳にない語をタップしてすぐ登録しやすい</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="set-miss-underline" ${s.showMissUnderline !== false ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
        <div class="setting-row col">
          <div class="setting-label">デフォルト再生速度</div>
          <div class="chip-row" id="set-tts-rate">
            ${ToeicTTS.RATES.map(r => `<button type="button" class="chip ${Number(s.ttsRate) === r ? 'active' : ''}" data-rate="${r}">${r}x</button>`).join('')}
          </div>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">問題表示時に自動で音声再生</div>
            <div class="setting-desc">Part 2〜4 を開いたらすぐリスニング開始</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="set-tts-auto" ${s.ttsAutoPlay ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Part 3 話者別の声分け・ピッチ調整</div>
            <div class="setting-desc">男女・複数話者の声を聞き分けやすく調整</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="set-tts-div" ${s.ttsVoiceDiversity ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
        <button type="button" class="btn-secondary" id="set-tts-test" style="margin-top:6px;padding:9px;font-size:13px;">🔊 テスト音声を再生</button>
      </section>

      <section class="card">
        <div class="section-label">外観・共通設定（既存単語帳と連動）</div>
        <div class="setting-row">
          <div class="setting-label">ダークモード</div>
          <label class="switch">
            <input type="checkbox" id="set-sync-dark" ${isDark ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
        <div class="setting-row">
          <div class="setting-label">高コントラスト／モノクロ強調</div>
          <label class="switch">
            <input type="checkbox" id="set-sync-contrast" ${isHighC ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
      </section>

      <section class="card">
        <div class="section-label">Part 2〜7 データ管理（単語帳データとは完全分離）</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="btn-secondary" id="set-export-json">全保存問題・履歴・統計をJSON書き出し</button>
          <label class="btn-secondary" style="text-align:center;cursor:pointer;display:block;padding:10px;">
            JSONから復元する
            <input type="file" id="set-import-json" accept=".json,application/json" style="display:none;">
          </label>
          <button type="button" class="btn-danger" id="set-reset-p27">Part 2〜7 の保存問題・統計のみリセット</button>
        </div>
      </section>
    `;

    renderCloudPanel(container.querySelector('#set-cloud-sync-body'), container.querySelector('#set-cloud-badge'));

    const keyInput = container.querySelector('#set-api-key');
    const customModelInp = container.querySelector('#set-custom-model');
    container.querySelector('#set-toggle-key').addEventListener('click', (e) => {
      const hidden = keyInput.type === 'password';
      keyInput.type = hidden ? 'text' : 'password';
      e.target.textContent = hidden ? '隠す' : '表示';
    });
    container.querySelector('#set-clear-custom-model').addEventListener('click', () => {
      customModelInp.value = '';
      ToeicStorage.saveSettings({ customModel: '' });
      if (typeof showToast === 'function') showToast('任意のモデル名をクリアしたよ');
    });

    const saveApi = () => {
      const prevKey = ToeicStorage.getSettings().apiKey;
      const prevModel = ToeicStorage.getActiveModel();
      const nextKey = keyInput.value.trim();
      const nextPreset = container.querySelector('#set-model-preset').value;
      const nextCustom = customModelInp.value.trim();
      ToeicStorage.saveSettings({ apiKey: nextKey, modelPreset: nextPreset, customModel: nextCustom });
      const nextModel = ToeicStorage.getActiveModel();
      if (prevKey !== nextKey || prevModel !== nextModel) {
        ToeicPrefetch.stopAutoStock();
      }
    };

    container.querySelector('#set-save-api').addEventListener('click', () => {
      saveApi();
      ToeicMain.triggerAutoStock(false);
      if (typeof showToast === 'function') showToast('Gemini API設定を保存しました');
    });

    container.querySelector('#set-test-api').addEventListener('click', async () => {
      saveApi();
      const out = container.querySelector('#set-test-result');
      out.style.color = 'var(--text-sub)';
      out.textContent = '接続テスト中...';
      try {
        const res = await ToeicAPI.testConnection();
        out.style.color = 'var(--correct)';
        const tokTxt = typeof res.thoughtsTokens === 'number' ? ` / 思考 ${res.thoughtsTokens}tok` : '';
        out.textContent = `✓ 接続成功！（${res.model} / ${res.thinkingLabel} / ${res.latencyMs}ms${tokTxt}）`;
        ToeicMain.triggerAutoStock(false);
      } catch (err) {
        out.style.color = 'var(--wrong)';
        out.textContent = '✗ ' + err.message;
      }
    });

    container.querySelector('#set-think-profile').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ thinkingProfile: b.dataset.think, fastMode: b.dataset.think !== 'high' });
      renderSettings(container);
    });
    container.querySelector('#set-prefetch-mode').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ autoPrefetchMode: b.dataset.pref });
      if (b.dataset.pref === 'off') ToeicPrefetch.stopAutoStock();
      else ToeicMain.triggerAutoStock(false);
      renderSettings(container);
    });
    container.querySelector('#set-run-stock').addEventListener('click', () => {
      ToeicMain.triggerAutoStock(true);
      if (typeof showToast === 'function') showToast('裏側で作り置きを開始したよ');
    });
    container.querySelector('#set-clear-stock').addEventListener('click', () => {
      ToeicPrefetch.clear();
      renderSettings(container);
      if (typeof showToast === 'function') showToast('ストック済みの問題を消去したよ');
    });

    container.querySelector('#set-miss-underline').addEventListener('change', (e) => {
      ToeicStorage.saveSettings({ showMissUnderline: e.target.checked });
      ToeicVocabLinker.applyMissUnderlineBodyClass();
    });

    container.querySelector('#set-tts-rate').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ ttsRate: Number(b.dataset.rate) });
      renderSettings(container);
    });
    container.querySelector('#set-tts-auto').addEventListener('change', (e) => ToeicStorage.saveSettings({ ttsAutoPlay: e.target.checked }));
    container.querySelector('#set-tts-div').addEventListener('change', (e) => ToeicStorage.saveSettings({ ttsVoiceDiversity: e.target.checked }));
    container.querySelector('#set-tts-test').addEventListener('click', () => {
      ToeicTTS.playSequence([
        { text: 'Good morning. Could you confirm our delivery schedule?', gender: 'female', speakerIdx: 0, pauseMs: 400 },
        { text: 'Sure, the shipment will arrive before noon.', gender: 'male', speakerIdx: 1, pauseMs: 200 }
      ]);
    });

    container.querySelector('#set-sync-dark').addEventListener('change', (e) => {
      if (typeof settings !== 'undefined' && typeof storageSet === 'function') {
        settings.theme = e.target.checked ? 'dark' : 'light';
        storageSet(KEYS.SETTINGS, settings);
        if (typeof applyTheme === 'function') applyTheme();
      }
    });
    container.querySelector('#set-sync-contrast').addEventListener('change', (e) => {
      if (typeof settings !== 'undefined' && typeof storageSet === 'function') {
        settings.highContrast = e.target.checked;
        storageSet(KEYS.SETTINGS, settings);
        if (typeof applyTheme === 'function') applyTheme();
      }
    });

    container.querySelector('#set-export-json').addEventListener('click', () => {
      const blob = new Blob([ToeicStorage.exportBackupJson()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `toeic_part27_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });

    container.querySelector('#set-import-json').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const info = ToeicStorage.importBackupJson(String(reader.result || ''));
          if (typeof showToast === 'function') showToast(`Part 2〜7 データを復元したよ（保存問題 ${info.savedCount}件）`);
          ToeicMain.refreshTabBadges();
        } catch (err) {
          if (typeof showToast === 'function') showToast(err.message);
        }
      };
      reader.readAsText(file, 'UTF-8');
    });

    container.querySelector('#set-reset-p27').addEventListener('click', () => {
      if (!confirm('Part 2〜7 の全保存問題・履歴・統計をリセットしますか？（単語帳のデータは残ります）')) return;
      ToeicStorage.resetAllData();
      ToeicMain.refreshTabBadges();
      if (typeof showToast === 'function') showToast('Part 2〜7 データをリセットしました');
    });
  }

  return { renderHub, refreshHubStockUI, renderReview, renderSettings, renderCloudPanel, DIFF_OPTIONS };
})();

window.ToeicMain = (() => {
  const PART_MODULES = {
    2: () => window.ToeicPart2,
    3: () => window.ToeicPart3,
    4: () => window.ToeicPart4,
    5: () => window.ToeicPart5,
    6: () => window.ToeicPart6,
    7: () => window.ToeicPart7
  };

  let activeSuiteTab = 'vocab-app';
  let lastVocabView = 'view-home';
  let session = null;
  let returnToProblemState = null;
  let loadingTimer = null;
  let currentLoadToken = 0;

  function rollDifficulty(requestedMode) {
    if (requestedMode !== 'real_mix') return requestedMode || '730';
    const r = Math.random();
    if (r < 0.20) return '500';
    if (r < 0.50) return '600';
    if (r < 0.80) return '730';
    return '860+';
  }

  function clearLoadingTimer() {
    if (loadingTimer) {
      clearInterval(loadingTimer);
      loadingTimer = null;
    }
  }

  function isValidGeneratedItem(part, item) {
    if (!item || typeof item !== 'object') return false;
    const p = Number(part);
    if (p === 2) return !!(item.questionEn && Array.isArray(item.choices) && item.choices.length >= 3 && item.answer);
    if (p === 5) return !!(item.sentenceEn && Array.isArray(item.choices) && item.choices.length >= 4 && item.answer);
    if (p === 3) return !!(Array.isArray(item.turns) && item.turns.length && Array.isArray(item.questions) && item.questions.length);
    if (p === 4) return !!(Array.isArray(item.sentences) && item.sentences.length && Array.isArray(item.questions) && item.questions.length);
    if (p === 6) return !!(item.passageEn && Array.isArray(item.blanks) && item.blanks.length);
    if (p === 7) return !!(Array.isArray(item.questions) && item.questions.length);
    return true;
  }

  function stampItem(part, rawItem, opts, actualBand, targetVocabWords) {
    const allowed = ['500', '600', '730', '860+'];
    const diff = (rawItem && allowed.includes(rawItem.difficultyBand)) ? rawItem.difficultyBand : actualBand;
    const copy = Object.assign({}, rawItem);
    copy._uid = 'p' + part + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    copy._requestedMode = opts.scoreBand;
    copy._actualScoreBand = diff;
    copy._scoreBand = diff;
    copy._targetVocab = targetVocabWords;
    copy._cachedAt = Date.now();
    return copy;
  }

  async function generateForPart(part, opts, reqOpts) {
    const p = Number(part);
    const mod = PART_MODULES[p] && PART_MODULES[p]();
    if (!mod) throw new Error(`Part ${p} モジュールが見つかりません`);
    const ro = reqOpts || {};
    const wantCount = Math.max(1, Math.min(3, Number(ro.count) || 1));
    const canBatch = wantCount >= 2 && typeof mod.buildBatchPrompt === 'function';

    const targetVocab = opts.weakVocabPriority ? ToeicVocabLinker.pickWeakVocab(canBatch ? wantCount * 2 : 4) : [];
    const targetVocabWords = targetVocab.map(w => w.word);
    const actualBand = rollDifficulty(opts.scoreBand);

    if (canBatch) {
      const prompt = mod.buildBatchPrompt(Object.assign({}, opts, { targetVocab }), wantCount);
      const data = await ToeicAPI.generateProblem(prompt, {
        taskType: (p === 2 || p === 5) ? 'short_gen' : 'long_gen',
        retries: typeof ro.retries === 'number' ? ro.retries : 0,
        timeoutMs: 55000,
        signal: ro.signal
      });
      const rawList = (data && Array.isArray(data.items)) ? data.items : (Array.isArray(data) ? data : [data]);
      const valid = rawList.filter(it => isValidGeneratedItem(p, it)).map(it => stampItem(p, it, opts, actualBand, targetVocabWords));
      if (valid.length) return valid;
      // 万が一配列形式で返らなかったら単問フォールバック
    }

    const prompt = mod.buildPrompt(Object.assign({}, opts, { scoreBand: actualBand, targetVocab }));
    const single = await ToeicAPI.generateProblem(prompt, {
      taskType: (p === 2 || p === 5) ? 'short_gen' : 'long_gen',
      retries: typeof ro.retries === 'number' ? ro.retries : 1,
      timeoutMs: 45000,
      signal: ro.signal
    });
    if (!isValidGeneratedItem(p, single)) {
      throw new Error('生成された問題の形式が一部不完全でした。もう一度試してね。');
    }
    return [stampItem(p, single, opts, actualBand, targetVocabWords)];
  }

  function mountShell() {
    const shell = document.querySelector('.app-shell');
    const header = document.querySelector('.app-header');
    if (!shell || !header || document.getElementById('toeic-suite-tabs')) return;

    const tabBar = document.createElement('nav');
    tabBar.className = 'suite-tabs';
    tabBar.id = 'toeic-suite-tabs';
    tabBar.innerHTML = `
      <div class="suite-tabs-inner">
        <button type="button" class="suite-tab-btn active" data-suite="vocab-app">単語帳</button>
        <button type="button" class="suite-tab-btn" data-suite="toeic-hub">Part 2〜7</button>
        <button type="button" class="suite-tab-btn" data-suite="toeic-review">復習・分析<span class="suite-tab-badge hidden" id="suite-due-badge">0</span></button>
        <button type="button" class="suite-tab-btn" data-suite="toeic-settings">設定</button>
      </div>
    `;
    header.insertAdjacentElement('afterend', tabBar);

    const viewsHtml = `
      <main id="view-toeic-hub" class="view"></main>
      <main id="view-toeic-play" class="view"></main>
      <main id="view-toeic-review" class="view"></main>
      <main id="view-toeic-settings" class="view"></main>
      <div class="toeic-return-bar hidden" id="toeic-return-bar">
        <button type="button" class="toeic-return-btn" id="btn-toeic-return-problem">← 問題解説に戻る</button>
      </div>
    `;
    const bottomNav = document.getElementById('bottom-nav');
    if (bottomNav) bottomNav.insertAdjacentHTML('beforebegin', viewsHtml);
    else shell.insertAdjacentHTML('beforeend', viewsHtml);

    tabBar.querySelectorAll('.suite-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchSuiteTab(btn.dataset.suite));
    });

    document.getElementById('btn-toeic-return-problem').addEventListener('click', returnToProblem);
  }

  function wrapExistingShowView() {
    if (typeof window.showView !== 'function' || window.showView._toeicWrapped) return;
    const origShowView = window.showView;
    const wrapped = function (viewId, skipScrollTop) {
      ToeicTTS.stop();
      if (viewId !== 'view-toeic-play') {
        clearLoadingTimer();
        ToeicPrefetch.setActiveSessionPart(null);
      }
      const isToeicView = String(viewId || '').startsWith('view-toeic-');
      if (!isToeicView && ['view-home', 'view-history', 'view-vocab'].includes(viewId)) {
        lastVocabView = viewId;
      }
      origShowView(viewId, skipScrollTop);

      const bottomNav = document.getElementById('bottom-nav');
      const startBar = document.getElementById('fixed-start-bar');
      if (isToeicView) {
        if (bottomNav) bottomNav.classList.add('hidden');
        if (startBar) startBar.classList.add('hidden');
      }
      syncReturnBar(viewId);
      if (window.ToeicCloudSync && typeof ToeicCloudSync.applyPendingRemotePullIfReady === 'function') {
        ToeicCloudSync.applyPendingRemotePullIfReady();
      }
    };
    wrapped._toeicWrapped = true;
    window.showView = wrapped;
  }

  function syncReturnBar(viewId) {
    const bar = document.getElementById('toeic-return-bar');
    const vocabView = document.getElementById('view-vocab');
    const show = !!(returnToProblemState && viewId === 'view-vocab');
    if (bar) bar.classList.toggle('hidden', !show);
    if (vocabView && show) vocabView.classList.add('has-return-bar');
  }

  function syncTabButtons() {
    document.querySelectorAll('#toeic-suite-tabs .suite-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.suite === activeSuiteTab);
    });
  }

  function refreshTabBadges() {
    const badge = document.getElementById('suite-due-badge');
    if (!badge) return;
    const due = ToeicStorage.getDueReviewCount();
    badge.textContent = String(due);
    badge.classList.toggle('hidden', due <= 0);
  }

  function getGenOptions() {
    const s = ToeicStorage.getSettings();
    return {
      scoreBand: s.targetScore || 'real_mix',
      weakVocabPriority: !!s.weakVocabPriority
    };
  }

  function triggerAutoStock(forceManual) {
    const opts = getGenOptions();
    ToeicPrefetch.startAutoStock(opts, (o, reqOpts) => {
      const part = reqOpts && reqOpts.part ? reqOpts.part : (ToeicPrefetch.getAutoStockState().currentPart || ToeicStorage.getSettings().selectedPart);
      return generateForPart(part, o, reqOpts);
    }, !!forceManual);
  }

  function switchSuiteTab(tabName) {
    activeSuiteTab = tabName;
    syncTabButtons();
    if (tabName !== 'vocab-app') returnToProblemState = null;

    if (tabName === 'vocab-app') {
      if (lastVocabView === 'view-home' && typeof renderHome === 'function') renderHome();
      else if (lastVocabView === 'view-history' && typeof renderHistory === 'function') renderHistory();
      else if (lastVocabView === 'view-vocab' && typeof renderVocab === 'function') renderVocab();
      window.showView(lastVocabView);
    } else if (tabName === 'toeic-hub') {
      ToeicHubUI.renderHub(document.getElementById('view-toeic-hub'));
      window.showView('view-toeic-hub');
      // ハブを開いたら足りていない分を裏側で補充
      triggerAutoStock(false);
    } else if (tabName === 'toeic-review') {
      ToeicHubUI.renderReview(document.getElementById('view-toeic-review'));
      window.showView('view-toeic-review');
    } else if (tabName === 'toeic-settings') {
      ToeicHubUI.renderSettings(document.getElementById('view-toeic-settings'));
      window.showView('view-toeic-settings');
    }
  }

  function updatePrefetchBadge() {
    ToeicHubUI.refreshHubStockUI();
    const el = document.getElementById('toeic-prefetch-pill');
    if (!el || !session || session.isSavedMode) return;
    const opts = getGenOptions();
    const cnt = ToeicPrefetch.getStockCount(session.part, opts);
    const loading = ToeicPrefetch.isLoading(session.part, opts);
    if (!session.currentData && loading) {
      el.className = 'toeic-pill loading';
      el.textContent = '⏳ 1問目を生成中...';
    } else if (cnt > 0 && loading) {
      el.className = 'toeic-pill ready';
      el.textContent = `⚡ 次準備済 ${cnt}問（補充中）`;
    } else if (cnt > 0) {
      el.className = 'toeic-pill ready';
      el.textContent = `⚡ 次の問題 準備済 (${cnt}問)`;
    } else if (loading) {
      el.className = 'toeic-pill loading';
      el.textContent = '⏳ 次を先読み中...';
    } else {
      el.className = 'toeic-pill';
      el.textContent = '先読み待機';
    }
  }

  function warmNextForSession(partNum, opts) {
    if (!session || session.isSavedMode) return;
    const remaining = session.maxCount === Infinity ? 3 : Math.max(0, session.maxCount - session.index);
    if (remaining <= 0) return;
    // Part 2 / Part 5 は裏で1回のAPI呼び出しで最大3問までまとめて先読み！
    const canBatch = (Number(partNum) === 2 || Number(partNum) === 5);
    const target = canBatch ? Math.min(3, remaining) : Math.min(2, remaining);
    ToeicPrefetch.warm(partNum, opts, (o, reqOpts) => generateForPart(partNum, o, reqOpts), { targetCount: target });
  }

  async function loadCurrentProblem(preloadedData, renderModeOverride) {
    const playEl = document.getElementById('view-toeic-play');
    if (!playEl || !session) return;

    clearLoadingTimer();
    const myToken = ++currentLoadToken;

    const currentSaved = session.isSavedMode ? ToeicStorage.getSavedProblemById(session.savedIds[session.reviewIdx]) : null;
    const partNum = currentSaved ? currentSaved.part : session.part;
    const mod = PART_MODULES[partNum]();
    const opts = getGenOptions();
    const renderMode = renderModeOverride || session.renderMode || 'solve';

    session.currentData = null;
    ToeicPrefetch.setActiveSessionPart(session.isSavedMode ? null : partNum);

    const progressLabel = session.isSavedMode
      ? `${renderMode === 'review_graded' ? '見直し' : '解き直し'} ${session.reviewIdx + 1}/${session.savedIds.length}`
      : (session.maxCount === Infinity ? `${session.index}問目` : `${session.index}/${session.maxCount}`);

    const hasCachedReady = !!preloadedData || ToeicPrefetch.getStockCount(partNum, opts) > 0;
    const modelName = ToeicStorage.getActiveModel();
    const taskKind = (partNum === 2 || partNum === 5) ? 'short_gen' : 'long_gen';
    const thinkLbl = ToeicAPI.getTaskThinkingLabel(taskKind);

    playEl.innerHTML = `
      <div class="toeic-play-topbar">
        <button type="button" class="toeic-audio-btn" id="play-back-btn">← 戻る</button>
        <span class="toeic-pill accent">${mod.title}（${progressLabel}）</span>
        <button type="button" class="toeic-audio-btn" id="play-quick-add-btn">＋単語登録</button>
      </div>
      <div class="toeic-play-subbar">
        ${!session.isSavedMode
          ? `<span class="toeic-pill ${opts.scoreBand === 'real_mix' ? 'mix' : ''}">${opts.scoreBand === 'real_mix' ? '🎲 実戦ミックス（難易度ランダム）' : `レベル：${opts.scoreBand}点帯`}</span>
             <span class="toeic-pill loading" id="toeic-prefetch-pill">${hasCachedReady ? '⚡ ストックから読込' : '⏳ 1問目を生成中...'}</span>`
          : `<span class="toeic-pill">${escapeHtml(currentSaved ? `${currentSaved.scoreBand}点帯${currentSaved.requestedMode === 'real_mix' ? '(実戦)' : ''}` : '')}</span>
             <button type="button" class="toeic-mini-play" id="play-toggle-saved-mode">${renderMode === 'review_graded' ? '解き直しに切替' : '解説表示に切替'}</button>`}
      </div>
      <div id="toeic-play-body">
        ${hasCachedReady ? '' : `
          <div class="toeic-loading">
            <div class="toeic-spinner"></div>
            <div>AIが Part ${partNum}${opts.scoreBand === 'real_mix' ? '（実戦ミックス）' : `（${opts.scoreBand}点帯）`}の1問目を生成中...</div>
            <div class="toeic-loading-elapsed" id="toeic-loading-elapsed">0秒経過（${escapeHtml(modelName)} / ${escapeHtml(thinkLbl)}）</div>
            <div class="toeic-loading-tip hidden" id="toeic-loading-tip"></div>
            <div class="toeic-loading-actions">
              <button type="button" class="toeic-audio-btn" id="toeic-loading-settings">設定でモデル変更</button>
            </div>
          </div>
        `}
      </div>
      <div id="toeic-play-footer" style="margin-top:14px;"></div>
    `;

    playEl.querySelector('#play-back-btn').addEventListener('click', () => {
      ToeicTTS.stop();
      clearLoadingTimer();
      currentLoadToken++;
      switchSuiteTab(session.isSavedMode ? 'toeic-review' : 'toeic-hub');
    });
    playEl.querySelector('#play-quick-add-btn').addEventListener('click', () => {
      ToeicVocabModal.openQuickAdd('', '');
    });
    const setJump = playEl.querySelector('#toeic-loading-settings');
    if (setJump) {
      setJump.addEventListener('click', () => {
        clearLoadingTimer();
        currentLoadToken++;
        switchSuiteTab('toeic-settings');
      });
    }

    const toggleModeBtn = playEl.querySelector('#play-toggle-saved-mode');
    if (toggleModeBtn && currentSaved) {
      toggleModeBtn.addEventListener('click', () => {
        ToeicTTS.stop();
        const nextMode = renderMode === 'review_graded' ? 'solve' : 'review_graded';
        session.renderMode = nextMode;
        loadCurrentProblem(currentSaved.problem, nextMode);
      });
    }

    if (!hasCachedReady) {
      const startedAt = Date.now();
      loadingTimer = setInterval(() => {
        if (myToken !== currentLoadToken) { clearLoadingTimer(); return; }
        const sec = Math.floor((Date.now() - startedAt) / 1000);
        const elap = document.getElementById('toeic-loading-elapsed');
        const tip = document.getElementById('toeic-loading-tip');
        if (elap) elap.textContent = `${sec}秒経過（${modelName} / ${thinkLbl}）`;
        if (tip && sec >= 6) {
          tip.classList.remove('hidden');
          tip.textContent = sec >= 15
            ? 'ちょっと時間がかかってるね… 「設定」で思考レベルを LOW にするか、後継の gemini-helium に切り替えると軽くなりやすいよ。'
            : 'この1問目を表示したら、解いてる間に裏側で次の問題をまとめて先読みするから、2問目からは待ち時間0秒で進むよ！';
        }
      }, 1000);
    }

    try {
      const data = preloadedData || await ToeicPrefetch.take(partNum, opts, (o, reqOpts) => generateForPart(partNum, o, reqOpts));
      if (myToken !== currentLoadToken) return;
      clearLoadingTimer();

      session.currentData = data;
      session.part = partNum;
      session.graded = (renderMode === 'review_graded');

      // 1問目が出たら即座に2問目以降を裏側で先読み生成（Part 2/5はまとめてバッチ生成）
      warmNextForSession(partNum, opts);
      updatePrefetchBadge();

      const body = playEl.querySelector('#toeic-play-body');
      const targetBanner = (!session.isSavedMode && data._targetVocab && data._targetVocab.length)
        ? `<div style="font-size:11px;color:var(--text-sub);margin-bottom:8px;">🎯 苦手単語連動：${data._targetVocab.map(w => escapeHtml(w)).join(', ')}</div>`
        : '';
      body.innerHTML = targetBanner + '<div id="toeic-part-mount"></div>';

      const uid = data._uid;
      const savedNow = uid ? ToeicStorage.getSavedProblemById(uid) : null;

      mod.render(body.querySelector('#toeic-part-mount'), data, {
        mode: renderMode,
        initialPicks: (currentSaved && currentSaved.userPicks) || {},
        isPinned: !!(savedNow && savedNow.pinned),
        onTogglePin: () => {
          if (!data._uid) return false;
          const res = ToeicStorage.togglePinSavedProblem(data._uid);
          refreshTabBadges();
          if (typeof showToast === 'function') showToast(res ? '★ 復習リストにピン留めしたよ' : 'ピン留めを外したよ');
          return res;
        },
        onGraded: ({ correct, total, userPicks, summary, summaryJa }) => {
          session.graded = true;
          const allCorrect = correct === total;
          if (typeof playSoundCorrect === 'function' && typeof playSoundWrong === 'function') {
            if (allCorrect) playSoundCorrect(1);
            else playSoundWrong();
          }

          ToeicStorage.saveSolvedProblem({
            part: partNum,
            problemObj: data,
            correct,
            total,
            userPicks,
            summary,
            summaryJa
          });

          if (session.isSavedMode && currentSaved) {
            ToeicStorage.markReviewResult(currentSaved.id, allCorrect);
          } else {
            ToeicStorage.recordAttempt(partNum, correct, total, {
              actualScoreBand: data._actualScoreBand || data._scoreBand,
              scoreBand: data._scoreBand,
              title: summary
            });
            if (!allCorrect) {
              ToeicStorage.enqueueReview(partNum, data, summary);
            }
          }
          // 解説を読んでる間も次問の補充をチェック
          warmNextForSession(partNum, opts);
          refreshTabBadges();
          renderNextFooter();
        }
      });

      if (renderMode === 'review_graded') {
        renderNextFooter();
      }
    } catch (err) {
      if (myToken !== currentLoadToken) return;
      clearLoadingTimer();
      playEl.querySelector('#toeic-play-body').innerHTML = `
        <div class="card">
          <div style="color:var(--wrong);font-weight:800;margin-bottom:8px;">問題の生成に失敗したよ</div>
          <div style="font-size:13px;color:var(--text-sub);margin-bottom:12px;">${escapeHtml(err.message || '不明なエラー')}</div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn-primary" id="retry-gen-btn" style="flex:1;">再試行する</button>
            <button type="button" class="btn-secondary" id="goto-set-err-btn" style="flex:1;">設定を確認</button>
          </div>
        </div>
      `;
      playEl.querySelector('#retry-gen-btn').addEventListener('click', () => loadCurrentProblem(null, 'solve'));
      playEl.querySelector('#goto-set-err-btn').addEventListener('click', () => switchSuiteTab('toeic-settings'));
      updatePrefetchBadge();
    }
  }

  function renderNextFooter() {
    const foot = document.getElementById('toeic-play-footer');
    if (!foot || !session) return;
    if (session.isSavedMode) {
      const hasPrev = session.reviewIdx > 0;
      const hasNext = session.reviewIdx + 1 < session.savedIds.length;
      foot.innerHTML = `
        <div style="display:flex;gap:8px;">
          ${hasPrev ? `<button type="button" class="btn-secondary" id="btn-prev-saved" style="flex:1;">← 前の問題</button>` : ''}
          ${hasNext
            ? `<button type="button" class="btn-primary" id="btn-next-saved" style="flex:1.4;">次の問題へ →</button>`
            : `<button type="button" class="btn-primary" id="btn-finish-review" style="flex:1.4;">復習一覧へ戻る</button>`}
        </div>
      `;
      const prevBtn = foot.querySelector('#btn-prev-saved');
      if (prevBtn) prevBtn.addEventListener('click', () => {
        session.reviewIdx -= 1;
        const item = ToeicStorage.getSavedProblemById(session.savedIds[session.reviewIdx]);
        window.scrollTo(0, 0);
        loadCurrentProblem(item ? item.problem : null, session.renderMode);
      });
      const nextBtn = foot.querySelector('#btn-next-saved');
      if (nextBtn) nextBtn.addEventListener('click', () => {
        session.reviewIdx += 1;
        const item = ToeicStorage.getSavedProblemById(session.savedIds[session.reviewIdx]);
        window.scrollTo(0, 0);
        loadCurrentProblem(item ? item.problem : null, session.renderMode);
      });
      const finBtn = foot.querySelector('#btn-finish-review');
      if (finBtn) finBtn.addEventListener('click', () => switchSuiteTab('toeic-review'));
      return;
    }

    const hasMore = session.maxCount === Infinity || session.index < session.maxCount;
    const readyCnt = ToeicPrefetch.getStockCount(session.part, getGenOptions());
    const nextLbl = readyCnt > 0 ? '⚡ 次の問題へ（待ち時間なし）→' : '次の問題へ進む →';
    foot.innerHTML = hasMore
      ? `<button type="button" class="btn-primary" id="btn-next-toeic">${nextLbl}</button>`
      : `<button type="button" class="btn-primary" id="btn-finish-toeic">演習完了！Part選択へ戻る</button>`;
    const nextBtn = foot.querySelector('#btn-next-toeic');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        session.index += 1;
        window.scrollTo(0, 0);
        loadCurrentProblem(null, 'solve');
      });
    }
    const finBtn = foot.querySelector('#btn-finish-toeic');
    if (finBtn) finBtn.addEventListener('click', () => switchSuiteTab('toeic-hub'));
  }

  function startPracticeSession(part) {
    const s = ToeicStorage.getSettings();
    const maxCount = s.sessionCount === 'infinite' ? Infinity : (Number(s.sessionCount) || 3);
    session = {
      isSavedMode: false,
      part: Number(part),
      index: 1,
      maxCount,
      renderMode: 'solve',
      currentData: null,
      graded: false
    };
    activeSuiteTab = 'toeic-hub';
    syncTabButtons();
    window.showView('view-toeic-play');
    loadCurrentProblem(null, 'solve');
  }

  function startSavedItem(savedId, renderMode) {
    const item = ToeicStorage.getSavedProblemById(savedId);
    if (!item || !item.problem) return;
    session = {
      isSavedMode: true,
      savedIds: [item.id],
      reviewIdx: 0,
      part: item.part,
      renderMode: renderMode || 'review_graded',
      currentData: item.problem,
      graded: renderMode === 'review_graded'
    };
    activeSuiteTab = 'toeic-review';
    syncTabButtons();
    window.showView('view-toeic-play');
    loadCurrentProblem(item.problem, session.renderMode);
  }

  function startSavedBatch(idList, renderMode) {
    const validIds = (idList || []).filter(id => {
      const it = ToeicStorage.getSavedProblemById(id);
      return it && it.problem;
    });
    if (!validIds.length) return;
    const first = ToeicStorage.getSavedProblemById(validIds[0]);
    session = {
      isSavedMode: true,
      savedIds: validIds,
      reviewIdx: 0,
      part: first.part,
      renderMode: renderMode || 'review_graded',
      currentData: first.problem,
      graded: renderMode === 'review_graded'
    };
    activeSuiteTab = 'toeic-review';
    syncTabButtons();
    window.showView('view-toeic-play');
    loadCurrentProblem(first.problem, session.renderMode);
  }

  function startReviewItem(reviewId) {
    startSavedItem(reviewId, 'solve');
  }

  function jumpToVocabWord(wordId) {
    const id = Number(wordId);
    returnToProblemState = {
      scrollY: window.scrollY || window.pageYOffset || 0,
      wordId: id
    };
    activeSuiteTab = 'vocab-app';
    syncTabButtons();

    if (typeof vocabState !== 'undefined' && typeof getVocabFilteredList === 'function' && typeof renderVocab === 'function') {
      const targetLevel = Math.max(0, Math.floor((id - 1) / 100));
      vocabState.search = '';
      vocabState.pos = 'all';
      vocabState.flag = 'all';
      vocabState.sort = 'id-asc';
      vocabState.level = String(targetLevel);
      const { filtered } = getVocabFilteredList();
      const idx = filtered.findIndex(w => w.id === id);
      vocabState.limit = Math.max(100, idx >= 0 ? idx + 10 : 100);
      renderVocab();
    }
    window.showView('view-vocab', true);
    const btn = document.getElementById('btn-toeic-return-problem');
    if (btn) btn.textContent = `← Part ${session ? session.part : ''} の問題解説に戻る`;

    setTimeout(() => {
      const card = document.getElementById(`vocab-card-${id}`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (typeof pulseHighlightElement === 'function') pulseHighlightElement(card);
      }
    }, 60);
  }

  function returnToProblem() {
    const y = returnToProblemState ? returnToProblemState.scrollY : 0;
    returnToProblemState = null;
    activeSuiteTab = session && session.isSavedMode ? 'toeic-review' : 'toeic-hub';
    syncTabButtons();
    window.showView('view-toeic-play', true);
    setTimeout(() => window.scrollTo(0, y), 40);
  }

  function updateCloudSyncUI(st) {
    if (!st) return;
    const headerBtn = document.getElementById('btn-cloud-header');
    const headerLbl = document.getElementById('cloud-header-label');
    if (headerBtn && headerLbl) {
      headerBtn.className = 'cloud-header-btn';
      if (st.status === 'synced') {
        headerBtn.classList.add('is-synced');
        headerLbl.textContent = '同期済';
      } else if (st.status === 'syncing') {
        headerBtn.classList.add('is-syncing');
        headerLbl.textContent = '同期中...';
      } else if (st.status === 'pending') {
        headerBtn.classList.add('is-pending');
        headerLbl.textContent = '送信待ち';
      } else if (st.status === 'update') {
        headerBtn.classList.add('is-update');
        headerLbl.textContent = '更新あり';
      } else if (st.status === 'conflict') {
        headerBtn.classList.add('is-pending');
        headerLbl.textContent = '要選択';
      } else if (st.status === 'offline') {
        headerBtn.classList.add('is-offline');
        headerLbl.textContent = 'オフライン';
      } else if (st.status === 'error') {
        headerBtn.classList.add('is-error');
        headerLbl.textContent = '同期エラー';
      } else {
        headerLbl.textContent = st.user ? '同期ON' : 'ログイン';
      }
      headerBtn.title = st.user ? `ログイン中：${st.user.email || st.user.displayName}` : 'Googleログインで自動同期';
    }

    const modalEl = document.getElementById('modal-cloud-sync');
    if (modalEl && modalEl.classList.contains('open')) {
      ToeicHubUI.renderCloudPanel(document.getElementById('cloud-sync-modal-body'), null);
    }

    const settingsView = document.getElementById('view-toeic-settings');
    if (settingsView && settingsView.classList.contains('active')) {
      ToeicHubUI.renderCloudPanel(
        settingsView.querySelector('#set-cloud-sync-body'),
        settingsView.querySelector('#set-cloud-badge')
      );
    }

    const conflictModal = document.getElementById('modal-cloud-conflict');
    if (conflictModal) {
      if (st.conflict) {
        const sumBox = document.getElementById('cloud-conflict-summary');
        const cSum = (st.conflict.cloudMeta && st.conflict.cloudMeta.summary) || {};
        const lSum = st.conflict.localSummary || {};
        if (sumBox) {
          sumBox.innerHTML = `
            <div class="cloud-compare-grid">
              <div class="cloud-compare-box">
                <div class="cloud-compare-title">☁ クラウド側</div>
                <div>更新：${escapeHtml(ToeicCloudSync.formatTime(st.conflict.cloudMeta && st.conflict.cloudMeta.updatedAt))}</div>
                <div>単語学習済：${Number(cSum.vocabStudied) || 0}語</div>
                <div>Part 2〜7保存：${Number(cSum.p27Saved) || 0}問</div>
                <div>APIキー：${cSum.hasApiKey ? '設定済' : '未設定'}</div>
              </div>
              <div class="cloud-compare-box">
                <div class="cloud-compare-title">📱 この端末側</div>
                <div>更新：${escapeHtml(ToeicCloudSync.formatTime(lSum.updatedAt))}</div>
                <div>単語学習済：${Number(lSum.vocabStudied) || 0}語</div>
                <div>Part 2〜7保存：${Number(lSum.p27Saved) || 0}問</div>
                <div>APIキー：${lSum.hasApiKey ? '設定済' : '未設定'}</div>
              </div>
            </div>
          `;
        }
        conflictModal.classList.add('open');
      } else {
        conflictModal.classList.remove('open');
      }
    }
  }

  function bindCloudSyncUI() {
    if (!window.ToeicCloudSync) return;

    const headerBtn = document.getElementById('btn-cloud-header');
    if (headerBtn) {
      headerBtn.addEventListener('click', () => {
        ToeicHubUI.renderCloudPanel(document.getElementById('cloud-sync-modal-body'), null);
        const modal = document.getElementById('modal-cloud-sync');
        if (modal) modal.classList.add('open');
      });
    }

    const useCloudBtn = document.getElementById('btn-conflict-use-cloud');
    if (useCloudBtn) useCloudBtn.addEventListener('click', () => ToeicCloudSync.resolveConflict('cloud'));
    const useLocalBtn = document.getElementById('btn-conflict-use-local');
    if (useLocalBtn) useLocalBtn.addEventListener('click', () => ToeicCloudSync.resolveConflict('local'));
    const cancelBtn = document.getElementById('btn-conflict-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', () => ToeicCloudSync.resolveConflict('cancel'));

    ToeicCloudSync.onStateChange(updateCloudSyncUI);
    ToeicCloudSync.onDataApplied(({ reason }) => {
      const isSwitch = (reason === 'account_switch' || reason === 'logout_clear');
      if (typeof window.reloadVocabAppFromStorage === 'function') {
        window.reloadVocabAppFromStorage({ resetActiveSession: isSwitch });
      }
      if (typeof ToeicPrefetch.reloadFromStorage === 'function') {
        ToeicPrefetch.reloadFromStorage();
      }
      ToeicVocabLinker.buildIndex(true);
      ToeicVocabLinker.applyMissUnderlineBodyClass();
      refreshTabBadges();

      if (isSwitch) {
        const playView = document.getElementById('view-toeic-play');
        if (playView && playView.classList.contains('active')) {
          switchSuiteTab('toeic-hub');
        } else {
          const vocabActive = ['view-quiz', 'view-result', 'view-flashcard', 'view-audio'].some(id => {
            const el = document.getElementById(id);
            return el && el.classList.contains('active');
          });
          if (vocabActive && typeof window.showView === 'function') {
            window.showView('view-home');
          }
        }
      }

      const hubEl = document.getElementById('view-toeic-hub');
      if (hubEl && hubEl.classList.contains('active')) ToeicHubUI.renderHub(hubEl);
      const revEl = document.getElementById('view-toeic-review');
      if (revEl && revEl.classList.contains('active')) ToeicHubUI.renderReview(revEl);
      const setEl = document.getElementById('view-toeic-settings');
      if (setEl && setEl.classList.contains('active')) ToeicHubUI.renderSettings(setEl);

      // クラウドからAPIキーを読み込んだ場合など、自動作り置きを再評価
      if (reason !== 'logout_clear') {
        ToeicPrefetch.scheduleAutoStock(getGenOptions(), (o, reqOpts) => {
          const part = reqOpts && reqOpts.part ? reqOpts.part : (ToeicPrefetch.getAutoStockState().currentPart || ToeicStorage.getSettings().selectedPart);
          return generateForPart(part, o, reqOpts);
        }, 2500);
      }
    });

    updateCloudSyncUI(ToeicCloudSync.getState());
  }

  function init() {
    mountShell();
    wrapExistingShowView();
    ToeicVocabLinker.buildIndex(true);
    ToeicVocabLinker.applyMissUnderlineBodyClass();
    ToeicPrefetch.onStatusChange(updatePrefetchBadge);
    refreshTabBadges();

    bindCloudSyncUI();
    if (window.ToeicCloudSync && typeof ToeicCloudSync.init === 'function') {
      ToeicCloudSync.init();
    }

    // アプリ起動2.5秒後に、裏側で静かに全Partの作り置きを開始（設定で変更/OFF可）
    ToeicPrefetch.scheduleAutoStock(getGenOptions(), (o, reqOpts) => {
      const part = reqOpts && reqOpts.part ? reqOpts.part : (ToeicPrefetch.getAutoStockState().currentPart || ToeicStorage.getSettings().selectedPart);
      return generateForPart(part, o, reqOpts);
    }, 2500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    switchSuiteTab,
    triggerAutoStock,
    startPracticeSession,
    startSavedItem,
    startSavedBatch,
    startReviewItem,
    jumpToVocabWord,
    returnToProblem,
    refreshTabBadges
  };
})();
