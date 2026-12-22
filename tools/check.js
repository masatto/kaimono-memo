// 公開前の検査: node tools/check.js(--fix でアプリの版番号も更新する)
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process');
const R=path.join(__dirname,'..'),C=require('../catalog.js'),read=f=>fs.readFileSync(path.join(R,f));
const E=[],W=[];let c;
try{c=JSON.parse(read('wardrobe.json'));E.push(...C.problems(c))}catch(e){E.push('wardrobe.json が読めません: '+e.message)}
if(!E.length){
 const used=new Set([c.base,c.faces||{},...c.items.map(i=>i.layers)].flatMap(Object.values));
 for(const f of used){const p=path.join(R,f);if(!fs.existsSync(p)){E.push('画像がありません: '+f);continue}
  const b=fs.readFileSync(p);if(b.toString('latin1',0,4)!=='RIFF'||b.toString('latin1',8,12)!=='WEBP')E.push('WebP画像ではありません: '+f);if(b.length>150e3)W.push(`画像が重めです(${b.length>>10}KB): ${f}`)}
 for(const f of fs.readdirSync(path.join(R,'bori')))if(!used.has('bori/'+f))W.push('使われていない画像: bori/'+f);
 let old;try{old=JSON.parse(execFileSync('git',['show','origin/main:wardrobe.json'],{cwd:R,stdio:['ignore','pipe','ignore']}))}catch{}
 if(old){for(const i of old.items)if(!c.items.some(x=>x.id===i.id))E.push(`公開済みの衣装「${i.id}」は消さず、enabled:false にしてください`);
  if(JSON.stringify(old)!==JSON.stringify(c)&&c.dataVersion<=old.dataVersion)E.push(`dataVersion を ${old.dataVersion+1} 以上にしてください`)}
}
// --- セリフ ---
try{E.push(...require('../voice.js').problems(require('../lines.js').LINES))}catch(e){E.push('lines.js が読めません: '+e.message)}
// --- プレゼント: 暗号化したファイルだけが入っているか、秘密が混じっていないか(見つけた内容そのものは表示しない) ---
const git=(...a)=>{try{return execFileSync('git',a,{cwd:R,maxBuffer:1e8,stdio:['ignore','pipe','ignore']}).toString()}catch{return''}},G=require('../giftcode.js');
const files=git('ls-files','-co','--exclude-standard','-z').split('\0').filter(f=>f&&fs.existsSync(path.join(R,f)));
for(const f of files.filter(f=>f.startsWith('gifts/'))){const b=read(f);if(!/^gifts\/[0-9a-f]{32}\.bin$/.test(f)||b.toString('latin1',0,8)!==G.MAGIC||b.length%G.BLOCK)E.push('gifts/ に、暗号化したプレゼント以外のファイルがあります: '+f)}
for(const l of git('ls-tree','-r','origin/main','gifts/').split('\n').filter(Boolean)){const[,,h,f]=l.split(/\s+/);if(!fs.existsSync(path.join(R,f))||git('hash-object',f).trim()!==h)E.push('公開済みのプレゼントは、消したり変えたりしないでください(復元できなくなります): '+f)}
for(const f of files)if(/\.(png|jpe?g|psd|zip)$/i.test(f)&&!/^icon-bori-\d+\.png$/.test(f))E.push('元の素材が入っています: '+f);
let secrets=[];try{secrets=JSON.parse(fs.readFileSync(path.join(process.env.KAIMONO_PRIVATE||path.join(require('os').homedir(),'kaimono-gifts-private'),'ledger.json'))).flatMap(x=>[x.code,...x.words])}catch{}
const leak=(s,at)=>{if((s.match(/BORI(-[0-9A-Z]{4}){5}/gi)||[]).some(x=>!/^BORI(-X{4}){5}$/i.test(x)))E.push('プレゼントコードらしい文字があります: '+at);if(secrets.some(w=>s.includes(w)))E.push('プレゼントの名前・メッセージ・コードが書かれています: '+at)};
for(const f of files)if(!/\.(webp|png|bin)$/.test(f))leak(read(f).toString(),f);
leak(git('log','origin/main..HEAD','--format=%B'),'まだ公開していないコミットの説明文');
// アプリ本体が変わったら sw.js の版番号も変わる(衣装だけの追加では変わらない)
const sw=read('sw.js').toString(),m=sw.match(/VERSION='([^']*)'/),core=sw.match(/CORE=\[([^\]]*)\]/)[1].match(/'[^']+'/g).map(x=>x.slice(1,-1)).filter(f=>f!=='./'&&f!=='wardrobe.json');
const h=crypto.createHash('sha256').update(sw.replace(m[0],''));for(const f of core)h.update(f).update(read(f));const v=h.digest('hex').slice(0,10);
if(m[1]!==v){if(process.argv.includes('--fix')){fs.writeFileSync(path.join(R,'sw.js'),sw.replace(m[0],`VERSION='${v}'`));console.log('アプリの版番号を更新:',v)}else E.push('アプリ本体が変わっています。node tools/check.js --fix を実行してください')}
for(const w of W)console.log('注意:',w);for(const e of E)console.log('誤り:',e);
console.log(E.length?`${E.length}件の誤りがあります`:`問題ありません(衣装 ${c.items.length}着、dataVersion ${c.dataVersion})`);process.exit(E.length?1:0);
