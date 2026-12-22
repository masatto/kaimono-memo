// プレゼントを作る: node tools/make_gift.js <素材フォルダ> [--out 出力先] [--reissue]
// 素材フォルダ(リポジトリの外に置く): gift.json と 1024x1024 の透過PNG 4枚
//   {"id":"sample","name":"サンプル","names":{"ko":"샘플"},"message":{"ja":"…","ko":"…"},"layers":{"idle":"idle.png",…}}
// 暗号化したファイルは gifts/ に、コードは控えのフォルダ(~/kaimono-gifts-private)に書く。コードとメッセージは画面に出さない。
// 控えの場所は環境変数 KAIMONO_PRIVATE で変えられる。--reissue は、同じ衣装を別のコードで作り直すとき。
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process'),Gift=require('../giftcode.js');
const R=fs.realpathSync(path.join(__dirname,'..')),args=process.argv.slice(2),opt=n=>{const i=args.indexOf(n);return i<0?null:args.splice(i,2)[1]};
const stop=m=>{console.error('中止:',m);process.exit(1)},inside=p=>p===R||p.startsWith(R+path.sep);
(async()=>{
 const out=path.resolve(opt('--out')||path.join(R,'gifts')),again=args.includes('--reissue'),dir=args.find(a=>!a.startsWith('--'));if(!dir)stop('素材フォルダを指定してください');
 const src=fs.realpathSync(dir),priv=path.resolve(process.env.KAIMONO_PRIVATE||path.join(os.homedir(),'kaimono-gifts-private'));
 fs.mkdirSync(priv,{recursive:true,mode:0o700});if(inside(src)||inside(fs.realpathSync(priv)))stop('素材と控えは、リポジトリの外に置いてください');
 const g=JSON.parse(fs.readFileSync(path.join(src,'gift.json'),'utf8')),book=path.join(priv,'ledger.json'),L=fs.existsSync(book)?JSON.parse(fs.readFileSync(book,'utf8')):[];
 if(!/^[a-z0-9][a-z0-9-]{0,39}$/.test(g.id||''))stop('id は半角の英小文字・数字・ハイフンにしてください');
 if(JSON.parse(fs.readFileSync(path.join(R,'wardrobe.json'),'utf8')).items.some(i=>i.id===g.id))stop('同じ id の衣装が wardrobe.json にあります');
 if(!again&&L.some(x=>x.outfit===g.id))stop('同じ id のプレゼントを作成済みです(作り直すなら --reissue)');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gift-')),images={};
 try{for(const p of Gift.POSES){const f=fs.realpathSync(path.join(src,g.layers[p]));if(!f.startsWith(src+path.sep))stop('素材フォルダの外は読みません');execFileSync('python3',[path.join(__dirname,'art.py'),f,path.join(tmp,p)],{stdio:['ignore','inherit','inherit']});images[p]=fs.readFileSync(path.join(tmp,p)).toString('base64')}}finally{fs.rmSync(tmp,{recursive:true,force:true})}
 const payload={v:1,name:g.name,names:g.names,message:g.message,images},bad=Gift.problems(payload);if(bad.length)stop(bad.join('、'));
 const code=Gift.newCode(),{id,bytes}=await Gift.seal(code,payload);
 if(JSON.stringify(await Gift.open(code,bytes))!==JSON.stringify(payload))stop('復号して確かめたところ、元と一致しませんでした');
 if(L.some(x=>x.gift===id))stop('プレゼントIDが重複しました。もう一度実行してください');
 // 先に控えを書く。ファイルだけ残ってコードが分からない、という状態を作らない
 const note=path.join(priv,`${g.id}-${id.slice(0,8)}.txt`);fs.writeFileSync(note,code+'\n',{mode:0o600,flag:'wx'});
 L.push({gift:id,outfit:g.id,at:new Date().toISOString(),code,words:[g.name,g.names.ko,...[g.message.ja,g.message.ko].flatMap(m=>m.split('\n'))].map(x=>x.trim()).filter(x=>x.length>3)});
 fs.writeFileSync(book+'.new',JSON.stringify(L,null,1),{mode:0o600});fs.renameSync(book+'.new',book);
 fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,id+'.bin'),bytes,{flag:'wx'}); // 既存のファイルは上書きしない
 console.log('作成しました:',path.join(path.basename(out),id+'.bin'),`(${bytes.length>>10}KB、復号の確認済み)`);console.log('コードの控え:',note);console.log('次に node tools/check.js を実行してください');
})().catch(e=>stop(e.code==='ENOENT'?'ファイルがありません: '+e.path:e.message));
