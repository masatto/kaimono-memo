// 衣装の定義(wardrobe.json)を読む・検査する・解放条件を判定する。画面には触れない。
const Catalog=(()=>{
const POSES=['idle','nap','jump','cheer'],ID=/^[a-z0-9][a-z0-9-]{0,39}$/,PATH=/^bori\/[A-Za-z0-9._-]+\.webp$/;
const day=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const pics=(l,at,E)=>{for(const p of POSES)if(!obj(l)||typeof l[p]!=='string'||!PATH.test(l[p]))E.push(`${at}: ${p} の画像の指定がありません`)};
const text=(m,at,E)=>{if(m!==undefined&&(!obj(m)||typeof m.ja!=='string'||typeof m.ko!=='string'))E.push(`${at}: message には ja と ko が必要です`)};
// unlock がなければ、これまでどおり stamps をスタンプ条件として読む
const unlock=i=>i.unlock||{type:'stamp',count:i.stamps};
const problems=c=>{const E=[],seen=new Set();
 if(!obj(c)||!Array.isArray(c.items))return['全体の形が正しくありません'];
 if(c.schema!==2)E.push('schema は 2 にしてください');
 if(!Number.isSafeInteger(c.dataVersion)||c.dataVersion<1)E.push('dataVersion は1以上の整数にしてください');
 pics(c.base,'base',E);
 if(c.faces!==undefined&&(!obj(c.faces)||!Object.entries(c.faces).every(([k,f])=>/^[a-z]{1,20}$/.test(k)&&typeof f==='string'&&PATH.test(f))))E.push('faces の画像の指定が正しくありません');
 c.items.forEach((i,n)=>{const at=obj(i)&&typeof i.id==='string'?i.id:`${n+1}番目`;if(!obj(i)||!ID.test(i.id)){E.push(`${at}: id は半角の英小文字・数字・ハイフンにしてください`);return}
  if(i.id.startsWith('gift-'))E.push(`${at}: gift- で始まる id はプレゼント用なので使えません`);
  if(seen.has(i.id))E.push(`${at}: id が重複しています`);seen.add(i.id);
  if(typeof i.name!=='string'||!i.name||!obj(i.names)||typeof i.names.ko!=='string'||!i.names.ko)E.push(`${at}: 日本語名(name)と韓国語名(names.ko)が必要です`);
  pics(i.layers,at,E);text(i.message,at,E);const u=unlock(i);
  if(!obj(u)||typeof u.type!=='string')E.push(`${at}: 解放条件がありません`);
  else if(u.type==='stamp'&&!(Number.isSafeInteger(u.count)&&u.count>0))E.push(`${at}: スタンプ数は1以上の整数にしてください`);
  else if(u.type==='count'&&!(KINDS.includes(u.of)&&Number.isSafeInteger(u.count)&&u.count>0))E.push(`${at}: of は ${KINDS.join('・')} のどれか、count は1以上の整数にしてください`);
  else if(u.type==='owned'&&!(Array.isArray(u.ids)&&u.ids.length&&new Set(u.ids).size===u.ids.length&&u.ids.every(x=>x!==i.id&&c.items.some(y=>obj(y)&&y.id===x))))E.push(`${at}: ids には、定義にある他の衣装の id を重複なく並べてください`);
  else if(u.type==='date'&&!(day(u.from)&&day(u.to)&&u.from<=u.to))E.push(`${at}: 日付は 2026-12-24 の形で、from を to 以前にしてください`)});
 return E};
// 隠しミッションで使える記録。trips は買い物完了の回数(スタンプ)
const KINDS=['pats','trips','items','bread','fruit','veg','night'];
const sameArt=(a,b)=>POSES.every(p=>a.layers[p]===b.layers[p]); // 画像が同じなら、名前や条件の変更は採用してよい
const today=now=>new Date(now+9*36e5).toISOString().slice(0,10); // 日本・韓国の日付(UTC+9)
const met=(i,stamps,now,r)=>{if(i.enabled===false)return false;const u=unlock(i);
 if(u.type==='stamp')return stamps>=u.count;if(u.type==='date'){const d=today(now);return d>=u.from&&d<=u.to}
 if(u.type==='count')return(u.of==='trips'?stamps:r?.counts?.[u.of]||0)>=u.count;if(u.type==='owned')return u.ids.every(x=>Object.hasOwn(r?.owned||{},x));return false}; // 知らない条件は未達成
return{POSES,KINDS,problems,unlock,met,today,
 stampsFor:i=>unlock(i).type==='stamp'?unlock(i).count:0,
 // r は保存データの rewards。隠しミッション(count・owned)の判定に使う
 earned:(c,stamps,now,r)=>c.items.filter(i=>met(i,stamps,now,r)).map(i=>[i.id,unlock(i).type]),
 // 画面に出す衣装。秘密・停止中・スタンプ以外は、もらうまで出さない
 visible:(c,owned)=>c.items.filter(i=>Object.hasOwn(owned,i.id)||(i.enabled!==false&&!i.secret&&unlock(i).type==='stamp')).sort((a,b)=>(a.order??1e6)-(b.order??1e6)),
 // 新しい定義のうち、画像が揃った衣装だけを採用する。ready の戻り値は 'stored'(端末に保存済み) / 'fetched'(取得できたが保存できない) / ''(取得できない)
 // 前の定義がある衣装は、新しい画像を保存できたときだけ置き換える(オフラインで消えないように)
 async merge(next,prev,ready){const items=[];const old=new Map((prev?.items||[]).map(i=>[i.id,i]));
  const base=await ready(Object.values(next.base))==='stored'?next.base:prev?.base||next.base;
  for(const i of next.items){const r=await ready(Object.values(i.layers)),o=old.get(i.id);if(r==='stored'||r&&!o)items.push(i);else if(o)items.push(sameArt(i,o)?i:o)}
  // 表情は、揃わなければ前のものを使う(なければ普段の顔になる)
  const faces=next.faces&&await ready(Object.values(next.faces))?next.faces:prev?.faces;
  return{...next,base,faces,items}}}})();
if(typeof module!=='undefined')module.exports=Catalog;
