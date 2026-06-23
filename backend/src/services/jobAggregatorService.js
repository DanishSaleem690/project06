const config = require('../config');
const db = require('../config/database');

const normalizeLocation = (location = '') => {
  const trimmed = location.trim();
  if (!trimmed) return '';
  const aliases = {
    islamabd: 'Islamabad',
    islambad: 'Islamabad',
    islamabda: 'Islamabad',
    islamabad: 'Islamabad',
    karachi: 'Karachi',
    lahor: 'Lahore',
    nyc: 'New York',
    'new york city': 'New York',
    uk: 'United Kingdom',
  };
  return aliases[trimmed.toLowerCase()] || trimmed;
};

const detectRemoteType = (description, location) => {
  const text = `${description || ''} ${location || ''}`.toLowerCase();
  if (text.includes('remote') && !text.includes('hybrid')) return 'remote';
  if (text.includes('hybrid')) return 'hybrid';
  if (text.includes('on-site') || text.includes('onsite') || text.includes('in-office')) return 'onsite';
  return 'unknown';
};

const parseSalary = (salaryStr) => {
  if (!salaryStr) return { min: null, max: null };
  const numbers = salaryStr.match(/[\d,]+/g);
  if (!numbers) return { min: null, max: null };
  const parsed = numbers.map((n) => parseInt(n.replace(/,/g, ''), 10));
  return { min: Math.min(...parsed), max: Math.max(...parsed) };
};

const UNSUPPORTED_ADZUNA_COUNTRIES = new Set(['pk']);

const resolveAdzunaCountry = (location = '') => {
  const loc = location.toLowerCase().trim();
  if (!loc) return { country: 'us', where: '', unsupported: false };
  const countryMap = [
    { keys: ['pakistan', 'karachi', 'lahore', 'islamabad', 'rawalpindi'], country: 'pk' },
    { keys: ['united kingdom', 'uk', 'london', 'manchester', 'birmingham'], country: 'gb' },
    { keys: ['canada', 'toronto', 'vancouver', 'montreal'], country: 'ca' },
    { keys: ['australia', 'sydney', 'melbourne'], country: 'au' },
    { keys: ['india', 'mumbai', 'bangalore', 'delhi', 'hyderabad'], country: 'in' },
    { keys: ['germany', 'berlin', 'munich'], country: 'de' },
    { keys: ['france', 'paris'], country: 'fr' },
    { keys: ['uae', 'dubai', 'abu dhabi'], country: 'ae' },
  ];
  for (const entry of countryMap) {
    if (entry.keys.some((k) => loc.includes(k))) {
      return {
        country: entry.country,
        where: location.trim(),
        unsupported: UNSUPPORTED_ADZUNA_COUNTRIES.has(entry.country),
      };
    }
  }
  return { country: 'us', where: location.trim(), unsupported: false };
};

const fetchAdzunaByCountry = async (country, query, where = '', page = 1) => {
  let url = `${config.adzuna.baseUrl}/jobs/${country}/search/${page}?app_id=${config.adzuna.appId}&app_key=${config.adzuna.appKey}&what=${encodeURIComponent(query)}&results_per_page=50`;
  if (where) url += `&where=${encodeURIComponent(where)}`;

  const response = await fetch(url);
  if (!response.ok) return [];
  const data = await response.json();

  return (data.results || []).map((job) => ({
    externalId: `adzuna_${country}_${job.id}`,
    title: job.title,
    company: job.company?.display_name || 'Unknown',
    location: job.location?.display_name || '',
    salary: job.salary_min && job.salary_max
      ? `$${job.salary_min.toLocaleString()} - $${job.salary_max.toLocaleString()}`
      : job.salary_is_predicted ? 'Salary not disclosed' : '',
    salaryMin: job.salary_min,
    salaryMax: job.salary_max,
    description: job.description,
    requirements: job.description,
    jobType: job.contract_type || 'full-time',
    remoteType: detectRemoteType(job.description, job.location?.display_name),
    source: 'adzuna',
    applyUrl: job.redirect_url,
    postedAt: job.created ? new Date(job.created) : new Date(),
    rawData: job,
  }));
};

const fetchAdzunaRegionalFallback = async (query, location) => {
  const expandedQuery = `${query} ${location}`.trim();
  const fallbackCountries = ['in', 'gb', 'us', 'de'];
  const allJobs = [];
  const seen = new Set();

  for (const country of fallbackCountries) {
    try {
      const jobs = await fetchAdzunaByCountry(country, expandedQuery, '', 1);
      for (const job of jobs) {
        const key = `${job.title}_${job.company}`.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          allJobs.push(job);
        }
      }
    } catch (err) {
      console.error(`Adzuna fallback ${country} error:`, err.message);
    }
  }
  return allJobs;
};

const fetchFromAdzuna = async (query = 'software developer', location = '', page = 1) => {
  if (!config.adzuna.appId || !config.adzuna.appKey) {
    console.warn('Adzuna API credentials not configured');
    return [];
  }

  const { country, where, unsupported } = resolveAdzunaCountry(location);

  try {
    if (unsupported) {
      return [];
    }
    return await fetchAdzunaByCountry(country, query, where, page);
  } catch (error) {
    console.error('Adzuna fetch error:', error.message);
    return [];
  }
};

const matchesLocationFilter = (text, location) => {
  if (!location?.trim()) return true;
  const loc = location.toLowerCase();
  const content = (text || '').toLowerCase();
  const terms = [loc, 'pakistan', 'remote', 'worldwide', 'global', 'anywhere'];
  return terms.some((t) => content.includes(t));
};

const fetchFromRemotive = async (query, location = '') => {
  try {
    const url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=50`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();

    return (data.jobs || [])
      .filter((job) => matchesLocationFilter(
        `${job.title} ${job.candidate_required_location} ${job.description}`,
        location
      ))
      .map((job) => ({
        externalId: `remotive_${job.id}`,
        title: job.title,
        company: job.company_name || 'Unknown',
        location: job.candidate_required_location || 'Remote',
        salary: job.salary || '',
        salaryMin: null,
        salaryMax: null,
        description: job.description,
        requirements: job.tags?.join(', ') || job.description,
        jobType: job.job_type || 'full-time',
        remoteType: 'remote',
        source: 'remotive',
        applyUrl: job.url,
        postedAt: job.publication_date ? new Date(job.publication_date) : new Date(),
        rawData: job,
      }));
  } catch (error) {
    console.error('Remotive fetch error:', error.message);
    return [];
  }
};

const fetchFromArbeitnow = async (query, location = '') => {
  try {
    const response = await fetch('https://arbeitnow.com/api/job-board-api');
    if (!response.ok) return [];
    const data = await response.json();
    const q = query.toLowerCase();

    return (data.data || [])
      .filter((job) => {
        const text = `${job.title} ${job.description} ${job.location}`.toLowerCase();
        return text.includes(q.split(' ')[0]) && matchesLocationFilter(text, location);
      })
      .slice(0, 50)
      .map((job) => ({
        externalId: `arbeitnow_${job.slug}`,
        title: job.title,
        company: job.company_name || 'Unknown',
        location: job.location || (job.remote ? 'Remote' : 'Unknown'),
        salary: '',
        salaryMin: null,
        salaryMax: null,
        description: job.description,
        requirements: job.tags?.join(', ') || job.description,
        jobType: job.job_types?.[0] || 'full-time',
        remoteType: job.remote ? 'remote' : detectRemoteType(job.description, job.location),
        source: 'arbeitnow',
        applyUrl: job.url,
        postedAt: job.created_at ? new Date(job.created_at * 1000) : new Date(),
        rawData: job,
      }));
  } catch (error) {
    console.error('Arbeitnow fetch error:', error.message);
    return [];
  }
};

const dedupeJobs = (jobs) => {
  const seen = new Set();
  return jobs.filter((job) => {
    const key = `${job.title}_${job.company}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const resolveCareerjetLocale = (location = '') => {
  const loc = location.toLowerCase();
  if (/pakistan|islamabad|karachi|lahore|rawalpindi/.test(loc)) return 'en_PK';
  if (/india|mumbai|bangalore|delhi|hyderabad/.test(loc)) return 'en_IN';
  if (/uk|london|manchester|birmingham/.test(loc)) return 'en_GB';
  if (/canada|toronto|vancouver/.test(loc)) return 'en_CA';
  if (/australia|sydney|melbourne/.test(loc)) return 'en_AU';
  if (/germany|berlin|munich/.test(loc)) return 'de_DE';
  if (/france|paris/.test(loc)) return 'fr_FR';
  return 'en_US';
};

const resolveSourceFromUrl = (url = '') => {
  const link = url.toLowerCase();
  if (link.includes('linkedin.com')) return 'linkedin';
  if (link.includes('indeed.com') || link.includes('indeed.pk')) return 'indeed';
  if (link.includes('glassdoor.com')) return 'glassdoor';
  if (link.includes('bayt.com')) return 'bayt';
  if (link.includes('rozee.pk')) return 'rozee';
  if (link.includes('mustakbil.com')) return 'mustakbil';
  return 'careerjet';
};

const fetchFromCareerjet = async (query, location = '', { userIp, userAgent } = {}) => {
  if (!config.careerjet.apiKey) {
    return {
      jobs: [],
      warning: 'Careerjet: Set CAREERJET_API_KEY in .env (free at careerjet.com/partners)',
    };
  }

  const clientIp = userIp || config.careerjet.userIp || '127.0.0.1';
  const clientAgent = userAgent || 'Mozilla/5.0 (compatible; JobMatchBot/1.0)';
  const referer = `${config.frontendUrl || 'http://localhost:4200'}/jobs`;

  try {
    const locale = resolveCareerjetLocale(location);
    const params = new URLSearchParams({
      locale_code: locale,
      keywords: query,
      sort: 'date',
      page_size: '50',
      user_ip: clientIp,
      user_agent: clientAgent,
    });
    if (location?.trim()) params.set('location', location.trim());

    const credentials = Buffer.from(`${config.careerjet.apiKey}:`).toString('base64');
    const response = await fetch(`${config.careerjet.baseUrl}?${params}`, {
      headers: {
        Authorization: `Basic ${credentials}`,
        Referer: referer,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const detail = data.message || `HTTP ${response.status}`;
      if (response.status === 403) {
        return {
          jobs: [],
          warning: `Careerjet: ${detail}. Whitelist your server IP in the Careerjet publisher dashboard.`,
        };
      }
      return { jobs: [], warning: `Careerjet: ${detail}` };
    }

    if (data.type === 'LOCATIONS') {
      return {
        jobs: [],
        warning: `Careerjet: ${data.message || 'location not found'}`,
      };
    }

    const jobs = (data.jobs || []).map((job) => {
      const source = resolveSourceFromUrl(job.url) !== 'careerjet'
        ? resolveSourceFromUrl(job.url)
        : resolveSourceFromUrl(job.site || '');
      return {
        externalId: `careerjet_${source}_${job.title}_${job.company}`.replace(/\s+/g, '_').slice(0, 200),
        title: job.title,
        company: job.company || 'Unknown',
        location: job.locations || location || '',
        salary: job.salary || '',
        salaryMin: job.salary_min ?? null,
        salaryMax: job.salary_max ?? null,
        description: job.description,
        requirements: job.description,
        jobType: 'full-time',
        remoteType: detectRemoteType(job.description, job.locations),
        source,
        applyUrl: job.url,
        postedAt: job.date ? new Date(job.date) : new Date(),
        rawData: job,
      };
    });

    return { jobs, warning: null };
  } catch (error) {
    console.error('Careerjet fetch error:', error.message);
    return { jobs: [], warning: `Careerjet error: ${error.message}` };
  }
};

const fetchJSearchPlatforms = async (query, location, platforms, warnings) => {
  if (!config.jsearch.apiKey) {
    warnings.push('LinkedIn/Indeed: Add JSEARCH_API_KEY from RapidAPI (rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch)');
    return [];
  }

  try {
    const rawJobs = await fetchJSearchRaw(query, location);
    return rawJobs
      .map(mapJSearchJob)
      .filter((job) => platforms.includes(job.source));
  } catch (error) {
    warnings.push(error.message);
    return [];
  }
};

/** Fetch LinkedIn, Indeed, Careerjet, Remotive, Arbeitnow when Adzuna region unsupported */
const fetchAlternativePlatforms = async (query, location, sources, warnings, client = {}) => {
  const jobs = [];
  const wantLinkedIn = sources.includes('linkedin');
  const wantIndeed = sources.includes('indeed');
  const wantJSearch = sources.includes('jsearch');

  if (wantLinkedIn || wantIndeed || wantJSearch) {
    const platforms = [
      ...(wantLinkedIn ? ['linkedin'] : []),
      ...(wantIndeed ? ['indeed'] : []),
      ...(wantJSearch ? ['jsearch'] : []),
    ];
    jobs.push(...await fetchJSearchPlatforms(query, location, platforms, warnings));
  }

  const { jobs: careerjetJobs, warning: cjWarn } = await fetchFromCareerjet(query, location, client);
  if (cjWarn) warnings.push(cjWarn);
  if (sources.includes('careerjet') || careerjetJobs.length > 0) {
    jobs.push(...careerjetJobs);
  }

  if (sources.includes('remotive') || resolveAdzunaCountry(location).unsupported) {
    jobs.push(...await fetchFromRemotive(query, location));
  }

  if (sources.includes('arbeitnow') || resolveAdzunaCountry(location).unsupported) {
    jobs.push(...await fetchFromArbeitnow(query, location));
  }

  return dedupeJobs(jobs);
};

const resolvePublisherSource = (job) => {
  const publisher = (job.job_publisher || '').toLowerCase();
  const applyLink = (job.job_apply_link || job.job_google_link || '').toLowerCase();

  if (publisher.includes('linkedin') || applyLink.includes('linkedin.com')) return 'linkedin';
  if (publisher.includes('indeed') || applyLink.includes('indeed.com')) return 'indeed';
  if (publisher.includes('glassdoor')) return 'glassdoor';
  if (publisher.includes('ziprecruiter')) return 'ziprecruiter';
  return 'jsearch';
};

const mapJSearchJob = (job) => {
  const source = resolvePublisherSource(job);
  return {
    externalId: `${source}_${job.job_id}`,
    title: job.job_title,
    company: job.employer_name || 'Unknown',
    location: job.job_city
      ? `${job.job_city}${job.job_state ? `, ${job.job_state}` : ''}${job.job_country ? `, ${job.job_country}` : ''}`
      : job.job_country || '',
    salary: job.job_salary || '',
    salaryMin: job.job_min_salary || null,
    salaryMax: job.job_max_salary || null,
    description: job.job_description,
    requirements: job.job_highlights?.Qualifications?.join('\n') || job.job_description,
    jobType: job.job_employment_type || 'full-time',
    remoteType: job.job_is_remote ? 'remote' : detectRemoteType(job.job_description, job.job_city),
    source,
    applyUrl: job.job_apply_link || job.job_google_link || '',
    postedAt: job.job_posted_at_datetime_utc ? new Date(job.job_posted_at_datetime_utc) : new Date(),
    rawData: job,
  };
};

const buildJSearchQuery = (query, location = '') => {
  const q = query.trim();
  const loc = location.trim();
  if (!loc) return q;
  if (q.toLowerCase().includes(loc.toLowerCase())) return q;
  return `${q} in ${loc}`;
};

const fetchJSearchRaw = async (query, location = '', page = 1) => {
  if (!config.jsearch.apiKey) {
    console.warn('JSearch API key not configured');
    return [];
  }

  const { country } = resolveAdzunaCountry(location);
  const searchQuery = buildJSearchQuery(query, location);
  const params = new URLSearchParams({
    query: searchQuery,
    num_pages: '1',
    page: String(page),
    country,
    date_posted: 'all',
  });

  const response = await fetch(`${config.jsearch.baseUrl}/search-v2?${params}`, {
    headers: {
      'X-RapidAPI-Key': config.jsearch.apiKey,
      'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const msg = body.message || `HTTP ${response.status}`;
    if (response.status === 403) {
      throw new Error(`JSearch: Not subscribed on RapidAPI. Subscribe at rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch — ${msg}`);
    }
    throw new Error(`JSearch API error: ${msg}`);
  }

  const data = await response.json();
  if (Array.isArray(data.data)) return data.data;
  return data.data?.jobs || [];
};

const fetchFromJSearch = async (query = 'software developer', location = '', page = 1) => {
  try {
    const rawJobs = await fetchJSearchRaw(query, location, page);
    return rawJobs.map(mapJSearchJob);
  } catch (error) {
    console.error('JSearch fetch error:', error.message);
    return [];
  }
};

const fetchFromLinkedIn = async (query, location = '', page = 1) => {
  try {
    const rawJobs = await fetchJSearchRaw(query, location, page);
    return rawJobs
      .filter((job) => resolvePublisherSource(job) === 'linkedin')
      .map(mapJSearchJob);
  } catch (error) {
    console.error('LinkedIn fetch error:', error.message);
    return [];
  }
};

const fetchFromIndeed = async (query, location = '', page = 1) => {
  try {
    const rawJobs = await fetchJSearchRaw(`${query}`.trim(), location, page);
    const indeedJobs = rawJobs
      .filter((job) => resolvePublisherSource(job) === 'indeed')
      .map(mapJSearchJob);

    if (indeedJobs.length > 0) return indeedJobs;

    // Secondary search biased toward Indeed listings
    const rawJobs2 = await fetchJSearchRaw(`${query} indeed`, location, page);
    return rawJobs2
      .filter((job) => resolvePublisherSource(job) === 'indeed')
      .map(mapJSearchJob);
  } catch (error) {
    console.error('Indeed fetch error:', error.message);
    return [];
  }
};

const parseLinkedInUrl = (url) => {
  try {
    const parsed = new URL(url);
    const keywords = parsed.searchParams.get('keywords') || '';
    const location = parsed.searchParams.get('location') || '';
    return { query: keywords || 'software developer', location };
  } catch {
    return { query: 'software developer', location: '' };
  }
};

const parseIndeedUrl = (url) => {
  try {
    const parsed = new URL(url);
    const q = parsed.searchParams.get('q') || '';
    const l = parsed.searchParams.get('l') || '';
    return { query: q || 'software developer', location: l };
  } catch {
    return { query: 'software developer', location: '' };
  }
};

const storeJob = async (job) => {
  const salaryMin = job.salaryMin != null ? Math.round(Number(job.salaryMin)) : null;
  const salaryMax = job.salaryMax != null ? Math.round(Number(job.salaryMax)) : null;

  const result = await db.query(
    `INSERT INTO jobs (external_id, title, company, location, salary, salary_min, salary_max,
      description, requirements, job_type, remote_type, source, apply_url, posted_at, raw_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     ON CONFLICT (external_id, source) DO UPDATE SET
       title = EXCLUDED.title,
       description = EXCLUDED.description,
       salary = EXCLUDED.salary,
       updated_at = NOW()
     RETURNING id, (xmax = 0) AS is_new`,
    [
      job.externalId, job.title, job.company, job.location, job.salary,
      salaryMin, salaryMax, job.description, job.requirements,
      job.jobType, job.remoteType, job.source, job.applyUrl, job.postedAt,
      JSON.stringify(job.rawData),
    ]
  );
  return { id: result.rows[0].id, isNew: result.rows[0].is_new };
};

const fetchAndStoreJobs = async (options = {}) => {
  const {
    query = 'software developer',
    location: rawLocation = '',
    sources = ['adzuna', 'jsearch', 'linkedin', 'indeed', 'remotive', 'arbeitnow', 'careerjet'],
    linkedinUrls = [],
    indeedUrls = [],
    userIp,
    userAgent,
  } = options;
  const location = normalizeLocation(rawLocation);
  const client = { userIp, userAgent };
  const allJobs = [];
  const stats = { fetched: 0, stored: 0, new: 0, bySource: {}, jobIds: [], warnings: [] };

  const track = (jobs) => {
    jobs.forEach((job) => {
      stats.bySource[job.source] = (stats.bySource[job.source] || 0) + 1;
    });
  };

  const regionInfo = resolveAdzunaCountry(location);
  const useAlternativePlatforms = regionInfo.unsupported;

  if (useAlternativePlatforms) {
    stats.warnings.push(
      `Adzuna unavailable for ${regionInfo.country.toUpperCase()} — fetching from LinkedIn, Indeed, Careerjet, Remotive & Arbeitnow.`
    );
    const altJobs = await fetchAlternativePlatforms(query, location, sources, stats.warnings, client);
    track(altJobs);
    allJobs.push(...altJobs);
  } else {
    if (sources.includes('adzuna')) {
      const jobs = await fetchFromAdzuna(query, location);
      track(jobs);
      allJobs.push(...jobs);

      if (jobs.length === 0 && location) {
        stats.warnings.push('Adzuna returned no results — trying LinkedIn, Indeed & other platforms.');
        const altJobs = await fetchAlternativePlatforms(query, location, sources, stats.warnings, client);
        track(altJobs);
        allJobs.push(...altJobs);
      }
    }

    const jsearchPlatforms = ['jsearch', 'linkedin', 'indeed'].filter((s) => sources.includes(s));
    if (jsearchPlatforms.length > 0) {
      const jsearchJobs = await fetchJSearchPlatforms(query, location, jsearchPlatforms, stats.warnings);
      track(jsearchJobs);
      allJobs.push(...jsearchJobs);
    }

    if (sources.includes('remotive')) {
      const jobs = await fetchFromRemotive(query, location);
      track(jobs);
      allJobs.push(...jobs);
    }

    if (sources.includes('arbeitnow')) {
      const jobs = await fetchFromArbeitnow(query, location);
      track(jobs);
      allJobs.push(...jobs);
    }

    if (sources.includes('careerjet')) {
      const { jobs, warning } = await fetchFromCareerjet(query, location, client);
      if (warning) stats.warnings.push(warning);
      track(jobs);
      allJobs.push(...jobs);
    }
  }

  for (const url of linkedinUrls) {
    const { query: q, location: loc } = parseLinkedInUrl(url);
    const jobs = await fetchFromLinkedIn(q, loc || location);
    track(jobs);
    allJobs.push(...jobs);
  }

  for (const url of indeedUrls) {
    const { query: q, location: loc } = parseIndeedUrl(url);
    const jobs = await fetchFromIndeed(q, loc || location);
    track(jobs);
    allJobs.push(...jobs);
  }

  stats.fetched = dedupeJobs(allJobs).length;
  const uniqueJobs = dedupeJobs(allJobs);

  for (const job of uniqueJobs) {
    try {
      const stored = await storeJob(job);
      stats.stored++;
      stats.jobIds.push(stored.id);
      if (stored.isNew) stats.new++;
    } catch (err) {
      console.error('Error storing job:', err.message);
    }
  }

  return { jobs: uniqueJobs, stats, normalizedLocation: location, usedAlternativePlatforms: useAlternativePlatforms };
};

const getRecentJobs = async (limit = 100, since = null) => {
  let query = 'SELECT * FROM jobs WHERE is_active = true';
  const params = [];

  if (since) {
    params.push(since);
    query += ` AND created_at >= $${params.length}`;
  }

  params.push(limit);
  query += ` ORDER BY created_at DESC LIMIT $${params.length}`;

  const result = await db.query(query, params);
  return result.rows;
};

module.exports = {
  fetchFromAdzuna,
  fetchFromJSearch,
  fetchFromLinkedIn,
  fetchFromIndeed,
  fetchFromRemotive,
  fetchFromCareerjet,
  fetchAlternativePlatforms,
  fetchFromArbeitnow,
  fetchAndStoreJobs,
  getRecentJobs,
  parseLinkedInUrl,
  parseIndeedUrl,
  storeJob,
  normalizeLocation,
};
