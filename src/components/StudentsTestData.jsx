import { memo, useLayoutEffect, useRef, useEffect, useMemo, useState } from 'react';
import { fetchRankings, getStreamConfig } from '../services/dataService';

const studentHeaders = ['Roll No.', 'Centre', 'Sponsor', 'Name', 'Gen.', 'Cat.'];
const labels = { Physics:'PHY', Chemistry:'CHEM', Math:'MATH', Botany:'BOT', Zoology:'ZOO' };
const metrics = ['AT.', 'AC.', 'MARK', 'RANK'];
const key = (roll, centre) => JSON.stringify([String(roll).trim(), centre || '']);

function values(student, subjects, test) {
  const m = student.detailMetrics || {};
  const scores = subjects.flatMap(subject => {
    if (student.marks === 'Absent') return [null, null, 'Absent', null];
    const mark = m[subject] ?? student.rawScores?.[test + '_' + subject]
      ?? (subject === 'Math' ? student.rawScores?.[test + '_Mathematics'] : null);
    return [m[subject+'_Attempted'], m[subject+'_Accuracy'], mark, m[subject+'_Rank']]
      .map(v => v == null || String(v).trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  });
  scores.correct = subjects.map(subject=>{
    const value = m[subject+'_Correct'];
    return value != null && String(value).trim() && Number.isFinite(+value) ? +value : null;
  });
  return scores;
}

function centreData(roster, results, subjects, centreOf, sponsorOf) {
  const groups = new Map();
  for (const p of roster) {
    const code = centreOf(p);
    if (!groups.has(code)) groups.set(code, []);
    groups.get(code).push(p);
  }
  const rows = Array.from(groups, ([code, members]) => {
    const list = field => [...new Set(members.map(field).filter(Boolean))].join(', ');
    const counts = field => {
      const totals = new Map();
      for (const p of members) {
        const label = p[field] || '—';
        totals.set(label, (totals.get(label) || 0) + 1);
      }
      return Array.from(totals, ([label,n])=>label+': '+n).join(', ');
    };
    return {code, ids:members.map(p=>key(p.ROLL_KEY,p.centerCode)),
      fields:[code,list(sponsorOf),list(p=>p['PROJECT NAME'] || p.centerName) || code,counts('GENDER'),counts('CATEGORY')]};
  });
  const scores = new Map();
  for (const [test, data] of results) {
    const byCode = new Map();
    for (const row of rows) {
      const present = row.ids.map(id=>data.get(id)).filter(v=>v && v[2] !== 'Absent');
      byCode.set(row.code, subjects.flatMap((_,i)=>{
        let attempts=0, attemptedCount=0, correct=0, denominator=0, marks=0, count=0;
        for (const v of present) {
          const [at,ac,mark] = v.slice(i*4,i*4+3);
          if (mark != null) { marks+=mark; count++; }
          if (at != null) {
            attempts+=at;
            attemptedCount++;
            if (ac != null) {
              denominator+=at;
              correct+=v.correct?.[i] ?? Math.round(at*ac/100);
            }
          }
        }
        return [attemptedCount ? attempts/attemptedCount : null,
          denominator ? correct*100/denominator : attempts===0 && attemptedCount ? 0 : null,
          count ? marks/count : null, null];
      }));
    }
    subjects.forEach((_,i)=>{
      const index=i*4+2;
      [...byCode.values()].filter(v=>v[index]!=null).sort((a,b)=>b[index]-a[index])
        .forEach((v,j)=>{v[index+1]=j+1;});
    });
    scores.set(test,byCode);
  }
  return {rows,scores};
}

function download(rows, tests, subjects, scope, identity, frozen, title) {
  import('exceljs').then(async ({default: ExcelJS}) => {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet(title, {views:[{state:'frozen', xSplit:frozen, ySplit:3}]});
    identity.forEach((name,i) => {
      sheet.getColumn(i+1).width = (frozen===3 ? [14,24,34,26,45] : [16,13,19,32,10,12])[i];
      sheet.getCell(3,i+1).value = name;
    });
    let col = identity.length + 1;
    for (const test of tests) {
      sheet.mergeCells(1,col,1,col+subjects.length*4-1);
      sheet.getCell(1,col).value = test;
      for (const subject of subjects) {
        sheet.mergeCells(2,col,2,col+3);
        sheet.getCell(2,col).value = labels[subject];
        metrics.forEach((name,i) => {
          sheet.getColumn(col+i).width = 11;
          sheet.getCell(3,col+i).value = name;
        });
        col += 4;
      }
    }
    for(let r=1;r<=3;r++) {
      sheet.getRow(r).height = 23;
      for(let c=1;c<col;c++) {
        const cell = sheet.getCell(r,c);
        cell.fill = {type:'pattern',pattern:'solid',fgColor:{argb:'FFA4C2F4'}};
        cell.font = {bold:true,size:r===1?14:11};
        cell.alignment = {horizontal:'center',vertical:'middle'};
      }
    }
    rows.forEach(row => sheet.addRow(row));
    for(let c=identity.length+1;c<col;c+=4) {
      if (frozen===3) sheet.getColumn(c+2).numFmt = '0.0';
      sheet.getColumn(c).numFmt = '0.0';
      sheet.getColumn(c+1).numFmt = '0.0"%"';
    }
    const url = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = title.replaceAll(' ','-')+'-'+scope+'.xlsx';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }).catch(()=>window.alert('Could not download the workbook. Please try again.'));
}

const TestCells = memo(function TestCells({scores, width, loaded, grouped}) {
  if (!scores) return <td colSpan={width}>{loaded ? '—' : '…'}</td>;
  return scores.map((v,j)=>{
    const metric = j%4;
    return <td key={j}>{typeof v==='number' && metric<(grouped?3:2) ? v.toFixed(1)+(metric===1?'%':'') : v ?? '—'}</td>;
  });
});

export default function StudentsTestData({profiles, tests, stream, branch, displaySponsor}) {
  const subjects = getStreamConfig(stream).subjects;
  const [results,setResults] = useState(new Map());
  const [failed,setFailed] = useState([]);
  const [retry,setRetry] = useState(0);
  const scope = stream === 'JEE' ? stream+'-'+branch : stream;
  // The parent remounts on scope changes. Keep completed tests on retry.
  useEffect(()=>{
    let stopped = false;
    const pending = tests.filter(test=>!results.has(test));
    setFailed([]);
    async function worker() {
      while (!stopped && pending.length) {
        const testKey = pending.shift();
        try {
          const response = await fetchRankings(null,{testKey,stream,studentDetails:true});
          if (stopped) return;
          const scores = new Map(response.ranked.map(s=>[key(s.roll,s.center),values(s,subjects,testKey)]));
          setResults(previous=>new Map(previous).set(testKey,scores));
        } catch {
          if (!stopped) setFailed(previous=>[...previous,testKey]);
        }
      }
    }
    // Limit concurrent ranking requests on the shared server.
    worker();
    worker();
    return ()=>{ stopped=true; };
  },[tests,subjects,stream,branch,retry]);

  const [centre,setCentre] = useState('');
  const [sponsor,setSponsor] = useState('');
  const roster = useMemo(()=>profiles.filter(p=>(p.stream || 'JEE')===stream),[profiles,stream]);
  const sponsorOf = p => String(p.SPONSOR || displaySponsor(p.centerCode) || '').trim() || '—';
  const centreOf = p => String(p.centerCode || '').trim() || '—';
  const options = field => [...new Set(roster.map(field))].sort((a,b)=>a.localeCompare(b));
  const students = roster.filter(p=>(!centre || centreOf(p)===centre) && (!sponsor || sponsorOf(p)===sponsor));
  const progress = tests.filter(t=>results.has(t)).length;
  const complete = progress === tests.length;
  const studentFields = p => [String(p.ROLL_KEY),p.centerCode,p.SPONSOR || displaySponsor(p.centerCode),p["STUDENT'S NAME"],p.GENDER,p.CATEGORY];
  const [grouped,setGrouped] = useState(false);
  const frozen = grouped ? 3 : 4;
  const identity = grouped ? studentHeaders.slice(1) : studentHeaders;
  const title = grouped ? 'Centre Test Data' : 'Students Test Data';
  const summary = useMemo(()=>grouped ? centreData(roster,results,subjects,centreOf,sponsorOf) : null,
    [grouped,roster,results,subjects,displaySponsor]);
  const visibleCodes = new Set(students.map(centreOf));
  const rows = grouped ? summary.rows.filter(r=>visibleCodes.has(r.code)) : students;
  const data = grouped ? summary.scores : results;
  const fields = p => grouped ? p.fields : studentFields(p);
  const rowId = p => grouped ? p.code : key(p.ROLL_KEY,p.centerCode);
  function makeRow(p) {
    const id = rowId(p);
    return [...fields(p),
      ...tests.flatMap(t=>data.get(t)?.get(id) ?? Array(subjects.length*4).fill(results.has(t) ? null : '…'))];
  }

  const gridRef = useRef(null);
  const hasRows = tests.length > 0 && roster.length > 0;
  useLayoutEffect(()=>{
    if (gridRef.current) gridRef.current.scrollTop = 0;
  }, [centre,sponsor,grouped]);
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const cells = Array.from(grid.querySelectorAll(`thead tr:last-child th:nth-child(-n+${frozen})`));
    const measure = () => {
      const widths = cells.map(cell => cell.getBoundingClientRect().width);
      const total = widths.reduce((sum, w) => sum + w, 0);
      // On small screens leave room to read the test scores.
      grid.classList.toggle('name-only', total + 100 > grid.clientWidth);
      let left = 0;
      widths.forEach((width, i) => {
        grid.style.setProperty('--col' + i, left + 'px');
        left += width;
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    [grid, ...cells].forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [hasRows,frozen]);

  if (!tests.length) return <p>No uploaded tests for {scope}.</p>;
  if (!roster.length) return <p>No students for {scope}.</p>;
  return <section className="card" style={{padding:'16px 16px 6px',minWidth:0,maxWidth:'100%',height:'100%',boxSizing:'border-box',display:'flex',flexDirection:'column'}}>
    <style>{`
      .student-test-grid table {width:max-content; border-collapse:separate; border-spacing:0}
      .student-test-grid :is(th,td) {padding:8px 11px;white-space:nowrap;text-align:center;border-right:1px solid #ccd9ea;border-bottom:1px solid #ccd9ea;font-size:13px}
      .student-test-grid thead {position:sticky;top:0;z-index:2}
      .student-test-grid th {background:#a4c2f4;color:#10284c;position:static}
      .student-test-grid thead tr:first-child th {font-size:16px}
      .student-test-grid tbody tr:nth-child(even) td {background:#f2f7ff}
      .student-test-grid tbody td {background:white}
      .student-test-grid tbody tr:hover td {background:#fff3d7}
      .student-test-grid tbody td:first-child {font-weight:700}
      .student-test-grid:not(.name-only) .frozen-head,
      .student-test-grid :is(tbody tr,thead tr:last-child) > :nth-child(-n+${frozen}) {position:sticky;left:0;z-index:1}
      .student-test-grid :is(tbody tr,thead tr:last-child) > :nth-child(2) {left:var(--col1)}
      .student-test-grid :is(tbody tr,thead tr:last-child) > :nth-child(3) {left:var(--col2)}
      .student-test-grid :is(tbody tr,thead tr:last-child) > :nth-child(${frozen}) {left:var(--col${frozen-1});max-width:50vw;white-space:normal;overflow-wrap:anywhere;box-shadow:2px 0 #aec5e2}
      .student-test-grid.name-only :is(tbody tr,thead tr:last-child) > :nth-child(-n+${frozen-1}) {position:static}
      .student-test-grid.name-only :is(tbody tr,thead tr:last-child) > :nth-child(${frozen}) {left:0}
    `}</style>
    <div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:12,marginBottom:12}}>
      {[false,true].map(mode=><button key={String(mode)} type="button" aria-pressed={grouped===mode}
        onClick={()=>setGrouped(mode)} className={'btn '+(grouped===mode?'btn-primary':'btn-outline')}
        style={{borderRadius:10,padding:'10px 20px',boxShadow:'0 2px 6px #10284c20'}}>
        {mode?'Centre':'Students'}
      </button>)}
      <label>Centre{' '}
        <select className="input select" style={{width:'auto',maxWidth:160}} value={centre} onChange={e=>setCentre(e.target.value)}>
          <option value="">All centres</option>
          {options(centreOf).map(code=><option key={code} value={code}>{code}</option>)}
        </select>
      </label>
      <label>Sponsor{' '}
        <select className="input select" style={{width:'auto',maxWidth:210}} value={sponsor} onChange={e=>setSponsor(e.target.value)}>
          <option value="">All sponsors</option>
          {options(sponsorOf).map(name=><option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <strong>{rows.length} {grouped?'centres':'students'} · {tests.length} tests</strong>
      <button className="btn btn-primary btn-sm" disabled={!complete || !students.length} onClick={()=>download(rows.map(makeRow),tests,subjects,scope,identity,frozen,title)}>Download Excel</button>
    </div>
    {!students.length && <p role="status">No students match this centre and sponsor.</p>}
    {!complete && <p role="status" style={{marginBottom:10}}>
      {progress} of {tests.length} tests loaded
      {failed.length > 0 && <> · Could not load {failed.join(', ')} <button className="btn btn-outline btn-sm" onClick={()=>setRetry(retry+1)}>Retry</button></>}
    </p>}
    <div ref={gridRef} className="student-test-grid" style={{overflow:'auto',flex:'1 1 0',minHeight:180}} tabIndex={0}>
      <table aria-label={title}>
        <thead>
          <tr><th className="frozen-head" colSpan={frozen}/><th colSpan={2}/>{tests.map(t=><th key={t} colSpan={subjects.length*4}>{t}{!results.has(t) && (failed.includes(t) ? ' · Failed' : ' · Loading…')}</th>)}</tr>
          <tr><th className="frozen-head" colSpan={frozen}/><th colSpan={2}/>{tests.flatMap(t=>subjects.map(s=><th key={t+s} colSpan={4}>{labels[s]}</th>))}</tr>
          <tr>{identity.map(n=><th key={n}>{n}</th>)}{tests.flatMap(t=>subjects.flatMap(s=>metrics.map(n=><th key={t+s+n}>{n}</th>)))}</tr>
        </thead>
        <tbody>{rows.map((p,i)=>{
          const id = rowId(p);
          return <tr key={i}>
            {fields(p).map((value,j)=><td key={j}>{value ?? '—'}</td>)}
            {tests.map(t=><TestCells key={t} width={subjects.length*4} loaded={results.has(t)} grouped={grouped} scores={data.get(t)?.get(id)} />)}
          </tr>;
        })}</tbody>
      </table>
    </div>
  </section>;
}
