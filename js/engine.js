// Wardrobe Diary v2 — AI Stylist Engine, True Single-Slot Swap, Valid-Combo Gap Engine & Resale Pricer

window.WDEngine = (() => {
  const { WEATHER_MODES, OCCASION_LABELS, CONDITION_META } = window.WDData;

  function shadeHex(hex, amt) {
    const n = parseInt((hex || '#C8B294').replace('#', ''), 16);
    const r = Math.min(255, Math.max(0, (n >> 16) + amt));
    const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
    const b = Math.min(255, Math.max(0, (n & 255) + amt));
    return '#' + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1);
  }

  function hexToRgb(h) {
    const n = parseInt((h || '#888888').replace('#', ''), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function colorDist(a, b) {
    const x = hexToRgb(a), y = hexToRgb(b);
    return Math.sqrt((x.r - y.r) ** 2 + (x.g - y.g) ** 2 + (x.b - y.b) ** 2);
  }

  function isNeutralColor(hex) {
    const { r, g, b } = hexToRgb(hex);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    return (max - min) < 38 || (r > 180 && g > 165 && b > 140);
  }

  function colorsHarmonize(hexA, hexB) {
    if (isNeutralColor(hexA) || isNeutralColor(hexB)) return true;
    const d = colorDist(hexA, hexB);
    return d < 75 || d > 125; // analogous or clean contrast, avoid muddy clash
  }

  function renderGarmentVisual(item, sizeClass = 'w-14 h-14', opts = {}) {
    if (!item) return `<div class="${sizeClass} rounded-xl bg-[#f0ebe2] flex items-center justify-center text-[11px] text-[#667369]">無</div>`;
    if (item.photoUrl) {
      const fit = opts.cover ? 'object-cover' : 'object-contain';
      const frame = opts.editorial
        ? 'w-full h-full object-contain transition-transform duration-300 group-hover:scale-105'
        : `${sizeClass} rounded-xl ${fit} bg-[#f7f4ee] shrink-0 border border-[#e3ddd2]`;
      return `<img src="${item.photoUrl}" alt="${item.name || item.label || '衣物單品'}" loading="lazy" class="${frame}">`;
    }
    const c = item.color || '#C8B294', d = shadeHex(c, -26), l = shadeHex(c, 16), st = 'rgba(31,43,35,0.28)';
    let p = '';
    switch (item.silhouette) {
      case 'trench': p = `<path d="M34 18 L50 14 L66 18 L82 32 L74 62 L66 60 L69 38 L67 86 L33 86 L31 38 L34 60 L26 62 L18 32 Z" fill="${c}" stroke="${st}" stroke-width="1.5" stroke-linejoin="round"/><path d="M38 17 L50 35 L62 17" fill="${l}" stroke="${st}" stroke-width="1.2"/><rect x="32" y="51" width="36" height="5" rx="1.5" fill="${d}"/>`; break;
      case 'blazer': p = `<path d="M33 18 L50 15 L67 18 L82 32 L75 64 L66 62 L69 38 L67 78 L33 78 L31 38 L34 62 L25 64 L18 32 Z" fill="${c}" stroke="${st}" stroke-width="1.5"/><path d="M39 17 L50 42 L61 17" fill="${l}" stroke="${st}" stroke-width="1.2"/>`; break;
      case 'windbreaker': p = `<path d="M38 14 Q50 8 62 14 L67 22 L83 34 L76 62 L67 60 L69 38 L67 78 L33 78 L31 38 L33 60 L24 62 L17 34 L33 22 Z" fill="${c}" stroke="${st}" stroke-width="1.5"/><line x1="50" y1="20" x2="50" y2="78" stroke="${l}" stroke-width="1.4" stroke-dasharray="2 1"/>`; break;
      case 'cardigan': p = `<path d="M34 18 L43 18 L50 38 L57 18 L66 18 L82 32 L76 64 L67 62 L69 38 L67 78 L33 78 L31 38 L33 62 L24 64 L18 32 Z" fill="${c}" stroke="${st}" stroke-width="1.5"/><line x1="50" y1="38" x2="50" y2="78" stroke="${d}" stroke-width="1.4"/>`; break;
      case 'shirt': p = `<path d="M36 17 L50 22 L64 17 L82 30 L76 62 L67 60 L69 38 L67 80 L33 80 L31 38 L33 60 L24 62 L18 30 Z" fill="${c}" stroke="${st}" stroke-width="1.5"/><path d="M37 17 L46 27 L50 22 L54 27 L63 17" fill="${l}" stroke="${st}" stroke-width="1.2"/>`; break;
      case 'tee': p = `<path d="M36 18 Q50 26 64 18 L82 30 L75 45 L67 42 L67 80 L33 80 L33 42 L25 45 L18 30 Z" fill="${c}" stroke="${st}" stroke-width="1.5"/><path d="M38 19 Q50 29 62 19" fill="none" stroke="${d}" stroke-width="1.6"/>`; break;
      case 'trousers': p = `<path d="M32 16 L68 16 L74 86 L54 86 L50 42 L46 86 L26 86 Z" fill="${c}" stroke="${st}" stroke-width="1.5"/><rect x="32" y="16" width="36" height="6" fill="${d}" opacity="0.35"/>`; break;
      case 'jeans': p = `<path d="M33 16 L67 16 L70 86 L54 86 L50 40 L46 86 L30 86 Z" fill="${c}" stroke="${st}" stroke-width="1.5"/><line x1="50" y1="16" x2="50" y2="36" stroke="${l}" stroke-width="1.2"/>`; break;
      case 'boots': p = `<path d="M36 24 L56 24 L56 58 Q68 62 76 70 L76 78 L32 78 L32 62 Z" fill="${c}" stroke="${st}" stroke-width="1.5"/><rect x="32" y="73" width="44" height="6" rx="2" fill="${d}"/>`; break;
      default: p = `<path d="M34 34 Q50 10 66 34" fill="none" stroke="${d}" stroke-width="2.5"/><rect x="24" y="34" width="52" height="44" rx="6" fill="${c}" stroke="${st}" stroke-width="1.5"/><rect x="46" y="51" width="8" height="7" rx="1.5" fill="#b18b5e"/>`;
    }
    return `<svg viewBox="0 0 100 100" class="${sizeClass} shrink-0" aria-hidden="true">${p}</svg>`;
  }

  function formatCPW(item) {
    if (!item.price || item.price <= 0) return '資料不足（未填價）';
    if (!item.wears || item.wears <= 0) return '尚未穿著';
    return `NT$${Math.round(item.price / item.wears).toLocaleString()}`;
  }

  // Strictly scoped to active home + status === 'available'
  function getAvailablePool(wardrobe, homeId, excludeId = '') {
    return wardrobe.filter(i =>
      i.status === 'available' &&
      (!homeId || homeId === 'all' || i.homeId === homeId) &&
      i.id !== excludeId
    );
  }

  function scoreItem(item, weatherKey, occasion, stylePref, feedback, priorityBoostIds) {
    const wm = WEATHER_MODES[weatherKey] || WEATHER_MODES.cloudy_mild;
    let s = 10;
    if (wm.needWp && item.waterproof) s += 8;
    if (weatherKey === 'summer_ac' && item.breathable) s += 6;
    if (occasion === 'scooter' && item.waterproof) s += 6;
    if (item.style === stylePref) s += 5;
    if (item.favorite) s += 4;
    if ((item.wears || 0) <= 1) s += 3.5;
    if (priorityBoostIds?.includes(item.id)) s += 12;
    if (feedback?.likes?.includes(item.style)) s += 2.5;
    if (feedback?.dislikes?.includes(item.id)) s -= 10;
    return s;
  }

  function generate3RealOutfits({ wardrobe, homeId, weatherKey, occasion, stylePref, includeId = '', excludeId = '', feedback, priorityBoostIds, seed = 0 }) {
    const pool = getAvailablePool(wardrobe, homeId, excludeId);
    const byCat = cat => pool.filter(i => i.category === cat)
      .map(item => ({ item, s: scoreItem(item, weatherKey, occasion, stylePref, feedback, priorityBoostIds) }))
      .sort((a, b) => b.s - a.s)
      .map(x => x.item);

    const tops = byCat('top'), bottoms = byCat('bottom'), outers = byCat('outerwear'), accs = byCat('accessory');
    if (!tops.length || !bottoms.length) return [];

    const must = includeId ? pool.find(i => i.id === includeId) : null;
    const wm = WEATHER_MODES[weatherKey] || WEATHER_MODES.cloudy_mild;
    const titles = ['今日首選 · 平衡實穿', '活化衣櫥 · 混搭提案', '質感層次 · 場合萬用'];
    const reasons = [
      `針對「${wm.label}」與「${OCCASION_LABELS[occasion]}」，嚴選此住處目前可穿單品，兼顧機能與俐落度。`,
      `結合你常穿的核心基底並拉高衣櫥內低使用率單品曝光，降低每天重複穿同套的機率。`,
      `中性色系協調層次，進出冷氣房或早晚溫差穿脫皆宜，每件皆對應真實衣櫥 ID。`
    ];

    const out = [];
    for (let k = 0; k < 3; k++) {
      const pick = (arr, cat) => {
        if (must && must.category === cat) return must;
        if (!arr.length) return null;
        return arr[(k + seed) % arr.length];
      };
      const items = [pick(outers, 'outerwear'), pick(tops, 'top'), pick(bottoms, 'bottom'), pick(accs, 'accessory')].filter(Boolean);
      out.push({
        idx: k,
        title: titles[k],
        items,
        reason: reasons[k],
        weatherNote: wm.tip,
        confidence: items.length >= 3 ? '高（衣櫥實品）' : '中（缺少外層或配件）'
      });
    }
    return out;
  }

  // TRUE Single-Category Slot Swap (per Prompt 04: only swaps the target category, keeps all other slots intact!)
  function swapSingleSlot(outfit, category, currentItemId, wardrobe, homeId, excludeId = '') {
    const candidates = getAvailablePool(wardrobe, homeId, excludeId).filter(i => i.category === category && i.id !== currentItemId);
    if (!candidates.length) return null;
    const nextIdx = (candidates.findIndex(c => c.id === currentItemId) + 1) % candidates.length;
    const replacement = candidates[Math.max(0, nextIdx)];
    const updatedItems = outfit.items.map(it => it.id === currentItemId ? replacement : it);
    return { ...outfit, items: updatedItems, swappedNote: `已將${category}替換為「${replacement.name}」` };
  }

  // 3-Tier Visual Match Classification (owned >= 85%, similar 72-84%, gap < 72%)
  function classifyVisualMatch(detected, wardrobe) {
    let best = null, bestScore = 0;
    for (const item of wardrobe) {
      if (item.category !== detected.category) continue;
      if (item.status === 'sold') continue;
      const cSim = Math.max(0, 1 - colorDist(item.color, detected.color) / 260);
      const sBonus = item.silhouette === detected.silhouette ? 0.34 : 0.12;
      const score = Math.min(0.98, cSim * 0.66 + sBonus);
      if (score > bestScore) { bestScore = score; best = item; }
    }
    const pct = Math.round(bestScore * 100);
    if (best && pct >= 85) {
      return { tier: 'owned', pct, item: best, reason: `同品類、同輪廓且色距極近（對應 #${best.id}）` };
    }
    if (best && pct >= 72) {
      return { tier: 'similar', pct, item: best, reason: `色系或版型相近（對應 #${best.id}），建議人工確認是否需要重複購入` };
    }
    return { tier: 'gap', pct, item: null, reason: '目前衣櫥缺少此色系與版型單品，屬真實穿搭缺口' };
  }

  // Valid-Combo Wardrobe Gap Engine (NOT naive multiplication: filters by home, status, weather, color harmony)
  function calculateValidNewCombos(newGarment, wardrobe, homeId, weatherKey = 'cloudy_mild') {
    const pool = getAvailablePool(wardrobe, homeId);
    const tops = pool.filter(i => i.category === 'top');
    const bottoms = pool.filter(i => i.category === 'bottom');
    const outers = pool.filter(i => i.category === 'outerwear');

    const combos = [];
    const seen = new Set();

    const tryPush = (arr) => {
      const key = arr.map(x => x.id || x.name).sort().join('|');
      if (seen.has(key)) return;
      // Check color harmony between newGarment and every partner
      const harmonious = arr.every(p => p === newGarment || colorsHarmonize(newGarment.color, p.color));
      if (!harmonious) return;
      // Weather sanity check
      if (weatherKey === 'summer_ac' && newGarment.season === '冬季') return;
      seen.add(key);
      combos.push(arr.map(x => x.name));
    };

    if (newGarment.category === 'outerwear') {
      for (const t of tops) for (const b of bottoms) tryPush([newGarment, t, b]);
    } else if (newGarment.category === 'top') {
      for (const b of bottoms) {
        if (outers.length) for (const o of outers) tryPush([o, newGarment, b]);
        else tryPush([newGarment, b]);
      }
    } else if (newGarment.category === 'bottom') {
      for (const t of tops) {
        if (outers.length) for (const o of outers) tryPush([o, t, newGarment]);
        else tryPush([t, newGarment]);
      }
    } else {
      for (const t of tops) for (const b of bottoms) tryPush([t, b, newGarment]);
    }

    return { count: combos.length, samples: combos.slice(0, 3) };
  }

  // Smart Secondhand Resale Price Recommendation (based on original price, wears, condition)
  function suggestResalePrice(item, conditionKey = 'like_new') {
    const base = Number(item.price) > 0 ? Number(item.price) : 1200;
    const cond = CONDITION_META[conditionKey] || CONDITION_META.like_new;
    const wearDecay = Math.max(0.65, 1 - (item.wears || 0) * 0.025);
    const raw = base * cond.factor * wearDecay;
    return Math.max(150, Math.round(raw / 10) * 10);
  }

  function computeAISizing(sizeChart, { h, w, favS, favC }) {
    const tS = favS + (h - 164) * 0.08 + 0.5;
    const tC = favC + (w - 54) * 0.16 + 1.0;
    const scored = sizeChart.map(r => {
      const conf = Math.max(52, Math.min(95, Math.round(95 - Math.abs(r.s - tS) * 4.5 - Math.abs(r.c - tC) * 2.4)));
      return { ...r, conf, dS: (r.s - favS).toFixed(1), dC: (r.c - favC).toFixed(1) };
    }).sort((a, b) => b.conf - a.conf);
    return { best: scored[0], all: scored };
  }

  return {
    renderGarmentVisual, formatCPW, getAvailablePool, generate3RealOutfits,
    swapSingleSlot, classifyVisualMatch, calculateValidNewCombos,
    suggestResalePrice, computeAISizing
  };
})();
