import { compareUploadedTests } from '../services/dataService';
import ResultWorkbook from './ResultWorkbook';
import { QualificationSummaryPopup } from './InsightsDashboard';
import { fetchQualificationSummary } from '../services/dataService';
import { qualifiesAdvanced } from '../utils/advancedQualification';
import { formatOneDecimal } from '../utils/formatOneDecimal';
import FacultyTestDashboard from './FacultyTestDashboard';
import { useExamScope, useScopeViewState } from '../context/ExamScopeContext';
import { BranchSelector, UploadScopeSelectors } from './ExamScopeSelectors';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx/xlsx.mjs';
import html2canvas from 'html2canvas';
import { LayoutDashboard, Trophy, Users, AlertTriangle, BarChart2, BarChart3, TrendingUp, Building2, ArrowLeft, Loader2, Download, Search, Eye, Brain, Package, Flag } from 'lucide-react';
import {
  fetchCenterDataApi,
  fetchOverview,
  fetchRankings,
  fetchSubjectAverages,
  fetchCentreLeaderboard,
  fetchTestInsights,
  parseTestColumn,
  resolveStudentPhotoUrl,
  fetchCentersApi,
  fetchCentreChart,
  getStreamConfig,
} from '../services/dataService';
import { getStudentOverallWeakTopics } from '../services/weakTopicApi';
import { fetchStudentChart, fetchStudentProfile } from '../services/dataService';
import { useAuth } from '../context/AuthContext';
import StudentProfileView from './StudentProfileView';
import CentreLeaderboard from './CentreLeaderboard';
import MultiSelectDropdown from './MultiSelectDropdown';
import { CENTERS } from '../config/centers';
import TestInsightsPanel from './TestInsightsPanel';
import CenterWeakTopics from './CenterWeakTopics';
import CenterOverallWeakTopics from './CenterOverallWeakTopics';
import { getCenterWeakTopics } from '../services/weakTopicApi';
import PastYearDataTab from './PastYearDataTab';
import PerformanceChart from './PerformanceChart';
import TestRecordsTable from './TestRecordsTable';
import LowScoreCard from './LowScoreCard';

const TABS = [
  { key: 'leaderboard', Icon: Trophy,         label: 'CSRL Dashboard' },
  { key: 'topbottom',  Icon: Trophy,          label: 'Student Ranking'  },
  { key: 'pastyear',   Icon: Package,         label: 'Past Year Data' },
  { key: 'traineefaculty', Icon: Users,         label: 'Trainee Faculty' },
];

function getInitials(name = '') {
  return name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}


function CentreTestStudentDetails({ centre, testKey, stream, branch, profiles, testColumns, onBack }) {
  const scope = JSON.stringify([centre, testKey, stream, branch]);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setResult(null);
    if (!testKey) return;
    fetchRankings(null, { testKey, centerCode: centre, stream, studentDetails: true, limit: Math.max(1000, profiles.length), order: 'desc' })
      .then(data => { if (!cancelled) setResult({ scope, rows: data.ranked || [] }); })
      .catch(error => { if (!cancelled) setResult({ scope, error: error.message || 'Unable to load student details.' }); });
    return () => { cancelled = true; };
  }, [scope, centre, testKey, stream, branch, profiles.length]);
  const current = result?.scope === scope ? result : null;
  const keys = testKey === 'ALL_FMT'
    ? [...new Set(testColumns.filter(key => key.startsWith('FMT')).map(key => key.split('_')[0]))]
    : String(testKey || '').split(',').map(key => key.trim()).filter(Boolean);
  const subjects = stream === 'NEET' ? ['Physics', 'Chemistry', 'Botany', 'Zoology'] : ['Physics', 'Chemistry', 'Maths'];
  const numeric = value => value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
  const readSubject = (raw, subject) => {
    const aliases = subject === 'Maths' ? ['math', 'maths', 'mathematics'] : [subject.toLowerCase()];
    const values = keys.map(key => {
      const column = Object.keys(raw).find(col => {
        const meta = parseTestColumn(col);
        return meta.testName === key && aliases.includes(String(meta.subject).toLowerCase());
      });
      return column ? numeric(raw[column]) : null;
    }).filter(value => value !== null);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  };
  const records = (current?.rows || []).map(student => {
    const raw = student.rawScores || {};
    const total = numeric(student.marks);
    const category = String(student.category || '').trim().toUpperCase();
    const cutoff = category.includes('PWD') ? 30 : category.includes('ST') ? 60 : category.includes('SC') ? 65 : category.includes('OBC') ? 85 : category.includes('EWS') ? 90 : 110;
    let status = total === null ? 'Absent' : total >= cutoff ? 'Qualified' : 'Not Qualified';
    if (stream === 'JEE' && branch === 'ADVANCED' && total !== null) {
      const scores = { Physics: readSubject(raw, 'Physics'), Chemistry: readSubject(raw, 'Chemistry'), Math: readSubject(raw, 'Maths') };
      status = qualifiesAdvanced(total, scores, category) ? 'Qualified' : 'Not Qualified';
    }
    if (stream === 'NEET' && total !== null) {
      let flag;
      for (const key of keys) {
        const value = raw[key + '_MBBS'] ?? raw[key + '_Mbbs'] ?? raw[key + '_mbbs'] ?? raw[key + '_STATUS'] ?? raw[key + '_Status'] ?? raw[key + '_status'];
        if (value !== undefined && value !== null && String(value).trim() !== '') { flag = value; break; }
      }
      status = String(flag || '').trim().toUpperCase() === 'MBBS' ? 'MBBS' : 'Not MBBS';
    }
    return {
      Rank: student.rank,
      'Roll num': String(student.roll),
      'Centre Name': CENTERS[student.center]?.name || student.center,
      'Sponsor Name': student.sponsor || '',
      Name: student.name || 'Name unavailable',
      Category: student.category || '',
      Gender: student.gender || '',
      ...Object.fromEntries(subjects.map(subject => [subject, readSubject(raw, subject)])),
      ...Object.fromEntries([...subjects, 'Total'].flatMap(subject => {
        const key = subject === 'Maths' ? 'Math' : subject;
        return ['AT.', 'AC.', 'Rank'].map((label, index) => [
          `${subject} ${label}`,
          numeric(student.detailMetrics?.[`${key}_${['Attempted', 'Accuracy', 'Rank'][index]}`]),
        ]);
      })),
      Total: total,
      STATUS: status,
    };
  }).sort((a, b) => (b.Total ?? -Infinity) - (a.Total ?? -Infinity) || a['Roll num'].localeCompare(b['Roll num']));
  const headers = ['Rank', 'Roll num', 'Centre Name', 'Sponsor Name', 'Name', 'Category', 'Gender', ...[...subjects, 'Total'].flatMap(subject => [subject, `${subject} AT.`, `${subject} AC.`, `${subject} Rank`]), 'STATUS'];
  const visibleHeaders = headers.filter(header => !['Centre Name', 'Sponsor Name'].includes(header));
  const shortSubject = subject => ({ Physics: 'PHY', Chemistry: 'CHEM', Maths: 'MATH', Botany: 'BOT', Zoology: 'ZOO', Total: 'TOTAL' }[subject] || subject);
  const exportDetails = () => {
    if (!records.length) return;
    const sheet = XLSX.utils.json_to_sheet(records, { header: headers });
    sheet['!cols'] = headers.map(header => ({ wch: header === 'Name' ? 32 : header === 'Sponsor Name' ? 24 : 16 }));
    for (const [index, header] of headers.entries()) {
      if (/ (AT\.|AC\.)$/.test(header)) for (let row = 1; row <= records.length; row++) {
        const cell = sheet[XLSX.utils.encode_cell({ r: row, c: index })];
        if (cell?.t === 'n') cell.z = '0.0';
      }
    }
    if (sheet['!ref']) sheet['!autofilter'] = { ref: sheet['!ref'] };
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Student Details');
    XLSX.writeFile(workbook, [centre, testKey, 'Student_Details'].join('_').replace(/[^a-zA-Z0-9_-]/g, '_') + '.xlsx');
  };
  return (
    <section className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <h2 style={{ color: '#1a4fa0', margin: 0 }}>Student Details — {centre}</h2>
          <p style={{ margin: '6px 0 0', color: '#64748b' }}>Test: {testKey || 'None selected'} · {records.length} students</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-ghost" onClick={onBack}><ArrowLeft size={16} /> Back</button>
          <button type="button" className="btn btn-primary" disabled={!records.length || current?.metricsLoading} onClick={exportDetails}><Download size={16} /> Export Excel</button>
        </div>
      </div>
      {current?.metricsLoading && <p role="status">Loading attempt, accuracy and rank…</p>}
      {current?.metricsFailed && <p role="alert">Some student metrics could not load. Go back and reopen this table to retry.</p>}
      <p style={{ fontSize: 12, color: '#64748b' }}>AT. = Attempted questions · AC. = Accuracy (%) · Subject and total ranks are portal-wide for the selected test. — = unavailable.</p>
      {!testKey ? <p>Select a test to view student details.</p> : !current ? <p role="status">Loading student details…</p> : current.error ? <p role="alert">{current.error}</p> : (
        <div className="table-wrap" style={{ overflowX: 'auto' }}>
          <table className="table table-compact" style={{ width: '100%', fontSize: 12 }}>
            <thead>
              <tr>
                {['Rank', 'Roll num', 'Name', 'Category', 'Gender'].map(header => <th key={header} rowSpan={2} style={{ padding: '6px 5px', whiteSpace: 'nowrap' }}>{header === 'Category' ? 'Cat.' : header === 'Roll num' ? 'Roll No.' : header}</th>)}
                {[...subjects, 'Total'].map(subject => <th key={subject} colSpan={4} style={{ padding: '6px 5px', textAlign: 'center', borderLeft: '1px solid #dbe5f1' }}>{shortSubject(subject)}</th>)}
                <th rowSpan={2} style={{ padding: '6px 5px' }}>STATUS</th>
              </tr>
              <tr>{[...subjects, 'Total'].flatMap(subject => ['M', 'AT.', 'AC.', 'Rank'].map(label => <th key={`${subject}-${label}`} style={{ padding: '4px 5px', textAlign: 'center', whiteSpace: 'nowrap' }}>{label}</th>))}</tr>
            </thead>
            <tbody>{records.map(row => <tr key={row['Roll num']}>{visibleHeaders.map(header => <td key={header} style={{ padding: '6px 5px', whiteSpace: header === 'Name' || header === 'STATUS' ? 'normal' : 'nowrap', maxWidth: header === 'Name' ? 150 : undefined, textAlign: header.includes(' AT.') || header.includes(' AC.') || header.includes(' Rank') || subjects.includes(header) || header === 'Total' ? 'center' : undefined, fontWeight: header === 'STATUS' || header === 'Total' ? 700 : undefined }}>{row[header] == null ? '—' : / (AT\.|AC\.)$/.test(header) ? formatOneDecimal(row[header]) : row[header]}</td>)}</tr>)}</tbody>
          </table>
          {!records.length && <p>No students found for the selected centre and test.</p>}
        </div>
      )}
    </section>
  );
}

export default function CentreDashboard({ adminViewCenterCode, adminTestKey, adminStream }) {
  const outletContext = useOutletContext();
  const [localActivePage, setLocalActivePage] = useState('overview');
  
  const activePage = adminViewCenterCode ? localActivePage : outletContext?.activePage;
  const setActivePage = adminViewCenterCode ? setLocalActivePage : outletContext?.setActivePage;

  const { user: auth, logout } = useAuth();
  const [centersList, setCentersList] = useState([]);

  const [selectedCenterCode, setSelectedCenterCode] = useState(() => adminViewCenterCode || auth.centerCode || 'GAIL');

  const tabHistory = useRef([]);
  const previousPageRef = useRef(activePage);

  useEffect(() => {
    if (activePage !== previousPageRef.current) {
      tabHistory.current.push(previousPageRef.current);
      previousPageRef.current = activePage;
    }
  }, [activePage]);

  const handleBack = () => {
    if (tabHistory.current.length > 0) {
      const prev = tabHistory.current.pop();
      previousPageRef.current = prev;
      setActivePage(prev);
    } else {
      setActivePage('leaderboard');
    }
  };

  useEffect(() => {
    if (adminViewCenterCode) {
      setSelectedCenterCode(adminViewCenterCode);
    }
  }, [adminViewCenterCode]);

  const [showTestStudents, setShowTestStudents] = useState(false);
  const [qualificationSummary, setQualificationSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const summaryRequest = useRef(0);

  useEffect(() => { setShowTestStudents(false); }, [activePage, selectedCenterCode]);

  const [data,             setData]             = useState(null);
  const [overview,         setOverview]         = useState(null);
  const [topRanked,        setTopRanked]        = useState([]);
  const [bottomRanked,     setBottomRanked]     = useState([]);
  const [allRanked,        setAllRanked]        = useState([]);
  const [subjectAvgs,      setSubjectAvgs]      = useState([]);
  const [isExportingBulk, setIsExportingBulk] = useState(false);
  const [bulkExportProgress, setBulkExportProgress] = useState('');
  const [loading,          setLoading]          = useState(true);
  const [error,            setError]            = useState('');
  const [viewingStudentId, setViewingStudentId] = useScopeViewState('CentreDashboard.student', null);
  const [globalProfileCache, setGlobalProfileCache] = useState({});
  const [localTestKey, setSelectedTestKey] = useState('');
  const selectedTestKey = adminViewCenterCode ? (adminTestKey || '') : localTestKey;
  const { stream: globalStream, setStream: setGlobalStream, branch } = useExamScope();



  useEffect(() => {
    if (adminStream) {
      setGlobalStream(adminStream);
    }
  }, [adminStream]);

  // NOTE: We intentionally do NOT auto-switch globalStream based on selectedTestKey.
  // Doing so caused the dashboard to crash on initial load when NCT01 appeared in the global
  // test list for JEE centres. Stream is only changed by explicit user interaction.

  // When stream changes manually, auto-select the first test for that stream.
  // This prevents crashes where selectedTestKey is a JEE test but globalStream is NEET.
  // Also clears stale leaderboard data when no tests exist for the new stream.
  useEffect(() => {
    if (!allTestOptions || allTestOptions.length === 0) return;
    const NEET_PREFIX = /^(MMT|NCT|NMT|NRT|NAT|NEET)/i;
    const isNeetTest = (k) => NEET_PREFIX.test(k);
    const testsForStream = allTestOptions.filter(k => {
      return globalStream === 'NEET' ? isNeetTest(k) : !isNeetTest(k);
    });
    if (testsForStream.length === 0) {
      // No tests for this stream — clear stale leaderboard data from the other stream
      setCentreBoard([]);
      setSelectedLeaderboardTestKeys([]);
      return;
    }
    const currentIsWrongStream = globalStream === 'NEET'
      ? !isNeetTest(selectedTestKey || '')
      : isNeetTest(selectedTestKey || '');
    if (currentIsWrongStream) {
      setSelectedTestKey(testsForStream[0]);
      setSelectedLeaderboardTestKeys([testsForStream[0]]);
    }

    // Also reset the selected centre to the first one matching the new stream
    const streamCentres = centersList.filter(c => !c.streams || c.streams.length === 0 || c.streams.includes(globalStream));
    if (streamCentres.length > 0) {
      const currentCentreValid = streamCentres.some(c => c.code === selectedCenterCode);
      if (!currentCentreValid) {
        setSelectedCenterCode(streamCentres[0].code);
      }
    }
  }, [globalStream]);
  const [searchTerm,       setSearchTerm]       = useState('');
  const [prefetchedData, setPrefetchedData] = useState({});
  const [filterCategory,   setFilterCategory]   = useState('ALL');
  const [filterStream,     setFilterStream]     = useState('ALL');
  const [filterSponsor,    setFilterSponsor]    = useState('ALL');
  const [filterGender,     setFilterGender]     = useState('ALL');
  const [filterState,      setFilterState]      = useState('ALL');
  const [testInsights, setTestInsights]         = useState(null);
  const [testInsightsLoading, setTestInsightsLoading] = useState(false);
  const [testInsightsError, setTestInsightsError]   = useState('');
  const [centreBoard, setCentreBoard] = useState([]);
  const [centreBoardLoading, setCentreBoardLoading] = useState(false);
  const [centreBoardError, setCentreBoardError] = useState('');
  const [accuracyWeakSubject, setAccuracyWeakSubject] = useState(null);
  const [centreChartData, setCentreChartData] = useState([]);
  const [selectedLeaderboardTestKeys, setSelectedLeaderboardTestKeys] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('Total');

  // Reset subject filter when stream changes, since JEE and NEET have different subjects
  // (e.g. "Math" is not valid for NEET, "Botany"/"Zoology" are not valid for JEE).
  useEffect(() => {
    setSelectedSubject('Total');
  }, [globalStream]);
  const [selectedTrendCentre, setSelectedTrendCentre] = useState(() => adminViewCenterCode || auth.centerCode || '');
  const [trendChartData, setTrendChartData] = useState([]);
  

  const [trendChartLoading, setTrendChartLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCentersApi()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setCentersList([...list].sort((a, b) => String(a.name || a.code).localeCompare(String(b.name || b.code))));
          const codes = [...list].sort((a, b) => String(a.name || a.code).localeCompare(String(b.name || b.code))).map(c => c.code);
          const initialCode = adminViewCenterCode || auth.centerCode || list[0].code;
          if (codes.includes(initialCode)) {
            setSelectedCenterCode(initialCode);
          } else {
            setSelectedCenterCode(list[0].code);
          }
        }
      })
      .catch((err) => console.error('Failed to fetch centers:', err));
    return () => { active = false; };
  }, [auth.centerCode]);

  const activeCenter = centersList.find((c) => c.code === selectedCenterCode);
  const centreTitle = activeCenter?.name || (auth.name || selectedCenterCode);

  // ── Initial load ─────────────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const load = async () => {
      try {
        const [d, ov] = await Promise.all([
          fetchCenterDataApi(null, selectedCenterCode),
          fetchOverview(null, selectedCenterCode, globalStream).catch(() => null),
        ]);
        if (cancelled) return;
        setData(d);
        setOverview(ov);

        // Select first total-column for the CURRENT stream as default test key.
        // Filter by stream prefix so a JEE centre doesn't accidentally default to NCT01 (NEET).
        const NEET_PREFIX = /^(MMT|NCT|NMT|NRT|NAT|NEET)/i;
        const currentStream = globalStream || 'JEE';
        const allRankingCols = (d.testColumns || [])
          .filter((c) => !String(c).includes('_'))
          .sort((a, b) => compareUploadedTests(b, a));
        // Only select tests matching the current stream and branch.
        const streamRankingCols = allRankingCols.filter(k =>
          currentStream === 'NEET' ? NEET_PREFIX.test(k) : !NEET_PREFIX.test(k)
        );
        const candidate = streamRankingCols[0];
        if (candidate) setSelectedTestKey(prev => prev || candidate);


      } catch (err) {
        if (!cancelled) setError('Failed to load: ' + err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [selectedCenterCode, globalStream]);

  // Subject performance + weak subject for the selected test only
  useEffect(() => {
    if (!selectedCenterCode || !selectedTestKey) return undefined;
    let cancelled = false;
    

    setSubjectAvgs([]);
    fetchSubjectAverages(null, selectedCenterCode, selectedTestKey)
      .then((avgs) => {
        if (!cancelled) setSubjectAvgs(Array.isArray(avgs) ? avgs : []);
      })
      .catch(() => {
        if (!cancelled) setSubjectAvgs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCenterCode, selectedTestKey]);

  useEffect(() => {
    if (selectedTestKey && selectedLeaderboardTestKeys.length === 0) {
      setSelectedLeaderboardTestKeys([selectedTestKey]);
    }
  }, [selectedTestKey]);



  // Re-fetch centre chart data when stream changes
  useEffect(() => {
    if (!selectedCenterCode) return;
    let cancelled = false;
    setCentreChartData([]);
    fetchCentreChart(selectedCenterCode, globalStream)
      .then(res => { if (!cancelled) setCentreChartData(res?.chartData || []); })
      .catch(e => { if (!cancelled) console.error('Failed to load centre chart:', e); });
    return () => { cancelled = true; };
  }, [globalStream, selectedCenterCode]);

  useEffect(() => {
    setTrendChartData([]);
    if (!selectedTrendCentre) { setTrendChartLoading(false); return; }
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

  useEffect(() => {
    if (!selectedCenterCode || !selectedTestKey) return undefined;
    let cancelled = false;
    getCenterWeakTopics(selectedCenterCode, selectedTestKey)
      .then((res) => {
        if (!cancelled && res.success && res.data) {
          const doc = res.data;
          if (doc && doc.weakSubjects) {
            let highestPercent = -1;
            let weakestSub = null;
            let isMedium = false;
            
            Object.keys(doc.weakSubjects).forEach(sub => {
              const strong = doc.weakSubjects[sub]?.strongWeak;
              if (strong && strong.length > 0 && strong[0].percentage > highestPercent) {
                highestPercent = strong[0].percentage;
                weakestSub = sub;
                isMedium = false;
              }
            });
            
            if (!weakestSub) {
              Object.keys(doc.weakSubjects).forEach(sub => {
                const medium = doc.weakSubjects[sub]?.mediumWeak;
                if (medium && medium.length > 0 && medium[0].percentage > highestPercent) {
                  highestPercent = medium[0].percentage;
                  weakestSub = sub;
                  isMedium = true;
                }
              });
            }
            
            if (weakestSub) {
              setAccuracyWeakSubject({ subject: weakestSub, isMedium, percent: highestPercent });
            } else {
              setAccuracyWeakSubject(null);
            }
          } else {
              setAccuracyWeakSubject(null);
          }
        }
      })
      .catch(() => { if (!cancelled) setAccuracyWeakSubject(null); });
    return () => { cancelled = true; };
  }, [selectedCenterCode, selectedTestKey]);

  // ── Reload rankings when selectedTestKey changes ──────────────────────────────

  useEffect(() => {
    setTopRanked([]);
    setBottomRanked([]);
    setAllRanked([]);
    if (!selectedTestKey) return;
    let cancelled = false;
    Promise.all([
      fetchRankings(null, { testKey: selectedTestKey, centerCode: selectedCenterCode, stream: globalStream, limit: 10, order: 'desc' }).catch(() => ({ ranked: [] })),
      fetchRankings(null, { testKey: selectedTestKey, centerCode: selectedCenterCode, stream: globalStream, limit: 10, order: 'asc'  }).catch(() => ({ ranked: [] })),
      fetchRankings(null, { testKey: selectedTestKey, centerCode: selectedCenterCode, stream: globalStream, limit: Math.max(1000, data?.profiles?.length || 0), order: 'desc' }).catch(() => ({ ranked: [] })),
    ]).then(([top, bottom, all]) => {
      if (cancelled) return;
      const validRolls = new Set((data?.profiles || []).map(p => p.ROLL_KEY));
      const filterRanked = (list) => (list || []).filter(s => validRolls.has(s.roll));
      setTopRanked(filterRanked(top?.ranked || []));
      setBottomRanked(filterRanked(bottom?.ranked || []));
      setAllRanked(filterRanked(all?.ranked || []));
    }).catch(() => {
      if (cancelled) return;
      setTopRanked([]);
      setBottomRanked([]);
    });
    return () => { cancelled = true; };
  }, [selectedTestKey, selectedCenterCode, globalStream, data?.profiles]);

  useEffect(() => {
    if (activePage !== 'topbottom' || !selectedTestKey) return undefined;
    let cancelled = false;
    setTestInsights(null);
    setTestInsightsLoading(true);
    setTestInsightsError('');
    fetchTestInsights(null, selectedTestKey, null, globalStream, 'ALL')
      .then((d) => {
        if (!cancelled) setTestInsights(d);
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
  }, [activePage, selectedTestKey, selectedCenterCode, globalStream]);

  const rankingTestColumns = useMemo(() => {
    const NEET_TEST_PREFIX = /^(MMT|NCT|NMT|NRT|NAT|NEET)/i;
    const cols = (data?.testColumns || [])
      .filter((c) => !String(c).includes('_'))
      .filter((c) => {
        if (!globalStream || globalStream === 'ALL') return true;
        const isNeetTest = NEET_TEST_PREFIX.test(c);
        return globalStream === 'NEET' ? isNeetTest : !isNeetTest;
      })
      .sort((a, b) => compareUploadedTests(b, a));
    return cols;
  }, [data, globalStream]);

  const rankingSubjectCols = useMemo(() => {
    if (!data?.testColumns) return [];
    return data.testColumns.filter((col) => {
      const meta = parseTestColumn(col);
      // Only marks belong in the subject columns. Attempt/accuracy/correct
      // metrics are not subjects and must not create duplicate Phy/Che/Mat headings.
      return meta.testName === selectedTestKey && !meta.isTotal &&
        ['Physics', 'Chemistry', 'Math', 'Mathematics', 'Botany', 'Zoology', 'Biology'].includes(meta.subject);
    });
  }, [data, selectedTestKey]);

  const rankingSubjects = useMemo(() => rankingSubjectCols.map(c => parseTestColumn(c).subject), [rankingSubjectCols]);

  const profileByRoll = useMemo(() => {
    const map = new Map();
    (data?.profiles || []).forEach((p) => map.set(p.ROLL_KEY, p));
    return map;
  }, [data]);

  // When a student is selected, if their profile is not in the center data, fetch it globally.
  useEffect(() => {
    if (!viewingStudentId) return;
    const target = String(viewingStudentId).trim().toLowerCase();
    const alreadyHave = (data?.profiles || []).some((p) => {
      const rk = p.ROLL_KEY != null ? String(p.ROLL_KEY).trim().toLowerCase() : '';
      const rno = p['ROLL NO.'] != null ? String(p['ROLL NO.']).trim().toLowerCase() : '';
      return rk === target || rno === target;
    });
    if (alreadyHave) return;
    if (globalProfileCache[viewingStudentId]) return;
    // Profile not in center data - fetch it from global API
    fetchStudentProfile(viewingStudentId)
      .then((prof) => {
        if (prof && prof.ROLL_KEY != null) {
          setGlobalProfileCache((prev) => ({ ...prev, [viewingStudentId]: prof }));
        }
      })
      .catch(() => {/* ignore - will show placeholder */});
  }, [viewingStudentId, data]);

  const allTestOptions = useMemo(
    () => [...new Set((data?.testColumns || []).filter(c => !String(c).includes('_')))]
      .sort((a, b) => compareUploadedTests(b, a)),
    [data]
  );

  // Prefix-based NEET/JEE test detection — same logic as the backend.
  // NEET test prefixes: NCT, MMT, NMT, NEET  /  JEE: MT, CMT, FMT, PT, JCT
  const NEET_TEST_PREFIX = /^(MMT|NCT|NMT|NRT|NAT|NEET)/i;
  const streamTestOptions = useMemo(() => {
    if (!globalStream || globalStream === 'ALL') return allTestOptions;
    // Filter by prefix — NEET gets NEET-prefixed tests, JEE gets the rest
    const filtered = allTestOptions.filter(k => {
      const isNeetTest = NEET_TEST_PREFIX.test(k);
      if (globalStream === 'NEET') return isNeetTest;
      return !isNeetTest; // JEE: exclude NEET-prefixed tests
    });
    // Return the filtered list even if empty — do NOT fall back to the other stream's tests.
    // An empty array will show 'No tests available' in the dropdown.
    return filtered;
  }, [allTestOptions, globalStream]);

  useEffect(() => {
    if (!adminViewCenterCode && data && !streamTestOptions.includes(selectedTestKey)) setSelectedTestKey(streamTestOptions[0] || '');
  }, [streamTestOptions, selectedTestKey, adminViewCenterCode, data]);

  const activeLeaderboardKeys = useMemo(() => {
    // When a specific stream is selected, only use tests from that stream.
    // Do NOT fall back to allTestOptions (which may contain the other stream's tests).
    const opts = (globalStream && globalStream !== 'ALL')
      ? streamTestOptions
      : (streamTestOptions.length > 0 ? streamTestOptions : allTestOptions);
    const valid = selectedLeaderboardTestKeys.filter(k => opts.includes(k));
    if (valid.length > 0) return [valid.sort((a, b) => compareUploadedTests(b, a))[0]];
    const fallback = opts.filter(o => o !== 'ALL_FMT')[0] || opts[0];
    return fallback ? [fallback] : [];
  }, [selectedLeaderboardTestKeys, streamTestOptions, allTestOptions, globalStream]);

  const summaryTestKey = activeLeaderboardKeys.join(',');
  useEffect(() => { summaryRequest.current++; setQualificationSummary(null); setSummaryLoading(false); setSummaryError(''); }, [summaryTestKey, globalStream, branch, activePage]);
  const openQualificationSummary = async () => {
    const request = ++summaryRequest.current;
    setSummaryLoading(true); setSummaryError('');
    try {
      const summary = await fetchQualificationSummary(summaryTestKey, globalStream);
      if (request === summaryRequest.current) setQualificationSummary(summary);
    } catch (error) { if (request === summaryRequest.current) setSummaryError(error.message); }
    finally { if (request === summaryRequest.current) setSummaryLoading(false); }
  };

  // Fetch again when asynchronously loaded test options change the effective selection.
  const leaderboardRequestKey = activeLeaderboardKeys.map(k =>
    selectedSubject === 'Total' || selectedSubject === 'Qualification' ? k : `${k}_${selectedSubject}`
  ).join(',');
  useEffect(() => {
    let cancelled = false;
    setCentreBoard([]);
    setCentreBoardError('');
    setCentreBoardLoading(Boolean(leaderboardRequestKey));
    if (!leaderboardRequestKey) return undefined;
    fetchCentreLeaderboard(null, leaderboardRequestKey, globalStream)
      .then(board => {
        if (!cancelled) setCentreBoard(Array.isArray(board) ? board : []);
      })
      .catch(err => {
        if (!cancelled) setCentreBoardError(err.message || 'Unable to load centre rankings.');
      })
      .finally(() => {
        if (!cancelled) setCentreBoardLoading(false);
      });
    return () => { cancelled = true; };
  }, [leaderboardRequestKey, globalStream]);

  const trendCentres = useMemo(() => {
    const available = centersList.filter(c => !c.streams?.length || c.streams.includes(globalStream));
    const byCode = new Map(available.map(c => [c.code, c]));
    centreBoard.forEach(c => byCode.set(c.code, byCode.get(c.code) || c));
    return [...byCode.values()];
  }, [centersList, centreBoard, globalStream]);
  useEffect(() => {
    if (!trendCentres.some(c => c.code === selectedTrendCentre)) {
      setSelectedTrendCentre(trendCentres[0]?.code || '');
    }
  }, [trendCentres, selectedTrendCentre]);

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    const q = searchTerm.toLowerCase();
    return data.profiles.filter((p) => {
      const matchSearch  = !q || (p["STUDENT'S NAME"] || '').toLowerCase().includes(q) || (p.ROLL_KEY || '').toLowerCase().includes(q);
      const matchCat     = filterCategory === 'ALL' || p.CATEGORY   === filterCategory;
      const effStream = filterStream !== 'ALL' ? filterStream : (globalStream !== 'ALL' ? globalStream : 'ALL');
      const matchStream  = effStream === 'ALL' || (p.stream || 'JEE') === effStream;
      const matchSponsor = filterSponsor  === 'ALL' || (p.SPONSOR || (p.centerCode === 'KNP' || p.centerCode === 'GAIL' ? 'GAIL' : (p.centerCode === 'JDH' || p.centerCode === 'OIL_INDIA' ? 'OIL_INDIA' : '—'))) === filterSponsor;
      const matchGender  = filterGender   === 'ALL' || p.GENDER === filterGender;
      const matchState   = filterState    === 'ALL' || p.STATE === filterState;
      return matchSearch && matchCat && matchStream && matchSponsor && matchGender && matchState;
    }).sort((a, b) => (a.ROLL_KEY || '').localeCompare((b.ROLL_KEY || ''), undefined, { numeric: true }));
  }, [data, searchTerm, filterCategory, filterStream, filterSponsor, filterGender, filterState]);

  const filteredRanked = useMemo(() => {
    let list = [...allRanked];
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter(s => (s.name || '').toLowerCase().includes(q) || (s.roll || '').toLowerCase().includes(q));
    }
    list = list.filter(s => {
      const p = profileByRoll.get(s.roll);
      if (!p) return true;
      const matchCat     = filterCategory === 'ALL' || p.CATEGORY   === filterCategory;
      const effStream = filterStream !== 'ALL' ? filterStream : (globalStream !== 'ALL' ? globalStream : 'ALL');
      const matchStream  = effStream === 'ALL' || (p.stream || 'JEE') === effStream;
      const matchSponsor = filterSponsor  === 'ALL' || (p.SPONSOR || (p.centerCode === 'KNP' || p.centerCode === 'GAIL' ? 'GAIL' : (p.centerCode === 'JDH' || p.centerCode === 'OIL_INDIA' ? 'OIL_INDIA' : '—'))) === filterSponsor;
      const matchGender  = filterGender   === 'ALL' || p.GENDER === filterGender;
      const matchState   = filterState    === 'ALL' || p.STATE === filterState;
      return matchCat && matchStream && matchSponsor && matchGender && matchState;
    });
    return list;
  }, [allRanked, searchTerm, filterCategory, filterStream, filterSponsor, filterGender, filterState, profileByRoll]);

  const categories  = useMemo(() => ['ALL', ...[...new Set((data?.profiles || []).map((p) => p.CATEGORY).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)))], [data]);
  const sponsorsList = useMemo(() => ['ALL', ...[...new Set((data?.profiles || []).map((p) => p.SPONSOR || (p.centerCode === 'KNP' || p.centerCode === 'GAIL' ? 'GAIL' : (p.centerCode === 'JDH' || p.centerCode === 'OIL_INDIA' ? 'OIL_INDIA' : '—'))).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)))], [data]);
  const gendersList = useMemo(() => ['ALL', ...[...new Set((data?.profiles || []).map((p) => p.GENDER).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)))], [data]);
  const statesList  = useMemo(() => ['ALL', ...[...new Set((data?.profiles || []).map((p) => p.STATE).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)))], [data]);

  /** Lowest centre-wide subject average(s) from parsed test marks (same rule as overview KPI). */
  const { minSubjectAvg, weakSubjectFromPerformance } = useMemo(() => {
    if (!subjectAvgs.length) return { minSubjectAvg: null, weakSubjectFromPerformance: null };
    
    const streamCfg = getStreamConfig(globalStream);
    
    // Average Marks — filter out non-numeric avgs to prevent NaN crash
    const validAvgs = subjectAvgs.filter((s) => typeof s.avg === 'number' && Number.isFinite(s.avg));
    if (!validAvgs.length) return { minSubjectAvg: null, weakSubjectFromPerformance: null };
    
    const minAvg = Math.min(...validAvgs.map((s) => s.avg));
    const tiedAvg = validAvgs.filter((s) => s.avg === minAvg);
    if (!tiedAvg.length) return { minSubjectAvg: null, weakSubjectFromPerformance: null };
    
    const labelAvg = tiedAvg.length === 1
      ? `${tiedAvg[0].subject} (${minAvg}/${streamCfg.maxBySubject?.[tiedAvg[0].subject] || 100})`
      : `${tiedAvg.map((t) => t.subject).join(', ')} (${minAvg}/${streamCfg.maxBySubject?.[tiedAvg[0].subject] || 100})`;
      
    return { minSubjectAvg: minAvg, weakSubjectFromPerformance: labelAvg };
  }, [subjectAvgs, globalStream]);

  // ── Render states ─────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="fade-in dashboard-page" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, color: 'var(--gray-400)' }}>
          <Loader2 size={36} className="spin" />
          <p style={{ fontWeight: 600 }}>Loading {centreTitle}…</p>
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
    
    let foundProfile = (data?.profiles || []).find((p) => {
      const rk = p.ROLL_KEY != null ? String(p.ROLL_KEY).trim().toLowerCase() : '';
      const rno = p['ROLL NO.'] != null ? String(p['ROLL NO.']).trim().toLowerCase() : '';
      const roll = p.roll != null ? String(p.roll).trim().toLowerCase() : '';
      return rk === target || rno === target || roll === target || p.ROLL_KEY === viewingStudentId;
    });

    if (!foundProfile && profileByRoll) {
      foundProfile = profileByRoll.get(viewingStudentId) || profileByRoll.get(Number(viewingStudentId)) || profileByRoll.get(String(viewingStudentId));
    }

    // Also check the global profile cache (fetched separately when not in center data)
    if (!foundProfile && globalProfileCache) {
      foundProfile = globalProfileCache[viewingStudentId] || globalProfileCache[String(viewingStudentId)];
    }

    // Fallback if backend hasn't supplied the profile yet
    const profile = foundProfile || {
      ROLL_KEY: viewingStudentId,
      "STUDENT'S NAME": "...",
      "ROLL NO.": viewingStudentId,
      "centerCode": selectedCenterCode
    };
    
    const studentTests = data.tests.find((t) => {
      const rk = t.ROLL_KEY != null ? String(t.ROLL_KEY).trim().toLowerCase() : '';
      return rk === target || t.ROLL_KEY === viewingStudentId;
    }) || {};
    
    return (
      <div className="fade-in dashboard-page">
        <div className="page-header">
          <button
            type="button"
            onClick={() => setViewingStudentId(null)}
            className="btn btn-sm"
            style={{ background: 'rgba(255,255,255,.15)', color: '#fff', border: 'none', marginRight: 8, gap: 5 }}
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h1>Student Profile</h1>
            <p>{profile?.["STUDENT'S NAME"] || 'Student'} &middot; {viewingStudentId}</p>
          </div>
        </div>
        <div className="content dashboard-page-body">
          <div className="dashboard-scroll">
            <StudentProfileView profile={profile} studentTests={studentTests} testColumns={data.testColumns} parentStream={globalStream} />
          </div>
        </div>
      </div>
    );
  }

  // ── Section components ────────────────────────────────────────────────────────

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
    <div className="centre-rankings-mobile-fit">
      {/* Empty state when no tests available for this stream */}
      {streamTestOptions.length === 0 && globalStream !== 'ALL' && (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#f8fafc', borderRadius: 12, border: '2px dashed var(--gray-200)', marginBottom: 24 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
          <div style={{ fontWeight: 700, fontSize: 18, color: 'var(--gray-700)', marginBottom: 8 }}>
            No {globalStream}{globalStream === 'JEE' ? (branch === 'ADVANCED' ? ' Advanced' : ' Main') : ''} Test Data Yet
          </div>
          <div style={{ color: 'var(--gray-500)', fontSize: 14 }}>
            {globalStream === 'NEET'
              ? 'Upload an NCT01 (or MMT01/NMT01) marks sheet from the Admin panel to see NEET centre rankings.'
              : 'Upload a JEE marks sheet from the Admin panel to see JEE centre rankings.'}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 800, color: '#2563eb', letterSpacing: '-0.3px', borderBottom: '2px solid #2563eb20', paddingBottom: 4, margin: '0 0 10px 0' }}>
            <Trophy size={18} aria-hidden="true" />Centre Rankings — {selectedLeaderboardTestKeys.length > 1 ? 'Multiple Tests' : (selectedLeaderboardTestKeys[0] || selectedTestKey)}
          </div>
          <div className="centre-qualification-summary" style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>{selectedSubject === 'Qualification' ? (globalStream === 'NEET' ? 'Sorted descending by MBBS rate' : 'Sorted descending by qualification rate') : 'Sorted descending by average score'}</span>
            
            {totalAppeared > 0 && (
              <div className="centre-qualification-totals" style={{ display: 'flex', gap: 10, alignItems: 'center', marginLeft: 0, flexWrap: 'wrap', minWidth: 0 }}>
                <span style={{ fontSize: 14, color: 'var(--gray-600)', fontWeight: 700 }}>{globalStream === 'NEET' ? 'Overall CSRL MBBS:' : 'Overall CSRL Qualification:'}</span>
                <span style={{ fontSize: 16, background: 'var(--gray-100)', padding: '4px 12px', borderRadius: 20, color: 'var(--gray-700)', fontWeight: 700 }}>
                  <strong style={{ color: 'var(--gray-900)' }}>{totalAppeared}</strong> Appeared
                </span>
                {qualPct < 80 ? (
                  <span style={{ fontSize: 16, background: '#fee2e2', color: '#991b1b', padding: '4px 12px', borderRadius: 20, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, whiteSpace: 'nowrap', lineHeight: 1.4 }}>
                    <Flag size={14} color="#cc0000" fill="#cc0000" style={{ flexShrink: 0 }} /> ATTENTION - 
                    <strong style={{ color: '#7f1d1d' }}>{totalQualified}</strong> {globalStream === 'NEET' ? 'MBBS' : 'Qualified'} ({formatOneDecimal(qualPct)}%)
                  </span>
                ) : (
                  <span style={{ fontSize: 16, background: '#fae8ff', color: '#86198f', padding: '4px 12px', borderRadius: 20, fontWeight: 800 }}>
                    <strong style={{ color: '#701a75' }}>{totalQualified}</strong> {globalStream === 'NEET' ? 'MBBS' : 'Qualified'} ({formatOneDecimal(qualPct)}%)
                  </span>
                )}
                <button type="button" className="btn btn-primary" onClick={openQualificationSummary} disabled={summaryLoading || !summaryTestKey} style={{ borderRadius: 12, padding: '10px 14px', whiteSpace: 'nowrap' }}><BarChart3 size={18} />{summaryLoading ? 'Loading…' : 'Download Centre Qualification Summary'}</button><ResultWorkbook stream={globalStream} branch={branch} testKey={summaryTestKey} />
              </div>
            )}
          </div>
          {summaryError && <p role="alert">{summaryError}</p>}
          {qualificationSummary && <QualificationSummaryPopup summary={qualificationSummary} testKey={summaryTestKey} stream={globalStream} onClose={() => setQualificationSummary(null)} />}
        </div>
        <div className="centre-ranking-filters" style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 14, color: 'var(--gray-800)', fontWeight: 700 }}>Test:</span>
            <MultiSelectDropdown 
              options={streamTestOptions} 
              selectedOptions={activeLeaderboardKeys} 
              onChange={setSelectedLeaderboardTestKeys} 
              placeholder={globalStream === 'NEET' && streamTestOptions.length === 0 ? 'No NEET tests yet' : undefined}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--gray-600)' }}>Sort By Subject:</span>
            <select className="input select" value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)} style={{ width: 140, fontSize: 13 }}>
              <option value="Total">Total Average</option>
              {getStreamConfig(globalStream).subjects.map((subj) => (
                <option key={subj} value={subj}>{subj}</option>
              ))}
              <option value="Qualification">{globalStream === 'NEET' ? 'MBBS Rate' : 'Qualification Rate'}</option>
            </select>
          </div>
        </div>
      </div>
      {centreBoardLoading ? <p role="status">Loading centre rankings…</p> : centreBoardError ? <p role="alert">{centreBoardError}</p> : (
      <CentreLeaderboard 
        centreStats={centreBoard} 
        selectedSubject={selectedSubject}
        selTest={selectedLeaderboardTestKeys.length > 1 ? 'Multiple Tests' : selectedLeaderboardTestKeys[0]} 
        onCentreClick={(code) => {
          setSelectedCenterCode(code);
          setActivePage('overview');
        }}
        stream={globalStream}
      />
      )}
      
      <div className="card" style={{ marginTop: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 800, color: '#2563eb', letterSpacing: '-0.3px', borderBottom: '2px solid #2563eb20', paddingBottom: 4, margin: '0 0 10px 0' }}>Centre Performance Trend</h2>
          <select
            className="input select"
            value={selectedTrendCentre}
            onChange={(e) => setSelectedTrendCentre(e.target.value)}
            style={{ width: 200, fontSize: 13 }}
          >
            {trendCentres.map(c => (
              <option key={c.code} value={c.code}>{c.code}</option>
            ))}
          </select>
        </div>
        {trendChartLoading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--gray-500)' }}>Loading trend data...</div>
        ) : trendChartData.length > 0 ? (
          <PerformanceChart isCentre={true} chartData={trendChartData} streamCfg={getStreamConfig(globalStream)} noCard={true} />
        ) : (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--gray-500)' }}>No trend data available for this centre.</div>
        )}
      </div>
      <LowScoreCard testKey={activeLeaderboardKeys.join(',')} stream={globalStream} branch={branch} onViewStudent={setViewingStudentId} />
    </div>
    );
  };

  const OverviewSection = () => {
    const totalStudents = overview?.totalStudents ?? data.profiles.length;
    const weakSubject   = weakSubjectFromPerformance ?? 'N/A';
    const validScores   = allRanked.filter(r => typeof r.marks === 'number');
    const avgScore      = validScores.length
      ? (validScores.reduce((s, r) => s + r.marks, 0) / validScores.length)
      : 0;
    const topScore = topRanked.length && typeof topRanked[0]?.marks === 'number' ? topRanked[0].marks : 0;

    const statCards = [
      { Icon: Users,         value: totalStudents, label: 'Students',     bg: '#f0f5ff', color: '#1a4fa0' },
      { Icon: AlertTriangle, value: weakSubject,   label: 'Weak Sub (Avg)', bg: '#f0f5ff', color: '#1a4fa0' },
      { Icon: BarChart2,     value: formatOneDecimal(avgScore),      label: 'Avg Score',    bg: '#f0f5ff', color: '#1a4fa0' },
      { Icon: TrendingUp,    value: topScore,      label: 'Top Score',    bg: '#f0f5ff', color: '#1a4fa0' },
    ];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
          {statCards.map(({ Icon, value, label, bg, color }) => (
            <div className="stat-card" key={label}
              role={label === 'Students' ? 'button' : undefined}
              tabIndex={label === 'Students' ? 0 : undefined}
              aria-label={label === 'Students' ? 'View student details for the selected centre and test' : undefined}
              onClick={label === 'Students' ? () => setShowTestStudents(true) : undefined}
              onKeyDown={label === 'Students' ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setShowTestStudents(true); } } : undefined}
              style={label === 'Students' ? { cursor: 'pointer' } : undefined}>
              <div className="stat-icon" style={{ background: bg }}>
                <Icon size={20} color={color} aria-hidden="true" />
              </div>
              <div>
                <div className="stat-val" style={{ color }}>{value}</div>
                <div className="stat-lbl">{label}</div>
              </div>
            </div>
          ))}
        </div>

        

        <div style={{ marginBottom: '24px' }}>
          <PerformanceChart isCentre={true} chartData={centreChartData} streamCfg={getStreamConfig(globalStream)} />
          <TestRecordsTable chartData={centreChartData} streamCfg={getStreamConfig(globalStream)} stream={globalStream} isCentre={true} />
        </div>

        <div style={{ marginTop: '24px' }}>
          <CenterOverallWeakTopics centerId={selectedCenterCode} stream={globalStream} />
        </div>
        
        <div style={{ marginTop: '24px' }}>
          <CenterWeakTopics centerId={selectedCenterCode} activeTestKey={selectedTestKey} stream={globalStream} />
        </div>
      </div>
    );
  };

  const RankingsPair = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="card">
        <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <TrendingUp size={14} aria-hidden="true" />
          Top 10 — {selectedTestKey}
        </div>
        <div className="table-wrap">
        <table className="table table-compact">
          <thead>
            <tr>
              <th>#</th><th>Student</th><th>Cat.</th>
              {rankingSubjects.map((s) => {
                const abbr = s === 'Physics' ? 'P' : s === 'Chemistry' ? 'C' : (s === 'Math' || s === 'Mathematics') ? 'M' : s === 'Botany' ? 'Bot' : s === 'Zoology' ? 'Zoo' : s === 'Biology' ? 'B' : s.substring(0, 3);
                return <th key={s} title={s}>{abbr}</th>;
              })}
              <th>Total</th>
              {streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== selectedTestKey).map(t => <th key={t} style={{fontSize: 10}} title={t + ' Rank'}>{t} Rank</th>)}
            </tr>
          </thead>
          <tbody>
            {topRanked.map((s) => {
              const testDoc = data?.tests?.find(t => t.ROLL_KEY === s.roll) || {};
              const rankColor = s.rank === 1 ? '#d97706' : s.rank === 2 ? '#6b7280' : s.rank === 3 ? '#c2410c' : 'inherit';
              const profile = profileByRoll.get(s.roll);
              const photoUrl = profile?.['STUDENT PHOTO URL'] ? resolveStudentPhotoUrl(profile['STUDENT PHOTO URL'], 'fallback') : null;
              return (
                <tr key={s.roll} style={{ cursor: 'pointer' }} onClick={() => setViewingStudentId(s.roll)}>
                  <td><span style={{ fontWeight: 800, color: rankColor }}>{s.rank}</span></td>
                  <td>
                    <div className="student-row">
                      {photoUrl ? (
                        <img src={photoUrl} alt="Avatar" className="avatar" style={{width: 32, height: 32, fontSize: 12, objectFit: 'cover'}} />
                      ) : (
                        <div className="avatar" style={{width: 32, height: 32, fontSize: 12}}>{getInitials(s.name)}</div>
                      )}
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 12 }}>{s.name}</div>
                        <div style={{ fontSize: 10, color: 'var(--gray-400)' }}>{s.roll}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span style={{ fontSize: 10, padding: '2px 5px', borderRadius: 4, background: '#f5f5f5', color: '#666', fontWeight: 600 }}>{profile?.CATEGORY || '—'}</span>
                  </td>
                  {rankingSubjectCols.map((col, idx) => {
                    const raw = testDoc[col];
                    const val = (raw === undefined || raw === null || raw === '') ? '—' : raw;
                    return (
                      <td key={col} style={{ color: val === '—' ? 'var(--gray-200)' : 'inherit' }}>
                        {val}
                      </td>
                    );
                  })}
                  <td><strong style={{ color: '#1a4fa0' }}>{s.marks}</strong></td>
                  {streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== selectedTestKey).map(t => <td key={t} style={{ color: 'var(--gray-400)', fontSize: 11, textAlign: 'center' }}>{s.fmtRanks?.[t] || 'Absent'}</td>)}
                </tr>
              );
            })}
            {!topRanked.length && (
              <tr><td colSpan={rankingSubjects.length + 3 + streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== selectedTestKey).length} style={{ textAlign: 'center', color: 'var(--gray-400)', padding: 20 }}>No data for {selectedTestKey}</td></tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

        <div className="card">
        <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <AlertTriangle size={14} color="var(--red)" aria-hidden="true" />
          Bottom 10 — {selectedTestKey}
        </div>
        <div className="table-wrap">
        <table className="table table-compact">
          <thead>
            <tr>
              <th>Rank</th><th>Student</th><th>Cat.</th>
              {rankingSubjects.map((s) => {
                const abbr = s === 'Physics' ? 'P' : s === 'Chemistry' ? 'C' : (s === 'Math' || s === 'Mathematics') ? 'M' : s === 'Botany' ? 'Bot' : s === 'Zoology' ? 'Zoo' : s === 'Biology' ? 'B' : s.substring(0, 3);
                return <th key={s} title={s}>{abbr}</th>;
              })}
              <th>Total</th>
              {streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== selectedTestKey).map(t => <th key={t} style={{fontSize: 10}} title={t + ' Rank'}>{t} Rank</th>)}
            </tr>
          </thead>
          <tbody>
            {bottomRanked.map((s) => {
              const testDoc = data?.tests?.find(t => t.ROLL_KEY === s.roll) || {};
              const profile = profileByRoll.get(s.roll);
              const photoUrl = profile?.['STUDENT PHOTO URL'] ? resolveStudentPhotoUrl(profile['STUDENT PHOTO URL'], 'fallback') : null;
              return (
              <tr key={s.roll} style={{ cursor: 'pointer' }} onClick={() => setViewingStudentId(s.roll)}>
                <td style={{ color: 'var(--red)', fontWeight: 700 }}>#{s.rank}</td>
                <td>
                  <div className="student-row">
                    {photoUrl ? (
                      <img src={photoUrl} alt="Avatar" className="avatar" style={{width: 32, height: 32, fontSize: 12, objectFit: 'cover'}} />
                    ) : (
                      <div className="avatar" style={{ background: '#fdecea', color: 'var(--red)', width: 32, height: 32, fontSize: 12 }}>{getInitials(s.name)}</div>
                    )}
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 12 }}>{s.name}</div>
                      <div style={{ fontSize: 10, color: 'var(--gray-400)' }}>{s.roll}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <span style={{ fontSize: 10, padding: '2px 5px', borderRadius: 4, background: '#fdecea', color: 'var(--red)', fontWeight: 600 }}>{profile?.CATEGORY || '—'}</span>
                </td>
                {rankingSubjectCols.map((col, idx) => {
                  const raw = testDoc[col];
                  const val = (raw === undefined || raw === null || raw === '') ? '—' : raw;
                  return (
                    <td key={col} style={{ color: val === '—' ? 'var(--gray-200)' : 'inherit' }}>
                      {val}
                    </td>
                  );
                })}
                  <td><strong style={{ color: 'var(--red)' }}>{s.marks}</strong></td>
                  {streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== selectedTestKey).map(t => <td key={t} style={{ color: 'var(--gray-400)', fontSize: 11, textAlign: 'center' }}>{s.fmtRanks?.[t] || 'Absent'}</td>)}
              </tr>
            )})}
            {!bottomRanked.length && (
              <tr><td colSpan={rankingSubjects.length + 3 + streamTestOptions.filter(o => String(o) !== 'ALL_FMT' && String(o) !== selectedTestKey).length} style={{ textAlign: 'center', color: 'var(--gray-400)', padding: 20 }}>No data</td></tr>
            )}
          </tbody>
        </table>
        </div>
      </div>
      </div>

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

  const handleBulkExportPDF = async () => {
    if (!filteredStudents.length) return;
    setIsExportingBulk(true);
    setBulkExportProgress(`Preparing...`);
    
    setTimeout(async () => {
      try {
        const dataMap = {};
        let fetched = 0;
        for (let i = 0; i < filteredStudents.length; i += 5) {
          const chunk = filteredStudents.slice(i, i + 5);
          await Promise.all(chunk.map(async (student) => {
            const roll = student.ROLL_KEY;
            const [chartRes, topicsRes] = await Promise.all([
               fetchStudentChart(null, roll, null).catch(() => null),
               getStudentOverallWeakTopics(roll).catch(() => null)
            ]);
            dataMap[roll] = {
               chart: chartRes || null,
               topics: topicsRes?.data || null
            };
            fetched++;
          }));
          setBulkExportProgress(`Fetched ${fetched} / ${filteredStudents.length}`);
        }
        
        setPrefetchedData(dataMap);
        setBulkExportProgress(`Generating layout...`);
        
        // Wait for React to render the newly fetched data
        await new Promise(r => setTimeout(r, 1000));
        
        // Using static imports to avoid dynamic import interop issues
        let pdf = null;
        let count = 0;
        
        for (const student of filteredStudents) {
          count++;
          setBulkExportProgress(`Exporting ${count} of ${filteredStudents.length}...`);
          const rollKey = student.ROLL_KEY;
          const page = document.getElementById(`pdf-report-content-${rollKey}`);
          
          if (!page) {
             console.warn('Could not find element for', rollKey);
             continue;
          }
          
          // We capture the page exactly where it is rendered by React.
          // By NOT moving it to document.body, we preserve the Recharts SVG DOM.
          await new Promise(r => setTimeout(r, 100));

          const canvas = await html2canvas(page, { 
            scale: 2, 
            useCORS: true,
            windowHeight: page.scrollHeight,
            height: page.scrollHeight,
            windowWidth: 800,
            width: 800
          });

          if (canvas.width === 0 || canvas.height === 0) {
            throw new Error(`Canvas is 0x0 for student ${rollKey}. Element might be hidden.`);
          }
          const imgData = canvas.toDataURL('image/jpeg', 1.0);
          const pdfWidth = 210;
          const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
          
          if (!pdf) {
            pdf = new jsPDF('p', 'mm', [pdfWidth, Math.max(297, pdfHeight)]);
          } else {
            pdf.addPage([pdfWidth, Math.max(297, pdfHeight)], 'p');
          }
          
          pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
        }
        
        setBulkExportProgress(`Saving PDF...`);
        if (pdf) {
          pdf.save(`${selectedCenterCode}_All_Students_Report.pdf`);
        }
      } catch (err) {
        console.error('Failed bulk export', err);
        alert('Export failed: ' + (err.message || err.toString()));
      } finally {
        setIsExportingBulk(false);
      }
    }, 1500);
  };

  const StudentsSection = () => (
    <div className="card">
      <div className="section-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Users size={14} aria-hidden="true" />
          All Students ({filteredStudents.length})
        </div>
        <div>
          <button 
            className="btn btn-outline btn-sm" 
            onClick={handleBulkExportPDF} 
            disabled={isExportingBulk || filteredStudents.length === 0}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            {isExportingBulk ? <Loader2 size={13} className="spin" /> : <Download size={13} />}
            {isExportingBulk ? bulkExportProgress : 'Export All to PDF'}
          </button>
        </div>
      </div>
      
      {isExportingBulk && (
        <div style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', zIndex: -10000 }}>
          {filteredStudents.map(student => (
            <StudentProfileView 
              key={student.ROLL_KEY}
              profile={student} 
              studentTests={data.tests.find(t => t.ROLL_KEY === student.ROLL_KEY) || {}} 
              testColumns={data.testColumns} 
              isHiddenForBulk={true}
              prefetchedChart={prefetchedData[student.ROLL_KEY]?.chart || null}
              prefetchedWeakTopics={prefetchedData[student.ROLL_KEY]?.topics || null}
            />
          ))}
        </div>
      )}

        <div className="search-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>

          <select className="input select" value={filterSponsor} onChange={(e) => setFilterSponsor(e.target.value)} style={{ flex: '1 1 120px' }}>
            <option value="ALL">All Sponsors</option>
            {sponsorsList.filter((s) => s !== 'ALL' && s !== '—').map((s) => <option key={s} value={s}>{s}</option>)}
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
          <tr><th>Roll</th><th>Name</th><th>Stream</th><th>Category</th><th>Mobile</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {filteredStudents.map((s) => {
            const photoUrl = s['STUDENT PHOTO URL'] ? resolveStudentPhotoUrl(s['STUDENT PHOTO URL'], 'fallback') : null;
            return (
            <tr key={s.ROLL_KEY} style={{ cursor: 'pointer' }} onClick={() => setViewingStudentId(s.ROLL_KEY)}>
              <td><strong style={{ color: '#1a4fa0' }}>{s.ROLL_KEY}</strong></td>
              <td>
                <div className="student-row">
                  {photoUrl ? (
                    <img src={photoUrl} alt="Avatar" className="avatar" style={{width: 32, height: 32, fontSize: 12, objectFit: 'cover'}} />
                  ) : (
                    <div className="avatar" style={{width: 32, height: 32, fontSize: 12}}>{getInitials(s["STUDENT'S NAME"])}</div>
                  )}
                  <strong>{s["STUDENT'S NAME"]}</strong>
                </div>
              </td>
              <td>
                <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 3, background: s.stream === 'NEET' ? '#e6f5ed' : '#e8f0fc', color: s.stream === 'NEET' ? '#1a6e3b' : '#1a4fa0', fontWeight: 600 }}>
                  {s.stream || 'JEE'}
                </span>
              </td>
              <td><span className={`badge badge-${(s.CATEGORY || 'general').toLowerCase()}`}>{s.CATEGORY || 'General'}</span></td>
              <td style={{ fontSize: 13, color: 'var(--gray-600)' }}>{s['Mobile No.'] || '—'}</td>
              <td>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  aria-label="View student profile"
                  onClick={() => setViewingStudentId(s.ROLL_KEY)}
                >
                  <Eye size={13} />
                </button>
              </td>
            </tr>
          )})}
          {!filteredStudents.length && (
            <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--gray-400)' }}>No students found.</td></tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  );

  // ── Main render ────────────────────────────────────────────────────────────────

  return (
    <div className={adminViewCenterCode ? "" : "fade-in dashboard-page"}>
      <style>{`
        @media (max-width: 900px) {
          .centre-rankings-mobile-fit { min-width: 0; width: 100%; }
          .centre-qualification-summary {
            flex-direction: column; align-items: flex-start !important;
          }
          .centre-qualification-totals {
            flex-wrap: wrap; margin-left: 0 !important; max-width: 100%;
          }
          .centre-qualification-totals > span:first-child { flex-basis: 100%; }
          .centre-qualification-totals > span {
            max-width: 100%; white-space: normal; overflow-wrap: anywhere;
          }
          .centre-qualification-totals > span[style] { flex-wrap: wrap; }
          .centre-ranking-filters {
            flex-direction: column; align-items: stretch !important; width: 100%;
          }
          .centre-ranking-filters > div {
            flex-wrap: wrap; min-width: 0; max-width: 100%;
          }
          .centre-ranking-filters select { max-width: 100%; }
          .dashboard-page:has(.centre-rankings-mobile-fit) > .page-header > div:has(h1) {
            width: 100%; min-width: 0; flex-wrap: wrap;
          }
          .dashboard-page:has(.centre-rankings-mobile-fit) > .page-header > div:has(h1) > div:first-child {
            flex-basis: 100%;
          }
          .dashboard-page:has(.centre-rankings-mobile-fit) > .page-header h1 { word-break: normal; }
          .dashboard-page:has(.centre-rankings-mobile-fit) > .page-header > div:has(h1) > div {
            flex-wrap: wrap; max-width: 100%;
          }
        }
      `}</style>
      {!adminViewCenterCode && (
        <div className="page-header">
          <div style={{ padding: 8, borderRadius: 10, background: 'rgba(255,255,255,.9)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44 }}>
            {CENTERS[selectedCenterCode]?.logo ? (
              <img src={CENTERS[selectedCenterCode].logo} alt={centreTitle} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
            ) : (
              <Building2 size={24} color="var(--csrl-blue)" aria-hidden="true" />
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div>
              <h1>{TABS.find(t => t.key === activePage)?.label || (activePage === 'overview' ? 'Overview' : 'CSRL Dashboard')}</h1>
            </div>
            {activePage !== 'traineefaculty' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)', fontWeight: 600, whiteSpace: 'nowrap' }}>Stream:</span>
                <select
                  value={globalStream}
                  onChange={(e) => setGlobalStream(e.target.value)}
                  style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: 8, padding: '5px 10px', fontSize: 13, fontWeight: 700, cursor: 'pointer', outline: 'none' }}
                >
                  <option value="JEE" style={{ color: '#333', background: '#fff' }}>JEE</option>
                  <option value="NEET" style={{ color: '#333', background: '#fff' }}>NEET</option>
                </select>
                <BranchSelector light />
              </div>
            )}
          </div>
          <div className="page-header-toolbar" style={{ marginLeft: 'auto', display: ['leaderboard', 'traineefaculty'].includes(activePage) ? 'none' : 'flex', gap: 12 }}>
            <select
              className="input select"
              value={selectedCenterCode}
              onChange={(e) => setSelectedCenterCode(e.target.value)}
              style={{ background: 'rgba(255,255,255,.15)', color: '#fff', borderColor: 'rgba(255,255,255,.3)', width: 220 }}
            >
              {centersList
                .filter((c) => !c.streams || c.streams.length === 0 || c.streams.includes(globalStream))
                .map((c) => {
                const label = c.name;
                return (
                  <option key={c.code} value={c.code} style={{ color: '#000' }}>
                    {label}
                  </option>
                );
              })}
            </select>
            <select
              className="input select"
              value={selectedTestKey}
              onChange={(e) => setSelectedTestKey(e.target.value)}
              style={{ background: 'rgba(255,255,255,.15)', color: '#fff', borderColor: 'rgba(255,255,255,.3)', width: 200 }}
            >
              {rankingTestColumns.map((t) => <option key={t} value={t} style={{ color: '#333' }}>{t === 'ALL_FMT' ? 'All FMT Average' : t}</option>)}
            </select>
          </div>
        </div>
      )}

      {adminViewCenterCode && (
        <div style={{ marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid var(--gray-200)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ padding: 8, borderRadius: 10, background: 'var(--csrl-blue-light)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44 }}>
            {CENTERS[selectedCenterCode]?.logo ? (
              <img src={CENTERS[selectedCenterCode].logo} alt={centreTitle} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
            ) : (
              <Building2 size={24} color="var(--csrl-blue)" aria-hidden="true" />
            )}
          </div>
          <div>
            <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--gray-900)', margin: 0 }}>{centreTitle}</h2>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--gray-500)' }}>{data.profiles.length} students enrolled</p>
          </div>
        </div>
      )}

      <div className={adminViewCenterCode ? "" : "content dashboard-page-body"}>
        {!adminViewCenterCode && (
          <div style={{ marginBottom: 14, flexShrink: 0, display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto' }}>
            {activePage !== 'leaderboard' && (
              <button
                type="button"
                onClick={handleBack}
              title="Go to previous tab"
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '8px 14px', borderRadius: 8,
                background: 'var(--gray-100)', color: 'var(--gray-700)',
                border: 'none', fontWeight: 700, fontSize: 13, cursor: 'pointer',
                flexShrink: 0
              }}
            >
              <ArrowLeft size={16} /> Back
              </button>
            )}
            <div className="tab-bar" style={{ flex: 1 }}>
              {TABS.map(({ key, Icon, label }) => (
                <button
                  key={key}
                  type="button"
                  className={`tab${activePage === key ? ' active' : ''}`}
                  onClick={() => setActivePage(key)}
                >
                  <Icon size={13} aria-hidden="true" />
                  {label}
                </button>
              ))}
              {auth?.role === 'CENTRE' && (
                <a
                  className="tab"
                  href="https://docs.google.com/forms/d/1SP6S7NqHwHh-GTmzFBPXRqXY93qPyXvBmiLDNaLIwJ4/viewform"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none', whiteSpace: 'nowrap' }}
                  aria-label="EMBIBE Feedback (opens in a new tab)"
                >
                  EMBIBE Feedback ↗
                </a>
              )}
            </div>
          </div>
        )}

        <div className={adminViewCenterCode ? "" : "dashboard-scroll"}>
          {activePage === 'leaderboard' && LeaderboardSection()}
          {activePage === 'overview' && (showTestStudents ? <CentreTestStudentDetails centre={selectedCenterCode} testKey={selectedTestKey} stream={globalStream} branch={branch} profiles={data?.profiles || []} testColumns={data?.testColumns || []} onBack={() => setShowTestStudents(false)} /> : OverviewSection())}
          {activePage === 'topbottom'  && <RankingsPair />}
          {activePage === 'students'   && StudentsSection()}
          {activePage === 'pastyear'   && <PastYearDataTab isAdmin={false} />}
          {activePage === 'traineefaculty' && <FacultyTestDashboard isAdmin={false} />}
        </div>
      </div>
    </div>
  );
}


