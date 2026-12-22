// セリフのJSONを検査し、lines.js の LINES を差し替える: node tools/import_lines.js <セリフ.json>(RATES はそのまま残す)
const fs=require('fs'),path=require('path'),Voice=require('../voice.js'),F=path.join(__dirname,'..','lines.js');
let a;try{a=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))}catch(e){console.error('読めません:',e.message);process.exit(1)}
const L=Array.isArray(a)?a:a.lines,E=Voice.problems(L);for(const e of E)console.error('誤り:',e);if(E.length)process.exit(1);
const rows=L.map(({id,on,ja,ko,face,rare})=>JSON.stringify({id,on,ja,ko,face,rare})).join(',\n'),s=fs.readFileSync(F,'utf8'),i=s.indexOf('const LINES=['),j=s.indexOf('\n];',i);
fs.writeFileSync(F,s.slice(0,i)+'const LINES=[\n'+rows+s.slice(j));console.log(`取り込みました: ${L.length}種類。次は node tools/check.js --fix`);
