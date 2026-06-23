const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const extractTextFromPdf = async (filePath) => {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return data.text;
};

const extractTextFromDocx = async (filePath) => {
  const result = await mammoth.extractRawText({ path: filePath });
  return result.value;
};

const parseResume = async (filePath, fileType) => {
  let rawText = '';

  if (fileType === 'pdf') {
    rawText = await extractTextFromPdf(filePath);
  } else if (fileType === 'docx') {
    rawText = await extractTextFromDocx(filePath);
  } else {
    throw new Error('Unsupported file type');
  }

  const parsed = extractBasicInfo(rawText);
  return { rawText, ...parsed };
};

const extractBasicInfo = (text) => {
  const emailMatch = text.match(/[\w.-]+@[\w.-]+\.\w+/);
  const phoneMatch = text.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  const nameMatch = text.split('\n').find((line) => line.trim().length > 2 && line.trim().length < 50);

  const skillKeywords = [
    'JavaScript', 'TypeScript', 'Python', 'Java', 'C#', 'C++', 'Go', 'Rust',
    'Angular', 'React', 'Vue', 'Node.js', 'Express', 'Django', 'Flask', 'Spring',
    'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Docker', 'Kubernetes',
    'AWS', 'Azure', 'GCP', 'Git', 'CI/CD', 'Agile', 'Scrum',
    'HTML', 'CSS', 'Tailwind', 'Bootstrap', 'REST', 'GraphQL', 'SQL',
    'Machine Learning', 'AI', 'Data Science', 'DevOps', 'Linux',
  ];

  const skills = skillKeywords.filter((skill) =>
    text.toLowerCase().includes(skill.toLowerCase())
  );

  const experience = extractSection(text, ['experience', 'work history', 'employment']);
  const education = extractSection(text, ['education', 'academic', 'qualifications']);
  const certifications = extractSection(text, ['certifications', 'certificates', 'licenses']);

  const jobTitlePatterns = [
    /(?:software|full.?stack|front.?end|back.?end|senior|junior|lead|devops|data)\s+(?:engineer|developer|architect|analyst)/gi,
    /(?:project|product|engineering)\s+manager/gi,
  ];

  const jobTitles = [];
  jobTitlePatterns.forEach((pattern) => {
    const matches = text.match(pattern);
    if (matches) jobTitles.push(...matches);
  });

  return {
    parsedName: nameMatch?.trim() || null,
    parsedEmail: emailMatch?.[0] || null,
    parsedPhone: phoneMatch?.[0] || null,
    skills: [...new Set(skills)],
    experience: experience ? [{ description: experience }] : [],
    education: education ? [{ description: education }] : [],
    certifications: certifications ? [certifications] : [],
    jobTitles: [...new Set(jobTitles)].slice(0, 5),
  };
};

const extractSection = (text, keywords) => {
  const lines = text.split('\n');
  let capturing = false;
  const sectionLines = [];

  for (const line of lines) {
    const lowerLine = line.toLowerCase().trim();
    if (keywords.some((kw) => lowerLine.includes(kw))) {
      capturing = true;
      continue;
    }
    if (capturing) {
      if (line.trim() === '' && sectionLines.length > 3) break;
      if (sectionLines.length > 0 && /^[A-Z][A-Z\s]+$/.test(line.trim())) break;
      sectionLines.push(line);
    }
  }

  return sectionLines.join('\n').trim() || null;
};

const getFileType = (filename) => {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf') return 'pdf';
  if (ext === '.docx') return 'docx';
  return null;
};

module.exports = { parseResume, getFileType, extractTextFromPdf, extractTextFromDocx };
