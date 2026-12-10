import React from 'react';
import { compareUploadedTests } from '../services/dataService';

// Keep the existing array callback contract for dashboard data requests,
// while allowing exactly one test to be selected.
export default function MultiSelectDropdown({ options, selectedOptions, onChange, placeholder }) {
  const tests = [...new Set(options)].filter(test => test !== 'ALL_FMT')
    .sort((a, b) => compareUploadedTests(b, a));
  const selected = tests.find(test => selectedOptions.includes(test)) || tests[0] || '';

  return (
    <select
      className="input select"
      aria-label="Select test"
      style={{ width: 200, fontSize: 13, background: tests.length ? '#fff' : '#f3f4f6' }}
      value={selected}
      disabled={tests.length === 0}
      onChange={event => onChange([event.target.value])}
    >
      {tests.length === 0 && <option value="">{placeholder || 'No tests available'}</option>}
      {tests.map(test => <option key={test} value={test}>{test}</option>)}
    </select>
  );
}
