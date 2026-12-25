/* Multi-Algorithm Turkish Text & Digit Number Extraction Engine (Stages A, B, C) */
(function (global) {
  'use strict';

  // Official 29-letter Turkish alphabet (1..29)
  const TR_ALPHABET = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';
  const TR_MAP = {};
  for (let i = 0; i < TR_ALPHABET.length; i++) {
    TR_MAP[TR_ALPHABET[i]] = i + 1;
  }

  const TR_VOWELS = new Set(['A', 'E', 'I', 'İ', 'O', 'Ö', 'U', 'Ü']);

  function toUpperTR(str) {
    return String(str || '')
      .replace(/i/g, 'İ')
      .replace(/ı/g, 'I')
      .toLocaleUpperCase('tr-TR');
  }

  function extractTokens(text) {
    const upper = toUpperTR(text);
    const letters = [];
    const digits = [];
    const allUnits = []; // { type: 'L'|'D', char, val, pos }

    for (let i = 0; i < upper.length; i++) {
      const ch = upper[i];
      if (TR_MAP[ch]) {
        letters.push({ char: ch, val: TR_MAP[ch], pos: i + 1 });
        allUnits.push({ type: 'L', char: ch, val: TR_MAP[ch], pos: i + 1 });
      } else if (ch >= '0' && ch <= '9') {
        const d = parseInt(ch, 10);
        digits.push({ char: ch, val: d, pos: i + 1 });
        allUnits.push({ type: 'D', char: ch, val: d, pos: i + 1 });
      }
    }

    const rawWords = upper
      .split(/[^A-ZÇĞİÖŞÜ0-9]+/)
      .filter(Boolean);

    const digitGroups = (upper.match(/\d+/g) || []);

    return { upper, letters, digits, allUnits, rawWords, digitGroups };
  }

  /**
   * Maps any positive/non-negative integer cleanly into [min, max]
   */
  function wrapRange(n, min, max) {
    const span = max - min + 1;
    const abs = Math.abs(Math.floor(n));
    return min + (abs % span);
  }

  /**
   * Digit sum (e.g. 2026 -> 10)
   */
  function digitSum(n) {
    let x = Math.abs(Math.floor(n));
    let sum = 0;
    while (x > 0) {
      sum += x % 10;
      x = Math.floor(x / 10);
    }
    return sum;
  }

  /**
   * Reverse digits of a number (e.g. 27 -> 72)
   */
  function reverseNum(n) {
    const s = String(Math.abs(Math.floor(n)));
    return parseInt(s.split('').reverse().join(''), 10);
  }

  function isPrime(n) {
    if (n < 2) return false;
    for (let i = 2; i * i <= n; i++) {
      if (n % i === 0) return false;
    }
    return true;
  }

  /**
   * The 12 transparent algorithms.
   * Each returns an array of numbers in [min, max] plus a brief note.
   * `mode`: 'maximize' (Stages A & C) | 'eliminate-narrow' | 'eliminate-standard' | 'eliminate-wide' (Stage B)
   */
  const ALGORITHMS = [
    {
      id: 'direct_digits',
      name: 'Doğrudan Rakamlar ve Bloklar',
      shortName: 'Rakam Blokları',
      description: 'Cümledeki tekil rakamları, ardışık 2 haneli sayıları, blok toplamlarını ve rakam çiftlerini doğrudan havuza aktarır.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { digits, digitGroups } = ctx;
        const addIfInRange = (v) => {
          if (v >= min && v <= max) out.add(v);
        };
        const addWrapped = (v) => {
          out.add(wrapRange(v, min, max));
        };

        // Direct single digits
        digits.forEach((d) => addIfInRange(d.val));

        // Direct digit groups (e.g., 27, 2026, 21, 30)
        digitGroups.forEach((grp) => {
          const val = parseInt(grp, 10);
          addIfInRange(val);
          if (val > max) {
            addWrapped(val);
            addIfInRange(digitSum(val));
          }
          // 2-digit slices inside multi-digit groups (2026 -> 20, 02, 26)
          for (let i = 0; i < grp.length - 1; i++) {
            const pair = parseInt(grp.slice(i, i + 2), 10);
            addIfInRange(pair);
          }
        });

        // Cross-group sums & differences in maximize mode
        if (mode === 'maximize' && digitGroups.length >= 2) {
          const nums = digitGroups.map((g) => parseInt(g, 10));
          let total = 0;
          for (let i = 0; i < nums.length; i++) {
            total += nums[i];
            for (let j = i + 1; j < nums.length; j++) {
              addWrapped(nums[i] + nums[j]);
              addWrapped(Math.abs(nums[i] - nums[j]));
            }
          }
          addWrapped(total);
          addIfInRange(digitSum(total));
        }

        // Cross-digit pairs in maximize mode
        if (mode === 'maximize' && digits.length >= 2) {
          for (let i = 0; i < digits.length - 1; i++) {
            const two = digits[i].val * 10 + digits[i + 1].val;
            addIfInRange(two);
            addWrapped(digits[i].val + digits[i + 1].val);
          }
        }

        return Array.from(out);
      }
    },
    {
      id: 'tr_word_sums',
      name: 'Türkçe 29 Harf Kelime Toplamları',
      shortName: 'Kelime Toplamı',
      description: 'Her kelimenin 29 harfli Türkçe alfabe (A=1…Z=29) toplamını, modüler değerini ve kümülatif toplamlarını üretir.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { rawWords } = ctx;
        const wordSums = [];

        rawWords.forEach((w) => {
          let sum = 0;
          for (let i = 0; i < w.length; i++) {
            const ch = w[i];
            if (TR_MAP[ch]) sum += TR_MAP[ch];
            else if (ch >= '0' && ch <= '9') sum += parseInt(ch, 10);
          }
          if (sum > 0) {
            wordSums.push(sum);
            out.add(wrapRange(sum, min, max));
            const ds = digitSum(sum);
            if (ds >= min && ds <= max) out.add(ds);
          }
        });

        // Total sentence sum
        if (wordSums.length > 0) {
          const total = wordSums.reduce((a, b) => a + b, 0);
          out.add(wrapRange(total, min, max));

          if (mode === 'maximize' || mode === 'eliminate-wide') {
            // Pairwise adjacent word sums and cumulative sums
            let running = 0;
            for (let i = 0; i < wordSums.length; i++) {
              running += wordSums[i];
              out.add(wrapRange(running, min, max));
              if (i < wordSums.length - 1) {
                out.add(wrapRange(wordSums[i] + wordSums[i + 1], min, max));
                const diff = Math.abs(wordSums[i] - wordSums[i + 1]);
                if (diff > 0) out.add(wrapRange(diff, min, max));
              }
            }
          }
        }

        return Array.from(out);
      }
    },
    {
      id: 'vowel_consonant',
      name: 'Sesli ve Sessiz Harf Analizi',
      shortName: 'Sesli / Sessiz',
      description: 'Kelime ve cümle bazında sesli harf, sessiz harf toplamları ile bunların fark ve çarpımlarını hesaplar.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { rawWords } = ctx;
        let totalVowel = 0;
        let totalCons = 0;
        let vowelCount = 0;
        let consCount = 0;

        rawWords.forEach((w) => {
          let vSum = 0;
          let cSum = 0;
          for (let i = 0; i < w.length; i++) {
            const ch = w[i];
            if (TR_MAP[ch]) {
              if (TR_VOWELS.has(ch)) {
                vSum += TR_MAP[ch];
                vowelCount++;
              } else {
                cSum += TR_MAP[ch];
                consCount++;
              }
            }
          }
          totalVowel += vSum;
          totalCons += cSum;
          if (vSum > 0) out.add(wrapRange(vSum, min, max));
          if (cSum > 0) out.add(wrapRange(cSum, min, max));
          if (mode === 'maximize' && vSum > 0 && cSum > 0) {
            out.add(wrapRange(Math.abs(cSum - vSum), min, max));
            out.add(wrapRange(vSum * cSum, min, max));
          }
        });

        if (totalVowel > 0) out.add(wrapRange(totalVowel, min, max));
        if (totalCons > 0) out.add(wrapRange(totalCons, min, max));
        if (vowelCount >= min && vowelCount <= max) out.add(vowelCount);
        if (consCount >= min && consCount <= max) out.add(consCount);
        if (mode === 'maximize') {
          out.add(wrapRange(Math.abs(totalCons - totalVowel), min, max));
          out.add(wrapRange(vowelCount * consCount, min, max));
        }

        return Array.from(out);
      }
    },
    {
      id: 'sliding_ngrams',
      name: 'Kayar Pencere (2\'li ve 3\'lü Harf Blokları)',
      shortName: 'Kayar Pencere',
      description: 'Ardışık ikili ve üçlü karakterlerin Türkçe alfabe değer toplamlarını modüler olarak havuza işler.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { allUnits } = ctx;
        if (allUnits.length < 2) return [];

        const span = max - min + 1;
        // For elimination mode, sample unique pairs sparingly so B stays sharp
        const limit =
          mode === 'maximize'
            ? allUnits.length
            : mode === 'eliminate-narrow'
              ? Math.min(allUnits.length, Math.max(2, Math.floor(span * 0.08)))
              : mode === 'eliminate-standard'
                ? Math.min(allUnits.length, Math.max(3, Math.floor(span * 0.14)))
                : Math.min(allUnits.length, Math.max(5, Math.floor(span * 0.25)));

        const step = mode === 'maximize' ? 1 : Math.max(1, Math.floor(allUnits.length / limit));

        for (let i = 0; i < allUnits.length - 1; i += step) {
          const v2 = allUnits[i].val + allUnits[i + 1].val;
          out.add(wrapRange(v2, min, max));
          if (mode === 'maximize' && i < allUnits.length - 2) {
            const v3 = v2 + allUnits[i + 2].val;
            out.add(wrapRange(v3, min, max));
          }
        }
        return Array.from(out);
      }
    },
    {
      id: 'tr_letter_positions',
      name: 'Harf Değerleri ve Konum Ağırlığı',
      shortName: 'Konum Ağırlığı',
      description: 'Her harfin alfabe değerini cümle içindeki sıra numarasıyla birleştirerek (toplam/çarpım) aday sayılar üretir.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { letters } = ctx;
        if (letters.length === 0) return [];

        if (mode === 'maximize') {
          let weightedTotal = 0;
          letters.forEach((item, idx) => {
            const p = idx + 1;
            weightedTotal += item.val * p;
            if (item.val >= min && item.val <= max) out.add(item.val);
            out.add(wrapRange(item.val + p, min, max));
            if (p % 2 === 1) {
              out.add(wrapRange(item.val * p, min, max));
            }
          });
          out.add(wrapRange(weightedTotal, min, max));
        } else {
          // Elimination mode: use summary & key anchor positions (first, middle, last)
          let weightedTotal = 0;
          letters.forEach((item, idx) => {
            weightedTotal += item.val * (idx + 1);
          });
          out.add(wrapRange(weightedTotal, min, max));
          const anchors = [0, Math.floor(letters.length / 2), letters.length - 1];
          anchors.forEach((idx) => {
            const it = letters[idx];
            if (it) out.add(wrapRange(it.val * (idx + 1), min, max));
          });
        }

        return Array.from(out);
      }
    },
    {
      id: 'mirror_numerology',
      name: 'Ayna (Ters Çevirme) ve Numeroloji',
      shortName: 'Ayna & Numeroloji',
      description: 'Kelime ve rakam toplamlarının ters çevrilmiş (ayna) hallerini ve basamak indirgeme değerlerini ekler.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { rawWords, digitGroups } = ctx;

        const processSeed = (n) => {
          if (n <= 0) return;
          const rev = reverseNum(n);
          if (rev >= min && rev <= max) out.add(rev);
          else if (mode === 'maximize') out.add(wrapRange(rev, min, max));

          // Repeated digit reduction (numerology)
          let cur = n;
          while (cur > 9) {
            cur = digitSum(cur);
            if (cur >= min && cur <= max) out.add(cur);
          }
          if (mode === 'maximize' && cur > 0) {
            // Multiples of root number inside range
            const mult = cur * 11;
            if (mult >= min && mult <= max) out.add(mult);
          }
        };

        digitGroups.forEach((g) => processSeed(parseInt(g, 10)));

        rawWords.forEach((w) => {
          let sum = 0;
          for (let i = 0; i < w.length; i++) {
            if (TR_MAP[w[i]]) sum += TR_MAP[w[i]];
          }
          processSeed(sum);
        });

        return Array.from(out);
      }
    },
    {
      id: 'char_deltas',
      name: 'Ardışık Karakter Farkları',
      shortName: 'Karakter Farkları',
      description: 'Yan yana gelen harflerin alfabe değerleri arasındaki mutlak farkları ve kümülatif farkları hesaplar.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { letters } = ctx;
        if (letters.length < 2) return [];

        let totalDelta = 0;
        const deltas = [];
        for (let i = 0; i < letters.length - 1; i++) {
          const d = Math.abs(letters[i + 1].val - letters[i].val);
          if (d > 0) {
            totalDelta += d;
            deltas.push(d);
          }
        }

        if (totalDelta > 0) out.add(wrapRange(totalDelta, min, max));

        if (mode === 'maximize') {
          deltas.forEach((d) => {
            if (d >= min && d <= max) out.add(d);
          });
          // Pairwise sums of deltas
          for (let i = 0; i < deltas.length - 1; i++) {
            out.add(wrapRange(deltas[i] + deltas[i + 1], min, max));
          }
        } else if (deltas.length > 0) {
          // Elimination: max delta and average delta
          const maxD = Math.max.apply(null, deltas);
          const avgD = Math.round(totalDelta / deltas.length);
          if (maxD >= min && maxD <= max) out.add(maxD);
          if (avgD >= min && avgD <= max) out.add(avgD);
        }

        return Array.from(out);
      }
    },
    {
      id: 'ascii_patterns',
      name: 'Unicode / UTF-16 XOR ve Modüler Örüntü',
      shortName: 'Unicode XOR',
      description: 'Kelimelerin karakter kodlarını (UTF-16) XOR ve toplam işlemlerinden geçirerek benzersiz sayı imzaları üretir.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { rawWords, upper } = ctx;
        let fullXor = 0;
        let fullCodeSum = 0;

        for (let i = 0; i < upper.length; i++) {
          const code = upper.charCodeAt(i);
          fullXor ^= code;
          fullCodeSum += code;
        }
        out.add(wrapRange(fullXor, min, max));
        out.add(wrapRange(fullCodeSum, min, max));

        if (mode === 'maximize' || mode === 'eliminate-wide') {
          rawWords.forEach((w) => {
            let x = 0;
            let s = 0;
            for (let i = 0; i < w.length; i++) {
              const code = w.charCodeAt(i);
              x ^= code;
              s += code;
            }
            out.add(wrapRange(x, min, max));
            out.add(wrapRange(s, min, max));
          });
        }

        return Array.from(out);
      }
    },
    {
      id: 'word_structure',
      name: 'Kelime Uzunluk ve Hece İmzası',
      shortName: 'Hece & Uzunluk',
      description: 'Türkçede hece sayısı sesli harf sayısına eşittir; kelime uzunlukları ve hece kombinasyonlarıyla sayı üretir.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { rawWords } = ctx;
        if (rawWords.length === 0) return [];

        let totalChars = 0;
        let totalSyllables = 0;
        const lengths = [];

        rawWords.forEach((w) => {
          const len = w.length;
          totalChars += len;
          lengths.push(len);

          let syl = 0;
          for (let i = 0; i < w.length; i++) {
            if (TR_VOWELS.has(w[i])) syl++;
          }
          totalSyllables += syl;

          if (mode === 'maximize') {
            if (len >= min && len <= max) out.add(len);
            if (syl > 0 && len * syl >= min && len * syl <= max) {
              out.add(len * syl);
            }
          }
        });

        out.add(wrapRange(totalChars, min, max));
        if (totalSyllables > 0) out.add(wrapRange(totalSyllables, min, max));
        out.add(wrapRange(rawWords.length * totalSyllables + totalChars, min, max));

        if (mode === 'maximize') {
          for (let i = 0; i < lengths.length - 1; i++) {
            const pair = lengths[i] * 10 + lengths[i + 1];
            if (pair >= min && pair <= max) out.add(pair);
          }
        }

        return Array.from(out);
      }
    },
    {
      id: 'prime_fib_sampling',
      name: 'Asal ve Fibonacci İndeks Örnekleme',
      shortName: 'Asal & Fibonacci',
      description: 'Cümlede yalnızca asal (2, 3, 5, 7…) ve Fibonacci (1, 2, 3, 5, 8, 13…) sırasındaki karakterleri seçip sayılara dönüştürür.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { allUnits } = ctx;
        if (allUnits.length === 0) return [];

        let primeSum = 0;
        let fibSum = 0;
        const fibSet = new Set([1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144]);

        allUnits.forEach((u, idx) => {
          const pos = idx + 1;
          if (isPrime(pos)) {
            primeSum += u.val;
            if (mode === 'maximize') {
              out.add(wrapRange(u.val + pos, min, max));
            }
          }
          if (fibSet.has(pos)) {
            fibSum += u.val;
            if (mode === 'maximize') {
              out.add(wrapRange(u.val * 2 + pos, min, max));
            }
          }
        });

        if (primeSum > 0) out.add(wrapRange(primeSum, min, max));
        if (fibSum > 0) out.add(wrapRange(fibSum, min, max));
        if (primeSum > 0 && fibSum > 0) {
          out.add(wrapRange(primeSum + fibSum, min, max));
        }

        return Array.from(out);
      }
    },
    {
      id: 'palindromic_fold',
      name: 'Çift Yönlü Katlama (Baştan-Sondan Eşleme)',
      shortName: 'Çift Yönlü Katlama',
      description: 'Cümlenin ilk ve son karakterlerini karşılıklı eşleştirerek toplam ve farklarından yeni aday sayılar üretir.',
      run: function (ctx, min, max, mode) {
        const out = new Set();
        const { allUnits } = ctx;
        const n = allUnits.length;
        if (n < 2) return [];

        const half = Math.floor(n / 2);
        let foldTotal = 0;

        for (let i = 0; i < half; i++) {
          const left = allUnits[i].val;
          const right = allUnits[n - 1 - i].val;
          const pairSum = left + right;
          foldTotal += pairSum;

          if (mode === 'maximize') {
            out.add(wrapRange(pairSum, min, max));
            const pairDiff = Math.abs(left - right);
            if (pairDiff > 0) out.add(wrapRange(pairDiff, min, max));
          }
        }

        out.add(wrapRange(foldTotal, min, max));
        if (mode !== 'maximize' && half > 0) {
          out.add(wrapRange(allUnits[0].val + allUnits[n - 1].val, min, max));
        }

        return Array.from(out);
      }
    },
    {
      id: 'sha256_stream',
      name: 'SHA-256 Kriptografik İmza Akışı',
      shortName: 'SHA-256 Akış',
      description: 'Odak cümlesinin SHA-256 dijital özetinden deterministik ve tekrarlanabilir aday sayılar çıkarır.',
      run: function (ctx, min, max, mode, salt) {
        const out = new Set();
        const span = max - min + 1;
        const seedText = ctx.upper + '|' + min + '-' + max + '|' + (salt || '');
        const bytes = global.ZirtBirt.sha256Bytes(seedText);

        // Scale emitted count cleanly to the game's range
        let targetCount;
        if (mode === 'maximize') {
          targetCount = Math.max(3, Math.min(16, Math.round(span * 0.28)));
        } else if (mode === 'eliminate-narrow') {
          targetCount = Math.max(1, Math.min(4, Math.round(span * 0.08)));
        } else if (mode === 'eliminate-standard') {
          targetCount = Math.max(1, Math.min(7, Math.round(span * 0.14)));
        } else {
          targetCount = Math.max(2, Math.min(12, Math.round(span * 0.22)));
        }

        for (let i = 0; i < bytes.length - 1 && out.size < targetCount; i += 2) {
          const val16 = (bytes[i] << 8) | bytes[i + 1];
          out.add(min + (val16 % span));
        }
        return Array.from(out);
      }
    }
  ];

  /**
   * Executes enabled algorithms on a phrase for [min, max] and returns a rich pool object:
   * - numbers: sorted unique numbers
   * - scores: Map<num, number> (how many algorithms produced this number)
   * - sources: Map<num, string[]> (algorithm IDs that produced this number)
   * - byAlgorithm: Array<{ id, name, shortName, numbers }>
   * - hashPreview: short SHA-256 hex of the phrase
   */
  function generatePool(options) {
    const {
      phrase,
      min,
      max,
      mode = 'maximize',
      enabledAlgorithmIds = null,
      salt = '',
      maxEliminationRatio = null
    } = options;

    const ctx = extractTokens(phrase);
    const scoreMap = new Map();
    const sourceMap = new Map();
    const byAlgorithm = [];

    ALGORITHMS.forEach((alg) => {
      if (enabledAlgorithmIds && !enabledAlgorithmIds.includes(alg.id)) {
        return;
      }
      const produced = alg.run(ctx, min, max, mode, salt);
      const sortedUnique = Array.from(new Set(produced))
        .filter((n) => n >= min && n <= max)
        .sort((a, b) => a - b);

      byAlgorithm.push({
        id: alg.id,
        name: alg.name,
        shortName: alg.shortName,
        description: alg.description,
        numbers: sortedUnique
      });

      sortedUnique.forEach((n) => {
        scoreMap.set(n, (scoreMap.get(n) || 0) + 1);
        if (!sourceMap.has(n)) sourceMap.set(n, []);
        sourceMap.get(n).push(alg.id);
      });
    });

    let numbers = Array.from(scoreMap.keys()).sort((a, b) => a - b);

    // Optional calibration cap for Stage B so B eliminates the strongest/highest-frequency signals
    // while keeping 100% of the returned B pool strictly forbidden.
    if (maxEliminationRatio !== null && maxEliminationRatio > 0 && maxEliminationRatio < 1) {
      const span = max - min + 1;
      const cap = Math.max(1, Math.floor(span * maxEliminationRatio));
      if (numbers.length > cap) {
        const ranked = numbers.slice().sort((a, b) => {
          const diff = (scoreMap.get(b) || 0) - (scoreMap.get(a) || 0);
          if (diff !== 0) return diff;
          return a - b;
        });
        const kept = new Set(ranked.slice(0, cap));
        numbers = Array.from(kept).sort((a, b) => a - b);

        // Trim maps and per-algorithm views so UI and logic match 100%
        for (const key of Array.from(scoreMap.keys())) {
          if (!kept.has(key)) {
            scoreMap.delete(key);
            sourceMap.delete(key);
          }
        }
        byAlgorithm.forEach((entry) => {
          entry.numbers = entry.numbers.filter((n) => kept.has(n));
        });
      }
    }

    const hashPreview = global.ZirtBirt.sha256Hex(ctx.upper).slice(0, 12);

    return {
      phrase,
      min,
      max,
      mode,
      numbers,
      scores: scoreMap,
      sources: sourceMap,
      byAlgorithm,
      hashPreview,
      tokenStats: {
        charCount: phrase.length,
        letterCount: ctx.letters.length,
        digitCount: ctx.digits.length,
        wordCount: ctx.rawWords.length
      }
    };
  }

  global.ZirtBirt = global.ZirtBirt || {};
  global.ZirtBirt.ALGORITHMS = ALGORITHMS;
  global.ZirtBirt.generatePool = generatePool;
  global.ZirtBirt.toUpperTR = toUpperTR;
})(typeof window !== 'undefined' ? window : globalThis);
