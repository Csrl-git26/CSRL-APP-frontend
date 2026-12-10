const norm = value => String(value || '').trim().toUpperCase();
const testKey = value => norm(value).replace(/[^A-Z0-9]/g,'');
const emailKey = value => String(value || '').trim().toLowerCase();
const identity = row => JSON.stringify([row.year,emailKey(row.email),norm(row.subject)]);
export function facultyAbsences(rows, profiles, year, test, centre) {
  if (!year || year === 'ALL' || !test || test === 'ALL') return null;
  const scope = row => row.year === year && (centre === 'ALL' || (row.centres || []).some(c => norm(c) === norm(centre)));
  const roster = new Map(), selected = new Map();
  for (const row of [...rows,...profiles].filter(scope)) {
    if (!emailKey(row.email)) continue;
    const key = identity(row), previous = roster.get(key);
    roster.set(key,{...previous,...row,centres:[...new Set([...(previous?.centres || []),...(row.centres || [])])]});
  }
  for (const row of rows.filter(scope)) {
    if (testKey(row.test) !== testKey(test)) continue;
    const key = identity(row);
    selected.set(key,[...(selected.get(key) || []),row]);
  }
  const missing = [];
  for (const [key,person] of roster) {
    const results = selected.get(key) || [];
    // Zero and negative scores are real results. Preserve recorded leave statuses.
    if (results.some(r => ['LEAVE','MEDICAL LEAVE'].includes(norm(r.status)) ||
      (norm(r.status) === 'APPEARED' && [r.marks,r.attempted,r.correct].some(v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)))))) continue;
    missing.push({key,name:person.name,email:person.email,subject:person.subject,centres:person.centres,
      status:results.some(r => norm(r.status) === 'ABSENT') ? 'Absent' : 'Absent — no result uploaded'});
  }
  return missing.sort((a,b) => a.name.localeCompare(b.name) || a.subject.localeCompare(b.subject));
}
