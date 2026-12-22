// 買い物リスト、完了と取消、バックアップ、アプリの更新、起動
const sh=()=>Store.state.shopping,stock=()=>sh().stock===true;
let stockView='buy',stockOpen=new Set(),stockQuery='';
const stockPending=s=>s.items.filter(i=>i.done&&i.pending===true);
const resetStockView=()=>{stockView='buy';stockOpen.clear();stockQuery='';$('stockSearch').value=''};

const order=()=>{const k=CATS.map(c=>c[0]),o=[...new Set(sh().order)].filter(i=>k.includes(i));return[...o,...k.filter(i=>!o.includes(i))]};
let editing,timer;
const toast=(msg,{label,run,face}={})=>{const e=$('toast'),b=e.lastElementChild;([...document.querySelectorAll('dialog[open]')].at(-1)||document.body).append(e); // 開いている画面の裏に隠れないように
 e.children[0].hidden=!face;e.children[1].textContent=msg;b.hidden=!run;if(run){b.textContent=label;b.onclick=()=>{e.hidden=true;run()}}e.hidden=false;clearTimeout(timer);timer=setTimeout(()=>e.hidden=true,run?6000:4000)};
// 保存できたときだけ true。失敗したら何も変えず、もう一度試せるようにする。edit はリストの変更(直前の完了は取り消せなくなる)
const act=(fn,{edit,again}={})=>{const r=Store.update(d=>{const v=fn(d);if(v!==false&&edit)Store.touch(d);return v});
 if(!r.ok){if(r.code==='bad'||r.code==='newer'){rescue(r.code);return false}toast(t('saveFail'),{label:t('retry'),run:again||(()=>act(fn,{edit}))});return false}if(quiet)claim();render();return r.value!==false};
const keep=()=>{const{items,hist,tripId}=structuredClone(sh());let expected=null;return{label:t('undo'),guard:()=>{if(stock())expected=JSON.stringify([sh().items,sh().hist,sh().stock])},run:()=>{
 let changed=false;if(act(d=>{if(d.shopping.tripId!==tripId||expected!==null&&expected!==JSON.stringify([d.shopping.items,d.shopping.hist,d.shopping.stock])){changed=true;return false}d.shopping.items=items;d.shopping.hist=hist},{edit:1})){}else if(changed&&expected!==null)toast(t('stockUndoChanged'))}}};

// 名前の後ろにある語・長い語を優先して選ぶ → [語, 売り場]
const hit=k=>{k=k.replace(/([가-힣])\s+(?=[가-힣])/gu,'$1');let best,score=-1;for(const w of words){const i=k.lastIndexOf(w[0]);if(i<0)continue;const s=(i+w[0].length)*100+w[0].length;if(s>score)score=s,best=w}return best};
const guess=name=>{const k=norm(name),c=sh().cats;if(Object.hasOwn(c,k))return c[k];if(/^(冷凍|냉동)/.test(k))return'frozen';return hit(k)?.[1]||'other'};
// 種類: bread / fruit / veg / snack / ''。手動で移した知らない商品は、野菜か果物か推測しない
const kind=name=>{const g=guess(name);if(g==='snack')return g;const h=hit(norm(name));if(h?.[1]!==g)return'';return g==='staple'?(breads.has(h[0])?'bread':''):g==='veg'?(fruits.has(h[0])?'fruit':'veg'):''};
// 買った商品を1行=1で数える(数量は見ない)
const tally=a=>{const n={items:a.length};for(const i of a){const k=kind(i.name);if(k&&k!=='snack')n[k]=(n[k]||0)+1}return n};
const parse=raw=>{let s=raw.trim();
 if(/^([-*]\s*)?(\[[xX]\]|[☑✅✓✔])/.test(s))return null;
 s=s.replace(/^([-*]\s+)?\[\s?\]\s*/,'').replace(/^[-*・•◦○☐□]\s*/,'').trim();if(!s)return null;
 const m=s.match(/^(.+?)(?:\s*[x×✕]\s*|\s+)([0-90-9][^\s]*)$/i)||s.match(/^(.+?)([0-90-9]+(?:個|本|袋|パック|枚|箱|缶|丁|束|玉|개|병|봉지|봉|팩|캔|장|마리|단|모|통|박스|포기|판|롤|kg|g|ml|L))$/i);
 return m?{name:m[1].trim(),qty:m[2].normalize('NFKC')}:{name:s,qty:''}};
const addText=(text,again)=>{const back=keep(),P=text.split(/[\n\r、,,]+/).map(parse).filter(Boolean);if(!P.length)return false;let n=0,last,returned=0;
 if(!act(d=>{const s=d.shopping;n=0;returned=0;for(const p of P){const k=norm(p.name),same=s.items.find(i=>(s.stock||!i.done)&&norm(i.name)===k);
   if(same){if(p.qty)same.qty=p.qty;if(s.stock&&same.done){same.done=false;same.pending=false;returned++}last=same.id;continue}
   const h=s.hist.find(h=>norm(h.name)===k);h?h.n++:s.hist.push({name:p.name,n:1});last=Store.newId();s.items.push({id:last,...p,done:false,...(s.stock?{pending:false}:{})});n++}},{edit:1,again}))return false;
 back.guard();if(stock()){resetStockView();render()}
 if(n>1)toast(t('added',n),back);else if(returned)toast(t('stockMissing',sh().items.find(i=>i.id===last)?.name||''),back);else if(!n)toast(t('dup'));
 // まとめて追加したときも、反応は1回だけ
 if(n>1)react('add');else if(n){const x=sh().items.find(i=>i.id===last).name;react({bread:'addBread',snack:'addSnack',fruit:'addFruit',veg:'addVeg'}[kind(x)]||'add',x)}
 const e=[...document.querySelectorAll('#list li')].find(e=>e.dataset.id===last);if(e){e.classList.add('flash');show(e)}return true};
// 追加した商品が見えるところまで動かす。すでに見えていれば動かさない。ボリの帯が途中で切れるなら、帯が隠れるところまで送る
const show=e=>{const v=visualViewport,at=()=>e.getBoundingClientRect(),top=$('add').closest('header').getBoundingClientRect().bottom,end=Math.min(v?v.offsetTop+v.height:innerHeight,$('toast').hidden?Infinity:$('toast').getBoundingClientRect().top,stock()&&!$('cart').hidden?$('cart').getBoundingClientRect().top:Infinity)-8,seen=()=>at().top>=top&&at().bottom<=end;
 if(seen())return;const r=at(),min=scrollY+r.bottom-end,max=scrollY+r.top-top,past=scrollY+$('scene').getBoundingClientRect().bottom-top;let y=r.top<top?max-60:min+60;
 if(y<past)y=min<=0?0:max>=past?past:y;scrollTo(0,Math.min(y,max));if(!seen())e.scrollIntoView({block:'center'})}; // キーボードなどで足りないときは、これまでどおり中央へ

// 選択は画面内だけ。カゴの中身や、選択開始後に変更されたリストには触れない。
let picking=null;
const listKey=s=>JSON.stringify([s.tripId,s.items]);
function syncPick(){
 const n=picking.ids.size;
 $('title').textContent=t('pickCount',n);
 $('pickAll').textContent=t(n===picking.total?'pickNone':'pickAll');
 $('pickDelete').textContent=n?t('pickDelete',n):t('pickZero');
 $('pickDelete').disabled=!n;$('pickCart').disabled=!n||stock()&&!sh().items.some(i=>!i.done&&picking.ids.has(i.id));
}
function paintPick(li){
 const on=picking.ids.has(li.dataset.id);
 li.classList.toggle('picked',on);
 li.querySelector('.tick').setAttribute('aria-checked',String(on));
}
function exitPick(){
 picking=null;
 document.body.classList.remove('picking');
 $('toast').hidden=true;
}
function stalePick(){
 exitPick();Store.reload();paint();render();toast(t('pickChanged'));
}
$('pickStart').onclick=()=>{
 const todo=sh().items.filter(i=>stock()||!i.done);
 if(!todo.length)return;
 picking={key:listKey(sh()),total:todo.length,ids:new Set()};
 $('q').blur();$('toast').hidden=true;document.body.classList.add('picking');
 render();scrollTo(0,0);$('pickAll').focus({preventScroll:true});
};
$('pickCancel').onclick=()=>{
 exitPick();render();scrollTo(0,0);$('pickStart').focus({preventScroll:true});
};
$('pickAll').onclick=()=>{
 const ids=picking.ids;
 if(ids.size===picking.total)ids.clear();
 else for(const item of sh().items)if(stock()||!item.done)ids.add(item.id);
 document.querySelectorAll('#list li').forEach(paintPick);syncPick();
};
function commitPick(cart){
 const session=picking;
 if(!session?.ids.size)return;
 const ids=new Set(session.ids);
 let previous,after,moved=0;
 const ok=act(d=>{
  const s=d.shopping;
  if(listKey(s)!==session.key)return false;
  previous=structuredClone(s.items);
  if(cart){for(const item of s.items)if(!item.done&&ids.has(item.id)){item.done=true;moved++;if(s.stock)item.pending=true}}
  else s.items=s.items.filter(item=>(!s.stock&&item.done)||!ids.has(item.id));
  after=listKey(s);
 },{edit:1,again:()=>{if(picking===session&&ids.size===session.ids.size&&[...ids].every(id=>session.ids.has(id)))commitPick(cart)}});
 if(!ok){if(after===undefined&&listKey(Store.reload().shopping)!==session.key)stalePick();return}
 exitPick();render();scrollTo(0,0);
 if(cart)react(sh().items.every(i=>i.done)?'all':'check');
 function restore(){
  let changed=false;
  if(act(d=>{
   if(listKey(d.shopping)!==after){changed=true;return false}
   d.shopping.items=previous;
  },{edit:1,again:restore}))toast(t('undone'));
  else if(changed)stalePick();
 }
 toast(t(cart?(stock()?'stockMarked':'pickMoved'):'pickDeleted',cart?moved:ids.size),{label:t('undo'),run:restore});
}
$('pickDelete').onclick=()=>{if(stock()&&picking?.ids.size){$('stockDelText').textContent=t('stockDelH',picking.ids.size);$('stockDelGo').textContent=t('pickDelete',picking.ids.size);$('stockDelete').showModal();return}commitPick(false)};
$('stockDelGo').onclick=()=>{$('stockDelete').close();commitPick(false)};
$('pickCart').onclick=()=>commitPick(true);

const row=i=>{const b=el('button',{className:'tick'},el('div',{className:'box'},icon('M5 12.5l4.5 4.5L19 7.5')),el('span',{textContent:i.name}));
 if(i.qty)b.append(el('b',{textContent:i.qty}));if(stock())b.append(el('small',{textContent:t(i.done?'stockHave':'stockNeed')}));b.setAttribute('role','checkbox');b.setAttribute('aria-checked',i.done);
 b.onclick=()=>{const back=keep();let on;if(!act(d=>{const x=d.shopping.items.find(x=>x.id===i.id);if(!x||x.done!==i.done)return false;on=x.done=!i.done;if(d.shopping.stock)x.pending=on},{edit:1,again:()=>b.onclick()}))return;
  back.guard();if(on){toast(t(stock()?'stockHaveToast':'toCart',i.name),{...back,face:1});const left=sh().items.filter(x=>!x.done).length;react(!left?'all':left===1?'last1':'check',i.name)}else if(stock())toast(t('stockMissing',i.name),back);else $('toast').hidden=true};
 const e=el('button',{className:'edit',onclick:()=>openEdit(i)},icon('M4 20l1-4L16 5l3 3L8 19zM13 8l3 3'));e.setAttribute('aria-label',t('editA',i.name));
 const li=el('li',{className:i.done?'done':''},b,e);li.dataset.id=i.id;
 if(picking&&(stock()||!i.done)){
  paintPick(li);
  b.onclick=()=>{if(!picking)return;const ids=picking.ids;
   if(ids.has(i.id))ids.delete(i.id);else ids.add(i.id);
   paintPick(li);syncPick()};
 }
 return li};
const usual=()=>[...sh().hist].sort((a,b)=>b.n-a.n);
const render=()=>{const s=sh(),isStock=stock(),todo=s.items.filter(i=>!i.done),done=isStock?stockPending(s):s.items.filter(i=>i.done),l=Store.state.lastTrip;
 document.body.classList.toggle('stock',isStock);$('stockTools').hidden=!isStock;
 $('title').textContent=todo.length?t('left',todo.length):t(s.items.length?(isStock?'stockEmpty':'all'):'app');
 $('pickStart').hidden=!(isStock?s.items.length:todo.length);
 if(picking&&picking.key!==listKey(s))exitPick();
 if(picking)syncPick();
 $('pickBar').querySelector('span').textContent=t(isStock?'stockPickHint':'pickHint');$('pickCart').textContent=t(isStock?'stockPickHave':'pickCart');
 const byAisle=new Map(),available=isStock?(picking||stockView==='all'?s.items:s.items.filter(i=>!i.done||i.pending)):todo,q=isStock&&!picking?norm(stockQuery):'';
 for(const item of available){if(q&&!norm(item.name).includes(q))continue;const id=guess(item.name);if(!byAisle.has(id))byAisle.set(id,[]);byAisle.get(id).push(item)}
 if(isStock){$('stockBuy').textContent=t('stockBuy',todo.length);$('stockAll').textContent=t('stockAll',s.items.length);
  $('stockBuy').setAttribute('aria-pressed',stockView==='buy');$('stockAll').setAttribute('aria-pressed',stockView==='all');
  $('stockIntro').textContent=t(stockView==='buy'?'stockBuyH':'stockAllH');$('stockFold').hidden=stockView!=='all';$('stockSearchBar').hidden=stockView==='buy'&&available.length<=12&&!stockQuery;
  $('stockFold').textContent=t(stockOpen.size?'stockFold':'stockUnfold');
  $('stockEmpty').hidden=!!byAisle.size||!s.items.length;$('stockEmpty').textContent=t(q?'stockNoMatch':'stockEmpty')}
 else $('stockEmpty').hidden=true;
 $('list').replaceChildren(...order().flatMap(id=>{const g=byAisle.get(id)||[];if(!g.length)return[];
  const dot=el('i');dot.style.background=cat(id)[2];if(!isStock)return[el('section',{},el('h2',{},dot,catName(id)),el('ul',{},...g.map(row)))];
  const all=s.items.filter(i=>guess(i.name)===id),expanded=!!(picking||q||stockView==='buy'||stockOpen.has(id)),head=el('button',{},dot,el('span',{textContent:catName(id)}),el('small',{textContent:t('stockCat',all.filter(i=>!i.done).length,all.length)}),icon(expanded?'M6 9L12 15L18 9':'M9 6L15 12L9 18'));
  head.setAttribute('aria-expanded',expanded);const sect=el('section',{className:expanded?'':'collapsed'},el('h2',{},head),el('ul',{},...g.map(row)));
  head.onclick=()=>{if(picking)return;const open=head.getAttribute('aria-expanded')!=='true';head.setAttribute('aria-expanded',open);sect.classList.toggle('collapsed',!open);head.lastElementChild.replaceWith(icon(open?'M6 9L12 15L18 9':'M9 6L15 12L9 18'));if(open)stockOpen.add(id);else stockOpen.delete(id);$('stockFold').textContent=t(stockOpen.size?'stockFold':'stockUnfold')};return[sect]}));
 $('done').replaceChildren(...(isStock?[]:done.map(row)));$('cart').hidden=isStock?!s.items.length:!done.length;$('empty').hidden=!!s.items.length;
 $('finish').textContent=t(isStock?'stockFinish':'finish',done.length);$('finish').disabled=isStock&&!done.length;$('stockLeft').textContent=t('stockLeft',todo.length,done.length);
 $('finish').dataset.trip=s.tripId;$('undoTrip').hidden=!l?.undoable;$('emptyRs').hidden=rw().stamps>0||Object.keys(rw().owned).length>0;
 const have=new Set((isStock?s.items:todo).map(i=>norm(i.name)));
 $('usual').replaceChildren(...usual().filter(h=>!have.has(norm(h.name))).slice(0,15).map(h=>el('button',{textContent:'+ '+h.name,onclick:()=>addText(h.name)})));
 $('usual').hidden=!$('usual').children.length;drawPet();tip()};
$('stockBuy').onclick=()=>{resetStockView();render()};
$('stockAll').onclick=()=>{stockView='all';stockQuery='';$('stockSearch').value='';render()};
$('stockSearch').oninput=()=>{stockQuery=$('stockSearch').value;render()};
$('stockFold').onclick=()=>{stockQuery='';$('stockSearch').value='';stockOpen=stockOpen.size?new Set():new Set(order());render()};
const openStockSetup=()=>{$('stockDescription').textContent=t(stock()?'stockOffH':'stockOnH');$('stockToggle').textContent=t(stock()?'stockDisable':'stockEnable');$('stockSetup').showModal()};
$('stockToggle').onclick=()=>{const on=!stock();if(act(d=>Store.setStock(d,on),{again:()=>$('stockToggle').onclick()})){$('stockSetup').close();resetStockView();render();scrollTo(0,0);toast(t(on?'stockEnabled':'stockDisabled'))}};

// --- 買い物の完了と取消 ---
$('finish').onclick=()=>{const id=$('finish').dataset.trip;let got;
 if(!act(d=>{if(!Store.finish(d,id,tally))return false;got=grant(d)},{again:()=>$('finish').onclick()}))return;
 if(stock()){resetStockView();render();scrollTo(0,0)}$('toast').hidden=true;react('finish');if(got)openWear();else toast(t('byeN',rw().stamps),{label:t('undo'),run:undoTrip,face:1})};
const undoTrip=()=>{const id=Store.state.lastTrip?.id;if(act(d=>Store.undoFinish(d,id),{again:undoTrip}))toast(t('undone'))};
$('undoTrip').onclick=undoTrip;

// --- お知らせ(1つだけ、操作をさえぎらない場所に出す) ---
let waiting=null,updating=false,hideHome=false;
const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const applyUpdate=()=>{if(updating)return;updating=true;tip();const keepQ=()=>{try{sessionStorage.setItem('kaimono:q',$('q').value)}catch{}};keepQ();waiting.postMessage('update');
 // 前の版が処理を終えず、交代できないことがある。通信できるのを確かめてから登録し直す(保存データには触れない)
 setTimeout(async()=>{try{await get('index.html?fresh='+Date.now(),{cache:'no-store'});await reg.unregister();keepQ();location.reload()}catch{updating=false;tip();toast(t('upFail'))}},4000)};
const tip=()=>{const r=rw(),s=Store.state.settings,used=r.stamps>0||sh().items.length>0;let x=null;
 if(Store.unsaved)x=['tipUnsaved','retry',()=>act(()=>{})];
 else if(waiting)x=['tipUp','update',applyUpdate];
 else if(unopened())x=['tipGift','gOpenB',()=>showBox(unopened())];
 else if(r.unseen.some(outfit))x=['tipNew','see',openWear];
 else if(navigator.standalone===false&&self===top&&!hideHome)x=['tipHome',used&&'move',()=>openBackup(),()=>{hideHome=true;tip()}];
 else if(Store.memory&&!hideHome)x=['nosave',null,null,()=>{hideHome=true;tip()}];
 else if(r.stamps-s.backupStamps>=10)x=['tipBack','backup',()=>openBackup(),()=>act(d=>{d.settings.backupStamps=d.rewards.stamps})];
 $('tip').hidden=!x;if(!x)return;const[p,b,n]=$('tip').firstElementChild.children;p.textContent=t(x[0]);b.hidden=!x[1];if(x[1])b.textContent=t(x[1]);b.disabled=updating&&x[1]==='update';if(b.disabled)b.textContent=t('updating');b.onclick=x[2];n.hidden=!x[3];n.textContent=t(x[1]==='backup'?'later':'close');n.onclick=x[3]};

// --- バックアップと復元 ---
let found=null;
const when=iso=>{const d=new Date(iso);return isNaN(d)?'—':d.toLocaleDateString(ko()?'ko-KR':'ja-JP',{year:'numeric',month:'long',day:'numeric'})};
const drawBackup=()=>{const s=Store.state.settings;$('bkInfo').textContent=s.backupAt?t('bkLast',when(s.backupAt)):t('bkNone');$('rsPrev').hidden=!Store.previous();$('bkFile').disabled=$('bkCopy').disabled=Store.locked;$('ver').textContent=`app ${APP_VERSION} / data ${Store.state.v} / wardrobe ${CAT?.dataVersion??'—'}`};
const openBackup=()=>{found=null;$('rsView').hidden=true;$('rsText').value='';$('rsFile').value='';$('bkText').hidden=true;drawBackup();$('backup').showModal();$('backup').scrollTop=0};
const backedUp=()=>{act(d=>{d.settings.backupStamps=d.rewards.stamps;d.settings.backupAt=new Date().toISOString()});drawBackup();$('bkInfo').textContent=t('bkDone')};
$('bkFile').onclick=async()=>{const x=Store.exportText(APP_VERSION),d=new Date(),n=`kaimono-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 for(const f of[new File([x],n+'.json',{type:'application/json'}),new File([x],n+'.txt',{type:'text/plain'})])if(navigator.canShare?.({files:[f]}))
  try{await navigator.share({files:[f]});return backedUp()}catch(e){if(e.name==='AbortError')return;break}
 if(navigator.standalone===undefined&&self===top){const a=el('a',{href:URL.createObjectURL(new Blob([x],{type:'application/json'})),download:n+'.json'});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);return backedUp()}
 $('bkCopy').onclick()};
$('bkCopy').onclick=async()=>{const x=Store.exportText(APP_VERSION);try{await navigator.clipboard.writeText(x);backedUp()}catch{$('bkText').value=x;$('bkText').hidden=false;$('bkText').select();$('bkInfo').textContent=t('bkManual')}};
const inspect=text=>{found=null;const v=$('rsView');v.hidden=false;try{const b=Store.readBackup(text),d=b.data;found=d;v.firstElementChild.textContent=(b.at?t('rsAt',when(b.at))+'\n':'')+t('rsView',d.shopping.items.length,d.rewards.stamps,Object.keys(d.rewards.owned).length)+'\n'+t('rsWarn')}
 catch(e){v.firstElementChild.textContent=t(e.code==='newer'?'rsNewer':'rsBad')}$('rsGo').hidden=!found;v.scrollIntoView({block:'nearest'})};
$('rs').onsubmit=e=>{e.preventDefault();inspect($('rsText').value)};
$('rsText').oninput=()=>{found=null;$('rsView').hidden=true};
$('rsFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;inspect(f.size<5e6?await f.text().catch(()=>''):'')};
const putBack=d=>{if(!Store.restore(d)){$('rsView').hidden=false;$('rsView').firstElementChild.textContent=t('rsFail');toast(t('rsFail'));return}
 resetStockView();quiet=true;claim();loadGifts();for(const x of document.querySelectorAll('dialog[open]'))x.close();paint();render();toast(t('rsOK'))};
$('rsGo').onclick=()=>{if(found)putBack(found)};$('rsPrev').onclick=$('resPrev').onclick=()=>{const p=Store.previous();if(p)putBack(p)};
$('emptyRs').onclick=$('resBack').onclick=openBackup;
$('resStart').onclick=()=>{if(Store.startOver()){$('rescue').close();first()}else toast(t('saveFail'))};
$('reopen').onclick=()=>location.reload();$('rescue').oncancel=e=>e.preventDefault();

// --- 一覧の編集など ---
const openEdit=i=>{editing=i;$('eName').value=i.name;$('eQty').value=i.qty;$('eCat').value=guess(i.name);$('edit').showModal()};
$('edit').querySelector('form').onsubmit=e=>{e.preventDefault();const name=$('eName').value.trim();if(!name)return;const c=$('eCat').value,qty=$('eQty').value.trim(),was=guess(editing.name),i=editing;
 if(stock()&&sh().items.some(x=>x.id!==i.id&&norm(x.name)===norm(name))){toast(t('stockDuplicate'));return}
 const go=()=>act(d=>{const s=d.shopping,x=s.items.find(x=>x.id===i.id);if(!x||s.stock&&s.items.some(y=>y.id!==i.id&&norm(y.name)===norm(name)))return false;const h=s.hist.find(h=>norm(h.name)===norm(i.name));if(h&&!s.hist.some(y=>y!==h&&norm(y.name)===norm(name)))h.name=name;
  x.name=name;x.qty=qty;if(c!==was)s.cats=Object.fromEntries([...Object.entries(s.cats).filter(([k])=>k!==norm(name)),[norm(name),c]])},{edit:1,again:go});$('edit').close();go()};
$('del').onclick=()=>{const i=editing,back=keep(),go=()=>{if(act(d=>{if(!d.shopping.items.some(x=>x.id===i.id))return false;d.shopping.items=d.shopping.items.filter(x=>x.id!==i.id)},{edit:1,again:go})){back.guard();toast(t('deleted',i.name),back)}};$('edit').close();go()};
const drawHist=()=>$('histL').replaceChildren(...usual().map(h=>{const b=el('button',{className:'red',onclick:()=>{act(d=>{d.shopping.hist=d.shopping.hist.filter(x=>x.name!==h.name)});drawHist()}},icon('M6 6l12 12M18 6L6 18'));b.setAttribute('aria-label',t('delA',h.name));return el('li',{className:'row'},el('span',{textContent:h.name}),b)}));
const drawOrder=()=>{const o=order();$('orderL').replaceChildren(...o.map((id,n)=>{const mv=(d,p,l)=>{const b=el('button',{disabled:!o[n+d],onclick:()=>{const x=[...o];[x[n],x[n+d]]=[x[n+d],id];act(s=>{s.shopping.order=x});drawOrder()}},icon(p));b.setAttribute('aria-label',t(l,catName(id)));return b};
 return el('li',{className:'row'},el('span',{textContent:catName(id)}),mv(-1,'M6 15l6-6 6 6','up'),mv(1,'M6 9l6 6 6-6','down'))}))};
const paint=()=>{const l=ko()?'ko':'ja';document.documentElement.lang=l;document.title=t('app');document.querySelector('[name=apple-mobile-web-app-title]').content=t('app');
 for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t);for(const e of document.querySelectorAll('[data-a]'))e.setAttribute('aria-label',t(e.dataset.a));for(const e of document.querySelectorAll('[data-p]'))e.placeholder=t(e.dataset.p);
 $('lang').querySelector('small').lang=l==='ko'?'ja':'ko';$('eCat').replaceChildren(...CATS.map(c=>el('option',{value:c[0],textContent:catName(c[0])})))};
// 一度も使っていない初期の「いつもの」だけ、選んだ言語に置き換える
$('lang').onclick=()=>{const l=ko()?'ja':'ko',f=ko()?'ko':'ja';$('menu').close();if(act(d=>{const h=d.shopping.hist;for(const x of h){const n=x.n?-1:STARTERS[f].indexOf(x.name);if(n>=0&&!h.some(y=>y.name===STARTERS[l][n]))x.name=STARTERS[l][n]}d.settings.lang=l})){$('toast').hidden=true;paint();render()}};
$('add').onsubmit=e=>{e.preventDefault();if(addText($('q').value,()=>$('add').requestSubmit())){$('q').value='';$('q').focus({preventScroll:true})}};
$('q').onpaste=e=>{const x=e.clipboardData.getData('text');if(/[\r\n]/.test(x.trim())){e.preventDefault();addText(x)}};
$('paste').querySelector('form').onsubmit=e=>{e.preventDefault();$('paste').close();if(addText($('bulk').value,()=>$('paste').querySelector('form').requestSubmit()))$('bulk').value=''};
$('copy').onclick=async()=>{$('menu').close();const text=order().flatMap(id=>sh().items.filter(i=>!i.done&&guess(i.name)===id)).map(i=>'・'+i.name+(i.qty?' ×'+i.qty:'')).join('\n');
 if(!text)return toast(t('none'));try{await navigator.clipboard.writeText(text);toast(t('copied'))}catch{toast(t('nocopy'))}};
$('pet').onclick=pat;$('wearB').onclick=openWear;$('menuB').onclick=()=>{$('menu').showModal();$('menu').scrollTop=0};$('pasteB').onclick=()=>$('paste').showModal();
$('wearGo').onclick=()=>{const id=sel;if(act(d=>{d.rewards.wear=id},{again:()=>$('wearGo').onclick()}))drawWear()};
$('wear').onclose=()=>{const seen=fresh;fresh=[];if(seen.length)act(d=>{d.rewards.unseen=d.rewards.unseen.filter(x=>!seen.includes(x))});if(rw().wear&&rw().wear!==wore)react('wear');else drawPet()};
// 画面を閉じたら、その中に出していたお知らせを外へ戻す
document.addEventListener('close',e=>{if(e.target.contains?.($('toast')))document.body.append($('toast'))},true);
for(const d of document.querySelectorAll('dialog:not(#rescue)'))d.onclick=e=>{if(e.target===d||e.target.closest('[data-x]'))d.close()};
for(const b of document.querySelectorAll('[data-go]'))b.onclick=()=>{const g=b.dataset.go;$('menu').close();if(g==='stockSetup')return openStockSetup();if(g==='wear')return openWear();if(g==='backup')return openBackup();if(g==='gift')return openGift();if(g==='album')return openAlbum();if(g==='hist')drawHist();if(g==='order')drawOrder();$(g).showModal();$(g).scrollTop=0};

// --- 起動 ---
const first=()=>{const l=/^ko/i.test(navigator.language)?'ko':'ja';const d=structuredClone(Store.state);d.settings.lang=l;d.shopping.hist=STARTERS[l].map(name=>({name,n:0}));Store.begin(d);paint();render()};
// 保存データを読めないときの画面。起動時と、使っている途中に気づいたときに出す
const rescue=code=>{const n=code==='newer';$('resH').textContent=t(n?'resNew':'resH');$('resBack').hidden=$('resStart').hidden=n;$('resPrev').hidden=n||!Store.previous();$('reopen').hidden=!n;if(!$('rescue').open)$('rescue').showModal()};
const boot=Store.init({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)});
if(boot==='new')first();else{paint();render()}
if(boot==='broken'||boot==='newer'){if(/^ko/i.test(navigator.language)){Store.state.settings.lang='ko';paint();render()}rescue(boot)}
addEventListener('storage',e=>{if(e.key===Store.KEY){Store.reload();if(picking&&picking.key!==listKey(sh())){exitPick();toast(t('pickChanged'))}paint();render();loadGifts()}});
quiet=boot==='migrated'||boot==='unsaved';lateNight();if(boot!=='broken'&&boot!=='newer')hello();const loaded=loadCatalog();loadGifts();
if(standalone)navigator.storage?.persist?.().catch(()=>{});
let reg=null;const sw=self===top&&location.protocol.startsWith('http')?navigator.serviceWorker:null;
if(sw){const had=!!sw.controller;
 sw.register('sw.js',{updateViaCache:'none'}).then(r=>{reg=r;const see=w=>{if(!w)return;const f=()=>{if(w.state==='installed'&&sw.controller){waiting=w;tip()}};w.addEventListener('statechange',f);f()};see(r.waiting);r.addEventListener('updatefound',()=>see(r.installing))}).catch(()=>{});
 sw.addEventListener('controllerchange',()=>{if(updating)location.reload()});
 if(!had)Promise.all([sw.ready,loaded.then(refresh)]).then(()=>{if(trusted)toast(t('offOK'))})}
loaded.then(refresh);
// ホーム画面のアプリは裏で残り続けるので、戻ってきたときにも確かめる
addEventListener('online',()=>{refresh();loadGifts()});
let checked=Date.now(),left=0;document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'){left=Date.now();return}Store.reload();lateNight();claim();render();loadGifts();if(left&&Date.now()-left>18e5)hello(); // 30分以上たって戻ってきたら、あいさつする
 if(Date.now()-checked>6e4){checked=Date.now();reg?.update().catch(()=>{});refresh()}});
try{const q=sessionStorage.getItem('kaimono:q');if(q){$('q').value=q;sessionStorage.removeItem('kaimono:q')}}catch{}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({q:$('q').value,b:$('bulk').value}));hot?.ready?.(d=>{if(d?.q)$('q').value=d.q;if(d?.b)$('bulk').value=d.b});
