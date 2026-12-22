// 保存データの読み書き。画面には触れない(tests/unit.js から単体で確認できる)。
// すべてを KEY ひとつにまとめ、1回の書き込みで保存する。
const Store=(()=>{
const KEY='kaimono:data',OLD='kaimono-v1',PREV='kaimono:before',BROKEN='kaimono:broken',V=3,MAX_HIST=300;
const ID=/^[a-z0-9][a-z0-9-]{0,39}$/;
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;
const fail=code=>{throw Object.assign(new Error(code),{code})};
const blank=()=>({v:2,rev:0,settings:{lang:'',backupStamps:0,backupAt:''},
 shopping:{tripId:newId(),items:[],hist:[],cats:{},order:[]},
 rewards:{stamps:0,wear:'',unseen:[],owned:{},gifts:{},counts:{pats:0}},lastTrip:null});

// 形を確かめる。知らない衣装IDや追加項目は消さずに残す。
const items=a=>{if(!Array.isArray(a)||a.length>2000)fail('bad');return a.map(i=>{if(!obj(i)||typeof i.name!=='string'||!i.name.trim())fail('bad');
 return{...i,id:typeof i.id==='string'&&i.id?i.id:newId(),name:i.name.slice(0,200),qty:typeof i.qty==='string'?i.qty.slice(0,40):'',done:i.done===true}})};
const check=o=>{
 if(!obj(o)||!count(o.v))fail('bad');if(o.v>V)fail('newer');
 const b=blank(),s=o.shopping,r=o.rewards;if(![2,3].includes(o.v)||!obj(s)||!obj(r)||!count(r.stamps)||!obj(r.owned))fail('bad');
 if(!Array.isArray(s.hist))fail('bad');
 const hist=s.hist.map(h=>{if(!obj(h)||typeof h.name!=='string')fail('bad');return{...h,n:count(h.n)?h.n:0}});
 const owned=Object.fromEntries(Object.entries(r.owned).filter(([k,x])=>ID.test(k)&&obj(x)));
 const l=o.lastTrip;
 // 在庫方式は v3。旧版がチェック済み商品を削除してしまわないよう、切替時だけ版を上げる。
 const stock=o.v===3&&s.stock===true,checkedItems=a=>items(a).map(i=>{if(stock)i.pending=i.done&&i.pending===true;else delete i.pending;return i});
 return{...o,rev:count(o.rev)?o.rev:0,settings:{...b.settings,...(obj(o.settings)?o.settings:{})},
  shopping:{...b.shopping,...s,...(o.v===3||Object.hasOwn(s,'stock')?{stock}:{}),tripId:typeof s.tripId==='string'&&s.tripId?s.tripId:newId(),items:checkedItems(s.items),hist,
   cats:obj(s.cats)?Object.fromEntries(Object.entries(s.cats).filter(([,c])=>typeof c==='string')):{},order:Array.isArray(s.order)?s.order.filter(x=>typeof x==='string'):[]},
  rewards:{...b.rewards,...r,owned,wear:typeof r.wear==='string'&&(!r.wear||ID.test(r.wear))?r.wear:'',
   unseen:Array.isArray(r.unseen)?[...new Set(r.unseen)].filter(x=>Object.hasOwn(owned,x)):[],gifts:obj(r.gifts)?r.gifts:{},counts:{...b.rewards.counts,...(obj(r.counts)?r.counts:{})}},
  lastTrip:obj(l)&&typeof l.id==='string'?{id:l.id,undoable:l.undoable===true&&r.stamps>0,items:l.undoable===true?checkedItems(l.items):[],...(l.undoable===true&&obj(l.tally)?{tally:tallyOf(l.tally)}:{})}:null}};
// 直前の完了で足した数。取消のときに同じだけ引く
const tallyOf=x=>obj(x)?Object.fromEntries(Object.entries(x).filter(([k,n])=>/^[a-z]{1,20}$/.test(k)&&count(n))):{};
// 以前の形(kaimono-v1)から変換する。元のデータには触れない。
const fromOld=o=>{if(!obj(o)||!Array.isArray(o.items))fail('bad');const b=blank();
 return check({...b,settings:{...b.settings,lang:o.lang==='ko'?'ko':'ja'},
  shopping:{...b.shopping,items:o.items,hist:Array.isArray(o.hist)?o.hist:[],cats:o.cats,order:o.order},
  rewards:{...b.rewards,stamps:count(o.stamps)?o.stamps:0,wear:o.wear}})};

// unsaved: 起動時のデータ(移行した内容など)をまだ一度も書けていない
let box=null,state=blank(),locked=false,memory=false,unsaved=false;
const parse=raw=>{let o;try{o=JSON.parse(raw)}catch{fail('bad')}return check(o)};
// 書き込みに成功したときだけ画面側の状態を差し替える
const write=next=>{if(!memory)box.setItem(KEY,JSON.stringify(next));state=next;unsaved=false};
// 最新の保存内容。読めない(read)・壊れている(bad)・新しい形式(newer)ときは例外にして、上書きさせない。
// 保存がまだない(null)ときだけ、手元の内容を元にする。
const latest=()=>{if(memory)return state;let raw;try{raw=box.getItem(KEY)}catch{fail('read')}if(raw===null)return state;
 try{return parse(raw)}catch(e){if(e.code==='bad')try{box.setItem(BROKEN,raw)}catch{}throw e}};

const api={
 get state(){return state},get memory(){return memory},get locked(){return locked},get unsaved(){return unsaved},KEY,V,newId,
 // 戻り値: new(初めて) / ok / migrated / unsaved(移行した内容を保存できていない) / broken / newer
 init(storage){box=storage;locked=memory=unsaved=false;state=blank();let raw,old;
  try{raw=box.getItem(KEY);old=box.getItem(OLD)}catch{memory=true;return'new'}
  if(raw!==null){try{state=parse(raw);return'ok'}catch(e){locked=true;
   if(e.code==='newer')return'newer';try{box.setItem(BROKEN,raw)}catch{}return'broken'}}
  if(old===null)return'new';
  let next;try{next=fromOld(JSON.parse(old))}catch{locked=true;return'broken'}
  return this.begin(next)?'migrated':'unsaved'},
 // 起動時の内容を用意する。書けなくても画面では使い、次の保存か次回の起動でやり直す
 begin(next){try{write(next);return true}catch{state=next;unsaved=true;return false}},
 // 最新の保存内容を読み直してから fn で変更し、まとめて書く。fn が false を返したら何もしない。
 update(fn){if(locked)return{ok:false,code:'locked'};let next,value;
  try{next=structuredClone(latest());value=fn(next)}catch(e){if(typeof e.code==='string')return{ok:false,code:e.code};throw e}
  if(value===false)return{ok:true,value};next.rev++;
  const h=next.shopping.hist;while(h.length>MAX_HIST){let m=0;for(let i=1;i<h.length-1;i++)if(h[i].n<h[m].n)m=i;h.splice(m,1)}
  try{write(next)}catch{return{ok:false,code:'write'}}return{ok:true,value}},
 reload(){try{state=latest()}catch{}return state},
 // 壊れたデータは BROKEN に控えてあるので、はじめから使ってもよい
 startOver(){if(!locked)try{box.setItem(PREV,JSON.stringify(state))}catch{}locked=false;state=blank();try{write(state);return true}catch{locked=true;return false}},

 // --- 買い物の完了と取消 ---
 // 登録済みの品名・数量・売り場・履歴には触れない。通常方式からのチェックは在庫状態に引き継ぎ、購入として再計上しない。
 setStock(d,on){const s=d.shopping;if((s.stock===true)===on)return false;d.v=3;s.stock=on;
  for(const i of s.items){if(on)i.pending=false;else{i.done=i.done&&i.pending===true;delete i.pending}}
  s.tripId=newId();this.touch(d);return true},
 touch(d){if(d.lastTrip)d.lastTrip={id:d.lastTrip.id,undoable:false,items:[]}},
 // tally(買った商品)は {items:3,veg:1} のような行数を返す。数えるのはここだけで、チェックの付け外しでは数えない
 finish(d,tripId,tally){const s=d.shopping,stock=s.stock===true,bought=s.items.filter(i=>i.done&&(!stock||i.pending===true));if(s.tripId!==tripId||!bought.length)return false;
  const n=tally?tallyOf(tally(bought)):{},c=d.rewards.counts;for(const k in n)c[k]=(count(c[k])?c[k]:0)+n[k];
  d.lastTrip={id:tripId,undoable:true,items:structuredClone(s.items),tally:n};
  s.items=stock?s.items.map(i=>({...i,pending:false})):s.items.filter(i=>!i.done);s.tripId=newId();d.rewards.stamps++;return true},
 undoFinish(d,tripId){const l=d.lastTrip;if(!l||!l.undoable||l.id!==tripId)return false;
  d.shopping.items=l.items;d.shopping.tripId=l.id;d.rewards.stamps=Math.max(0,d.rewards.stamps-1);
  const c=d.rewards.counts;for(const[k,n]of Object.entries(tallyOf(l.tally)))c[k]=Math.max(0,(count(c[k])?c[k]:0)-n);d.lastTrip=null;return true},
 // 衣装は1着につき1回だけ。戻り値は今回増えたID。quiet(移行・復元の直後)でも、隠しミッションの衣装には NEW を付ける
 award(d,ids,quiet){const r=d.rewards,got=ids.filter(([id])=>!Object.hasOwn(r.owned,id));if(!got.length)return false;
  for(const[id,by]of got){r.owned[id]={at:new Date().toISOString(),by};if(!quiet||by==='count'||by==='owned')r.unseen.push(id)}return got.map(g=>g[0])},

 // --- バックアップ ---
 exportText(app){return JSON.stringify({app:'kaimono',type:'backup',appVersion:app,at:new Date().toISOString(),data:state})},
 // 検査だけ行い、保存内容は変えない
 readBackup(text){const a=text.indexOf('{'),b=text.lastIndexOf('}');let o;try{o=JSON.parse(text.slice(a,b+1))}catch{fail('bad')}
  if(!obj(o))fail('bad');if(o.app==='kaimono'){if(o.type!=='backup'||!obj(o.data))fail('bad');return{at:typeof o.at==='string'?o.at:'',data:check(o.data)}}
  if(!('v'in o)&&Array.isArray(o.items))return{at:'',data:fromOld(o)};fail('bad')},
 // 今のデータを PREV に控えてから差し替える。途中で失敗しても今のデータは残る。
 restore(data){try{if(!memory){const raw=box.getItem(KEY);if(raw!==null&&!locked){let now=raw;try{parse(raw)}catch{now=JSON.stringify(state)}box.setItem(PREV,now)}}
  write(check({...structuredClone(data),rev:Math.max(state.rev,data.rev)+1}));locked=false;return true}catch{return false}},
 previous(){try{const raw=box.getItem(PREV);return raw===null?null:parse(raw)}catch{return null}},
};
return api})();
if(typeof module!=='undefined')module.exports=Store;
