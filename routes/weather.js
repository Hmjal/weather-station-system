const express = require('express');
const { check, validationResult, matchedData } = require('express-validator');

const router = express.Router();

// Server-side validation rules
const rules = [
  check('city')
    .isString().withMessage('City is required').bail()
    .trim()
    .isLength({ min: 2, max: 50 }).withMessage('City must be 2-50 characters').bail()
    .matches(/^[\p{L}\p{M} .'-]+$/u).withMessage('City contains invalid characters'),
];

const CODES = {
  0: 'Clear Sky', 1: 'Mainly Clear', 2: 'Partly Cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Rime Fog', 51: 'Light Drizzle', 53: 'Drizzle', 55: 'Heavy Drizzle',
  61: 'Light Rain', 63: 'Rain', 65: 'Heavy Rain', 71: 'Light Snow', 73: 'Snow',
  75: 'Heavy Snow', 80: 'Rain Showers', 81: 'Heavy Showers', 82: 'Violent Showers',
  95: 'Thunderstorm', 96: 'Thunderstorm with Hail', 99: 'Severe Thunderstorm',
};

async function getJson(url) {
  let r;
  try {
    r = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'WeatherStation/1.0' },
    });
  } catch (err) {
    console.error(`Upstream fetch failed (${url}):`, err.message);
    const e = new Error('Weather service unreachable');
    e.status = 502;
    throw e;
  }
  if (!r.ok) {
    console.error(`Upstream HTTP ${r.status} (${url})`);
    const e = new Error(`Weather service error (${r.status})`);
    e.status = 502;
    throw e;
  }
  return r.json();
}

async function fetchFromOpenMeteo(city) {
  const geo = await getJson(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
  );
  if (!geo.results || !geo.results.length) {
    return null;
  }
  const place = geo.results[0];

  const wx = await getJson(
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${place.latitude}&longitude=${place.longitude}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m' +
    '&timezone=auto'
  );
  const c = wx.current;

  return {
    city: place.name,
    region: place.admin1 || '',
    country: place.country || '',
    temperature: c.temperature_2m,
    feelsLike: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    windSpeed: c.wind_speed_10m,
    windDirection: c.wind_direction_10m,
    conditions: CODES[c.weather_code] || 'Unknown',
    time: c.time,
  };
}

async function fetchFromWttr(city) {
  const data = await getJson(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
  const cur = data.current_condition && data.current_condition[0];
  const area = (data.nearest_area && data.nearest_area[0]) || {};
  if (!cur) {
    return null;
  }

  return {
    city: (area.areaName && area.areaName[0] && area.areaName[0].value) || city,
    region: (area.region && area.region[0] && area.region[0].value) || '',
    country: (area.country && area.country[0] && area.country[0].value) || '',
    temperature: Number(cur.temp_C),
    feelsLike: Number(cur.FeelsLikeC),
    humidity: Number(cur.humidity),
    windSpeed: Number(cur.windspeedKmph),
    windDirection: Number(cur.winddirDegree),
    conditions: (cur.weatherDesc && cur.weatherDesc[0] && cur.weatherDesc[0].value) || 'Unknown',
    time: new Date().toISOString(),
  };
}

async function handler(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ error: errors.array()[0].msg });
    }
    const { city } = matchedData(req);

    let weather;
    try {
      weather = await fetchFromOpenMeteo(city);
    } catch (err) {
      if (err.status !== 502) throw err;
      console.warn(`Open-Meteo failed (${err.message}), falling back to wttr.in`);
      weather = await fetchFromWttr(city);
    }

    if (!weather) {
      return res.status(404).json({ error: `City "${city}" not found` });
    }

    res.json(weather);
  } catch (err) {
    next(err);
  }
}

// GET /api/weather?city=Pune  (search form)
router.get('/weather', rules, handler);
// POST /api/weather  (form body: city=Pune)
router.post('/weather', rules, handler);

module.exports = router;
