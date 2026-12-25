/* ZırtBırt UI Controller */
(function (global) {
  'use strict';

  const ZB = global.ZirtBirt;
  const HISTORY_KEY = 'zirtbirt_history_v1';
  const HOTCOLD_KEY = 'zirtbirt_hotcold_v1';
  const NOTEPAD_KEY = 'zirtbirt_notepad_v1';

  const state = {
    gameId: 'super-loto',
    drawDate: '2026-12-27',
    drawTime: '21.30',
    columnCount: 6,
    strategy: 'weighted',
    includeSuperStar: true,
    eliminationPreset: 'standard',
    customPhraseA: false,
    phraseA: '',
    phraseB: ZB.DEFAULT_PHRASES.B,
    phraseC: ZB.DEFAULT_PHRASES.C,
    enabledAlgorithmIds: ZB.ALGORITHMS.map((a) => a.id),
    refinement: {
      mode: 'normal', // 'normal' | 'boost' | 'simplify'
      includeCold: false
    },
    singleColumnActive: false,
    reductionStyle: 'core', // 'core' | 'diverse'
    reduceTargetCols: 1,
    diverseTargetCols: 3,
    reduceRunSeed: 1,
    customHotCold: {},
    lastResult: null
  };

  const els = {};

  function $(id) {
    return document.getElementById(id);
  }

  function initElements() {
    [
      'gameCardsGrid', 'selectedGameRulePill', 'drawDate', 'drawTime', 'columnCount',
      'pickStrategy', 'superStarOptionRow', 'includeSuperStar', 'liveFocusPreviewText',
      'btnRunAll', 'btnClearTop', 'btnClearResults', 'phraseAInput', 'phraseBInput', 'phraseCInput',
      'btnResetA', 'btnResetB', 'btnResetC', 'elimPresetGroup',
      'statACount', 'statAMax', 'statBCount', 'statBMax', 'statCCount', 'statCMax',
      'metaA', 'metaB', 'metaC',
      'poolABalls', 'poolBBalls', 'poolCBalls', 'poolDBalls',
      'poolABonusWrap', 'poolABonusBalls', 'poolBBonusWrap', 'poolBBonusBalls',
      'poolCBonusWrap', 'poolCBonusBalls', 'poolDBonusWrap', 'poolDBonusBalls',
      'funnelA', 'funnelC', 'funnelInter', 'funnelKnocked', 'funnelFinal',
      'finalPoolSummaryText', 'verifyBadge', 'warningBanner', 'warningText', 'btnRelaxElim',
      'refinementStatusText', 'btnBoostHot', 'btnToggleCold', 'btnSimplify', 'btnReduceSingle',
      'reduceTargetCols', 'reduceBtnMainLabel', 'reduceTargetLabel',
      'diverseTargetCols', 'btnReduceDiverse', 'diverseBtnMainLabel', 'diverseTargetLabel',
      'btnResetRefinement', 'reductionLogBox', 'reductionLogTitle', 'reductionLogSummary', 'reductionRoundsList',
      'btnReduceAgain', 'btnExitReduce',
      'btnHotColdModal', 'hotColdModal', 'hotColdTitle', 'hotNumbersInput', 'coldNumbersInput',
      'bonusHotColdFields', 'bonusHotInput', 'bonusColdInput', 'btnResetHotCold', 'btnSaveHotCold',
      'columnsHeading', 'columnsGrid', 'btnReshuffle', 'btnAddAllNotepad', 'btnCopyAll', 'btnDownloadTxt',
      'btnSaveHistory', 'btnAlgorithmsModal', 'activeAlgCount', 'btnHistoryDrawer', 'historyCount',
      'btnNotepadModal', 'notepadCount', 'notepadModal', 'notepadInfoText', 'notepadTextarea',
      'btnNotepadCopy', 'btnNotepadDownload', 'btnNotepadClear', 'btnInstallPwa',
      'inspectorModal', 'inspectorTitle', 'inspectorBody',
      'algorithmsModal', 'algorithmsListBody', 'btnSelectAllAlgs', 'btnApplyAlgs',
      'historyModal', 'historyListBody', 'historyInfoText', 'btnClearHistory', 'toast'
    ].forEach((id) => {
      els[id] = $(id);
    });
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, 2600);
  }

  function renderGameCards() {
    els.gameCardsGrid.innerHTML = '';
    ZB.GAME_ORDER.forEach((id) => {
      const g = ZB.GAMES[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'game-card' + (state.gameId === id ? ' active' : '');
      btn.style.setProperty('--card-accent', g.accent);
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', state.gameId === id ? 'true' : 'false');
      btn.innerHTML = `
        <div class="game-card-top">
          <span class="game-card-name">${g.name}</span>
          <span class="game-card-badge">${g.badge}</span>
        </div>
        <div class="game-card-meta">${g.drawDays} · ${g.defaultTime}</div>
      `;
      btn.addEventListener('click', () => selectGame(id));
      els.gameCardsGrid.appendChild(btn);
    });
  }

  function updateReduceButtonLabel() {
    const game = ZB.GAMES[state.gameId];
    if (!els.reduceTargetLabel || !game) return;
    const n = state.reduceTargetCols;
    const isTicket = game.type === 'ticket';

    if (els.reduceBtnMainLabel) {
      if (n === 1) {
        els.reduceBtnMainLabel.textContent = isTicket ? 'Tek Bilete İndirge' : 'Tek Kolona İndirge';
      } else {
        els.reduceBtnMainLabel.textContent = isTicket ? `${n} Bilete İndirge` : `${n} Kolona İndirge`;
      }
    }

    if (isTicket) {
      els.reduceTargetLabel.textContent = n === 1 ? '(7 Hane)' : `(${n}×7 Hane)`;
    } else if (n === 1) {
      els.reduceTargetLabel.textContent = game.hasBonus ? `(${game.pick}+${game.bonus.pick} Sayıya)` : `(${game.pick} Sayıya)`;
    } else {
      const coreSize = game.pick + Math.ceil(n / 2);
      els.reduceTargetLabel.textContent = `(${coreSize} Çekirdekten)`;
    }

    if (els.diverseTargetLabel) {
      const dn = state.diverseTargetCols;
      els.diverseTargetLabel.textContent = isTicket ? `(${dn} Bilet)` : `(${dn} Kolon)`;
    }
  }

  function selectGame(gameId) {
    state.gameId = gameId;
    state.singleColumnActive = false;
    state.reduceRunSeed = 1;
    const game = ZB.GAMES[gameId];
    state.drawTime = game.defaultTime;
    els.drawTime.value = game.defaultTime;
    els.selectedGameRulePill.textContent = game.ruleText;
    updateReduceButtonLabel();

    if (game.optionalSuperStar) {
      els.superStarOptionRow.classList.remove('hidden');
    } else {
      els.superStarOptionRow.classList.add('hidden');
    }

    renderGameCards();
    syncAutoPhraseA();
    runAndRender();
  }

  function syncAutoPhraseA() {
    if (!state.customPhraseA) {
      state.phraseA = ZB.buildStageAPhrase(state.drawDate, state.drawTime, state.gameId);
      els.phraseAInput.value = state.phraseA;
    }
    els.liveFocusPreviewText.textContent = `"${state.phraseA}"`;
  }

  function formatNumber(n, isTicket) {
    if (isTicket) return String(n);
    return n < 10 ? '0' + n : String(n);
  }

  function createBallElement(num, className, score, onClick, isTicket) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'ball ' + className;
    el.textContent = formatNumber(num, isTicket);
    if (score && score > 1) {
      const dot = document.createElement('span');
      dot.className = 'ball-score-dot';
      dot.textContent = String(score);
      dot.title = `${score} farklı algoritma üretti`;
      el.appendChild(dot);
    }
    if (onClick) {
      el.addEventListener('click', onClick);
    }
    return el;
  }

  function openInspector(stageLabel, num, poolObj, isTicket) {
    const algIds = poolObj.sources.get(num) || [];
    const algMap = {};
    ZB.ALGORITHMS.forEach((a) => { algMap[a.id] = a; });

    els.inspectorTitle.textContent = `${stageLabel} · Sayı: ${formatNumber(num, isTicket)}`;
    const chips = algIds
      .map((id) => `<span class="inspector-chip">${algMap[id] ? algMap[id].name : id}</span>`)
      .join('');

    els.inspectorBody.innerHTML = `
      <p class="muted" style="margin:0;">
        Bu sayı <strong>${stageLabel}</strong> içinde <strong>${algIds.length} farklı algoritma</strong> tarafından üretildi.
      </p>
      <div class="inspector-chips">${chips || '<span class="muted">Kaynak bulunamadı</span>'}</div>
      <div style="font-size:12px; color:#94a3b8; border-top:1px solid rgba(148,163,184,0.15); padding-top:10px;">
        Odak Cümlesi: <em>"${poolObj.phrase}"</em>
      </div>
    `;
    els.inspectorModal.classList.remove('hidden');
  }

  function loadCustomHotCold() {
    try {
      const raw = localStorage.getItem(HOTCOLD_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveCustomHotCold(obj) {
    state.customHotCold = obj;
    try {
      localStorage.setItem(HOTCOLD_KEY, JSON.stringify(obj));
    } catch (e) {
      // ignore storage errors
    }
  }

  function getHotColdForGame(gameId) {
    const def = ZB.DEFAULT_HOT_COLD[gameId] || { hot: [], cold: [] };
    const custom = state.customHotCold[gameId];
    if (!custom) return def;
    return {
      hot: Array.isArray(custom.hot) ? custom.hot : def.hot,
      cold: Array.isArray(custom.cold) ? custom.cold : def.cold,
      bonusHot: Array.isArray(custom.bonusHot) ? custom.bonusHot : def.bonusHot,
      bonusCold: Array.isArray(custom.bonusCold) ? custom.bonusCold : def.bonusCold
    };
  }

  function parseNumberList(str, min, max) {
    const parts = String(str || '').split(/[^0-9]+/).filter(Boolean);
    const out = [];
    const seen = new Set();
    parts.forEach((p) => {
      const n = parseInt(p, 10);
      if (!isNaN(n) && n >= min && n <= max && !seen.has(n)) {
        seen.add(n);
        out.push(n);
      }
    });
    return out;
  }

  function openFinalInspector(num, rangeEval, refInfo, reductionInfo, isTicket) {
    const algMap = {};
    ZB.ALGORITHMS.forEach((a) => { algMap[a.id] = a; });
    const srcA = rangeEval.poolA.sources.get(num) || [];
    const srcC = rangeEval.poolC.sources.get(num) || [];
    const srcB = rangeEval.poolB.sources.get(num) || [];
    const isKnocked = srcB.length > 0;
    const hotSet = new Set(refInfo ? refInfo.hotNumbers : []);
    const coldSet = new Set(refInfo ? refInfo.coldNumbers : []);
    const workingSet = new Set(refInfo ? refInfo.workingPool : rangeEval.finalPool);
    const addedColdSet = new Set(refInfo ? refInfo.addedCold : []);
    const reducedRound = reductionInfo && reductionInfo.eliminatedRoundMap ? reductionInfo.eliminatedRoundMap.get(num) : null;
    const isReducedSurvivor = reductionInfo && !reductionInfo.isTicket && reductionInfo.survivors.includes(num);

    let statusHtml;
    if (isKnocked) {
      statusHtml = '<strong style="color:#fb7185;">B Aşaması Tarafından Elendi (Kullanılmayacak)</strong>';
    } else if (reducedRound === 'D') {
      statusHtml = '<strong style="color:#fb7185;">✨ Farklılaştırarak İndirgeme sırasında B algoritması tarafından elendi (seçilen kolonlarda yer almadı)</strong>';
    } else if (reducedRound) {
      statusHtml = `<strong style="color:#fb7185;">🎯 İndirgeme · Tur #${reducedRound} içinde "zırt bırt yandan gırt" algoritmasıyla elendi</strong>`;
    } else if (isReducedSurvivor) {
      statusHtml = `<strong style="color:#fbbf24;">🏆 İndirgeme Kazananı! (B eleme turlarından sağ çıkıp kolonlara girdi)</strong>`;
    } else if (addedColdSet.has(num)) {
      statusHtml = '<strong style="color:#7dd3fc;">❄️ Az Çıkan Soğuk Sayı Olarak Aktif Havuza Eklendi</strong>';
    } else if (!workingSet.has(num)) {
      statusHtml = '<strong style="color:#94a3b8;">Final Havuzdaydı, ancak aktif filtre (İhtimal Arttır / Sadeleştir) tarafından çıkarıldı</strong>';
    } else if (hotSet.has(num)) {
      statusHtml = `<strong style="color:#fb923c;">🔥 Aktif Havuzda (Sıcak Sayı) · Güç Puanı: ${srcA.length + srcC.length}</strong>`;
    } else {
      statusHtml = `<strong style="color:#fbbf24;">Aktif Final Havuzda · Toplam Güç Puanı: ${srcA.length + srcC.length}</strong>`;
    }

    const tags = [];
    if (hotSet.has(num)) tags.push('<span class="inspector-chip" style="color:#fdba74; border-color:rgba(249,115,22,0.45); background:rgba(249,115,22,0.14);">🔥 Sıcak Sayı</span>');
    if (coldSet.has(num)) tags.push('<span class="inspector-chip" style="color:#7dd3fc; border-color:rgba(56,189,248,0.45); background:rgba(56,189,248,0.14);">❄️ Soğuk Sayı</span>');

    els.inspectorTitle.textContent = `D Aşaması Analizi · Sayı: ${formatNumber(num, isTicket)}`;
    const renderList = (ids) =>
      ids.length
        ? ids.map((id) => `<span class="inspector-chip">${algMap[id] ? algMap[id].shortName : id}</span>`).join('')
        : '<span class="muted" style="font-size:12px;">Bu aşamada üretilmedi</span>';

    els.inspectorBody.innerHTML = `
      <p style="margin:0; font-size:13.5px;">Durum: ${statusHtml}</p>
      ${tags.length ? `<div class="inspector-chips">${tags.join('')}</div>` : ''}
      <div>
        <div style="font-size:12px; color:#34d399; font-weight:700; margin-bottom:5px;">Birincil Havuz (A) Kaynakları (${srcA.length})</div>
        <div class="inspector-chips">${renderList(srcA)}</div>
      </div>
      <div>
        <div style="font-size:12px; color:#7dd3fc; font-weight:700; margin-bottom:5px;">Üçüncül Havuz (C) Kaynakları (${srcC.length})</div>
        <div class="inspector-chips">${renderList(srcC)}</div>
      </div>
      ${
        isKnocked
          ? `<div>
               <div style="font-size:12px; color:#fb7185; font-weight:700; margin-bottom:5px;">İkincil Havuz (B - Eleme) Kaynakları (${srcB.length})</div>
               <div class="inspector-chips">${renderList(srcB)}</div>
             </div>`
          : ''
      }
    `;
    els.inspectorModal.classList.remove('hidden');
  }

  function renderPoolBalls(container, poolObj, ballClass, stageLabel, isTicket) {
    container.innerHTML = '';
    if (poolObj.numbers.length === 0) {
      container.innerHTML = '<span class="muted" style="font-size:12.5px;">Sayı üretilmedi.</span>';
      return;
    }
    poolObj.numbers.forEach((n) => {
      const score = poolObj.scores.get(n) || 1;
      container.appendChild(
        createBallElement(n, ballClass, score, () => openInspector(stageLabel, n, poolObj, isTicket), isTicket)
      );
    });
  }

  function renderStageDPool(container, rangeEval, refInfo, reductionInfo, isTicket) {
    container.innerHTML = '';
    const knockedSet = new Set(rangeEval.knockedOut);
    const workingSet = new Set(refInfo ? refInfo.workingPool : rangeEval.finalPool);
    const hotSet = new Set(refInfo ? refInfo.hotNumbers : []);
    const coldSet = new Set(refInfo ? refInfo.coldNumbers : []);
    const addedColdSet = new Set(refInfo ? refInfo.addedCold : []);
    const hasReduction = Boolean(reductionInfo && !reductionInfo.isTicket);
    const reducedSurvivorSet = hasReduction ? new Set(reductionInfo.survivors) : null;
    const reducedRoundMap = hasReduction ? reductionInfo.eliminatedRoundMap : null;

    // Display union of intersection numbers + any newly added cold numbers, sorted
    const displaySet = new Set(rangeEval.intersection);
    if (refInfo && refInfo.addedCold) {
      refInfo.addedCold.forEach((n) => displaySet.add(n));
    }
    const displayNums = Array.from(displaySet).sort((a, b) => a - b);

    if (displayNums.length === 0) {
      container.innerHTML = '<span class="muted" style="font-size:12.5px;">Gösterilecek sayı bulunamadı.</span>';
      return;
    }

    displayNums.forEach((n) => {
      let cls = 'ball-final';
      let score = null;
      let customBadge = null;

      if (knockedSet.has(n)) {
        cls = 'ball-knocked';
      } else if (hasReduction && reducedRoundMap && reducedRoundMap.has(n)) {
        cls = 'ball-reduced-out';
        const rVal = reducedRoundMap.get(n);
        customBadge = rVal === 'D' ? '−' : 'T' + rVal;
      } else if (hasReduction && reducedSurvivorSet && reducedSurvivorSet.has(n)) {
        cls = 'ball-final';
        score = rangeEval.finalScores.get(n) || null;
      } else if (addedColdSet.has(n) || (refInfo && refInfo.includeCold && workingSet.has(n) && coldSet.has(n))) {
        cls = 'ball-cold';
        score = rangeEval.finalScores.get(n) || null;
      } else if (!workingSet.has(n)) {
        cls = 'ball-filtered-out';
      } else if (refInfo && refInfo.mode === 'boost' && hotSet.has(n)) {
        cls = 'ball-hot';
        score = rangeEval.finalScores.get(n);
      } else {
        cls = 'ball-final';
        score = rangeEval.finalScores.get(n);
      }

      const ballEl = createBallElement(
        n,
        cls,
        customBadge ? null : score,
        () => openFinalInspector(n, rangeEval, refInfo, reductionInfo, isTicket),
        isTicket
      );
      if (customBadge) {
        const dot = document.createElement('span');
        dot.className = 'ball-score-dot';
        dot.textContent = customBadge;
        dot.title = `${customBadge.slice(1)}. turda B algoritmasıyla elendi`;
        ballEl.appendChild(dot);
      }
      container.appendChild(ballEl);
    });
  }

  function renderReductionLog(res) {
    const red = res && res.reduction;
    if (!state.singleColumnActive || !red) {
      els.reductionLogBox.classList.add('hidden');
      els.reductionRoundsList.innerHTML = '';
      return;
    }

    els.reductionLogBox.classList.remove('hidden');
    const isTicket = red.isTicket;
    els.reductionRoundsList.innerHTML = '';

    if (red.isDiverse) {
      const nCols = red.targetColumns || 1;
      if (isTicket) {
        els.reductionLogTitle.textContent = `✨ Farklılaştırarak ${nCols} Bilete İndirgeme — B Algoritması Günlüğü (Tur Seti #${red.runSeed})`;
        els.reductionLogSummary.textContent = `"Zırt bırt yandan gırt" elemesiyle her bilette farklı rakamlara öncelik verilerek ${red.producedColumns} benzersiz bilet üretildi (${red.uniqueNumbersUsed} farklı rakam kullanıldı).`;
        red.rounds.forEach((r) => {
          const row = document.createElement('div');
          row.className = 'reduction-round-row';
          row.innerHTML = `
            <span class="round-tag" style="color:#5eead4;">${r.label}</span>
            <span class="round-nums">${r.diverseLine}</span>
            <span class="round-rem">Benzersiz ✓</span>
          `;
          els.reductionRoundsList.appendChild(row);
        });
      } else {
        const overlapText = red.avgOverlap === 0
          ? '0.0 ortak sayı (Tamamen Ayrık ✓)'
          : `ort. ${red.avgOverlap} ortak sayı (Maksimum Çeşitlilik ✓)`;
        els.reductionLogTitle.textContent = `✨ Farklılaştırarak ${nCols} Kolona İndirgeme — B Algoritması Günlüğü (Tur Seti #${red.runSeed})`;
        els.reductionLogSummary.textContent = `Aktif ${red.initialCount} sayıdan ${red.uniqueNumbersUsed} benzersiz sayı kullanıldı · Kolonlar arası ${overlapText}`;
        red.rounds.forEach((r) => {
          const row = document.createElement('div');
          row.className = 'reduction-round-row';
          const numsStr = r.survivors.map((n) => formatNumber(n, false)).join(' - ') +
            (r.bonusVal !== null && r.bonusVal !== undefined ? `  + ${formatNumber(r.bonusVal, false)}` : '');
          row.innerHTML = `
            <span class="round-tag" style="color:#5eead4;">${r.label}</span>
            <span class="round-nums">Kalanlar: ${numsStr}</span>
            <span class="round-rem">${r.remainingCount} sayı ✓</span>
          `;
          els.reductionRoundsList.appendChild(row);
        });
      }
      return;
    }

    if (isTicket) {
      const nCols = red.targetColumns || 1;
      els.reductionLogTitle.textContent = `🎯 ${nCols === 1 ? 'Tek Bilete' : nCols + ' Bilete'} İndirgeme — B Algoritması Eleme Günlüğü (Tur Seti #${red.runSeed})`;
      els.reductionLogSummary.textContent = `Her biletin 7 basamağı için ${red.initialCount} rakamdan "zırt bırt yandan gırt" algoritmasıyla tek kazanan rakamlar seçilerek ${red.producedColumns} bilet üretildi (aşağıda 1. biletin basamak turları):`;
      red.rounds.forEach((r) => {
        const row = document.createElement('div');
        row.className = 'reduction-round-row';
        row.innerHTML = `
          <span class="round-tag">${r.label}</span>
          <span class="round-nums">Elenenler: ${r.eliminated.join(', ') || '—'}</span>
          <span class="round-rem">Kazanan: ${r.winner} ✓</span>
        `;
        els.reductionRoundsList.appendChild(row);
      });
    } else {
      const nCols = red.targetColumns || 1;
      const totalElim = red.initialCount - red.survivors.length;
      els.reductionLogTitle.textContent = `🎯 ${nCols === 1 ? 'Tek Kolona' : nCols + ' Kolona'} İndirgeme — B Algoritması Eleme Günlüğü (Tur Seti #${red.runSeed})`;
      els.reductionLogSummary.textContent = nCols === 1
        ? `Başlangıç: ${red.initialCount} sayı → ${red.rounds.length} turda ${totalElim} sayı elendi → Kalan: ${red.survivors.length} sayı (Tek Kolon!)`
        : `Başlangıç: ${red.initialCount} sayı → ${red.rounds.length} turda ${totalElim} sayı elenerek ${red.survivors.length} çekirdek sayıya indirildi → Bu çekirdekten B elemesiyle ${red.producedColumns} benzersiz kolon üretildi!`;

      if (red.rounds.length === 0) {
        els.reductionRoundsList.innerHTML = `<div class="muted" style="font-size:12px;">Aktif havuz zaten çekirdek boyutta (${red.survivors.length} sayı) olduğu için doğrudan ${red.producedColumns} benzersiz kolon B elemesiyle çıkarıldı.</div>`;
      } else {
        red.rounds.forEach((r) => {
          const row = document.createElement('div');
          row.className = 'reduction-round-row';
          const formatted = r.eliminated.map((n) => formatNumber(n, false)).join(', ');
          row.innerHTML = `
            <span class="round-tag">Tur ${r.round} (−${r.eliminated.length})</span>
            <span class="round-nums">${formatted}</span>
            <span class="round-rem">Kalan: ${r.remainingCount}${r.remainingCount === red.targetCount ? ' ✓' : ''}</span>
          `;
          els.reductionRoundsList.appendChild(row);
        });
      }

      if (nCols > 1) {
        const subRow = document.createElement('div');
        subRow.className = 'reduction-round-row';
        subRow.innerHTML = `
          <span class="round-tag" style="color:#fbbf24;">Kolon Çıkarımı</span>
          <span class="round-nums">Kalan ${red.survivors.length} çekirdek sayı (${red.survivors.map((n) => formatNumber(n, false)).join(', ')}) üzerinden her kolon için B algoritması tekrar çalıştırıldı</span>
          <span class="round-rem">${red.producedColumns} Kolon ✓</span>
        `;
        els.reductionRoundsList.appendChild(subRow);
      }

      if (red.bonusReduction && red.bonusReduction.rounds.length > 0) {
        const bLabel = res.game.hasBonus ? '+1 Şans Topu' : 'SüperStar';
        const bRow = document.createElement('div');
        bRow.className = 'reduction-round-row';
        bRow.innerHTML = `
          <span class="round-tag" style="color:#f472b6;">${bLabel} (${red.bonusReduction.rounds.length} tur)</span>
          <span class="round-nums">Elenenler: ${red.bonusReduction.eliminatedAll.map((n) => formatNumber(n, false)).join(', ')}</span>
          <span class="round-rem">Kalan: ${red.bonusReduction.survivors.map((n) => formatNumber(n, false)).join(', ')} ✓</span>
        `;
        els.reductionRoundsList.appendChild(bRow);
      }
    }
  }

  function updateRefinementUI(res) {
    const ref = res.mainRef;
    const red = res.reduction;
    const baseCount = res.main.finalPool.length;
    const activeCount = state.singleColumnActive && red && !red.isTicket ? red.survivors.length : ref.workingPool.length;

    els.btnBoostHot.classList.toggle('active', ref.mode === 'boost');
    els.btnSimplify.classList.toggle('active', ref.mode === 'simplify');
    els.btnToggleCold.classList.toggle('active', ref.includeCold);
    els.btnToggleCold.setAttribute('aria-pressed', ref.includeCold ? 'true' : 'false');
    els.btnReduceSingle.classList.toggle('active', state.singleColumnActive && state.reductionStyle === 'core');
    els.btnReduceDiverse.classList.toggle('active', state.singleColumnActive && state.reductionStyle === 'diverse');

    const parts = [];
    if (ref.mode === 'boost') {
      parts.push(`🔥 İhtimal Arttır: Final (${baseCount}) ∩ Sıcak (${ref.hotNumbers.length}) = ${baseCount - ref.filteredOutByHot.length}`);
    } else if (ref.mode === 'simplify') {
      parts.push(`✂️ Sadeleştir: Final (${baseCount}) − ${ref.removedHot.length} sıcak − ${ref.removedCold.length} soğuk = ${ref.workingPool.length} nötr`);
    } else {
      parts.push(`Saf Final Havuz (${baseCount} sayı)`);
    }

    if (ref.includeCold) {
      const coldSet = new Set(ref.coldNumbers);
      const totalColdInWorking = ref.workingPool.filter((n) => coldSet.has(n)).length;
      const coldDetail = ref.addedCold.length > 0
        ? `+ ❄️ ${ref.addedCold.length} yeni soğuk (toplam ${totalColdInWorking})`
        : `❄️ Soğuklar dahil (${totalColdInWorking})`;
      parts.push(coldDetail + (ref.coldBlockedByB.length ? ` · ${ref.coldBlockedByB.length} soğuk B'de yasaklı` : ''));
    }

    if (state.singleColumnActive && red) {
      const nCols = red.targetColumns || 1;
      if (red.isDiverse) {
        parts.push(
          red.isTicket
            ? `✨ Farklılaştırarak ${nCols} Bilete İndirgendi (${red.uniqueNumbersUsed} farklı rakam)`
            : `✨ Farklılaştırarak ${red.producedColumns} Kolona İndirgendi (${red.uniqueNumbersUsed} benzersiz sayı · ort. ${red.avgOverlap} ortak)`
        );
      } else {
        parts.push(
          red.isTicket
            ? `🎯 ${nCols === 1 ? 'Tek Bilete' : nCols + ' Bilete'} İndirgendi (B elemesi)`
            : (nCols === 1
              ? `🎯 B Algoritmasıyla ${red.rounds.length} turda ${red.survivors.length} sayıya indirgendi`
              : `🎯 B Algoritmasıyla ${red.rounds.length} turda ${red.survivors.length} çekirdekten ${red.producedColumns} kolona indirgendi`)
        );
      }
    }

    els.refinementStatusText.textContent = `${parts.join(' · ')} → Aktif Havuz: ${activeCount} sayı`;
    els.finalPoolSummaryText.textContent = `Aktif Havuz: ${activeCount} sayı` +
      (res.bonusRef ? ` · +1 Havuzu: ${state.singleColumnActive && red && red.bonusReduction ? red.bonusReduction.survivors.length : res.bonusRef.workingPool.length} sayı` : '');
  }

  function renderColumns(res) {
    const { game, columns, verifiedZeroB, warning } = res;
    const isTicket = game.type === 'ticket';

    els.columnsHeading.textContent = isTicket
      ? `Üretilen Milli Piyango Biletleri (${columns.length} Adet)`
      : `Üretilen ${game.name} Kolonları (${columns.length} Adet)`;

    if (verifiedZeroB) {
      els.verifyBadge.className = 'verify-badge';
      els.verifyBadge.textContent = '✓ Doğrulandı: B havuzundan 0 sayı kullanıldı';
    } else {
      els.verifyBadge.className = 'verify-badge error';
      els.verifyBadge.textContent = '⚠ Uyarı: Eleme kuralı ihlali tespit edildi';
    }

    if (warning) {
      els.warningText.textContent = warning;
      els.warningBanner.classList.remove('hidden');
    } else {
      els.warningBanner.classList.add('hidden');
    }

    els.columnsGrid.innerHTML = '';
    if (columns.length === 0) {
      els.columnsGrid.innerHTML = '<div class="muted" style="padding:10px 0;">Kolon üretilemedi. Eleme yoğunluğunu daraltıp tekrar deneyin.</div>';
      return;
    }

    columns.forEach((col) => {
      const card = document.createElement('div');
      card.className = 'column-card' + (col.isReducedSingle ? ' single-hero' : '');

      const oddCount = col.numbers.filter((n) => n % 2 !== 0).length;
      const evenCount = col.numbers.length - oddCount;
      const colText = formatColumnText(col, game);

      const head = document.createElement('div');
      head.className = 'column-card-head';
      const colLabelText = col.isReducedSingle
        ? (col.isDiverse
          ? (isTicket ? '✨ FARKLILAŞTIRILMIŞ TEK BİLET' : '✨ FARKLILAŞTIRILMIŞ TEK KOLON')
          : (isTicket ? '🎯 İNDİRGENMİŞ TEK BİLET' : '🎯 İNDİRGENMİŞ TEK KOLON'))
        : (col.isDiverse
          ? `✨ Farklılaştırılmış ${isTicket ? 'Bilet' : 'Kolon'} #${col.index}`
          : (col.isReduced
            ? `🎯 İndirgenmiş ${isTicket ? 'Bilet' : 'Kolon'} #${col.index}`
            : `${isTicket ? 'Bilet' : 'Kolon'} #${col.index}`));
      head.innerHTML = `
        <span class="column-label">${colLabelText}</span>
        <span>${oddCount} Tek · ${evenCount} Çift</span>
      `;

      const ballsRow = document.createElement('div');
      ballsRow.className = 'column-balls';

      col.numbers.forEach((n) => {
        const b = document.createElement('span');
        b.className = 'ball ' + (isTicket ? 'ball-ticket' : 'ball-final');
        b.style.cursor = 'default';
        b.textContent = formatNumber(n, isTicket);
        ballsRow.appendChild(b);
      });

      if (col.bonus !== null && col.bonus !== undefined) {
        const plus = document.createElement('span');
        plus.className = 'plus-sep';
        plus.textContent = '+';
        ballsRow.appendChild(plus);

        const bonusBall = document.createElement('span');
        bonusBall.className = 'ball ball-bonus';
        bonusBall.style.cursor = 'default';
        bonusBall.title = game.hasBonus ? game.bonus.label : 'SüperStar';
        bonusBall.textContent = formatNumber(col.bonus, false);
        ballsRow.appendChild(bonusBall);
      }

      const footer = document.createElement('div');
      footer.className = 'ticket-copy-row';
      footer.innerHTML = `<span>${colText}</span>`;

      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'column-card-actions';

      const addNoteBtn = document.createElement('button');
      addNoteBtn.type = 'button';
      addNoteBtn.className = 'btn-link-notepad';
      addNoteBtn.textContent = '📒 Not Defterine Ekle';
      addNoteBtn.addEventListener('click', () => {
        appendColumnToNotepad(col, res);
        addNoteBtn.textContent = '✓ Eklendi';
        addNoteBtn.classList.add('added');
        setTimeout(() => {
          addNoteBtn.textContent = '📒 Not Defterine Ekle';
          addNoteBtn.classList.remove('added');
        }, 1600);
      });

      const copyOne = document.createElement('button');
      copyOne.type = 'button';
      copyOne.className = 'btn-link';
      copyOne.textContent = 'Kopyala';
      copyOne.addEventListener('click', () => copyText(colText, `${isTicket ? 'Bilet' : 'Kolon'} #${col.index} kopyalandı`));

      actionsWrap.appendChild(addNoteBtn);
      actionsWrap.appendChild(copyOne);
      footer.appendChild(actionsWrap);

      card.appendChild(head);
      card.appendChild(ballsRow);
      card.appendChild(footer);
      els.columnsGrid.appendChild(card);
    });
  }

  function formatColumnText(col, game) {
    if (game.type === 'ticket') {
      return col.numbers.join('');
    }
    const base = col.numbers.map((n) => formatNumber(n, false)).join(' - ');
    if (col.bonus !== null && col.bonus !== undefined) {
      const label = game.hasBonus ? 'ŞT' : 'SS';
      return `${base}  + ${label}:${formatNumber(col.bonus, false)}`;
    }
    return base;
  }

  function renderResult(res) {
    state.lastResult = res;
    const { game, main, bonus } = res;
    const isTicket = game.type === 'ticket';

    // Stage stats
    els.statACount.textContent = main.poolA.numbers.length;
    els.statAMax.textContent = `/ ${main.span}`;
    els.statBCount.textContent = main.poolB.numbers.length;
    els.statBMax.textContent = `/ ${main.span}`;
    els.statCCount.textContent = main.poolC.numbers.length;
    els.statCMax.textContent = `/ ${main.span}`;

    els.metaA.textContent = `${main.poolA.tokenStats.letterCount} harf · ${main.poolA.tokenStats.digitCount} rakam · SHA:${main.poolA.hashPreview}`;
    els.metaB.textContent = `${main.poolB.tokenStats.letterCount} harf · ${main.poolB.tokenStats.wordCount} kelime · SHA:${main.poolB.hashPreview}`;
    els.metaC.textContent = `${main.poolC.tokenStats.letterCount} harf · ${main.poolC.tokenStats.wordCount} kelime · SHA:${main.poolC.hashPreview}`;

    // Render A, B, C main pools
    renderPoolBalls(els.poolABalls, main.poolA, 'ball-a', 'A Aşaması (Birincil Havuz)', isTicket);
    renderPoolBalls(els.poolBBalls, main.poolB, 'ball-b', 'B Aşaması (İkincil / Eleme Havuzu)', isTicket);
    renderPoolBalls(els.poolCBalls, main.poolC, 'ball-c', 'C Aşaması (Üçüncül Havuz)', isTicket);

    // Bonus subpools (Şans Topu +1)
    if (bonus) {
      els.poolABonusWrap.classList.remove('hidden');
      els.poolBBonusWrap.classList.remove('hidden');
      els.poolCBonusWrap.classList.remove('hidden');
      els.poolDBonusWrap.classList.remove('hidden');
      renderPoolBalls(els.poolABonusBalls, bonus.poolA, 'ball-a', 'A Aşaması (+1 Şans Topu)', false);
      renderPoolBalls(els.poolBBonusBalls, bonus.poolB, 'ball-b', 'B Aşaması (+1 Elenenler)', false);
      renderPoolBalls(els.poolCBonusBalls, bonus.poolC, 'ball-c', 'C Aşaması (+1 Şans Topu)', false);
      renderStageDPool(els.poolDBonusBalls, bonus, res.bonusRef, res.reduction ? res.reduction.bonusReduction : null, false);
    } else {
      els.poolABonusWrap.classList.add('hidden');
      els.poolBBonusWrap.classList.add('hidden');
      els.poolCBonusWrap.classList.add('hidden');
      els.poolDBonusWrap.classList.add('hidden');
    }

    // Funnel stats
    els.funnelA.textContent = main.poolA.numbers.length;
    els.funnelC.textContent = main.poolC.numbers.length;
    els.funnelInter.textContent = main.intersection.length;
    els.funnelKnocked.textContent = main.knockedOut.length;
    const activePoolLen = state.singleColumnActive && res.reduction && !res.reduction.isTicket
      ? res.reduction.survivors.length
      : (res.mainRef ? res.mainRef.workingPool.length : main.finalPool.length);
    els.funnelFinal.textContent = activePoolLen;

    updateRefinementUI(res);

    // Stage D pool & reduction log
    renderStageDPool(els.poolDBalls, main, res.mainRef, res.reduction || null, isTicket);
    renderReductionLog(res);

    // Generated columns
    renderColumns(res);
  }

  function runAndRender() {
    state.phraseA = els.phraseAInput.value.trim() || ZB.buildStageAPhrase(state.drawDate, state.drawTime, state.gameId);
    state.phraseB = els.phraseBInput.value.trim() || ZB.DEFAULT_PHRASES.B;
    state.phraseC = els.phraseCInput.value.trim() || ZB.DEFAULT_PHRASES.C;
    state.columnCount = Math.max(1, Math.min(30, parseInt(els.columnCount.value, 10) || 6));
    state.strategy = els.pickStrategy.value;
    state.includeSuperStar = els.includeSuperStar.checked;

    state.singleColumnActive = false;
    state.reduceRunSeed = 1;
    els.liveFocusPreviewText.textContent = `"${state.phraseA}"`;

    const res = ZB.runPipeline({
      gameId: state.gameId,
      drawDate: state.drawDate,
      drawTime: state.drawTime,
      phraseA: state.phraseA,
      phraseB: state.phraseB,
      phraseC: state.phraseC,
      columnCount: state.columnCount,
      strategy: state.strategy,
      includeSuperStar: state.includeSuperStar,
      eliminationPreset: state.eliminationPreset,
      enabledAlgorithmIds: state.enabledAlgorithmIds,
      refinement: { ...state.refinement },
      hotCold: getHotColdForGame(state.gameId)
    });
    res.reduction = null;

    renderResult(res);
  }

  function applyRefinementAndRegenerate(toastMsg) {
    if (!state.lastResult) return runAndRender();
    state.columnCount = Math.max(1, Math.min(30, parseInt(els.columnCount.value, 10) || 6));
    state.strategy = els.pickStrategy.value;
    state.includeSuperStar = els.includeSuperStar.checked;

    let refreshed;
    if (state.singleColumnActive && state.reductionStyle === 'diverse') {
      refreshed = ZB.reduceToDiverseColumns(state.lastResult, state.lastResult.game, {
        targetColumns: state.diverseTargetCols,
        includeSuperStar: state.includeSuperStar,
        refinement: { ...state.refinement },
        hotCold: getHotColdForGame(state.gameId),
        runSeed: state.reduceRunSeed
      });
    } else if (state.singleColumnActive) {
      refreshed = ZB.reduceToColumns(state.lastResult, state.lastResult.game, {
        targetColumns: state.reduceTargetCols,
        includeSuperStar: state.includeSuperStar,
        refinement: { ...state.refinement },
        hotCold: getHotColdForGame(state.gameId),
        runSeed: state.reduceRunSeed
      });
    } else {
      refreshed = ZB.generateColumns(state.lastResult, state.lastResult.game, {
        columnCount: state.columnCount,
        strategy: state.strategy,
        includeSuperStar: state.includeSuperStar,
        refinement: { ...state.refinement },
        hotCold: getHotColdForGame(state.gameId)
      });
      refreshed.reduction = null;
    }

    state.lastResult.columns = refreshed.columns;
    state.lastResult.mainRef = refreshed.mainRef;
    state.lastResult.bonusRef = refreshed.bonusRef;
    state.lastResult.reduction = refreshed.reduction || null;
    state.lastResult.verifiedZeroB = refreshed.verifiedZeroB;
    state.lastResult.violations = refreshed.violations;
    state.lastResult.warning = refreshed.warning;

    const isTicket = state.lastResult.game.type === 'ticket';
    const activeLen = state.singleColumnActive && refreshed.reduction && !refreshed.reduction.isTicket
      ? refreshed.reduction.survivors.length
      : refreshed.mainRef.workingPool.length;
    els.funnelFinal.textContent = activeLen;
    updateRefinementUI(state.lastResult);
    renderStageDPool(els.poolDBalls, state.lastResult.main, refreshed.mainRef, refreshed.reduction || null, isTicket);
    if (state.lastResult.bonus) {
      renderStageDPool(
        els.poolDBonusBalls,
        state.lastResult.bonus,
        refreshed.bonusRef,
        refreshed.reduction ? refreshed.reduction.bonusReduction : null,
        false
      );
    }
    renderReductionLog(state.lastResult);
    renderColumns(state.lastResult);
    if (toastMsg) showToast(toastMsg);
  }

  function clearScreen() {
    state.lastResult = null;
    state.customPhraseA = false;
    state.refinement = { mode: 'normal', includeCold: false };
    state.singleColumnActive = false;
    state.reduceRunSeed = 1;

    const game = ZB.GAMES[state.gameId];
    const span = game.max - game.min + 1;

    syncAutoPhraseA();
    els.phraseBInput.value = ZB.DEFAULT_PHRASES.B;
    els.phraseCInput.value = ZB.DEFAULT_PHRASES.C;
    state.phraseB = ZB.DEFAULT_PHRASES.B;
    state.phraseC = ZB.DEFAULT_PHRASES.C;

    els.statACount.textContent = '0';
    els.statAMax.textContent = `/ ${span}`;
    els.statBCount.textContent = '0';
    els.statBMax.textContent = `/ ${span}`;
    els.statCCount.textContent = '0';
    els.statCMax.textContent = `/ ${span}`;

    els.metaA.textContent = 'Temizlendi — hesaplama bekleniyor';
    els.metaB.textContent = 'Temizlendi — hesaplama bekleniyor';
    els.metaC.textContent = 'Temizlendi — hesaplama bekleniyor';

    const emptyHtml = '<span class="muted" style="font-size:12.5px;">Temizlendi.</span>';
    els.poolABalls.innerHTML = emptyHtml;
    els.poolBBalls.innerHTML = emptyHtml;
    els.poolCBalls.innerHTML = emptyHtml;
    els.poolDBalls.innerHTML = emptyHtml;

    els.poolABonusBalls.innerHTML = '';
    els.poolBBonusBalls.innerHTML = '';
    els.poolCBonusBalls.innerHTML = '';
    els.poolDBonusBalls.innerHTML = '';
    els.poolABonusWrap.classList.add('hidden');
    els.poolBBonusWrap.classList.add('hidden');
    els.poolCBonusWrap.classList.add('hidden');
    els.poolDBonusWrap.classList.add('hidden');

    els.funnelA.textContent = '0';
    els.funnelC.textContent = '0';
    els.funnelInter.textContent = '0';
    els.funnelKnocked.textContent = '0';
    els.funnelFinal.textContent = '0';

    els.btnBoostHot.classList.remove('active');
    els.btnSimplify.classList.remove('active');
    els.btnToggleCold.classList.remove('active');
    els.btnToggleCold.setAttribute('aria-pressed', 'false');
    els.btnReduceSingle.classList.remove('active');
    els.btnReduceDiverse.classList.remove('active');
    els.reductionLogBox.classList.add('hidden');
    els.reductionRoundsList.innerHTML = '';
    els.refinementStatusText.textContent = 'Temizlendi — yeni hesaplama için "Havuzları Hesapla ve Kolonları Üret" butonuna basın';
    els.finalPoolSummaryText.textContent = '';

    els.verifyBadge.className = 'verify-badge';
    els.verifyBadge.textContent = 'Temizlendi · Hesaplama bekleniyor';
    els.warningBanner.classList.add('hidden');

    els.columnsHeading.textContent = game.type === 'ticket'
      ? 'Üretilen Milli Piyango Biletleri (0 Adet)'
      : `Üretilen ${game.name} Kolonları (0 Adet)`;
    els.columnsGrid.innerHTML = '<div class="muted" style="padding:10px 0;">Ekran temizlendi. Yeni kolon üretmek için <strong>"Havuzları Hesapla ve Kolonları Üret"</strong> butonuna basın.</div>';

    showToast('Ekran, havuzlar ve kolonlar temizlendi');
  }

  function reshuffleColumnsOnly() {
    if (state.singleColumnActive) {
      state.reduceRunSeed++;
      applyRefinementAndRegenerate(`🎯 Tek Kolon Tur Seti #${state.reduceRunSeed} ile yeniden indirgendi`);
    } else {
      applyRefinementAndRegenerate('Aynı aktif havuzdan yeni kolonlar üretildi');
    }
  }

  function openHotColdModal() {
    const game = ZB.GAMES[state.gameId];
    const hc = getHotColdForGame(state.gameId);
    els.hotColdTitle.textContent = `${game.name} — Sıcak ve Soğuk Sayılar`;
    els.hotNumbersInput.value = (hc.hot || []).join(', ');
    els.coldNumbersInput.value = (hc.cold || []).join(', ');

    if (game.hasBonus) {
      els.bonusHotColdFields.classList.remove('hidden');
      els.bonusHotInput.value = (hc.bonusHot || []).join(', ');
      els.bonusColdInput.value = (hc.bonusCold || []).join(', ');
    } else {
      els.bonusHotColdFields.classList.add('hidden');
    }
    els.hotColdModal.classList.remove('hidden');
  }

  function buildExportText(res) {
    const g = res.game;
    const activeNums = res.mainRef ? res.mainRef.workingPool : res.main.finalPool;
    const refModeLabel = res.mainRef
      ? (res.mainRef.mode === 'boost' ? 'İhtimal Arttır (Sıcak Kesişim)' : res.mainRef.mode === 'simplify' ? 'Sadeleştir (Sıcak & Soğuk Çıkarıldı)' : 'Normal Final Havuz') +
        (res.mainRef.includeCold ? ' + Az Çıkan Soğuklar Eklendi' : '')
      : 'Normal Final Havuz';
    const lines = [
      `=== ZIRT BIRT KOLON STÜDYOSU ===`,
      `Oyun: ${g.name} (${g.ruleText})`,
      `Tarih / Saat: ${ZB.formatDateTR(state.drawDate)} · ${state.drawTime}`,
      `A Odak Cümlesi: ${res.config.phraseA}`,
      `B Eleme Cümlesi: ${res.config.phraseB}`,
      `C Odak Cümlesi: ${res.config.phraseC}`,
      `Havuz Özeti: A(${res.main.poolA.numbers.length}) ∩ C(${res.main.poolC.numbers.length}) = Kesişim(${res.main.intersection.length}) - B(${res.main.knockedOut.length}) => Final(${res.main.finalPool.length})`,
      `Aktif Filtre: ${refModeLabel} => Kullanılan Havuz (${activeNums.length})`,
      `Elenen (Yasaklı) B Havuzu: ${res.main.poolB.numbers.join(', ')}`,
      `Aktif Havuz: ${activeNums.join(', ')}`,
      `--------------------------------`,
      ...res.columns.map((c) => `${g.type === 'ticket' ? 'Bilet' : 'Kolon'} ${c.index}: ${formatColumnText(c, g)}`)
    ];
    return lines.join('\n');
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg || 'Panoya kopyalandı'),
        () => fallbackCopy(text, successMsg)
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || 'Panoya kopyalandı');
    } catch (e) {
      showToast('Kopyalama desteklenmedi');
    }
    document.body.removeChild(ta);
  }

  function downloadTxt() {
    if (!state.lastResult) return;
    const text = buildExportText(state.lastResult);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zirtbirt-${state.gameId}-${state.drawDate}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('TXT dosyası indirildi');
  }

  /* Algorithms Modal */
  function openAlgorithmsModal() {
    const res = state.lastResult;
    const mapByAlg = (pool) => {
      const m = {};
      if (pool && pool.byAlgorithm) {
        pool.byAlgorithm.forEach((e) => { m[e.id] = e.numbers; });
      }
      return m;
    };
    const aOut = res ? mapByAlg(res.main.poolA) : {};
    const bOut = res ? mapByAlg(res.main.poolB) : {};
    const cOut = res ? mapByAlg(res.main.poolC) : {};

    els.algorithmsListBody.innerHTML = '';
    ZB.ALGORITHMS.forEach((alg, idx) => {
      const checked = state.enabledAlgorithmIds.includes(alg.id);
      const item = document.createElement('div');
      item.className = 'alg-item';
      item.innerHTML = `
        <div class="alg-item-head">
          <label class="checkbox-label">
            <input type="checkbox" class="alg-toggle" value="${alg.id}" ${checked ? 'checked' : ''} />
            <strong>${idx + 1}. ${alg.name}</strong>
          </label>
        </div>
        <p class="alg-item-desc">${alg.description}</p>
        <div class="alg-stage-outputs">
          <div class="alg-out-a">A (${(aOut[alg.id] || []).length}): ${(aOut[alg.id] || []).join(', ') || '—'}</div>
          <div class="alg-out-b">B (${(bOut[alg.id] || []).length}): ${(bOut[alg.id] || []).join(', ') || '—'}</div>
          <div class="alg-out-c">C (${(cOut[alg.id] || []).length}): ${(cOut[alg.id] || []).join(', ') || '—'}</div>
        </div>
      `;
      els.algorithmsListBody.appendChild(item);
    });
    els.algorithmsModal.classList.remove('hidden');
  }

  /* Notepad (Not Defteri - persistent in localStorage + .txt download for Windows Notepad) */
  function loadNotepadText() {
    try {
      return localStorage.getItem(NOTEPAD_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function countNotepadEntries(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('---'))
      .length;
  }

  function saveNotepadText(text) {
    try {
      localStorage.setItem(NOTEPAD_KEY, text);
    } catch (e) {
      // ignore storage quota errors
    }
    const count = countNotepadEntries(text);
    if (els.notepadCount) els.notepadCount.textContent = String(count);
    if (els.notepadInfoText) els.notepadInfoText.textContent = `${count} satır kayıtlı`;
  }

  function getActiveModeTag(res) {
    const parts = [];
    if (res.mainRef) {
      if (res.mainRef.mode === 'boost') parts.push('İhtimal Arttır');
      else if (res.mainRef.mode === 'simplify') parts.push('Sadeleştir');
      if (res.mainRef.includeCold) parts.push('+Soğuk');
    }
    if (state.singleColumnActive) {
      if (state.reductionStyle === 'diverse') {
        parts.push(`Farklılaştırarak ${state.diverseTargetCols} Kolon`);
      } else {
        parts.push(state.reduceTargetCols === 1 ? 'Tek Kolon' : `${state.reduceTargetCols} Kolona İndirgendi`);
      }
    }
    return parts.length ? ' · ' + parts.join(' ') : '';
  }

  function appendColumnToNotepad(col, res) {
    const g = res.game;
    const dateLabel = ZB.formatDateTR(state.drawDate);
    const modeTag = getActiveModeTag(res);
    const label = col.isReducedSingle
      ? (g.type === 'ticket' ? 'Tek Bilet' : 'Tek Kolon')
      : `${g.type === 'ticket' ? 'Bilet' : 'Kolon'} #${col.index}`;
    const line = `[${dateLabel} ${state.drawTime} · ${g.name}${modeTag}] ${label}: ${formatColumnText(col, g)}`;
    const existing = loadNotepadText().trimEnd();
    const updated = existing ? `${existing}\n${line}` : line;
    saveNotepadText(updated);
    if (els.notepadTextarea) els.notepadTextarea.value = updated;
    showToast(`${label} Not Defterine eklendi`);
  }

  function appendAllColumnsToNotepad() {
    if (!state.lastResult || state.lastResult.columns.length === 0) {
      showToast('Not Defterine eklenecek kolon yok');
      return;
    }
    const res = state.lastResult;
    const g = res.game;
    const dateLabel = ZB.formatDateTR(state.drawDate);
    const modeTag = getActiveModeTag(res);
    const header = `--- ${dateLabel} ${state.drawTime} · ${g.name}${modeTag} ---`;
    const rows = res.columns.map((c) => {
      const label = c.isReducedSingle
        ? (g.type === 'ticket' ? 'Tek Bilet' : 'Tek Kolon')
        : `${g.type === 'ticket' ? 'Bilet' : 'Kolon'} ${c.index}`;
      return `${label}: ${formatColumnText(c, g)}`;
    });
    const block = [header, ...rows].join('\n');
    const existing = loadNotepadText().trimEnd();
    const updated = existing ? `${existing}\n\n${block}` : block;
    saveNotepadText(updated);
    if (els.notepadTextarea) els.notepadTextarea.value = updated;
    showToast(`${res.columns.length} ${g.type === 'ticket' ? 'bilet' : 'kolon'} Not Defterine eklendi`);
  }

  function openNotepadModal() {
    const text = loadNotepadText();
    els.notepadTextarea.value = text;
    saveNotepadText(text);
    els.notepadModal.classList.remove('hidden');
  }

  function downloadNotepadTxt() {
    const raw = els.notepadTextarea.value || loadNotepadText();
    if (!raw.trim()) {
      showToast('Not Defteri boş');
      return;
    }
    // Use CRLF line endings so Windows Not Defteri (Notepad) displays every line cleanly
    const crlf = raw.replace(/\r?\n/g, '\r\n');
    const blob = new Blob([crlf], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zirtbirt-not-defteri-${state.drawDate}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Not Defteri (.txt) indirildi');
  }

  /* History (localStorage) */
  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistoryList(list) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    } catch (e) {
      // ignore storage quota errors
    }
    els.historyCount.textContent = String(list.length);
  }

  function saveCurrentToHistory() {
    if (!state.lastResult || state.lastResult.columns.length === 0) {
      showToast('Kaydedilecek kolon yok');
      return;
    }
    const list = loadHistory();
    const res = state.lastResult;
    const entry = {
      id: Date.now(),
      savedAt: new Date().toLocaleString('tr-TR'),
      gameId: res.game.id,
      gameName: res.game.name,
      drawDate: ZB.formatDateTR(state.drawDate),
      drawTime: state.drawTime,
      phraseA: res.config.phraseA,
      finalCount: res.main.finalPool.length,
      eliminatedCount: res.main.poolB.numbers.length,
      columnsText: res.columns.map((c) => `${res.game.type === 'ticket' ? 'Bilet' : 'Kolon'} ${c.index}: ${formatColumnText(c, res.game)}`).join('\n')
    };
    list.unshift(entry);
    if (list.length > 50) list.pop();
    saveHistoryList(list);
    showToast('Üretim geçmişe kaydedildi');
  }

  function renderHistoryModal() {
    const list = loadHistory();
    els.historyInfoText.textContent = `Toplam ${list.length} kayıt`;
    els.historyListBody.innerHTML = '';

    if (list.length === 0) {
      els.historyListBody.innerHTML = '<div class="muted">Henüz kaydedilmiş üretim yok. D aşamasındaki "Geçmişe Kaydet" butonunu kullanabilirsin.</div>';
      return;
    }

    list.forEach((item) => {
      const div = document.createElement('div');
      div.className = 'history-item';
      div.innerHTML = `
        <div class="history-item-head">
          <div>
            <strong>${item.gameName}</strong> · ${item.drawDate} (${item.drawTime})
            <div class="muted" style="font-size:11.5px;">Kayıt: ${item.savedAt} · Final Havuz: ${item.finalCount} · Elenen(B): ${item.eliminatedCount}</div>
          </div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-sm btn-ghost hist-copy">Kopyala</button>
            <button type="button" class="btn btn-sm btn-danger-ghost hist-del">Sil</button>
          </div>
        </div>
        <div class="muted" style="font-size:12px;">"${item.phraseA}"</div>
        <div class="history-cols">${item.columnsText}</div>
      `;
      div.querySelector('.hist-copy').addEventListener('click', () => {
        copyText(`${item.gameName} (${item.drawDate} ${item.drawTime})\n${item.columnsText}`, 'Geçmiş kolonlar kopyalandı');
      });
      div.querySelector('.hist-del').addEventListener('click', () => {
        const updated = loadHistory().filter((x) => x.id !== item.id);
        saveHistoryList(updated);
        renderHistoryModal();
      });
      els.historyListBody.appendChild(div);
    });
  }

  function bindEvents() {
    els.drawDate.addEventListener('change', () => {
      state.drawDate = els.drawDate.value;
      syncAutoPhraseA();
      runAndRender();
    });

    els.drawTime.addEventListener('input', () => {
      state.drawTime = els.drawTime.value;
      syncAutoPhraseA();
    });
    els.drawTime.addEventListener('change', () => {
      runAndRender();
    });

    els.columnCount.addEventListener('change', () => reshuffleColumnsOnly());
    els.pickStrategy.addEventListener('change', () => reshuffleColumnsOnly());
    els.includeSuperStar.addEventListener('change', () => reshuffleColumnsOnly());

    els.phraseAInput.addEventListener('input', () => {
      state.customPhraseA = true;
      state.phraseA = els.phraseAInput.value;
      els.liveFocusPreviewText.textContent = `"${state.phraseA}"`;
    });

    els.btnResetA.addEventListener('click', () => {
      state.customPhraseA = false;
      syncAutoPhraseA();
      runAndRender();
    });

    els.btnResetB.addEventListener('click', () => {
      els.phraseBInput.value = ZB.DEFAULT_PHRASES.B;
      state.phraseB = ZB.DEFAULT_PHRASES.B;
      runAndRender();
    });

    els.btnResetC.addEventListener('click', () => {
      els.phraseCInput.value = ZB.DEFAULT_PHRASES.C;
      state.phraseC = ZB.DEFAULT_PHRASES.C;
      runAndRender();
    });

    // Elimination intensity segmented control
    els.elimPresetGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        els.elimPresetGroup.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.eliminationPreset = btn.getAttribute('data-preset');
        runAndRender();
      });
    });

    els.btnRelaxElim.addEventListener('click', () => {
      state.eliminationPreset = 'narrow';
      els.elimPresetGroup.querySelectorAll('.seg-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-preset') === 'narrow');
      });
      runAndRender();
    });

    els.btnRunAll.addEventListener('click', () => {
      runAndRender();
      showToast('A → B → C → D havuzları güncellendi ve kolonlar üretildi');
    });

    els.btnClearTop.addEventListener('click', clearScreen);
    els.btnClearResults.addEventListener('click', clearScreen);

    // Stage D Refinement buttons (İhtimal Arttır / Az Çıkanları Ekle / Sadeleştir / Normal Havuz)
    els.btnBoostHot.addEventListener('click', () => {
      state.refinement.mode = 'boost';
      applyRefinementAndRegenerate('🔥 İhtimal Arttır: Final havuz ∩ sıcak sayılar kesişiminden kolonlar yenilendi');
    });

    els.btnToggleCold.addEventListener('click', () => {
      if (state.refinement.mode === 'simplify') {
        state.refinement.mode = 'normal';
        state.refinement.includeCold = true;
      } else {
        state.refinement.includeCold = !state.refinement.includeCold;
      }
      applyRefinementAndRegenerate(
        state.refinement.includeCold
          ? '❄️ Az çıkan soğuk sayılar havuza eklendi ve kolonlar yenilendi'
          : 'Soğuk sayı eklemesi kapatıldı, kolonlar yenilendi'
      );
    });

    els.btnSimplify.addEventListener('click', () => {
      state.refinement.mode = 'simplify';
      state.refinement.includeCold = false;
      applyRefinementAndRegenerate('✂️ Sadeleştirildi: Sıcak ve soğuk sayılar çıkarılıp kalanlardan kolon üretildi');
    });

    els.reduceTargetCols.addEventListener('change', () => {
      state.reduceTargetCols = Math.max(1, Math.min(10, parseInt(els.reduceTargetCols.value, 10) || 1));
      updateReduceButtonLabel();
      if (state.singleColumnActive && state.reductionStyle === 'core') {
        state.reduceRunSeed = 1;
        applyRefinementAndRegenerate(`🎯 B algoritmasıyla ${state.reduceTargetCols === 1 ? 'tek kolona' : state.reduceTargetCols + ' kolona'} indirgendi`);
      }
    });

    els.btnReduceSingle.addEventListener('click', () => {
      state.reduceTargetCols = Math.max(1, Math.min(10, parseInt(els.reduceTargetCols.value, 10) || 1));
      updateReduceButtonLabel();
      if (state.singleColumnActive && state.reductionStyle === 'core') {
        state.reduceRunSeed++;
      } else {
        state.singleColumnActive = true;
        state.reductionStyle = 'core';
        state.reduceRunSeed = 1;
      }
      applyRefinementAndRegenerate(
        `🎯 B algoritması ("zırt bırt yandan gırt") ile ${state.reduceTargetCols === 1 ? 'tek kolona' : state.reduceTargetCols + ' kolona'} indirgendi`
      );
    });

    els.diverseTargetCols.addEventListener('change', () => {
      state.diverseTargetCols = Math.max(1, Math.min(10, parseInt(els.diverseTargetCols.value, 10) || 1));
      updateReduceButtonLabel();
      if (state.singleColumnActive && state.reductionStyle === 'diverse') {
        state.reduceRunSeed = 1;
        applyRefinementAndRegenerate(`✨ Farklılaştırarak ${state.diverseTargetCols} benzersiz kolona indirgendi`);
      }
    });

    els.btnReduceDiverse.addEventListener('click', () => {
      state.diverseTargetCols = Math.max(1, Math.min(10, parseInt(els.diverseTargetCols.value, 10) || 1));
      updateReduceButtonLabel();
      if (state.singleColumnActive && state.reductionStyle === 'diverse') {
        state.reduceRunSeed++;
      } else {
        state.singleColumnActive = true;
        state.reductionStyle = 'diverse';
        state.reduceRunSeed = 1;
      }
      applyRefinementAndRegenerate(
        `✨ "Zırt bırt yandan gırt" ile farklılaştırarak ${state.diverseTargetCols} benzersiz kolona indirgendi`
      );
    });

    els.btnReduceAgain.addEventListener('click', () => {
      state.singleColumnActive = true;
      state.reduceRunSeed++;
      const label = state.reductionStyle === 'diverse'
        ? `✨ Yeni tur seti (#${state.reduceRunSeed}) ile farklılaştırarak ${state.diverseTargetCols} kolona indirgendi`
        : `🎯 Yeni tur seti (#${state.reduceRunSeed}) ile ${state.reduceTargetCols === 1 ? 'tek kolona' : state.reduceTargetCols + ' kolona'} indirgendi`;
      applyRefinementAndRegenerate(label);
    });

    els.btnExitReduce.addEventListener('click', () => {
      state.singleColumnActive = false;
      state.reduceRunSeed = 1;
      applyRefinementAndRegenerate('Çoklu kolon üretimine dönüldü');
    });

    els.btnResetRefinement.addEventListener('click', () => {
      state.refinement.mode = 'normal';
      state.refinement.includeCold = false;
      state.singleColumnActive = false;
      state.reduceRunSeed = 1;
      applyRefinementAndRegenerate('↺ Saf Final Havuza dönüldü ve kolonlar yenilendi');
    });

    els.btnHotColdModal.addEventListener('click', openHotColdModal);

    els.btnResetHotCold.addEventListener('click', () => {
      const updated = { ...state.customHotCold };
      delete updated[state.gameId];
      saveCustomHotCold(updated);
      openHotColdModal();
      applyRefinementAndRegenerate('Varsayılan sıcak/soğuk istatistiklerine dönüldü');
    });

    els.btnSaveHotCold.addEventListener('click', () => {
      const game = ZB.GAMES[state.gameId];
      const hot = parseNumberList(els.hotNumbersInput.value, game.min, game.max);
      const hotSet = new Set(hot);
      const cold = parseNumberList(els.coldNumbersInput.value, game.min, game.max).filter((n) => !hotSet.has(n));
      const entry = { hot, cold };

      if (game.hasBonus && game.bonus) {
        const bHot = parseNumberList(els.bonusHotInput.value, game.bonus.min, game.bonus.max);
        const bHotSet = new Set(bHot);
        const bCold = parseNumberList(els.bonusColdInput.value, game.bonus.min, game.bonus.max).filter((n) => !bHotSet.has(n));
        entry.bonusHot = bHot;
        entry.bonusCold = bCold;
      }

      const updated = { ...state.customHotCold, [state.gameId]: entry };
      saveCustomHotCold(updated);
      els.hotColdModal.classList.add('hidden');
      applyRefinementAndRegenerate('Sıcak/soğuk listesi kaydedildi ve kolonlar yenilendi');
    });

    els.btnReshuffle.addEventListener('click', reshuffleColumnsOnly);
    els.btnAddAllNotepad.addEventListener('click', appendAllColumnsToNotepad);
    els.btnCopyAll.addEventListener('click', () => {
      if (state.lastResult) copyText(buildExportText(state.lastResult), 'Tüm özet ve kolonlar kopyalandı');
    });
    els.btnDownloadTxt.addEventListener('click', downloadTxt);
    els.btnSaveHistory.addEventListener('click', saveCurrentToHistory);

    // Notepad Modal
    els.btnNotepadModal.addEventListener('click', openNotepadModal);
    els.notepadTextarea.addEventListener('input', () => {
      saveNotepadText(els.notepadTextarea.value);
    });
    els.btnNotepadCopy.addEventListener('click', () => {
      const text = els.notepadTextarea.value;
      if (!text.trim()) {
        showToast('Not Defteri boş');
        return;
      }
      copyText(text, 'Not Defteri panoya kopyalandı');
    });
    els.btnNotepadDownload.addEventListener('click', downloadNotepadTxt);
    els.btnNotepadClear.addEventListener('click', () => {
      els.notepadTextarea.value = '';
      saveNotepadText('');
      showToast('Not Defteri temizlendi');
    });

    // Modals
    els.btnAlgorithmsModal.addEventListener('click', openAlgorithmsModal);
    els.btnSelectAllAlgs.addEventListener('click', () => {
      els.algorithmsListBody.querySelectorAll('.alg-toggle').forEach((cb) => { cb.checked = true; });
    });
    els.btnApplyAlgs.addEventListener('click', () => {
      const checked = Array.from(els.algorithmsListBody.querySelectorAll('.alg-toggle:checked')).map((cb) => cb.value);
      if (checked.length === 0) {
        showToast('En az 1 algoritma seçili olmalıdır');
        return;
      }
      state.enabledAlgorithmIds = checked;
      els.activeAlgCount.textContent = String(checked.length);
      els.algorithmsModal.classList.add('hidden');
      runAndRender();
      showToast(`${checked.length} algoritma ile yeniden hesaplandı`);
    });

    els.btnHistoryDrawer.addEventListener('click', () => {
      renderHistoryModal();
      els.historyModal.classList.remove('hidden');
    });

    els.btnClearHistory.addEventListener('click', () => {
      saveHistoryList([]);
      renderHistoryModal();
      showToast('Geçmiş temizlendi');
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $(btn.getAttribute('data-close-modal')).classList.add('hidden');
      });
    });

    [els.inspectorModal, els.algorithmsModal, els.historyModal, els.hotColdModal, els.notepadModal].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        els.inspectorModal.classList.add('hidden');
        els.algorithmsModal.classList.add('hidden');
        els.historyModal.classList.add('hidden');
        els.hotColdModal.classList.add('hidden');
        els.notepadModal.classList.add('hidden');
      }
    });
  }

  /* PWA Service Worker & Install Prompt */
  let deferredInstallPrompt = null;

  function initPwa() {
    const isHttp = location.protocol === 'http:' || location.protocol === 'https:';
    if (isHttp && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // ignore SW registration failure on restricted origins
      });
    }

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

    if (!isStandalone && isIos && els.btnInstallPwa) {
      els.btnInstallPwa.classList.remove('hidden');
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (els.btnInstallPwa) els.btnInstallPwa.classList.remove('hidden');
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (els.btnInstallPwa) els.btnInstallPwa.classList.add('hidden');
      showToast('ZırtBırt cihazına kuruldu!');
    });

    if (els.btnInstallPwa) {
      els.btnInstallPwa.addEventListener('click', async () => {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          try {
            const choice = await deferredInstallPrompt.userChoice;
            if (choice && choice.outcome === 'accepted') {
              showToast('Uygulama kuruluyor...');
            }
          } catch (err) {
            // ignore
          }
          deferredInstallPrompt = null;
          els.btnInstallPwa.classList.add('hidden');
        } else if (isIos) {
          showToast('iPhone/iPad: Paylaş (⬆) simgesine basıp "Ana Ekrana Ekle" seçeneğini seç.');
        } else {
          showToast('Tarayıcı menüsünden "Uygulamayı Yükle" veya "Ana Ekrana Ekle" seçebilirsin.');
        }
      });
    }
  }

  function boot() {
    initElements();
    initPwa();
    state.customHotCold = loadCustomHotCold();
    renderGameCards();
    updateReduceButtonLabel();
    els.drawDate.value = state.drawDate;
    els.drawTime.value = state.drawTime;
    els.activeAlgCount.textContent = String(state.enabledAlgorithmIds.length);
    els.historyCount.textContent = String(loadHistory().length);
    els.notepadCount.textContent = String(countNotepadEntries(loadNotepadText()));
    syncAutoPhraseA();
    bindEvents();
    runAndRender();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
