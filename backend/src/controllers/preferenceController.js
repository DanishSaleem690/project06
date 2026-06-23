const db = require('../config/database');
const { asyncHandler } = require('../middleware/errorHandler');

exports.getPreferences = asyncHandler(async (req, res) => {
  const result = await db.query('SELECT * FROM user_preferences WHERE user_id = $1', [req.user.id]);
  res.json({ success: true, data: result.rows[0] || {} });
});

exports.updatePreferences = asyncHandler(async (req, res) => {
  const {
    desiredJobTitles, preferredCountries, preferredLocations, remoteOnly,
    remoteTypes, salaryMin, salaryMax, salaryCurrency, minMatchScore,
    notificationFrequency, emailNotifications, telegramNotifications,
    pushNotifications, linkedinSearchUrls, indeedSearchUrls,
  } = req.body;

  const result = await db.query(
    `INSERT INTO user_preferences (user_id, desired_job_titles, preferred_countries, preferred_locations,
      remote_only, remote_types, salary_min, salary_max, salary_currency, min_match_score,
      notification_frequency, email_notifications, telegram_notifications, push_notifications,
      linkedin_search_urls, indeed_search_urls)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
     ON CONFLICT (user_id) DO UPDATE SET
       desired_job_titles = COALESCE($2, user_preferences.desired_job_titles),
       preferred_countries = COALESCE($3, user_preferences.preferred_countries),
       preferred_locations = COALESCE($4, user_preferences.preferred_locations),
       remote_only = COALESCE($5, user_preferences.remote_only),
       remote_types = COALESCE($6, user_preferences.remote_types),
       salary_min = COALESCE($7, user_preferences.salary_min),
       salary_max = COALESCE($8, user_preferences.salary_max),
       salary_currency = COALESCE($9, user_preferences.salary_currency),
       min_match_score = COALESCE($10, user_preferences.min_match_score),
       notification_frequency = COALESCE($11, user_preferences.notification_frequency),
       email_notifications = COALESCE($12, user_preferences.email_notifications),
       telegram_notifications = COALESCE($13, user_preferences.telegram_notifications),
       push_notifications = COALESCE($14, user_preferences.push_notifications),
       linkedin_search_urls = COALESCE($15, user_preferences.linkedin_search_urls),
       indeed_search_urls = COALESCE($16, user_preferences.indeed_search_urls),
       updated_at = NOW()
     RETURNING *`,
    [
      req.user.id,
      desiredJobTitles ? JSON.stringify(desiredJobTitles) : null,
      preferredCountries ? JSON.stringify(preferredCountries) : null,
      preferredLocations ? JSON.stringify(preferredLocations) : null,
      remoteOnly, remoteTypes ? JSON.stringify(remoteTypes) : null,
      salaryMin, salaryMax, salaryCurrency, minMatchScore,
      notificationFrequency, emailNotifications, telegramNotifications,
      pushNotifications,
      linkedinSearchUrls ? JSON.stringify(linkedinSearchUrls) : null,
      indeedSearchUrls ? JSON.stringify(indeedSearchUrls) : null,
    ]
  );

  res.json({ success: true, data: result.rows[0] });
});
