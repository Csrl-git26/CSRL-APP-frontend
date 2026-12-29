import StudentsTestData from './StudentsTestData';
import { compareUploadedTests } from '../services/dataService';
import ResultWorkbook from './ResultWorkbook';
import AdvancedAttemptUpload from './AdvancedAttemptUpload';
import ResultNotifications from './ResultNotifications';
import { formatOneDecimal } from '../utils/formatOneDecimal';
import MobileChartPopup from './MobileChartPopup';
import PortalUserManagement from './PortalUserManagement';
import PortalLoginTracking from './PortalLoginTracking';
import FacultyTestDashboard from './FacultyTestDashboard';
import { useExamScope, useScopeViewState } from '../context/ExamScopeContext';
import { BranchSelector, UploadScopeSelectors } from './ExamScopeSelectors';

import React, { Component } from 'react';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true };
  }
  componentDidCatch(error, errorInfo) {
    this.setState({ error, errorInfo });
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 20, background: '#fee', color: '#c00' }}>
          <h2>Something went wrong in AdminDashboard.</h2>
          <details style={{ whiteSpace: 'pre-wrap' }}>
            {this.state.error && this.state.error.toString()}
            <br />
            {this.state.errorInfo && this.state.errorInfo.componentStack}
          </details>
        </div>
      );
    }
    return this.props.children; 
  }
}
import { useState, useEffect, useMemo, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Users, Building2, FileText, AlertTriangle, Trophy, ArrowLeft,
  ShieldCheck, Plus, Upload, Download, Package, Pencil, Trash2,
  Search, TrendingUp, TrendingDown, LayoutDashboard, BarChart2,
  Lightbulb, Loader2, CheckCircle2,
  Eye, BarChart3, Flag, Archive,
} from 'lucide-react';
import * as XLSX from 'xlsx/xlsx.mjs';
import MultiSelectDropdown from './MultiSelectDropdown';

import {
  fetchGlobalData,
  fetchOverview,
  fetchRankings,
  fetchCentreLeaderboard,
  fetchTestInsights,
  addStudentApi,
  bulkUpsertStudentsApi,
  updateStudentApi,
  deleteStudentApi,
  deleteSingleProfileApi,
  bulkDeleteStudentsApi,
  upsertTestScoresApi,
  bulkUpsertTestScoresApi,
  parseTestColumn,
  getStreamConfig,
  resolveStudentPhotoUrl,
  deleteTestApi,
  deleteAllStudentDataApi,
  deleteAllTestDataApi,
  uploadPastYearData,
} from '../services/dataService';
import { useToast } from '../context/ToastContext';
import StudentProfileView from './StudentProfileView';
import StudentFormModal from './StudentFormModal';
import TestDataModal from './TestDataModal';
import CentreLeaderboard from './CentreLeaderboard';
import SubjectTopCentres from './SubjectTopCentres';
import PerformanceChart from './PerformanceChart';
import { fetchCentreChart } from '../services/dataService';
import TestInsightsPanel from './TestInsightsPanel';
import AdminWeakTopics from './AdminWeakTopics';
import UploadMarksAwardSheetModal from './UploadMarksAwardSheetModal';
import ClearRawMarksModal from './ClearRawMarksModal';
import PastYearDataTab from './PastYearDataTab';
import InsightsDashboard from './InsightsDashboard';
import CentreDashboard from './CentreDashboard';
import { mapProfileToExcelRow } from './exportUtils';
import { clearWeakTopicsApi, clearRawMarksApi, recomputeAllTopicsApi } from '../services/weakTopicApi';

// ── Constants ─────────────────────────────────────────────────────────────────

const STUDENT_TEMPLATE_COLUMNS = [
  'YEAR', 'Stream', 'SPONSOR', 'PROJECT NAME', 'CENTRE CODE', 'Roll Number',
  'Registration No. (SSRP, CBT, CLT)',
  'PEER GROUP (A, B, C, D, ...)', "STUDENT'S NAME", 'GENDER', 'CATEGORY',
  'Embibe Email Id', 'Embibe Mobile No.', 'Mobile No.', 'DATE OF BIRTH',
  'Mode of Selection (SSRP/CBT-01/CBT-02)', 'Written Test Marks (240)',
  'Interview Marks (90)', 'HO Score in Final Admission List (100)',
  "FATHER'S NAME", 'FATHER NATURE OF WORK', "FATHER'S INCOME (ANNUAL)",
  "MOTHER'S NAME", 'MOTHER NATURE OF WORK', "MOTHER'S INCOME (ANNUAL)",
  'SINGLE CHILD (YES/NO)', 'Number of Siblings', 'PERMANENT ADDRESS',
  'DISTRICT', 'STATE', 'PINCODE',
  '10th SCHOOL NAME', '10th DISTRICT', '10th STATE', '10th BOARD', '10th Percentage',
  '12th SCHOOL NAME', '12th BOARD', '12th DISTRICT', '12th STATE', '12th Percentage',
  'JEE MAINS 2024-25 SCORE CARD (IF ATTEMPTED)',
  'JEE MAINS 2024-25 Percentile', 'JEE Mains 2024-25 Qualification Status',
  'JEE Advanced 2024-25 Marks', 'JEE Advanced 2024-25 Qualification Status',
  'OMR SHEET', 'ADMIT CARD OF CSRL WRITTEN TEST', 'VACCINATION REPORT', 'KYS',
  'INTERVIEW SHEET A', 'INTERVIEW SHEET B', 'SIGNED TERM & CONDITION',
  'SIGNED PARENTS CONSENT', 'MEDICAL CERTIFICATE', 'MEDICAL HISTORY',
  'INDEMNITY CUM DECLARATION', 'DECLARATION CUM AFFIDAVIT',
  'INCOME CERTIFICATE (Original)', 'BANK STATEMENT',
  'CLASS 10TH MARKSHEET', 'CLASS 10TH PASSING CERTIFICATE',
  'CLASS 12TH MARKSHEET', 'CLASS 12TH PASSING CERTIFICATE',
  'AADHAAR CARD NUMBER', 'CATEGORY CERTIFICATE',
  'PHYSICAL DISABILITY CERTIFICATE', 'DOMICILE CERTIFICATE', 'Email Id'
];

const ALL_TABS = [
  { key: 'leaderboard', Icon: Trophy,         label: 'CSRL Dashboard' },
  { key: 'centre-overview', Icon: Building2, label: 'Centre Overview'      },
  { key: 'ranking',     Icon: TrendingUp,      label: 'Rankings'           },
  { key: 'pastyear',    Icon: Package,         label: 'Past Year Data'     },
  { key: 'traineefaculty', Icon: Users,         label: 'Trainee Faculty'    },
  { key: 'logintracking', Icon: Users, label: 'Portal Login Tracking' },
  { key: 'import',      Icon: Upload,          label: 'Import / Export'    },
];
const isDataAdmin = typeof window !== 'undefined' && localStorage.getItem('subRole') === 'DATA_ADMIN';
const TABS = isDataAdmin ? ALL_TABS.filter(t => t.key === 'import') : ALL_TABS.filter(t => t.key !== 'import');

// ── Helpers ────────────────────────────────────────────────────────────────────

function normalizeCellValue(v) {
  return (v === undefined || v === null) ? '' : String(v).trim();
}

function normalizeRollKey(v) {
  return normalizeCellValue(v).replace(/\.0+$/, '').toUpperCase();
}

function normalizeCenterCode(v) {
  return normalizeCellValue(v).toUpperCase();
}

function displayCenter(code) {
  if (!code) return '—';
  const upper = code.toUpperCase();
  if (upper === 'GAIL' || upper === 'KNP') return 'KNP';
  if (upper === 'OIL_INDIA' || upper === 'JDH') return 'JDH';
  return code;
}

function displaySponsor(code) {
  if (!code) return '—';
  const upper = code.toUpperCase();
  if (upper === 'GAIL' || upper === 'KNP') return 'GAIL';
  if (upper === 'OIL_INDIA' || upper === 'JDH') return 'OIL_INDIA';
  return '—';
}

function getRowField(row, keys) {
  const normalizedKeys = keys.map(k => k.toLowerCase().trim());
  for (const [k, v] of Object.entries(row)) {
    if (v !== undefined && v !== null && v !== '') {
      if (normalizedKeys.includes(k.toLowerCase().trim())) {
        return v;
      }
    }
  }
  return '';
}

function mapExcelStudentToProfile(row) {
  const roll   = normalizeRollKey(getRowField(row, ['Roll Number', 'roll_number', 'ROLL_NUMBER', 'roll', 'ROLL_KEY', 'Registration no.', 'ROLL NO.', 'ROLL NO', 'ROO NUMBER']));
  const name   = normalizeCellValue(getRowField(row, ["STUDENT'S NAME", 'name', 'Name']));
  const centre = normalizeCenterCode(getRowField(row, ['CENTRE CODE', 'centre', 'Center', 'center', 'centerCode']));
  const stream = normalizeCellValue(getRowField(row, ['stream', 'Stream', 'STREAM'])).toUpperCase() || 'JEE';

  return {
    YEAR:                      normalizeCellValue(getRowField(row, ['YEAR', 'Year', 'year'])),
    ROLL_KEY: roll,
    "STUDENT'S NAME": name,
    'Registration no.':        normalizeCellValue(getRowField(row, ['Registration No. (SSRP, CBT, CLT)', 'Registration no.', 'registration_no'])),
    centerCode:                centre,
    stream:                    stream === 'NEET' ? 'NEET' : 'JEE',
    SPONSOR:                   normalizeCellValue(getRowField(row, ['SPONSOR', 'SPONSER', 'COMPANY', 'PSU', 'ORGANIZATION'])),
    'PROJECT NAME':            normalizeCellValue(getRowField(row, ['PROJECT NAME', 'project_name'])),
    'CENTRE CODE':             normalizeCellValue(getRowField(row, ['CENTRE CODE', 'centre_code'])),
    'Roll Number':             roll,
    'PEER GROUP':              normalizeCellValue(getRowField(row, ['PEER GROUP', 'PEER GROUP (A, B, C, D, ...)', 'peer_group'])),
    GENDER:                    normalizeCellValue(getRowField(row, ['GENDER', 'gender', 'Gender'])),
    CATEGORY:                  normalizeCellValue(getRowField(row, ['CATEGORY', 'category', 'Category'])),
    'Embibe Email Id':         normalizeCellValue(getRowField(row, ['Embibe Email Id', 'embibe_email_id'])),
    'Embibe Mobile No.':       normalizeCellValue(getRowField(row, ['Embibe Mobile No.', 'embibe_mobile_no'])),
    'Mobile No.':              normalizeCellValue(getRowField(row, ['Mobile No.', 'mobile', 'Mobile', 'mobile_no'])),
    'DATE OF BIRTH':           normalizeCellValue(getRowField(row, ['DATE OF BIRTH', 'dob', 'Date of Birth'])),
    'Mode of Selection':       normalizeCellValue(getRowField(row, ['Mode of Selection', 'Mode of Selection (SSRP/CBT-01/CBT-02)', 'mode_of_selection'])),
    'Written Test Marks (240)':normalizeCellValue(getRowField(row, ['Written Test Marks (240)', 'written_test_marks'])),
    'Interview Marks (90)':    normalizeCellValue(getRowField(row, ['Interview Marks (90)', 'interview_marks'])),
    'HO Score in Final Admission': normalizeCellValue(getRowField(row, ['HO Score in Final Admission', 'HO Score in Final Admission List (100)', 'ho_score'])),
    "FATHER'S NAME":           normalizeCellValue(getRowField(row, ["FATHER'S NAME", 'parent_name', 'father_name'])),
    'FATHER NATURE OF WORK':   normalizeCellValue(getRowField(row, ['FATHER NATURE OF WORK', 'father_nature_of_work'])),
    "FATHER'S INCOME (ANNUAL)":normalizeCellValue(getRowField(row, ["FATHER'S INCOME (ANNUAL)", 'father_income'])),
    "MOTHER'S NAME":           normalizeCellValue(getRowField(row, ["MOTHER'S NAME", 'mother_name'])),
    'MOTHER NATURE OF WORK':   normalizeCellValue(getRowField(row, ['MOTHER NATURE OF WORK', 'mother_nature_of_work'])),
    "MOTHER'S INCOME (ANNUAL)":normalizeCellValue(getRowField(row, ["MOTHER'S INCOME (ANNUAL)", 'mother_income'])),
    'SINGLE CHILD (YES/NO)':   normalizeCellValue(getRowField(row, ['SINGLE CHILD (YES/NO)', 'single_child'])),
    'Number of Siblings':      normalizeCellValue(getRowField(row, ['Number of Siblings', 'number_of_siblings'])),
    'PARMANENT ADDRESS':       normalizeCellValue(getRowField(row, ['PARMANENT ADDRESS', 'PERMANENT ADDRESS', 'address', 'Address'])),
    DISTRICT:                  normalizeCellValue(getRowField(row, ['DISTRICT', 'district'])),
    STATE:                     normalizeCellValue(getRowField(row, ['STATE', 'state'])),
    PINCODE:                   normalizeCellValue(getRowField(row, ['PINCODE', 'pincode'])),
    '10th SCHOOL NAME':        normalizeCellValue(getRowField(row, ['10th SCHOOL NAME', 'school_10'])),
    '10th DISTRICT':           normalizeCellValue(getRowField(row, ['10th DISTRICT', 'DISTRICT_10', 'district_10'])),
    '10th STATE':              normalizeCellValue(getRowField(row, ['10th STATE', 'STATE_10', 'state_10'])),
    '10th BOARD':              normalizeCellValue(getRowField(row, ['10th BOARD', 'board_10'])),
    '10th Precentage':         normalizeCellValue(getRowField(row, ['10th Percentage', '10th Precentage', 'percentage_10'])),
    '12th SCHOOL NAME':        normalizeCellValue(getRowField(row, ['12th SCHOOL NAME', 'school_12'])),
    '12th BOARD':              normalizeCellValue(getRowField(row, ['12th BOARD', 'board_12'])),
    '12th DISTRICT':           normalizeCellValue(getRowField(row, ['12th DISTRICT', 'DISTRICT_12', 'district_12'])),
    '12th STATE':              normalizeCellValue(getRowField(row, ['12th STATE', 'STATE_12', 'state_12'])),
    '12th Precentage':         normalizeCellValue(getRowField(row, ['12th Percentage', '12th Precentage', 'percentage_12'])),
    'JEE MAINS SCORE CARD':    normalizeCellValue(getRowField(row, ['JEE MAINS 2024-25 SCORE CARD (IF ATTEMPTED)', 'jee_mains_score_card'])),
    'JEE MAINS 2024-25 Precentille': normalizeCellValue(getRowField(row, ['JEE MAINS 2024-25 Percentile', 'JEE MAINS 2024-25 Precentille', 'jee_mains_percentile'])),
    'JEE Mains Qualification Status': normalizeCellValue(getRowField(row, ['JEE Mains 2024-25 Qualification Status', 'jee_mains_qualification_status'])),
    'JEE Advanced Marks':      normalizeCellValue(getRowField(row, ['JEE Advanced 2024-25 Marks', 'jee_advanced_marks'])),
    'JEE Advanced Qualification Status': normalizeCellValue(getRowField(row, ['JEE Advanced 2024-25 Qualification Status', 'jee_advanced_qualification_status'])),
    'OMR SHEET':               normalizeCellValue(getRowField(row, ['OMR SHEET', 'omr_sheet'])),
    'ADMIT CARD OF CSRL WRITTEN TEST': normalizeCellValue(getRowField(row, ['ADMIT CARD OF CSRL WRITTEN TEST', 'admit_card_csrl_written_test'])),
    'VACCINATION REPORT':      normalizeCellValue(getRowField(row, ['VACCINATION REPORT', 'vaccination_report'])),
    'KYS':                     normalizeCellValue(getRowField(row, ['KYS', 'kys'])),
    'INTERVIEW SHEET A':       normalizeCellValue(getRowField(row, ['INTERVIEW SHEET A', 'interview_sheet_a'])),
    'INTERVIEW SHEET B':       normalizeCellValue(getRowField(row, ['INTERVIEW SHEET B', 'interview_sheet_b'])),
    'SIGNED TERM & CONDITION': normalizeCellValue(getRowField(row, ['SIGNED TERM & CONDITION', 'signed_term_condition'])),
    'SIGNED PARENTS CONSENT':  normalizeCellValue(getRowField(row, ['SIGNED PARENTS CONSENT', 'signed_parents_consent'])),
    'MEDICAL CERTIFICATE':     normalizeCellValue(getRowField(row, ['MEDICAL CERTIFICATE', 'medical_certificate'])),
    'MEDICAL HISTORY':         normalizeCellValue(getRowField(row, ['MEDICAL HISTORY', 'medical_history'])),
    'INDEMNITY CUM DECLARATION': normalizeCellValue(getRowField(row, ['INDEMNITY CUM DECLARATION', 'indemnity_cum_declaration'])),
    'DECLARATION CUM AFFIDAVIT': normalizeCellValue(getRowField(row, ['DECLARATION CUM AFFIDAVIT', 'declaration_cum_affidavit'])),
    'INCOME CERTIFICATE (Original)': normalizeCellValue(getRowField(row, ['INCOME CERTIFICATE (Original)', 'income_certificate'])),
    'BANK STATEMENT':          normalizeCellValue(getRowField(row, ['BANK STATEMENT', 'bank_statement'])),
    'CLASS 10TH MARKSHEET':    normalizeCellValue(getRowField(row, ['CLASS 10TH MARKSHEET', 'class_10_marksheet'])),
    'CLASS 10TH PASSING CERTIFICATE': normalizeCellValue(getRowField(row, ['CLASS 10TH PASSING CERTIFICATE', 'class_10_passing_certificate'])),
    'CLASS 12TH MARKSHEET':    normalizeCellValue(getRowField(row, ['CLASS 12TH MARKSHEET', 'class_12_marksheet'])),
    'CLASS 12TH PASSING CERTIFICATE': normalizeCellValue(getRowField(row, ['CLASS 12TH PASSING CERTIFICATE', 'class_12_passing_certificate'])),
    'AADHAAR CARD NUMBER':     normalizeCellValue(getRowField(row, ['AADHAAR CARD NUMBER', 'aadhaar_card_number'])),
    'CATEGORY CERTIFICATE':    normalizeCellValue(getRowField(row, ['CATEGORY CERTIFICATE', 'category_certificate'])),
    'PHYSICAL DISABILITY CERTIFICATE': normalizeCellValue(getRowField(row, ['PHYSICAL DISABILITY CERTIFICATE', 'physical_disability_certificate'])),
    'DOMICILE CERTIFICATE':    normalizeCellValue(getRowField(row, ['DOMICILE CERTIFICATE', 'domicile_certificate'])),
    'Email Id':                normalizeCellValue(getRowField(row, ['Email Id', 'email_id', 'email'])),
    
    // Legacy mapping (just in case)
    'parent_mobile':           normalizeCellValue(getRowField(row, ['parent_mobile', 'Parent Mobile'])),
    'FUTURE COLLEGE (TARGET)': normalizeCellValue(getRowField(row, ['future_college', 'FUTURE COLLEGE (TARGET)'])),
    'WEAK SUBJECT (MANUAL)':   normalizeCellValue(getRowField(row, ['weak_subject_manual', 'WEAK SUBJECT (MANUAL)'])),
    'STUDENT PHOTO URL':       normalizeCellValue(getRowField(row, ['student_photo_url', 'STUDENT PHOTO URL'])),
  };
}

function mapExcelMarkRow(row, testKey) {
  const roll = normalizeRollKey(getRowField(row, ['roll_number', 'ROLL_NUMBER', 'Roll Number', 'Roll num', 'roll', 'ROLL_KEY', 'ROLL NO.', 'ROLL NO', 'ROO NUMBER']));

  const updateObj = {};

  // Extract test key from row if available, otherwise fallback to dropdown selection
  const rowTestKey = getRowField(row, ['test_key', 'test key', 'Test Key']) || testKey;

  // NEET sheet: map subject score columns to proper subject names under the test key
  const neetSubjectMap = {
    'physics score': 'Physics',
    'chemistry score': 'Chemistry',
    'botany score': 'Botany',
    'zoology score': 'Zoology',
    'biology score': 'Biology',
  };
  const totalColNames = ['marks scored', 'marks', 'score', 'total marks', 'total_marks', 'total'];

  // MBBS status column (STATUS STATE='MBBS' or similar)
  const mbbsStatusKey = Object.keys(row).find(k => k.toLowerCase().includes('status state') || k.toLowerCase() === 'mbbs' || k.toLowerCase() === 'mbbs status' || k.toLowerCase() === "status state='mbbs'");
  if (mbbsStatusKey) {
    const mbbsVal = String(row[mbbsStatusKey] || '').trim().toUpperCase();
    updateObj[`${rowTestKey}_MBBS`] = (mbbsVal === 'MBBS' || mbbsVal === 'YES' || mbbsVal === 'Y' || mbbsVal === 'TRUE' || mbbsVal === '1') ? 'MBBS' : 'NO';
  }

  // Metadata columns that should not be inserted as test scores
  const ignoreCols = [
    'roll_number', 'roll number', 'roll num', 'roll', 'roll_key',
    'name', 'student name', 'student_name', 'student',
    'stream', 'centre', 'center', 'centres', 'test_key', 'test key',
    'rank', 's.no.', 'sno', 'sl no', 's.no', 'gender', 'category',
  ];
  if (mbbsStatusKey) ignoreCols.push(mbbsStatusKey.trim().toLowerCase());

  for (const [key, val] of Object.entries(row)) {
    const lowerKey = key.trim().toLowerCase();
    if (!lowerKey || ignoreCols.includes(lowerKey)) continue;

    // NEET subject score columns → e.g. MMT01_Physics
    if (neetSubjectMap[lowerKey]) {
      updateObj[`${rowTestKey}_${neetSubjectMap[lowerKey]}`] = normalizeCellValue(val);
      continue;
    }

    // Map generic total marks columns to the specific test key
    if (totalColNames.includes(lowerKey)) {
      updateObj[rowTestKey] = normalizeCellValue(val);
      continue;
    }

    const originalKey = key.trim();
    if (rowTestKey && !originalKey.toLowerCase().startsWith(rowTestKey.toLowerCase() + '_')) {
      updateObj[`${rowTestKey}_${originalKey}`] = normalizeCellValue(val);
    } else {
      updateObj[originalKey] = normalizeCellValue(val);
    }
  }

  // Remove empty values so we don't accidentally overwrite existing scores with blanks
  for (const k of Object.keys(updateObj)) {
    if (updateObj[k] === '' || updateObj[k] === null || updateObj[k] === undefined) {
      delete updateObj[k];
    }
  }

  return {
    roll,
    test: testKey,
    updateObj,
    centre: getRowField(row, ['centre', 'center', 'centres', 'centerCode']),
    stream: getRowField(row, ['stream', 'Stream', 'STREAM']),
    name: getRowField(row, ['name', 'Name', "STUDENT'S NAME"])
  };
}

/**
 * Build flat marks rows from profiles + tests for the marks table.
 * Dynamically handles JEE (Phy/Che/Mat) and NEET (Phy/Che/Bio).
 */
function buildMarksRows(profiles, tests, testColumns) {
  const rows = [];
  const subjectCols = (testColumns || []).filter((c) => !parseTestColumn(c).isTotal);
  if (!subjectCols.length) return rows;

  profiles.forEach((profile) => {
    const testDoc = tests.find((t) => t.ROLL_KEY === profile.ROLL_KEY);
    if (!testDoc) return;

    const stream    = profile.stream || testDoc.stream || 'JEE';
    const testNames = new Set(subjectCols.map((c) => parseTestColumn(c).testName));

    testNames.forEach((testName) => {
      const subjects = {};
      let hasAnyScore = false;

      subjectCols.forEach((col) => {
        const meta = parseTestColumn(col);
        if (meta.testName !== testName) return;
        const raw = testDoc[col];
        if (raw === undefined || raw === null || raw === '' || String(raw).toLowerCase() === 'absent') return;
        const n = parseFloat(raw);
        if (!isNaN(n)) { subjects[meta.subject] = n; hasAnyScore = true; }
      });

      if (!hasAnyScore) return;

      const total = Object.values(subjects).reduce((s, v) => s + v, 0);
      rows.push({
        roll:     profile.ROLL_KEY,
        name:     profile["STUDENT'S NAME"] || '',
        centre:   profile.centerCode || '',
        sponsor:  profile.SPONSOR || '',
        stream,
        test:     testName,
        subjects,
        total,
      });
    });
  });

  return rows.sort(
    (a, b) =>
      a.roll.localeCompare(b.roll) ||
      String(a.test).localeCompare(String(b.test), undefined, { numeric: true })
  );
}

function getInitials(name = '') {
  return name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

function pctBar(numerator, denominator) {
  return denominator > 0 ? Math.round((numerator / denominator) * 100) : 0;
}

// ── Component ─────────────────────────────────────────────────────────────────


function SingleProfileEdit({ profiles, onEdit }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const keyFor = p => JSON.stringify([p.ROLL_KEY, p.centerCode]);
  const matches = profiles.filter(p => query.trim() && [p.ROLL_KEY, p["STUDENT'S NAME"], p.centerCode].some(value => String(value || '').toLowerCase().includes(query.trim().toLowerCase())));
  const profile = matches.find(p => keyFor(p) === selected);
  return <div style={{ borderTop: '1px solid #e2e8f0', marginTop: 16, paddingTop: 14 }}>
    <h3 style={{ fontSize: 14, margin: '0 0 10px' }}>Edit student profile</h3>
    <label style={{ display: 'block', marginBottom: 10 }}>Search by name, roll number or centre
      <input className="input" value={query} onChange={e => { setQuery(e.target.value); setSelected(''); }} placeholder="Find a student" style={{ width: '100%', marginTop: 5 }} />
    </label>
    {query.trim() && <label style={{ display: 'block', marginBottom: 10 }}>Select student
      <select className="input select" value={selected} onChange={e => setSelected(e.target.value)} style={{ width: '100%', marginTop: 5 }}>
        <option value="">Select a profile ({matches.length} found)</option>
        {matches.map(p => <option key={keyFor(p)} value={keyFor(p)}>{p["STUDENT'S NAME"] || 'Unnamed student'} — {p.ROLL_KEY} — {p.centerCode} — {p.stream || 'JEE'}</option>)}
      </select>
    </label>}
    <button type="button" className="btn btn-primary btn-sm" disabled={!profile} onClick={() => onEdit(profile)}>Edit selected profile</button>
  </div>;
}

function SingleProfileDelete({ profiles, onDeleted }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const keyFor = p => JSON.stringify([p.ROLL_KEY, p.centerCode]);
  const matches = profiles.filter(p => {
    const q = query.trim().toLowerCase();
    return q && [p.ROLL_KEY, p["STUDENT'S NAME"], p.centerCode].some(v => String(v || '').toLowerCase().includes(q));
  });
  const profile = matches.find(p => keyFor(p) === selected);
  const remove = async () => {
    if (!profile || busy) return;
    const name = profile["STUDENT'S NAME"] || 'Unnamed student';
    if (!window.confirm(`Permanently delete only this student profile?\n\n${name}\nRoll: ${profile.ROLL_KEY}\nCentre: ${profile.centerCode}\n\nTest records and profiles at other centres will be kept.`)) return;
    setBusy(true);
    setMessage('');
    try {
      await deleteSingleProfileApi(profile.ROLL_KEY, profile.centerCode);
      setSelected('');
      setMessage(`Deleted profile ${profile.ROLL_KEY} / ${profile.centerCode}. Test records retained.`);
      onDeleted(profile);
    } catch (e) {
      setMessage(e.message || 'Unable to delete profile.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ borderTop: '1px solid #e2e8f0', marginTop: 16, paddingTop: 14 }}>
      <h3 style={{ fontSize: 14, margin: '0 0 10px' }}>Delete a single student profile</h3>
      <label style={{ display: 'block', marginBottom: 8 }}>
        Search by roll number, name or centre
        <input className="input" value={query} disabled={busy} onChange={e => { setQuery(e.target.value); setSelected(''); setMessage(''); }} placeholder="e.g. 2728026" style={{ width: '100%', marginTop: 5 }} />
      </label>
      {query.trim() && <label style={{ display: 'block', marginBottom: 10 }}>
        Select the exact profile
        <select className="input select" value={selected} disabled={busy} onChange={e => setSelected(e.target.value)} style={{ width: '100%', marginTop: 5 }}>
          <option value="">Select a profile ({matches.length} found)</option>
          {matches.map(p => <option key={keyFor(p)} value={keyFor(p)}>{p["STUDENT'S NAME"] || 'Unnamed student'} — {p.ROLL_KEY} — Centre: {p.centerCode} — {p.stream || 'JEE'}</option>)}
        </select>
      </label>}
      {profile && <p style={{ fontSize: 13 }}>Selected: <strong>{profile["STUDENT'S NAME"]} · {profile.ROLL_KEY} · {profile.centerCode}</strong></p>}
      <button type="button" className="btn btn-sm" disabled={!profile || busy} onClick={remove} style={{ background: '#dc2626', color: '#fff' }}>{busy ? 'Deleting…' : 'Delete selected profile'}</button>
      <p style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>Deletes only the selected profile. Test records are retained.</p>
      {message && <p role="status" style={{ fontSize: 13 }}>{message}</p>}
    </div>
  );
}

export default function AdminDashboard() {
  const [recomputingTopics, setRecomputingTopics] = useState(false);
  const { activePage, setActivePage } = useOutletContext();
  const showToast = useToast();

  const [data,            setData]            = useState(null);
  const [overview,        setOverview]        = useState(null);
  const [leaderboardRanks, setLeaderboardRanks] = useState(null);
  const [centreBoard,     setCentreBoard]     = useState([]);
  const [selectedTrendCentre, setSelectedTrendCentre] = useState('');
  const [trendChartData, setTrendChartData] = useState([]);
  const [trendChartLoading, setTrendChartLoading] = useState(false);
  const [loading,         setLoading]         = useState(true);
  const [error,           setError]           = useState('');

  const [viewingStudentId, setViewingStudentId] = useScopeViewState('AdminDashboard.student', null);
  const [previousPage, setPreviousPage] = useState('leaderboard');
  const [selectedTestKey,  setSelectedTestKey]  = useState('');
  const [selectedSubject, setSelectedSubject] = useState('Total');
  const [selectedLeaderboardTestKeys, setSelectedLeaderboardTestKeys] = useState([]);
  const [manualTestOptions, setManualTestOptions] = useState([]);

  const [searchTerm,     setSearchTerm]     = useState('');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterCenter,   setFilterCenter]   = useScopeViewState('admin.centre', 'ALL');
  const [filterStream,   setFilterStream]   = useState('ALL');
  const { stream: globalStream, setStream: setGlobalStream, branch, setBranch } = useExamScope();
  const [filterSponsor,  setFilterSponsor]  = useState('ALL');
  const [filterGender,   setFilterGender]   = useState('ALL');
  const [filterState,    setFilterState]    = useState('ALL');

  const [marksSearch,  setMarksSearch]  = useState('');
  const [marksTestF,   setMarksTestF]   = useState('');
  const [marksCentreF, setMarksCentreF] = useState('');
  
  const [matrixStreamFilter, setMatrixStreamFilter] = useState('ALL');

  const [modalMode,    setModalMode]    = useState(null);
  const [modalStudent, setModalStudent] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [showMarksAwardModal, setShowMarksAwardModal] = useState(false);
  const [showClearRawMarksModal, setShowClearRawMarksModal] = useState(false);
  const [showGraphsModal, setShowGraphsModal] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState([]);

  const [importMode,    setImportMode]    = useState(null);
  const [uploadPreview, setUploadPreview] = useState([]);
  const [uploadError,   setUploadError]   = useState('');
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadTestKey, setUploadTestKey] = useState('');
  const [marksImportMode, setMarksImportMode] = useState('merge');
  const [uploadStream, setUploadStream] = useState(globalStream);
  const [uploadBranch, setUploadBranch] = useState(branch);
  const fileRef = useRef(null);

  const [testInsightsSnapshot, setTestInsightsSnapshot] = useState(null);
  const [testInsightsLoading, setTestInsightsLoading] = useState(false);
  const [testInsightsError, setTestInsightsError] = useState('');

  // Sync selectedTrendCentre to first centre in board
  useEffect(() => {
    if (centreBoard.length > 0 && !selectedTrendCentre) {
      setSelectedTrendCentre(centreBoard[0].code);
    }
  }, [centreBoard, selectedTrendCentre]);

  // Fetch trend data
  useEffect(() => {
    if (!selectedTrendCentre) return;
    let isMounted = true;
    setTrendChartLoading(true);
    fetchCentreChart(selectedTrendCentre, globalStream)
      .then(res => {
        if (isMounted) setTrendChartData(res.chartData || []);
      })
      .catch(err => console.error('Failed to fetch trend data:', err))
      .finally(() => {
        if (isMounted) setTrendChartLoading(false);
      });
    return () => { isMounted = false; };
  }, [selectedTrendCentre, globalStream]);

  
  // Trigger to refetch backend analytics
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [showStudentRankingModal, setShowStudentRankingModal] = useState(null);
  const triggerRefresh = () => setRefreshTrigger((prev) => prev + 1);

  // ── Bootstrap ──────────────────────────────────────────────────────────────

  useEffect(() => {
    fetchGlobalData()
      .then((d) => {
        setData(d);
        const rankingCols = (d.testColumns || [])
          .filter((c) => !String(c).includes('_') && (/^(MMT|NCT|NMT|NRT|NAT|NEET)/i.test(c) === (globalStream === 'NEET')))
          .sort((a, b) => compareUploadedTests(b, a));
        const candidate = rankingCols[0];
        if (candidate && !selectedTestKey) setSelectedTestKey(candidate);
      })
      .catch((err) => setError('Failed to load dashboard data: ' + err.message))
      .finally(() => setLoading(false));

    fetchOverview(null, null, globalStream).then(setOverview).catch(() => null);
  }, [refreshTrigger, globalStream]);

  // Sync selectedTestKey to leaderboard default
  useEffect(() => {

    if (selectedTestKey && selectedLeaderboardTestKeys.length === 0) {
      setSelectedLeaderboardTestKeys([selectedTestKey]);
    }
  }, [selectedTestKey]);




  // ── Derived data ───────────────────────────────────────────────────────────

  const rankingTestColumns = useMemo(
    () => (data?.testColumns || [])
      .filter((c) => !String(c).includes('_'))
      .sort((a, b) => compareUploadedTests(b, a)),
    [data]
  );

  const allTestOptions = useMemo(() => {
    const sorted = [...new Set([...manualTestOptions, ...rankingTestColumns])]
      .sort((a, b) => compareUploadedTests(b, a));
    return sorted;
  }, [manualTestOptions, rankingTestColumns]);

  // Stream-filtered test options: use prefix-based detection first (same as backend).
  // NEET prefixes: NCT, MMT, NMT, NEET  /  JEE: everything else (MT, CMT, FMT, PT, JCT)
  const NEET_TEST_PREFIX_ADMIN = /^(MMT|NCT|NMT|NRT|NAT|NEET)/i;
  const streamTestOptions = useMemo(() => {
    if (!globalStream || globalStream === 'ALL') return allTestOptions;

    // Primary: filter by test name prefix
    const prefixFiltered = allTestOptions.filter(k => {
      if (k === 'ALL_FMT') return true; // always include aggregator option
      const isNeetTest = NEET_TEST_PREFIX_ADMIN.test(k);
      if (globalStream === 'NEET') return isNeetTest;
      return !isNeetTest;
    });
    if (prefixFiltered.filter(k => k !== 'ALL_FMT').length > 0) {
      const sorted = prefixFiltered.filter(k => k !== 'ALL_FMT').sort((a, b) => compareUploadedTests(b, a));
      return sorted;
    }

    // Fallback: column-based detection (for non-standard test names)
    const profiles = data?.profiles || [];
    const tests = data?.tests || [];
    const streamRollKeys = new Set(profiles.filter(p => (p.stream || 'JEE') === globalStream).map(p => p.ROLL_KEY));
    const streamTests = tests.filter(t => streamRollKeys.has(t.ROLL_KEY));
    const baseKeys = new Set();
    for (const t of streamTests) {
      for (const k of Object.keys(t)) {
        if (allTestOptions.includes(k) && !k.includes('_')) {
          const val = Number(t[k]);
          if (t[k] != null && t[k] !== '' && val !== 0 && !isNaN(val)) {
            let include = true;
            if (data && data.testColumns) {
              const cols = data.testColumns.filter(c => c.startsWith(k + '_'));
              const hasMath = cols.some(c => c.toLowerCase().includes('math'));
              const hasBio = cols.some(c => c.toLowerCase().includes('bio') || c.toLowerCase().includes('bot') || c.toLowerCase().includes('zoo'));
              if (globalStream === 'NEET' && hasMath && !hasBio) include = false;
              if (globalStream === 'JEE' && hasBio && !hasMath) include = false;
            }
            if (include) baseKeys.add(k);
          }
        }
      }
    }
    if (baseKeys.size === 0) return [];
    const sorted = [...baseKeys].sort((a, b) => compareUploadedTests(b, a));
    return sorted;
  }, [allTestOptions, globalStream, data]);


  // Never fall back to a test from the other stream/branch, including an empty Advanced branch.
  useEffect(() => {
    if (!streamTestOptions.includes(selectedTestKey)) {
      setSelectedTestKey(streamTestOptions.find(k => k !== 'ALL_FMT') || '');
    }
  }, [streamTestOptions, selectedTestKey]);

  const studentDataTests = useMemo(() => {
    const times = data?.resultUploadTimes || {};
    // The server supplies columns oldest first; keep that sequence for undated tests and ties.
    const allowed = new Set(streamTestOptions);
    return [...new Set(data?.testColumns || [])]
      .filter(t => t !== 'ALL_FMT' && allowed.has(t) && rankingTestColumns.includes(t))
      .reverse()
      .sort((a, b) => (times[b] ?? 0) - (times[a] ?? 0));
  }, [data, streamTestOptions, rankingTestColumns]);

  const activeLeaderboardKeys = useMemo(() => {
    const valid = selectedLeaderboardTestKeys.filter(k => streamTestOptions.includes(k));
    if (valid.length > 0) return [valid.sort((a, b) => compareUploadedTests(b, a))[0]];
    const fallback = streamTestOptions.filter(o => o !== 'ALL_FMT')[0] || streamTestOptions[0];
    return fallback ? [fallback] : [];
  }, [selectedLeaderboardTestKeys, streamTestOptions]);

  const leaderboardTest = activeLeaderboardKeys[0] || '';
  const rankingKey = (selectedSubject === 'Total' || selectedSubject === 'Qualification')
    ? leaderboardTest : `${leaderboardTest}_${selectedSubject}`;
  const rankingScope = JSON.stringify([globalStream, branch, rankingKey]);
  const currentRanks = leaderboardRanks?.scope === rankingScope ? leaderboardRanks : null;
  const leaderboardTopRanked = currentRanks?.top || [];
  const leaderboardBottomRanked = currentRanks?.bottom || [];

  useEffect(() => {
    if (!leaderboardTest) return;
    let cancelled = false;
    fetchCentreLeaderboard(null, rankingKey, globalStream)
      .then(board => { if (!cancelled) setCentreBoard(Array.isArray(board) ? board : []); })
      .catch(() => { if (!cancelled) setCentreBoard([]); });

    const ranks = order => fetchRankings(null, {
      testKey: rankingKey, limit: 15, order, stream: globalStream,
    }).catch(() => ({ ranked: [] }));
    Promise.all([ranks('desc'), ranks('asc')]).then(([top, bottom]) => {
      if (!cancelled) setLeaderboardRanks({ scope: rankingScope, top: top.ranked || [], bottom: bottom.ranked || [] });
    });
    return () => { cancelled = true; };
  }, [leaderboardTest, rankingKey, rankingScope, globalStream, refreshTrigger]);

  // Dashboard analytics must use the same test selection as its leaderboard.
  const insightsTestKey = activePage === 'leaderboard' ? activeLeaderboardKeys.join(',') : selectedTestKey;
  const insightsScope = JSON.stringify([globalStream, branch, insightsTestKey]);
  const testInsights = testInsightsSnapshot?.scope === insightsScope ? testInsightsSnapshot.data : null;

  useEffect(() => {
    setTestInsightsSnapshot(null);
    setTestInsightsError('');
    if (!insightsTestKey) { setTestInsightsLoading(false); return undefined; }
    let cancelled = false;
    setTestInsightsLoading(true);
    setTestInsightsError('');
    fetchTestInsights(null, insightsTestKey, null, globalStream)
      .then((d) => {
        if (!cancelled) setTestInsightsSnapshot({ scope: insightsScope, data: d });
      })
      .catch((err) => {
        if (!cancelled) setTestInsightsError(err.message || 'Failed to load test analysis');
      })
      .finally(() => {
        if (!cancelled) setTestInsightsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [insightsTestKey, insightsScope, refreshTrigger, globalStream, branch]);

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    const q = searchTerm.toLowerCase();
    return data.profiles.filter((p) => {
      const matchSearch  = !q || (p["STUDENT'S NAME"] || '').toLowerCase().includes(q) || (p.ROLL_KEY || '').toLowerCase().includes(q);
      const matchCat     = filterCategory === 'ALL' || p.CATEGORY   === filterCategory;
      const matchCenter  = filterCenter   === 'ALL' || p.centerCode === filterCenter;
      const effectiveStream = filterStream !== 'ALL' ? filterStream : (globalStream !== 'ALL' ? globalStream : 'ALL');
      const matchStream  = effectiveStream === 'ALL' || (p.stream || 'JEE') === effectiveStream;
      const matchSponsor = filterSponsor  === 'ALL' || (p.SPONSOR || displaySponsor(p.centerCode)) === filterSponsor;
      const matchGender  = filterGender   === 'ALL' || p.GENDER === filterGender;
      const matchState   = filterState    === 'ALL' || p.STATE === filterState;
      return matchSearch && matchCat && matchCenter && matchStream && matchSponsor && matchGender && matchState;
    }).sort((a, b) => a.ROLL_KEY.localeCompare(b.ROLL_KEY, undefined, { numeric: true }));
  }, [data, searchTerm, filterCategory, filterCenter, filterStream, filterSponsor, filterGender, filterState]);

  const categories  = useMemo(() => ['ALL', ...[...new Set((data?.profiles || []).map((p) => p.CATEGORY).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)))], [data]);
  const centersList = useMemo(() => ['ALL', ...[...new Set((data?.profiles || []).map((p) => p.centerCode).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)))], [data]);
  const sponsorsList = useMemo(() => ['ALL', ...[...new Set((data?.profiles || []).map((p) => p.SPONSOR || displaySponsor(p.centerCode)).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)))], [data]);
  const gendersList = useMemo(() => ['ALL', ...[...new Set((data?.profiles || []).map((p) => p.GENDER).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)))], [data]);
  const statesList  = useMemo(() => ['ALL', ...[...new Set((data?.profiles || []).map((p) => p.STATE).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)))], [data]);

  // All unique subjects across test columns (for dynamic marks table header)
  const allSubjects = useMemo(() => {
    const seen = new Set();
    (data?.testColumns || []).forEach((col) => {
      const { subject, isTotal } = parseTestColumn(col);
      if (!isTotal && subject !== 'Total') {
        const lower = subject.toLowerCase();
        if (globalStream === 'JEE' && (lower.includes('bot') || lower.includes('zoo') || lower.includes('bio'))) return;
        if (globalStream === 'NEET' && (lower.includes('math') || lower.includes('mat'))) return;
        seen.add(subject);
      }
    });
    return Array.from(seen);
  }, [data, globalStream]);

  const flatMarks = useMemo(
    () => buildMarksRows(data?.profiles || [], data?.tests || [], data?.testColumns || []),
    [data]
  );

  const filteredFlatMarks = useMemo(() => {
    const q = marksSearch.toLowerCase();
    return flatMarks.filter((m) => {
      const matchQ = !q || m.roll.toLowerCase().includes(q) || (m.name || '').toLowerCase().includes(q);
      const matchT = !marksTestF   || m.test   === marksTestF;
      const matchC = !marksCentreF || m.centre === marksCentreF;
      return matchQ && matchT && matchC;
    });
  }, [flatMarks, marksSearch, marksTestF, marksCentreF]);

  const uniqueMarkTests = useMemo(() => [...new Set(flatMarks.map((m) => m.test))].sort(), [flatMarks]);

  const handleAddNewTestOption = () => {
    const raw = window.prompt('Enter new test name (example: CAT-9(TEST))');
    const next = String(raw || '').trim();
    if (!next) return;
    const exists = allTestOptions.some((t) => String(t).toLowerCase() === next.toLowerCase());
    if (!exists) {
      setManualTestOptions((prev) => [...prev, next]);
      showToast(`Added test option: ${next}`, 'success');
    }
    setSelectedTestKey(next);
    setUploadTestKey(next);
  };

  const profileByRoll = useMemo(() => {
    const map = new Map();
    (data?.profiles || []).forEach((p) => map.set(p.ROLL_KEY, p));
    return map;
  }, [data]);

  // ── CRUD handlers ──────────────────────────────────────────────────────────

  const handleAddStudent = async (form) => {
    setModalLoading(true);
    try {
      const result = await addStudentApi(null, form);
      setData((d) => ({ ...d, profiles: [...d.profiles, result.student] }));
      triggerRefresh();
      setModalMode(null);
      showToast('Student added successfully.', 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const handleEditStudent = async (form) => {
    setModalLoading(true);
    try {
      const result = await updateStudentApi(null, modalStudent.ROLL_KEY, form);
      setData((d) => ({ ...d, profiles: d.profiles.map((p) => p.ROLL_KEY === modalStudent.ROLL_KEY && p.centerCode === modalStudent.centerCode ? result.student : p) }));
      triggerRefresh();
      setModalMode(null);
      showToast('Student updated successfully.', 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const handleDeleteStudent = async (rollKey, centerCode) => {
    if (!window.confirm(`Delete student ${rollKey}? This action cannot be undone.`)) return;
    try {
      await deleteStudentApi(null, rollKey, centerCode);
      setData((d) => ({
        ...d,
        profiles: d.profiles.filter((p) => p.ROLL_KEY !== rollKey),
        tests:    d.tests.filter((t)    => t.ROLL_KEY !== rollKey),
      }));
      triggerRefresh();
      showToast(`Student ${rollKey} deleted.`, 'success');
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleBulkDeleteStudents = async () => {
    if (!selectedStudents.length) return;
    if (!window.confirm(`Delete ${selectedStudents.length} students? This action cannot be undone.`)) return;
    try {
      await bulkDeleteStudentsApi(null, selectedStudents);
      setData((d) => ({
        ...d,
        profiles: d.profiles.filter((p) => !selectedStudents.includes(p.ROLL_KEY)),
        tests:    d.tests.filter((t)    => !selectedStudents.includes(t.ROLL_KEY)),
      }));
      triggerRefresh();
      setSelectedStudents([]);
      showToast(`${selectedStudents.length} students deleted successfully.`, 'success');
    } catch (e) {
      showToast('Error deleting students: ' + e.message, 'error');
    }
  };

  const handleExportSelectedStudents = () => {
    if (!selectedStudents.length) return;
    const dataToExport = data.profiles.filter((p) => selectedStudents.includes(p.ROLL_KEY));
    const cleanData = dataToExport.map(mapProfileToExcelRow);

    const worksheet = XLSX.utils.json_to_sheet(cleanData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Selected_Students');
    XLSX.writeFile(workbook, 'Selected_Students_Export.xlsx');
    showToast(`Exported ${selectedStudents.length} students to Excel.`, 'success');
  };

  const handleSaveTestScores = async (scores) => {
    setModalLoading(true);
    try {
      const result = await upsertTestScoresApi(null, modalStudent.ROLL_KEY, scores, modalStudent.centerCode);
      triggerRefresh();
      setModalMode(null);
      showToast('Test scores saved.', 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const clearAllData = async () => {
    if (!window.confirm("WARNING: This will permanently delete ALL students, test scores, and analytics data! Are you absolutely sure?")) return;
    const doubleCheck = window.prompt("Type 'DELETE ALL' to confirm clearing all data.");
    if (doubleCheck !== "DELETE ALL") return;

    try {
      const data = await deleteAllStudentDataApi();
      if (data.success) {
        showToast("All student data cleared successfully.", "success");
        setTimeout(() => window.location.reload(), 1000);
      } else {
        showToast(data.message || 'Failed to clear data', "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Error clearing data", "error");
    }
  };

  // ── Export helpers ─────────────────────────────────────────────────────────


  const handleFormatAllTestData = async () => {
    if (!window.confirm(`WARNING: You are about to DELETE ALL TEST MARKS for EVERY test across all students! Are you absolutely sure?`)) return;
    const doubleCheck = window.prompt("Type 'DELETE ALL TESTS' to confirm.");
    if (doubleCheck !== "DELETE ALL TESTS") return;

    try {
      const data = await deleteAllTestDataApi();
      if (data.success) {
        showToast(data.message, "success");
        setTimeout(() => window.location.reload(), 1000);
      } else {
        showToast(data.message || 'Failed to format all test data', "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Error formatting all test data", "error");
    }
  };

  const downloadStudentTemplate = () => {
    const rows = [
      STUDENT_TEMPLATE_COLUMNS,
      [
        // YEAR, Stream, SPONSOR, PROJECT NAME, CENTRE CODE, Roll Number
        '2024-25', 'JEE', 'GAIL', 'PROJECT XYZ', 'KNP', '2701001',
        // PEER GROUP, STUDENT'S NAME, GENDER, CATEGORY
        'A', 'Aarav Sharma', 'Male', 'OBC',
        // Embibe Email, Embibe Mobile, Mobile No, DATE OF BIRTH
        'aarav@embibe.com', '9876543210', '9876543210', '15/03/2006',
        // Mode of Selection, Written Test Marks, Interview Marks, HO Score
        'SSRP', 88, 30, 75,
        // FATHER'S NAME, FATHER NATURE, FATHER'S INCOME, MOTHER'S NAME, MOTHER NATURE, MOTHER'S INCOME
        'Rajesh Sharma', 'Govt. Job', '5,00,000', 'Priya Sharma', 'Housewife', '0',
        // SINGLE CHILD, Siblings, ADDRESS, DISTRICT, STATE, PINCODE
        'No', 1, 'Civil Lines, Kanpur', 'Kanpur', 'Uttar Pradesh', '208001',
        // 10th SCHOOL, 10th DISTRICT, 10th STATE, 10th BOARD, 10th %
        'DPS Kanpur', 'Kanpur', 'Uttar Pradesh', 'CBSE', 92.4,
        // 12th SCHOOL, 12th BOARD, 12th DISTRICT, 12th STATE, 12th %
        'KV Kanpur', 'CBSE', 'Kanpur', 'Uttar Pradesh', 89.1,
        // JEE Score Card, JEE Percentile, JEE Mains Qual, JEE Advanced Marks, JEE Advanced Qual
        'Yes', 95.5, 'Qualified', '', '',
        // OMR, Admit Card, Vacc, KYS, Interview A, Interview B, Signed Term, Signed Parents
        'Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y',
        // Medical Cert, Medical History, Indemnity, Declaration, Income Cert, Bank Stmt
        'Y', 'N', 'Y', 'Y', 'Y', 'Y',
        // 10th Marksheet, 10th Pass Cert, 12th Marksheet, 12th Pass Cert
        'Y', 'Y', 'Y', 'Y',
        // Aadhaar, Category Cert, Disability Cert, Domicile, Email
        '1234-5678-9012', 'Y', 'N', 'Y', 'aarav@gmail.com'
      ]
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = STUDENT_TEMPLATE_COLUMNS.map(() => ({ wch: 22 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Students Template');
    XLSX.writeFile(wb, 'CSRL_Students_Template.xlsx');
  };

  const downloadMarksSampleFormat = () => {
    const rows = [
      ['Roll Number', 'name', 'stream', 'centre', 'Physics', 'Chemistry', 'Mathematics', 'Marks'],
      ['GAIL-JEE-001', 'John Doe', 'JEE', 'GAIL', 40, 50, 30, 120],
      ['GAIL-JEE-002', 'Jane Smith', 'JEE', 'GAIL', 50, 60, 40, 150]
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 15 }, { wch: 20 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 10 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Marks Template');
    XLSX.writeFile(wb, 'CSRL_Marks_Template.xlsx');
  };

  const downloadNeetMarksSampleFormat = () => {
    const rows = [
      ['Roll Number', 'name', 'stream', 'centre', 'Physics', 'Chemistry', 'Botany', 'Zoology', 'Total'],
      ['GAIL-NEET-001', 'John Doe', 'NEET', 'GAIL', 140, 150, 130, 160, 580],
      ['GAIL-NEET-002', 'Jane Smith', 'NEET', 'GAIL', 150, 160, 140, 170, 620]
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 15 }, { wch: 20 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'NEET Marks Template');
    XLSX.writeFile(wb, 'CSRL_NEET_Marks_Template.xlsx');
  };

  const exportStudentsXlsx = () => {
    if (!data?.profiles?.length) { showToast('No students to export.', 'warning'); return; }
    const rows = data.profiles.map(mapProfileToExcelRow);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Students');
    XLSX.writeFile(wb, 'CSRL_Students_Export.xlsx');
    showToast('Student data exported.', 'success');
  };

  const exportMarksXlsx = () => {
    if (!selectedTestKey) { showToast('Select a test column first.', 'warning'); return; }
    const rows = (data?.profiles || []).map((p) => {
      const scoreDoc = data.tests.find((t) => t.ROLL_KEY === p.ROLL_KEY) || {};
      return {
        'Roll Number': p.ROLL_KEY,
        name:        p["STUDENT'S NAME"] || '',
        stream:      p.stream || 'JEE',
        centre:      p.centerCode || '',
        test_key:    selectedTestKey,
        marks:       scoreDoc[selectedTestKey] ?? '',
      };
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), `Marks_${selectedTestKey}`);
    XLSX.writeFile(wb, `CSRL_Marks_${selectedTestKey}.xlsx`);
    showToast('Marks exported.', 'success');
  };

  const handleFormatTestData = async () => {
    if (!selectedTestKey) { showToast('Select a test column first.', 'warning'); return; }
    if (!window.confirm(`Are you absolutely sure you want to format (delete) all marks and analytics data for "${selectedTestKey}"? This will wipe the test completely and cannot be undone.`)) return;

    try {
      const res = await deleteTestApi(null, selectedTestKey);
      if (res.success) {
        showToast(`Successfully formatted test data for ${selectedTestKey}.`, 'success');
        setRefreshTrigger((r) => r + 1);
      } else {
        showToast(res.message || 'Failed to format test data.', 'error');
      }
    } catch (e) {
      showToast('Error formatting test data: ' + e.message, 'error');
    }
  };

  const exportCombinedWorkbook = () => {
    if (!data) return;
    const studentsRows = data.profiles.map(mapProfileToExcelRow);
    const marksRows = data.tests.map((t) => {
      const row = { roll_number: t.ROLL_KEY };
      (data.testColumns || []).forEach((col) => { row[col] = t[col] ?? ''; });
      return row;
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studentsRows), 'Students');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(marksRows),    'Scores');
    XLSX.writeFile(wb, 'CSRL_Full_Data_Export.xlsx');
    showToast('Full workbook exported.', 'success');
  };

  // ── Import modal ────────────────────────────────────────────────────────────

  const resetImportState = () => {
    setUploadPreview([]); setUploadError(''); setUploadLoading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const openImportModal = (mode) => {
    setImportMode(mode);
    setMarksImportMode('merge');
    setUploadStream(globalStream);
    setUploadBranch(branch);
    setUploadTestKey(streamTestOptions.includes(selectedTestKey) ? selectedTestKey : (streamTestOptions[0] || ''));
    resetImportState();
  };

  const closeImportModal = () => { setImportMode(null); resetImportState(); };

  const handleImportFile = async (file) => {
    if (!file) return;
    if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
      setUploadError('Please upload an .xlsx, .xls, or .csv file.');
      return;
    }
    setUploadLoading(true); setUploadError('');
    try {
      const buffer = await file.arrayBuffer();
      const wb     = XLSX.read(buffer, { type: 'array' });
      const ws     = wb.Sheets[wb.SheetNames[0]];
      const rows   = XLSX.utils.sheet_to_json(ws, { defval: '' });
      if (!rows.length) { setUploadError('The file contains no data rows.'); setUploadPreview([]); return; }

      if (importMode === 'students') {
        const existingRolls = new Set((data?.profiles || []).map((p) => normalizeRollKey(p.ROLL_KEY)));
        setUploadPreview(rows.map((row, idx) => {
          const mapped = mapExcelStudentToProfile(row);
          if (!mapped.ROLL_KEY)             return { row: idx + 2, status: 'err', reason: 'Missing roll_number' };
          if (!mapped["STUDENT'S NAME"])    return { row: idx + 2, status: 'err', reason: 'Missing name',   roll: mapped.ROLL_KEY };
          if (!mapped.centerCode)           return { row: idx + 2, status: 'err', reason: 'Missing centre', roll: mapped.ROLL_KEY };
          const exists = existingRolls.has(mapped.ROLL_KEY);
          return { row: idx + 2, status: exists ? 'update' : 'new', reason: exists ? 'Will update' : 'Will insert', roll: mapped.ROLL_KEY, name: mapped["STUDENT'S NAME"], centre: mapped.centerCode, payload: mapped };
        }));
      } else if (importMode === 'marks') {
        const rollResolver = new Map();
        (data?.profiles || []).forEach(p => {
          const rk = normalizeRollKey(p.ROLL_KEY);
          if (rk) rollResolver.set(rk, p.ROLL_KEY);
          if (p['ROLL NO.']) rollResolver.set(normalizeRollKey(p['ROLL NO.']), p.ROLL_KEY);
          if (p['Registration no.']) rollResolver.set(normalizeRollKey(p['Registration no.']), p.ROLL_KEY);
        });

        const existingMarks = new Set((data?.tests || []).filter((t) => t[uploadTestKey] !== undefined).map((t) => t.ROLL_KEY));
        
        setUploadPreview(rows.map((row, idx) => {
          const mapped = mapExcelMarkRow(row, uploadTestKey);
          if (!mapped.roll) return { row: idx + 2, status: 'err', reason: 'Missing roll_number' };
          
          let resolvedRollKey = rollResolver.get(mapped.roll);
          if (!resolvedRollKey) {
             resolvedRollKey = mapped.roll; // Allow unknown rolls (backend dummy profile generation handles this)
          }
          
          mapped.roll = resolvedRollKey;
          
          const colsFound = Object.keys(mapped.updateObj).length;
          if (colsFound === 0) return { row: idx + 2, status: 'err', reason: 'Missing marks columns', roll: mapped.roll };
          
          const exists = existingMarks.has(resolvedRollKey);
          return { 
            row: idx + 2, 
            status: exists ? 'update' : 'new', 
            reason: exists ? 'Will update score' : 'Will create score', 
            roll: mapped.roll, 
            marks: `${colsFound} subject(s)`, 
            payload: mapped 
          };
        }));
      } else if (importMode === 'pastyear') {
        const mappedRows = rows.map((row) => {
          const clean = {};
          Object.entries(row).forEach(([key, val]) => {
            clean[key.trim()] = val === undefined || val === null ? '' : String(val).trim();
          });
          if (!clean.Year && !clean.year && !clean.YEAR) {
            const sheetName = wb.SheetNames[0];
            if (/^\d{4}/.test(sheetName)) clean.Year = sheetName.match(/\d{4}/)[0];
          }
          if (clean.year) { clean.Year = clean.year; delete clean.year; }
          if (clean.YEAR) { clean.Year = clean.YEAR; delete clean.YEAR; }

          const sponsorVal = clean.Sponsor || clean.SPONSOR || clean.sponsor;
          if (sponsorVal) { clean.Sponsor = sponsorVal; delete clean.SPONSOR; delete clean.sponsor; }

          const centreVal = clean['Centre Code'] || clean['CENTRE CODE'] || clean.Centre || clean.centre;
          if (centreVal) { clean['Centre Code'] = centreVal; delete clean['CENTRE CODE']; delete clean.Centre; delete clean.centre; }

          return clean;
        });

        setUploadPreview(mappedRows.map((mapped, idx) => {
          if (!mapped.Year) return { row: idx + 2, status: 'err', reason: 'Missing Year' };
          if (!mapped['Roll Number'] && !mapped['ROLL NO.'] && !mapped['Roll No.']) return { row: idx + 2, status: 'err', reason: 'Missing Roll Number' };
          return { 
            row: idx + 2, 
            status: 'new', 
            reason: 'Will insert/update', 
            roll: mapped['Roll Number'] || mapped['ROLL NO.'] || mapped['Roll No.'], 
            name: mapped['Student Name'] || mapped['STUDENT NAME'] || '', 
            payload: mapped 
          };
        }));
      }
    } catch (e) {
      setUploadError('Failed to parse file: ' + e.message);
      setUploadPreview([]);
    } finally {
      setUploadLoading(false);
    }
  };

  const confirmImport = async () => {
    const valid = uploadPreview.filter((p) => p.status === 'new' || p.status === 'update');
    if (!valid.length) { showToast('No valid rows to import.', 'warning'); return; }
    if (importMode === 'marks' && marksImportMode === 'replace' && uploadPreview.some(p => p.status === 'err')) {
      showToast('Fix every invalid row before replacing a complete test.', 'warning'); return;
    }
    setUploadLoading(true);
    try {
      if (importMode === 'students') {
        // ── FAST BULK UPLOAD: send all students in ONE request ──
        const allStudents = valid.map((row) => row.payload);
        const result = await bulkUpsertStudentsApi(null, allStudents);
        triggerRefresh();
        showToast(`Students imported: ${result.inserted || 0} new, ${result.updated || 0} updated (${result.total || allStudents.length} total).`, 'success');
      } else if (importMode === 'marks') {
        // ── FAST BULK UPLOAD: send all test marks in ONE request ──
        const allMarks = valid.map((row) => {
          const rowRoll = normalizeRollKey(row.payload.roll);
          const profile = data.profiles.find((p) => normalizeRollKey(p.ROLL_KEY) === rowRoll);
          const fallbackCenter = normalizeCenterCode(row.payload.centre);
          // If no profile and no centre column, try to extract centre from roll number itself
          // e.g. 2724034JRS → JRS, 2724001TEZ → TEZ
          let derivedCenter = fallbackCenter;
          if (!derivedCenter && !profile) {
            const rollStr = rowRoll.toUpperCase();
            const knownCentres = ['JRS', 'TEZ', 'PUN', 'GVM', 'JRT', 'GLT', 'JAM', 'MUM', 'JKEM', 'JKM', 'JMM', 'RCH', 'SKM', 'BOT', 'ZOO'];
            for (const c of knownCentres) {
              if (rollStr.includes(c)) { derivedCenter = c; break; }
            }
          }
          // Complete files must match their explicit centre, not silently relocate a row.
          const centerCodeToUse = marksImportMode === 'replace' ? (fallbackCenter || profile?.centerCode) : (profile?.centerCode || derivedCenter);

          return {
            rollKey: rowRoll,
            centerCode: centerCodeToUse,
            scores: row.payload.updateObj
          };
        });

        const result = await bulkUpsertTestScoresApi(null, allMarks, { stream: uploadStream, ...(uploadStream === 'JEE' ? { branch: uploadBranch } : {}), importMode: marksImportMode, testKey: uploadTestKey });
        triggerRefresh();
        showToast(result.mode === 'replace'
          ? `${uploadTestKey} replaced with ${result.importedCount} students. Previous results backed up.`
          : `Marks imported: ${result.upsertedCount || 0} new, ${result.modifiedCount || 0} updated (${result.matchedCount + result.upsertedCount} total).`, 'success');
      } else if (importMode === 'pastyear') {
        const allData = valid.map((row) => row.payload);
        const CHUNK_SIZE = 500;
        let totalInserted = 0;
        for (let i = 0; i < allData.length; i += CHUNK_SIZE) {
          const chunk = allData.slice(i, i + CHUNK_SIZE);
          const res = await uploadPastYearData(chunk);
          if (res?.success) totalInserted += res.inserted;
          else throw new Error(res?.message || 'Chunk upload failed');
        }
        showToast(`Past Year Data imported: ${totalInserted} records total.`, 'success');
      }
      closeImportModal();
    } catch (e) {
      showToast('Import failed: ' + e.message, 'error');
    } finally {
      setUploadLoading(false);
    }
  };

  // ── Render states ──────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="fade-in dashboard-page" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, color: 'var(--gray-400)' }}>
          <Loader2 size={36} className="spin" />
          <p style={{ fontWeight: 600 }}>Aggregating all centre data…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fade-in dashboard-page" style={{ justifyContent: 'center', alignItems: 'center', padding: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--red)' }}>
          <AlertTriangle size={20} />{error}
        </div>
      </div>
    );
  }

  if (viewingStudentId) {
    const target = String(viewingStudentId).trim().toLowerCase();
    const profile = data.profiles.find((p) => {
      const rk = p.ROLL_KEY != null ? String(p.ROLL_KEY).trim().toLowerCase() : '';
      const rno = p['ROLL NO.'] != null ? String(p['ROLL NO.']).trim().toLowerCase() : '';
      const roll = p.roll != null ? String(p.roll).trim().toLowerCase() : '';
      return rk === target || rno === target || roll === target || p.ROLL_KEY === viewingStudentId;
    }) || profileByRoll?.get(viewingStudentId) || profileByRoll?.get(Number(viewingStudentId)) || profileByRoll?.get(String(viewingStudentId));
    
    const studentTests = data.tests.find((t) => {
      const rk = t.ROLL_KEY != null ? String(t.ROLL_KEY).trim().toLowerCase() : '';
      return rk === target || t.ROLL_KEY === viewingStudentId;
    }) || {};
    
    // Ultimate fallback if profile is still undefined
    const finalProfile = profile || {
      ROLL_KEY: viewingStudentId,
      "STUDENT'S NAME": "Student " + viewingStudentId,
      roll: viewingStudentId
    };
    return (
      <div className="fade-in dashboard-page">
        <div className="page-header">
          <button type="button" onClick={() => setViewingStudentId(null)} className="btn btn-sm" style={{ background: 'rgba(255,255,255,.15)', color: '#fff', border: 'none', marginRight: 8, gap: 5 }}>
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h1>Student Profile</h1>
            <p>{profile?.["STUDENT'S NAME"]} · {viewingStudentId}</p>
          </div>
        </div>
        <div className="content dashboard-page-body">
          <div className="dashboard-scroll">
            <ErrorBoundary><StudentProfileView profile={finalProfile} studentTests={studentTests} testColumns={data.testColumns} hidePersonalDetails={true} /></ErrorBoundary>
          </div>
        </div>
      </div>
    );
  }

  const handleLeaderboardCentreClick = (code) => {
    setPreviousPage(activePage);
    setFilterCenter(code);
    setActivePage('centre-overview');
  };

  // ── Section components ─────────────────────────────────────────────────────

  const OverallMatrixCard = ({ title = "Overall CSRL Matrix" }) => {
    const totalStudents  = data.profiles.length;
    const jeeCount       = data.profiles.filter((p) => (p.stream || 'JEE') === 'JEE').length;
    const neetCount      = data.profiles.filter((p) => p.stream === 'NEET').length;

    const filteredProfiles = matrixStreamFilter === 'ALL'
      ? data.profiles
      : data.profiles.filter(p => matrixStreamFilter === 'JEE' ? (p.stream || 'JEE') === 'JEE' : p.stream === 'NEET');

    // Dynamically count categories
    const categoryCounts = {};
    filteredProfiles.forEach(p => {
      let c = (p.CATEGORY || '').toUpperCase().trim();
      // Group synonyms
      if (['GENERAL', 'GEN', 'UR', 'UNRESERVED'].includes(c)) c = 'General';
      else if (c === 'OBC') c = 'OBC';
      else if (c === 'SC') c = 'SC';
      else if (c === 'ST') c = 'ST';
      else if (c === '') c = 'NA';
      else c = c.charAt(0).toUpperCase() + c.slice(1).toLowerCase(); // capitalize correctly for others
      categoryCounts[c] = (categoryCounts[c] || 0) + 1;
    });

    // Sort descending by count
    const sortedCategories = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);

    return (
      <div className="card" style={{ padding: '12px 16px' }}>
        <div className="section-title" style={{ marginBottom: 6 }}>
          {title} {matrixStreamFilter !== 'ALL' && <span style={{fontSize: 14, color: 'var(--gray-500)', fontWeight: 'normal'}}>({matrixStreamFilter} only)</span>}
        </div>
        {sortedCategories.map(([catLabel, count]) => {
          let badgeClass = 'badge-general'; // default
          let badgeColor = undefined;
          let progressBg = '#1a4fa0';
          let displayName = catLabel;

          if (catLabel === 'OBC') badgeClass = 'badge-obc';
          else if (catLabel === 'SC') badgeClass = 'badge-sc';
          else if (catLabel === 'ST') badgeClass = 'badge-st';
          else if (catLabel === 'NA') {
            const centers = [...new Set(data.profiles.filter(p => !p.CATEGORY || String(p.CATEGORY).trim() === '').map(p => p.centerCode))];
            displayName = `Other / NA (${centers.join(', ')})`;
            badgeColor = '#6b7280';
            progressBg = '#9ca3af';
          } else if (catLabel.toUpperCase() === 'PWD') {
            const centers = [...new Set(data.profiles.filter(p => String(p.CATEGORY).toUpperCase() === 'PWD').map(p => p.centerCode))];
            displayName = `Pwd (${centers.join(', ')})`;
            badgeColor = '#0f766e';
            progressBg = '#0d9488';
          } else if (catLabel !== 'General') {
            badgeColor = '#0f766e';
            progressBg = '#0d9488';
          }
          
          return (
            <div key={catLabel} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 2 }}>
              <span className={`badge ${badgeClass}`} style={{ minWidth: 68, textAlign: 'center', color: badgeColor, whiteSpace: 'nowrap' }}>
                {displayName}
              </span>
              <div style={{ flex: 1 }}>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${pctBar(count, filteredProfiles.length || 1)}%`, background: progressBg }} />
                </div>
              </div>
              <span style={{ fontSize: 14, fontWeight: 600, minWidth: 22, textAlign: 'right' }}>{count}</span>
            </div>
          );
        })}
        <div style={{ marginTop: 4, paddingTop: 4, borderTop: '1px solid var(--gray-100)', display: 'flex', gap: 10 }}>
          <div 
            onClick={() => setMatrixStreamFilter(matrixStreamFilter === 'JEE' ? 'ALL' : 'JEE')}
            style={{ 
              flex: 1, 
              background: matrixStreamFilter === 'JEE' ? '#d0e0fb' : '#e8f0fc', 
              borderRadius: 6, 
              padding: '6px 10px', 
              textAlign: 'center',
              cursor: 'pointer',
              outline: matrixStreamFilter === 'JEE' ? '2px solid #1a4fa0' : 'none'
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 800, color: '#1a4fa0' }}>{jeeCount}</div>
            <div style={{ fontSize: 11, color: 'var(--gray-600)' }}>JEE</div>
          </div>
          <div 
            style={{ 
              flex: 1, 
              background: '#fff3e0', 
              borderRadius: 6, 
              padding: '6px 10px', 
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 800, color: '#b45309' }}>{Math.max(0, centersList.length - 1)}</div>
            <div style={{ fontSize: 11, color: 'var(--gray-600)' }}>Active Centres</div>
          </div>
          <div 
            onClick={() => setMatrixStreamFilter(matrixStreamFilter === 'NEET' ? 'ALL' : 'NEET')}
            style={{ 
              flex: 1, 
              background: matrixStreamFilter === 'NEET' ? '#c7ebd7' : '#e6f5ed', 
              borderRadius: 6, 
              padding: '6px 10px', 
              textAlign: 'center',
              cursor: 'pointer',
              outline: matrixStreamFilter === 'NEET' ? '2px solid #1a6e3b' : 'none'
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 800, color: '#1a6e3b' }}>{neetCount}</div>
            <div style={{ fontSize: 11, color: 'var(--gray-600)' }}>NEET</div>
          </div>
        </div>
      </div>
    );
  };

  const OverviewSection = () => {
    const totalStudents  = overview?.totalStudents ?? data.profiles.length;
    const weakSubject    = overview?.weakSubject   ?? 'N/A';
    const jeeCount       = data.profiles.filter((p) => (p.stream || 'JEE') === 'JEE').length;
    const neetCount      = data.profiles.filter((p) => p.stream === 'NEET').length;

    const statCards = [
      { Icon: Users,         value: totalStudents,                      label: 'Total Students',     bg: '#f0f5ff', color: '#1a4fa0' },
      { Icon: Building2,     value: Math.max(0, centersList.length - 1), label: 'Active Centres',    bg: '#f0f5ff', color: '#1a4fa0' },
      { Icon: FileText,      value: data?.tests?.length || 0,           label: 'Marks Entries',      bg: '#f0f5ff', color: '#1a4fa0' },
    ];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="grid-3">
          {statCards.map((card) => {
            const CardIcon = card.Icon;
            return (
              <div className="stat-card" key={card.label} onClick={card.onClick} style={{ cursor: card.onClick ? 'pointer' : 'default' }}>
                <div className="stat-icon" style={{ background: card.bg }}>
                  <CardIcon size={20} color={card.color} aria-hidden="true" />
                </div>
                <div>
                  <div className="stat-val" style={{ color: card.color }}>{card.value}</div>
                  <div className="stat-lbl">{card.label}</div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid-2">
          <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="section-title">
              <Trophy size={15} style={{ marginRight: 6 }} aria-hidden="true" />
              Top Centres — {selectedTestKey}
            </div>
            <div style={{ flex: 1 }}>
              <CentreLeaderboard centreStats={centreBoard} selTest={selectedLeaderboardTestKeys.length > 1 ? 'Multiple Tests' : selectedLeaderboardTestKeys[0]} onCentreClick={handleLeaderboardCentreClick} selectedSubject={selectedSubject} height={240} stream={globalStream} />
            </div>
          </div>
          
          <div className="card" style={{ marginTop: 0, height: '100%', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 800, color: '#2563eb', letterSpacing: '-0.3px', borderBottom: '2px solid #2563eb20', paddingBottom: 4, margin: '0 0 10px 0' }}>Centre Performance Trend</h2>
            <select
              className="input select"
              value={selectedTrendCentre}
              onChange={(e) => setSelectedTrendCentre(e.target.value)}
              style={{ width: 200, fontSize: 13 }}
            >
              {[...centreBoard].sort((a, b) => String(a.code).localeCompare(String(b.code))).map(c => (
                <option key={c.code} value={c.code}>{c.code}</option>
              ))}
            </select>
          </div>
          {trendChartLoading ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--gray-500)' }}>Loading trend data...</div>
          ) : trendChartData.length > 0 ? (
            <PerformanceChart isCentre={true} chartData={trendChartData} streamCfg={getStreamConfig(globalStream)} noCard={true} height={240} />
          ) : (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--gray-500)' }}>No trend data available for this centre.</div>
          )}
        </div>

          <OverallMatrixCard title="Category & Stream Distribution" />
        </div>
        
        <div style={{ marginTop: '24px' }}>
          <AdminWeakTopics centersList={centersList} selectedTestKey={selectedTestKey} stream={globalStream} />
        </div>
      </div>
    );
  };

  const LeaderboardSection = () => {
    let testCount = selectedLeaderboardTestKeys.length;
    if (testCount === 1 && selectedLeaderboardTestKeys[0] === 'ALL_FMT') {
      testCount = allTestOptions.filter(o => o !== 'ALL_FMT').length;
    }
    const numTests = Math.max(1, testCount);
    
    const totalAppearedRaw = centreBoard.reduce((sum, c) => sum + (c.tested || 0), 0);
    const totalAppeared = Math.round(totalAppearedRaw / numTests);
    const totalQualified = centreBoard.reduce((sum, c) => sum + (c.qualifiedCount || 0), 0);
    const qualPct = totalAppeared > 0 ? ((totalQualified / totalAppeared) * 100) : 0;

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              <span style={{ fontSize: 14, color: 'var(--gray-800)', fontWeight: 700 }}>Test:</span>
              <MultiSelectDropdown 
                options={streamTestOptions.filter(o => o !== 'ALL_FMT')} 
                selectedOptions={activeLeaderboardKeys} 
                onChange={setSelectedLeaderboardTestKeys} 
              />
            </div>

          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          {(data?.profiles || []).filter(p => (p.stream || 'JEE') === globalStream).length === 0 ? (
            <div style={{ padding: 60, textAlign: 'center', color: 'var(--gray-400)', fontSize: 15, background: '#fff', borderRadius: 12, border: '2px dashed var(--gray-200)', margin: '20px 0' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>📂</div>
              <div style={{ fontWeight: 700, color: 'var(--gray-600)', fontSize: 17, marginBottom: 6 }}>No {globalStream} Data Uploaded Yet</div>
              <div>Upload {globalStream} student profiles and test scores to see analytics for this stream.</div>
            </div>
          ) : (
          <InsightsDashboard key={activeLeaderboardKeys.join(',') + globalStream} testInsights={testInsights} data={{ ...data, profiles: (data?.profiles || []).filter(p => (p.stream || 'JEE') === globalStream) }} overview={overview} topRanked={leaderboardTopRanked} bottomRanked={leaderboardBottomRanked} centreBoard={centreBoard} selectedTestKey={leaderboardTest} onViewStudent={setViewingStudentId} onViewCentre={(code) => { setPreviousPage(activePage); setFilterCenter(code); setActivePage('centre-overview'); }} onActiveCentresClick={() => setShowGraphsModal(true)} onTotalStudentsClick={() => { setPreviousPage(activePage); setActivePage('ranking'); }} onStudentRankingClick={(type) => setShowStudentRankingModal(type)} testOptions={streamTestOptions} onTestKeyChange={(val) => { setSelectedTestKey(val); setSelectedLeaderboardTestKeys([val]); }} stream={globalStream} branch={branch} />
          )}
        </div>
        {showGraphsModal && (
        <MobileChartPopup><div className="modal-overlay" onClick={() => setShowGraphsModal(false)}>
          <div className="modal" style={{ maxWidth: 1200, width: '95%', height: '80vh', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header" style={{ padding: '10px 18px' }}>
              <div></div>
              <button type="button" className="modal-close" onClick={() => setShowGraphsModal(false)} aria-label="Close">×</button>
            </div>
            <div className="modal-body" style={{ background: '#f8fafc', padding: 20, flex: 1, overflowY: 'auto' }}>
              <div className="mobile-popup-chart-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '15px', height: '100%' }}>
          {/* Left Side: Centre Rankings (Bar Chart) */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, marginTop: 0, height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 800, color: '#2563eb', letterSpacing: '-0.3px', borderBottom: '2px solid #2563eb20', paddingBottom: 4, margin: '0 0 10px 0' }}>
                  <Trophy size={18} aria-hidden="true" />Centre Rankings — {selectedLeaderboardTestKeys.length > 1 ? 'Multiple Tests' : (selectedLeaderboardTestKeys[0] || selectedTestKey)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                  <span style={{ fontSize: 14, color: 'var(--gray-800)', fontWeight: 700 }}>Test:</span>
                  <MultiSelectDropdown 
                    options={streamTestOptions.filter(o => o !== 'ALL_FMT')} 
                    selectedOptions={activeLeaderboardKeys} 
                    onChange={setSelectedLeaderboardTestKeys} 
                  />
                </div>

              </div>
            </div>
            <div style={{ flex: 1, height: '100%' }}>
              <CentreLeaderboard centreStats={centreBoard} selTest={selectedLeaderboardTestKeys.length > 1 ? 'Multiple Tests' : selectedLeaderboardTestKeys[0]} onCentreClick={handleLeaderboardCentreClick} selectedSubject={selectedSubject} height="100%" stream={globalStream} />
            </div>
          </div>
          
          {/* Right Side: Centre Performance Trend (Line Chart) */}
          <div className="card" style={{ marginTop: 0, height: '100%', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 800, color: '#2563eb', letterSpacing: '-0.3px', borderBottom: '2px solid #2563eb20', paddingBottom: 4, margin: '0 0 10px 0' }}>Centre Performance Trend</h2>
              <select
                className="input select"
                value={selectedTrendCentre}
                onChange={(e) => setSelectedTrendCentre(e.target.value)}
                style={{ width: 200, fontSize: 13 }}
              >
                {[...centreBoard].sort((a, b) => String(a.code).localeCompare(String(b.code))).map(c => (
                  <option key={c.code} value={c.code}>{c.code}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              {trendChartLoading ? (
                <div style={{ padding: 40, textAlign: 'center', color: 'var(--gray-500)' }}>Loading trend data...</div>
              ) : trendChartData.length > 0 ? (
                <div style={{ height: '100%' }}>
                  <PerformanceChart isCentre={true} chartData={trendChartData} streamCfg={getStreamConfig(globalStream)} noCard={true} height="100%" />
                </div>
              ) : (
                <div style={{ padding: 40, textAlign: 'center', color: 'var(--gray-500)' }}>No trend data available for this centre.</div>
              )}
            </div>
          </div>
        </div>
              </div>
            </div>
          </div></MobileChartPopup>
        )}


    </div>
    );
  };

  const RankingsSection = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ marginTop: 8 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: 'var(--csrl-blue)' }}>Test Analysis Tab</h2>
        <TestInsightsPanel
          insights={testInsights}
          loading={testInsightsLoading}
          error={testInsightsError}
          testKey={selectedTestKey}
          onViewStudent={setViewingStudentId}
          hideSubjectAverages
        />
      </div>
    </div>
  );

  const StudentsSection = () => (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div className="section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Users size={15} aria-hidden="true" />Students ({filteredStudents.length})
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {selectedStudents.length > 0 && (
            <>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleExportSelectedStudents}>
                <Download size={13} /> Export Selected ({selectedStudents.length})
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleBulkDeleteStudents}>
                <Trash2 size={13} /> Delete Selected ({selectedStudents.length})
              </button>
            </>
          )}
        </div>
      </div>
      <div className="search-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)', pointerEvents: 'none' }} />
          <input className="input" placeholder="Name or roll…" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={{ width: '100%', paddingLeft: 30 }} />
        </div>
        <select className="input select" value={filterSponsor} onChange={(e) => setFilterSponsor(e.target.value)} style={{ flex: '1 1 120px' }}>
          <option value="ALL">All Sponsors</option>
          {sponsorsList.filter((s) => s !== 'ALL').map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="input select" value={filterCenter}   onChange={(e) => setFilterCenter(e.target.value)}   style={{ flex: '1 1 120px' }}>
          <option value="ALL">All Centres</option>
          {centersList.filter((c) => c !== 'ALL').map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input select" value={filterStream}   onChange={(e) => setFilterStream(e.target.value)}   style={{ flex: '1 1 120px' }}>
          <option value="ALL">All Streams</option>
          <option value="JEE">JEE</option>
          <option value="NEET">NEET</option>
        </select>
        <select className="input select" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} style={{ flex: '1 1 120px' }}>
          {categories.map((c) => <option key={c} value={c}>{c === 'ALL' ? 'All Categories' : c}</option>)}
        </select>
        <select className="input select" value={filterGender} onChange={(e) => setFilterGender(e.target.value)} style={{ flex: '1 1 100px' }}>
          <option value="ALL">All Genders</option>
          {gendersList.filter((g) => g !== 'ALL').map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select className="input select" value={filterState} onChange={(e) => setFilterState(e.target.value)} style={{ flex: '1 1 120px' }}>
          <option value="ALL">All States</option>
          {statesList.filter((s) => s !== 'ALL').map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th style={{ width: 40, textAlign: 'center' }}>
                <input 
                  type="checkbox" 
                  checked={filteredStudents.length > 0 && selectedStudents.length === filteredStudents.length}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedStudents(filteredStudents.map(s => s.ROLL_KEY));
                    } else {
                      setSelectedStudents([]);
                    }
                  }}
                />
              </th>
              <th>Roll</th><th>Name</th><th>Centre</th><th>Sponsor</th><th>Stream</th><th>Category</th><th>Mobile</th><th>Class 10</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredStudents.map((s) => {
              const photoUrl = s['STUDENT PHOTO URL'] ? resolveStudentPhotoUrl(s['STUDENT PHOTO URL'], 'fallback') : null;
              return (
              <tr key={s.ROLL_KEY} style={{ background: selectedStudents.includes(s.ROLL_KEY) ? 'var(--gray-50)' : 'transparent' }}>
                <td style={{ textAlign: 'center' }}>
                  <input 
                    type="checkbox" 
                    checked={selectedStudents.includes(s.ROLL_KEY)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedStudents([...selectedStudents, s.ROLL_KEY]);
                      } else {
                        setSelectedStudents(selectedStudents.filter(roll => roll !== s.ROLL_KEY));
                      }
                    }}
                  />
                </td>
                <td><strong style={{ color: '#1a4fa0' }}>{s.ROLL_KEY}</strong></td>
                <td>
                  <div className="student-row">
                    {photoUrl ? (
                      <img src={photoUrl} alt="Avatar" className="avatar" style={{ objectFit: 'cover' }} />
                    ) : (
                      <div className="avatar">{getInitials(s["STUDENT'S NAME"])}</div>
                    )}
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{s["STUDENT'S NAME"]}</div>
                      <div style={{ fontSize: 11, color: 'var(--gray-400)' }}>{s.GENDER || '—'}</div>
                    </div>
                  </div>
                </td>
                <td><span className="badge" style={{ background: '#e8f0fc', color: '#1a4fa0' }}>{displayCenter(s.centerCode)}</span></td>
                <td><span className="badge" style={{ background: '#fce8e8', color: '#a01a1a' }}>{s.SPONSOR || displaySponsor(s.centerCode)}</span></td>
                <td>
                  <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 3, background: s.stream === 'NEET' ? '#e6f5ed' : '#e8f0fc', color: s.stream === 'NEET' ? '#1a6e3b' : '#1a4fa0', fontWeight: 700 }}>
                    {s.stream || 'JEE'}
                  </span>
                </td>
                <td><span className={`badge badge-${(s.CATEGORY || 'general').toLowerCase()}`}>{s.CATEGORY || 'General'}</span></td>
                <td style={{ fontSize: 13, color: 'var(--gray-600)' }}>{s['Mobile No.'] || '—'}</td>
                <td>{s['10th Precentage'] ? `${s['10th Precentage']}%` : '—'}</td>
                <td>
                  <div className="action-btns">
                    <button type="button" className="btn btn-primary btn-sm" aria-label="View student profile" onClick={() => setViewingStudentId(s.ROLL_KEY)}>
                      <Eye size={13} />
                    </button>
                    <button type="button" className="btn btn-warning btn-sm" aria-label="Edit student" onClick={() => { setModalStudent(s); setModalMode('edit'); }}>
                      <Pencil size={13} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" aria-label="Edit test scores" onClick={() => { setModalStudent(s); setModalMode('tests'); }}>
                      <FileText size={13} />
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" aria-label="Delete student" onClick={() => handleDeleteStudent(s.ROLL_KEY, s.centerCode)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            );
            })}
            {!filteredStudents.length && (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: 24, color: 'var(--gray-400)' }}>No students found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const MarksSection = () => (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div className="section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
          <FileText size={15} aria-hidden="true" />Test Marks ({filteredFlatMarks.length})
        </div>
        <button type="button" className="btn btn-teal btn-sm" onClick={() => openImportModal('marks')}>
          <Upload size={13} /> Bulk Upload
        </button>
      </div>
      <div className="search-row">
        <div style={{ position: 'relative' }}>
          <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)', pointerEvents: 'none' }} />
          <input className="input" placeholder="Roll or name…" value={marksSearch} onChange={(e) => setMarksSearch(e.target.value)} style={{ maxWidth: 220, paddingLeft: 30 }} />
        </div>
        <select className="input select" value={marksTestF}   onChange={(e) => setMarksTestF(e.target.value)}   style={{ maxWidth: 220 }}>
          <option value="">All Tests</option>
          {uniqueMarkTests.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className="input select" value={marksCentreF} onChange={(e) => setMarksCentreF(e.target.value)} style={{ maxWidth: 180 }}>
          <option value="">All Centres</option>
          {centersList.filter((c) => c !== 'ALL').map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="table-wrap">
        <table className="table table-compact">
          <thead>
            <tr>
              <th>Roll</th><th>Name</th><th>Centre</th><th>Sponsor</th><th>Stream</th><th>Test</th>
              {allSubjects.map((s) => {
                const abbr = s === 'Physics' ? 'P' : s === 'Chemistry' ? 'C' : (s === 'Math' || s === 'Mathematics') ? 'M' : s === 'Botany' ? 'Bot' : s === 'Zoology' ? 'Zoo' : s === 'Biology' ? 'B' : s.substring(0, 3);
                return <th key={s} title={s}>{abbr}</th>;
              })}
              <th>Total</th><th>%</th>
            </tr>
          </thead>
          <tbody>
            {filteredFlatMarks.map((m) => {
              const maxTotal = getStreamConfig(m.stream).maxTotal;
              const pct      = m.total ? Math.round((m.total / maxTotal) * 100) : 0;
              return (
                <tr key={`${m.roll}-${m.test}`}>
                  <td><strong style={{ color: '#1a4fa0' }}>{m.roll}</strong></td>
                  <td style={{ fontWeight: 500, fontSize: 13 }}>{m.name || '—'}</td>
                  <td><span className="badge" style={{ background: '#e8f0fc', color: '#1a4fa0', fontSize: 11 }}>{displayCenter(m.centre)}</span></td>
                  <td><span className="badge" style={{ background: '#fce8e8', color: '#a01a1a', fontSize: 11 }}>{m.sponsor || displaySponsor(m.centre)}</span></td>
                  <td>
                    <span style={{ fontSize: 11, padding: '2px 5px', borderRadius: 3, background: m.stream === 'NEET' ? '#e6f5ed' : '#e8f0fc', color: m.stream === 'NEET' ? '#1a6e3b' : '#1a4fa0', fontWeight: 700 }}>
                      {m.stream}
                    </span>
                  </td>
                  <td><strong style={{ color: 'var(--csrl-orange)' }}>{m.test}</strong></td>
                  {allSubjects.map((sub) => (
                    <td key={sub} style={{ color: m.subjects[sub] === undefined ? 'var(--gray-200)' : 'inherit' }}>
                      {m.subjects[sub] ?? '—'}
                    </td>
                  ))}
                  <td><strong style={{ color: '#1a4fa0' }}>{m.total}</strong></td>
                  <td><span className={`chip ${pct >= 60 ? 'chip-good' : 'chip-weak'}`}>{pct}%</span></td>
                </tr>
              );
            })}
            {!filteredFlatMarks.length && (
              <tr><td colSpan={allSubjects.length + 8} style={{ textAlign: 'center', padding: 24, color: 'var(--gray-400)' }}>No marks found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  // Only subject marks belong in ranking tables; raw attempt/accuracy fields are not subjects.
  const rankingSubjects = allSubjects.filter(subject =>
    /^(physics|chemistry|math|mathematics|botany|zoology|biology)$/i.test(String(subject).trim())
  ).filter((subject,index,subjects) => {
    const key = value => String(value).trim().toLowerCase().replace(/^mathematics$/, 'math');
    return subjects.findIndex(value => key(value) === key(subject)) === index;
  });
  const formatRankingMarks = value => {
    if (value === null || value === undefined || String(value).trim() === '') return '—';
    const number = Number(value);
    return Number.isFinite(number) ? (Number.isInteger(number) ? String(number) : number.toFixed(1)) : '—';
  };

  const Top30Section = () => (
    <div className="card">
      <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <TrendingUp size={15} aria-hidden="true" />Top 15 — {leaderboardTest}
      </div>
      <div className="table-wrap">
      <table className="table table-compact">
        <thead>
          <tr>
            <th>#</th><th>Student</th><th>Centre</th><th>Sponsor</th><th>Cat.</th>
            {rankingSubjects.map((s) => {
              const abbr = s === 'Physics' ? 'P' : s === 'Chemistry' ? 'C' : (s === 'Math' || s === 'Mathematics') ? 'M' : s === 'Botany' ? 'Bot' : s === 'Zoology' ? 'Zoo' : s === 'Biology' ? 'B' : s.substring(0, 3);
              return <th key={s} title={s}>{abbr}</th>;
            })}
            <th>Total</th>
            {streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== leaderboardTest).map(t => <th key={t} style={{fontSize: 10}} title={t + ' Rank'}>{t} Rank</th>)}
          </tr>
        </thead>
        <tbody>
          {leaderboardTopRanked.map((m) => {
            const profile   = profileByRoll.get(m.roll);
            const flatM = flatMarks.find(f => f.roll === m.roll && f.test === leaderboardTest) || { subjects: {} };
            const photoUrl = profile?.['STUDENT PHOTO URL'] ? resolveStudentPhotoUrl(profile['STUDENT PHOTO URL'], 'fallback') : null;
            const rankColor = m.rank === 1 ? '#d97706' : m.rank === 2 ? '#6b7280' : m.rank === 3 ? '#c2410c' : 'inherit';
            return (
              <tr key={m.roll} style={{ cursor: 'pointer' }} onClick={() => setViewingStudentId(m.roll)}>
                <td><span style={{ fontWeight: 800, color: rankColor }}>{m.rank}</span></td>
                <td>
                  <div className="student-row">
                    {photoUrl ? (
                      <img src={photoUrl} alt="Avatar" className="avatar" style={{width: 32, height: 32, fontSize: 12, objectFit: 'cover'}} />
                    ) : (
                      <div className="avatar" style={{width: 32, height: 32, fontSize: 12}}>{getInitials(m.name)}</div>
                    )}
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 12 }}>{m.name}</div>
                      <div style={{ fontSize: 10, color: 'var(--gray-400)' }}>{m.roll}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <span className="badge" style={{ background: '#e8f0fc', color: '#1a4fa0', fontSize: 10 }}>{displayCenter(m.center)}</span>
                </td>
                <td>
                  <span className="badge" style={{ background: '#fce8e8', color: '#a01a1a', fontSize: 10 }}>{profile?.SPONSOR || displaySponsor(m.center)}</span>
                </td>
                <td>
                  <span style={{ fontSize: 10, padding: '2px 5px', borderRadius: 4, background: '#f5f5f5', color: '#666', fontWeight: 600 }}>{profile?.CATEGORY || '—'}</span>
                </td>
                {rankingSubjects.map((sub) => {
                  let val = flatM.subjects[sub];
                  if (val === undefined && m.rawScores) {
                    val = m.rawScores[`${leaderboardTest}_${sub}`];
                    if (val === undefined) {
                      val = m.rawScores[sub];
                    }
                  }
                  return (
                    <td key={sub} style={{ color: val === undefined ? 'var(--gray-200)' : 'inherit' }}>
                      {formatRankingMarks(val)}
                    </td>
                  );
                })}
                <td><strong style={{ fontSize: 13, color: '#1a4fa0' }}>{formatRankingMarks(m.marks)}</strong></td>
                {streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== leaderboardTest).map(t => <td key={t} style={{ color: 'var(--gray-400)', fontSize: 11, textAlign: 'center' }}>{m.fmtRanks?.[t] || 'Absent'}</td>)}
              </tr>
            );
          })}
          {!leaderboardTopRanked.length && (
            <tr><td colSpan={rankingSubjects.length + 6 + streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== leaderboardTest).length} style={{ textAlign: 'center', padding: 24, color: 'var(--gray-400)' }}>No data for {leaderboardTest}.</td></tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  );

  const Bottom30Section = () => (
    <div className="card">
      <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <TrendingDown size={15} aria-hidden="true" />Bottom 15 — {leaderboardTest}
      </div>
      <div className="table-wrap">
      <table className="table table-compact">
        <thead>
          <tr>
            <th>Rank</th><th>Student</th><th>Centre</th><th>Sponsor</th><th>Cat.</th>
            {rankingSubjects.map((s) => {
              const abbr = s === 'Physics' ? 'P' : s === 'Chemistry' ? 'C' : (s === 'Math' || s === 'Mathematics') ? 'M' : s === 'Botany' ? 'Bot' : s === 'Zoology' ? 'Zoo' : s === 'Biology' ? 'B' : s.substring(0, 3);
              return <th key={s} title={s}>{abbr}</th>;
            })}
            <th>Total</th>
            {streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== leaderboardTest).map(t => <th key={t} style={{fontSize: 10}} title={t + ' Rank'}>{t} Rank</th>)}
          </tr>
        </thead>
        <tbody>
          {leaderboardBottomRanked.map((m) => {
            const profile = profileByRoll.get(m.roll);
            const flatM = flatMarks.find(f => f.roll === m.roll && f.test === leaderboardTest) || { subjects: {} };
            const photoUrl = profile?.['STUDENT PHOTO URL'] ? resolveStudentPhotoUrl(profile['STUDENT PHOTO URL'], 'fallback') : null;
            return (
            <tr key={m.roll} style={{ cursor: 'pointer' }} onClick={() => setViewingStudentId(m.roll)}>
              <td style={{ color: 'var(--red)', fontWeight: 700 }}>#{m.rank}</td>
              <td>
                <div className="student-row">
                  {photoUrl ? (
                    <img src={photoUrl} alt="Avatar" className="avatar" style={{width: 32, height: 32, fontSize: 12, objectFit: 'cover'}} />
                  ) : (
                    <div className="avatar" style={{ background: '#fdecea', color: 'var(--red)', width: 32, height: 32, fontSize: 12 }}>{getInitials(m.name)}</div>
                  )}
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12 }}>{m.name}</div>
                    <div style={{ fontSize: 10, color: 'var(--gray-400)' }}>{m.roll}</div>
                  </div>
                </div>
              </td>
              <td>
                <span className="badge" style={{ background: '#e8f0fc', color: '#1a4fa0', fontSize: 10 }}>{displayCenter(m.center)}</span>
              </td>
              <td>
                <span className="badge" style={{ background: '#fce8e8', color: '#a01a1a', fontSize: 10 }}>{profile?.SPONSOR || displaySponsor(m.center)}</span>
              </td>
              <td>
                <span style={{ fontSize: 10, padding: '2px 5px', borderRadius: 4, background: '#f5f5f5', color: '#666', fontWeight: 600 }}>{profile?.CATEGORY || '—'}</span>
              </td>
              {rankingSubjects.map((sub) => {
                let val = flatM.subjects[sub];
                if (val === undefined && m.rawScores) {
                  val = m.rawScores[`${leaderboardTest}_${sub}`];
                  if (val === undefined) {
                    val = m.rawScores[sub];
                  }
                }
                return (
                  <td key={sub} style={{ color: val === undefined ? 'var(--gray-200)' : 'inherit' }}>
                    {formatRankingMarks(val)}
                  </td>
                );
              })}
              <td><strong style={{ fontSize: 13, color: 'var(--red)' }}>{formatRankingMarks(m.marks)}</strong></td>
                {streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== leaderboardTest).map(t => <td key={t} style={{ color: 'var(--gray-400)', fontSize: 11, textAlign: 'center' }}>{m.fmtRanks?.[t] || 'Absent'}</td>)}
            </tr>
          )})}
          {!leaderboardBottomRanked.length && (
            <tr><td colSpan={rankingSubjects.length + 6 + streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== leaderboardTest).length} style={{ textAlign: 'center', padding: 24, color: 'var(--gray-400)' }}>No data for {leaderboardTest}.</td></tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  );

  const handleRecomputeTopics = async () => {
    if (!window.confirm('This will recompute AT. (Attempt Rate) and AC. (Accuracy) for all tests and overall data based on existing marks. It may take 1-2 minutes. Continue?')) return;
    setRecomputingTopics(true);
    try {
      const result = await recomputeAllTopicsApi();
      const msg = `Done! ${result.step1?.message || ''} ${result.step2?.message || ''}`.trim();
      showToast('Recomputation complete! ' + msg, 'success');
    } catch (e) {
      showToast('Recomputation failed: ' + e.message, 'error');
    } finally {
      setRecomputingTopics(false);
    }
  };

  const handleClearWeakTopics = async () => {
    if (!window.confirm('\u26A0\uFE0F This will DELETE all weak topic data across ALL tests and ALL centres. Are you sure?')) return;
    try {
      const res = await clearWeakTopicsApi();
      showToast(res.message || 'Weak topic data cleared!', 'success');
    } catch (e) {
      showToast('Failed to clear weak topic data: ' + e.message, 'error');
    }
  };

  const handleClearRawMarks = async () => {
    if (!window.confirm('\u26A0\uFE0F This will DELETE all Marks Awarded Sheet data from the platform. Are you sure?')) return;
    try {
      const res = await clearRawMarksApi();
      showToast(res.message || 'Marks awarded data cleared!', 'success');
    } catch (e) {
      showToast('Failed to clear marks awarded data: ' + e.message, 'error');
    }
  };

  const ImportExportSection = () => (
    <div className="grid-2">
      <div className="card" style={{ border: '2px solid #6d28d9' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
          <div style={{ padding: 10, borderRadius: 10, background: '#ede9fe', flexShrink: 0 }}>
            <Users size={22} color="#6d28d9" aria-hidden="true" />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Import Student Profiles</div>
            <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 4 }}>Bulk-add or update student profiles from Excel. Supports JEE and NEET streams.</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between', width: '100%' }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={downloadStudentTemplate}><Download size={13} /> Download Template</button>
            <button type="button" className="btn btn-purple" onClick={() => openImportModal('students')}><Upload size={13} /> Upload Excel</button>
            <button type="button" className="btn btn-success btn-sm" onClick={exportStudentsXlsx}><Download size={13} /> Export</button>
          </div>
          <button type="button" className="btn btn-sm" onClick={clearAllData} style={{ background: '#ef4444', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px', borderRadius: 6, fontWeight: 600 }}><Trash2 size={13} /> Delete All Data</button>
        </div>
        <SingleProfileEdit profiles={data?.profiles || []} onEdit={profile => { setModalStudent(profile); setModalMode('edit'); }} />
        <SingleProfileDelete profiles={data?.profiles || []} onDeleted={deleted => {
          setData(current => ({ ...current, profiles: current.profiles.filter(p => !(p.ROLL_KEY === deleted.ROLL_KEY && p.centerCode === deleted.centerCode)) }));
          showToast('Selected student profile deleted. Test records retained.', 'success');
        }} />
      </div>

      <div className="card" style={{ border: '2px solid #0f766e' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
          <div style={{ padding: 10, borderRadius: 10, background: '#ccfbf1', flexShrink: 0 }}>
            <BarChart2 size={22} color="#0f766e" aria-hidden="true" />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Import Test Marks</div>
            <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 4 }}>Upload test-wise marks — select test column, upload, preview and confirm.</div>
          </div>
        </div>
        <UploadScopeSelectors stream={globalStream} branch={branch} onStreamChange={setGlobalStream} onBranchChange={setBranch} />
        <div style={{ fontSize: 13, color: 'var(--gray-600)', marginBottom: 12 }}>
          Destination: <strong>{globalStream}{globalStream === 'JEE' ? (branch === 'ADVANCED' ? ' / Advanced' : ' / Main') : ''}</strong>. The test name and uploaded data will be assigned here.
        </div>
        <div style={{ background: 'var(--gray-50)', borderRadius: 8, padding: '12px 14px', marginBottom: 14, fontSize: 13 }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Marks import:</div>
          <div style={{ color: 'var(--gray-600)', fontFamily: 'monospace', fontSize: 11 }}>Roll Number · marks/score</div>
          <div style={{ marginTop: 4, fontSize: 12, color: 'var(--gray-400)' }}>One column at a time (selected test).</div>
          <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {streamTestOptions.map((t) => (
              <button key={t} type="button" className={selectedTestKey === t ? 'btn btn-sm btn-primary' : 'btn btn-ghost btn-sm'} onClick={() => { setSelectedTestKey(t); setUploadTestKey(t); }}>{t}</button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-teal" onClick={() => openImportModal('marks')}><Upload size={13} /> Upload Marks</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleAddNewTestOption}><Plus size={13} /> New Test</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={downloadMarksSampleFormat}><Download size={13} /> JEE sample format</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={downloadNeetMarksSampleFormat}><Download size={13} /> NEET sample format</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={exportMarksXlsx}><Download size={13} /> Export selected test</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportCombinedWorkbook}><Package size={13} /> Full workbook</button>
          <button type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--red)', borderColor: 'var(--red-bg)' }} onClick={handleFormatTestData}><Trash2 size={13} /> Format selected test</button>
          <button type="button" className="btn btn-sm" style={{ background: '#ef4444', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px', borderRadius: 6, fontWeight: 600 }} onClick={handleFormatAllTestData}><Trash2 size={13} /> Delete all test data</button>
        </div>
      </div>

      <div className="card" style={{ border: '2px solid #2563eb' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
          <div style={{ padding: 10, borderRadius: 10, background: '#dbeafe', flexShrink: 0 }}>
            <Archive size={22} color="#2563eb" aria-hidden="true" />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Import Past Year Data</div>
            <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 4 }}>Upload historical student data. Supports large files with automatic chunking.</div>
          </div>
        </div>
        <div style={{ background: 'var(--gray-50)', borderRadius: 8, padding: '12px 14px', marginBottom: 14, fontSize: 13 }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Key columns:</div>
          <div style={{ color: 'var(--gray-600)', fontFamily: 'monospace', fontSize: 11, lineHeight: 1.8 }}>
            Year · Sponsor · Centre Code · Roll Number · Student Name
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => openImportModal('pastyear')}>
            <Upload size={13} /> Upload Past Data
          </button>
        </div>
      </div>

      <div className="card" style={{ border: '2px solid #db2777' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
          <div style={{ padding: 10, borderRadius: 10, background: '#fce7f3', flexShrink: 0 }}>
            <FileText size={22} color="#db2777" aria-hidden="true" />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Import Marks Awarded Sheet</div>
            <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 4 }}>Upload the detailed marks awarded sheet to calculate weak topics and insights.</div>
          </div>
        </div>
        <UploadScopeSelectors stream={globalStream} branch={branch} onStreamChange={setGlobalStream} onBranchChange={setBranch} />
        <div style={{ fontSize: 13, color: 'var(--gray-600)', marginBottom: 12 }}>
          Destination: <strong>{globalStream}{globalStream === 'JEE' ? (branch === 'ADVANCED' ? ' / Advanced' : ' / Main') : ''}</strong>. The test name and uploaded data will be assigned here.
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
          <button type="button" className="btn btn-primary" style={{ background: '#db2777', borderColor: '#db2777' }} onClick={() => setShowMarksAwardModal(true)}>
            <Upload size={13} /> Upload Sheet
          </button>
          <button type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--red)', borderColor: 'var(--red-bg)', marginLeft: 4 }} onClick={() => setShowClearRawMarksModal(true)}>
            <Trash2 size={13} /> Clear Data (By Test)
          </button>
          <button type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--red)', borderColor: 'var(--red-bg)', marginLeft: 4 }} onClick={handleClearRawMarks}>
            <Trash2 size={13} /> Clear All Marks Awarded Data
          </button>
          <button type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--red)', borderColor: 'var(--red-bg)', marginLeft: 4 }} onClick={handleClearWeakTopics}>
            <Trash2 size={13} /> Clear All Weak Topic Data
          </button>
          <button type="button" className="btn btn-outline btn-sm" style={{ color: '#1a4fa0', borderColor: '#1a4fa0', marginLeft: 4 }} onClick={handleRecomputeTopics} disabled={recomputingTopics}>
            <span style={{ fontSize: 13, marginRight: 4 }}>📊</span> {recomputingTopics ? 'Recomputing...' : 'Recompute AT./AC. Values'}
          </button>
        </div>
      </div>

      <div className="card" style={{ gridColumn: '1 / -1', background: 'var(--yellow-bg)', border: '1px solid #fde68a' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <Lightbulb size={22} color="#92400e" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 13, color: '#92400e' }}>
            <strong>Tips for a smooth import:</strong>
            <ul style={{ marginTop: 6, paddingLeft: 18, lineHeight: 1.9 }}>
              <li>Keep the first row as column headers.</li>
              <li>Roll numbers must match exactly for record updates.</li>
              <li>Add a <code>stream</code> column with "JEE" or "NEET" for mixed batches.</li>
              <li>For marks: use one Excel file per test column.</li>
              <li>A preview will appear before any data is written.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Main render ────────────────────────────────────────────────────────────

  return (
    <ErrorBoundary>
    <div className="fade-in dashboard-page">
      {/* Modals */}
      {showMarksAwardModal && (
        <UploadMarksAwardSheetModal onClose={() => setShowMarksAwardModal(false)} />
      )}
      {showClearRawMarksModal && (
        <ClearRawMarksModal onClose={() => setShowClearRawMarksModal(false)} testOptions={data?.testColumns || []} />
      )}
      {(modalMode === 'add' || modalMode === 'edit') && (
        <StudentFormModal mode={modalMode} student={modalStudent} loading={modalLoading} onClose={() => setModalMode(null)} onSubmit={modalMode === 'add' ? handleAddStudent : handleEditStudent} />
      )}
      {modalMode === 'tests' && (
        <TestDataModal
          student={modalStudent}
          testColumns={data.testColumns}
          existingScores={data.tests.find((t) => t.ROLL_KEY === modalStudent?.ROLL_KEY) || {}}
          loading={modalLoading}
          onClose={() => setModalMode(null)}
          onSubmit={handleSaveTestScores}
        />
      )}

      {importMode && (
        <div className="modal-overlay" onClick={closeImportModal}>
          <div className="modal" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Upload size={16} aria-hidden="true" />
                {importMode === 'students' ? 'Import Student Profiles' : importMode === 'marks' ? 'Import Test Marks' : 'Import Past Year Data'}
              </div>
              <button type="button" className="modal-close" onClick={closeImportModal} aria-label="Close">×</button>
            </div>
            <div className="modal-body">
              {importMode === 'marks' && (
                <div className="form-group">
                  <UploadScopeSelectors stream={uploadStream} branch={uploadBranch} onStreamChange={(value) => { setUploadStream(value); setUploadTestKey(''); resetImportState(); }} onBranchChange={(value) => { setUploadBranch(value); setUploadTestKey(''); resetImportState(); }} disabled={uploadLoading} />
                  <label className="label" htmlFor="importTestKey">Test Column</label>
                  <input 
                    id="importTestKey" 
                    type="text"
                    list="testOptions"
                    className="input" 
                    value={uploadTestKey} 
                    onChange={(e) => { setUploadTestKey(e.target.value); resetImportState(); }}
                    disabled={uploadLoading}
                    placeholder="Enter new or select existing test (e.g. CAT-1(TEST))"
                  />
                  <datalist id="testOptions">
                    {(uploadStream === globalStream && (uploadStream === 'NEET' || uploadBranch === branch) ? streamTestOptions : []).map((col) => <option key={col} value={col} />)}
                  </datalist>
                  <label className="label" htmlFor="marksImportMode">How should this file be applied?</label>
                  <select id="marksImportMode" className="input" value={marksImportMode} disabled={uploadLoading} onChange={e => setMarksImportMode(e.target.value)}>
                    <option value="merge">Update listed students (partial upload)</option>
                    <option value="replace">Replace complete test (all centres)</option>
                  </select>
                  <p style={{ fontSize: 13, marginTop: 8 }}>
                    {marksImportMode === 'replace'
                      ? `This file becomes the complete result set for ${uploadTestKey || 'the selected test'} in ${uploadStream}. Existing scores for students absent from the file will be removed from this test, with a backup. Other tests and student profiles are kept. Include total marks for every student.`
                      : 'Only listed students are updated. Existing test scores for other students stay in the averages. Use Replace complete test when uploading a full corrected result file.'}
                  </p>
                </div>
              )}
              <div className="upload-zone" role="button" tabIndex={0} onClick={() => fileRef.current?.click()} onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}>
                <Upload size={32} style={{ margin: '0 auto 10px', color: 'var(--gray-400)' }} aria-hidden="true" />
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Click to upload Excel / CSV</div>
                <div style={{ fontSize: 13, color: 'var(--gray-400)' }}>
                  {importMode === 'students' ? 'Use the template headers for best column mapping.' : importMode === 'marks' ? 'File must contain Roll Number. You can upload multiple subject columns at once.' : 'Ensure Year, Sponsor, and Roll Number are present.'}
                </div>
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={(e) => handleImportFile(e.target.files?.[0])} />
              </div>
              <div style={{ marginTop: 10 }}>
                {importMode === 'students' ? (
                  <button type="button" className="btn btn-outline btn-sm" onClick={downloadStudentTemplate}><Download size={13} /> Download Student Template</button>
                ) : importMode === 'marks' ? (
                  <button type="button" className="btn btn-outline btn-sm" onClick={downloadMarksSampleFormat}><Download size={13} /> Download Marks Template</button>
                ) : null}
              </div>
              {uploadLoading && <div style={{ marginTop: 0, color: 'var(--csrl-blue)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}><Loader2 size={14} className="spin" /> Processing file…</div>}
              {uploadError  && <div style={{ marginTop: 0, background: 'var(--red-bg)', color: 'var(--red)', borderRadius: 6, padding: '10px 12px', fontSize: 13 }}>{uploadError}</div>}
              {!!uploadPreview.length && (
                <div style={{ marginTop: 14 }}>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                    <span className="pill-new">New: {uploadPreview.filter((r) => r.status === 'new').length}</span>
                    <span className="pill-update">Update: {uploadPreview.filter((r) => r.status === 'update').length}</span>
                    <span className="pill-err">Errors: {uploadPreview.filter((r) => r.status === 'err').length}</span>
                  </div>
                  <div className="preview-wrap">
                    <table className="preview-table">
                      <thead><tr><th>Row</th><th>Roll</th><th>{importMode === 'students' ? 'Name' : 'Marks'}</th><th>Status</th></tr></thead>
                      <tbody>
                        {uploadPreview.map((row, idx) => (
                          <tr key={idx}>
                            <td>{row.row}</td>
                            <td>{row.roll || '—'}</td>
                            <td>{importMode === 'students' ? (row.name || '—') : importMode === 'pastyear' ? (row.name || '—') : (row.marks ?? '—')}</td>
                            <td><span className={row.status === 'new' ? 'pill-new' : row.status === 'update' ? 'pill-update' : 'pill-err'}>{row.reason}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={closeImportModal}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={uploadLoading || !uploadPreview.length || (importMode === 'marks' && marksImportMode === 'replace' && uploadPreview.some(p => p.status === 'err'))} onClick={confirmImport} style={{ gap: 6 }}>
                <CheckCircle2 size={14} /> Confirm Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Page header */}
      <div className="page-header">
        {['centre-overview', 'ranking'].includes(activePage) ? (
          <button type="button" onClick={() => setActivePage(previousPage || 'leaderboard')} className="btn btn-sm" style={{ background: 'rgba(255,255,255,.15)', color: '#fff', border: 'none', marginRight: 8, gap: 5, padding: 10, borderRadius: 10 }}>
            <ArrowLeft size={16} /> Back
          </button>
        ) : (
          <div style={{ padding: 10, borderRadius: 10, background: 'rgba(255,255,255,.15)', flexShrink: 0 }}>
            <ShieldCheck size={24} color="#fff" aria-hidden="true" />
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {activePage === 'leaderboard' && <h1>CSRL Dashboard</h1>}
          {activePage === 'pastyear' && <h1>Past Year Data</h1>}
          {activePage === 'traineefaculty' && <h1>Trainee Faculty</h1>}
          {activePage === 'studenttestdata' && <h1>Consolidated Test Data</h1>}
          {activePage === 'logintracking' && <h1>Portal Login Tracking</h1>}
          {activePage === 'import' && <h1>Import Excel</h1>}
          {activePage !== 'traineefaculty' && activePage !== 'logintracking' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)', fontWeight: 600, whiteSpace: 'nowrap' }}>Stream:</span>
              <select
                value={globalStream}
                onChange={(e) => setGlobalStream(e.target.value)}
                style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: 8, padding: '5px 10px', fontSize: 13, fontWeight: 700, cursor: 'pointer', outline: 'none', backdropFilter: 'blur(4px)' }}
              >
                <option value="JEE" style={{ color: '#333', background: '#fff' }}>JEE</option>
                <option value="NEET" style={{ color: '#333', background: '#fff' }}>NEET</option>
              </select>
                <BranchSelector light />
            </div>
          )}
        </div>
        <div className="page-header-toolbar" style={{ marginLeft: 'auto' }}>
          {['centre-overview', 'ranking'].includes(activePage) && (
            <select
              className="input select"
              value={selectedTestKey}
              onChange={(e) => setSelectedTestKey(e.target.value)}
              style={{ background: 'rgba(255,255,255,.15)', color: '#fff', borderColor: 'rgba(255,255,255,.3)', width: 148, fontSize: 13 }}
            >
              {streamTestOptions.length === 0 ? <option value="">No tests for {globalStream}</option> : streamTestOptions.map((t) => <option key={t} value={t} style={{ color: '#333' }}>{t === 'ALL_FMT' ? 'All FMT Average' : t}</option>)}
            </select>
          )}
        </div>
      </div>

      {/* Tabs + scrollable body (lists scroll here, not the whole window) */}
      <div className="content dashboard-page-body">

        <div className="dashboard-scroll">
          {activePage !== 'logintracking' && globalStream === 'JEE' && branch === 'ADVANCED' && streamTestOptions.length === 0 && (
            <div className="card" style={{ marginBottom: 16 }}>No Advanced test data yet. Select JEE → Advanced in the admin upload form to add a test such as CAT01.</div>
          )}
          {activePage === 'leaderboard' && LeaderboardSection()}
          {activePage === 'overview'    && OverviewSection()}
          {activePage === 'centre-overview' && <CentreDashboard adminViewCenterCode={filterCenter} adminTestKey={selectedTestKey} adminStream={globalStream} />}
          {activePage === 'students'    && StudentsSection()}
          {activePage === 'marks'       && <MarksSection />}
          {activePage === 'import' && <>{globalStream === 'JEE' && branch === 'ADVANCED' && <AdvancedAttemptUpload testOptions={streamTestOptions} />}<ResultWorkbook admin stream={globalStream} branch={branch} testOptions={streamTestOptions} /><ResultNotifications stream={globalStream} branch={branch} testOptions={streamTestOptions} /><PortalUserManagement /><ImportExportSection /><FacultyTestDashboard isAdmin={true} uploadOnly={true} /></>}
          {activePage === 'ranking'     && RankingsSection()}
          {activePage === 'pastyear'    && <PastYearDataTab isAdmin={true} />}
          {activePage === 'traineefaculty' && <FacultyTestDashboard isAdmin={false} />}
          {activePage === 'studenttestdata' && !isDataAdmin && (
            <StudentsTestData profiles={data.profiles} stream={globalStream} branch={branch}
              tests={studentDataTests} displaySponsor={displaySponsor} />
          )}
          {activePage === 'logintracking' && <PortalLoginTracking />}
        </div>
      </div>

      {showStudentRankingModal && (
        <div className="modal-overlay" style={{ paddingTop: 90 }} onClick={() => setShowStudentRankingModal(null)}>
          <div className="modal" style={{ maxWidth: 1200, height: '85vh', display: 'flex', flexDirection: 'column', padding: 24, overflow: 'hidden', position: 'relative' }} onClick={e => e.stopPropagation()}>
            <div style={{ position: 'absolute', top: 12, right: 16, cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', background: 'rgba(100,116,139,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }} onClick={() => setShowStudentRankingModal(null)}>
              <span style={{ fontSize: 22, lineHeight: 1, fontWeight: 400, color: '#64748b' }}>×</span>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', paddingRight: 10, marginTop: 10, paddingBottom: 20 }}>
               {!currentRanks ? <div role="status">Loading rankings…</div> :
                 showStudentRankingModal === 'top' ? <Top30Section /> : <Bottom30Section />}
            </div>
          </div>
        </div>
      )}

    </div>
    </ErrorBoundary>
  );
}

