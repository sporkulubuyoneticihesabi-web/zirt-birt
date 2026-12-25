/* Turkish Lottery Game Definitions & Date/Focus Sentence Formatter */
(function (global) {
  'use strict';

  const MONTHS_TR = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];

  const GAMES = {
    'super-loto': {
      id: 'super-loto',
      name: 'Süper Loto',
      shortName: 'Süper Loto',
      type: 'pool',
      min: 1,
      max: 60,
      pick: 6,
      defaultTime: '21.30',
      drawDays: 'Salı, Perşembe, Pazar',
      ruleText: '1–60 arasından 6 sayı',
      accent: '#f59e0b',
      badge: '6 / 60',
      hasBonus: false
    },
    'cilgin-sayisal': {
      id: 'cilgin-sayisal',
      name: 'Çılgın Sayısal Loto',
      shortName: 'Çılgın Sayısal',
      type: 'pool',
      min: 1,
      max: 90,
      pick: 6,
      defaultTime: '21.30',
      drawDays: 'Pazartesi, Çarşamba, Cumartesi',
      ruleText: '1–90 arasından 6 sayı (+ opsiyonel SüperStar)',
      accent: '#ef4444',
      badge: '6 / 90',
      hasBonus: false,
      optionalSuperStar: {
        label: 'SüperStar',
        min: 1,
        max: 90,
        pick: 1
      }
    },
    'sans-topu': {
      id: 'sans-topu',
      name: 'Şans Topu',
      shortName: 'Şans Topu',
      type: 'pool-bonus',
      min: 1,
      max: 34,
      pick: 5,
      bonus: {
        label: 'Şans Topu',
        min: 1,
        max: 14,
        pick: 1
      },
      defaultTime: '20.00',
      drawDays: 'Çarşamba, Pazar',
      ruleText: '1–34 arasından 5 sayı + 1–14 arasından 1 Şans Topu',
      accent: '#ec4899',
      badge: '5+1',
      hasBonus: true
    },
    'on-numara': {
      id: 'on-numara',
      name: 'On Numara',
      shortName: 'On Numara',
      type: 'pool',
      min: 1,
      max: 80,
      pick: 10,
      defaultTime: '20.00',
      drawDays: 'Pazartesi, Cuma',
      ruleText: '1–80 arasından 10 sayı',
      accent: '#8b5cf6',
      badge: '10 / 80',
      hasBonus: false
    },
    'milli-piyango': {
      id: 'milli-piyango',
      name: 'Milli Piyango Bileti',
      shortName: 'Milli Piyango',
      type: 'ticket',
      min: 0,
      max: 9,
      pick: 7,
      defaultTime: '21.30',
      drawDays: 'Ayın 9, 19, 29\'u ve Özel Çekilişler',
      ruleText: '7 haneli (0–9) bilet numarası',
      accent: '#10b981',
      badge: '7 Hane',
      hasBonus: false
    }
  };

  const DEFAULT_PHRASES = {
    B: 'Zırt bırt yandan gırt, zırt bırt yandan gırt, zırt bırt yandan gırt',
    C: 'Bu atak gol olacak, görürsünüz.'
  };

  /**
   * Default historical Turkish lottery Hot (en çok çıkan) & Cold (en az çıkan) numbers.
   * Users can view and customize these anytime inside the app (saved in localStorage).
   * Guaranteed disjoint: hot ∩ cold = ∅ for every game.
   */
  const DEFAULT_HOT_COLD = {
    'super-loto': {
      hot: [37, 35, 19, 47, 20, 43, 1, 7, 38, 13, 17, 31, 45, 51, 3, 11, 22, 29, 33, 41, 49, 53],
      cold: [60, 59, 55, 56, 58, 57, 54, 52, 48, 46, 44, 42, 30, 16]
    },
    'cilgin-sayisal': {
      hot: [87, 45, 71, 89, 62, 18, 69, 3, 1, 10, 19, 24, 5, 12, 27, 33, 38, 41, 49, 56, 64, 73, 77, 81, 84, 21, 35, 58],
      cold: [17, 54, 51, 9, 16, 2, 4, 8, 15, 29, 34, 43, 52, 60, 67, 74, 79, 82, 86, 90]
    },
    'sans-topu': {
      hot: [29, 22, 2, 9, 15, 14, 5, 6, 10, 17, 25, 31, 33],
      cold: [21, 16, 27, 3, 1, 8, 19, 26, 34],
      bonusHot: [5, 9, 11, 13, 2],
      bonusCold: [1, 4, 8, 14]
    },
    'on-numara': {
      hot: [2, 77, 4, 12, 50, 71, 5, 35, 53, 3, 7, 14, 18, 22, 26, 31, 38, 42, 46, 55, 58, 61, 64, 69, 72, 75, 80, 9],
      cold: [23, 68, 63, 76, 66, 74, 79, 13, 17, 21, 29, 33, 39, 44, 48, 57, 62, 70]
    },
    'milli-piyango': {
      hot: [5, 0, 3, 9],
      cold: [1, 2, 4]
    }
  };

  /**
   * Formats YYYY-MM-DD to Turkish readable date, e.g. "27 Aralık 2026"
   */
  function formatDateTR(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      return '27 Aralık 2026';
    }
    const parts = isoDate.split('-');
    const year = parseInt(parts[0], 10);
    const monthIndex = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const monthName = MONTHS_TR[monthIndex] || 'Aralık';
    return day + ' ' + monthName + ' ' + year;
  }

  /**
   * Returns proper Turkish dative suffix ('a, 'e, 'ya, 'ye) for a time string like "21.30" or "20.00"
   */
  function getTimeDativeSuffix(timeStr) {
    const clean = String(timeStr || '21.30').trim().replace(':', '.');
    const match = clean.match(/^(\d{1,2})\.(\d{2})$/);
    if (!match) return "'a";

    const hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);

    // If minute is 00, suffix depends on how the hour is pronounced in Turkish
    if (minute === 0) {
      const hourMod10 = hour % 10;
      if (hour === 0 || hour === 10) return "'a"; // sıfıra, ona
      if (hour === 20) return "'ye"; // yirmiye
      switch (hourMod10) {
        case 1: case 3: case 4: case 5: case 8: return "'e"; // bire, üçe, dörde, beşe, sekize
        case 2: case 7: return "'ye"; // ikiye, yediye
        case 6: return "'ya"; // altıya
        case 9: return "'a"; // dokuza
        default: return "'a";
      }
    }

    // Minute non-zero: check pronunciation of minutes (01..59)
    const minOnes = minute % 10;
    if (minOnes === 0) {
      // 10 (ona), 20 (yirmiye), 30 (otuza), 40 (kırka), 50 (elliye)
      if (minute === 20 || minute === 50) return "'ye";
      return "'a";
    }
    switch (minOnes) {
      case 1: case 3: case 4: case 5: case 8: return "'e";
      case 2: case 7: return "'ye";
      case 6: return "'ya";
      case 9: return "'a";
      default: return "'a";
    }
  }

  /**
   * Builds the automatic Stage A Focus Sentence ("Odak Cümlesi")
   * incorporating the chosen date, time, and game type.
   */
  function buildStageAPhrase(isoDate, timeStr, gameId) {
    const game = GAMES[gameId] || GAMES['super-loto'];
    const dateText = formatDateTR(isoDate);
    const normalizedTime = String(timeStr || game.defaultTime).trim().replace(':', '.');
    const suffix = getTimeDativeSuffix(normalizedTime);
    return `${dateText} tarihi saat ${normalizedTime}${suffix} ${game.name} için odaklan`;
  }

  global.ZirtBirt = global.ZirtBirt || {};
  global.ZirtBirt.GAMES = GAMES;
  global.ZirtBirt.GAME_ORDER = ['milli-piyango', 'super-loto', 'cilgin-sayisal', 'sans-topu', 'on-numara'];
  global.ZirtBirt.DEFAULT_PHRASES = DEFAULT_PHRASES;
  global.ZirtBirt.DEFAULT_HOT_COLD = DEFAULT_HOT_COLD;
  global.ZirtBirt.formatDateTR = formatDateTR;
  global.ZirtBirt.getTimeDativeSuffix = getTimeDativeSuffix;
  global.ZirtBirt.buildStageAPhrase = buildStageAPhrase;
})(typeof window !== 'undefined' ? window : globalThis);
