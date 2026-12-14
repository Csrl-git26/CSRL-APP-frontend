import { facultyAbsences } from '../services/facultyAbsences';
import FacultyAbsenceList from './FacultyAbsenceList';
import AddTraineeFaculty from './AddTraineeFaculty';
import { createPortal } from 'react-dom';
import FacultyManagementCharts from './FacultyManagementCharts';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx/xlsx.mjs';
import { ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend } from 'recharts';
import { parseFacultyRows } from '../services/facultyImport';
const API = 'https://csrl-app-backed-1.onrender.com/api/faculty-tests';
async function request(path = '', body) {
  const response = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type':'application/json', Authorization: `Bearer ${localStorage.getItem('csrl_token') || ''}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Trainee Faculty request failed.'); return data;
}
const show = v => v === null || v === undefined ? '—' : Number.isFinite(v) ? Math.round(v * 100) / 100 : v;

const facultyTestOrder = ['CMT01','CAT01','CMT02','RMT01','CAT02','CMT03','RMT02','CAT03','CMT04','FMT01','FMT02','FMT03','FMT04','CMT05','CAT04','CMT06','FMT05','FMT06','FMT07','FMT08','PAT01','PAT02','FAT01','FAT02','FAT03','FAT04'];
const testOrder = value => {
  const index = facultyTestOrder.indexOf(String(value).toUpperCase().replace(/[^A-Z0-9]/g,''));
  return index < 0 ? facultyTestOrder.length : index;
};
const compareFacultyTests = (a,b) => a.year.localeCompare(b.year,undefined,{numeric:true}) || testOrder(a.test)-testOrder(b.test) || (a.date && b.date ? a.date.localeCompare(b.date) : 0) || a.test.localeCompare(b.test,undefined,{numeric:true});

// First result creation records when a test was introduced; later corrections keep its position.
const newestFacultyTests = records => {
  const uploads = new Map();
  for (const row of records) {
    const key = JSON.stringify([row.year,row.test]);
    const created = Date.parse(row.createdAt || '');
    const item = uploads.get(key) || {year:row.year,test:row.test,uploaded:Infinity};
    if (Number.isFinite(created)) item.uploaded = Math.min(item.uploaded,created);
    uploads.set(key,item);
  }
  return [...uploads.values()].sort((a,b) =>
    b.year.localeCompare(a.year,undefined,{numeric:true}) ||
    ((Number.isFinite(b.uploaded) ? b.uploaded : 0) - (Number.isFinite(a.uploaded) ? a.uploaded : 0)) ||
    testOrder(b.test)-testOrder(a.test) ||
    b.test.localeCompare(a.test,undefined,{numeric:true}));
};

function individualTestRows(history, rows, profiles, year, centre, email) {
  const norm = value => String(value || '').trim().toUpperCase();
  const key = r => JSON.stringify([r.year,norm(r.test).replace(/[^A-Z0-9]/g,''),norm(r.subject)]);
  const entries = new Map(history.map(r => [key(r),r]));
  const tests = newestFacultyTests(rows.filter(r => year === 'ALL' || r.year === year));
  for (const {year:academicYear,test} of tests) {
    const absent = facultyAbsences(rows,profiles,academicYear,test,centre) || [];
    for (const person of absent) {
      if (norm(person.email) !== norm(email)) continue;
      const row = {year:academicYear,test,subject:person.subject,status:'ABSENT',
        label:year === 'ALL' ? test+' / '+academicYear : test};
      const existing = entries.get(key(row));
      if (existing && (['LEAVE','MEDICAL LEAVE'].includes(existing.status) ||
        (existing.status === 'APPEARED' && [existing.marks,existing.attempted,existing.correct].some(Number.isFinite)))) continue;
      entries.set(key(row),row);
    }
  }
  return [...entries.values()].sort(compareFacultyTests);
}

async function saveIndividualReport(chart, history, centres, year, testRows) {
  const svg = chart?.querySelector('.recharts-cartesian-grid')?.ownerSVGElement;
  if (!svg || !svg.clientWidth || !svg.clientHeight) throw new Error('Chart not ready');
  // Copy the entire plot, including the portion outside the horizontal scroll area.
  const copy = svg.cloneNode(true);
  copy.setAttribute('width', svg.clientWidth);
  copy.setAttribute('height', svg.clientHeight);
  copy.style.cssText = 'font-family:Arial,sans-serif';
  const image = new Image();
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], {type:'image/svg+xml'}));
  try {
    image.src = url;
    await image.decode();
  } finally { URL.revokeObjectURL(url); }
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(6000, image.width*2);
  canvas.height = image.height*2;
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);

  const { jsPDF } = await import('jspdf');
  const pageHeight = Math.max(820, 546 + testRows.length*19);
  const pdf = new jsPDF({orientation:pageHeight > 842 ? 'portrait' : 'landscape',unit:'pt',format:[842,pageHeight],compress:true});
  const last = history[history.length-1];
  const marks = history.map(r=>r.marks).filter(Number.isFinite);
  const text = (value,x,y,size,color,width) => {
    const str = String(value ?? '-');
    pdf.setFontSize(size);
    pdf.setFontSize(size*Math.min(1,width/(pdf.getTextWidth(str)||1)));
    pdf.setTextColor(color).text(str,x,y);
  };
  pdf.setFont('helvetica','bold');
  pdf.setFillColor('#103568').rect(0,0,842,88,'F');
  text('CSRL   /   TRAINEE FACULTY PERFORMANCE',32,28,11,'#cee4ff',570);
  text(year === 'ALL' ? 'All academic years' : year,672,28,12,'#ffffff',140);
  text(last.name,32,66,24,'#ffffff',775);
  text([[...new Set(history.map(r=>r.subject).filter(Boolean))].join(', '),centres].filter(Boolean).join('   /   '),32,112,12,'#334e70',775);
  [['Tests recorded',history.length],['Best marks',marks.length ? show(Math.max(...marks)) : '-'],['Latest marks',last.marks == null ? '-' : show(last.marks)]].forEach(([title,value],i)=>{
    const x = 30+i*264;
    pdf.setFillColor('#eff6ff').roundedRect(x,128,252,60,8,8,'F');
    text(title,x+15,149,11,'#476281',220);
    text(value,x+15,176,20,'#1d4ed8',220);
  });
  const w = Math.min(790,244*image.width/image.height);
  pdf.addImage(canvas,'PNG',(842-w)/2,201,w,244);
  const legend = [['Marks','#2563eb'],['Accuracy %','#10b981']];
  if (history.some(r=>r.percent!==null)) legend.push(['Marks %','#8b5cf6']);
  legend.forEach(([title,color],i)=>{
    const x=421-legend.length*57+i*114+17;
    pdf.setFillColor(color).circle(x,453,4,'F');
    text(title,x+10,457,11,color,100);
  });
  text('Test-wise performance',30,486,14,'#103568',780);
  const columns = ['Test','Marks / Max','Attempted','Correct','Accuracy','Marks %','Result'];
  const positions = [39,185,305,402,486,580,674,812];
  pdf.setFillColor('#103568').rect(30,498,782,25,'F');
  columns.forEach((v,i)=>text(v,positions[i],515,11,'#ffffff',positions[i+1]-10-positions[i]));
  const pct = v => Number.isFinite(v) ? v.toFixed(1)+'%' : '-';
  const height = Math.min(31,(pageHeight-545)/testRows.length);
  const absences = testRows.filter(r=>['ABSENT','MISSING'].includes(r.status));
  if (absences.length) text('Absent ('+absences.length+'): '+absences.map(r=>r.label).join(', '),232,486,11,'#ad4509',575);
  testRows.forEach((r,index)=>{
    const top = 523+height*index;
    pdf.setFillColor(index%2 ? '#ffffff' : '#eff6ff').rect(30,top,782,height,'F');
    const appeared = r.status === 'APPEARED';
    const status = appeared ? r.qualification || 'Appeared' : ['LEAVE','MEDICAL LEAVE'].includes(r.status) ? r.status : 'Absent';
    const values = [r.label,appeared ? (r.marks ?? '-')+' / '+(r.maxMarks ?? '-') : '-',
      appeared ? r.attempted : '-',appeared ? r.correct : '-',pct(r.accuracy),pct(r.percent),status];
    values.forEach((v,i)=>{
      pdf.setFont('helvetica',i===0 || i===6 ? 'bold' : 'normal');
      text(v,positions[i],top+height/2+4,11,i===6 && (!appeared || status==='NOT QUALIFIED') ? '#ad4509' : '#103568',positions[i+1]-positions[i]-10);
    });
  });
  pdf.save('Trainee-Faculty-'+last.name.replace(/[^a-z0-9_-]+/gi,'-')+'-'+year+'.pdf');
}

async function downloadFacultyPerformance(rows, profiles, year, centre) {
  const scoped = rows.filter(r => year === 'ALL' || r.year === year);
  const tests = newestFacultyTests(scoped).map(item => {
    const results = scoped.filter(r => r.year === item.year && r.test === item.test &&
      (centre === 'ALL' || r.centres.includes(centre)));
    const appeared = results.filter(r => r.status === 'APPEARED' &&
      [r.marks,r.attempted,r.correct].some(Number.isFinite)).sort((a,b) => a.name.localeCompare(b.name));
    const leave = results.filter(r => ['LEAVE','MEDICAL LEAVE'].includes(r.status));
    const absent = facultyAbsences(scoped, profiles, item.year, item.test, centre) || [];
    return {...item, appeared, leave, absent};
  }).filter(t => t.appeared.length + t.leave.length + t.absent.length);
  if (!tests.length) throw new Error('No trainee faculty data for this year and centre.');

  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({orientation:'landscape',unit:'pt',format:'a4',compress:true});
  const navy = '#103568', blue = '#215fd6', teal = '#008576', muted = '#476281';
  const label = (value,x,y,size=10,color=navy,bold=false) => {
    doc.setFont('helvetica',bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
    doc.text(String(value ?? '-'),x,y);
  };
  const box = (x,y,w,h,color) => doc.setFillColor(color).rect(x,y,w,h,'F');
  const score = r => r.maxMarks > 0 && Number.isFinite(r.marks) ? 100*r.marks/r.maxMarks : null;
  const mean = values => {
    const nums = values.filter(Number.isFinite);
    return nums.length ? nums.reduce((a,b)=>a+b,0)/nums.length : null;
  };
  const bar = (value,x,y,width,color) => {
    if (!Number.isFinite(value)) return label('-',x,y);
    box(x,y-8,width,8,'#e1eaf5');
    if (value > 0) box(x,y-8,width*Math.min(value,100)/100,8,color);
    label(value.toFixed(1)+'%',x+width+7,y,9,color,true);
  };
  let page = 0, y;
  function header(title,subtitle,columns) {
    if (page++) doc.addPage();
    box(0,0,842,78,navy);
    label('CSRL    /    TRAINEE FACULTY                                       '+(centre === 'ALL' ? 'All centres' : centre),30,24,10,'#c8dfff',true);
    label(title,30,57,21,'#ffffff',true);
    label(subtitle,30,100,11,muted);
    box(28,114,786,27,'#e6effb');
    for (const [name,x] of columns) label(name,x,131,9,navy,true);
    label('CSRL   /   All tests performance',30,576,9,muted);
    label('Page '+page,763,576,9,muted);
    y = 141;
  }
  const summary = () => header('All tests performance', 'Average score and accuracy use available appeared results only. Tests are listed newest first.',
    [['Year',34],['Test',110],['Appeared',202],['Absent',266],['Leave',320],['Qualified',370],['Mean score',440],['Mean accuracy',634]]);
  summary();
  for (const t of tests) {
    if (y+32 > 555) summary();
    const qualified = t.appeared.filter(r=>r.qualification === 'QUALIFIED').length;
    [t.year,t.test,t.appeared.length,t.absent.length,t.leave.length,qualified].forEach((v,i)=>
      label(v,[34,110,202,266,320,370][i],y+20,10,navy,i===1));
    bar(mean(t.appeared.map(score)),440,y+20,119,blue);
    bar(mean(t.appeared.map(r=>r.accuracy)),634,y+20,119,teal);
    y+=32;
    box(28,y-1,786,0.6,'#dae5f1');
  }
  for (const t of tests) {
    const detail = () => header(t.test+'   /   '+t.year,
      'Appeared: '+t.appeared.length+'      Absent: '+t.absent.length+'      Leave: '+t.leave.length,
      [['Trainee faculty',34],['Subject',191],['Centre',284],['Marks / Max',354],['Att.',431],['Correct',465],['Score',514],['Accuracy',620],['Status',727]]);
    detail();
    for (const r of [...t.appeared,...t.leave,...t.absent]) {
      const present = r.status === 'APPEARED';
      const status = present ? (r.qualification || 'Appeared') : r.status.startsWith('Absent') ? 'Absent' : r.status;
      doc.setFont('helvetica','normal').setFontSize(9);
      const cells = [r.name,r.subject,r.centres.join(', '),status].map((v,i) =>
        doc.splitTextToSize(v || '-',[150,88,64,80][i]));
      const height = Math.max(30,14+11*Math.max(...cells.map(c=>c.length)));
      if (y+height > 555) detail();
      const baseline = y+16;
      cells.forEach((lines,i) => lines.forEach((line,j) =>
        label(line,[34,191,284,727][i],baseline+11*j,9,i===3 && !present ? '#ac4609' : navy)));
      if (present) {
        label((r.marks ?? '-')+' / '+(r.maxMarks ?? '-'),354,baseline,9);
        label(r.attempted,431,baseline,9);
        label(r.correct,465,baseline,9);
        bar(score(r),514,baseline,51,blue);
        bar(r.accuracy,620,baseline,51,teal);
      }
      y+=height;
      box(28,y-1,786,0.6,'#dae5f1');
    }
  }
  doc.save(`Trainee-Faculty-All-Tests-${year}-${centre.replace(/[^a-z0-9_-]/gi,'_')}.pdf`);
}

// Marks-only uploads may omit profile details; use the latest populated value in this faculty's filtered history.
const latestProfileValue = (history, key) => {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const value = history[i][key];
    if (value !== null && value !== undefined && String(value).trim() !== '') return value;
  }
  return '';
};

export default function FacultyTestDashboard({ isAdmin = false, uploadOnly = false }) {
  const [profiles,setProfiles] = useState([]);
  const [rows,setRows] = useState([]), [loading,setLoading] = useState(true), [error,setError] = useState('');
  const [year,setYear] = useState('ALL'), [test,setTest] = useState('ALL'), [centre,setCentre] = useState('ALL'), [faculty,setFaculty] = useState('');
  const [importYear,setImportYear] = useState('2026-27'), [preview,setPreview] = useState(null), [busy,setBusy] = useState(false), [notice,setNotice] = useState('');
  const [deleteYear,setDeleteYear] = useState(''), [deleteTest,setDeleteTest] = useState(''), [deleteConfirmation,setDeleteConfirmation] = useState('');
  const [deleteAllConfirmation,setDeleteAllConfirmation] = useState('');
  const [uploadMode,setUploadMode] = useState('workbook');
  const [newTestName,setNewTestName] = useState('');
  const normalizeTestName = value => String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const newTestExists = rows.some(row => row.year === importYear.trim() && normalizeTestName(row.test) === normalizeTestName(newTestName));
  const chartRef = useRef(null);
  const [savingReport,setSavingReport] = useState(false);
  const [detailsOpen,setDetailsOpen] = useState(false);
  const detailsRef = useRef(null);
  const openFacultyDetails = email => { setFaculty(email); setDetailsOpen(true); };
  useEffect(() => {
    const dialog = detailsRef.current;
    if (!detailsOpen || !dialog || uploadOnly) return;
    const previousOverflow = document.body.style.overflow;
    const position = () => {
      const bounds = document.querySelector('.dashboard-page-body')?.getBoundingClientRect();
      const left = Math.max(0,bounds?.left || 0), top = Math.max(0,bounds?.top || 0);
      const width = Math.max(0,Math.min(window.innerWidth,bounds?.right || window.innerWidth)-left);
      const height = Math.max(0,Math.min(window.innerHeight,bounds?.bottom || window.innerHeight)-top);
      dialog.style.left = `${left+width/2}px`; dialog.style.top = `${top+height/2}px`;
      dialog.style.width = `${Math.min(1150,Math.max(0,width-32))}px`;
      dialog.style.maxHeight = `${Math.max(0,height-32)}px`;
    };
    position(); dialog.showModal(); document.body.style.overflow = 'hidden';
    window.addEventListener('resize',position);
    return () => { window.removeEventListener('resize',position); dialog.close(); document.body.style.overflow = previousOverflow; };
  }, [detailsOpen,uploadOnly]);
  const removeAll = async () => {
    if (!isAdmin || !uploadOnly || busy || loading || error || !rows.length || deleteAllConfirmation !== 'DELETE ALL') return;
    if (!window.confirm(`Permanently delete all ${rows.length} loaded trainee faculty records across every year, test and centre?`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await request('/delete-all', {ids: rows.map(r=>r._id), confirmation: deleteAllConfirmation});
      setNotice(`${result.deletedCount} trainee faculty records deleted. You can now upload the updated workbook.`);
      setDeleteAllConfirmation(''); setDeleteTest(''); setDeleteConfirmation(''); setPreview(null); setRows([]);
      await load();
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  };
  const deleteRows = rows.filter(r => r.year === deleteYear && r.test === deleteTest);
  const deleteTests = [...new Set(rows.filter(r => r.year === deleteYear).map(r => r.test))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const removeTest = async () => {
    if (!isAdmin || !uploadOnly || busy || loading || !deleteRows.length || deleteConfirmation !== 'DELETE') return;
    if (!window.confirm(`Permanently delete ${deleteRows.length} trainee faculty records for ${deleteTest}, academic year ${deleteYear}?`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await request('/delete',{year:deleteYear,test:deleteTest,ids:deleteRows.map(r=>r._id),confirmation:deleteConfirmation});
      setNotice(`${result.deletedCount} trainee faculty records deleted.`);
      setDeleteTest(''); setDeleteConfirmation(''); setPreview(null); setRows([]);
      await load();
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  };
  const load = async () => { setLoading(true); setError(''); try { const data = await request(); setRows(data.rows || []); setProfiles(data.profiles || []); } catch(e) { setError(e.message); } finally { setLoading(false); } };
  useEffect(() => { let live = true; request().then(d => { if(live) { setRows(d.rows || []); setProfiles(d.profiles || []); } }).catch(e => { if(live) setError(e.message); }).finally(() => { if(live) setLoading(false); }); return () => { live = false; }; }, []);
  useEffect(() => {
    if (uploadOnly || !rows.length) return;
    const latest = newestFacultyTests(rows)[0];
    setYear(latest.year); setTest(latest.test);
  }, [rows, uploadOnly]);
  const options = key => key === 'test'
    ? [...new Set(newestFacultyTests(rows.filter(r => year === 'ALL' || r.year === year)).map(r => r.test))]
    : [...new Set([...rows,...profiles].flatMap(r => key === 'centres' ? r.centres : [r[key]]).filter(Boolean))].sort((a,b) => a.localeCompare(b,undefined,{numeric:true}));
  useEffect(() => {
    if (uploadOnly || year === 'ALL' || test === 'ALL') return;
    const tests = newestFacultyTests(rows.filter(r => r.year === year));
    if (tests.length && !tests.some(r => r.test === test)) setTest(tests[0].test);
  }, [rows,year,test,uploadOnly]);
  const filtered = useMemo(() => rows.filter(r => (year === 'ALL' || r.year === year) && (test === 'ALL' || r.test === test) && (centre === 'ALL' || r.centres.includes(centre))), [rows,year,test,centre]);
  const people = [...new Map(rows.filter(r => (year === "ALL" || r.year === year) && (centre === "ALL" || r.centres.includes(centre))).map(r => [r.email,r.name])).entries()];
  const chosen = people.some(([email]) => email === faculty) ? faculty : (people[0]?.[0] || '');
  const history = rows.filter(r => r.email === chosen && (year === 'ALL' || r.year === year)).sort(compareFacultyTests).map(r => ({...r,label:year === 'ALL' ? `${r.test} · ${r.year}` : r.test,marks:r.status === 'APPEARED' ? r.marks : null,accuracy:r.status === 'APPEARED' ? r.accuracy : null,percent:r.status === 'APPEARED' && r.maxMarks > 0 && r.marks !== null ? r.marks/r.maxMarks*100 : null}));
  const facultyCentres = [...new Set(history.flatMap(r => r.centres || []).filter(Boolean))].sort().join(', ');
  const canRank = test !== 'ALL' && year !== 'ALL';
  const upload = async event => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setError(''); setPreview(null); setNotice(''); setBusy(true);
    try {
      if (uploadMode === 'new' && (!normalizeTestName(newTestName) || newTestExists)) throw new Error('Enter a new test name for this academic year.');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const normalizeHeader = value => String(value ?? '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim().toUpperCase().replace(/\s+/g, ' ');
      const candidates = wb.SheetNames.map(name => ({
        name,
        grid: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: null, range: 0 }),
      }));
      const source = candidates.find(sheet => sheet.grid.some(row => row.some(value => ['TRAINEE NAME', 'FACULTY NAME'].includes(normalizeHeader(value)))));
      if (!source) throw new Error('Trainee name header not found in any worksheet. Include a TRAINEE NAME column in the results sheet.');
      let grid = source.grid;
      const headerRow = grid.findIndex(row => row.some(value => ['TRAINEE NAME', 'FACULTY NAME'].includes(normalizeHeader(value))));
      grid = grid.map((row, index) => index === headerRow ? row.map(normalizeHeader) : row);
      if (uploadMode === 'new') {
        const norm = value => String(value || '').trim().toUpperCase();
        const hi = grid.findIndex(row => row.some(value => ['TRAINEE NAME', 'FACULTY NAME'].includes(norm(value))));
        if (hi < 0) throw new Error('Trainee name header not found. Use the new test template.');
        const headers = grid[hi].map(norm);
        const grouped = (grid[hi - 1] || []).some(value => /[0-9]/.test(String(value || '')));
        if (!headers.includes('TEST NAME') && !grouped) {
          const column = headers.length;
          grid = grid.map((row, index) => {
            if (index < hi) return row;
            const copy = [...row]; copy[column] = index === hi ? 'TEST NAME' : newTestName.trim();
            return copy;
          });
        } else if (headers.includes('TEST NAME')) {
          const column = headers.indexOf('TEST NAME');
          grid = grid.map((row, index) => {
            if (index <= hi || String(row[column] || '').trim()) return row;
            const copy = [...row]; copy[column] = newTestName.trim(); return copy;
          });
        }
      }
      const parsed = parseFacultyRows(grid, importYear.trim());
      if (uploadMode === 'new') {
        if (parsed.rows.some(row => normalizeTestName(row.test) !== normalizeTestName(newTestName))) throw new Error('The sheet contains a different test. Upload only the new test selected above.');
        parsed.rows = parsed.rows.map(row => ({ ...row, test: newTestName.trim().toUpperCase() }));
      }
      setPreview(parsed);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const newTestTemplate = () => {
    const headers = ['TRAINEE NAME','EMAIL ID','SUBJECT','PROJECT','TEST NAME','ATTEMPT','CORRECT','ACCURACY','TOTAL MARKS','QUALIFICATION','STATUS','TEST DATE','MAX MARKS','TOTAL QUESTIONS'];
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([headers]);
    sheet['!cols'] = headers.map(header => ({ wch: header === 'EMAIL ID' ? 32 : 22 }));
    XLSX.utils.book_append_sheet(wb, sheet, 'New Test');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ['Instructions'],
      ['Enter one row per trainee faculty. TRAINEE NAME, EMAIL ID and SUBJECT are required.'],
      ['PROJECT contains the centre code or codes used for the trainee faculty.'],
      ['TEST NAME may be blank; the test name entered on the Admin page will be used.'],
      ['ATTEMPT and CORRECT are question counts. ACCURACY is calculated from correct / attempted.'],
      ['Enter TOTAL MARKS and QUALIFICATION as QUALIFIED or NOT QUALIFIED.'],
      ['STATUS: APPEARED, ABSENT, MEDICAL LEAVE, LEAVE or MISSING.'],
      ['TEST DATE: YYYY-MM-DD. MAX MARKS and TOTAL QUESTIONS are optional.'],
    ]), 'Instructions');
    XLSX.writeFile(wb, 'Trainee-Faculty-New-Test-Template.xlsx');
  };
  const confirm = async () => {setBusy(true);setError('');try{const result=await request('/import',{rows:preview.rows});setNotice(`${result.count} results saved. Existing matching results were updated.`);setPreview(null);await load();}catch(e){setError(e.message);}finally{setBusy(false);}};
  const template = () => {
    const profileHeaders = ['FACULTY ID','SL. NO.','TRAINEE NAME','PROJECT','SUBJECT','CONTACT DETAIL','EMAIL ID','PM NAME','MENTOR NAME','DEGREE NAME','COLLEGE NAME','YEAR OF PASSING','DATE OF JOINING CSRL'];
    const testNames = ["CMT-01","CAT-01","CMT-02","RMT-01","CAT-02","CMT-03","RMT-02","CAT-03","CMT-04","FMT-01","FMT-02","FMT-03","FMT-04","CMT-05","CAT-04","CMT-06","FMT-05","FMT-06","FMT-07","FMT-08","PAT-01","PAT-02","FAT-01","FAT-02","FAT-03","FAT-04"];
    const metrics = ['ATTEMPT','CORRECT','ACCURACY','TOTAL MARKS','QUALIFICATION','STATUS','TEST DATE','MAX MARKS','TOTAL QUESTIONS'];
    const top = profileHeaders.map(()=>'FACULTY DETAILS'), headers = [...profileHeaders];
    testNames.forEach(test => metrics.forEach(metric => {top.push(test);headers.push(metric);}));
    const wb = XLSX.utils.book_new(), sheet = XLSX.utils.aoa_to_sheet([top,headers]);
    sheet['!cols'] = headers.map(()=>({wch:22}));
    XLSX.utils.book_append_sheet(wb,sheet,'Faculty Results');
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([
      ['Instructions'],
      ['One row per faculty; complete any or all test groups in that row.'],
      ['All 26 test groups from the consolidated workbook are included. Add future tests by copying a complete group and changing its top-row test name.'],
      ['Leave unused test groups blank. Do not change the two header rows.'],
      ['Email is currently required to match records safely; missing emails can be entered in upload preview.'],
      ['Dates: YYYY-MM-DD as text. Accuracy: percentage such as 70%; verified against correct / attempted.'],
      ['STATUS: APPEARED, ABSENT, MEDICAL LEAVE, LEAVE or MISSING. Preserve zero and negative marks.'],
      ['Maximum marks and total questions are optional per-test fields.'],
      ['Qualification: QUALIFIED or NOT QUALIFIED. Leave blank when unavailable.'],
      ['Faculty details are saved with each populated test record.']
    ]),'Instructions');
    XLSX.writeFile(wb,'Faculty-All-Tests-Upload-Template.xlsx');
  };
  return <div className={uploadOnly ? undefined : 'trainee-faculty-compact'} style={{display:'grid',gap:uploadOnly?20:10}}>
    {!uploadOnly && <style>{`.trainee-faculty-compact > .card { padding: 10px 12px; border-radius: 12px; } .trainee-faculty-compact > .card h2 { font-size: 16px; margin: 0; } .trainee-faculty-compact > .card p { font-size: 11px; margin: 3px 0 0; } .trainee-faculty-compact > .card label { font-size: 12px; } .trainee-faculty-compact > .card .input.select { padding: 5px 10px; min-height: 30px; font-size: 12px; }`}</style>}
    <section className="card"><h2>{uploadOnly ? 'Import Trainee Faculty Test Data' : 'Trainee Faculty Test Analysis'}</h2>{uploadOnly && <p>Trainee Faculty results are separate from student tests. Compare all trainee faculty together by year and test.</p>}
      {isAdmin && <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}><label>Import academic year <input className="input" value={importYear} onChange={e=>{setImportYear(e.target.value);setPreview(null);}} disabled={busy}/></label>{uploadMode === 'workbook' && <><label className="btn btn-primary">Upload Excel<input type="file" accept=".xlsx,.xls,.csv" onChange={upload} disabled={busy || !importYear.trim()} style={{display:'none'}}/></label><button className="btn btn-ghost" onClick={template}>Download template</button></>}</div>}
      {isAdmin && uploadOnly && <div style={{ marginTop: 16, padding: 16, border: '1px solid #bfdbfe', borderRadius: 12, background: '#f8fbff' }}>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => { setUploadMode(uploadMode === 'new' ? 'workbook' : 'new'); setPreview(null); setError(''); setNotice(''); }}>{uploadMode === 'new' ? 'Back to workbook upload' : 'Add New Test'}</button>
        {uploadMode === 'new' && <div style={{ display: 'flex', gap: 12, alignItems: 'end', flexWrap: 'wrap', marginTop: 12 }}>
          <label>New test name<input className="input" placeholder="e.g. CMT03" value={newTestName} disabled={busy} onChange={event => { setNewTestName(event.target.value); setPreview(null); }} /></label>
          <button type="button" className="btn btn-ghost" onClick={newTestTemplate}>Download new test template</button>
          <label className="btn btn-primary">Upload New Test Excel<input type="file" accept=".xlsx,.xls,.csv" onChange={upload} disabled={busy || loading || !importYear.trim() || !normalizeTestName(newTestName) || newTestExists} style={{ display: 'none' }} /></label>
          {newTestExists && <p role="alert" style={{ color: '#b91c1c', width: '100%' }}>This test already exists for {importYear}. Use workbook upload to update an existing test.</p>}
        </div>}
      </div>}
      {notice && <p role="status">{notice}</p>}{error && <p role="alert" style={{color:'#b91c1c'}}>{error} <button className="btn btn-ghost" onClick={load}>Retry loading</button></p>}
      {preview && <div><h3>Import preview — {preview.rows.length} results</h3><p>Confirming replaces matching year/email/test/subject results. Other tests remain unchanged. Blank future-test groups are skipped.</p>{preview.warnings.map((w,i)=><p key={i} style={{color:'#92400e'}}>{w}</p>)}<div style={{overflowX:'auto',maxHeight:300}}><table className="table"><thead><tr>{['Name','Email (required)','Test','Subject','Attempted','Correct','Marks','Status'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{preview.rows.map((r,i)=><tr key={i}><td>{r.name}</td><td><input aria-label={`Email for ${r.name}`} value={r.email} onChange={e=>{const email=e.target.value;setPreview(p=>({...p,rows:p.rows.map(x=>x.name===r.name?{...x,email}:x)}));}} /></td><td>{r.test}</td><td>{r.subject}</td><td>{show(r.attempted)}</td><td>{show(r.correct)}</td><td>{show(r.marks)}</td><td>{r.status}</td></tr>)}</tbody></table></div><button className="btn btn-primary" disabled={busy || preview.rows.some(r=>!r.email.includes('@'))} onClick={confirm}>{busy?'Saving…':'Confirm import'}</button> <button className="btn btn-ghost" disabled={busy} onClick={()=>setPreview(null)}>Cancel</button></div>}
    </section>
    {isAdmin && uploadOnly && <AddTraineeFaculty request={request} academicYear={importYear} />}
    {isAdmin && uploadOnly && <section className="card">
      <h3>Delete trainee faculty test data</h3>
      <div style={{border:'1px solid #fecaca',background:'#fff7f7',borderRadius:12,padding:16,margin:'16px 0'}}>
        <h4>Delete all trainee faculty data</h4>
        <p>Permanently removes all loaded trainee faculty results and their associated details across every academic year, test and centre. Student records are not affected.</p>
        <p><strong>{rows.length} results</strong> for <strong>{new Set(rows.map(r=>r.email)).size} trainee faculty</strong> are currently loaded.</p>
        <label>Type DELETE ALL to confirm<input className="input" value={deleteAllConfirmation} disabled={busy || loading} onChange={e=>setDeleteAllConfirmation(e.target.value)} /></label>
        <button className="btn" style={{background:'#b91c1c',color:'white',marginTop:12}} disabled={busy || loading || !!error || !rows.length || deleteAllConfirmation !== 'DELETE ALL'} onClick={removeAll}>{busy?'Please wait…':'Delete all trainee faculty data'}</button>
      </div>
      <p>Select the academic year and test to remove. This permanently deletes the selected faculty results across all centres. Student data and other tests are unchanged.</p>
      <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'end'}}>
        <label>Academic year<select className="input select" value={deleteYear} disabled={busy || loading} onChange={e=>{setDeleteYear(e.target.value);setDeleteTest('');setDeleteConfirmation('');}}>
          <option value="">Select year</option>{options('year').map(v=><option key={v} value={v}>{v}</option>)}
        </select></label>
        <label>Test<select className="input select" value={deleteTest} disabled={busy || loading || !deleteYear} onChange={e=>{setDeleteTest(e.target.value);setDeleteConfirmation('');}}>
          <option value="">Select test</option>{deleteTests.map(v=><option key={v} value={v}>{v}</option>)}
        </select></label>
      </div>
      {loading ? <p role="status">Loading saved tests…</p> : !rows.length ? <p>No saved trainee faculty results.</p> : null}
      {deleteRows.length > 0 && <div>
        <p><strong>{deleteRows.length} records</strong> will be deleted for {deleteTest} ({deleteYear}).</p>
        <div style={{maxHeight:220,overflow:'auto'}}><table className="table"><thead><tr><th>Faculty</th><th>Centre</th><th>Subject</th><th>Marks</th></tr></thead><tbody>{deleteRows.map(r=><tr key={r._id}><td>{r.name}</td><td>{r.centres.join(', ')}</td><td>{r.subject}</td><td>{show(r.marks)}</td></tr>)}</tbody></table></div>
        <label>Type DELETE to confirm <input className="input" value={deleteConfirmation} disabled={busy} onChange={e=>setDeleteConfirmation(e.target.value)} /></label>
        <button className="btn" style={{background:'#b91c1c',color:'white',marginLeft:12}} disabled={busy || loading || deleteConfirmation !== 'DELETE'} onClick={removeTest}>{busy?'Please wait…':'Delete selected test data'}</button>
      </div>}
    </section>}
    {!uploadOnly && (loading ? <p role="status">Loading trainee faculty results…</p> : !rows.length ? <section className="card">No trainee faculty test results uploaded yet.{isAdmin?' Upload the consolidated workbook above.':''}</section> : <>
      <section className="card" style={{display:'flex',gap:12,flexWrap:'wrap'}}>{[['Year',year,setYear,options('year')],['Test',test,setTest,options('test')],['Centre/project',centre,setCentre,options('centres')]].map(([label,value,set,opts])=><label key={label}>{label}<select className="input select" value={value} onChange={e=>set(e.target.value)}><option value="ALL">All</option>{opts.map(v=><option key={v}>{v}</option>)}</select></label>)}
        <button type="button" className="btn btn-primary" style={{marginLeft:'auto',alignSelf:'flex-end'}}
          disabled={loading || !people.length} onClick={()=>openFacultyDetails(chosen)}>Select Faculty &amp; Download PDF</button>
        <button type="button" className="btn btn-primary" style={{alignSelf:'flex-end'}}
          disabled={busy || loading || !rows.length}
          title="All tests for the selected year and centre/project"
          onClick={async () => {
            setBusy(true);
            try { await downloadFacultyPerformance(rows, profiles, year, centre); }
            catch (e) { setError(e.message); }
            finally { setBusy(false); }
          }}>Download All Tests Performance (PDF)</button>
      </section>
      <FacultyAbsenceList rows={rows} profiles={profiles} year={year} test={test} centre={centre} />
      <FacultyManagementCharts rows={filtered} canRank={canRank} onSelect={openFacultyDetails}/>
      {detailsOpen && createPortal(<>
        <style>{'.trainee-faculty-details-dialog::backdrop { background: rgba(15,23,42,.25); }'}</style>
        <dialog ref={detailsRef} className="trainee-faculty-details-dialog" aria-labelledby="trainee-faculty-details-title"
          onCancel={e=>{e.preventDefault();setDetailsOpen(false);}}
          onClick={e=>{
            if(e.target!==e.currentTarget) return;
            const rect=e.currentTarget.getBoundingClientRect();
            if(e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) setDetailsOpen(false);
          }}
          style={{position:'fixed',margin:0,right:'auto',bottom:'auto',transform:'translate(-50%,-50%)',padding:24,border:'1px solid #dbeafe',borderRadius:16,overflowY:'auto',boxSizing:'border-box',background:'rgba(255,255,255,.65)',backdropFilter:'blur(2px)',WebkitBackdropFilter:'blur(2px)',color:'#0f172a',boxShadow:'0 24px 80px rgba(0,0,0,.3)'}}>
        <div style={{display:'flex',justifyContent:'flex-end',gap:10,flexWrap:'wrap',marginBottom:12}}>
          <button type="button" className="btn btn-primary" disabled={!history.length || savingReport}
            onClick={async () => {
              setSavingReport(true);
              try { await saveIndividualReport(chartRef.current, history, facultyCentres, year, individualTestRows(history, rows, profiles, year, centre, chosen)); }
              catch { window.alert('Could not create the PDF. Wait for the graph to load and try again.'); }
              finally { setSavingReport(false); }
            }}>{savingReport ? 'Preparing PDF...' : 'Download Selected Faculty PDF'}</button>
          <button className="btn btn-ghost" onClick={()=>setDetailsOpen(false)}>Close details</button></div>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:16,flexWrap:'wrap',marginBottom:20}}>
          <div><h3 id="trainee-faculty-details-title" style={{color:'#1e3a8a',fontSize:22,marginBottom:6}}>Trainee Faculty Details</h3><p style={{color:'#64748b',fontSize:13}}>Follow performance from CMT01 onwards.</p></div>
          <label style={{minWidth:220,flex:'0 1 340px',fontSize:12,fontWeight:700,color:'#475569'}}>SELECT TRAINEE FACULTY
            <select className="input select" value={chosen} onChange={e=>setFaculty(e.target.value)} style={{marginTop:6}}>{people.map(([email,name])=><option key={email} value={email}>{name}</option>)}</select>
          </label>
        </div>
        {history.length > 0 ? <>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,210px),1fr))',gap:12,padding:16,background:'rgba(248,250,255,.5)',borderRadius:14,border:'1px solid #e2e8f0',marginBottom:20}}>
            {[['Centre',facultyCentres],...[['Trainee Faculty ID','facultyId'],['Contact','contact'],['Project manager','projectManager'],['Mentor','mentor'],['Degree','degree'],['College','college'],['Passing year','passingYear'],['Joining date','joiningDate']].map(([label,key])=>[label,latestProfileValue(history,key)])].map(([label,value])=><div key={label} style={{minWidth:0}}><div style={{fontSize:11,fontWeight:700,color:'#64748b',textTransform:'uppercase',letterSpacing:0.5,marginBottom:5}}>{label}</div><div style={{fontSize:14,fontWeight:600,color:'#1e293b',overflowWrap:'anywhere'}}>{value || '—'}</div></div>)}
          </div>
          <div style={{display:'flex',gap:10,flexWrap:'wrap',marginBottom:18}}>
            {[['Tests recorded',history.length],['Best marks',history.some(r=>Number.isFinite(r.marks))?show(Math.max(...history.filter(r=>Number.isFinite(r.marks)).map(r=>r.marks))):'—'],['Latest marks',show(history[history.length-1].marks)]].map(([label,value])=><div key={label} style={{flex:'1 1 150px',padding:'12px 16px',borderRadius:12,background:'rgba(239,246,255,.55)'}}><span style={{fontSize:12,color:'#64748b'}}>{label}</span><strong style={{display:'block',fontSize:24,color:'#1d4ed8',marginTop:4}}>{value}</strong></div>)}
          </div>
          <div style={{overflowX:'auto',background:'linear-gradient(180deg,rgba(248,251,255,.45),rgba(255,255,255,.3))',borderRadius:14,border:'1px solid #e2e8f0',paddingTop:16}}>
            <div ref={chartRef} style={{minWidth:Math.max(480,history.length*110)}}>
              <ResponsiveContainer width="100%" height={380}>
                <LineChart data={history} margin={{top:20,right:28,bottom:16,left:18}}>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#dbe4f0"/>
                  <XAxis dataKey="label" interval={0} padding={{left:45,right:45}} tick={{fontSize:12,fill:'#475569'}} angle={history.length>5?-30:0} textAnchor={history.length>5?'end':'middle'} height={65} tickMargin={14} axisLine={false} tickLine={false}/>
                  <YAxis yAxisId="marks" tick={{fontSize:12,fill:'#2563eb'}} axisLine={false} tickLine={false} label={{value:'Marks',angle:-90,position:'insideLeft',fill:'#2563eb',fontSize:12}}/>
                  <YAxis yAxisId="pct" orientation="right" domain={[0,100]} tick={{fontSize:12,fill:'#64748b'}} axisLine={false} tickLine={false} tickFormatter={v=>v+'%'}/>
                  <Tooltip contentStyle={{borderRadius:12,border:'1px solid #dbeafe',boxShadow:'0 8px 24px rgba(30,58,138,.12)',fontSize:13}} formatter={(v,name)=>[show(v)+(name.includes('%')?'%':''),name]} labelStyle={{fontWeight:800,color:'#1e3a8a',marginBottom:8}}/>
                  <Legend iconType="circle" wrapperStyle={{fontSize:13,paddingTop:12}}/>
                  <Line isAnimationActive={false} yAxisId="marks" dataKey="marks" name="Marks" stroke="#2563eb" strokeWidth={3} dot={{r:5,fill:'#2563eb',stroke:'#fff',strokeWidth:2}} activeDot={{r:8}} connectNulls={false}/>
                  <Line isAnimationActive={false} yAxisId="pct" dataKey="accuracy" name="Accuracy %" stroke="#10b981" strokeWidth={3} dot={{r:4,fill:'#10b981',stroke:'#fff',strokeWidth:2}} activeDot={{r:7}} connectNulls={false}/>
                  {history.some(r=>r.percent!==null)&&<Line isAnimationActive={false} yAxisId="pct" dataKey="percent" name="Marks %" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="5 4" dot={{r:4}} connectNulls={false}/>}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <p style={{fontSize:12,color:'#64748b',marginTop:12}}>Tests follow the trainee faculty test sequence, starting with CMT01. Marks use the left axis; percentages use the right. Accuracy = correct ÷ attempted. Marks % is shown when maximum marks are available.</p>
        </> : <p style={{padding:24,color:'#64748b'}}>No test history available for this selection.</p>}
      </dialog></>, document.body)}
    </>)}
  </div>;
}

