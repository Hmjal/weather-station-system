const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../app');

// Simulate Open-Meteo so the test works offline
global.fetch = async (url) => {
  const u = String(url);
  if (u.includes('geocoding-api')) {
    return { ok: true, json: async () => u.includes('Pune')
      ? { results: [{ name: 'Pune', admin1: 'Maharashtra', country: 'India', latitude: 18.5, longitude: 73.8 }] }
      : {} };
  }
  return { ok: true, json: async () => ({ current: {
    temperature_2m: 30.6, apparent_temperature: 30.2, relative_humidity_2m: 31,
    weather_code: 0, wind_speed_10m: 5.9, wind_direction_10m: 14, time: '2026-12-05T16:45' } }) };
};

test('GET / serves the page (200)', async () => {
  await request(app).get('/').expect(200);
});
test('dummy image is served (200)', async () => {
  await request(app).get('/images/banner.svg').expect(200);
});
test('valid city returns weather (200)', async () => {
  const r = await request(app).get('/api/weather?city=Pune').expect(200);
  assert.strictEqual(r.body.city, 'Pune');
});
test('missing city returns 422', async () => {
  await request(app).get('/api/weather').expect(422);
});
test('invalid city @@123 returns 422', async () => {
  await request(app).get('/api/weather?city=@@123').expect(422);
});
test('unknown city returns 404', async () => {
  await request(app).get('/api/weather?city=Zzzzqx').expect(404);
});
test('unknown page returns 404', async () => {
  await request(app).get('/nope').expect(404);
});
