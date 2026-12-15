import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STUDIES, resolveStudy, studyView } from '../src/studies.js';

test('the retained study routes are roots, oaks and clearance with safe legacy fallback',()=>{
  assert.deepEqual(Object.keys(STUDIES),['roots','oaks','clearance']);
  for(const name of Object.keys(STUDIES)){assert.equal(resolveStudy(name),name);assert.equal(resolveStudy('#'+name),name);}
  for(const hash of ['', '#forest','#ocean','#removed','#constructor','#toString'])assert.equal(resolveStudy(hash),'roots');
});
test('inspection view copies cannot change the shared preset or model state',()=>{
  const a=studyView('oaks'),before=JSON.stringify(STUDIES);a.eye[0]=999;a.target[1]=-999;assert.equal(JSON.stringify(STUDIES),before);
  const vehicle=Object.freeze({x:2,y:.3,z:5,heading:0});studyView('clearance',vehicle);assert.equal(vehicle.x,2);
  for(const name of Object.keys(STUDIES)){const v=studyView(name);assert.ok(v.eye.every(Number.isFinite)&&v.target.every(Number.isFinite));assert.notDeepEqual(v.eye,v.target);}
});
test('clearance inspection follows the current vehicle location and heading without starting it',()=>{
  const v={x:12,y:2,z:-30,heading:Math.PI/2},view=studyView('clearance',v);
  assert.ok(Math.abs(view.target[0]-14.5)<1e-10);assert.ok(Math.abs(view.target[2]+30)<1e-10);assert.equal(view.eye[1],6.2);
  assert.deepEqual(v,{x:12,y:2,z:-30,heading:Math.PI/2});
});
test('the Level 09 page has no sea entrypoint, sea navigation or ocean styling',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),html=readFileSync(new URL('../../root-collapse.html',import.meta.url),'utf8'),css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
  assert.ok(!/startOcean|ocean\.js|kelp|marine/i.test(main));assert.ok(!/ocean-ui|ocean-level-link|Inverted Sea/i.test(html));assert.ok(!/\.ocean-|#ocean-/i.test(css));
  assert.equal((html.match(/data-study=/g)||[]).length,3);
});
