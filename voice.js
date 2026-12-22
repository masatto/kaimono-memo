// セリフの検査と選び方。画面には触れない(tests/unit.js から単体で確認できる)
const Voice=(()=>{
const HELLO=['helloMorning','helloDay','helloEvening','helloNight','helloLate'],FOOD=['addBread','addSnack','addFruit','addVeg'],IDLE=['idleEmpty','idleList','idleRest','idleDone'];
const EVENTS=[...HELLO,'pat','patMany','add',...FOOD,'check','last1','all','finish','wear',...IDLE];
const ITEM=new Set(['add','check',...FOOD]),FACES=['please','shy','yum','love','tilt','sleep'],MAX=20;
const rate=on=>HELLO.includes(on)?'hello':FOOD.includes(on)?'food':IDLE.includes(on)?'idle':on;
const uses=l=>/\{item\}/.test(l.ja+l.ko);
const problems=L=>{const E=[],seen=new Set();if(!Array.isArray(L))return['全体が配列ではありません'];
 L.forEach((l,n)=>{const at=typeof l?.id==='string'?l.id:`${n+1}番目`,bad=m=>E.push(`セリフ ${at}: ${m}`);
  if(!/^[a-z0-9][a-z0-9-]{0,39}$/.test(l?.id||''))return bad('id は半角の英小文字・数字・ハイフンにしてください');if(seen.has(l.id))bad('id が重複しています');seen.add(l.id);
  if(!EVENTS.includes(l.on))bad(`on「${l.on}」は知らない出来事です`);if(l.face!==undefined&&!FACES.includes(l.face))bad(`face「${l.face}」は知らない表情です`);if(l.rare!==undefined&&typeof l.rare!=='boolean')bad('rare は true か false にしてください');
  for(const k of['ja','ko']){const s=l[k];if(typeof s!=='string'||!s.trim()){bad(`${k} がありません`);continue}
   const c=[...s.replaceAll('{item}','').replace(/\n/g,'')].length;if(c>MAX)bad(`${k} が${c}文字です(${MAX}文字まで)`);if((s.match(/\n/g)||[]).length>1)bad(`${k} の改行は1つまでです`);
   if(/[{}]/.test(s.replaceAll('{item}','')))bad(`${k} に使えない { } があります`);if(s.includes('{item}')&&!ITEM.has(l.on))bad(`${k}: {item} は追加とチェックでだけ使えます`)}
  if(typeof l.ko==='string'&&/\{item\}[가-힣]/.test(l.ko))bad('ko: {item} の直後に助詞を付けないでください')});
 for(const on of EVENTS)if(!IDLE.includes(on)&&!L.some(l=>l?.on===on&&!uses(l)))E.push(`${on}: {item} を使わないセリフが1つ以上必要です`);return E};
// 時刻から、あいさつの種類を決める(深夜は隠しミッションと同じ 0:00〜4:59)
const hello=h=>h<5?'helloLate':h<11?'helloMorning':h<16?'helloDay':h<19?'helloEvening':'helloNight';
// 同じ出来事のセリフを混ぜて1つずつ出し、一巡するまで同じものを出さない。境目でも続けない。rare は約5分の1だけ混ぜる
const talker=(L,rates,{rnd=Math.random,last={}}={})=>{const bags={};
 const deal=(on,item)=>{const all=L.filter(l=>l.on===on&&(item||!uses(l))),key=on+(item?'+':'');if(!all.length)return null;
  for(let k=0;k<2;k++){const b=bags[key]||[],i=b.findIndex(l=>l.id!==last[on]);if(i>=0)return b.splice(i,1)[0];
   let n=all.filter(l=>!l.rare||rnd()<.2);if(!n.some(l=>l.id!==last[on]))n=all;for(let i=n.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[n[i],n[j]]=[n[j],n[i]]}bags[key]=[...n]}return all[0]};
 // 戻り値は {id,ja,ko,face} か、今回は黙っているとき null
 return{last,say(on,item){if(rnd()>=(rates[rate(on)]??1))return null;const l=deal(on,item);if(!l)return null;last[on]=l.id;const c=[...(item||'')],s=c.length>8?c.slice(0,7).join('')+'…':item;const put=x=>x.replaceAll('{item}',()=>s);return{id:l.id,ja:put(l.ja),ko:put(l.ko),face:l.face}}}};
return{EVENTS,HELLO,FACES,problems,hello,talker}})();
if(typeof module!=='undefined')module.exports=Voice;
