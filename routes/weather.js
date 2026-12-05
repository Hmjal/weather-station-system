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
    r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch {
    const e = new Error('Weather service unreachable');
    e.status = 502;
    throw e;
  }
  if (!r.ok) {
    const e = new Error('Weather service error');
    e.status = 502;
    throw e;
  }
  return r.json();
}

async function handler(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ error: errors.array()[0].msg });
    }
    const { city } = matchedData(req);

    const geo = await getJson(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
    );
    if (!geo.results || !geo.results.length) {
      return res.status(404).json({ error: `City "${city}" not found` });
    }
    const place = geo.results[0];

    const wx = await getJson(
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${place.latitude}&longitude=${place.longitude}` +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m' +
      '&timezone=auto'
    );
    const c = wx.current;

    res.json({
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
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/weather?city=Pune  (search form)
router.get('/weather', rules, handler);
// POST /api/weather  (form body: city=Pune)
router.post('/weather', rules, handler);

module.exports = router;
