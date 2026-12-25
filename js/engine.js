/* Stage D Evaluation, Intersection, Strict Elimination & Column/Ticket Generator */
(function (global) {
  'use strict';

  /**
   * Elimination intensity presets for Stage B.
   * Crucially: EVERY number placed into Stage B's pool is ALWAYS 100% eliminated.
   * These presets control how broad Stage B's pool itself is.
   */
  const ELIMINATION_PRESETS = {
    narrow: {
      id: 'narrow',
      label: 'Dar Eleme (~%18)',
      mode: 'eliminate-narrow',
      ratio: 0.18
    },
    standard: {
      id: 'standard',
      label: 'Standart Eleme (~%28)',
      mode: 'eliminate-standard',
      ratio: 0.28
    },
    wide: {
      id: 'wide',
      label: 'Geniş Eleme (~%42)',
      mode: 'eliminate-wide',
      ratio: 0.42
    },
    raw: {
      id: 'raw',
      label: 'Sınırsız Ham B Havuzu',
      mode: 'eliminate-wide',
      ratio: null
    }
  };

  /**
   * Evaluates a single number space (main pool or bonus pool) through A, B, C, D.
   */
  function evaluateRange(params) {
    const {
      phraseA,
      phraseB,
      phraseC,
      min,
      max,
      enabledAlgorithmIds,
      eliminationPreset = 'standard',
      salt = ''
    } = params;

    const preset = ELIMINATION_PRESETS[eliminationPreset] || ELIMINATION_PRESETS.standard;

    const poolA = global.ZirtBirt.generatePool({
      phrase: phraseA,
      min,
      max,
      mode: 'maximize',
      enabledAlgorithmIds,
      salt: 'A|' + salt
    });

    const poolB = global.ZirtBirt.generatePool({
      phrase: phraseB,
      min,
      max,
      mode: preset.mode,
      enabledAlgorithmIds,
      salt: 'B|' + salt,
      maxEliminationRatio: preset.ratio
    });

    const poolC = global.ZirtBirt.generatePool({
      phrase: phraseC,
      min,
      max,
      mode: 'maximize',
      enabledAlgorithmIds,
      salt: 'C|' + salt
    });

    const setA = new Set(poolA.numbers);
    const setB = new Set(poolB.numbers);
    const setC = new Set(poolC.numbers);

    // D.1: Intersection of Primary (A) and Tertiary (C)
    const intersection = poolA.numbers.filter((n) => setC.has(n));

    // D.2: Strictly remove every number present in Secondary (B)
    const knockedOut = intersection.filter((n) => setB.has(n));
    const finalPool = intersection.filter((n) => !setB.has(n));

    // Combined weight score for each surviving number (scoreA + scoreC)
    const finalScores = new Map();
    finalPool.forEach((n) => {
      const sA = poolA.scores.get(n) || 0;
      const sC = poolC.scores.get(n) || 0;
      finalScores.set(n, sA + sC);
    });

    return {
      min,
      max,
      span: max - min + 1,
      poolA,
      poolB,
      poolC,
      intersection,
      knockedOut,
      finalPool,
      finalScores
    };
  }

  /**
   * Weighted random sample WITHOUT replacement from an array of numbers.
   */
  function sampleWithoutReplacement(candidates, count, scoresMap, strategy) {
    if (candidates.length < count) return null;

    // Strategy: 'balanced' tries multiple samples to achieve good odd/even balance
    if (strategy === 'balanced') {
      let best = null;
      let bestImbalance = Infinity;
      const attempts = 25;
      for (let t = 0; t < attempts; t++) {
        const pick = sampleWithoutReplacement(candidates, count, scoresMap, 'weighted');
        if (!pick) return null;
        const odds = pick.filter((n) => n % 2 !== 0).length;
        const ideal = count / 2;
        const imbalance = Math.abs(odds - ideal);
        if (imbalance < bestImbalance) {
          bestImbalance = imbalance;
          best = pick;
          if (imbalance <= 0.5) break;
        }
      }
      return best;
    }

    const pool = candidates.slice();
    const chosen = [];

    for (let i = 0; i < count; i++) {
      let pickedIdx = 0;
      if (strategy === 'weighted' && scoresMap) {
        let totalWeight = 0;
        const weights = pool.map((n) => {
          const w = Math.max(1, scoresMap.get(n) || 1);
          totalWeight += w;
          return w;
        });
        let r = Math.random() * totalWeight;
        for (let j = 0; j < pool.length; j++) {
          r -= weights[j];
          if (r <= 0) {
            pickedIdx = j;
            break;
          }
        }
      } else {
        pickedIdx = Math.floor(Math.random() * pool.length);
      }

      chosen.push(pool[pickedIdx]);
      pool.splice(pickedIdx, 1);
    }

    return chosen.sort((a, b) => a - b);
  }

  /**
   * Weighted random sample WITH replacement (for Milli Piyango 7-digit tickets).
   */
  function sampleTicket(allowedDigits, digitCount, scoresMap, strategy) {
    if (allowedDigits.length === 0) return null;
    const digits = [];
    for (let pos = 0; pos < digitCount; pos++) {
      let picked;
      if ((strategy === 'weighted' || strategy === 'balanced') && scoresMap) {
        let totalWeight = 0;
        const weights = allowedDigits.map((d) => {
          // Slight position variation so tickets don't collapse to one single digit
          const base = Math.max(1, scoresMap.get(d) || 1);
          const w = Math.sqrt(base);
          totalWeight += w;
          return w;
        });
        let r = Math.random() * totalWeight;
        picked = allowedDigits[allowedDigits.length - 1];
        for (let j = 0; j < allowedDigits.length; j++) {
          r -= weights[j];
          if (r <= 0) {
            picked = allowedDigits[j];
            break;
          }
        }
      } else {
        picked = allowedDigits[Math.floor(Math.random() * allowedDigits.length)];
      }
      digits.push(picked);
    }
    return digits;
  }

  /**
   * Applies Stage D post-refinement filters (İhtimal Arttır / Az Çıkanları Ekle / Sadeleştir)
   * onto an evaluated range while ALWAYS preserving Stage B's strict forbidden invariant (\ B).
   *
   * refinement: { mode: 'normal' | 'boost' | 'simplify', includeCold: boolean }
   */
  function applyRefinementToRange(rangeEval, hotList, coldList, refinement) {
    const mode = (refinement && refinement.mode) || 'normal';
    const includeCold = Boolean(refinement && refinement.includeCold && mode !== 'simplify');

    const hotSet = new Set(hotList || []);
    const coldSet = new Set(coldList || []);
    const forbiddenB = new Set(rangeEval.poolB.numbers);
    const baseFinal = rangeEval.finalPool;
    const baseSet = new Set(baseFinal);

    let working = baseFinal.slice();
    let addedCold = [];
    let filteredOutByHot = [];
    let removedHot = [];
    let removedCold = [];

    if (mode === 'boost') {
      // İhtimal Arttır: Final Havuz ∩ Sıcak Sayılar
      working = baseFinal.filter((n) => hotSet.has(n));
      filteredOutByHot = baseFinal.filter((n) => !hotSet.has(n));
    } else if (mode === 'simplify') {
      // Sadeleştir: Final Havuz \ (Sıcak ∪ Soğuk)
      removedHot = baseFinal.filter((n) => hotSet.has(n));
      removedCold = baseFinal.filter((n) => coldSet.has(n) && !hotSet.has(n));
      working = baseFinal.filter((n) => !hotSet.has(n) && !coldSet.has(n));
    }

    if (includeCold) {
      // Az Çıkanları Ekle: soğuk sayıları işin içine kat (B aşamasındaki yasaklılar hariç!)
      const workingSet = new Set(working);
      (coldList || []).forEach((n) => {
        if (n >= rangeEval.min && n <= rangeEval.max && !forbiddenB.has(n) && !workingSet.has(n)) {
          working.push(n);
          workingSet.add(n);
          addedCold.push(n);
        }
      });
      working.sort((a, b) => a - b);
      addedCold.sort((a, b) => a - b);
    }

    // Build effective weights for working pool (newly added cold numbers get average/base score)
    const workingScores = new Map();
    let totalScore = 0;
    let countScore = 0;
    baseFinal.forEach((n) => {
      const s = rangeEval.finalScores.get(n) || 1;
      totalScore += s;
      countScore++;
    });
    const avgScore = countScore > 0 ? Math.max(1, Math.round(totalScore / countScore)) : 2;

    working.forEach((n) => {
      if (baseSet.has(n)) {
        const baseScore = rangeEval.finalScores.get(n) || 1;
        // Slight boost when mode === 'boost' & number is hot
        workingScores.set(n, mode === 'boost' && hotSet.has(n) ? baseScore + 2 : baseScore);
      } else {
        workingScores.set(n, avgScore);
      }
    });

    return {
      mode,
      includeCold,
      hotNumbers: Array.from(hotSet).sort((a, b) => a - b),
      coldNumbers: Array.from(coldSet).sort((a, b) => a - b),
      workingPool: working,
      workingScores,
      addedCold,
      filteredOutByHot,
      removedHot,
      removedCold,
      coldBlockedByB: (coldList || []).filter((n) => forbiddenB.has(n)).sort((a, b) => a - b)
    };
  }

  /**
   * Generates N unique columns (or tickets) from an evaluated pipeline result,
   * respecting Stage D refinement filters (İhtimal Arttır / Az Çıkanları Ekle / Sadeleştir).
   */
  function generateColumns(evaluation, game, options) {
    const {
      columnCount = 6,
      strategy = 'weighted',
      includeSuperStar = false,
      refinement = { mode: 'normal', includeCold: false },
      hotCold = null
    } = options;

    const main = evaluation.main;
    const bonusEval = evaluation.bonus;
    const hc = hotCold || (global.ZirtBirt.DEFAULT_HOT_COLD && global.ZirtBirt.DEFAULT_HOT_COLD[game.id]) || { hot: [], cold: [] };

    const mainRef = applyRefinementToRange(main, hc.hot || [], hc.cold || [], refinement);
    let bonusRef = null;
    if (game.hasBonus && bonusEval) {
      const rawBonusRef = applyRefinementToRange(
        bonusEval,
        hc.bonusHot || [],
        hc.bonusCold || [],
        refinement
      );
      // For +1 Şans Topu (only 14 numbers), if refinement empties the bonus pool, keep it visible in metadata
      bonusRef = rawBonusRef;
    }

    const activeMainPool = mainRef.workingPool;
    const activeMainScores = mainRef.workingScores;
    const activeBonusPool = bonusRef ? bonusRef.workingPool : null;
    const activeBonusScores = bonusRef ? bonusRef.workingScores : null;

    const columns = [];
    const seenKeys = new Set();
    let warning = null;

    if (game.type === 'ticket') {
      if (activeMainPool.length === 0) {
        return {
          columns: [],
          mainRef,
          bonusRef,
          verifiedZeroB: true,
          violations: 0,
          warning: 'Aktif sonuç havuzunda hiç rakam kalmadı! Farklı bir filtre seçebilir, "Normal Havuz"a dönebilir veya B eleme yoğunluğunu daraltabilirsiniz.'
        };
      }
      const maxAttempts = columnCount * 30;
      let attempts = 0;
      while (columns.length < columnCount && attempts < maxAttempts) {
        attempts++;
        const digits = sampleTicket(activeMainPool, game.pick, activeMainScores, strategy);
        const key = digits.join('');
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          columns.push({
            index: columns.length + 1,
            numbers: digits,
            ticketString: digits.join(''),
            bonus: null
          });
        }
      }
    } else {
      if (activeMainPool.length < game.pick) {
        return {
          columns: [],
          mainRef,
          bonusRef,
          verifiedZeroB: true,
          violations: 0,
          warning: `${game.name} için bir kolonda en az ${game.pick} sayı gerekiyor, ancak aktif sonuç havuzunda ${activeMainPool.length} sayı kaldı. "Az Çıkanları Ekle", "Normal Havuz" veya "Dar Eleme" seçeneklerini deneyebilirsiniz.`
        };
      }
      if (game.hasBonus && bonusEval && activeBonusPool.length < game.bonus.pick) {
        return {
          columns: [],
          mainRef,
          bonusRef,
          verifiedZeroB: true,
          violations: 0,
          warning: `${game.bonus.label} (1–${game.bonus.max}) için aktif havuzda yeterli sayı kalmadı (${activeBonusPool.length} sayı). "Normal Havuz"a dönebilir veya "Az Çıkanları Ekle" seçeneğini açabilirsiniz.`
        };
      }

      const maxAttempts = columnCount * 40;
      let attempts = 0;
      while (columns.length < columnCount && attempts < maxAttempts) {
        attempts++;
        const pickedMain = sampleWithoutReplacement(activeMainPool, game.pick, activeMainScores, strategy);
        if (!pickedMain) break;

        let bonusVal = null;
        if (game.hasBonus && bonusEval) {
          const pickedBonus = sampleWithoutReplacement(
            activeBonusPool,
            game.bonus.pick,
            activeBonusScores,
            strategy
          );
          bonusVal = pickedBonus ? pickedBonus[0] : null;
        } else if (game.optionalSuperStar && includeSuperStar) {
          // SüperStar is 1–90 and may overlap with the 6 main numbers
          const pickedStar = sampleWithoutReplacement(activeMainPool, 1, activeMainScores, strategy);
          bonusVal = pickedStar ? pickedStar[0] : null;
        }

        const key = pickedMain.join('-') + (bonusVal !== null ? '+' + bonusVal : '');
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          columns.push({
            index: columns.length + 1,
            numbers: pickedMain,
            bonus: bonusVal
          });
        }
      }

      if (columns.length < columnCount) {
        warning = `Aktif havuzdaki ${activeMainPool.length} sayı ile en fazla ${columns.length} farklı benzersiz kolon üretilebildi.`;
      }
    }

    // Strict verification invariant: NO number from Stage B ever appears in any generated column
    const forbiddenMain = new Set(main.poolB.numbers);
    const forbiddenBonus = bonusEval ? new Set(bonusEval.poolB.numbers) : new Set();
    let violations = 0;

    columns.forEach((col) => {
      col.numbers.forEach((n) => {
        if (forbiddenMain.has(n)) violations++;
      });
      if (col.bonus !== null) {
        if (game.hasBonus && forbiddenBonus.has(col.bonus)) violations++;
        if (game.optionalSuperStar && includeSuperStar && forbiddenMain.has(col.bonus)) violations++;
      }
    });

    return {
      columns,
      mainRef,
      bonusRef,
      verifiedZeroB: violations === 0,
      violations,
      warning
    };
  }

  /**
   * Runs the complete A -> B -> C -> D pipeline for the chosen game.
   */
  function runPipeline(config) {
    const game = global.ZirtBirt.GAMES[config.gameId] || global.ZirtBirt.GAMES['super-loto'];

    const main = evaluateRange({
      phraseA: config.phraseA,
      phraseB: config.phraseB,
      phraseC: config.phraseC,
      min: game.min,
      max: game.max,
      enabledAlgorithmIds: config.enabledAlgorithmIds,
      eliminationPreset: config.eliminationPreset,
      salt: game.id + '|main'
    });

    let bonus = null;
    if (game.hasBonus && game.bonus) {
      bonus = evaluateRange({
        phraseA: config.phraseA,
        phraseB: config.phraseB,
        phraseC: config.phraseC,
        min: game.bonus.min,
        max: game.bonus.max,
        enabledAlgorithmIds: config.enabledAlgorithmIds,
        eliminationPreset: config.eliminationPreset,
        salt: game.id + '|bonus'
      });
    }

    const evaluation = { game, main, bonus };
    const result = generateColumns(evaluation, game, {
      columnCount: config.columnCount,
      strategy: config.strategy,
      includeSuperStar: config.includeSuperStar,
      refinement: config.refinement || { mode: 'normal', includeCold: false },
      hotCold: config.hotCold || null
    });

    return {
      config,
      game,
      main,
      bonus,
      mainRef: result.mainRef,
      bonusRef: result.bonusRef,
      columns: result.columns,
      verifiedZeroB: result.verifiedZeroB,
      violations: result.violations,
      warning: result.warning,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Computes a deterministic tie-break score (0..65535) for a number using Stage B's phrase & round.
   */
  function stageBScoreHash(phraseB, roundIdx, num, runSeed) {
    const bytes = global.ZirtBirt.sha256Bytes(`${phraseB}|REDUCE_TIE|${runSeed}|R${roundIdx}|${num}`);
    return (bytes[0] << 8) | bytes[1];
  }

  /**
   * Iteratively runs Stage B's 3x "zırt bırt yandan gırt" elimination algorithms round by round
   * on `startingPool` until EXACTLY `targetCount` numbers survive.
   * Guaranteed finite termination & never overshoots below `targetCount`.
   */
  function reduceRangeToTarget(params) {
    const {
      startingPool,
      targetCount,
      min,
      max,
      phraseB,
      enabledAlgorithmIds,
      salt = '',
      runSeed = 1
    } = params;

    let survivors = Array.from(new Set(startingPool)).sort((a, b) => a - b);
    const initialCount = survivors.length;
    const rounds = [];
    const eliminatedRoundMap = new Map(); // number -> roundNumber (1-based)
    const eliminatedAll = [];

    if (survivors.length <= targetCount) {
      return {
        initialCount,
        targetCount,
        survivors,
        rounds,
        eliminatedAll,
        eliminatedRoundMap,
        alreadyAtOrBelowTarget: true
      };
    }

    const maxRounds = 80;
    let roundIdx = 0;

    while (survivors.length > targetCount && roundIdx < maxRounds) {
      roundIdx++;
      const needToRemove = survivors.length - targetCount;

      // Run Stage B's 12 algorithms with an evolved phrase per round so ALL 12 algorithms shift cleanly
      const roundSalt = `${salt}|REDUCE|RUN${runSeed}|R${roundIdx}|N${survivors.length}`;
      const roundPhrase = `${phraseB} · ${roundIdx}. tur${runSeed > 1 ? ' #' + runSeed : ''}${salt ? ' ' + salt : ''}`;
      const roundPoolB = global.ZirtBirt.generatePool({
        phrase: roundPhrase,
        min,
        max,
        mode: 'eliminate-wide',
        enabledAlgorithmIds,
        salt: roundSalt,
        maxEliminationRatio: null
      });

      const survivorSet = new Set(survivors);
      const directHits = roundPoolB.numbers.filter((n) => survivorSet.has(n));

      // Gradual cascade cap per round so elimination progresses smoothly & transparently
      const maxThisRound = Math.max(1, Math.min(needToRemove, Math.ceil(needToRemove * 0.45)));

      let candidates;
      let usedFallback = false;
      const isSmallRange = (max - min + 1) <= 14;

      if (isSmallRange) {
        // For tiny ranges (0-9 Milli Piyango, 1-14 +1 top), score all survivors with B algorithm hit + B SHA-256
        // so digits like 0 aren't artificially immune across all 7 ticket positions
        candidates = survivors.slice().sort((a, b) => {
          const hA = stageBScoreHash(phraseB, roundIdx, a, runSeed + '|' + salt);
          const hB = stageBScoreHash(phraseB, roundIdx, b, runSeed + '|' + salt);
          const rankA = (roundPoolB.scores.get(a) ? 2 : 0) + (hA % 24);
          const rankB = (roundPoolB.scores.get(b) ? 2 : 0) + (hB % 24);
          if (rankB !== rankA) return rankB - rankA;
          return hB - hA;
        });
      } else if (directHits.length > 0) {
        candidates = directHits.slice().sort((a, b) => {
          const hA = stageBScoreHash(phraseB, roundIdx, a, runSeed + '|' + salt);
          const hB = stageBScoreHash(phraseB, roundIdx, b, runSeed + '|' + salt);
          const rankA = (roundPoolB.scores.get(a) || 0) * 2 + (hA % 5);
          const rankB = (roundPoolB.scores.get(b) || 0) * 2 + (hB % 5);
          if (rankB !== rankA) return rankB - rankA;
          return hB - hA;
        });
      } else {
        // Fallback: score surviving numbers directly via Stage B's SHA-256 signature so loop always finishes
        usedFallback = true;
        candidates = survivors.slice().sort((a, b) => {
          return stageBScoreHash(phraseB, roundIdx, b, runSeed + '|' + salt) -
                 stageBScoreHash(phraseB, roundIdx, a, runSeed + '|' + salt);
        });
      }

      const toRemove = candidates.slice(0, Math.min(maxThisRound, candidates.length)).sort((a, b) => a - b);
      const removeSet = new Set(toRemove);
      survivors = survivors.filter((n) => !removeSet.has(n));

      toRemove.forEach((n) => {
        eliminatedRoundMap.set(n, roundIdx);
        eliminatedAll.push(n);
      });

      rounds.push({
        round: roundIdx,
        eliminated: toRemove,
        remainingCount: survivors.length,
        usedFallback
      });
    }

    return {
      initialCount,
      targetCount,
      survivors,
      rounds,
      eliminatedAll: eliminatedAll.sort((a, b) => a - b),
      eliminatedRoundMap,
      alreadyAtOrBelowTarget: false
    };
  }

  /**
   * Reduces the active result pool to `targetColumns` (1..10) unique columns (or tickets)
   * strictly by repeatedly running Stage B's "zırt bırt yandan gırt" elimination algorithms.
   *
   * - targetColumns === 1: reduces active pool all the way down to exact `game.pick` numbers (1 column).
   * - targetColumns 2..10: first narrows the active pool via Stage B rounds to a tight core pool
   *   (`pick + ceil(targetColumns / 2)`), then runs per-column Stage B elimination cascades on that core
   *   to produce `targetColumns` unique columns.
   */
  function reduceToColumns(evaluation, game, options) {
    const {
      targetColumns = 1,
      includeSuperStar = false,
      refinement = { mode: 'normal', includeCold: false },
      hotCold = null,
      runSeed = 1
    } = options;

    const desiredCols = Math.max(1, Math.min(10, parseInt(targetColumns, 10) || 1));
    const main = evaluation.main;
    const bonusEval = evaluation.bonus;
    const phraseB = (evaluation.config && evaluation.config.phraseB) || main.poolB.phrase;
    const enabledAlgorithmIds = evaluation.config ? evaluation.config.enabledAlgorithmIds : null;
    const hc = hotCold || (global.ZirtBirt.DEFAULT_HOT_COLD && global.ZirtBirt.DEFAULT_HOT_COLD[game.id]) || { hot: [], cold: [] };

    const mainRef = applyRefinementToRange(main, hc.hot || [], hc.cold || [], refinement);
    let bonusRef = null;
    if (game.hasBonus && bonusEval) {
      bonusRef = applyRefinementToRange(bonusEval, hc.bonusHot || [], hc.bonusCold || [], refinement);
    }

    // Special case: Milli Piyango Bileti (1..10 unique 7-digit tickets via per-position Stage B elimination)
    if (game.type === 'ticket') {
      if (mainRef.workingPool.length === 0) {
        return {
          columns: [],
          mainRef,
          bonusRef,
          reduction: null,
          verifiedZeroB: true,
          violations: 0,
          warning: 'Aktif sonuç havuzunda hiç rakam kalmadığı için indirgeme yapılamadı.'
        };
      }

      const columns = [];
      const seenTickets = new Set();
      const firstTicketRounds = [];
      let attempt = 0;
      const maxAttempts = desiredCols * 12;

      while (columns.length < desiredCols && attempt < maxAttempts) {
        attempt++;
        const ticketDigits = [];
        const posRounds = [];
        for (let pos = 1; pos <= game.pick; pos++) {
          const posRes = reduceRangeToTarget({
            startingPool: mainRef.workingPool,
            targetCount: 1,
            min: game.min,
            max: game.max,
            phraseB,
            enabledAlgorithmIds,
            salt: `${game.id}|COL${attempt}|POS${pos}`,
            runSeed
          });
          const winner = posRes.survivors[0];
          ticketDigits.push(winner);
          posRounds.push({
            round: pos,
            label: `${pos}. Basamak (${posRes.rounds.length} tur)`,
            eliminated: posRes.eliminatedAll,
            remainingCount: 1,
            winner
          });
        }

        const key = ticketDigits.join('');
        if (!seenTickets.has(key)) {
          seenTickets.add(key);
          if (columns.length === 0) {
            posRounds.forEach((pr) => firstTicketRounds.push(pr));
          }
          columns.push({
            index: columns.length + 1,
            numbers: ticketDigits,
            ticketString: key,
            bonus: null,
            isReducedSingle: desiredCols === 1,
            isReduced: true
          });
        }
      }

      const forbiddenB = new Set(main.poolB.numbers);
      let violations = 0;
      columns.forEach((c) => {
        c.numbers.forEach((d) => {
          if (forbiddenB.has(d)) violations++;
        });
      });

      return {
        columns,
        mainRef,
        bonusRef,
        reduction: {
          isTicket: true,
          targetColumns: desiredCols,
          producedColumns: columns.length,
          runSeed,
          initialCount: mainRef.workingPool.length,
          targetCount: game.pick,
          corePoolSize: mainRef.workingPool.length,
          survivors: Array.from(new Set(columns.flatMap((c) => c.numbers))).sort((a, b) => a - b),
          rounds: firstTicketRounds,
          eliminatedRoundMap: new Map(),
          eliminatedAll: [],
          bonusReduction: null
        },
        verifiedZeroB: violations === 0,
        violations,
        warning: columns.length < desiredCols
          ? `Aktif rakam havuzuyla en fazla ${columns.length} farklı bilet indirgenebildi.`
          : null
      };
    }

    // Pool games: Süper Loto (6), Çılgın Sayısal (6), Şans Topu (5 + 1), On Numara (10)
    if (mainRef.workingPool.length < game.pick) {
      return {
        columns: [],
        mainRef,
        bonusRef,
        reduction: null,
        verifiedZeroB: true,
        violations: 0,
        warning: `${desiredCols} kolona indirgemek için aktif havuzda en az ${game.pick} sayı olmalı (şu an ${mainRef.workingPool.length} sayı var).`
      };
    }

    if (game.hasBonus && bonusEval && bonusRef && bonusRef.workingPool.length < game.bonus.pick) {
      return {
        columns: [],
        mainRef,
        bonusRef,
        reduction: null,
        verifiedZeroB: true,
        violations: 0,
        warning: `${game.bonus.label} havuzunda indirgeme için yeterli sayı yok.`
      };
    }

    // Stage 1: Narrow active pool to core pool size via Stage B iterative rounds
    // desiredCols === 1 -> coreTarget = game.pick (exact 1 column)
    // desiredCols 2..10 -> coreTarget = min(workingPool.length, game.pick + ceil(desiredCols / 2))
    const extraCore = desiredCols === 1 ? 0 : Math.ceil(desiredCols / 2);
    const coreTarget = Math.min(mainRef.workingPool.length, game.pick + extraCore);

    const coreRed = reduceRangeToTarget({
      startingPool: mainRef.workingPool,
      targetCount: coreTarget,
      min: game.min,
      max: game.max,
      phraseB,
      enabledAlgorithmIds,
      salt: `${game.id}|CORE|N${desiredCols}`,
      runSeed
    });

    const coreSurvivors = coreRed.survivors;

    // Bonus core narrowing (for Şans Topu +1)
    let bonusCoreRed = null;
    if (game.hasBonus && bonusEval && bonusRef) {
      const bonusTarget = desiredCols === 1
        ? game.bonus.pick
        : Math.min(bonusRef.workingPool.length, Math.max(2, Math.min(5, Math.ceil(desiredCols / 2) + 1)));
      bonusCoreRed = reduceRangeToTarget({
        startingPool: bonusRef.workingPool,
        targetCount: bonusTarget,
        min: game.bonus.min,
        max: game.bonus.max,
        phraseB,
        enabledAlgorithmIds,
        salt: `${game.id}|BONUS_CORE|N${desiredCols}`,
        runSeed
      });
    }

    // Stage 2: Produce `desiredCols` unique columns from the narrowed core strictly via Stage B elimination
    const columns = [];
    const seenKeys = new Set();
    let singleBonusRed = null;

    if (desiredCols === 1) {
      let bonusVal = null;
      if (game.hasBonus && bonusCoreRed) {
        bonusVal = bonusCoreRed.survivors[0];
        singleBonusRed = bonusCoreRed;
      } else if (game.optionalSuperStar && includeSuperStar) {
        const starRed = reduceRangeToTarget({
          startingPool: mainRef.workingPool,
          targetCount: 1,
          min: game.min,
          max: game.max,
          phraseB,
          enabledAlgorithmIds,
          salt: `${game.id}|SUPERSTAR`,
          runSeed
        });
        singleBonusRed = starRed;
        bonusVal = starRed.survivors[0];
      }

      columns.push({
        index: 1,
        numbers: coreSurvivors.slice(),
        bonus: bonusVal,
        isReducedSingle: true,
        isReduced: true
      });
    } else {
      let attempt = 0;
      const maxAttempts = desiredCols * 18;
      while (columns.length < desiredCols && attempt < maxAttempts) {
        attempt++;
        const colRed = reduceRangeToTarget({
          startingPool: coreSurvivors,
          targetCount: game.pick,
          min: game.min,
          max: game.max,
          phraseB,
          enabledAlgorithmIds,
          salt: `${game.id}|SUBCOL${attempt}|N${desiredCols}`,
          runSeed: runSeed * 100 + attempt
        });

        let bonusVal = null;
        if (game.hasBonus && bonusCoreRed) {
          const bRed = reduceRangeToTarget({
            startingPool: bonusCoreRed.survivors,
            targetCount: game.bonus.pick,
            min: game.bonus.min,
            max: game.bonus.max,
            phraseB,
            enabledAlgorithmIds,
            salt: `${game.id}|SUBBONUS${attempt}|N${desiredCols}`,
            runSeed: runSeed * 100 + attempt
          });
          bonusVal = bRed.survivors[0];
        } else if (game.optionalSuperStar && includeSuperStar) {
          const sRed = reduceRangeToTarget({
            startingPool: coreSurvivors,
            targetCount: 1,
            min: game.min,
            max: game.max,
            phraseB,
            enabledAlgorithmIds,
            salt: `${game.id}|SUBSTAR${attempt}|N${desiredCols}`,
            runSeed: runSeed * 100 + attempt
          });
          bonusVal = sRed.survivors[0];
        }

        const key = colRed.survivors.join('-') + (bonusVal !== null ? '+' + bonusVal : '');
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          columns.push({
            index: columns.length + 1,
            numbers: colRed.survivors.slice(),
            bonus: bonusVal,
            isReducedSingle: false,
            isReduced: true
          });
        }
      }
      singleBonusRed = bonusCoreRed;
    }

    // Strict B-pool zero-violation check across all reduced columns
    const forbiddenMain = new Set(main.poolB.numbers);
    const forbiddenBonus = bonusEval ? new Set(bonusEval.poolB.numbers) : new Set();
    let violations = 0;
    columns.forEach((col) => {
      col.numbers.forEach((n) => {
        if (forbiddenMain.has(n)) violations++;
      });
      if (col.bonus !== null) {
        if (game.hasBonus && forbiddenBonus.has(col.bonus)) violations++;
        if (game.optionalSuperStar && includeSuperStar && forbiddenMain.has(col.bonus)) violations++;
      }
    });

    return {
      columns,
      mainRef,
      bonusRef,
      reduction: {
        isTicket: false,
        targetColumns: desiredCols,
        producedColumns: columns.length,
        runSeed,
        initialCount: coreRed.initialCount,
        targetCount: coreRed.targetCount,
        corePoolSize: coreSurvivors.length,
        survivors: coreSurvivors,
        rounds: coreRed.rounds,
        eliminatedAll: coreRed.eliminatedAll,
        eliminatedRoundMap: coreRed.eliminatedRoundMap,
        bonusReduction: singleBonusRed
      },
      verifiedZeroB: violations === 0,
      violations,
      warning: columns.length < desiredCols
        ? `Çekirdek havuzdaki ${coreSurvivors.length} sayı ile en fazla ${columns.length} farklı benzersiz kolon indirgenebildi.`
        : null
    };
  }

  /**
   * Backward-compatible alias for single-column reduction.
   */
  function reduceToSingleColumn(evaluation, game, options) {
    return reduceToColumns(evaluation, game, Object.assign({}, options, { targetColumns: 1 }));
  }

  global.ZirtBirt = global.ZirtBirt || {};
  global.ZirtBirt.ELIMINATION_PRESETS = ELIMINATION_PRESETS;
  global.ZirtBirt.applyRefinementToRange = applyRefinementToRange;
  global.ZirtBirt.reduceRangeToTarget = reduceRangeToTarget;
  global.ZirtBirt.reduceToColumns = reduceToColumns;
  global.ZirtBirt.reduceToSingleColumn = reduceToSingleColumn;
  global.ZirtBirt.runPipeline = runPipeline;
  global.ZirtBirt.generateColumns = generateColumns;
})(typeof window !== 'undefined' ? window : globalThis);
