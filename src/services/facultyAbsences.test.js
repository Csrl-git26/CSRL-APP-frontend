import test from 'node:test';
import assert from 'node:assert/strict';
import {facultyAbsences} from './facultyAbsences.js';
const base={year:'2026-27',email:'a@example.com',name:'A',subject:'PHYSICS',centres:['AGR'],test:'CMT01',status:'APPEARED',marks:10};
test('missing selected test uses yearly roster and deduplicates histories',()=>{
 const rows=[base,{...base,test:'CMT02'},{...base,year:'2025-26',email:'old@example.com'}];
 const before=JSON.stringify(rows);
 const list=facultyAbsences(rows,[],base.year,'CAT03','ALL');
 assert.equal(list.length,1);assert.equal(list[0].status,'Absent — no result uploaded');assert.equal(JSON.stringify(rows),before);
});
test('zero and negative scores count as results; recorded leave is retained',()=>{
 for(const marks of [0,-5]) assert.deepEqual(facultyAbsences([{...base,test:'CAT03',marks}],[],base.year,'CAT03','ALL'),[]);
 for(const status of ['LEAVE','MEDICAL LEAVE']) assert.deepEqual(facultyAbsences([{...base,test:'CAT03',status,marks:null}],[],base.year,'CAT03','ALL'),[]);
});
test('registered faculty and explicit absence/missing records are included',()=>{
 const profiles=[{...base,email:'b@example.com',name:'B'}];
 const rows=[{...base,test:'CAT03',status:'ABSENT',marks:null}];
 const list=facultyAbsences(rows,profiles,base.year,'CAT03','ALL');
 assert.equal(list.length,2);assert.equal(list[0].status,'Absent');
 assert.equal(facultyAbsences([{...base,status:'MISSING',marks:null}],[],base.year,'CMT01','ALL').length,1);
});
test('filters, normalized test names, subject separation and all selection',()=>{
 const rows=[{...base,test:'CAT-03',marks:0},{...base,subject:'CHEMISTRY'},{...base,email:'c@example.com',centres:['JDH']}];
 assert.equal(facultyAbsences(rows,[],base.year,'CAT03','AGR').length,1);
 assert.equal(facultyAbsences(rows,[],base.year,'CAT03','AGR')[0].subject,'CHEMISTRY');
 assert.equal(facultyAbsences(rows,[],base.year,'CAT03','JDH').length,1);
 assert.equal(facultyAbsences(rows,[],'ALL','CAT03','ALL'),null);
 assert.equal(facultyAbsences(rows,[],base.year,'ALL','ALL'),null);
});
