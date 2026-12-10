import {useEffect, useState} from 'react';
const fields = [['name','Trainee name',true],['email','Email',true,'email'],['subject','Subject',true],['centres','Centre/project codes',true],['facultyId','Faculty ID'],['contact','Contact number'],['projectManager','Project manager'],['mentor','Mentor'],['degree','Degree'],['college','College'],['passingYear','Passing year'],['joiningDate','Joining date',false,'date']];
const empty = () => Object.fromEntries(fields.map(([key]) => [key,'']));
export default function AddTraineeFaculty({request, academicYear}) {
  const [open,setOpen] = useState(false), [form,setForm] = useState(empty);
  const [year,setYear] = useState(academicYear), [profiles,setProfiles] = useState([]);
  const [busy,setBusy] = useState(false), [loading,setLoading] = useState(false), [error,setError] = useState(''), [notice,setNotice] = useState('');
  useEffect(() => {
    if (!open) return;
    let live = true;
    setLoading(true); setError('');
    request('/profiles').then(data => {if(live) setProfiles(data.profiles || []);}).catch(e => {if(live) setError(e.message);}).finally(() => {if(live) setLoading(false);});
    return () => {live = false;};
  }, [open,request]);
  const save = async event => {
    event.preventDefault(); if(busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const data = await request('/profiles', {...form,year});
      setProfiles(previous => [data.profile,...previous]);
      setNotice(`${data.profile.name} added successfully. Upload their test results using the same email, academic year and subject.`);
      setForm(empty());
    } catch(e) {setError(e.message);} finally {setBusy(false);}
  };
  return <section className="card">
    <button type="button" className="btn btn-primary" aria-expanded={open} aria-controls="add-trainee-faculty" disabled={busy} onClick={() => {if(!open) setYear(academicYear);setOpen(!open);}}> {open ? 'Close faculty form' : 'Add New Trainee Faculty'}</button>
    {open && <div id="add-trainee-faculty" style={{marginTop:16}}>
      <h3>Add New Trainee Faculty</h3>
      <p>Register faculty details now and upload test results later. Required fields are marked *.</p>
      <form onSubmit={save}>
        <fieldset disabled={busy} style={{border:0,padding:0,margin:0}}>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,240px),1fr))',gap:14}}>
            <label>Academic year *<input className="input" required pattern="[0-9]{4}-[0-9]{2}" placeholder="2026-27" value={year} onChange={e=>setYear(e.target.value)}/></label>
            {fields.map(([key,label,required,type]) => <label key={key}>{label}{required?' *':''}<input className="input" type={type || 'text'} required={!!required} maxLength={250} value={form[key]} placeholder={key === 'centres' ? 'e.g. AGR, JDH' : key === 'subject' ? 'e.g. PHYSICS' : undefined} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
          </div>
          <button className="btn btn-primary" type="submit" style={{marginTop:16}} disabled={loading}>{busy?'Saving…':'Save Trainee Faculty'}</button>
        </fieldset>
      </form>
      {error && <p role="alert" style={{color:'#b91c1c'}}>{error}</p>}
      {notice && <p role="status" style={{color:'#166534'}}>{notice}</p>}
      <h4 style={{marginTop:20}}>Registered trainee faculty</h4>
      {loading ? <p role="status">Loading…</p> : profiles.length ? <div style={{overflowX:'auto',maxHeight:300}}><table className="table"><thead><tr>{['Name','Email','Year','Subject','Centre/project'].map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>{profiles.map(p=><tr key={p._id}><td>{p.name}</td><td>{p.email}</td><td>{p.year}</td><td>{p.subject}</td><td>{p.centres.join(', ')}</td></tr>)}</tbody></table></div> : <p>No separately registered faculty yet. Existing uploaded results remain in Trainee Faculty Test Analysis.</p>}
    </div>}
  </section>;
}
