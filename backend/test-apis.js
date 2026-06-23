require('dotenv').config();
const config = require('./src/config');

(async () => {
  const adzunaUrl = `${config.adzuna.baseUrl}/jobs/us/search/1?app_id=${config.adzuna.appId}&app_key=${config.adzuna.appKey}&what=developer&results_per_page=1`;
  const adzunaRes = await fetch(adzunaUrl);
  console.log('Adzuna:', adzunaRes.status, adzunaRes.ok ? 'OK' : await adzunaRes.text());

  const jsearchRes = await fetch(`${config.jsearch.baseUrl}/search?query=developer&page=1&num_pages=1`, {
    headers: {
      'X-RapidAPI-Key': config.jsearch.apiKey,
      'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
    },
  });
  console.log('JSearch:', jsearchRes.status, jsearchRes.ok ? 'OK' : await jsearchRes.text());
})();
