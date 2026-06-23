const OpenAI = require('openai');
const config = require('../config');
const db = require('../config/database');

let openaiClient = null;

const getClient = () => {
  if (!openaiClient && config.openai.apiKey) {
    openaiClient = new OpenAI({ apiKey: config.openai.apiKey });
  }
  return openaiClient;
};

const trackUsage = async (service, endpoint, tokensUsed, userId = null, metadata = {}) => {
  const costEstimate = (tokensUsed / 1000) * 0.002;
  await db.query(
    `INSERT INTO api_usage (service, endpoint, tokens_used, cost_estimate, user_id, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [service, endpoint, tokensUsed, costEstimate, userId, JSON.stringify(metadata)]
  );
};

const analyzeResume = async (resumeText, userId = null) => {
  const client = getClient();
  if (!client) {
    return getFallbackAnalysis(resumeText);
  }

  const prompt = `Analyze this resume and extract structured information. Return ONLY valid JSON with this exact structure:
{
  "skills": ["skill1", "skill2"],
  "experienceYears": 0,
  "jobTitles": ["title1"],
  "careerCategories": ["category1"],
  "experienceLevel": "junior|mid|senior|lead|executive",
  "name": "Full Name",
  "email": "email@example.com",
  "phone": "+1234567890",
  "experience": [{"title": "", "company": "", "duration": "", "description": ""}],
  "education": [{"degree": "", "institution": "", "year": ""}],
  "certifications": ["cert1"]
}

Resume:
${resumeText.substring(0, 8000)}`;

  try {
    const response = await client.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: 'system', content: 'You are an expert resume analyzer. Return only valid JSON.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.3,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0].message.content;
    const tokensUsed = response.usage?.total_tokens || 0;
    await trackUsage('openai', 'analyzeResume', tokensUsed, userId);

    return JSON.parse(content);
  } catch (error) {
    console.error('OpenAI resume analysis error:', error.message);
    return getFallbackAnalysis(resumeText);
  }
};

const calculateJobMatch = async (resumeAnalysis, job, userId = null) => {
  const client = getClient();
  if (!client) {
    return getFallbackMatch(resumeAnalysis, job);
  }

  const prompt = `Compare this resume profile with the job posting and calculate a match score.

Resume Profile:
${JSON.stringify(resumeAnalysis, null, 2)}

Job Posting:
Title: ${job.title}
Company: ${job.company}
Description: ${job.description?.substring(0, 3000) || 'N/A'}
Requirements: ${job.requirements?.substring(0, 1500) || 'N/A'}

Return ONLY valid JSON:
{
  "matchScore": 0-100,
  "missingSkills": ["skill1"],
  "matchingSkills": ["skill1"],
  "recommended": true/false,
  "reasoning": "brief explanation"
}`;

  try {
    const response = await client.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: 'system', content: 'You are an expert job matching AI. Be accurate and fair in scoring.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.2,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0].message.content;
    const tokensUsed = response.usage?.total_tokens || 0;
    await trackUsage('openai', 'calculateJobMatch', tokensUsed, userId);

    const result = JSON.parse(content);
    result.matchScore = Math.min(100, Math.max(0, Math.round(result.matchScore)));
    result.recommended = result.matchScore >= config.matching.minNotifyScore;
    return result;
  } catch (error) {
    console.error('OpenAI job match error:', error.message);
    return getFallbackMatch(resumeAnalysis, job);
  }
};

const getFallbackAnalysis = (text) => {
  const skillKeywords = [
    'JavaScript', 'TypeScript', 'Python', 'Java', 'Angular', 'React', 'Vue',
    'Node.js', 'Express', 'PostgreSQL', 'MongoDB', 'Docker', 'Kubernetes',
    'AWS', 'Azure', 'GCP', 'Git', 'CI/CD', 'Agile', 'Scrum', 'REST', 'GraphQL',
    'HTML', 'CSS', 'Tailwind', 'SQL', 'Redis', 'Linux', 'Microservices',
  ];

  const foundSkills = skillKeywords.filter((skill) =>
    text.toLowerCase().includes(skill.toLowerCase())
  );

  const yearMatch = text.match(/(\d+)\+?\s*years?\s*(of\s*)?experience/i);
  const experienceYears = yearMatch ? parseInt(yearMatch[1], 10) : 2;

  return {
    skills: foundSkills,
    experienceYears,
    jobTitles: ['Software Developer'],
    careerCategories: ['Technology'],
    experienceLevel: experienceYears >= 5 ? 'senior' : experienceYears >= 2 ? 'mid' : 'junior',
    experience: [],
    education: [],
    certifications: [],
  };
};

const getFallbackMatch = (resumeAnalysis, job) => {
  const resumeSkills = (resumeAnalysis.skills || []).map((s) => s.toLowerCase());
  const jobText = `${job.title} ${job.description || ''} ${job.requirements || ''}`.toLowerCase();

  const matchingSkills = resumeSkills.filter((skill) => jobText.includes(skill));
  const missingSkills = [];

  const commonRequired = ['aws', 'docker', 'kubernetes', 'python', 'java', 'react', 'angular'];
  commonRequired.forEach((skill) => {
    if (jobText.includes(skill) && !resumeSkills.includes(skill)) {
      missingSkills.push(skill.charAt(0).toUpperCase() + skill.slice(1));
    }
  });

  const matchScore = resumeSkills.length > 0
    ? Math.round((matchingSkills.length / Math.max(resumeSkills.length, 1)) * 100)
    : 50;

  const adjustedScore = Math.min(100, matchScore + (resumeAnalysis.experienceYears || 0) * 2);

  return {
    matchScore: adjustedScore,
    missingSkills: [...new Set(missingSkills)],
    matchingSkills: matchingSkills.map((s) => s.charAt(0).toUpperCase() + s.slice(1)),
    recommended: adjustedScore >= config.matching.minNotifyScore,
    reasoning: 'Fallback keyword-based matching',
  };
};

module.exports = { analyzeResume, calculateJobMatch, trackUsage };
