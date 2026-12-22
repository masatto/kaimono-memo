// node tests/tools.js — プレゼント作成ツールと公開前検査の確認。リポジトリを複製した一時フォルダで行う(要 Python と Pillow)
const fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert'),{spawnSync,execFileSync}=require('child_process');
// git worktree の中では、複製した先のコミットが本物のブランチに入ってしまうので動かさない
if(!fs.statSync(path.join(__dirname,'../.git')).isDirectory()){console.log('FAIL git worktree の中では実行できません。git clone した場所で実行してください');process.exit(1)}
const T=fs.mkdtempSync(path.join(os.tmpdir(),'kaimono-tools-')),R=path.join(T,'repo'),SRC=path.join(T,'src'),PRIV=path.join(T,'priv'),env={...process.env,KAIMONO_PRIVATE:PRIV};
fs.cpSync(path.join(__dirname,'..'),R,{recursive:true,filter:f=>!f.includes('node_modules')});fs.mkdirSync(SRC);fs.rmSync(path.join(R,'tests/tools.js')); // 見本の文章が書かれたこのファイル自身は、検査の対象から外す
const run=(f,...a)=>{const r=spawnSync('node',[path.join(R,'tools',f),...a],{env,encoding:'utf8'});return{ok:r.status===0,out:r.stdout+r.stderr}};
execFileSync('python3',['-c',"import sys\nfrom PIL import Image,ImageDraw\nfor p in('idle','nap','jump','cheer'):\n i=Image.new('RGBA',(1024,1024));ImageDraw.Draw(i).ellipse((300,100,700,400),fill='red');i.save(sys.argv[1]+'/'+p+'.png')",SRC]);
const spec=o=>fs.writeFileSync(path.join(SRC,'gift.json'),JSON.stringify({id:'dummy',name:'ひみつの見本',names:{ko:'비밀 견본'},message:{ja:'これは秘密の文章です',ko:'이것은 비밀 문장이에요'},layers:Object.fromEntries(['idle','nap','jump','cheer'].map(p=>[p,p+'.png'])),...o}));
const put=(f,s)=>{fs.writeFileSync(path.join(R,f),s);return()=>fs.rmSync(path.join(R,f))};
(async()=>{try{
 const G=require('../giftcode.js'),dir=path.join(R,'gifts'),had=new Set(fs.existsSync(dir)?fs.readdirSync(dir):[]);assert.ok(run('check.js').ok,run('check.js').out);
 spec({});let r=run('make_gift.js',SRC);assert.ok(r.ok,r.out);assert.doesNotMatch(r.out,/BORI-|秘密|비밀|ひみつ/);
 const files=()=>fs.readdirSync(dir).filter(f=>!had.has(f)), // このテストで作った分
  [f]=files(),note=fs.readdirSync(PRIV).find(x=>x.endsWith('.txt')),code=fs.readFileSync(path.join(PRIV,note),'utf8').trim(),p=await G.open(code,new Uint8Array(fs.readFileSync(path.join(R,'gifts',f))));assert.equal(p.name,'ひみつの見本');assert.equal(fs.statSync(path.join(PRIV,note)).mode&0o77,0);assert.ok(run('check.js').ok,run('check.js').out);console.log('ok   作成し、控えのコードで開ける。画面に秘密を出さない');
 r=run('make_gift.js',SRC);assert.ok(!r.ok&&/作成済み/.test(r.out));assert.equal(files().length,1);assert.ok(run('make_gift.js',SRC,'--reissue').ok);assert.equal(files().length,2);spec({id:'beret'});assert.match(run('make_gift.js',SRC).out,/wardrobe.json/);spec({id:'other',message:{ja:'だけ'}});assert.ok(!run('make_gift.js',SRC).ok);
 fs.cpSync(SRC,path.join(R,'src'),{recursive:true});assert.match(run('make_gift.js',path.join(R,'src')).out,/リポジトリの外/);assert.match(run('check.js').out,/元の素材/);fs.rmSync(path.join(R,'src'),{recursive:true});assert.equal(files().length,2);console.log('ok   重複・不足・置き場所の誤りを断り、既存のファイルを変えない');
 for(const[n,s]of[['a.md','メモ: '+code],['b.md','ひみつの見本'],['c.js','// 이것은 비밀 문장이에요'],['d.txt',G.newCode()]]){const un=put(n,s);r=run('check.js');assert.ok(!r.ok,n);assert.doesNotMatch(r.out,/BORI-|秘密の文|비밀/);un()}
 let un=put('gifts/plain.json','{}');assert.match(run('check.js').out,/暗号化したプレゼント以外/);un();un=put('gifts/'+'a'.repeat(32)+'.bin','x');assert.ok(!run('check.js').ok);un();
 const git=(...a)=>execFileSync('git',a,{cwd:R,stdio:'pipe'});git('-c','user.name=t','-c','user.email=t@example.com','commit','--allow-empty','-qm','ひみつの見本を追加');assert.match(run('check.js').out,/説明文/);git('reset','-q','--soft','HEAD~1');
 git('add','-A');git('-c','user.name=t','-c','user.email=t@example.com','commit','-qm','x');git('update-ref','refs/remotes/origin/main','HEAD');assert.ok(run('check.js').ok,run('check.js').out);fs.rmSync(path.join(R,'gifts',f));assert.match(run('check.js').out,/消したり変えたり/);console.log('ok   コード・文章・元素材の混入と、公開済みファイルの削除を見つける');
}catch(e){console.log('FAIL',e.stack);process.exitCode=1}finally{fs.rmSync(T,{recursive:true,force:true})}})();
