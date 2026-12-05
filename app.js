const express = require('express');
const path = require('path');
const weatherRoutes = require('./routes/weather');

const app = express();

// Custom middleware: request logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start} ms)`);
  });
  next();
});

// Built-in middleware: parse JSON and HTML form bodies
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Static files (index.html, style.css, script.js, images/)
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/api', weatherRoutes);

// 404 handler
app.use((req, res) => res.status(404).json({ error: 'Page not found' }));

// Error handler
app.use((err, req, res, next) => {
  console.error(err.message);
  const status = err.status || 500;
  res.status(status).json({
    error: err.expose ? err.message : 'Could not get weather. Try again.',
  });
});

module.exports = app;
