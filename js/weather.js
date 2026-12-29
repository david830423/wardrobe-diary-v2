// Wardrobe Diary v2 — Dynamic Timezone Date & Live Open-Meteo Weather Service (with transparent fallback)

window.WDWeather = (() => {
  const cache = new Map();

  // Dynamic real current date in specified IANA timezone (default Asia/Taipei, never hardcoded!)
  function getTodayISO(tz = 'Asia/Taipei') {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }

  function mapWeatherCodeToDesc(code) {
    if (code === 0) return '晴朗';
    if ([1, 2, 3].includes(code)) return '多雲時晴';
    if ([45, 48].includes(code)) return '有霧潮濕';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return '降雨陣雨';
    if (code >= 71 && code <= 77) return '降雪寒冷';
    if (code >= 95) return '雷陣雨';
    return '多雲';
  }

  function classifyWeatherKey(temp, humidity, rain) {
    if (rain >= 45 || (humidity >= 80 && temp >= 17 && temp <= 27)) return 'plum_rain';
    if (temp >= 28) return 'summer_ac';
    if (temp <= 16) return 'winter_wind';
    return 'cloudy_mild';
  }

  async function fetchCityWeather(cityId) {
    const city = window.WDData.CITY_CATALOG[cityId] || window.WDData.CITY_CATALOG.taipei;
    const cached = cache.get(city.id);
    if (cached && Date.now() - cached.fetchedAt < 10 * 60 * 1000) return cached;

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,weather_code&timezone=auto`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4500);
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const cur = data.current || {};
      const temp = Math.round(cur.temperature_2m ?? city.fallback.temp);
      const feel = Math.round(cur.apparent_temperature ?? temp);
      const humidity = Math.round(cur.relative_humidity_2m ?? city.fallback.humidity);
      const rain = Math.round(cur.precipitation_probability ?? city.fallback.rain);
      const cond = mapWeatherCodeToDesc(cur.weather_code);
      const key = classifyWeatherKey(temp, humidity, rain);
      const result = {
        cityId: city.id,
        cityLabel: city.label,
        tz: city.tz,
        temp, feel, humidity, rain, cond, key,
        source: 'live',
        updatedAt: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false }),
        fetchedAt: Date.now()
      };
      cache.set(city.id, result);
      return result;
    } catch {
      const fb = city.fallback;
      return {
        cityId: city.id,
        cityLabel: city.label,
        tz: city.tz,
        temp: fb.temp,
        feel: fb.feel,
        humidity: fb.humidity,
        rain: fb.rain,
        cond: fb.cond,
        key: fb.key,
        source: 'fallback',
        updatedAt: '示範備援資料',
        fetchedAt: Date.now()
      };
    }
  }

  return { getTodayISO, fetchCityWeather };
})();
