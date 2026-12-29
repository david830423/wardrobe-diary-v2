// Wardrobe Diary v2 — Independent B2B Brand Partnership Center Controller

(() => {
  const D = window.WDData;

  function loadB2B() {
    try {
      const raw = localStorage.getItem(D.BRAND_STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          feed: Array.isArray(p.feed) && p.feed.length ? p.feed : D.DEFAULT_BRAND_FEED.map(x => ({ ...x })),
          events: Array.isArray(p.events) ? p.events : [],
          applications: Array.isArray(p.applications) ? p.applications : [],
          balance: typeof p.balance === 'number' ? p.balance : 15000
        };
      }
    } catch {}
    return { feed: D.DEFAULT_BRAND_FEED.map(x => ({ ...x })), events: [], applications: [], balance: 15000 };
  }

  function saveB2B() {
    try { localStorage.setItem(D.BRAND_STORAGE_KEY, JSON.stringify(b2b)); } catch {}
  }

  let b2b = loadB2B();
  let tmr;
  function toast(msg) {
    const el = document.getElementById('b2b-toast');
    el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(tmr); tmr = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function render() {
    const clicks = b2b.events.filter(e => e.type === 'CPC_CLICK');
    const tryons = b2b.events.filter(e => e.type === 'SPONSORED_TRYON');
    const clickSpend = clicks.reduce((s, e) => s + (e.cost || 0), 0);
    const tryonSpend = tryons.reduce((s, e) => s + (e.cost || 0), 0);

    document.getElementById('b2b-balance').textContent = `NT$${b2b.balance.toLocaleString()}`;
    document.getElementById('b2b-sku-count').textContent = `${b2b.feed.length} SKU`;
    document.getElementById('b2b-click-count').textContent = `${clicks.length} 次`;
    document.getElementById('b2b-click-spend').textContent = `累計計費 NT$${clickSpend.toLocaleString()}`;
    document.getElementById('b2b-tryon-count').textContent = `${tryons.length} 次`;
    document.getElementById('b2b-tryon-spend').textContent = `累計贊助 NT$${tryonSpend.toLocaleString()}`;

    document.getElementById('b2b-feed-list').innerHTML = b2b.feed.map(p => {
      const eligible = p.qualityScore >= 0.75;
      return `
        <div class="p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs" style="background:${eligible ? '#f7f4ee' : '#faeae8'}; border-color:${eligible ? '#e3ddd2' : '#e7c4c0'};">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="font-mono text-[10px] text-[#667369]">${p.sku}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold" style="background:${eligible ? '#e4ece1' : '#faeae8'}; color:${eligible ? '#263d30' : '#b54035'};">${eligible ? `✓ 通過門檻 (${p.qualityScore.toFixed(2)})` : `✕ 低於 0.75 拒登 (${p.qualityScore.toFixed(2)})`}</span>
              ${p.sponsored ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#efe4d6] text-[#896742]">CPC $${p.cpcBid}</span>` : `<span class="px-2 py-0.5 rounded-full text-[10px] bg-[#f0ebe2] text-[#667369]">自然/聯盟</span>`}
            </div>
            <div class="font-bold mt-0.5">${p.brand} · ${p.name} — NT$${p.price.toLocaleString()}</div>
          </div>
          <button type="button" class="del-sku text-[11px] text-[#b54035] shrink-0" data-id="${p.id}">下架</button>
        </div>`;
    }).join('');
    document.querySelectorAll('.del-sku').forEach(b => b.addEventListener('click', () => {
      b2b.feed = b2b.feed.filter(x => x.id !== b.dataset.id); saveB2B(); render(); toast('已從授權 Feed 移除該 SKU。');
    }));

    const logEl = document.getElementById('b2b-events-log');
    logEl.innerHTML = b2b.events.length ? b2b.events.slice(0, 15).map(e =>
      `<div class="p-2 rounded-lg bg-[#f7f4ee] border border-[#e3ddd2]">[${e.time}] <strong>${e.type}</strong> | ${e.brand} (${e.sku}) | 扣款 NT$${e.cost}</div>`
    ).join('') : '<div class="text-[#667369] font-sans">尚無歸因事件。請至消費者前台「AI 穿搭 → 拍圖搜缺件」體驗點擊或贊助試穿！</div>';

    // ROI Calculator
    const orders = Math.max(100, Number(document.getElementById('roi-orders').value) || 1000);
    const aov = Math.max(300, Number(document.getElementById('roi-aov').value) || 1280);
    const baseRet = Math.round(orders * 0.234);
    const saved = Math.round(baseRet * 0.12);
    const benefit = Math.round(saved * aov * 0.60);
    const fee = orders >= 3000 ? 9900 : 5900;
    document.getElementById('roi-box').innerHTML = `
      <div class="flex justify-between"><span>估算原尺碼相關月退貨（23.4% 假設）：</span><strong class="tabular-nums">${baseRet} 件</strong></div>
      <div class="flex justify-between"><span>導入 AI 尺碼預估可減少退貨（12% 假設）：</span><strong class="tabular-nums text-[#263d30]">−${saved} 件 / 月</strong></div>
      <div class="flex justify-between"><span>估省逆物流＋保住毛利：</span><strong class="tabular-nums">NT$${benefit.toLocaleString()} / 月</strong></div>
      <div class="pt-1 border-t border-[#c8d6c4] flex justify-between font-bold"><span>對比建議月費 NT$${fee.toLocaleString()}：</span><span class="tabular-nums text-[#263d30]">估算 ROI ${(benefit / fee).toFixed(1)}×</span></div>`;
  }

  document.getElementById('btn-topup-balance').addEventListener('click', () => {
    b2b.balance += 10000; saveB2B(); render(); toast('✓ 已模擬儲值 NT$10,000 至品牌廣告帳戶！');
  });

  document.getElementById('form-add-sku').addEventListener('submit', e => {
    e.preventDefault();
    if (!e.target.checkValidity()) { e.target.querySelector(':invalid')?.focus(); return; }
    const score = Number(document.getElementById('sku-score').value) || 0.85;
    const grp = document.getElementById('sku-group').value;
    const silMap = { east_trench: 'trench', daan_knit: 'cardigan', xinyi_blazer: 'blazer' };
    const imgMap = { east_trench: 'tryon_trench', daan_knit: 'tryon_knit', xinyi_blazer: 'tryon_blazer' };
    b2b.feed.unshift({
      id: 'bf_' + Date.now(),
      sku: 'SKU-' + Math.floor(1000 + Math.random() * 9000),
      brand: document.getElementById('sku-brand').value.trim(),
      name: document.getElementById('sku-name').value.trim(),
      category: 'outerwear',
      silhouette: silMap[grp] || 'trench',
      color: '#C8B294',
      price: Number(document.getElementById('sku-price').value) || 2480,
      stock: 20,
      sponsored: true,
      qualityScore: score,
      cpcBid: Number(document.getElementById('sku-cpc').value) || 12,
      tryOnSponsored: document.getElementById('sku-spon-tryon').checked,
      tryOnFee: 9,
      styleGroup: grp,
      tryOnImageKey: imgMap[grp] || 'tryon_trench',
      weatherFit: '品牌授權平量建檔完成',
      sizeChart: [{ size: 'S', s: 39.5, c: 50, l: 96 }, { size: 'M', s: 42, c: 54, l: 100 }, { size: 'L', s: 44.5, c: 58, l: 104 }]
    });
    saveB2B(); e.target.reset(); render();
    toast(score >= 0.75 ? '✓ 已通過 ≥ 0.75 相容門檻並同步至消費者前台推薦流！' : '⚠️ 已加入 Feed，但因相容分 < 0.75，系統將自動攔截不曝光！');
  });

  document.getElementById('form-brand-apply').addEventListener('submit', e => {
    e.preventDefault();
    if (!e.target.checkValidity()) { e.target.querySelector(':invalid')?.focus(); return; }
    b2b.applications.unshift({ brand: document.getElementById('app-brand').value.trim(), url: document.getElementById('app-url').value.trim(), email: document.getElementById('app-email').value.trim(), time: new Date().toLocaleString('zh-TW') });
    saveB2B(); e.target.reset();
    toast('✓ 已送出品牌試投申請（示範紀錄已保存）！');
  });

  ['roi-orders', 'roi-aov'].forEach(id => document.getElementById(id).addEventListener('input', render));
  render();
})();
