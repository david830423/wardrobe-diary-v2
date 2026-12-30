// Wardrobe Diary v2 — Main Consumer App Controller (Multi-Home Closets + Circular Resale Shop + Live Weather)

(() => {
  const D = window.WDData;
  const W = window.WDWeather;
  const E = window.WDEngine;

  function createDefaultState() {
    const today = W.getTodayISO('Asia/Taipei');
    const [y, m] = today.split('-').map(Number);
    return {
      homes: D.DEFAULT_HOMES.map(h => ({ ...h })),
      activeHomeId: 'home_tw',
      closetHomeFilter: 'home_tw',
      wardrobe: D.CAPSULE_TEMPLATES.map(i => ({ ...i })),
      secondhand: D.SECONDHAND_SEED_LISTINGS.map(s => ({ ...s })),
      resaleCashEarned: 0,
      calendar: {},
      savedOutfits: [
        { id: 'so_1', homeId: 'home_tw', name: '台北雨天不敗通勤組', itemIds: ['c3', 'c1', 'c2', 'c6'] },
        { id: 'so_2', homeId: 'home_us', name: '加州乾燥溫差簡約風', itemIds: ['u_us1', 'u_us2', 'u_us3', 'u_us4'] }
      ],
      feedback: { likes: ['minimal'], dislikes: [], totalCount: 1 },
      weatherModeOverride: null,
      occasion: 'commute',
      stylePref: 'minimal',
      includeId: '',
      excludeId: '',
      homeSeed: 0,
      stySeed: 0,
      activeView: 'home',
      stylistSub: 'recommend',
      resaleSub: 'browse',
      closetCat: 'all',
      closetStatus: 'all',
      closetSort: 'newest',
      closetSearch: '',
      builderSlots: { outerwear: '', top: '', bottom: '', accessory: '' },
      calYear: y,
      calMonth: m - 1,
      calSelectedDate: today,
      shopPreset: 'east_trench',
      tryOnProdId: 'bf_1',
      tryOnSlider: 100,
      freeTryOnLeft: 2,
      fittingCat: 'all',
      fittingPage: 0,
      fittingAngle: 'front',
      fittingSwatch: 'orig',
      priorityBoostIds: []
    };
  }

  function hydratePhotoUrls(st) {
    if (Array.isArray(st.wardrobe)) {
      st.wardrobe.forEach(it => {
        if (!it.photoUrl && D.STUDIO_PHOTO_BY_ID[it.id]) it.photoUrl = D.STUDIO_PHOTO_BY_ID[it.id];
      });
    }
    if (Array.isArray(st.secondhand)) {
      st.secondhand.forEach(it => {
        if (!it.photoUrl && D.STUDIO_PHOTO_BY_ID[it.id]) it.photoUrl = D.STUDIO_PHOTO_BY_ID[it.id];
      });
    }
    return st;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(D.STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      return hydratePhotoUrls({ ...createDefaultState(), ...parsed });
    } catch {
      return createDefaultState();
    }
  }

  function saveState() {
    try { localStorage.setItem(D.STORAGE_KEY, JSON.stringify(state)); } catch {}
  }

  // Shared B2B Event Logger (read live by brand.html!)
  function recordB2BEvent(type, product) {
    try {
      const raw = localStorage.getItem(D.BRAND_STORAGE_KEY);
      const b2b = raw ? JSON.parse(raw) : { feed: D.DEFAULT_BRAND_FEED, campaigns: [], events: [], balance: 15000 };
      const now = new Date().toLocaleTimeString('zh-TW', { hour12: false });
      const cost = type === 'CPC_CLICK' ? (product.cpcBid || 0) : (type === 'SPONSORED_TRYON' ? (product.tryOnFee || 0) : 0);
      b2b.events = b2b.events || [];
      b2b.events.unshift({
        time: now,
        type,
        brand: product.brand,
        sku: product.sku,
        name: product.name,
        sponsored: !!product.sponsored,
        cost
      });
      if (cost > 0 && typeof b2b.balance === 'number') b2b.balance = Math.max(0, b2b.balance - cost);
      localStorage.setItem(D.BRAND_STORAGE_KEY, JSON.stringify(b2b));
    } catch {}
  }

  function getBrandFeed() {
    try {
      const raw = localStorage.getItem(D.BRAND_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.feed) && parsed.feed.length) {
          return parsed.feed.map(p => (!p.photoUrl && D.STUDIO_PHOTO_BY_ID[p.id]) ? { ...p, photoUrl: D.STUDIO_PHOTO_BY_ID[p.id] } : p);
        }
      }
    } catch {}
    return D.DEFAULT_BRAND_FEED;
  }

  let state = loadState();
  let liveWeather = null;
  let current3Outfits = [];
  let uploadedShopUrl = null;
  let uploadedShopColors = null;
  let userModelPhotoUrl = null;
  let batchDrafts = [];
  let lastShareMode = 'waste';

  function getActiveHome() {
    return state.homes.find(h => h.id === state.activeHomeId) || state.homes[0];
  }
  function getHomeById(id) {
    return state.homes.find(h => h.id === id) || state.homes[0];
  }
  function getTodayISO() {
    const h = getActiveHome();
    const city = D.CITY_CATALOG[h?.cityId] || D.CITY_CATALOG.taipei;
    return W.getTodayISO(city.tz);
  }
  function getCurrentWeatherKey() {
    return state.weatherModeOverride || liveWeather?.key || 'cloudy_mild';
  }
  function getItem(id) { return state.wardrobe.find(i => i.id === id) || null; }

  let toastTimer;
  function showToast(msg) {
    const el = document.getElementById('wd-toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3400);
    const ann = document.getElementById('live-announcer');
    ann.textContent = '';
    setTimeout(() => { ann.textContent = msg; }, 40);
  }

  // Native Dialog Light-Dismiss Fallback + Deferred Form Validation (Modern Web Guidance)
  function initDialogsAndValidation() {
    document.querySelectorAll('dialog.wd-dialog').forEach(dlg => {
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        dlg.addEventListener('click', (e) => {
          if (e.target !== dlg) return;
          const r = dlg.getBoundingClientRect();
          if (!(r.top <= e.clientY && e.clientY <= r.top + r.height && r.left <= e.clientX && e.clientX <= r.left + r.width)) dlg.close();
        });
      }
    });
    const sup = CSS.supports('selector(:user-invalid)');
    const dirty = new WeakMap();
    const sync = (el, force = false) => {
      if (!el.matches?.('input, select, textarea')) return;
      let inv = false;
      if (sup) inv = el.matches(':user-invalid');
      else if (force || dirty.get(el)?.b) {
        inv = !el.validity.valid;
        el.classList.toggle('user-invalid-fallback', inv);
        el.classList.toggle('user-valid-fallback', !inv);
      }
      el.setAttribute('aria-invalid', inv ? 'true' : 'false');
    };
    document.addEventListener('blur', e => { if (e.target.matches?.('input, select, textarea')) { dirty.set(e.target, { b: true }); sync(e.target); } }, true);
    document.addEventListener('input', e => { if (e.target.matches?.('input, select, textarea')) sync(e.target); });
    document.addEventListener('invalid', e => sync(e.target, true), true);
  }

  // =========================================================================
  // LIVE WEATHER SYNC FOR ACTIVE HOME
  // =========================================================================
  async function syncActiveHomeWeather() {
    const home = getActiveHome();
    const cityId = home?.cityId || 'taipei';
    document.getElementById('home-live-weather-pill').innerHTML = `<span>⏳ 正在取得 ${D.CITY_CATALOG[cityId]?.label || '當地'} 即時天氣…</span>`;
    liveWeather = await W.fetchCityWeather(cityId);
    state.weatherModeOverride = null;
    renderHome();
    renderStylist();
  }

  // =========================================================================
  // NAVIGATION (Desktop + Mobile Fixed 6-Tab Bottom Bar)
  // =========================================================================
  const VIEWS = ['home', 'closet', 'stylist', 'resale', 'calendar', 'insights'];
  function switchView(viewName, focusTab = false) {
    if (!VIEWS.includes(viewName)) viewName = 'home';
    state.activeView = viewName;
    VIEWS.forEach(v => {
      const sec = document.getElementById(`view-${v}`);
      if (sec) sec.hidden = v !== viewName;
    });
    document.querySelectorAll('#desktop-tablist [role="tab"], #mobile-tablist [role="tab"]').forEach(t => {
      const active = t.dataset.view === viewName;
      t.setAttribute('aria-selected', String(active));
      t.tabIndex = active ? 0 : -1;
      if (active && focusTab && t.offsetParent !== null) t.focus();
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.querySelectorAll('#desktop-tablist [role="tab"], #mobile-tablist [role="tab"]').forEach(tab => {
    tab.addEventListener('click', () => switchView(tab.dataset.view));
    tab.addEventListener('keydown', e => {
      const idx = VIEWS.indexOf(tab.dataset.view);
      if (e.key === 'ArrowRight') { e.preventDefault(); switchView(VIEWS[(idx + 1) % VIEWS.length], true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); switchView(VIEWS[(idx - 1 + VIEWS.length) % VIEWS.length], true); }
    });
  });

  // =========================================================================
  // GLOBAL MULTI-HOME SELECTOR RENDERING
  // =========================================================================
  function renderHomeSelectors() {
    const opts = state.homes.map(h => `<option value="${h.id}">${h.icon} ${h.name}</option>`).join('');
    ['global-home-select', 'add-home', 'edit-home'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = opts;
    });
    document.getElementById('global-home-select').value = state.activeHomeId;
    document.getElementById('add-home').value = state.activeHomeId;
  }

  function renderHomesManagerDialog() {
    const list = document.getElementById('homes-manage-list');
    list.innerHTML = state.homes.map(h => {
      const count = state.wardrobe.filter(i => i.homeId === h.id && i.status !== 'sold').length;
      const city = D.CITY_CATALOG[h.cityId] || D.CITY_CATALOG.taipei;
      const isActive = h.id === state.activeHomeId;
      return `
        <div class="p-3.5 rounded-2xl border flex items-center justify-between gap-3" style="background:${isActive ? '#e4ece1' : '#f7f4ee'}; border-color:${isActive ? '#263d30' : '#e3ddd2'};">
          <div class="min-w-0">
            <div class="text-sm font-bold">${h.icon} ${h.name} ${isActive ? '<span class="text-[10px] px-2 py-0.5 rounded-full bg-[#263d30] text-white ml-1">目前所在</span>' : ''}</div>
            <div class="text-[11px] text-[#667369] mt-0.5">連動天氣：${city.label} · 衣櫃共 <strong>${count}</strong> 件${h.note ? ` · ${h.note}` : ''}</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${!isActive ? `<button type="button" class="switch-home-btn btn-secondary px-2.5 py-1 text-[11px]" data-id="${h.id}">切換至此</button>` : ''}
            ${state.homes.length > 1 ? `<button type="button" class="del-home-btn text-xs text-[#b54035] px-2 py-1" data-id="${h.id}" aria-label="刪除 ${h.name}">✕</button>` : ''}
          </div>
        </div>`;
    }).join('');

    list.querySelectorAll('.switch-home-btn').forEach(b => b.addEventListener('click', () => {
      state.activeHomeId = b.dataset.id;
      state.closetHomeFilter = b.dataset.id;
      saveState();
      renderAll();
      renderHomesManagerDialog();
      syncActiveHomeWeather();
      showToast(`已切換至「${getActiveHome().icon} ${getActiveHome().name}」衣櫃與當地天氣！`);
    }));

    list.querySelectorAll('.del-home-btn').forEach(b => b.addEventListener('click', () => {
      if (state.homes.length <= 1) return;
      const targetId = b.dataset.id;
      const fallbackHome = state.homes.find(h => h.id !== targetId);
      state.wardrobe.forEach(it => { if (it.homeId === targetId) it.homeId = fallbackHome.id; });
      state.homes = state.homes.filter(h => h.id !== targetId);
      if (state.activeHomeId === targetId) state.activeHomeId = fallbackHome.id;
      if (state.closetHomeFilter === targetId) state.closetHomeFilter = fallbackHome.id;
      saveState();
      renderAll();
      renderHomesManagerDialog();
      showToast(`已刪除該住處，原有衣物已安全移轉至「${fallbackHome.name}」。`);
    }));
  }

  // =========================================================================
  // LOG OUTFIT TO CALENDAR
  // =========================================================================
  function logOutfitToDate(dateStr, itemIds, note, logStatus = 'worn') {
    const valid = itemIds.filter(id => !!getItem(id));
    if (!valid.length) { showToast('請先確認衣櫥內有可穿單品！'); return; }
    const prev = state.calendar[dateStr];
    state.calendar[dateStr] = { itemIds: valid, note, status: logStatus, homeId: state.activeHomeId };
    if (logStatus === 'worn' && (!prev || prev.status !== 'worn')) {
      valid.forEach(id => { const it = getItem(id); if (it) it.wears = (it.wears || 0) + 1; });
    }
    saveState();
    renderAll();
    showToast(logStatus === 'worn' ? `✓ 已記錄於 ${dateStr}，單品穿著次數與 CPW 已更新！` : `▦ 已預排至 ${dateStr} 穿搭日曆！`);
  }

  // =========================================================================
  // VIEW 1: HOME DASHBOARD
  // =========================================================================
  function renderHome() {
    const home = getActiveHome();
    const today = getTodayISO();
    const wKey = getCurrentWeatherKey();

    document.getElementById('home-active-location-badge').textContent = `${home.icon} ${home.name}`;
    document.getElementById('home-today-date-label').textContent = `當地日期 ${today}`;
    document.getElementById('home-occasion').value = state.occasion;

    const pill = document.getElementById('home-live-weather-pill');
    const detail = document.getElementById('home-weather-detail');
    if (liveWeather) {
      const badge = liveWeather.source === 'live' ? `即時 (${liveWeather.updatedAt})` : '示範備援';
      pill.innerHTML = `<span>${liveWeather.cityLabel} · ${liveWeather.cond} <strong>${liveWeather.temp}°C</strong></span><span class="text-[10px] opacity-80">${badge}</span>`;
      detail.textContent = `體感 ${liveWeather.feel}°C ｜ 濕度 ${liveWeather.humidity}% ｜ 降雨 ${liveWeather.rain}%`;
    }

    const outfits = E.generate3RealOutfits({
      wardrobe: state.wardrobe, homeId: state.activeHomeId, weatherKey: wKey,
      occasion: state.occasion, stylePref: state.stylePref,
      feedback: state.feedback, priorityBoostIds: state.priorityBoostIds, seed: state.homeSeed
    });
    const primary = outfits[0];
    const grid = document.getElementById('home-today-outfit');
    const reason = document.getElementById('home-today-reason');

    if (!primary) {
      grid.innerHTML = `<div class="col-span-2 p-4 rounded-2xl bg-[#f7f4ee] border border-dashed border-[#c9d2c7] text-center text-[11px] text-[#667369]">「${home.name}」目前可穿的上衣或下著不足，點選「＋ 新增衣物」或從其他家移轉衣服過來！</div>`;
      reason.textContent = 'AI 只會推薦你「目前所在家」裡狀態為「可穿」的單品。';
    } else {
      grid.innerHTML = primary.items.slice(0, 4).map(it => `
        <button type="button" class="home-item-open group rounded-2xl bg-[#f7f4ee] border border-[#e3ddd2] hover:border-[#263d30] overflow-hidden text-left transition-all" data-id="${it.id}">
          <div class="aspect-square w-full bg-[#f7f4ee] p-1.5 flex items-center justify-center overflow-hidden">
            ${E.renderGarmentVisual(it, 'w-full h-full', { editorial: true })}
          </div>
          <div class="px-2 py-1.5 bg-[#fffdf9] border-t border-[#e3ddd2]">
            <div class="text-[9px] text-[#667369] leading-none">${D.CAT_LABELS[it.category]}</div>
            <div class="text-[11px] font-bold truncate text-[#1f2b23] mt-0.5">${it.name}</div>
          </div>
        </button>`).join('');
      grid.querySelectorAll('.home-item-open').forEach(b => b.addEventListener('click', () => openDetailDialog(b.dataset.id)));
      reason.innerHTML = `<strong class="text-[#263d30]">AI 推薦：</strong>${primary.reason}`;
    }

    // KPIs & Live 4-Feature Cards (Mini Calendar + Usage Rate Donut)
    const activeItems = state.wardrobe.filter(i => i.status !== 'sold');
    const homeItems = activeItems.filter(i => i.homeId === state.activeHomeId);
    const homeAvail = homeItems.filter(i => i.status === 'available').length;
    const activeListings = state.secondhand.filter(s => s.status === 'active').length;
    const myListed = state.secondhand.filter(s => s.isOwn && s.status === 'active').length;
    const laundry = activeItems.filter(i => i.status === 'laundry' || i.status === 'dryclean').length;
    const wornDays = Object.values(state.calendar).filter(v => v.status === 'worn').length;

    const priced = activeItems.filter(i => i.price > 0);
    const val = priced.reduce((s, i) => s + Number(i.price), 0);
    const wears = priced.reduce((s, i) => s + Number(i.wears || 0), 0);
    const usedCount = activeItems.filter(i => (i.wears || 0) > 0).length;
    const usagePct = activeItems.length ? Math.round((usedCount / activeItems.length) * 100) : 0;

    // Live Radial Usage Donut on Feature Card 4
    const donutEl = document.getElementById('home-usage-donut');
    if (donutEl) {
      donutEl.style.background = `conic-gradient(#263d30 0% ${usagePct}%, #dfe5dc ${usagePct}% 100%)`;
      document.getElementById('home-usage-pct').textContent = `${usagePct}%`;
      document.getElementById('home-usage-sub').textContent = `${usedCount}/${activeItems.length} 件曾穿過 · 累計 ${activeItems.reduce((s, i) => s + (i.wears || 0), 0)} 次`;
    }

    // Live Mini Calendar Preview on Feature Card 3
    const miniCalEl = document.getElementById('home-mini-cal-preview');
    const miniMonthEl = document.getElementById('home-mini-cal-month');
    if (miniCalEl && miniMonthEl) {
      const [cy, cm, cd] = today.split('-').map(Number);
      miniMonthEl.textContent = `${cy}/${String(cm).padStart(2, '0')}`;
      const cells = [];
      for (let d = 1; d <= 21; d++) {
        const iso = `${cy}-${String(cm).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const hasLog = !!state.calendar[iso];
        const isNow = d === Math.min(21, cd);
        cells.push(`<div class="h-6 rounded-md flex items-center justify-center text-[9px] tabular-nums font-semibold" style="background:${isNow ? '#263d30' : (hasLog ? '#d7e4d4' : '#fffdf9')}; color:${isNow ? '#fffdf9' : '#263d30'}; border:1px solid ${isNow ? '#263d30' : '#e3ddd2'};">${d}</div>`);
      }
      miniCalEl.innerHTML = cells.join('');
    }

    document.querySelectorAll('.closet-count-sync').forEach(el => el.textContent = activeItems.length);
    document.querySelectorAll('.resale-count-sync').forEach(el => el.textContent = activeListings);
    document.getElementById('kpi-home-count').textContent = `${homeItems.length} 件`;
    document.getElementById('kpi-home-all').textContent = `此家可穿 ${homeAvail} 件 · 全部 ${state.homes.length} 個家共 ${activeItems.length} 件`;
    document.getElementById('kpi-resale-active').textContent = `${myListed} 件上架`;
    document.getElementById('kpi-resale-earned').textContent = `累計回血 NT$${state.resaleCashEarned.toLocaleString()}`;
    document.getElementById('kpi-avg-cpw').textContent = wears > 0 ? `NT$${Math.round(val / wears).toLocaleString()}` : '尚未累積';
    document.getElementById('kpi-calendar-days').textContent = `${wornDays} 天`;
    document.getElementById('kpi-laundry-count').textContent = `待洗／送洗 ${laundry} 件`;

    // Multi-home summary cards
    document.getElementById('home-homes-summary').innerHTML = state.homes.map(h => {
      const hItems = activeItems.filter(i => i.homeId === h.id);
      const hAvail = hItems.filter(i => i.status === 'available').length;
      const active = h.id === state.activeHomeId;
      return `
        <button type="button" class="quick-home-switch w-full text-left p-3 rounded-2xl border flex items-center justify-between gap-2 transition-colors" data-id="${h.id}" style="background:${active ? '#e4ece1' : '#f7f4ee'}; border-color:${active ? '#263d30' : '#e3ddd2'};">
          <div>
            <div class="text-xs font-bold">${h.icon} ${h.name}</div>
            <div class="text-[11px] text-[#667369]">${D.CITY_CATALOG[h.cityId]?.label || ''} · 可穿 ${hAvail} / ${hItems.length} 件</div>
          </div>
          <span class="text-[11px] font-bold text-[#263d30]">${active ? '✓ 使用中' : '切換 →'}</span>
        </button>`;
    }).join('');
    document.querySelectorAll('.quick-home-switch').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.id === state.activeHomeId) return;
      state.activeHomeId = b.dataset.id;
      state.closetHomeFilter = b.dataset.id;
      saveState(); renderAll(); syncActiveHomeWeather();
      showToast(`已切換至「${getActiveHome().icon} ${getActiveHome().name}」！`);
    }));

    // Recent calendar logs
    const recent = Object.entries(state.calendar).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 3);
    const recEl = document.getElementById('home-recent-logs');
    recEl.innerHTML = recent.length ? recent.map(([date, log]) => {
      const items = log.itemIds.map(getItem).filter(Boolean);
      const lh = getHomeById(log.homeId);
      return `
        <button type="button" class="recent-log-btn w-full text-left p-3 rounded-2xl bg-[#f7f4ee] border border-[#e3ddd2] hover:border-[#44634c] flex items-center justify-between gap-3" data-date="${date}">
          <div class="min-w-0">
            <div class="flex items-center gap-2 text-xs">
              <strong class="tabular-nums">${date}</strong>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold" style="background:${log.status === 'worn' ? '#e4ece1' : '#efe4d6'}; color:${log.status === 'worn' ? '#263d30' : '#896742'};">${log.status === 'worn' ? '已穿著' : '預排'}</span>
              <span class="text-[10px] text-[#667369]">${lh ? `${lh.icon} ${lh.name}` : ''}</span>
            </div>
            <div class="text-xs text-[#667369] truncate mt-0.5">${log.note || '日常穿搭'} · ${items.map(i => i.name).join('＋')}</div>
          </div>
          <div class="flex -space-x-2 shrink-0">${items.slice(0, 3).map(i => `<div class="w-9 h-9 rounded-full bg-[#fffdf9] border border-[#e3ddd2] overflow-hidden p-0.5">${E.renderGarmentVisual(i, 'w-full h-full')}</div>`).join('')}</div>
        </button>`;
    }).join('') : `<div class="text-xs text-[#667369] p-4 rounded-xl bg-[#f7f4ee] text-center">尚無穿搭日曆紀錄，點擊上方「採用這套穿搭」即可開始累積！</div>`;
    recEl.querySelectorAll('.recent-log-btn').forEach(b => b.addEventListener('click', () => {
      state.calSelectedDate = b.dataset.date; renderCalendar(); switchView('calendar');
    }));
  }

  // =========================================================================
  // VIEW 2: MULTI-HOME DIGITAL CLOSET (EDITORIAL STUDIO PHOTO CARDS)
  // =========================================================================
  function renderCloset() {
    const pillBar = document.getElementById('closet-home-pills');
    const allCount = state.wardrobe.filter(i => i.status !== 'sold').length;
    pillBar.innerHTML = [
      `<button type="button" class="home-filter-pill sub-pill" data-home="all" aria-pressed="${state.closetHomeFilter === 'all'}">🌍 全部的家 (${allCount})</button>`,
      ...state.homes.map(h => {
        const c = state.wardrobe.filter(i => i.homeId === h.id && i.status !== 'sold').length;
        return `<button type="button" class="home-filter-pill sub-pill" data-home="${h.id}" aria-pressed="${state.closetHomeFilter === h.id}">${h.icon} ${h.name} (${c})</button>`;
      })
    ].join('');
    pillBar.querySelectorAll('.home-filter-pill').forEach(b => b.addEventListener('click', () => {
      state.closetHomeFilter = b.dataset.home;
      renderCloset();
    }));

    document.querySelectorAll('.cat-pill').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === state.closetCat)));
    document.getElementById('closet-status-filter').value = state.closetStatus;
    document.getElementById('closet-sort').value = state.closetSort;
    document.getElementById('closet-search').value = state.closetSearch;

    let list = [...state.wardrobe];
    if (state.closetHomeFilter !== 'all') list = list.filter(i => i.homeId === state.closetHomeFilter);
    if (state.closetCat !== 'all') list = list.filter(i => i.category === state.closetCat);
    if (state.closetStatus === 'available') list = list.filter(i => i.status === 'available');
    else if (state.closetStatus === 'laundry') list = list.filter(i => i.status === 'laundry' || i.status === 'dryclean');
    else if (state.closetStatus === 'resale_flow') list = list.filter(i => ['resale', 'listed', 'sold'].includes(i.status));
    else if (state.closetStatus === 'inactive') list = list.filter(i => ['lent', 'stored'].includes(i.status));

    const q = state.closetSearch.trim().toLowerCase();
    if (q) list = list.filter(i => `${i.name} ${i.colorName || ''} ${i.fabric || ''} ${i.size || ''}`.toLowerCase().includes(q));

    if (state.closetSort === 'most_worn') list.sort((a, b) => (b.wears || 0) - (a.wears || 0));
    else if (state.closetSort === 'least_worn') list.sort((a, b) => (a.wears || 0) - (b.wears || 0));
    else if (state.closetSort === 'cpw_desc') list.sort((a, b) => ((b.price > 0 ? b.price / Math.max(1, b.wears || 0) : -1) - (a.price > 0 ? a.price / Math.max(1, a.wears || 0) : -1)));

    const grid = document.getElementById('closet-grid');
    if (!list.length) {
      grid.innerHTML = `<div class="col-span-full wd-card p-10 text-center space-y-2"><div class="text-sm font-bold">此住處或篩選條件下尚無衣物</div><p class="text-xs text-[#667369]">點擊上方「＋ 批次新增衣物」或切換至其他家查看。</p></div>`;
      return;
    }

    grid.innerHTML = list.map(item => {
      const st = D.STATUS_META[item.status] || D.STATUS_META.available;
      const hm = getHomeById(item.homeId);
      const canSell = !['listed', 'sold'].includes(item.status);
      return `
        <article class="wd-card wd-card-hover group overflow-hidden flex flex-col justify-between">
          <div>
            <!-- Editorial Studio Photo Header (Ref Image 8) -->
            <div class="garment-photo-stage p-3 border-b border-[#ece6db]">
              <button type="button" class="open-detail-btn w-full h-full flex items-center justify-center" data-id="${item.id}" aria-label="檢視 ${item.name} 詳情">
                ${E.renderGarmentVisual(item, 'w-32 h-32', { editorial: true })}
              </button>
              <span class="absolute top-2.5 left-2.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fffdf9]/90 backdrop-blur-sm border border-[#e3ddd2] text-[#263d30] max-w-[75%] truncate">
                ${hm ? `${hm.icon} ${hm.name}` : '未指定家'}
              </span>
              <button type="button" class="fav-toggle-btn absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-[#fffdf9]/90 border border-[#e3ddd2] flex items-center justify-center text-sm shadow-sm" data-id="${item.id}" style="color:${item.favorite ? '#b54035' : '#96a097'};" aria-label="收藏最愛">${item.favorite ? '♥' : '♡'}</button>
              ${item.isDemo ? `<span class="absolute bottom-2 right-2.5 text-[9px] px-1.5 py-0.5 rounded bg-[#fffdf9]/85 border border-[#e3ddd2] text-[#667369]">示範</span>` : ''}
            </div>

            <!-- Metadata Body -->
            <div class="p-3.5 space-y-1">
              <div class="flex items-center justify-between text-[10px] text-[#667369]">
                <span>${D.CAT_LABELS[item.category]} · ${item.fabric || '標準面料'}</span>
                ${item.size ? `<span class="font-semibold">${item.size}</span>` : ''}
              </div>
              <button type="button" class="open-detail-btn text-left text-sm font-bold leading-snug hover:text-[#263d30] hover:underline block line-clamp-1" data-id="${item.id}">${item.name}</button>
              <div class="tabular-nums text-[11px] text-[#667369] pt-0.5">
                已穿 <strong class="text-[#1f2b23]">${item.wears || 0}</strong> 次 · CPW <strong class="text-[#263d30]">${E.formatCPW(item)}</strong>
              </div>
            </div>
          </div>

          <!-- Action Footer -->
          <div class="px-3.5 pb-3.5 pt-2 border-t border-[#f0ebe2] flex items-center justify-between gap-1.5">
            ${canSell ? `<button type="button" class="quick-sell-btn px-2.5 py-1 rounded-full text-[10px] font-bold border border-[#dfd0bc] bg-[#efe4d6]/75 text-[#896742] hover:bg-[#efe4d6]" data-id="${item.id}">🏷️ 賣出</button>` : '<span></span>'}
            <select class="quick-status-sel rounded-full px-2.5 py-1 text-[10px] font-bold border-0 cursor-pointer" data-id="${item.id}" style="background:${st.bg}; color:${st.color};">
              ${['available', 'laundry', 'dryclean', 'lent', 'stored', 'resale', ...(item.status === 'listed' ? ['listed'] : []), ...(item.status === 'sold' ? ['sold'] : [])].map(k =>
                `<option value="${k}" ${item.status === k ? 'selected' : ''}>${D.STATUS_META[k].short}</option>`
              ).join('')}
            </select>
          </div>
        </article>`;
    }).join('');

    grid.querySelectorAll('.open-detail-btn').forEach(b => b.addEventListener('click', () => openDetailDialog(b.dataset.id)));
    grid.querySelectorAll('.quick-sell-btn').forEach(b => b.addEventListener('click', () => openSellDialog(b.dataset.id)));
    grid.querySelectorAll('.fav-toggle-btn').forEach(b => b.addEventListener('click', () => {
      const it = getItem(b.dataset.id); if (!it) return;
      it.favorite = !it.favorite; saveState(); renderAll();
    }));
    grid.querySelectorAll('.quick-status-sel').forEach(sel => sel.addEventListener('change', e => {
      const it = getItem(sel.dataset.id); if (!it) return;
      it.status = e.target.value; saveState(); renderAll();
      showToast(`已將「${it.name}」設為【${D.STATUS_META[it.status].label}】`);
    }));
  }

  function openDetailDialog(id) {
    const it = getItem(id); if (!it) return;
    renderHomeSelectors();
    document.getElementById('edit-id').value = it.id;
    document.getElementById('edit-preview').innerHTML = E.renderGarmentVisual(it, 'w-16 h-16');
    document.getElementById('edit-name').value = it.name;
    document.getElementById('edit-home').value = it.homeId || state.activeHomeId;
    document.getElementById('edit-status').value = ['listed', 'sold'].includes(it.status) ? 'available' : it.status;
    document.getElementById('edit-price').value = it.price || '';
    document.getElementById('edit-fabric').value = it.fabric || '';
    document.getElementById('edit-care').value = it.care || '';

    const dates = Object.entries(state.calendar).filter(([, l]) => l.itemIds.includes(it.id)).map(([d]) => d).sort().reverse();
    document.getElementById('edit-history-box').innerHTML = `
      <div class="font-bold text-[#263d30]">單品 ID：#${it.id} · 累計穿著 ${it.wears || 0} 次 · CPW ${E.formatCPW(it)}</div>
      <div class="text-[#667369]">日曆紀錄：${dates.length ? dates.join('、') : '尚無日曆紀錄'}</div>`;
    document.getElementById('dialog-detail').showModal();
  }

  // =========================================================================
  // VIEW 3: AI STYLIST + BUILDER + 3-PANEL FITTING ROOM + VISUAL SEARCH
  // =========================================================================
  function renderStylist(keepCurrentOutfits = false) {
    document.querySelectorAll('.stylist-sub-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sub === state.stylistSub)));
    ['recommend', 'builder', 'fitting', 'shopping'].forEach(s => {
      const el = document.getElementById(`sub-${s}`);
      if (el) el.hidden = state.stylistSub !== s;
    });

    const wKey = getCurrentWeatherKey();
    const home = getActiveHome();
    const avail = E.getAvailablePool(state.wardrobe, state.activeHomeId);
    const incSel = document.getElementById('sty-include');
    const excSel = document.getElementById('sty-exclude');
    const opts = avail.map(i => `<option value="${i.id}">${D.CAT_LABELS[i.category]} · ${i.name}</option>`).join('');
    incSel.innerHTML = `<option value="">不指定（由 AI 決定）</option>${opts}`;
    excSel.innerHTML = `<option value="">無額外排除</option>${opts}`;
    incSel.value = avail.some(i => i.id === state.includeId) ? state.includeId : '';
    excSel.value = avail.some(i => i.id === state.excludeId) ? state.excludeId : '';
    document.getElementById('sty-weather').value = wKey;
    document.getElementById('sty-occasion').value = state.occasion;
    document.getElementById('sty-style').value = state.stylePref;

    const homeTotal = state.wardrobe.filter(i => i.homeId === state.activeHomeId && i.status !== 'sold').length;
    const excluded = homeTotal - avail.length;
    document.getElementById('sty-status-hint').textContent = `目前依「${home.icon} ${home.name}」內 ${avail.length} 件可穿衣物配搭${excluded > 0 ? `（已排除 ${excluded} 件待洗／二手上架中／收納單品）` : ''}。`;

    if (!keepCurrentOutfits || !current3Outfits.length) {
      current3Outfits = E.generate3RealOutfits({
        wardrobe: state.wardrobe, homeId: state.activeHomeId, weatherKey: wKey,
        occasion: state.occasion, stylePref: state.stylePref,
        includeId: state.includeId, excludeId: state.excludeId,
        feedback: state.feedback, priorityBoostIds: state.priorityBoostIds, seed: state.stySeed
      });
    }

    const grid = document.getElementById('stylist-3-grid');
    if (!current3Outfits.length) {
      grid.innerHTML = `<div class="col-span-full wd-card p-8 text-center text-xs text-[#667369]">「${home.name}」可穿衣物不足（至少需 1 件上衣與 1 件下著），請先新增或從其他家移轉衣物。</div>`;
    } else {
      grid.innerHTML = current3Outfits.map((o, idx) => `
        <article class="wd-card p-5 flex flex-col justify-between gap-4">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#e4ece1] text-[#263d30]">方案 0${idx + 1} · ${o.title}</span>
              <div class="flex items-center gap-1">
                <button type="button" class="sty-like-btn w-7 h-7 rounded-full border border-[#e3ddd2] text-xs hover:bg-[#e4ece1]" data-idx="${idx}" title="喜歡">♡</button>
                <button type="button" class="sty-dislike-btn w-7 h-7 rounded-full border border-[#e3ddd2] text-xs hover:bg-[#faeae8]" data-idx="${idx}" title="不喜歡">✕</button>
              </div>
            </div>
            <div class="space-y-2">
              ${o.items.map(it => `
                <div class="p-2 rounded-xl bg-[#f7f4ee] border border-[#e3ddd2] flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    ${E.renderGarmentVisual(it, 'w-11 h-11')}
                    <div class="min-w-0">
                      <div class="text-[10px] text-[#667369]">${D.CAT_LABELS[it.category]} · #${it.id}</div>
                      <div class="text-xs font-bold truncate">${it.name}</div>
                    </div>
                  </div>
                  <button type="button" class="sty-swap-btn px-2 py-1 rounded-lg text-[11px] font-semibold text-[#44634c] hover:bg-[#e4ece1] shrink-0" data-idx="${idx}" data-cat="${it.category}" data-id="${it.id}">↻ 單件換</button>
                </div>`).join('')}
            </div>
            <div class="text-xs text-[#586258] bg-[#fffdf9] border border-[#e3ddd2] rounded-xl p-3 leading-relaxed">
              <div><strong class="text-[#263d30]">推薦理由：</strong>${o.reason}</div>
              <div class="text-[11px] text-[#667369] mt-1">天氣適配：${o.weatherNote} · 信心：${o.confidence}</div>
            </div>
          </div>
          <div class="flex items-center gap-2 pt-2 border-t border-[#e3ddd2]">
            <button type="button" class="sty-wear-btn btn-primary flex-1 py-2 text-xs" data-idx="${idx}">✓ 今天穿這套</button>
            <button type="button" class="sty-save-btn btn-secondary px-3 py-2 text-xs" data-idx="${idx}">★ 收藏</button>
          </div>
        </article>`).join('');

      grid.querySelectorAll('.sty-swap-btn').forEach(b => b.addEventListener('click', () => {
        const idx = Number(b.dataset.idx);
        const swapped = E.swapSingleSlot(current3Outfits[idx], b.dataset.cat, b.dataset.id, state.wardrobe, state.activeHomeId, state.excludeId);
        if (!swapped) { showToast(`此住處沒有其他可穿的${D.CAT_LABELS[b.dataset.cat]}可替換。`); return; }
        current3Outfits[idx] = swapped;
        renderStylist(true);
        showToast(`✓ 已僅替換方案 0${idx + 1} 的${D.CAT_LABELS[b.dataset.cat]}（其餘單品維持不變）！`);
      }));
      grid.querySelectorAll('.sty-like-btn').forEach(b => b.addEventListener('click', () => {
        state.feedback.likes.push(state.stylePref); state.feedback.totalCount += 1; saveState(); renderInsights();
        showToast('♥ 已記錄風格偏好，後續排序將優先參考！');
      }));
      grid.querySelectorAll('.sty-dislike-btn').forEach(b => b.addEventListener('click', () => {
        const o = current3Outfits[Number(b.dataset.idx)];
        if (o?.items[0]) state.feedback.dislikes.push(o.items[0].id);
        state.feedback.totalCount += 1; state.stySeed += 1; saveState(); renderStylist(false);
        showToast('已記錄不喜歡回饋並重新調整推薦！');
      }));
      grid.querySelectorAll('.sty-wear-btn').forEach(b => b.addEventListener('click', () => {
        const o = current3Outfits[Number(b.dataset.idx)];
        if (o) logOutfitToDate(getTodayISO(), o.items.map(i => i.id), `${D.OCCASION_LABELS[state.occasion]} · ${o.title}`, 'worn');
      }));
      grid.querySelectorAll('.sty-save-btn').forEach(b => b.addEventListener('click', () => {
        const o = current3Outfits[Number(b.dataset.idx)]; if (!o) return;
        state.savedOutfits.unshift({ id: 'so_' + Date.now(), homeId: state.activeHomeId, name: `${D.OCCASION_LABELS[state.occasion]} · ${o.title}`, itemIds: o.items.map(i => i.id) });
        saveState(); renderBuilder(); showToast('★ 已收藏這套搭配！');
      }));
    }

    renderBuilder();
    renderFittingRoom();
    renderShoppingHelper();
  }

  function renderBuilder() {
    const cats = ['outerwear', 'top', 'bottom', 'accessory'];
    document.getElementById('builder-date').value = document.getElementById('builder-date').value || getTodayISO();
    const slotsEl = document.getElementById('builder-slots');
    slotsEl.innerHTML = cats.map(cat => {
      const avail = E.getAvailablePool(state.wardrobe, state.activeHomeId).filter(i => i.category === cat);
      const curItem = avail.find(i => i.id === state.builderSlots[cat]) || avail[0] || null;
      state.builderSlots[cat] = curItem ? curItem.id : '';
      return `
        <div class="p-3 rounded-2xl bg-[#f7f4ee] border border-[#e3ddd2] flex flex-col items-center gap-2 text-center">
          <span class="text-[11px] font-bold text-[#44634c]">${D.CAT_LABELS[cat]}</span>
          ${E.renderGarmentVisual(curItem, 'w-20 h-20')}
          <select class="builder-sel wd-input !py-1 !px-2 text-[11px]" data-cat="${cat}">
            <option value="">（不搭）</option>
            ${avail.map(i => `<option value="${i.id}" ${curItem && curItem.id === i.id ? 'selected' : ''}>${i.name}</option>`).join('')}
          </select>
        </div>`;
    }).join('');
    slotsEl.querySelectorAll('.builder-sel').forEach(sel => sel.addEventListener('change', () => {
      state.builderSlots[sel.dataset.cat] = sel.value; saveState(); renderBuilder();
    }));

    document.getElementById('saved-outfits-count').textContent = state.savedOutfits.length;
    const listEl = document.getElementById('saved-outfits-list');
    listEl.innerHTML = state.savedOutfits.length ? state.savedOutfits.map(so => {
      const items = so.itemIds.map(getItem).filter(Boolean);
      const hm = getHomeById(so.homeId);
      return `
        <div class="p-3 rounded-2xl bg-[#f7f4ee] border border-[#e3ddd2] space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div><strong class="text-xs">${so.name}</strong> <span class="text-[10px] text-[#667369]">${hm ? hm.icon : ''}</span></div>
            <button type="button" class="del-saved-btn text-xs text-[#667369] hover:text-[#b54035]" data-id="${so.id}">✕</button>
          </div>
          <div class="flex flex-wrap gap-1.5 text-[11px] text-[#586258]">${items.map(i => `<span class="px-2 py-0.5 rounded-full bg-[#fffdf9] border border-[#e3ddd2]">${i.name}</span>`).join('')}</div>
          <div class="flex gap-2 pt-1">
            <button type="button" class="wear-saved-btn btn-primary px-3 py-1 text-[11px]" data-id="${so.id}">✓ 今天穿這套</button>
            <button type="button" class="plan-saved-btn btn-secondary px-3 py-1 text-[11px]" data-id="${so.id}">▦ 排入日曆</button>
          </div>
        </div>`;
    }).join('') : `<div class="text-xs text-[#667369] text-center py-6">尚無收藏組合</div>`;
    listEl.querySelectorAll('.del-saved-btn').forEach(b => b.addEventListener('click', () => { state.savedOutfits = state.savedOutfits.filter(x => x.id !== b.dataset.id); saveState(); renderBuilder(); }));
    listEl.querySelectorAll('.wear-saved-btn').forEach(b => b.addEventListener('click', () => { const so = state.savedOutfits.find(x => x.id === b.dataset.id); if (so) logOutfitToDate(getTodayISO(), so.itemIds, so.name, 'worn'); }));
    listEl.querySelectorAll('.plan-saved-btn').forEach(b => b.addEventListener('click', () => { const so = state.savedOutfits.find(x => x.id === b.dataset.id); const d = document.getElementById('builder-date').value || getTodayISO(); if (so) logOutfitToDate(d, so.itemIds, `預排：${so.name}`, d > getTodayISO() ? 'planned' : 'worn'); }));
  }

  // -------------------------------------------------------------------------
  // SUB C: 3-PANEL INTERACTIVE VIRTUAL FITTING STUDIO (Ref Images 3, 4, 5, 10, 11)
  // -------------------------------------------------------------------------
  function inferTryOnKey(item) {
    if (item.tryOnImageKey && D.IMG_ASSETS[item.tryOnImageKey]) return item.tryOnImageKey;
    if (item.silhouette === 'trench' || item.silhouette === 'windbreaker') return 'tryon_trench';
    if (item.silhouette === 'cardigan') return 'tryon_knit';
    if (item.silhouette === 'blazer') return 'tryon_blazer';
    return 'tryon_base';
  }

  const DEFAULT_SIZE_CHART = [
    { size: 'S', s: 39.5, c: 50, l: 68 },
    { size: 'M', s: 42, c: 54, l: 72 },
    { size: 'L', s: 44.5, c: 58, l: 76 }
  ];

  function getFittingCatalog() {
    const brandItems = getBrandFeed().map(p => ({
      ...p,
      source: 'brand',
      sourceLabel: p.tryOnSponsored ? '✨ 贊助免費' : '品牌單品',
      displayPrice: `NT$${p.price.toLocaleString()}`,
      tryOnImageKey: inferTryOnKey(p),
      sizeChart: p.sizeChart || DEFAULT_SIZE_CHART
    }));

    const resaleItems = state.secondhand.filter(s => s.status === 'active').map(s => ({
      ...s,
      source: 'resale',
      brand: s.seller,
      sourceLabel: '♻️ 二手認證',
      displayPrice: `NT$${s.askPrice.toLocaleString()}`,
      tryOnSponsored: true,
      tryOnImageKey: inferTryOnKey(s),
      sizeChart: DEFAULT_SIZE_CHART
    }));

    const closetItems = E.getAvailablePool(state.wardrobe, state.activeHomeId).slice(0, 8).map(c => ({
      ...c,
      source: 'closet',
      brand: `${getActiveHome().icon} 我的衣櫃`,
      sourceLabel: '🧥 衣櫃實品',
      displayPrice: c.price ? `CPW ${E.formatCPW(c)}` : '已擁有',
      tryOnSponsored: true,
      tryOnImageKey: inferTryOnKey(c),
      sizeChart: DEFAULT_SIZE_CHART
    }));

    return [...brandItems, ...resaleItems, ...closetItems];
  }

  function renderFittingRoom() {
    const catalog = getFittingCatalog();
    let activeItem = catalog.find(x => x.id === state.tryOnProdId) || catalog[0];
    if (!activeItem) return;
    state.tryOnProdId = activeItem.id;

    // Filter picker list by source tab
    document.querySelectorAll('.fitting-cat-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fcat === state.fittingCat)));
    const filtered = state.fittingCat === 'all' ? catalog : catalog.filter(x => x.source === state.fittingCat);
    const pageSize = 6;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    if (state.fittingPage >= totalPages) state.fittingPage = 0;
    const pageItems = filtered.slice(state.fittingPage * pageSize, (state.fittingPage + 1) * pageSize);

    document.getElementById('fitting-page-indicator').textContent = `${state.fittingPage + 1}/${totalPages}`;
    document.getElementById('tryon-quota-badge').textContent = `非合作免費配額 ${state.freeTryOnLeft}/2 · 贊助＆自有無限`;

    // 1. LEFT PANEL: CURRENT LOOK (Active Piece + Real Matching Closet Base Layers)
    const avail = E.getAvailablePool(state.wardrobe, state.activeHomeId);
    const baseTop = avail.find(i => i.category === 'top' && i.id !== activeItem.id);
    const baseBottom = avail.find(i => i.category === 'bottom' && i.id !== activeItem.id);
    const lookLayers = [
      { role: '試穿主角', item: activeItem, highlight: true },
      ...(activeItem.category !== 'top' && baseTop ? [{ role: '衣櫃內搭', item: baseTop, highlight: false }] : []),
      ...(activeItem.category !== 'bottom' && baseBottom ? [{ role: '衣櫃下著', item: baseBottom, highlight: false }] : [])
    ];

    document.getElementById('fitting-look-source').textContent = activeItem.sourceLabel;
    document.getElementById('fitting-current-look').innerHTML = lookLayers.map(layer => `
      <div class="p-2.5 rounded-2xl border flex items-center gap-2.5" style="background:${layer.highlight ? '#e4ece1' : '#f7f4ee'}; border-color:${layer.highlight ? '#263d30' : '#e3ddd2'};">
        ${E.renderGarmentVisual(layer.item, 'w-12 h-12')}
        <div class="min-w-0 flex-1">
          <div class="text-[10px] font-bold" style="color:${layer.highlight ? '#263d30' : '#667369'};">${layer.role} · ${D.CAT_LABELS[layer.item.category] || '單品'}</div>
          <div class="text-xs font-bold truncate text-[#1f2b23]">${layer.item.name}</div>
          <div class="text-[10px] text-[#586258] truncate">${layer.item.fabric || '精選布料'} · ${layer.highlight ? activeItem.displayPrice : `已穿 ${layer.item.wears || 0} 次`}</div>
        </div>
      </div>`).join('');

    // Swatches (Ref Image 3)
    const activeSwatch = D.FITTING_SWATCHES.find(sw => sw.id === state.fittingSwatch) || D.FITTING_SWATCHES[0];
    document.getElementById('fitting-swatch-label').textContent = activeSwatch.label;
    document.getElementById('fitting-fabric-note').textContent = `材質參考：${activeItem.fabric || '防潑水機能斜紋布'}｜色調濾鏡：${activeSwatch.fabricHint}`;
    const swEl = document.getElementById('fitting-swatches');
    swEl.innerHTML = D.FITTING_SWATCHES.map(sw => `
      <button type="button" class="swatch-dot" data-sw="${sw.id}" aria-pressed="${sw.id === activeSwatch.id}" title="${sw.label}" aria-label="切換色調：${sw.label}" style="background:${sw.hex};"></button>
    `).join('');
    swEl.querySelectorAll('.swatch-dot').forEach(b => b.addEventListener('click', () => {
      state.fittingSwatch = b.dataset.sw;
      renderFittingRoom();
    }));

    // AI Flat-Lay Sizing
    const sz = E.computeAISizing(activeItem.sizeChart || DEFAULT_SIZE_CHART, {
      h: Number(document.getElementById('sz-h').value) || 164,
      w: Number(document.getElementById('sz-w').value) || 54,
      favS: Number(document.getElementById('sz-s').value) || 41,
      favC: Number(document.getElementById('sz-c').value) || 52
    });
    document.getElementById('sizing-result').innerHTML = `
      <div class="flex items-center justify-between gap-1">
        <strong class="text-xs text-[#263d30]">推薦尺碼：${sz.best.size} 碼</strong>
        <span class="px-2 py-0.5 rounded-full bg-[#263d30] text-white text-[10px] font-bold tabular-nums">${sz.best.conf}% 信心</span>
      </div>
      <div class="text-[#4f5c52] leading-snug">肩寬 ${sz.best.s}cm（差 ${sz.best.dS}cm）· 胸寬 ${sz.best.c}cm（差 ${sz.best.dC}cm）</div>`;

    // 2. CENTER PANEL: FULL-BODY STUDIO STAGE + 4-ANGLE BAR (Ref Images 4 & 10)
    const activeAngle = D.FITTING_ANGLES.find(a => a.id === state.fittingAngle) || D.FITTING_ANGLES[0];
    const pct = state.tryOnSlider;
    document.getElementById('tryon-slider').value = pct;
    document.getElementById('tryon-slider-val').textContent = pct === 100 ? '100% 試穿示意' : (pct === 0 ? '原穿搭' : `對比 ${pct}%`);
    document.getElementById('fitting-stage-badge').textContent = `${activeAngle.deg} ${activeAngle.label}${userModelPhotoUrl ? ' · 自訂照片' : ''}`;
    document.getElementById('fitting-angle-note').textContent = activeAngle.note;
    document.getElementById('btn-tryon-reset-model').classList.toggle('hidden', !userModelPhotoUrl);

    const baseSrc = userModelPhotoUrl || D.IMG_ASSETS.tryon_base;
    const tryOnSrc = D.IMG_ASSETS[activeItem.tryOnImageKey] || D.IMG_ASSETS.tryon_trench;
    document.getElementById('tryon-stage').innerHTML = `
      <img src="${baseSrc}" alt="試穿前原穿搭" class="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-300" style="transform:${activeAngle.transform};">
      <img src="${tryOnSrc}" alt="${activeItem.name} 試穿預覽" class="absolute inset-0 w-full h-full object-cover object-top transition-all duration-300" style="clip-path: inset(0 ${100 - pct}% 0 0); transform:${activeAngle.transform}; filter:${activeSwatch.filter};">
      ${pct > 0 && pct < 100 ? `<div class="absolute inset-y-0 w-0.5 bg-white shadow-lg" style="left:${pct}%;"></div>` : ''}`;

    const angEl = document.getElementById('fitting-angles');
    angEl.innerHTML = D.FITTING_ANGLES.map(a => `
      <button type="button" class="angle-btn sub-pill !rounded-xl !py-1.5 !px-2 text-center !text-[11px]" data-angle="${a.id}" aria-pressed="${a.id === activeAngle.id}">
        <span class="font-bold">${a.deg}</span> <span class="hidden sm:inline">${a.label.slice(0, 2)}</span>
      </button>`).join('');
    angEl.querySelectorAll('.angle-btn').forEach(b => b.addEventListener('click', () => {
      state.fittingAngle = b.dataset.angle;
      renderFittingRoom();
    }));

    const actionBtn = document.getElementById('btn-fitting-action');
    if (activeItem.source === 'brand') actionBtn.textContent = '官網查看 / 記錄歸因 ↗';
    else if (activeItem.source === 'resale') actionBtn.textContent = '🛍️ 去二手店入手';
    else actionBtn.textContent = '🧥 查看衣櫃詳情';

    // 3. RIGHT PANEL: INTERACTIVE GARMENT PICKER TILES (Ref Images 5, 10, 11)
    const pickerGrid = document.getElementById('fitting-picker-grid');
    pickerGrid.innerHTML = pageItems.length ? pageItems.map(item => {
      const selected = item.id === activeItem.id;
      return `
        <button type="button" class="fitting-tile group p-2 text-left flex flex-col justify-between gap-1.5" data-id="${item.id}" aria-selected="${selected}">
          <div class="relative aspect-square w-full rounded-xl bg-[#f7f4ee] overflow-hidden flex items-center justify-center p-1.5">
            ${E.renderGarmentVisual(item, 'w-full h-full', { editorial: true })}
            <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#fffdf9]/90 border border-[#e3ddd2] text-[#263d30]">${item.sourceLabel}</span>
            ${selected ? `<span class="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full bg-[#263d30] text-white text-[10px] flex items-center justify-center font-bold">✓</span>` : ''}
          </div>
          <div class="px-0.5">
            <div class="text-[11px] font-bold text-[#1f2b23] truncate">${item.name}</div>
            <div class="text-[10px] text-[#667369] truncate tabular-nums">${item.displayPrice}</div>
          </div>
        </button>`;
    }).join('') : `<div class="col-span-2 p-6 text-center text-xs text-[#667369] rounded-2xl bg-[#f7f4ee]">此分類目前無可試穿單品</div>`;

    pickerGrid.querySelectorAll('.fitting-tile').forEach(btn => btn.addEventListener('click', () => {
      const picked = catalog.find(x => x.id === btn.dataset.id);
      if (!picked) return;
      if (picked.source === 'brand' && !picked.tryOnSponsored && picked.id !== state.tryOnProdId) {
        if (state.freeTryOnLeft <= 0) {
          showToast('本月非合作單品免費 2 次試穿已用完，請試穿「✨ 贊助免費」、二手好物或你的衣櫃實品！');
          return;
        }
        state.freeTryOnLeft -= 1;
      } else if (picked.source === 'brand' && picked.tryOnSponsored) {
        recordB2BEvent('SPONSORED_TRYON', picked);
      }
      state.tryOnProdId = picked.id;
      state.tryOnSlider = 100;
      saveState();
      renderFittingRoom();
      showToast(picked.source === 'brand' && picked.tryOnSponsored
        ? `✨ 已換穿「${picked.name}」（品牌贊助免費，歸因事件已同步）`
        : `✨ 已換穿「${picked.name}」`);
    }));
  }

  function renderShoppingHelper() {
    const preset = D.SHOP_PRESETS[state.shopPreset];
    document.querySelectorAll('.preset-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.preset === state.shopPreset && !uploadedShopUrl)));

    let saved = 0;
    const rows = preset.garments.map((g, idx) => {
      const checkColor = (uploadedShopColors && uploadedShopColors[idx]) ? uploadedShopColors[idx] : g.color;
      const match = E.classifyVisualMatch({ ...g, color: checkColor }, state.wardrobe);
      if (match.tier === 'owned') saved += (match.item.price || 1200);
      const validCombos = match.tier === 'gap' ? E.calculateValidNewCombos(g, state.wardrobe, state.activeHomeId, getCurrentWeatherKey()) : null;
      return { g, match, validCombos };
    });

    const vp = document.getElementById('shop-viewport');
    const imgSrc = uploadedShopUrl || D.IMG_ASSETS[preset.imageKey];
    const boxes = uploadedShopUrl
      ? `<div class="absolute inset-6 border-2 border-dashed border-[#263d30] rounded-xl pointer-events-none"></div>`
      : rows.map(({ g, match }) => {
          const col = match.tier === 'owned' ? '#263d30' : (match.tier === 'similar' ? '#465c70' : '#9a7448');
          const lbl = match.tier === 'owned' ? '✓ 已擁有' : (match.tier === 'similar' ? '? 可能相似' : '★ 缺件');
          return `<div class="absolute rounded-lg border-2 pointer-events-none" style="left:${g.box.left}%;top:${g.box.top}%;width:${g.box.width}%;height:${g.box.height}%;border-color:${col};border-style:${match.tier === 'gap' ? 'solid' : 'dashed'};"><span class="absolute -top-5 left-0 px-1.5 py-0.5 rounded text-[10px] font-bold text-white whitespace-nowrap" style="background:${col};">${lbl} ${g.label.slice(0, 5)}</span></div>`;
        }).join('');
    vp.innerHTML = `<img src="${imgSrc}" alt="${preset.title}" class="w-full h-full object-cover object-top">${boxes}`;

    document.getElementById('shop-savings-badge').textContent = saved > 0 ? `已攔截重複，估省 NT$${saved.toLocaleString()}` : '未偵測重複單品';
    document.getElementById('shop-breakdown').innerHTML = rows.map(({ g, match, validCombos }) => {
      if (match.tier === 'owned') {
        const hm = getHomeById(match.item.homeId);
        return `<div class="p-3 rounded-2xl bg-[#e4ece1]/75 border border-[#c8d6c4] flex items-center gap-3">${E.renderGarmentVisual(g, 'w-12 h-12')}<div class="text-xs"><div class="font-bold text-[#263d30]">✓ 已擁有 (${match.pct}%)：${g.label}</div><div class="text-[#586258] mt-0.5">對應衣櫥：<strong>${match.item.name}</strong>（#${match.item.id} · ${hm?.icon || ''} ${hm?.name || ''}）— 不建議重複購買。</div></div></div>`;
      }
      if (match.tier === 'similar') {
        return `<div class="p-3 rounded-2xl bg-[#e8edf1]/75 border border-[#cbd6de] flex items-center gap-3">${E.renderGarmentVisual(g, 'w-12 h-12')}<div class="text-xs"><div class="font-bold text-[#465c70]">? 可能相似 (${match.pct}% · 建議確認)：${g.label}</div><div class="text-[#586258] mt-0.5">${match.reason}</div></div></div>`;
      }
      return `<div class="p-3 rounded-2xl bg-[#efe4d6]/70 border border-[#dfd0bc] flex items-center gap-3">${E.renderGarmentVisual(g, 'w-12 h-12')}<div class="text-xs"><div class="font-bold text-[#896742]">★ 真正缺件：${g.label}</div><div class="text-[#586258] mt-0.5">排除天氣與色系衝突後，估算可與目前家衣櫃新增 <strong>+${validCombos.count} 套有效搭配</strong>${validCombos.samples[0] ? `（例：${validCombos.samples[0].join('＋')}）` : ''}。</div></div></div>`;
    }).join('');

    // 70/30 Brand Feed (Quality Score >= 0.75, max 1 Sponsored)
    const feed = getBrandFeed().filter(p => p.styleGroup === preset.styleGroup && p.qualityScore >= 0.75);
    let sponUsed = false;
    const curated = feed.filter(p => {
      if (p.sponsored) { if (sponUsed) return false; sponUsed = true; return true; }
      return true;
    });

    const bfEl = document.getElementById('shop-brand-feed');
    bfEl.innerHTML = curated.map(p => `
      <div class="p-3 rounded-2xl bg-[#fffdf9] border border-[#e3ddd2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          ${E.renderGarmentVisual(p, 'w-14 h-14')}
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
              ${p.sponsored ? `<span class="px-2 py-0.5 rounded-full font-bold bg-[#efe4d6] text-[#896742]">合作贊助</span>` : `<span class="px-2 py-0.5 rounded-full bg-[#f0ebe2] text-[#667369]">自然推薦</span>`}
              <span class="text-[#667369]">${p.brand}</span>
              <span class="font-bold text-[#263d30] tabular-nums">相容分 ${p.qualityScore.toFixed(2)}</span>
            </div>
            <div class="text-xs font-bold truncate mt-0.5">${p.name} · NT$${p.price.toLocaleString()}</div>
            <div class="text-[11px] text-[#667369]">${p.weatherFit}</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" class="bf-tryon-btn btn-primary px-3 py-1.5 text-[11px]" data-id="${p.id}">${p.tryOnSponsored ? '✨ 進試衣間免費穿' : '✨ 進試衣間試穿'}</button>
          <button type="button" class="bf-click-btn btn-secondary px-2.5 py-1.5 text-[11px]" data-id="${p.id}">官網 ↗</button>
        </div>
      </div>`).join('');

    bfEl.querySelectorAll('.bf-tryon-btn').forEach(b => b.addEventListener('click', () => {
      const p = curated.find(x => x.id === b.dataset.id); if (!p) return;
      if (!p.tryOnSponsored) {
        if (state.freeTryOnLeft <= 0) { showToast('本月非合作商品免費 2 次配額已用完，可試穿「合作贊助免費」商品！'); return; }
        state.freeTryOnLeft -= 1;
      } else {
        recordB2BEvent('SPONSORED_TRYON', p);
      }
      state.tryOnProdId = p.id; state.tryOnSlider = 100; state.stylistSub = 'fitting'; state.fittingCat = 'brand'; state.fittingPage = 0;
      saveState(); renderStylist(true);
      showToast(p.tryOnSponsored ? `✨ 已帶入虛擬試衣間（${p.brand} 贊助免費，事件已同步）！` : `✨ 已帶入虛擬試衣間，本月剩餘免費配額 ${state.freeTryOnLeft} 次。`);
    }));
    bfEl.querySelectorAll('.bf-click-btn').forEach(b => b.addEventListener('click', () => {
      const p = curated.find(x => x.id === b.dataset.id); if (!p) return;
      recordB2BEvent('CPC_CLICK', p);
      showToast(`已記錄可歸因 UTM 點擊（${p.brand}），可於「品牌合作中心」查看即時歸因！`);
    }));
  }

  // =========================================================================
  // VIEW 4: SECONDHAND CIRCULAR SHOP (STUDIO PHOTO EDITION)
  // =========================================================================
  function openSellDialog(itemId) {
    const it = getItem(itemId); if (!it) return;
    const hm = getHomeById(it.homeId);
    document.getElementById('sell-item-id').value = it.id;
    document.getElementById('sell-item-preview').innerHTML = `
      ${E.renderGarmentVisual(it, 'w-14 h-14')}
      <div class="min-w-0">
        <div class="font-bold text-sm truncate">${it.name}</div>
        <div class="text-[11px] text-[#667369]">${hm ? `${hm.icon} ${hm.name}` : ''} · 認證已穿 ${it.wears || 0} 次 · 原購入 ${it.price ? `NT$${it.price.toLocaleString()}` : '未填'}</div>
      </div>`;
    const condSel = document.getElementById('sell-condition');
    const updateSuggested = () => {
      const sug = E.suggestResalePrice(it, condSel.value);
      document.getElementById('sell-price').value = sug;
      document.getElementById('sell-ai-price-hint').textContent = `💡 AI 建議定價：NT$${sug.toLocaleString()}（依據原價與認證穿著 ${it.wears || 0} 次估算，可自由調整）`;
    };
    condSel.onchange = updateSuggested;
    updateSuggested();
    document.getElementById('sell-note').value = `衣櫥日記實穿紀錄 ${it.wears || 0} 次，保養良好，割愛給適合它的下個主人。`;
    document.getElementById('dialog-sell').showModal();
  }

  function renderResale() {
    document.querySelectorAll('.resale-sub-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sub === state.resaleSub)));
    document.getElementById('resale-browse').hidden = state.resaleSub !== 'browse';
    document.getElementById('resale-mine').hidden = state.resaleSub !== 'mine';

    const myActive = state.secondhand.filter(s => s.isOwn && s.status === 'active');
    const readyCandidates = state.wardrobe.filter(i => (i.status === 'resale' || ((i.wears || 0) <= 1 && i.status === 'available')) && !['listed', 'sold'].includes(i.status));
    document.getElementById('my-listings-count').textContent = myActive.length;
    document.getElementById('resale-stat-earned').textContent = `NT$${state.resaleCashEarned.toLocaleString()}`;
    document.getElementById('resale-stat-listed').textContent = `${myActive.length} 件`;
    document.getElementById('resale-stat-ready').textContent = `${readyCandidates.length} 件`;

    const q = document.getElementById('resale-search').value.trim().toLowerCase();
    const reg = document.getElementById('resale-region').value;
    const cat = document.getElementById('resale-cat').value;
    const sort = document.getElementById('resale-sort').value;

    let items = state.secondhand.filter(s => s.status === 'active');
    if (reg !== 'all') items = items.filter(s => s.region === reg);
    if (cat !== 'all') items = items.filter(s => s.category === cat);
    if (q) items = items.filter(s => `${s.name} ${s.seller} ${s.fabric || ''} ${s.note || ''}`.toLowerCase().includes(q));

    const enriched = items.map(s => {
      const match = s.isOwn ? { tier: 'own' } : E.classifyVisualMatch(s, state.wardrobe);
      const combos = s.isOwn ? { count: 0 } : E.calculateValidNewCombos(s, state.wardrobe, state.activeHomeId, getCurrentWeatherKey());
      return { s, match, combos };
    });

    if (sort === 'price_asc') enriched.sort((a, b) => a.s.askPrice - b.s.askPrice);
    else if (sort === 'price_desc') enriched.sort((a, b) => b.s.askPrice - a.s.askPrice);
    else enriched.sort((a, b) => (b.combos.count - a.combos.count));

    const grid = document.getElementById('resale-browse-grid');
    grid.innerHTML = enriched.length ? enriched.map(({ s, match, combos }) => {
      const condLbl = D.CONDITION_META[s.condition]?.label || '九成新';
      const discount = s.originalPrice > s.askPrice ? Math.round((s.askPrice / s.originalPrice) * 100) : null;
      let compatBadge = '';
      if (s.isOwn) compatBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#263d30] text-white">我的上架單品</span>`;
      else if (match.tier === 'owned') compatBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#faeae8] text-[#b54035]">⚠️ 你衣櫥已有相似款 (${match.pct}%)</span>`;
      else compatBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#e4ece1] text-[#263d30]">★ 缺件補齊 · 可新配 +${combos.count} 套</span>`;

      return `
        <article class="wd-card wd-card-hover group overflow-hidden flex flex-col justify-between">
          <div>
            <!-- Editorial Studio Photo Header -->
            <div class="garment-photo-stage-wide p-3 border-b border-[#ece6db]">
              ${E.renderGarmentVisual(s, 'w-32 h-32', { editorial: true })}
              <span class="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#fffdf9]/90 backdrop-blur-sm border border-[#e3ddd2] text-[10px] text-[#263d30] font-bold">${s.homeLabel}</span>
              <span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#fffdf9]/90 border border-[#e3ddd2] text-[10px] font-semibold" style="color:${s.isDemo ? '#667369' : '#263d30'};">${s.isDemo ? '示範二手品' : '你的實品'}</span>
              <div class="absolute bottom-2.5 left-2.5">${compatBadge}</div>
            </div>

            <div class="p-4 space-y-2">
              <div>
                <h3 class="text-sm font-bold leading-snug text-[#1f2b23]">${s.name}</h3>
                <div class="text-[11px] text-[#667369] mt-0.5">${s.seller} · 尺寸 ${s.size || 'M'}</div>
              </div>
              <div class="flex flex-wrap gap-1.5 text-[10px]">
                <span class="px-2 py-0.5 rounded-full bg-[#f7f4ee] border border-[#e3ddd2]">${condLbl}</span>
                <span class="px-2 py-0.5 rounded-full bg-[#e4ece1]/70 text-[#263d30] font-semibold">認證穿著 ${s.wears || 0} 次</span>
              </div>
              <p class="text-[11px] text-[#586258] line-clamp-2 leading-relaxed">${s.note || ''}</p>
            </div>
          </div>

          <div class="px-4 pb-4 pt-3 border-t border-[#f0ebe2] flex items-center justify-between gap-2">
            <div class="tabular-nums">
              <strong class="text-base text-[#263d30]">NT$${s.askPrice.toLocaleString()}</strong>
              ${s.originalPrice ? `<span class="text-[11px] text-[#667369] line-through ml-1">$${s.originalPrice.toLocaleString()}</span>` : ''}
              ${discount ? `<span class="text-[10px] font-bold text-[#9a7448] ml-1">${(discount / 10).toFixed(1)}折</span>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" class="resale-tryon-btn btn-secondary px-2.5 py-1.5 text-[11px]" data-id="${s.id}">✨ 試穿</button>
              ${s.isOwn
                ? `<button type="button" class="resale-manage-btn btn-secondary px-3 py-1.5 text-[11px]" data-id="${s.id}">管理</button>`
                : `<button type="button" class="resale-buy-btn btn-primary px-3 py-1.5 text-[11px]" data-id="${s.id}">收進衣櫥</button>`}
            </div>
          </div>
        </article>`;
    }).join('') : `<div class="col-span-full wd-card p-8 text-center text-xs text-[#667369]">目前沒有符合條件的二手商品。</div>`;

    grid.querySelectorAll('.resale-tryon-btn').forEach(b => b.addEventListener('click', () => {
      state.tryOnProdId = b.dataset.id;
      state.fittingCat = 'resale';
      state.fittingPage = 0;
      state.stylistSub = 'fitting';
      state.tryOnSlider = 100;
      saveState(); renderStylist(true); switchView('stylist');
      showToast('✨ 已將此二手認證單品帶入虛擬試衣間！');
    }));
    grid.querySelectorAll('.resale-manage-btn').forEach(b => b.addEventListener('click', () => { state.resaleSub = 'mine'; renderResale(); }));
    grid.querySelectorAll('.resale-buy-btn').forEach(b => b.addEventListener('click', () => {
      const listing = state.secondhand.find(x => x.id === b.dataset.id); if (!listing) return;
      const targetHome = getActiveHome();
      listing.status = 'purchased';
      state.wardrobe.unshift({
        id: 'sh_buy_' + Date.now(),
        homeId: targetHome.id,
        name: listing.name,
        category: listing.category,
        silhouette: listing.silhouette,
        color: listing.color,
        colorName: listing.colorName,
        fabric: listing.fabric,
        season: listing.season || '四季',
        style: listing.style || 'minimal',
        size: listing.size || 'M',
        photoUrl: listing.photoUrl || null,
        price: listing.askPrice,
        wears: 0,
        status: 'available',
        care: '依洗標保養',
        waterproof: !!listing.waterproof,
        breathable: !!listing.breathable,
        favorite: true,
        isDemo: false
      });
      saveState(); renderAll();
      showToast(`🛍️ 模擬安心購入成功！「${listing.name}」已自動收進【${targetHome.icon} ${targetHome.name}】數位衣櫥！`);
    }));

    // My Seller Console: Candidates & Active Listings
    const candGrid = document.getElementById('resale-candidates-grid');
    candGrid.innerHTML = readyCandidates.length ? readyCandidates.map(it => {
      const hm = getHomeById(it.homeId);
      const sug = E.suggestResalePrice(it, 'like_new');
      return `
        <div class="p-3 rounded-2xl bg-[#f7f4ee] border border-[#e3ddd2] flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0">
            ${E.renderGarmentVisual(it, 'w-12 h-12')}
            <div class="min-w-0 text-xs">
              <div class="font-bold truncate">${it.name}</div>
              <div class="text-[11px] text-[#667369]">${hm?.icon || ''} 穿 ${it.wears || 0} 次 · 估可賣 NT$${sug.toLocaleString()}</div>
            </div>
          </div>
          <button type="button" class="cand-sell-btn btn-primary px-3 py-1.5 text-[11px] shrink-0" data-id="${it.id}">一鍵上架</button>
        </div>`;
    }).join('') : `<div class="col-span-full text-xs text-[#667369]">目前沒有待轉賣衣物，可在「我的衣櫥」對任意單品點擊「🏷️ 賣出」！</div>`;
    candGrid.querySelectorAll('.cand-sell-btn').forEach(b => b.addEventListener('click', () => openSellDialog(b.dataset.id)));

    const myEl = document.getElementById('resale-my-active-grid');
    myEl.innerHTML = myActive.length ? myActive.map(s => `
      <div class="p-3.5 rounded-2xl bg-[#f7f4ee] border border-[#e3ddd2] flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          ${E.renderGarmentVisual(s, 'w-12 h-12')}
          <div class="min-w-0 text-xs">
            <div class="font-bold truncate">${s.name}</div>
            <div class="text-[11px] text-[#9a7448] font-bold tabular-nums">售價 NT$${s.askPrice.toLocaleString()} · ${s.homeLabel}</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" class="mark-sold-btn btn-primary px-3 py-1.5 text-[11px]" data-id="${s.id}">💰 標記已售出</button>
          <button type="button" class="delist-btn btn-secondary px-2.5 py-1.5 text-[11px]" data-id="${s.id}">下架收回</button>
        </div>
      </div>`).join('') : `<div class="col-span-full text-xs text-[#667369]">尚無上架中的商品，點擊上方「一鍵上架」把不常穿的衣服變成現金！</div>`;

    myEl.querySelectorAll('.mark-sold-btn').forEach(b => b.addEventListener('click', () => {
      const s = state.secondhand.find(x => x.id === b.dataset.id); if (!s) return;
      s.status = 'sold';
      state.resaleCashEarned += Number(s.askPrice || 0);
      const orig = getItem(s.sourceItemId);
      if (orig) orig.status = 'sold';
      saveState(); renderAll();
      showToast(`🎉 恭喜售出「${s.name}」！已累計循環回血 NT$${s.askPrice.toLocaleString()}！`);
    }));
    myEl.querySelectorAll('.delist-btn').forEach(b => b.addEventListener('click', () => {
      const s = state.secondhand.find(x => x.id === b.dataset.id); if (!s) return;
      s.status = 'delisted';
      const orig = getItem(s.sourceItemId);
      if (orig) orig.status = 'available';
      saveState(); renderAll();
      showToast(`已下架「${s.name}」並恢復為衣櫥【可穿】狀態！`);
    }));
  }

  // =========================================================================
  // VIEW 5: CALENDAR & MULTI-HOME TRAVEL PACKING
  // =========================================================================
  function renderCalendar() {
    const today = getTodayISO();
    const y = state.calYear, m = state.calMonth;
    document.getElementById('cal-month-label').textContent = `${y} 年 ${m + 1} 月`;
    const first = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    let html = '';
    for (let i = 0; i < first; i++) html += `<div></div>`;
    for (let d = 1; d <= days; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const log = state.calendar[iso];
      const isSel = iso === state.calSelectedDate, isToday = iso === today;
      html += `
        <button type="button" class="cal-day-btn rounded-xl p-2 min-h-[52px] flex flex-col items-center justify-between border text-xs" data-iso="${iso}" style="background:${isSel ? '#263d30' : (isToday ? '#e4ece1' : '#f7f4ee')}; color:${isSel ? '#fffdf9' : '#1f2b23'}; border-color:${isSel ? '#263d30' : '#e3ddd2'};">
          <span class="tabular-nums ${isToday ? 'font-bold' : ''}">${d}</span>
          ${log ? `<span class="w-2 h-2 rounded-full" style="background:${isSel ? '#e8d9c8' : (log.status === 'worn' ? '#263d30' : '#b18b5e')};"></span>` : `<span class="w-2 h-2"></span>`}
        </button>`;
    }
    const grid = document.getElementById('calendar-grid');
    grid.innerHTML = html;
    grid.querySelectorAll('.cal-day-btn').forEach(b => b.addEventListener('click', () => { state.calSelectedDate = b.dataset.iso; renderCalendar(); }));

    const sel = state.calSelectedDate, log = state.calendar[sel];
    document.getElementById('cal-selected-date-title').textContent = sel + (sel === today ? '（今天）' : '');
    const pill = document.getElementById('cal-date-status-pill'), body = document.getElementById('cal-selected-body');
    if (log) {
      pill.textContent = log.status === 'worn' ? '✓ 已穿著' : '▦ 預排造型';
      pill.style.background = log.status === 'worn' ? '#e4ece1' : '#efe4d6';
      pill.style.color = log.status === 'worn' ? '#263d30' : '#896742';
      const items = log.itemIds.map(getItem).filter(Boolean);
      body.innerHTML = `
        <div class="text-xs text-[#667369]">備註：<strong class="text-[#1f2b23]">${log.note || '無'}</strong></div>
        <div class="space-y-2">${items.map(it => `<div class="p-2.5 rounded-xl bg-[#f7f4ee] border border-[#e3ddd2] flex items-center gap-2.5">${E.renderGarmentVisual(it, 'w-10 h-10')}<div class="text-xs"><div class="text-[10px] text-[#667369]">${D.CAT_LABELS[it.category]}</div><div class="font-bold">${it.name}</div></div></div>`).join('')}</div>
        <div class="flex gap-2 pt-2">
          ${log.status === 'planned' ? `<button type="button" id="btn-cal-mark-worn" class="btn-primary flex-1 py-2 text-xs">✓ 標記已穿（計入 CPW）</button>` : ''}
          <button type="button" id="btn-cal-del" class="px-3.5 py-2 rounded-full text-xs font-semibold text-[#b54035] border border-[#e7c4c0]">刪除</button>
        </div>`;
      document.getElementById('btn-cal-mark-worn')?.addEventListener('click', () => logOutfitToDate(sel, log.itemIds, log.note, 'worn'));
      document.getElementById('btn-cal-del')?.addEventListener('click', () => { delete state.calendar[sel]; saveState(); renderAll(); });
    } else {
      pill.textContent = '尚未安排'; pill.style.background = '#f0ebe2'; pill.style.color = '#667369';
      const isFuture = sel > today;
      body.innerHTML = `
        <p class="text-xs text-[#667369]">這天尚無紀錄，可立即用目前所在家衣櫃安排：</p>
        <div class="space-y-2">
          <button type="button" id="btn-cal-auto" class="btn-primary w-full py-2.5 text-xs">✧ 由 AI 自動${isFuture ? '預排' : '補記'}這一天</button>
          ${state.savedOutfits.map(so => `<button type="button" class="cal-apply-saved btn-secondary w-full py-2 text-xs" data-id="${so.id}">套用收藏：${so.name}</button>`).join('')}
        </div>`;
      document.getElementById('btn-cal-auto').addEventListener('click', () => {
        const g = E.generate3RealOutfits({ wardrobe: state.wardrobe, homeId: state.activeHomeId, weatherKey: getCurrentWeatherKey(), occasion: state.occasion, stylePref: state.stylePref, feedback: state.feedback, seed: Math.floor(Math.random() * 5) })[0];
        if (g) logOutfitToDate(sel, g.items.map(i => i.id), isFuture ? 'AI 預排穿搭' : 'AI 日常穿搭', isFuture ? 'planned' : 'worn');
      });
      body.querySelectorAll('.cal-apply-saved').forEach(b => b.addEventListener('click', () => {
        const so = state.savedOutfits.find(x => x.id === b.dataset.id);
        if (so) logOutfitToDate(sel, so.itemIds, so.name, isFuture ? 'planned' : 'worn');
      }));
    }
    renderTravelPlanner();
  }

  function renderTravelPlanner() {
    const dest = document.getElementById('travel-dest').value;
    const targetHomeId = dest === 'us_la' ? 'home_us' : (dest === 'tw_tpe' ? 'home_tw' : null);
    const targetHome = targetHomeId ? state.homes.find(h => h.id === targetHomeId) : null;
    const avail = E.getAvailablePool(state.wardrobe, state.activeHomeId);
    const pack = [
      ...avail.filter(i => i.category === 'outerwear').slice(0, 1),
      ...avail.filter(i => i.category === 'top').slice(0, 3),
      ...avail.filter(i => i.category === 'bottom').slice(0, 2),
      ...avail.filter(i => i.category === 'accessory').slice(0, 1)
    ];

    const out = document.getElementById('travel-output');
    if (pack.length < 2) {
      out.innerHTML = `<div class="col-span-full text-xs text-[#667369]">目前住處可穿衣物不足，請先新增或切換至主力家。</div>`;
      return;
    }
    const showTransfer = targetHome && targetHome.id !== state.activeHomeId;
    out.innerHTML = `
      <div class="md:col-span-5 p-4 rounded-2xl bg-[#f7f4ee] border border-[#e3ddd2] space-y-2.5">
        <div class="text-xs font-bold text-[#263d30]">🎒 精簡行李清單（從「${getActiveHome().name}」挑 ${pack.length} 件）</div>
        <ul class="space-y-1 text-xs text-[#4f5c52]">${pack.map(i => `<li>☑ ${D.CAT_LABELS[i.category]}：${i.name}</li>`).join('')}</ul>
        ${showTransfer ? `<button type="button" id="btn-transfer-packed" class="btn-primary w-full py-2 text-xs mt-2">✈️ 一鍵將這 ${pack.length} 件移轉到「${targetHome.icon} ${targetHome.name}」</button>` : ''}
      </div>
      <div class="md:col-span-7 space-y-2">
        <div class="text-xs font-bold text-[#263d30]">🗓️ 4 天精簡混搭排程</div>
        ${[0, 1, 2, 3].map(d => {
          const t = pack.filter(i => i.category === 'top'), b = pack.filter(i => i.category === 'bottom'), o = pack.filter(i => i.category === 'outerwear');
          const combo = [o[0], t[d % Math.max(1, t.length)], b[d % Math.max(1, b.length)]].filter(Boolean);
          return `<div class="p-3 rounded-xl bg-[#f7f4ee] border border-[#e3ddd2] text-xs"><strong class="text-[#263d30]">Day ${d + 1}：</strong>${combo.map(i => i.name).join(' ＋ ')}</div>`;
        }).join('')}
      </div>`;

    document.getElementById('btn-transfer-packed')?.addEventListener('click', () => {
      pack.forEach(it => { const real = getItem(it.id); if (real) real.homeId = targetHome.id; });
      state.activeHomeId = targetHome.id;
      state.closetHomeFilter = targetHome.id;
      saveState(); renderAll(); syncActiveHomeWeather();
      showToast(`✈️ 已將 ${pack.length} 件打包衣物移轉至「${targetHome.icon} ${targetHome.name}」並切換為目前所在家！`);
    });
  }

  // =========================================================================
  // VIEW 6: WARDROBE INTELLIGENCE
  // =========================================================================
  function renderInsights() {
    const all = state.wardrobe.filter(i => i.status !== 'sold');
    const priced = all.filter(i => i.price > 0);
    const totalVal = priced.reduce((s, i) => s + Number(i.price), 0);
    const totalWears = all.reduce((s, i) => s + Number(i.wears || 0), 0);
    const wearsPriced = priced.reduce((s, i) => s + Number(i.wears || 0), 0);
    const usedCount = all.filter(i => (i.wears || 0) > 0).length;

    document.getElementById('ins-total-val').textContent = `NT$${totalVal.toLocaleString()}`;
    document.getElementById('ins-priced-note').textContent = `涵蓋 ${priced.length}/${all.length} 件已填價單品`;
    document.getElementById('ins-resale-cash').textContent = `NT$${state.resaleCashEarned.toLocaleString()}`;
    document.getElementById('ins-net-spend').textContent = `淨投入成本 NT$${Math.max(0, totalVal - state.resaleCashEarned).toLocaleString()}`;
    document.getElementById('ins-avg-cpw').textContent = wearsPriced > 0 ? `NT$${Math.round(totalVal / wearsPriced).toLocaleString()}` : '資料不足';
    document.getElementById('ins-usage-rate').textContent = all.length ? `使用率 ${Math.round((usedCount / all.length) * 100)}%（${usedCount}/${all.length} 件曾穿過）` : '尚未建檔';
    document.getElementById('ins-homes-count').textContent = `${state.homes.length} 個家`;
    document.getElementById('ins-feedback-note').textContent = `累計 ${totalWears} 次穿著 · ${state.feedback.totalCount} 筆偏好回饋`;

    // Color & Category
    const colors = {};
    all.forEach(i => { const k = i.colorName || '其他'; colors[k] = { n: (colors[k]?.n || 0) + 1, hex: i.color }; });
    const cArr = Object.entries(colors).sort((a, b) => b[1].n - a[1].n);
    document.getElementById('ins-color-bar').innerHTML = cArr.map(([n, d]) => `<div style="width:${(d.n / Math.max(1, all.length)) * 100}%;background:${d.hex};" title="${n}"></div>`).join('');
    document.getElementById('ins-color-legend').innerHTML = cArr.map(([n, d]) => `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f7f4ee] border border-[#e3ddd2]"><span class="w-2.5 h-2.5 rounded-full border border-black/15" style="background:${d.hex};"></span>${n} <strong>${d.n}</strong></span>`).join('');

    document.getElementById('ins-cat-bars').innerHTML = ['outerwear', 'top', 'bottom', 'accessory'].map(c => {
      const n = all.filter(i => i.category === c).length, pct = all.length ? Math.round((n / all.length) * 100) : 0;
      return `<div class="space-y-1"><div class="flex justify-between"><span>${D.CAT_LABELS[c]}</span><span class="tabular-nums text-[#667369]">${n} 件 (${pct}%)</span></div><div class="h-2 rounded-full bg-[#f0ebe2] overflow-hidden"><div class="h-full rounded-full bg-[#263d30]" style="width:${pct}%;"></div></div></div>`;
    }).join('');

    const top5 = [...all].sort((a, b) => (b.wears || 0) - (a.wears || 0)).slice(0, 5);
    document.getElementById('ins-top-worn').innerHTML = top5.length ? top5.map((it, i) => `<div class="p-2.5 rounded-xl bg-[#f7f4ee] border border-[#e3ddd2] flex items-center justify-between gap-2"><div class="truncate"><strong>${i + 1}.</strong> ${it.name}</div><span class="tabular-nums font-bold text-[#263d30] shrink-0">${it.wears || 0} 次</span></div>`).join('') : '<div class="text-[#667369]">尚無資料</div>';

    const idle = all.filter(i => (i.wears || 0) <= 1 && !['listed', 'sold'].includes(i.status));
    const idleEl = document.getElementById('ins-idle-list');
    idleEl.innerHTML = idle.length ? idle.map(it => `
      <div class="p-2.5 rounded-xl bg-[#f7f4ee] border border-[#e3ddd2] flex items-center justify-between gap-2">
        <div class="min-w-0"><div class="font-bold truncate">${it.name}</div><div class="text-[11px] text-[#667369]">穿 ${it.wears || 0} 次 · ${it.price ? `$${it.price}` : '未填價'}</div></div>
        <div class="flex gap-1 shrink-0">
          <button type="button" class="boost-idle-btn px-2 py-1 rounded-full text-[10px] font-bold bg-[#e4ece1] text-[#263d30]" data-id="${it.id}">優先搭</button>
          <button type="button" class="sell-idle-btn px-2 py-1 rounded-full text-[10px] font-bold bg-[#efe4d6] text-[#896742]" data-id="${it.id}">去賣掉</button>
        </div>
      </div>`).join('') : `<div class="text-[#44634c] font-semibold">零低使用率單品！</div>`;
    idleEl.querySelectorAll('.boost-idle-btn').forEach(b => b.addEventListener('click', () => {
      if (!state.priorityBoostIds.includes(b.dataset.id)) state.priorityBoostIds.push(b.dataset.id);
      const it = getItem(b.dataset.id);
      if (it) state.activeHomeId = it.homeId;
      state.includeId = b.dataset.id; state.stylistSub = 'recommend'; saveState(); renderAll(); switchView('stylist');
      showToast('已設為 AI 穿搭必搭主角！');
    }));
    idleEl.querySelectorAll('.sell-idle-btn').forEach(b => b.addEventListener('click', () => openSellDialog(b.dataset.id)));

    const laundry = all.filter(i => i.status === 'laundry' || i.status === 'dryclean');
    const lEl = document.getElementById('ins-laundry-list');
    lEl.innerHTML = laundry.length ? laundry.map(it => `
      <div class="p-2.5 rounded-xl bg-[#f7f4ee] border border-[#e3ddd2] flex items-center justify-between gap-2">
        <div class="min-w-0"><div class="font-bold truncate">${it.name}</div><div class="text-[11px] text-[#9a7448]">${D.STATUS_META[it.status].label} · ${it.care || '一般清洗'}</div></div>
        <button type="button" class="clean-btn px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#263d30] text-white shrink-0" data-id="${it.id}">✓ 歸位</button>
      </div>`).join('') : `<div class="text-[#44634c]">所有常穿衣物都已清潔歸位！</div>`;
    lEl.querySelectorAll('.clean-btn').forEach(b => b.addEventListener('click', () => { const it = getItem(b.dataset.id); if (it) { it.status = 'available'; saveState(); renderAll(); showToast(`✓ 「${it.name}」已設為可穿！`); } }));
  }

  // =========================================================================
  // 9:16 PNG SHARE CARD WITH PRIVACY TOGGLES (Prompt 09)
  // =========================================================================
  function drawStoryCard(mode) {
    lastShareMode = mode;
    const hidePrice = document.getElementById('share-hide-price').checked;
    const hideLoc = document.getElementById('share-hide-loc').checked;
    const canvas = document.getElementById('share-canvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#f7f4ee'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#263d30'; ctx.fillRect(0, 0, W, 136);
    ctx.fillStyle = '#dce5d9'; ctx.font = '600 18px sans-serif'; ctx.fillText('WARDROBE DIARY v2 · 衣櫥日記', 40, 56);
    ctx.fillStyle = '#fffdf9'; ctx.font = 'bold 32px sans-serif';
    ctx.fillText(mode === 'mirror' ? '買前防重複 · 截圖診斷卡' : '我的多地點衣櫥健檢卡', 40, 106);

    if (mode === 'mirror') {
      const p = D.SHOP_PRESETS[state.shopPreset];
      let y = 195, saved = 0;
      p.garments.forEach(g => {
        const m = E.classifyVisualMatch(g, state.wardrobe);
        if (m.tier === 'owned') saved += (m.item.price || 1200);
        ctx.fillStyle = m.tier === 'owned' ? '#e4ece1' : '#efe4d6'; ctx.fillRect(40, y, W - 80, 118);
        ctx.strokeStyle = m.tier === 'owned' ? '#263d30' : '#9a7448'; ctx.lineWidth = 3; ctx.strokeRect(40, y, W - 80, 118);
        ctx.fillStyle = m.tier === 'owned' ? '#263d30' : '#896742'; ctx.font = 'bold 20px sans-serif';
        ctx.fillText(m.tier === 'owned' ? `✓ 已擁有相似款 (${m.pct}%)` : '★ 衣櫥真實缺件', 64, y + 40);
        ctx.fillStyle = '#1f2b23'; ctx.font = 'bold 24px sans-serif'; ctx.fillText(g.label, 64, y + 76);
        ctx.fillStyle = '#586258'; ctx.font = '18px sans-serif';
        ctx.fillText(m.tier === 'owned' ? `對應：${m.item.name}` : '補進後可提升舊衣搭配率', 64, y + 104);
        y += 140;
      });
      ctx.fillStyle = '#263d30'; ctx.fillRect(40, 645, W - 80, 108);
      ctx.fillStyle = '#dce5d9'; ctx.font = '600 20px sans-serif'; ctx.fillText('買前先比對衣櫥', 68, 686);
      ctx.fillStyle = '#fffdf9'; ctx.font = 'bold 38px sans-serif';
      ctx.fillText(hidePrice ? '已成功攔截重複購買 ✓' : `約省下 NT$ ${saved.toLocaleString()}`, 68, 736);
    } else {
      const all = state.wardrobe.filter(i => i.status !== 'sold');
      const val = all.reduce((s, i) => s + Number(i.price || 0), 0);
      const wears = all.reduce((s, i) => s + Number(i.wears || 0), 0);
      const box = (x, y, w, h, lbl, v, acc) => {
        ctx.fillStyle = '#fffdf9'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#e3ddd2'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = acc; ctx.fillRect(x, y, w, 6);
        ctx.fillStyle = '#667369'; ctx.font = '600 18px sans-serif'; ctx.fillText(lbl, x + 20, y + 42);
        ctx.fillStyle = '#1f2b23'; ctx.font = 'bold 30px sans-serif'; ctx.fillText(v, x + 20, y + 92);
      };
      box(40, 178, 220, 122, '數位衣櫥總數', `${all.length} 件`, '#263d30');
      box(280, 178, 220, 122, '累計穿著紀錄', `${wears} 次`, '#44634c');
      box(40, 322, 460, 122, hidePrice ? '跨住處管理狀態' : '衣櫥估值 / 二手循環回血',
        hidePrice ? `${hideLoc ? '已開啟隱私保護' : `${state.homes.length} 個家同步管理`}` : `NT$${val.toLocaleString()} / 回血 $${state.resaleCashEarned.toLocaleString()}`, '#9a7448');
      ctx.fillStyle = '#1f2b23'; ctx.font = 'bold 20px sans-serif';
      ctx.fillText(hideLoc ? '最常穿衣櫃精選：' : `管理中住處：${state.homes.map(h => h.name).join(' · ')}`, 40, 495);
    }
    ctx.fillStyle = '#667369'; ctx.font = '16px sans-serif'; ctx.fillText('Wear more. Buy smarter. · Wardrobe Diary v2', 40, 804);
    document.getElementById('dialog-share').showModal();
  }

  // =========================================================================
  // CAPSULE PICKER & BATCH UPLOAD
  // =========================================================================
  function openCapsuleDialog() {
    const grid = document.getElementById('capsule-grid');
    const draw = () => {
      const owned = new Set(state.wardrobe.map(i => i.id));
      document.getElementById('capsule-count-label').textContent = `衣櫥共 ${state.wardrobe.length} 件`;
      grid.innerHTML = D.CAPSULE_TEMPLATES.map(it => {
        const has = owned.has(it.id), hm = getHomeById(it.homeId);
        return `<button type="button" class="cap-btn p-3 rounded-2xl border flex flex-col items-center text-center gap-1" data-id="${it.id}" style="background:${has ? '#e4ece1' : '#f7f4ee'}; border-color:${has ? '#263d30' : '#e3ddd2'};">
          <span class="text-[10px] text-[#667369]">${hm ? `${hm.icon} ${hm.name}` : ''}</span>
          ${E.renderGarmentVisual(it, 'w-12 h-12')}
          <div class="text-xs font-bold leading-tight">${it.name}</div>
          <div class="text-[10px] font-semibold" style="color:${has ? '#263d30' : '#667369'};">${has ? '✓ 已加入' : '＋ 點選加入'}</div>
        </button>`;
      }).join('');
      grid.querySelectorAll('.cap-btn').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.id;
        if (state.wardrobe.some(x => x.id === id)) state.wardrobe = state.wardrobe.filter(x => x.id !== id);
        else { const tpl = D.CAPSULE_TEMPLATES.find(x => x.id === id); if (tpl) state.wardrobe.push({ ...tpl }); }
        saveState(); draw(); renderAll();
      }));
    };
    draw();
    document.getElementById('dialog-capsule').showModal();
  }

  function renderBatchDrafts() {
    document.getElementById('batch-draft-wrap').classList.toggle('hidden', !batchDrafts.length);
    const list = document.getElementById('batch-draft-list');
    list.innerHTML = batchDrafts.map((d, idx) => `
      <div class="p-3 rounded-2xl bg-[#f7f4ee] border border-[#e3ddd2] flex flex-col sm:flex-row sm:items-center gap-3">
        <img src="${d.photoUrl}" alt="草稿" class="w-14 h-14 rounded-xl object-cover shrink-0">
        <div class="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <input type="text" class="bd-name wd-input !py-1.5 text-xs" data-idx="${idx}" value="${d.name}">
          <select class="bd-cat wd-input !py-1.5 text-xs" data-idx="${idx}">
            <option value="top" ${d.category === 'top' ? 'selected' : ''}>上衣（請確認）</option>
            <option value="outerwear">外套</option><option value="bottom">下著</option><option value="accessory">鞋包配件</option>
          </select>
          <input type="text" class="bd-fab wd-input !py-1.5 text-xs" data-idx="${idx}" value="${d.fabric}">
        </div>
        <button type="button" class="bd-rm text-xs text-[#b54035]" data-idx="${idx}">移除</button>
      </div>`).join('');
    list.querySelectorAll('.bd-name').forEach(el => el.addEventListener('input', () => { batchDrafts[el.dataset.idx].name = el.value; }));
    list.querySelectorAll('.bd-cat').forEach(el => el.addEventListener('change', () => { batchDrafts[el.dataset.idx].category = el.value; }));
    list.querySelectorAll('.bd-fab').forEach(el => el.addEventListener('input', () => { batchDrafts[el.dataset.idx].fabric = el.value; }));
    list.querySelectorAll('.bd-rm').forEach(el => el.addEventListener('click', () => { batchDrafts.splice(Number(el.dataset.idx), 1); renderBatchDrafts(); }));
  }

  // =========================================================================
  // MASTER RENDER & EVENT WIRING
  // =========================================================================
  function renderAll() {
    renderHomeSelectors();
    renderHome();
    renderCloset();
    renderStylist(false);
    renderResale();
    renderCalendar();
    renderInsights();
  }

  // Global Home Switcher
  document.getElementById('global-home-select').addEventListener('change', e => {
    state.activeHomeId = e.target.value;
    state.closetHomeFilter = e.target.value;
    state.includeId = ''; state.excludeId = '';
    saveState(); renderAll(); syncActiveHomeWeather();
    showToast(`已切換至「${getActiveHome().icon} ${getActiveHome().name}」衣櫃與當地天氣！`);
  });

  ['btn-open-homes', 'btn-home-manage-homes', 'btn-closet-manage-homes'].forEach(id =>
    document.getElementById(id).addEventListener('click', () => { renderHomesManagerDialog(); document.getElementById('dialog-homes').showModal(); })
  );

  document.getElementById('form-add-home').addEventListener('submit', e => {
    e.preventDefault();
    if (!e.target.checkValidity()) { e.target.querySelector(':invalid')?.focus(); return; }
    const newHome = {
      id: 'home_' + Date.now(),
      icon: document.getElementById('new-home-icon').value,
      name: document.getElementById('new-home-name').value.trim(),
      cityId: document.getElementById('new-home-city').value,
      note: document.getElementById('new-home-note').value.trim()
    };
    state.homes.push(newHome);
    state.activeHomeId = newHome.id;
    state.closetHomeFilter = newHome.id;
    saveState(); e.target.reset(); renderAll(); renderHomesManagerDialog(); syncActiveHomeWeather();
    showToast(`✓ 已建立新衣櫃地點「${newHome.icon} ${newHome.name}」並自動切換！`);
  });

  // Sell Form Submit
  document.getElementById('form-sell-item').addEventListener('submit', e => {
    e.preventDefault();
    if (!e.target.checkValidity()) { e.target.querySelector(':invalid')?.focus(); return; }
    const it = getItem(document.getElementById('sell-item-id').value); if (!it) return;
    const hm = getHomeById(it.homeId);
    const city = D.CITY_CATALOG[hm?.cityId] || D.CITY_CATALOG.taipei;
    const askPrice = Number(document.getElementById('sell-price').value);
    const condition = document.getElementById('sell-condition').value;
    const note = document.getElementById('sell-note').value.trim();

    it.status = 'listed';
    state.secondhand.unshift({
      id: 'sh_own_' + Date.now(),
      sourceItemId: it.id,
      seller: `我（${hm ? hm.name : '個人衣櫥'}）`,
      isOwn: true,
      isDemo: false,
      region: city.region,
      homeLabel: `${hm ? hm.icon : '🏠'} ${city.region}出貨`,
      name: it.name,
      category: it.category,
      silhouette: it.silhouette,
      color: it.color,
      colorName: it.colorName,
      fabric: it.fabric,
      season: it.season,
      style: it.style,
      size: it.size || 'M',
      photoUrl: it.photoUrl || null,
      originalPrice: it.price || 0,
      askPrice,
      wears: it.wears || 0,
      condition,
      waterproof: !!it.waterproof,
      breathable: !!it.breathable,
      note,
      status: 'active'
    });
    saveState(); document.getElementById('dialog-sell').close();
    state.resaleSub = 'mine'; renderAll(); switchView('resale');
    showToast(`🛍️ 「${it.name}」已以 NT$${askPrice.toLocaleString()} 上架至二手循環商店！`);
  });

  // Standard UI Wiring
  document.getElementById('btn-brand-home').addEventListener('click', () => switchView('home'));
  document.getElementById('btn-header-add').addEventListener('click', () => { renderHomeSelectors(); document.getElementById('dialog-add').showModal(); });
  document.getElementById('btn-closet-batch-add').addEventListener('click', () => { renderHomeSelectors(); document.getElementById('dialog-add').showModal(); });
  document.getElementById('btn-closet-capsule').addEventListener('click', openCapsuleDialog);
  document.getElementById('btn-open-settings').addEventListener('click', () => document.getElementById('dialog-settings').showModal());
  document.getElementById('btn-banner-settings').addEventListener('click', () => document.getElementById('dialog-settings').showModal());
  document.getElementById('btn-refresh-weather').addEventListener('click', syncActiveHomeWeather);
  document.getElementById('home-occasion').addEventListener('change', e => { state.occasion = e.target.value; saveState(); renderAll(); });
  document.getElementById('btn-home-shuffle').addEventListener('click', () => { state.homeSeed += 1; renderHome(); });
  const wearTodayPrimary = () => {
    const p = E.generate3RealOutfits({ wardrobe: state.wardrobe, homeId: state.activeHomeId, weatherKey: getCurrentWeatherKey(), occasion: state.occasion, stylePref: state.stylePref, feedback: state.feedback, seed: state.homeSeed })[0];
    if (p) logOutfitToDate(getTodayISO(), p.items.map(i => i.id), `${D.OCCASION_LABELS[state.occasion]} · 今日首選`, 'worn');
  };
  document.getElementById('btn-home-wear-today').addEventListener('click', wearTodayPrimary);
  document.getElementById('btn-phone-wear-today').addEventListener('click', wearTodayPrimary);
  document.getElementById('btn-home-go-fitting').addEventListener('click', () => { state.stylistSub = 'fitting'; renderStylist(true); switchView('stylist'); });
  document.getElementById('btn-home-go-scan').addEventListener('click', () => { state.stylistSub = 'shopping'; renderStylist(true); switchView('stylist'); });
  document.getElementById('btn-home-go-resale').addEventListener('click', () => switchView('resale'));
  document.getElementById('btn-home-go-calendar').addEventListener('click', () => switchView('calendar'));
  document.querySelectorAll('.home-feature-jump').forEach(btn => btn.addEventListener('click', () => {
    const target = btn.dataset.target;
    if (target === 'stylist') { state.stylistSub = 'recommend'; renderStylist(true); }
    switchView(target);
  }));

  document.getElementById('closet-search').addEventListener('input', e => { state.closetSearch = e.target.value; renderCloset(); });
  document.getElementById('closet-status-filter').addEventListener('change', e => { state.closetStatus = e.target.value; renderCloset(); });
  document.getElementById('closet-sort').addEventListener('change', e => { state.closetSort = e.target.value; renderCloset(); });
  document.querySelectorAll('.cat-pill').forEach(b => b.addEventListener('click', () => { state.closetCat = b.dataset.cat; renderCloset(); }));

  document.querySelectorAll('.stylist-sub-btn').forEach(b => b.addEventListener('click', () => { state.stylistSub = b.dataset.sub; renderStylist(true); }));
  document.getElementById('sty-weather').addEventListener('change', e => { state.weatherModeOverride = e.target.value; renderStylist(false); });
  document.getElementById('sty-occasion').addEventListener('change', e => { state.occasion = e.target.value; saveState(); renderStylist(false); });
  document.getElementById('sty-style').addEventListener('change', e => { state.stylePref = e.target.value; saveState(); renderStylist(false); });
  document.getElementById('sty-include').addEventListener('change', e => { state.includeId = e.target.value; renderStylist(false); });
  document.getElementById('sty-exclude').addEventListener('change', e => { state.excludeId = e.target.value; renderStylist(false); });
  document.getElementById('btn-regen-3').addEventListener('click', () => { state.stySeed += 1; renderStylist(false); showToast('已重新組合 3 套穿搭！'); });

  document.getElementById('btn-builder-random').addEventListener('click', () => {
    ['outerwear', 'top', 'bottom', 'accessory'].forEach(cat => {
      const av = E.getAvailablePool(state.wardrobe, state.activeHomeId).filter(i => i.category === cat);
      state.builderSlots[cat] = av.length ? av[Math.floor(Math.random() * av.length)].id : '';
    });
    renderBuilder();
  });
  document.getElementById('btn-builder-save').addEventListener('click', () => {
    const ids = Object.values(state.builderSlots).filter(Boolean);
    if (ids.length < 2) { showToast('請至少選 2 件單品再收藏！'); return; }
    const name = document.getElementById('builder-name').value.trim() || `自訂搭配 #${state.savedOutfits.length + 1}`;
    state.savedOutfits.unshift({ id: 'so_' + Date.now(), homeId: state.activeHomeId, name, itemIds: ids });
    document.getElementById('builder-name').value = ''; saveState(); renderBuilder(); showToast(`★ 已收藏「${name}」！`);
  });
  document.getElementById('btn-builder-schedule').addEventListener('click', () => {
    const ids = Object.values(state.builderSlots).filter(Boolean);
    const d = document.getElementById('builder-date').value || getTodayISO();
    logOutfitToDate(d, ids, document.getElementById('builder-name').value.trim() || '自訂預排造型', d > getTodayISO() ? 'planned' : 'worn');
  });

  // 3-Panel Virtual Fitting Studio Controls
  document.querySelectorAll('.fitting-cat-btn').forEach(b => b.addEventListener('click', () => {
    state.fittingCat = b.dataset.fcat;
    state.fittingPage = 0;
    renderFittingRoom();
  }));
  document.getElementById('btn-fitting-prev').addEventListener('click', () => {
    const catalog = getFittingCatalog();
    const filtered = state.fittingCat === 'all' ? catalog : catalog.filter(x => x.source === state.fittingCat);
    const totalPages = Math.max(1, Math.ceil(filtered.length / 6));
    state.fittingPage = (state.fittingPage - 1 + totalPages) % totalPages;
    renderFittingRoom();
  });
  document.getElementById('btn-fitting-next').addEventListener('click', () => {
    const catalog = getFittingCatalog();
    const filtered = state.fittingCat === 'all' ? catalog : catalog.filter(x => x.source === state.fittingCat);
    const totalPages = Math.max(1, Math.ceil(filtered.length / 6));
    state.fittingPage = (state.fittingPage + 1) % totalPages;
    renderFittingRoom();
  });
  document.getElementById('tryon-slider').addEventListener('input', e => {
    state.tryOnSlider = Number(e.target.value);
    renderFittingRoom();
  });
  ['sz-h', 'sz-w', 'sz-s', 'sz-c'].forEach(id => document.getElementById(id).addEventListener('input', renderFittingRoom));
  document.getElementById('tryon-user-upload').addEventListener('change', e => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader();
    r.onload = ev => {
      userModelPhotoUrl = ev.target.result;
      state.tryOnSlider = 50;
      renderFittingRoom();
      showToast('📷 已套用你的本機全身照（僅存本機記憶體，正式版 24h 自動銷毀）！');
    };
    r.readAsDataURL(f);
  });
  document.getElementById('btn-tryon-reset-model').addEventListener('click', () => {
    userModelPhotoUrl = null;
    state.tryOnSlider = 100;
    renderFittingRoom();
    showToast('已切回預設棚拍模特。');
  });
  document.getElementById('btn-fitting-save-look').addEventListener('click', () => {
    const active = getFittingCatalog().find(x => x.id === state.tryOnProdId);
    const avail = E.getAvailablePool(state.wardrobe, state.activeHomeId);
    const ids = [
      ...(active?.source === 'closet' ? [active.id] : []),
      avail.find(i => i.category === 'top')?.id,
      avail.find(i => i.category === 'bottom')?.id
    ].filter(Boolean);
    if (ids.length < 2) { showToast('目前家可穿衣櫃不足 2 件，無法收藏組合。'); return; }
    const name = `試穿靈感：${active?.name?.slice(0, 14) || '新搭配'}`;
    state.savedOutfits.unshift({ id: 'so_' + Date.now(), homeId: state.activeHomeId, name, itemIds: [...new Set(ids)] });
    saveState(); renderBuilder();
    showToast(`★ 已將「${name}」收藏至穿搭組合器！`);
  });
  document.getElementById('btn-fitting-action').addEventListener('click', () => {
    const active = getFittingCatalog().find(x => x.id === state.tryOnProdId);
    if (!active) return;
    if (active.source === 'brand') {
      recordB2BEvent('CPC_CLICK', active);
      showToast(`已記錄可歸因 UTM 點擊（${active.brand}），可於「品牌合作中心」查看即時歸因！`);
    } else if (active.source === 'resale') {
      state.resaleSub = 'browse'; renderResale(); switchView('resale');
      showToast(`已前往二手商店查看「${active.name}」！`);
    } else {
      openDetailDialog(active.id);
    }
  });

  document.querySelectorAll('.preset-btn').forEach(b => b.addEventListener('click', () => { state.shopPreset = b.dataset.preset; uploadedShopUrl = null; uploadedShopColors = null; renderShoppingHelper(); }));
  document.getElementById('shop-upload').addEventListener('change', e => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader();
    r.onload = ev => {
      uploadedShopUrl = ev.target.result;
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = 30; c.height = 40;
          const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 30, 40);
          const px = (x, y) => '#' + [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('');
          uploadedShopColors = [px(10, 14), px(15, 16), px(15, 28)];
        } catch { uploadedShopColors = null; }
        renderShoppingHelper(); showToast('已完成本機截圖比對（原圖不離開你的裝置）！');
      };
      img.src = ev.target.result;
    };
    r.readAsDataURL(f);
  });

  // Resale UI Events
  document.querySelectorAll('.resale-sub-btn').forEach(b => b.addEventListener('click', () => { state.resaleSub = b.dataset.sub; renderResale(); }));
  document.getElementById('btn-resale-quick-sell').addEventListener('click', () => { state.resaleSub = 'mine'; renderResale(); });
  ['resale-search', 'resale-region', 'resale-cat', 'resale-sort'].forEach(id => document.getElementById(id).addEventListener('input', renderResale));

  // Calendar & Travel
  document.getElementById('cal-prev').addEventListener('click', () => { state.calMonth -= 1; if (state.calMonth < 0) { state.calMonth = 11; state.calYear -= 1; } renderCalendar(); });
  document.getElementById('cal-next').addEventListener('click', () => { state.calMonth += 1; if (state.calMonth > 11) { state.calMonth = 0; state.calYear += 1; } renderCalendar(); });
  document.getElementById('travel-dest').addEventListener('change', renderTravelPlanner);
  document.getElementById('btn-gen-travel').addEventListener('click', () => { renderTravelPlanner(); showToast('✈ 已更新精簡行李清單！'); });

  // Batch & Single Add + Detail Edit
  document.getElementById('batch-photo-input').addEventListener('change', e => {
    [...(e.target.files || [])].forEach((f, i) => {
      const r = new FileReader();
      r.onload = ev => {
        const img = new Image();
        img.onload = () => {
          let col = '#A8A298';
          try { const c = document.createElement('canvas'); c.width = 20; c.height = 20; const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 20, 20); const d = ctx.getImageData(10, 10, 1, 1).data; col = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join(''); } catch {}
          batchDrafts.push({ photoUrl: ev.target.result, name: f.name.replace(/\.[^.]+$/, '').slice(0, 24) || `單品 ${i + 1}`, category: 'top', color: col, fabric: '未知（請確認）' });
          renderBatchDrafts();
        };
        img.src = ev.target.result;
      };
      r.readAsDataURL(f);
    });
  });
  document.getElementById('btn-save-batch').addEventListener('click', () => {
    const homeId = document.getElementById('add-home').value || state.activeHomeId;
    batchDrafts.forEach(d => {
      state.wardrobe.unshift({
        id: 'u_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        homeId, name: d.name.trim() || '未命名單品', category: d.category,
        silhouette: d.category === 'bottom' ? 'trousers' : d.category === 'outerwear' ? 'blazer' : d.category === 'accessory' ? 'bag' : 'shirt',
        color: d.color, colorName: '自動抽色', fabric: d.fabric || '未知', season: '四季', style: 'minimal', size: 'M',
        price: 0, wears: 0, status: 'available', care: '依洗標清洗', waterproof: false, breathable: true, favorite: false, photoUrl: d.photoUrl, isDemo: false
      });
    });
    const n = batchDrafts.length; batchDrafts = []; renderBatchDrafts(); saveState(); renderAll();
    document.getElementById('dialog-add').close();
    showToast(`✓ 已批次加入 ${n} 件衣物至「${getHomeById(homeId).name}」！`);
  });

  document.getElementById('form-single-add').addEventListener('submit', e => {
    e.preventDefault();
    if (!e.target.checkValidity()) { e.target.querySelector(':invalid')?.focus(); return; }
    const homeId = document.getElementById('add-home').value || state.activeHomeId;
    const item = {
      id: 'u_' + Date.now(), homeId, name: document.getElementById('add-name').value.trim(),
      category: document.getElementById('add-cat').value, silhouette: document.getElementById('add-sil').value,
      color: document.getElementById('add-color').value, colorName: '自訂色', fabric: '未知（可補填）',
      season: '四季', style: 'minimal', size: 'M', price: Number(document.getElementById('add-price').value) || 0,
      wears: 0, status: 'available', care: '一般洗滌', waterproof: document.getElementById('add-wp').checked, breathable: true, favorite: false, isDemo: false
    };
    state.wardrobe.unshift(item); saveState(); e.target.reset();
    document.getElementById('dialog-add').close(); renderAll();
    showToast(`✓ 已加入「${item.name}」至 ${getHomeById(homeId).icon} ${getHomeById(homeId).name}！`);
  });

  document.getElementById('form-edit-item').addEventListener('submit', e => {
    e.preventDefault();
    if (!e.target.checkValidity()) { e.target.querySelector(':invalid')?.focus(); return; }
    const it = getItem(document.getElementById('edit-id').value); if (!it) return;
    it.name = document.getElementById('edit-name').value.trim();
    it.homeId = document.getElementById('edit-home').value;
    it.status = document.getElementById('edit-status').value;
    it.price = Number(document.getElementById('edit-price').value) || 0;
    it.fabric = document.getElementById('edit-fabric').value.trim();
    it.care = document.getElementById('edit-care').value.trim();
    saveState(); document.getElementById('dialog-detail').close(); renderAll();
    showToast(`✓ 已更新「${it.name}」（目前位於 ${getHomeById(it.homeId).name}）！`);
  });
  document.getElementById('btn-detail-sell').addEventListener('click', () => {
    const id = document.getElementById('edit-id').value;
    document.getElementById('dialog-detail').close();
    openSellDialog(id);
  });
  document.getElementById('btn-delete-item').addEventListener('click', () => {
    const id = document.getElementById('edit-id').value;
    state.wardrobe = state.wardrobe.filter(i => i.id !== id);
    saveState(); document.getElementById('dialog-detail').close(); renderAll();
    showToast('已刪除該單品。');
  });

  // Share Card + Privacy Toggles + Settings
  document.getElementById('btn-export-mirror-png').addEventListener('click', () => drawStoryCard('mirror'));
  document.getElementById('btn-export-waste-png').addEventListener('click', () => drawStoryCard('waste'));
  ['share-hide-price', 'share-hide-loc'].forEach(id => document.getElementById(id).addEventListener('change', () => drawStoryCard(lastShareMode)));
  document.getElementById('btn-download-png').addEventListener('click', () => {
    const a = document.createElement('a'); a.download = 'wardrobe-diary-card.png';
    a.href = document.getElementById('share-canvas').toDataURL('image/png'); a.click();
    showToast('已下載 9:16 分享圖卡 PNG！');
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const a = document.createElement('a'); a.download = 'wardrobe-diary-backup.json';
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })); a.click();
    showToast('已匯出多地點衣櫥與二手市集 JSON 備份！');
  });
  document.getElementById('btn-reset-demo').addEventListener('click', () => {
    state = createDefaultState(); saveState(); renderAll(); syncActiveHomeWeather();
    document.getElementById('dialog-settings').close(); showToast('已重設預設示範資料！');
  });
  document.getElementById('btn-clear-all').addEventListener('click', () => {
    state = { ...createDefaultState(), wardrobe: [], calendar: {}, savedOutfits: [], secondhand: D.SECONDHAND_SEED_LISTINGS.map(s => ({ ...s })), resaleCashEarned: 0 };
    saveState(); renderAll(); document.getElementById('dialog-settings').close();
    showToast('已清空全部個人衣櫥與紀錄。');
  });

  // Boot
  initDialogsAndValidation();
  renderAll();
  switchView(state.activeView || 'home');
  syncActiveHomeWeather();
})();
