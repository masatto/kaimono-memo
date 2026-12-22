// ボリ: 表情、着せ替え画面、衣装の定義の読み込みと更新
// trusted: CAT が画像まで準備できた定義かどうか
let CAT=null,trusted=false,sel=null,fresh=[],calm;
const rw=()=>Store.state.rewards,outfit=id=>id?.startsWith('gift-')?giftOutfit(id):CAT?.items.find(i=>i.id===id),outName=i=>ko()?i.names.ko:i.name;
const pic=f=>`<img src="${f}" alt="" width="504" height="510">`;
// 本体 → 顔 → 衣装の順に同じ枠で重ねる。知らない衣装や、読めない画像は出さない。顔(表情)は座りポーズ専用
const pup=(pose,o,w,face='')=>{if(!CAT)return'';const x=pic(CAT.base[pose]),in_=x+(pose==='idle'&&CAT.faces?.[face]?pic(CAT.faces[face]):'')+(o?.layers?pic(o.layers[pose]):'');
 // 首をかしげるときは、カゴは動かさず体だけを傾ける(同じ絵を、カゴと体に切り分けて重ねる)
 return`<span class="pup${face?' f-'+face:''}" style="width:${w>0?w+'px':w}">${face==='tilt'?`${x}<span class="lean">${in_}</span>`:in_}</span>`};
document.addEventListener('error',e=>{if(e.target.matches?.('.pup img+img'))e.target.remove()},true);
// --- ひとことと動き ---
// said: いまの反応 {on, line(黙っているときは null), sig}。出すのは1つだけで、次の操作が来たら置き換える(ためない)
let said=null,idle={},pats=[];
const HAPPY=['check','last1','all','finish','wear'],IDLES={idleEmpty:'sHi',idleList:'sGo',idleRest:'sForget',idleDone:'sEnd'};
const SAID='kaimono:said'; // 最後のあいさつ。開き直しても同じものを続けないためだけに使う(消えても困らない)
const voice=(()=>{let id='';try{id=localStorage.getItem(SAID)||''}catch{}return Voice.talker([...LINES,...Object.entries(IDLES).map(([on,k])=>({id:'base-'+on.toLowerCase(),on,ja:TXT[k][0],ko:TXT[k][1]}))],RATES,{last:Object.fromEntries(Voice.HELLO.map(k=>[k,id]))})})();
const mood=()=>{const a=Store.state.shopping.items,todo=a.filter(i=>!i.done).length;return{todo,sig:todo+'/'+a.length+'/'+Store.state.shopping.tripId,on:!a.length?'idleEmpty':!todo?'idleDone':todo<a.length?'idleRest':'idleList'}};
const drawPet=hop=>{const m=mood(),l=ko()?'ko':'ja';if(said&&said.sig!==m.sig)said=null; // リストが変わったら、前の反応はもう合わない
 if(idle.on!==m.on)idle={on:m.on,line:voice.say(m.on)}; // 普段のひとことは、状態が変わったときだけ選び直す
 const line=said?.line||idle.line,text=line?line[l]:t(IDLES[m.on]);if($('say').textContent!==text)$('say').textContent=text;
 let pose=m.on==='idleEmpty'?'nap':'idle',face=line?.face||'';
 if(said){if(HAPPY.includes(said.on)&&!(said.on==='wear'&&face)||!face&&!said.on.startsWith('add')){pose=m.todo||said.on.startsWith('hello')?'jump':'cheer';face=''}else pose='idle'}
 if(face==='sleep')pose='nap';
 const h=pup(pose,outfit(rw().wear),'100%',face),p=$('pet'),swap=p.dataset.h!==h;if(swap){p.innerHTML=h;p.dataset.h=h}
 if(hop===true||swap)p.classList.remove('yay');if(hop===true){void p.offsetWidth;p.classList.add('yay')}
 $('dot').hidden=!rw().unseen.length};
const settle=ms=>{clearTimeout(calm);calm=setTimeout(()=>{said=null;drawPet()},ms)};
// 出来事に反応する。喜ぶ動きは、しゃべらないときも出す
const react=(on,item)=>{const line=voice.say(on,item);said=line||HAPPY.includes(on)?{on,line,sig:mood().sig,at:performance.now()}:null;drawPet(!!said);settle(on.startsWith('hello')?4000:2600)};
const hello=()=>{react(Voice.hello(new Date().getHours()));try{if(said?.line)localStorage.setItem(SAID,said.line.id)}catch{}};
// 3秒以内に5回なでたら「連続なで」。連打中はセリフを変えすぎず、動きだけ返す
const patted=()=>{const n=performance.now();pats=[...pats.filter(x=>n-x<3000),n].slice(-5);const on=pats.length===5?'patMany':'pat';
 if(said?.on===on&&n-said.at<(on==='pat'?600:2600)){drawPet(true);settle(2600)}else react(on)};
// なでて衣装が届いても画面は開かない(連打中の押し間違いを防ぐ)。お知らせだけ出す
const pat=()=>{const r=Store.update(d=>{d.rewards.counts.pats=(d.rewards.counts.pats||0)+1;return grant(d)||null});if(r.value)tip();patted()};

// 衣装名を「にんじんボ/リ」のように切らないための、折り返してよい場所(ことばの切れ目)
const wbr=s=>s.replace(/(.)ボリ$/,'$1\nボリ').replace(/([ぁ-ん一-龠])([ァ-ヶ]{2})/g,'$1\n$2').replace(/([ァ-ヶー])([一-龠])/g,'$1\n$2').split('\n').flatMap((x,i)=>i?[el('wbr'),x]:[x]);
// 達成メッセージは文ごとに行を分ける。書いた人が改行を入れてあるものは、そのまま出す
const sentences=s=>s.includes('\n')?s:s.replace(/([!?！？。.])[ \u3000]+/g,'$1\n');
const LOCK='M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z',PAW='<svg viewBox="0 0 40 40"><ellipse cx="20" cy="27" rx="10" ry="8"/><ellipse cx="7" cy="18" rx="4" ry="5"/><ellipse cx="15" cy="10" rx="4" ry="5.5"/><ellipse cx="25" cy="10" rx="4" ry="5.5"/><ellipse cx="33" cy="18" rx="4" ry="5"/></svg>';
const drawWear=()=>{if(!CAT)return;const r=rw(),n=r.stamps,o=outfit(sel),mine=!o||Object.hasOwn(r.owned,sel),list=[...Catalog.visible(CAT,r.owned),...giftOutfits()],yay=fresh.length&&fresh.includes(sel);
 $('wearT').textContent=yay?(fresh.length>1?t('gotN',fresh.length):t('got',outName(o))):t('mWear');
 $('wearP').innerHTML=pup(yay?'cheer':'idle',o,150);$('wearP').className=yay?'yay':'';
 // プレゼントの手紙は長いことがあるので、ここには出さずボタンから開く
 const letter=!!o&&sel.startsWith('gift-'),msg=letter?'':o?.message?.[ko()?'ko':'ja'];$('wearL').hidden=!letter;$('wearS').replaceChildren(...(o?mine?lines(outName(o)+(msg?'\n'+sentences(msg):'')+(o.layers?'':'\n'+t('gNote'))):[el('span',{className:'tag',textContent:t('trying')}),t('need',Catalog.stampsFor(o))]:[t('plain')]));
 $('wearGo').hidden=!o||!mine||r.wear===sel;
 $('wardrobe').replaceChildren(...[null,...list].map(i=>{const id=i?i.id:'',own=!i||Object.hasOwn(r.owned,id),b=el('button',{className:own?'':'lock'+(sel===id?' try':'')});b.dataset.o=id;
  b.innerHTML=pup('idle',i,92);b.append(el('span',{className:'nm'},...wbr(i?outName(i):t('plain'))));b.setAttribute('aria-pressed',own&&(outfit(r.wear)?r.wear:'')===id);
  if(!own){const c=Catalog.stampsFor(i);b.append(el('small',{},icon(LOCK,14),String(c)));b.setAttribute('aria-label',t('locked',outName(i),c))}
  if(fresh.includes(id))b.append(el('span',{className:'new',textContent:t('isNew')}));
  b.onclick=()=>{if(own&&!act(d=>{d.rewards.wear=id},{again:()=>b.onclick()}))return;sel=id;drawWear();$('wardrobe').querySelector(`[data-o="${id}"]`).focus({preventScroll:true})};return b}));
 $('wearN').textContent=t('have',list.filter(i=>Object.hasOwn(r.owned,i.id)).length,list.length);
 const on=n?(n-1)%10+1:0;$('card').innerHTML=[...Array(10)].map((_,i)=>`<i class="${i<on?'on':''}">${PAW}</i>`).join('');$('card').setAttribute('aria-label',t('count',n));$('stampN').textContent=t('count',n);
 const nx=list.filter(i=>!Object.hasOwn(r.owned,i.id)).sort((a,b)=>Catalog.stampsFor(a)-Catalog.stampsFor(b))[0];$('next').textContent=nx?t('next',Math.max(1,Catalog.stampsFor(nx)-n),outName(nx)):t('full')};
$('wearX').onclick=()=>$('wear').close();
let wore=''; // 着せ替え画面を開いたときに着ていた衣装
const openWear=()=>{if(!CAT)return;if(!$('wear').open)wore=rw().wear;fresh=rw().unseen.filter(outfit);
 // いくつか届いたときは、「そろえた」ごほうび(黄金ボリ)を最初に見せる
 sel=fresh.find(k=>Catalog.unlock(outfit(k)).type==='owned')??fresh[0]??(outfit(rw().wear)?rw().wear:'');drawWear();if(!$('wear').open)$('wear').showModal();$('wear').scrollTop=0};

// 条件を満たした衣装。画像の準備が済むまでは空(スタンプは残るので、準備ができしだい受け取れる)
const earned=r=>CAT&&trusted?Catalog.earned(CAT,r.stamps,Date.now(),r):[];
// 満たした分をすべて付ける。「12着そろえる」のように、付けたことで満たす条件もあるので、増えなくなるまで見る
const grant=(d,q)=>{const all=[];for(let got;got=Store.award(d,earned(d.rewards),q);)all.push(...got);return all.length?all:false};
// 深夜(0:00〜4:59)に開いたことを記録する。画像の準備中でも記録は残り、あとから受け取れる
const lateNight=()=>{if(new Date().getHours()<5&&!rw().counts.night)Store.update(d=>{if(d.rewards.counts.night)return false;d.rewards.counts.night=1})};
// 買い物完了以外での受け取り: 起動時、日付、定義の更新。移行・復元の直後は NEW を付けない(quiet)
let quiet=false;
const claim=()=>{if(!CAT||!trusted)return;const q=quiet;if(!earned(rw()).some(([id])=>!Object.hasOwn(rw().owned,id))||Store.update(d=>grant(d,q)).ok)quiet=false};

// --- 定義の読み込み。画像まで揃った状態を KEEP に控え、次からはそれをすぐ使う ---
const KEEP='kaimono-wardrobe',IMGS='kaimono-img';
const open=async n=>{try{return await caches.open(n)}catch{return null}};
const get=async(u,o)=>{const r=await fetch(u,{signal:AbortSignal.timeout?.(10000),...o});if(!r.ok)throw new Error(u+' '+r.status);return r};
const valid=async r=>{const c=await r.json(),e=Catalog.problems(c);if(e.length)throw new Error(e.join('\n'));return c};
// 4枚とも取得できたか、さらに端末に保存できたかを分けて返す。保存機能のない環境では、取得できればそれ以上は望めないので 'stored' とみなす
const ready=async urls=>{const c=await open(IMGS);let kept=true;try{await Promise.all(urls.map(async u=>{if(c&&await c.match(u).catch(()=>null))return;
  const r=await get(u),type=r.headers.get('content-type')||'',b=await r.blob();if(!/^image\//.test(type)||!b.size)throw new Error(u);
  if(c)await c.put(u,new Response(b,{headers:{'content-type':type}})).catch(()=>{kept=false})}));return kept?'stored':'fetched'}catch{return''}};
let busy=null;
const loadCatalog=async()=>{const k=await open(KEEP);try{const r=await k?.match('applied');if(r){CAT=await valid(r);trusted=true}}catch{}
 if(!CAT)try{CAT=await valid(await get('wardrobe.json'))}catch{}
 claim();render()};
const refresh=()=>busy??=(async()=>{try{const next=await valid(await get('wardrobe.json?fresh='+Date.now(),{cache:'no-store'}));
  if(CAT&&next.dataVersion<CAT.dataVersion)return;const m=await Catalog.merge(next,trusted?CAT:null,ready),s=JSON.stringify(m);
  if(!trusted&&!m.items.length)return; // 画像が1着分も届いていない。次の機会にやり直す
  await(await open(KEEP))?.put('applied',new Response(s,{headers:{'content-type':'application/json'}})).catch(()=>{});
  if(!trusted||s!==JSON.stringify(CAT)){CAT=m;trusted=true;claim();render();if($('wear').open)drawWear()}}catch(e){console.warn('衣装の更新を見送り:',e.message)}finally{busy=null}})();
