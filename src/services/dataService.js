const uploadedTestOrder = new Map();
export function compareUploadedTests(a, b) {
  const baseline = ['NCT01', 'NCT02', 'NRT01', 'NAT01', 'NCT03', 'NRT02'];
  const order = name => {
    const key = String(name || '').trim().toUpperCase();
    const index = baseline.indexOf(key === 'NA01' ? 'NAT01' : key);
    return index >= 0 ? 2000 + index : uploadedTestOrder.get(key);
  };
  const x = order(a), y = order(b);
  if (x !== undefined || y !== undefined) return (x ?? Number.MAX_SAFE_INTEGER) - (y ?? Number.MAX_SAFE_INTEGER) || String(a).localeCompare(String(b), undefined, { numeric: true });
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

import { clearAdvancedFallback } from './advancedAttemptMetrics';
import { withTestBranch, uploadExamScope, getExamScope } from './examScope';
// ============================================================
// CSRL Data Service
//
// Architecture:
//   ALL data flows through the backend REST API.
//   No direct Firestore / Firebase SDK access from the frontend.
//
// Auth:
//   JWT is stored in localStorage (csrl_token) by AuthContext.
//   Every API call reads it automatically — no need to pass tokens
//   explicitly from components.
//
// Endpoints used:
//   GET  /api/data/global              — admin: all profiles + tests
//   GET  /api/data/center              — centre: own profiles + tests
//   GET  /api/data/student             — student: own profile + tests
//   POST /api/students                 — add student
//   PUT  /api/students/:roll           — update student
//   DELETE /api/students/:roll         — delete student
//   POST /api/tests/:roll              — upsert test scores
//   GET  /api/analytics/overview       — KPI summary
//   GET  /api/analytics/rankings       — ranked student list
//   GET  /api/analytics/centre-leaderboard — centre rankings
//   GET  /api/analytics/subject-averages   — per-subject averages
//   GET  /api/analytics/test-insights       — CAT-style analysis for one test (marks-based)
//   GET  /api/analytics/student-chart      — chart data for one student
//   GET  /api/analytics/test-columns       — known test column names
// ============================================================

// ── Stream / Subject constants ─────────────────────────────────────────────────

/** Exam-style maxima: JEE 300 (100+100+100), NEET 720 (180+180+360). */
export const STREAMS = {
  JEE: {
    label: 'JEE',
    subjects: ['Physics', 'Chemistry', 'Math'],
    maxTotal: 300,
    maxBySubject: { Physics: 100, Chemistry: 100, Math: 100 },
  },
  NEET: {
    label: 'NEET',
    subjects: ['Physics', 'Chemistry', 'Botany', 'Zoology'],
    maxTotal: 720,
    maxBySubject: { Physics: 180, Chemistry: 180, Botany: 180, Zoology: 180 },
  },
};

export function getStreamConfig(stream) {
  return STREAMS[stream] || STREAMS.JEE;
}

/** Max marks for one subject in a stream (for progress bars and tables). */
export function getMaxMarksForSubject(streamCfg, subject) {
  const by = streamCfg?.maxBySubject;
  if (by && subject && by[subject] != null) return by[subject];
  return 100;
}

const SUBJECT_ALIASES = {
  PHY: 'Physics', PHYSICS: 'Physics',
  CHE: 'Chemistry', CHEM: 'Chemistry', CHEMISTRY: 'Chemistry', CHEMITRY: 'Chemistry',
  MAT: 'Math', MATH: 'Math', MATHS: 'Math', MATHEMATICS: 'Math',
  BIO: 'Biology', BIOLOGY: 'Biology',
  BOT: 'Botany', BOTANY: 'Botany',
  ZOO: 'Zoology', ZOOLOGY: 'Zoology',
};

function normalizeSubject(sub) {
  const token = String(sub || '').trim().toUpperCase();
  if (SUBJECT_ALIASES[token]) return SUBJECT_ALIASES[token];
  if (!sub) return 'Total';
  return sub.charAt(0).toUpperCase() + sub.slice(1).toLowerCase();
}

// ── Image URL helpers ─────────────────────────────────────────────────────────

export function extractGoogleDriveFileId(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';

  const fromFilePath = raw.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fromFilePath?.[1]) return fromFilePath[1];

  const fromQuery = raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (fromQuery?.[1]) return fromQuery[1];

  return '';
}

export function resolveStudentPhotoUrl(url, variant = 'primary') {
  const raw = String(url || '').trim();
  if (!raw) return '';

  const id = extractGoogleDriveFileId(raw);
  if (!id) return raw;

  if (variant === 'fallback') {
    return `https://lh3.googleusercontent.com/d/${id}=s1000`;
  }

  return `https://drive.google.com/thumbnail?id=${id}&sz=w1000`;
}

// ── Column parsing ─────────────────────────────────────────────────────────────

export function parseTestColumn(col) {
  const raw = String(col || '').trim();

  const suffixes = ['_Attempted', '_Accuracy', '_Rank', '_Correct', '_Wrong'];
  let suffix = '';
  for (const s of suffixes) {
    if (raw.endsWith(s)) {
      suffix = s;
      break;
    }
  }
  const baseRaw = suffix ? raw.slice(0, -suffix.length) : raw;

  // New format: CAT-1(TEST)_Physics
  const underscored = baseRaw.match(/^(.+)_([^_]+)$/);
  if (underscored) {
    return { testName: underscored[1].trim(), subject: normalizeSubject(underscored[2]) + suffix, isTotal: false };
  }

  // Legacy format: PHY Test 1
  const parts = raw.split(/\s+/);
  if (parts.length > 1) {
    const token = (parts[0] || '').toUpperCase();
    if (SUBJECT_ALIASES[token]) {
      return { testName: parts.slice(1).join(' '), subject: SUBJECT_ALIASES[token], isTotal: false };
    }
  }

  // Total column: CAT-1(TEST)
  return { testName: raw, subject: 'Total', isTotal: true };
}

// ── Backend API helper ─────────────────────────────────────────────────────────

const TOKEN_KEY = 'csrl_token';

function resolveApiBase() {
  if (import.meta.env.PROD || (typeof window !== "undefined" && window.location.hostname !== "localhost")) {
    return "https://csrl-app-backed-1.onrender.com/api";
  }

  const envBase = String(import.meta.env.VITE_API_BASE_URL || "").trim();
  if (envBase && envBase !== "/") return envBase.replace(/\/$/, "");

  return "/api";
}

const API_BASE = resolveApiBase();

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

const frontendApiCache = new Map();
const FRONTEND_CACHE_TTL = 30000; // 30 seconds

export function clearFrontendDataCache() {
  frontendApiCache.clear();
}

/**
 * Central fetch wrapper.
 * Reads the JWT from localStorage automatically — no token argument needed.
 * opts.method defaults to 'GET'; pass opts.body for POST/PUT.
 */
async function apiFetch(path, opts = {}) {
  const { method = 'GET', body } = opts;
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let url;
  if (path.startsWith('http')) {
    url = path;
  } else {
    let normalizedPath = path.startsWith('/') ? path : `/${path}`;
    if (API_BASE.endsWith('/api') && normalizedPath.startsWith('/api/')) {
      normalizedPath = normalizedPath.slice(4);
    }
    url = `${API_BASE}${normalizedPath}`;
  }

  const isGet = method.toUpperCase() === 'GET';
  if (isGet) url = withTestBranch(url);
  const cacheKey = url;
  
  if (isGet) {
    const now = Date.now();
    if (frontendApiCache.has(cacheKey)) {
      const { promise, timestamp } = frontendApiCache.get(cacheKey);
      if (now - timestamp < FRONTEND_CACHE_TTL) {
        return promise;
      }
    }
    url += url.includes('?') ? `&_t=${now}` : `?_t=${now}`;
  } else {
    // Clear cache on any mutation
    clearFrontendDataCache();
  }

  const fetchPromise = (async () => {
    const res = await fetch(url, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem(TOKEN_KEY);
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `API error (${res.status})`);
    }
    const payload = await res.json();
    for (const [name, order] of Object.entries(payload?.testOrder || {})) if (Number.isFinite(order)) uploadedTestOrder.set(name.toUpperCase(), order);
    for (const row of payload?.chartData || []) if (Number.isFinite(row.testSequence)) uploadedTestOrder.set(String(row.name).toUpperCase(), row.testSequence);
    return payload;
  })();

  if (isGet) {
    frontendApiCache.set(cacheKey, { promise: fetchPromise, timestamp: Date.now() });
    try {
      await fetchPromise;
    } catch (err) {
      frontendApiCache.delete(cacheKey);
    }
  }

  return fetchPromise;
}

// ── Data-fetching (all via backend cache) ──────────────────────────────────────

/**
 * Admin: fetch all profiles + test scores (flat) + testColumns.
 * Backend returns data from its Firestore-backed in-memory cache.
 */
export async function fetchGlobalData() {
  return apiFetch('/api/data/global');
}

/**
 * Centre: fetch own profiles + tests (JWT encodes centreCode).
 * The _token / centreCode args are accepted for backward compat but ignored.
 */
export async function fetchCenterDataApi(_token, _centreCode) {
  void _token;
  return apiFetch(`/api/data/center?centerCode=${_centreCode || ''}`);
}

export async function fetchCentersApi() {
  return apiFetch('/api/data/centers');
}

/**
 * Student: fetch own profile + tests (JWT encodes rollKey).
 * The _token / _rollKey args are accepted for backward compat but ignored.
 */
export async function fetchStudentData(_token, _rollKey) {
  void _token;
  void _rollKey;
  return apiFetch('/api/data/student');
}

// ── CRUD (admin only, via backend) ────────────────────────────────────────────

export async function addStudentApi(_token, studentData) {
  return apiFetch('/api/students', { method: 'POST', body: studentData });
}

/**
 * Bulk upsert students — sends ALL students in a single HTTP request.
 * Much faster than individual addStudentApi calls (741 requests → 1 request).
 */
export async function bulkUpsertStudentsApi(_token, studentsArray) {
  return apiFetch('/api/students/bulk-upsert', {
    method: 'POST',
    body: { students: studentsArray },
  });
}

export async function updateStudentApi(_token, rollKey, studentData) {
  const qs = studentData.centerCode
    ? `?centerCode=${encodeURIComponent(studentData.centerCode)}`
    : '';
  return apiFetch(`/api/students/${encodeURIComponent(rollKey)}${qs}`, {
    method: 'PUT',
    body:   studentData,
  });
}

export async function deleteStudentApi(_token, rollKey, centerCode) {
  const qs = centerCode ? `?centerCode=${encodeURIComponent(centerCode)}` : '';
  return apiFetch(`/api/students/${encodeURIComponent(rollKey)}${qs}`, { method: 'DELETE' });
}

export async function bulkDeleteStudentsApi(_token, rollKeys) {
  return apiFetch('/api/students/bulk-delete', {
    method: 'POST',
    body: { rollKeys }
  });
}

/**
 * Upsert test scores for a student.
 * scores — flat object: { "CAT-1(TEST)_Physics": 45, "CAT-1(TEST)": 145, … }
 *          OR nested:   { tests: { "CAT-1(TEST)": { Physics: 45, total: 145 } } }
 * Backend accepts both formats.
 */
export async function upsertTestScoresApi(_token, rollKey, scores, centerCode) {
  const qs = centerCode ? `?centerCode=${encodeURIComponent(centerCode)}` : '';
  return apiFetch(`/api/tests/${encodeURIComponent(rollKey)}${qs}`, {
    method: 'POST',
    body:   { scores, ...uploadExamScope() },
  });
}

export async function bulkUpsertTestScoresApi(_token, marks, selection = uploadExamScope()) {
  // A distinct endpoint prevents an older backend silently merging a replacement.
  return apiFetch(selection.importMode === 'replace' ? '/api/tests/import/replace-complete' : '/api/tests/bulk-upsert', {
    method: 'POST',
    body: { marks, ...selection },
  });
}


export function deleteAllStudentDataApi() {
  return apiFetch(`/api/students/clear-all`, { method: 'DELETE' });
}

export function deleteAllTestDataApi() {
  return apiFetch(`/api/admin/tests-all/clear`, { method: 'DELETE' });
}

export function deleteTestApi(dummy, testKey) {
  return apiFetch(`/api/admin/tests/${encodeURIComponent(testKey)}`, { method: 'DELETE' });
}

// ── Backend Analytics API calls ────────────────────────────────────────────────

export async function fetchOverview(_token, centerCode, stream) {
  const params = new URLSearchParams();
  if (centerCode) params.set('centerCode', centerCode);
  if (stream && stream !== 'ALL') params.set('stream', stream);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiFetch(`/api/analytics/overview${qs}`);
}

export async function fetchRankings(_token, { testKey, centerCode, limit = 30, order = 'desc', stream, studentDetails = false } = {}) {
  const params = new URLSearchParams({ testKey, limit, order });
  if (studentDetails) params.set('studentDetails', '1');
  if (centerCode) params.set('centerCode', centerCode);
  if (stream && stream !== 'ALL') params.set('stream', stream);
  return apiFetch(`/api/analytics/rankings?${params}`);
}

export async function fetchCentreLeaderboard(_token, testKey, stream) {
  const streamParam = stream && stream !== 'ALL' ? `&stream=${encodeURIComponent(stream)}` : '';
  return apiFetch(`/api/analytics/centre-leaderboard?testKey=${encodeURIComponent(testKey)}${streamParam}`);
}

export async function fetchSubjectAverages(_token, centerCode, testKey) {
  const params = new URLSearchParams();
  if (centerCode) params.set('centerCode', centerCode);
  if (testKey) params.set('testKey', testKey);
  const qs = params.toString() ? `?${params}` : '';
  return apiFetch(`/api/analytics/subject-averages${qs}`);
}

/** CAT-style test analysis (marks-based). Optional rollKey highlights one student in the payload. */
export async function fetchTestInsights(_token, testKey, rollKey, stream, centerCode) {
  const params = new URLSearchParams({ testKey });
  if (centerCode) params.set('centerCode', centerCode);
  if (rollKey) params.set('rollKey', rollKey);
  if (stream && stream !== 'ALL') params.set('stream', stream);
  return apiFetch(`/api/analytics/test-insights?${params}`);
}

export async function fetchStudentChart(_token, rollKey, centerCode, stream) {
  const params = new URLSearchParams({ rollKey, t: Date.now() });
  if (stream) params.set('stream', stream);
  if (centerCode) params.set('centerCode', centerCode);
  return apiFetch(`/api/analytics/student-chart?${params}`);
}

/** Fetch a single student's full profile from global data (used as fallback when center data doesn't include the profile). */
export async function fetchStudentProfile(rollKey) {
  const params = new URLSearchParams({ rollKey });
  return apiFetch(`/api/analytics/student-profile?${params}`);
}

export async function fetchCentreChart(centerCode, stream) {
  const params = new URLSearchParams({ centerCode, t: Date.now() });
  if (stream && stream !== 'ALL') params.append('stream', stream);
  return apiFetch(`/api/analytics/centre-chart?${params}`);
}

export async function fetchTestColumns(_token, centerCode) {
  const qs = centerCode ? `?centerCode=${encodeURIComponent(centerCode)}` : '';
  return apiFetch(`/api/analytics/test-columns${qs}`);
}

// ── Utility: Get exam result ───────────────────────────────────────────────────

export function getJeePercentile(profile) {
  if (!profile) return null;
  const key = Object.keys(profile).find(
    (k) => {
      const lower = k.toLowerCase();
      return lower.includes('jee main') && (lower.includes('percent') || lower.includes('precent'));
    }
  );
  if (!key || profile[key] == null) return null;
  
  let val = profile[key];
  const num = parseFloat(val);
  if (!isNaN(num) && num > 0 && num <= 1.0) {
    val = Number((num * 100).toFixed(4));
  }
  return val;
}

export function getNeetScore(profile) {
  if (!profile) return null;
  const key = Object.keys(profile).find(
    (k) => k.toLowerCase().includes('neet') && k.toLowerCase().includes('score')
  );
  return key ? profile[key] : null;
}

export function getExamResult(profile) {
  return (profile?.stream || 'JEE') === 'NEET' ? getNeetScore(profile) : getJeePercentile(profile);
}

// ── Local helpers (fallbacks when backend API is unavailable) ─────────────────

/** Build chart data for a single student's flat test record. */
export function buildStudentChartData(studentTests, testColumns, stream) {
  const testsMap = {};

  // Filter out cross-stream tests (e.g. NEET tests for JEE students)
  const studentStream = String(stream || (studentTests && studentTests.stream) || 'JEE').trim().toUpperCase();
  const NEET_TEST_PREFIX = /^(MMT|NCT|NMT|NRT|NAT|NEET)/i;
  const relevantColumns = (testColumns || []).filter((col) => {
    const { testName } = parseTestColumn(col);
    const isNeetTest = NEET_TEST_PREFIX.test(testName);
    if (studentStream === 'NEET') return isNeetTest;
    return !isNeetTest;
  });

  relevantColumns.forEach((col) => {
    if (/_(MBBS|STATUS)$/i.test(col)) return;
    const { subject, testName, isTotal } = parseTestColumn(col);
    if (!testsMap[testName]) testsMap[testName] = { name: testName };

    const raw = (studentTests || {})[col];
    const hasScore = raw !== undefined && raw !== null && raw !== '' && String(raw).toLowerCase() !== 'absent';
    if (hasScore) {
      const m = parseFloat(raw);
      if (!isNaN(m)) testsMap[testName][subject] = m;
    } else {
      if (!isTotal) testsMap[testName][subject] = null;
    }

  });

  // Status is metadata, not a numeric score. Preserve it for its own test only.
  for (const [key, value] of Object.entries(studentTests || {})) {
    const match = key.match(/^(.*)_(MBBS|STATUS)$/i);
    if (!match) continue;
    const test = Object.keys(testsMap).find(name => name.toUpperCase() === match[1].toUpperCase());
    if (test && (match[2].toUpperCase() === 'MBBS' || testsMap[test][`${test}_MBBS`] == null)) {
      testsMap[test][`${test}_MBBS`] = String(value ?? '').trim().toUpperCase();
    }
  }

  Object.values(testsMap).forEach((testRow) => {
    if (testRow.Total !== undefined && testRow.Total !== null) return;
    const vals = Object.entries(testRow).filter(
      ([k, v]) => k !== 'name' && k !== 'Total' && typeof v === 'number'
    );
    testRow.Total = vals.length ? vals.reduce((s, [, v]) => s + v, 0) : null;
  });

  return sortTestRowsChronologically(clearAdvancedFallback(Object.values(testsMap), studentStream, getExamScope().branch));
}

/** Compute weak subject from a flat student test record. */
export function computeWeakSubject(studentTests, testColumns) {
  if (!studentTests || !testColumns?.length) return 'N/A';
  const totals = {};
  const counts = {};

  testColumns.forEach((col) => {
    const { subject, isTotal } = parseTestColumn(col);
    if (isTotal || subject === 'Total') return;
    const raw = studentTests[col];
    if (raw === undefined || raw === null || raw === '' || String(raw).toLowerCase() === 'absent') return;
    const m = parseFloat(raw);
    if (isNaN(m)) return;
    totals[subject] = (totals[subject] || 0) + m;
    counts[subject] = (counts[subject] || 0) + 1;
  });

  if (!Object.keys(totals).length) return 'N/A';
  return Object.entries(totals)
    .map(([sub, total]) => ({ sub, avg: total / (counts[sub] || 1) }))
    .sort((a, b) => a.avg - b.avg)[0].sub;
}

// ── Past Year Data Management (completely separate) ───────────────────────────

export async function uploadPastYearData(rows) {
  return apiFetch('/api/past-year-data/upload', { method: 'POST', body: { rows } });
}

export async function fetchPastYearData(filters = {}) {
  const params = new URLSearchParams();
  if (filters.year) params.set('year', filters.year);
  if (filters.sponsor) params.set('sponsor', filters.sponsor);
  if (filters.centre) params.set('centre', filters.centre);
  if (filters.state) params.set('state', filters.state);
  if (filters.category) params.set('category', filters.category);
  if (filters.gender) params.set('gender', filters.gender);
  if (filters.remark) params.set('remark', filters.remark);
  return apiFetch(`/api/past-year-data?${params.toString()}`);
}

export async function fetchPastYearFilters() {
  return apiFetch('/api/past-year-data/filters');
}

export async function deletePastYearData(filters = {}) {
  const params = new URLSearchParams();
  if (filters.year) params.set('year', filters.year);
  if (filters.sponsor) params.set('sponsor', filters.sponsor);
  return apiFetch(`/api/past-year-data?${params.toString()}`, { method: 'DELETE' });
}

export function sortTestRowsChronologically(rows) {
  const parseSequence = (name) => {
    const match = name.match(/^([A-Za-z\-]+)(\d+)(.*)$/);
    if (!match) return null;
    return {
      prefix: match[1].toUpperCase().replace(/[^A-Z]/g, ''),
      num: parseInt(match[2], 10)
    };
  };

  const getLogicalIndex = (seq) => {
    if (!seq) return -1;
    if (seq.prefix === 'MT' || seq.prefix === 'PT') return seq.num * 10;
    if (seq.prefix === 'CMT' || seq.prefix === 'JCT') return seq.num * 20 + 5;
    if (seq.prefix === 'FMT') return 1000 + seq.num * 10;
    return -1;
  };

  return rows.sort((a, b) => {
    if (Number.isFinite(a.testSequence) || Number.isFinite(b.testSequence)) {
      return (a.testSequence ?? Number.MAX_SAFE_INTEGER) - (b.testSequence ?? Number.MAX_SAFE_INTEGER) || compareUploadedTests(a.name, b.name);
    }
    if (/^(NCT|NRT|NAT|NA)\d/i.test(a.name) || /^(NCT|NRT|NAT|NA)\d/i.test(b.name)) return compareUploadedTests(a.name, b.name);
    const seqA = parseSequence(a.name);
    const seqB = parseSequence(b.name);
    const idxA = getLogicalIndex(seqA);
    const idxB = getLogicalIndex(seqB);

    if (idxA !== -1 && idxB !== -1 && idxA !== idxB) {
      return idxA - idxB;
    }
    return a.name.localeCompare(b.name, undefined, { numeric: true });
  });
}

/** Delete only the selected profile, preserving all test records. */
export async function deleteSingleProfileApi(rollKey, centerCode) {
  return apiFetch('/api/student-profiles/delete-one', {
    method: 'POST',
    body: { rollKey, centerCode },
  });
}

export async function fetchQualificationMetrics(testKey, stream) {
  const params = new URLSearchParams({ testKey, stream });
  return apiFetch(`/api/analytics/qualification-metrics?${params}`);
}

export function fetchQualificationSummary(testKey, stream) {
  return apiFetch(`/api/analytics/qualification-summary?${new URLSearchParams({testKey, stream})}`);
}

