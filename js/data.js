// Wardrobe Diary v2 — Core Domain Data, Studio Photography Catalog, Multi-Home Locations, Resale Market & Fitting Studio

window.WDData = (() => {
  const STORAGE_KEY = 'wardrobe_diary_v4_multi_home_resale';
  const BRAND_STORAGE_KEY = 'wardrobe_diary_v4_b2b_portal';

  const IMG_ASSETS = {
    // Editorial Hero & Feature Photography
    hero_editorial: './assets/hero_editorial_woman.jpg',
    flatlay_card: './assets/flatlay_outfit_card.jpg',
    closet_rack: './assets/closet_rack_beige.jpg',
    boutique_closet: './assets/boutique_closet.jpg',
    // Street-Style Visual Search Presets
    east_trench: './assets/east_trench.jpg',
    daan_knit: './assets/daan_knit.jpg',
    xinyi_blazer: './assets/xinyi_blazer.jpg',
    // Virtual Fitting Room Studio Portraits
    tryon_base: './assets/tryon_base.jpg',
    tryon_trench: './assets/tryon_trench.jpg',
    tryon_knit: './assets/tryon_knit.jpg',
    tryon_blazer: './assets/tryon_blazer.jpg',
    // Studio Ghost-Mannequin Garment Photography (#F7F4EE Alabaster)
    item_white_shirt: './assets/item_white_shirt.jpg',
    item_navy_trousers: './assets/item_navy_trousers.jpg',
    item_khaki_trench: './assets/item_khaki_trench.jpg',
    item_black_windbreaker: './assets/item_black_windbreaker.jpg',
    item_oatmeal_cardigan: './assets/item_oatmeal_cardigan.jpg',
    item_terracotta_blazer: './assets/item_terracotta_blazer.jpg',
    item_ivory_tee: './assets/item_ivory_tee.jpg',
    item_denim_jeans: './assets/item_denim_jeans.jpg',
    item_chelsea_boots: './assets/item_chelsea_boots.jpg',
    item_cognac_bag: './assets/item_cognac_bag.jpg',
    item_grey_sweatshirt: './assets/item_grey_sweatshirt.jpg',
    item_olive_top: './assets/item_olive_top.jpg',
    item_charcoal_trousers: './assets/item_charcoal_trousers.jpg',
    item_ivory_trousers: './assets/item_ivory_trousers.jpg',
    item_suede_boots: './assets/item_suede_boots.jpg'
  };

  // Real city coordinates for live Open-Meteo weather lookup + fallback microclimate profiles
  const CITY_CATALOG = {
    taipei: { id: 'taipei', label: '台北 · 信義區', region: '台灣', lat: 25.033, lon: 121.565, tz: 'Asia/Taipei', fallback: { temp: 21, feel: 20, humidity: 84, rain: 70, cond: '陰有陣雨', key: 'plum_rain' } },
    taichung: { id: 'taichung', label: '台中 · 西區', region: '台灣', lat: 24.147, lon: 120.673, tz: 'Asia/Taipei', fallback: { temp: 24, feel: 24, humidity: 65, rain: 15, cond: '多雲時晴', key: 'cloudy_mild' } },
    kaohsiung: { id: 'kaohsiung', label: '高雄 · 左營區', region: '台灣', lat: 22.687, lon: 120.293, tz: 'Asia/Taipei', fallback: { temp: 28, feel: 30, humidity: 72, rain: 10, cond: '晴朗偏熱', key: 'summer_ac' } },
    los_angeles: { id: 'los_angeles', label: '美國 · 洛杉磯', region: '美國', lat: 34.052, lon: -118.244, tz: 'America/Los_Angeles', fallback: { temp: 18, feel: 17, humidity: 48, rain: 10, cond: '晴朗乾燥溫差大', key: 'cloudy_mild' } },
    new_york: { id: 'new_york', label: '美國 · 紐約', region: '美國', lat: 40.713, lon: -74.006, tz: 'America/New_York', fallback: { temp: 6, feel: 3, humidity: 62, rain: 30, cond: '乾冷微風', key: 'winter_wind' } },
    san_francisco: { id: 'san_francisco', label: '美國 · 舊金山', region: '美國', lat: 37.775, lon: -122.419, tz: 'America/Los_Angeles', fallback: { temp: 13, feel: 11, humidity: 74, rain: 35, cond: '海風微涼有霧', key: 'winter_wind' } },
    tokyo: { id: 'tokyo', label: '日本 · 東京', region: '日本', lat: 35.676, lon: 139.650, tz: 'Asia/Tokyo', fallback: { temp: 10, feel: 8, humidity: 55, rain: 20, cond: '乾冷晴朗', key: 'winter_wind' } }
  };

  // Multi-Home Custom Closets (default: Taiwan Home + US Home; users can add/edit/delete freely)
  const DEFAULT_HOMES = [
    { id: 'home_tw', name: '台灣・台北家', icon: '🇹🇼', cityId: 'taipei', note: '主力衣櫃（潮濕多雨＋機車通勤）' },
    { id: 'home_us', name: '美國・洛杉磯家', icon: '🇺🇸', cityId: 'los_angeles', note: '北美常住／出差衣櫃（乾爽溫差大）' }
  ];

  const STATUS_META = {
    available: { label: '可穿', short: '✓ 可穿', bg: '#e4ece1', color: '#263d30' },
    laundry: { label: '待洗', short: '🧺 待洗', bg: '#f5eadb', color: '#9a7448' },
    dryclean: { label: '送洗中', short: '🧼 送洗', bg: '#e8edf1', color: '#465c70' },
    lent: { label: '已借出', short: '🤝 借出', bg: '#ede9f2', color: '#5b4b75' },
    stored: { label: '換季收納', short: '📦 收納', bg: '#eceae4', color: '#667369' },
    resale: { label: '考慮轉售', short: '🏷️ 想賣', bg: '#faeae8', color: '#b54035' },
    listed: { label: '二手上架中', short: '🛍️ 上架中', bg: '#f6e7d4', color: '#8f5d24' },
    sold: { label: '二手已售出', short: '💰 已售出', bg: '#dce9e2', color: '#1d5c42' }
  };

  const CONDITION_META = {
    new_tag: { label: '全新含吊牌', factor: 0.72 },
    like_new: { label: '九五成新（極少穿）', factor: 0.58 },
    good: { label: '九成新（保養良好）', factor: 0.45 },
    used: { label: '八成新（正常使用痕跡）', factor: 0.32 }
  };

  const CAT_LABELS = { outerwear: '外套', top: '上衣', bottom: '下著', accessory: '鞋包配件' };
  const OCCASION_LABELS = { commute: '日常通勤', scooter: '機車防風', business: '商務會議', weekend: '週末約會' };
  const STYLE_LABELS = { minimal: '極簡俐落', relaxed: '日系寬鬆', smart: '都會優雅' };

  const WEATHER_MODES = {
    plum_rain: { label: '濕雨鋒面', tip: '高濕度且易降雨，優先防潑水外層與透氣內搭，避開拖地淺色褲腳。', needWp: true },
    cloudy_mild: { label: '多雲微涼溫差', tip: '早晚溫差明顯，建議輕外罩疊穿，室內外穿脫自如。', needWp: false },
    summer_ac: { label: '炎熱＋強冷氣房', tip: '戶外炎熱、室內冷氣強，以透氣純棉上衣配輕薄防風層最實用。', needWp: false },
    winter_wind: { label: '乾冷／季風降溫', tip: '氣溫偏低或風大，鎖定防風防寒外層與保暖針織內搭。', needWp: true }
  };

  // Virtual Fitting Studio Metadata (Multi-Angle Turnaround Preview + Fabric/Color Palette)
  const FITTING_ANGLES = [
    { id: 'front', deg: '0°', label: '正面全身', note: '檢視肩線落點、衣長比例與領口層次', transform: 'scale(1)' },
    { id: 'angle45', deg: '45°', label: '側身剪裁', note: '檢視袖籠活動空間與腰身垂墜線條（Phase 2 多視角預覽示意）', transform: 'scale(1.03) translateX(-2%)' },
    { id: 'angle270', deg: '3/4', label: '走動擺幅', note: '檢視衣擺自然垂墜與跨步俐落度（Phase 2 多視角預覽示意）', transform: 'scale(1.04) translateX(2%)' },
    { id: 'back', deg: '180°', label: '背面廓形', note: '檢視後背開衩、肩背平順度與長度覆蓋（Phase 2 多視角預覽示意）', transform: 'scale(1.02) scaleX(-1)' }
  ];

  const FITTING_SWATCHES = [
    { id: 'orig', label: '原色典藏', hex: '#C8B294', filter: 'none', fabricHint: '原版布料光澤' },
    { id: 'warm', label: '暖杏沙色', hex: '#DECBB1', filter: 'sepia(0.14) brightness(1.05) saturate(0.95)', fabricHint: '柔和暖調亞麻感' },
    { id: 'olive', label: '霧林橄欖', hex: '#60755F', filter: 'hue-rotate(38deg) saturate(0.86) contrast(1.02)', fabricHint: '低飽和自然大地調' },
    { id: 'slate', label: '都會冷炭', hex: '#3B4248', filter: 'saturate(0.32) contrast(1.08) brightness(0.93)', fabricHint: '極簡商務冷色調' }
  ];

  // Starter Capsule Items (explicitly tagged isDemo: true, each with bespoke studio photography)
  const CAPSULE_TEMPLATES = [
    // Taiwan Home
    { id: 'c1', homeId: 'home_tw', name: '高支棉純白寬鬆襯衫', category: 'top', silhouette: 'shirt', color: '#F5F4F0', colorName: '純白', fabric: '100% 純棉', season: '四季', style: 'minimal', size: 'M', price: 1180, wears: 12, status: 'available', care: '機洗裝袋', waterproof: false, breathable: true, favorite: true, photoUrl: IMG_ASSETS.item_white_shirt, isDemo: true },
    { id: 'c2', homeId: 'home_tw', name: '垂墜感深海藍落地寬褲', category: 'bottom', silhouette: 'trousers', color: '#243144', colorName: '深海藍', fabric: '抗皺西裝料', season: '四季', style: 'minimal', size: 'M', price: 1580, wears: 15, status: 'available', care: '機洗裝袋', waterproof: false, breathable: true, favorite: true, photoUrl: IMG_ASSETS.item_navy_trousers, isDemo: true },
    { id: 'c3', homeId: 'home_tw', name: '防潑水霧黑機車連帽外套', category: 'outerwear', silhouette: 'windbreaker', color: '#2E3238', colorName: '霧黑', fabric: '防潑水機能尼龍', season: '春秋', style: 'minimal', size: 'M', price: 2480, wears: 9, status: 'available', care: '防潑水擦拭', waterproof: true, breathable: true, favorite: false, photoUrl: IMG_ASSETS.item_black_windbreaker, isDemo: true },
    { id: 'c4', homeId: 'home_tw', name: '280g 重磅米白素面短 T', category: 'top', silhouette: 'tee', color: '#EFECE4', colorName: '米白', fabric: '重磅純棉', season: '四季', style: 'relaxed', size: 'M', price: 690, wears: 18, status: 'available', care: '機洗裝袋', waterproof: false, breathable: true, favorite: true, photoUrl: IMG_ASSETS.item_ivory_tee, isDemo: true },
    { id: 'c5', homeId: 'home_tw', name: '中腰復古藍直筒牛仔褲', category: 'bottom', silhouette: 'jeans', color: '#4B698A', colorName: '丹寧藍', fabric: '純棉丹寧', season: '四季', style: 'relaxed', size: 'M', price: 1680, wears: 10, status: 'available', care: '反面冷水機洗', waterproof: false, breathable: false, favorite: false, photoUrl: IMG_ASSETS.item_denim_jeans, isDemo: true },
    { id: 'c6', homeId: 'home_tw', name: '防潑水霧面切爾西短靴', category: 'accessory', silhouette: 'boots', color: '#2A2624', colorName: '深黑', fabric: '防潑水皮革', season: '冬季', style: 'minimal', size: '24', price: 2890, wears: 8, status: 'available', care: '乾布擦拭上油', waterproof: true, breathable: false, favorite: true, photoUrl: IMG_ASSETS.item_chelsea_boots, isDemo: true },
    { id: 'c7', homeId: 'home_tw', name: '柔霧灰微寬版圓領衛衣', category: 'top', silhouette: 'tee', color: '#9BA0A6', colorName: '霧灰', fabric: '棉混紡刷毛', season: '冬季', style: 'relaxed', size: 'L', price: 1280, wears: 1, status: 'laundry', care: '機洗裝袋', waterproof: false, breathable: false, favorite: false, photoUrl: IMG_ASSETS.item_grey_sweatshirt, isDemo: true },
    { id: 'c8', homeId: 'home_tw', name: '焦糖皮革通勤斜背包', category: 'accessory', silhouette: 'bag', color: '#8C5332', colorName: '焦糖棕', fabric: '植鞣牛皮', season: '四季', style: 'smart', size: 'F', price: 3200, wears: 14, status: 'available', care: '防潮收納', waterproof: true, breathable: true, favorite: true, photoUrl: IMG_ASSETS.item_cognac_bag, isDemo: true },
    { id: 'c9', homeId: 'home_tw', name: '橄欖綠棉麻圓領針織上衣', category: 'top', silhouette: 'tee', color: '#60755F', colorName: '橄欖綠', fabric: '棉麻混紡', season: '春秋', style: 'relaxed', size: 'M', price: 1390, wears: 1, status: 'resale', care: '手洗陰乾', waterproof: false, breathable: true, favorite: false, photoUrl: IMG_ASSETS.item_olive_top, isDemo: true },
    { id: 'c12', homeId: 'home_tw', name: '象牙白亞麻打褶寬褲', category: 'bottom', silhouette: 'trousers', color: '#EAE4D8', colorName: '象牙白', fabric: '亞麻混紡', season: '夏季', style: 'smart', size: 'M', price: 1480, wears: 1, status: 'available', care: '手洗陰乾', waterproof: false, breathable: true, favorite: false, photoUrl: IMG_ASSETS.item_ivory_trousers, isDemo: true },
    // US Home
    { id: 'u_us1', homeId: 'home_us', name: '燕麥色粗針織開襟毛衣', category: 'outerwear', silhouette: 'cardigan', color: '#D7C8B4', colorName: '燕麥色', fabric: '美麗諾羊毛混紡', season: '冬季', style: 'relaxed', size: 'M', price: 2450, wears: 6, status: 'available', care: '建議乾洗', waterproof: false, breathable: true, favorite: true, photoUrl: IMG_ASSETS.item_oatmeal_cardigan, isDemo: true },
    { id: 'u_us2', homeId: 'home_us', name: '有機棉奶油白極簡短 T', category: 'top', silhouette: 'tee', color: '#F4F0E8', colorName: '奶油白', fabric: '有機純棉', season: '四季', style: 'minimal', size: 'M', price: 890, wears: 11, status: 'available', care: '機洗', waterproof: false, breathable: true, favorite: true, photoUrl: IMG_ASSETS.item_ivory_tee, isDemo: true },
    { id: 'u_us3', homeId: 'home_us', name: '炭灰羊毛混紡直筒長褲', category: 'bottom', silhouette: 'trousers', color: '#454A4F', colorName: '炭灰', fabric: '羊毛混紡', season: '冬季', style: 'smart', size: 'M', price: 2680, wears: 7, status: 'available', care: '建議乾洗', waterproof: false, breathable: true, favorite: false, photoUrl: IMG_ASSETS.item_charcoal_trousers, isDemo: true },
    { id: 'u_us4', homeId: 'home_us', name: '霧棕小牛皮切爾西短靴', category: 'accessory', silhouette: 'boots', color: '#7D6048', colorName: '霧棕', fabric: '防潑水小牛皮', season: '秋冬', style: 'relaxed', size: '24', price: 3600, wears: 5, status: 'available', care: '鞋刷乾布保養', waterproof: true, breathable: false, favorite: false, photoUrl: IMG_ASSETS.item_suede_boots, isDemo: true },
    { id: 'u_us5', homeId: 'home_us', name: '美式刷色高腰寬版牛仔褲', category: 'bottom', silhouette: 'jeans', color: '#5F7A97', colorName: '水洗藍', fabric: '12oz 純棉丹寧', season: '四季', style: 'relaxed', size: 'M', price: 2180, wears: 2, status: 'resale', care: '冷水機洗', waterproof: false, breathable: false, favorite: false, photoUrl: IMG_ASSETS.item_denim_jeans, isDemo: true }
  ];

  // Community Secondhand Circular Shop Seed Listings (honestly marked isDemo: true)
  const SECONDHAND_SEED_LISTINGS = [
    {
      id: 'sh_1', seller: '林小安（台北大安）', isOwn: false, isDemo: true, region: '台灣', homeLabel: '🇹🇼 台灣出貨',
      name: 'STUDIO DOE 防潑水卡其長版風衣', category: 'outerwear', silhouette: 'trench', color: '#C8B294', colorName: '暖卡其',
      fabric: '防潑水斜紋棉', season: '春秋', style: 'smart', size: 'M', originalPrice: 3680, askPrice: 1850,
      wears: 3, condition: 'like_new', waterproof: true, breathable: true, photoUrl: IMG_ASSETS.item_khaki_trench,
      tryOnImageKey: 'tryon_trench',
      note: '衣櫃紀錄僅穿過 3 次，換季整理割愛。肩寬 42cm 適合 158–168cm。', status: 'active'
    },
    {
      id: 'sh_2', seller: 'Claire Chen（加州爾灣）', isOwn: false, isDemo: true, region: '美國', homeLabel: '🇺🇸 美國出貨',
      name: 'COS 陶土棕羊毛俐落西裝外套', category: 'outerwear', silhouette: 'blazer', color: '#A65437', colorName: '陶土棕',
      fabric: '羊毛混紡', season: '秋冬', style: 'smart', size: 'M', originalPrice: 5200, askPrice: 2480,
      wears: 2, condition: 'like_new', waterproof: false, breathable: true, photoUrl: IMG_ASSETS.item_terracotta_blazer,
      tryOnImageKey: 'tryon_blazer',
      note: '美國購回僅簡報穿過 2 次，送洗保養完畢，版型非常挺。', status: 'active'
    },
    {
      id: 'sh_3', seller: 'Mia Wu（台中西屯）', isOwn: false, isDemo: true, region: '台灣', homeLabel: '🇹🇼 台灣出貨',
      name: '日系純棉亞麻燕麥色開襟針織衫', category: 'outerwear', silhouette: 'cardigan', color: '#D7C8B4', colorName: '燕麥色',
      fabric: '棉麻針織', season: '春秋', style: 'relaxed', size: 'M', originalPrice: 1890, askPrice: 820,
      wears: 4, condition: 'good', waterproof: false, breathable: true, photoUrl: IMG_ASSETS.item_oatmeal_cardigan,
      tryOnImageKey: 'tryon_knit',
      note: '冷氣房超好搭，因為又買了類似色，靠衣櫥日記整理出來流通。', status: 'active'
    },
    {
      id: 'sh_4', seller: 'Kiki（台北信義）', isOwn: false, isDemo: true, region: '台灣', homeLabel: '🇹🇼 台灣出貨',
      name: '純白高支棉防皺通勤襯衫', category: 'top', silhouette: 'shirt', color: '#F6F5F1', colorName: '純白',
      fabric: '100% 純棉', season: '四季', style: 'minimal', size: 'M', originalPrice: 1280, askPrice: 550,
      wears: 1, condition: 'new_tag', waterproof: false, breathable: true, photoUrl: IMG_ASSETS.item_white_shirt,
      tryOnImageKey: 'tryon_base',
      note: '買重複了只下水一次，讓給需要白襯衫的人。', status: 'active'
    }
  ];

  // Visual Search Street-Style Presets
  const SHOP_PRESETS = {
    east_trench: {
      title: '台北東區街拍 · 卡其風衣層次', imageKey: 'east_trench', styleGroup: 'east_trench',
      garments: [
        { label: '卡其防潑水中長版風衣', category: 'outerwear', silhouette: 'trench', color: '#C8B294', photoUrl: IMG_ASSETS.item_khaki_trench, box: { left: 28, top: 28, width: 44, height: 46 } },
        { label: '純白寬鬆襯衫', category: 'top', silhouette: 'shirt', color: '#F5F4F0', photoUrl: IMG_ASSETS.item_white_shirt, box: { left: 43, top: 30, width: 15, height: 19 } },
        { label: '深海藍落地寬褲', category: 'bottom', silhouette: 'trousers', color: '#243144', photoUrl: IMG_ASSETS.item_navy_trousers, box: { left: 40, top: 50, width: 22, height: 42 } }
      ]
    },
    daan_knit: {
      title: '大安區咖啡廳 · 燕麥開襟穿搭', imageKey: 'daan_knit', styleGroup: 'daan_knit',
      garments: [
        { label: '燕麥色針織開襟毛衣', category: 'outerwear', silhouette: 'cardigan', color: '#D7C8B4', photoUrl: IMG_ASSETS.item_oatmeal_cardigan, box: { left: 32, top: 35, width: 34, height: 29 } },
        { label: '米白重磅短 T', category: 'top', silhouette: 'tee', color: '#EFECE4', photoUrl: IMG_ASSETS.item_ivory_tee, box: { left: 43, top: 37, width: 14, height: 17 } },
        { label: '復古藍直筒牛仔褲', category: 'bottom', silhouette: 'jeans', color: '#4B698A', photoUrl: IMG_ASSETS.item_denim_jeans, box: { left: 38, top: 54, width: 22, height: 38 } }
      ]
    },
    xinyi_blazer: {
      title: '信義區都會通勤 · 陶土西裝外套', imageKey: 'xinyi_blazer', styleGroup: 'xinyi_blazer',
      garments: [
        { label: '陶土棕俐落西裝外套', category: 'outerwear', silhouette: 'blazer', color: '#A65437', photoUrl: IMG_ASSETS.item_terracotta_blazer, box: { left: 30, top: 28, width: 37, height: 32 } },
        { label: '純白高支棉襯衫', category: 'top', silhouette: 'shirt', color: '#F5F4F0', photoUrl: IMG_ASSETS.item_white_shirt, box: { left: 43, top: 29, width: 14, height: 18 } },
        { label: '深色高腰西裝寬褲', category: 'bottom', silhouette: 'trousers', color: '#243144', photoUrl: IMG_ASSETS.item_navy_trousers, box: { left: 37, top: 48, width: 23, height: 40 } }
      ]
    }
  };

  // Authorized Partner & Organic Product Feed (shared with brand.html B2B portal)
  const DEFAULT_BRAND_FEED = [
    {
      id: 'bf_1', sku: 'SD-TR-2026', brand: 'STUDIO DOE（授權示範）', name: '防潑水輕量抗皺卡其風衣',
      category: 'outerwear', silhouette: 'trench', color: '#C8B294', fabric: '防潑水斜紋棉', price: 3480, stock: 24,
      sponsored: true, qualityScore: 0.91, cpcBid: 12, tryOnSponsored: true, tryOnFee: 9,
      styleGroup: 'east_trench', tryOnImageKey: 'tryon_trench', photoUrl: IMG_ASSETS.item_khaki_trench,
      weatherFit: '防潑水斜紋布＋透氣背衩，適合台北濕雨溫差',
      sizeChart: [{ size: 'S', s: 39.5, c: 50, l: 96 }, { size: 'M', s: 42, c: 54, l: 100 }, { size: 'L', s: 44.5, c: 58, l: 104 }]
    },
    {
      id: 'bf_2', sku: 'PM-JK-091', brand: 'PLAIN-ME（聯盟示範）', name: '棉質防風短版卡其外套',
      category: 'outerwear', silhouette: 'trench', color: '#BFA787', fabric: '防風高密棉', price: 2680, stock: 18,
      sponsored: false, qualityScore: 0.86, cpcBid: 0, tryOnSponsored: false, tryOnFee: 0,
      styleGroup: 'east_trench', tryOnImageKey: 'tryon_trench', photoUrl: IMG_ASSETS.item_khaki_trench,
      weatherFit: '短版輕防風，機車通勤不易捲擺',
      sizeChart: [{ size: 'S', s: 40, c: 51, l: 68 }, { size: 'M', s: 42, c: 55, l: 71 }, { size: 'L', s: 44.5, c: 58, l: 74 }]
    },
    {
      id: 'bf_3', sku: 'MQ-KN-304', brand: 'MEIER.Q（授權示範）', name: '透氣親膚燕麥寬版開襟衫',
      category: 'outerwear', silhouette: 'cardigan', color: '#D7C8B4', fabric: '純棉針織', price: 1680, stock: 31,
      sponsored: true, qualityScore: 0.89, cpcBid: 11, tryOnSponsored: true, tryOnFee: 9,
      styleGroup: 'daan_knit', tryOnImageKey: 'tryon_knit', photoUrl: IMG_ASSETS.item_oatmeal_cardigan,
      weatherFit: '純棉針織不悶熱，冷氣房與溫差必備',
      sizeChart: [{ size: 'S', s: 40, c: 51, l: 60 }, { size: 'M', s: 42.5, c: 55, l: 63 }, { size: 'L', s: 45, c: 59, l: 66 }]
    },
    {
      id: 'bf_4', sku: 'MB-BZ-512', brand: 'MO-BO（授權示範）', name: '抗皺涼感陶土棕俐落西外',
      category: 'outerwear', silhouette: 'blazer', color: '#A65437', fabric: '抗皺涼感紗線', price: 2780, stock: 15,
      sponsored: true, qualityScore: 0.90, cpcBid: 14, tryOnSponsored: true, tryOnFee: 10,
      styleGroup: 'xinyi_blazer', tryOnImageKey: 'tryon_blazer', photoUrl: IMG_ASSETS.item_terracotta_blazer,
      weatherFit: '抗皺涼感紗線，塞車廂取出依然挺拔',
      sizeChart: [{ size: 'S', s: 39, c: 49, l: 69 }, { size: 'M', s: 41.5, c: 53, l: 72 }, { size: 'L', s: 44, c: 57, l: 75 }]
    }
  ];

  // Quick lookup map to upgrade existing localStorage items cleanly with studio photography
  const STUDIO_PHOTO_BY_ID = {};
  [...CAPSULE_TEMPLATES, ...SECONDHAND_SEED_LISTINGS, ...DEFAULT_BRAND_FEED].forEach(it => {
    if (it.id && it.photoUrl) STUDIO_PHOTO_BY_ID[it.id] = it.photoUrl;
  });

  return {
    STORAGE_KEY, BRAND_STORAGE_KEY, IMG_ASSETS, CITY_CATALOG, DEFAULT_HOMES,
    STATUS_META, CONDITION_META, CAT_LABELS, OCCASION_LABELS, STYLE_LABELS,
    WEATHER_MODES, FITTING_ANGLES, FITTING_SWATCHES,
    CAPSULE_TEMPLATES, SECONDHAND_SEED_LISTINGS, SHOP_PRESETS, DEFAULT_BRAND_FEED, STUDIO_PHOTO_BY_ID
  };
})();
