require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:4200',

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER || 'jobmatch',
    password: process.env.DB_PASSWORD || 'jobmatch_secret',
    database: process.env.DB_NAME || 'jobmatch_db',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'change_me_in_production',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  },

  adzuna: {
    appId: process.env.ADZUNA_APP_ID,
    appKey: process.env.ADZUNA_APP_KEY,
    baseUrl: 'https://api.adzuna.com/v1/api',
  },

  jsearch: {
    apiKey: process.env.JSEARCH_API_KEY,
    baseUrl: 'https://jsearch.p.rapidapi.com',
  },

  careerjet: {
    apiKey: process.env.CAREERJET_API_KEY || process.env.CAREERJET_AFF_ID,
    userIp: process.env.CAREERJET_USER_IP,
    baseUrl: 'https://search.api.careerjet.net/v4/query',
  },

  smtp: {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || 'noreply@jobmatch.io',
  },

  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
  },

  upload: {
    dir: process.env.UPLOAD_DIR || './uploads',
    maxSize: 10 * 1024 * 1024, // 10MB
    allowedTypes: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  },

  matching: {
    minNotifyScore: 75,
  },

  n8n: {
    webhookSecret: process.env.N8N_WEBHOOK_SECRET,
  },
};
