import {useMemo} from 'react';
import {facultyAbsences} from '../services/facultyAbsences';
export default function FacultyAbsenceList({rows,profiles,year,test,centre}) {
  const absent = useMemo(() => facultyAbsences(rows,profiles,year,test,centre),[rows,profiles,year,test,centre]);
  return <section className="card" style={{borderLeft:'4px solid #f97316'}}>
    <h2 style={{color:'#c2410c'}}>Absent / No Result{absent ? ' — '+test+' ('+new Set(absent.map(r=>r.email.trim().toLowerCase())).size+')' : ''}</h2>
    {!absent ? <p>Select one academic year and test to see absent trainee faculty.</p> : <>
      <p>Based on faculty registered or recorded in this academic year. Missing results are labelled separately from recorded absence; recorded leave is excluded.</p>
      {absent.length ? <div style={{overflowX:'auto',maxHeight:260,marginTop:8}}>
        <table className="table"><thead><tr><th>Trainee faculty</th><th>Subject</th><th>Centre/project</th><th>Status</th></tr></thead>
          <tbody>{absent.map(person=><tr key={person.key}><td>{person.name}</td><td>{person.subject}</td><td>{person.centres.join(', ') || '—'}</td><td style={{color:'#c2410c',fontWeight:600}}>{person.status}</td></tr>)}</tbody>
        </table>
      </div> : <p>No absent or missing-result entries for this selection.</p>}
    </>}
  </section>;
}
