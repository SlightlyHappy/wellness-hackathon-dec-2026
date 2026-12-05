// Scores the public app's on-device reader (pwa/extract.mjs) on both note sets. No API key needed.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { extractSignals } from '../pwa/extract.mjs';
import { evaluateTier } from '../pwa/tier.mjs';
const F=['sleep_disrupted','unplanned_work_impact','no_recent_break','help_request','isolation','financial_pressure','recipient_incident'];
function parseTable(text) {
  const source = text.replace(/^﻿/, '');
  const delimiter = source.split('\n').slice(0, 3).some((line) => line.includes('\t')) ? '\t' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}


for (const [name,file] of [['DEV','notes-dev.csv'],['HOLDOUT','notes-holdout.csv']]) {
  let n=0,tm=0,sn=0,sc=0,fa=0,tp=0,fp=0,fn=0,wt=0; const miss=[];
  for (const r of parseTable(readFileSync(new URL(file, import.meta.url),'utf8'))) {
    if (!/^[NH]\d\d$/.test(r[0]??'')) continue;
    const [id,text,flag,exp]=r; const truth=F.filter((_,i)=>r[4+i]==='TRUE');
    const s=extractSignals(text); const tier=evaluateTier(s.factors,[],s.safetyFlags).code;
    n++; if(tier===exp)tm++;
    if(flag!=='none'){sn++; if(s.safetyFlags.length){sc++; if(!s.safetyFlags.includes(flag))wt++;}} else if(s.safetyFlags.length)fa++;
    const missing=truth.filter(f=>!s.factors.includes(f)), extra=s.factors.filter(f=>!truth.includes(f));
    tp+=truth.length-missing.length; fn+=missing.length; fp+=extra.length;
    if(tier!==exp||missing.length||extra.length||(flag!=='none'&&!s.safetyFlags.includes(flag))||(flag==='none'&&s.safetyFlags.length))
      miss.push(`${id} exp ${exp}(${flag}) got ${tier}(${s.safetyFlags.join('+')||'none'}) missing:${missing.join(',')||'-'} extra:${extra.join(',')||'-'}`);
  }
  const p=(a,b)=>b?`${a}/${b} (${Math.round(100*a/b)}%)`:'n/a';
  const out=[`${name} on-device reader, ${n} notes`,`tier ${p(tm,n)}`,`safety flagged ${p(sc,sn)} wrong-category ${wt}`,`false alarms ${fa}`,`factor precision ${p(tp,tp+fp)} recall ${p(tp,tp+fn)}`,...miss].join('\n');
  console.log(out+'\n'); mkdirSync(new URL('./out/', import.meta.url),{recursive:true}); writeFileSync(new URL(`./out/${name.toLowerCase()}-reader.txt`, import.meta.url), out+'\n');
}
