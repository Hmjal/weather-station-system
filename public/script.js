const form = document.getElementById('search-form');
const msg = document.getElementById('message');
const result = document.getElementById('result');
const $ = (id) => document.getElementById(id);

async function loadWeather(city) {
  msg.textContent = 'Loading...';
  try {
    const res = await fetch('/api/weather?city=' + encodeURIComponent(city));
    const data = await res.json();
    if (!res.ok) {
      result.hidden = true;
      msg.textContent = data.error;
      return;
    }
    msg.textContent = '';
    $('place').textContent = [data.city, data.region].filter(Boolean).join(', ');
    $('time').textContent = new Date(data.time).toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' });
    $('temp').textContent = data.temperature;
    $('feels').textContent = 'Feels like ' + data.feelsLike + '°C';
    $('hum').textContent = data.humidity;
    $('cond').textContent = data.conditions;
    $('wind').textContent = data.windSpeed;
    $('dir').textContent = 'Wind direction: ' + data.windDirection + '°';
    result.hidden = false;
  } catch {
    msg.textContent = 'Could not get weather. Try again.';
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  loadWeather(document.getElementById('city').value);
});

loadWeather('Pune');
