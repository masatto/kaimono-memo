// プレゼント: コードの入力、受け取り、開封、画像の読み込み
// 記録は rewards.gifts[id]={code,at,opened,name,names,message}。開けると rewards.owned['gift-'+id] に衣装が加わる。
// 画像は端末のキャッシュに暗号化したまま置く。消えても記録は残し、通信できるときに取り直す。
const GCACHE='kaimono-gifts',GID=/^[0-9a-f]{32}$/,ART=new Map();
const giftRec=id=>{const g=GID.test(id)&&Object.hasOwn(rw().gifts,id)?rw().gifts[id]:null;return g&&typeof g.code==='string'&&typeof g.name==='string'&&typeof g.names?.ko==='string'?g:null};
const giftOutfit=key=>{const id=key.slice(5),g=giftRec(id);return g?{id:key,name:g.name,names:g.names,message:g.message,layers:ART.get(id)||null}:undefined};
const giftIds=()=>Object.keys(rw().gifts).filter(giftRec).sort((a,b)=>String(rw().gifts[a].at).localeCompare(String(rw().gifts[b].at)));
const giftOutfits=()=>giftIds().map(i=>'gift-'+i).filter(k=>Object.hasOwn(rw().owned,k)).map(giftOutfit);
const unopened=()=>giftIds().find(i=>!rw().gifts[i].opened);
const oops=code=>Object.assign(new Error(code),{code});

// 復号した4枚が本当に表示できるか確かめてから使う
const setArt=async(id,p)=>{const L={};try{for(const k of Gift.POSES){L[k]=URL.createObjectURL(new Blob([Uint8Array.from(atob(p.images[k]),c=>c.charCodeAt(0))],{type:'image/webp'}));const i=new Image;i.src=L[k];await i.decode()}}
 catch{for(const k in L)URL.revokeObjectURL(L[k]);throw oops('broken')}ART.set(id,L)};
const giftUrl=id=>`gifts/${id}.bin`;
// 端末の控え → だめなら通信。中身を確かめられたものだけを控える。
// 控えを読めなくても消さない(アプリを閉じる途中の読み損ねかもしれない)。取り直せたときに置き換わる
const fetchGift=async(id,code)=>{const c=await open(GCACHE);let hit;try{hit=await c?.match(giftUrl(id))}catch{}
 if(hit)try{const p=await Gift.open(code,new Uint8Array(await hit.arrayBuffer()));await setArt(id,p);return p}catch{}
 let r,b;try{r=await fetch(giftUrl(id)+'?fresh='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout?.(20000)});if(r.ok)b=new Uint8Array(await r.arrayBuffer())}catch{throw oops('net')}
 if(!b)throw oops(r.status===404?'missing':'net');const p=await Gift.open(code,b);await setArt(id,p);
 try{await c?.put(giftUrl(id),new Response(b,{headers:{'content-type':'application/octet-stream'}}))}catch{}return p};
// 受け取り済みの画像を裏で用意する。着ている衣装を先に、1つずつ。買い物の操作は待たせない
let arting=null;
const loadGifts=()=>arting??=(async()=>{await null;try{const worn=rw().wear;for(const id of giftIds().sort((a,b)=>('gift-'+b===worn)-('gift-'+a===worn))){if(ART.has(id))continue;
  try{await fetchGift(id,rw().gifts[id].code);drawPet();if($('wear').open)drawWear();if($('album').open)drawAlbum();if(showing==='gift-'+id&&!$('gShow').hidden)drawGift()}catch(e){if(!e.code)console.warn('プレゼントの画像を用意できませんでした')}}}finally{arting=null}})();

// --- 画面: 入力(gForm) → 箱(gBox) → 衣装(gShow) → 手紙(gLetter) ---
// showing: 見せている衣装の key(gift-…。手紙だけなら期間限定の衣装も)。returnTo: 閉じたら戻るアルバムのページ
let showing=null,returnTo=null,taking=false,popping=0;
// 演出の絵は、この画面を初めて開くときに読み込む(起動を遅くしない)
const giftPage=p=>{for(const i of $('gift').querySelectorAll('img[data-src]')){i.src=i.dataset.src;i.removeAttribute('data-src')}
 for(const x of['gForm','gBox','gShow','gLetter'])$(x).hidden=x!==p;if(!$('gift').open)$('gift').showModal();$('gift').scrollTop=0};
const openGift=()=>{$('gMsg').textContent='';giftPage('gForm')};
const showBox=id=>{showing='gift-'+id;clearTimeout(popping);popping=0;$('gTap').classList.remove('pop');$('gPup').innerHTML=pup('jump',outfit(rw().wear),130);giftPage('gBox')};
const takeGift=async text=>{if(taking)return;const say=(k,...v)=>{$('gMsg').textContent=k?t(k,...v):''},code=Gift.find(text);if(!code)return say('gBadCode');
 taking=true;$('gGo').disabled=true;say('gWait');
 try{const id=await Gift.id(code);
  if(!giftRec(id)){const p=await fetchGift(id,code);
   // すでに記録があれば上書きしない。書けなければ未受取のままで、同じボタンからやり直せる
   const r=Store.update(d=>{if(Object.hasOwn(d.rewards.gifts,id))return false;d.rewards.gifts[id]={code,at:new Date().toISOString(),opened:false,name:p.name,names:{ko:p.names.ko},message:{ja:p.message.ja,ko:p.message.ko}}});
   if(!r.ok){if(r.code==='bad'||r.code==='newer'){$('gift').close();rescue(r.code);return}throw oops('save')}render()}
  say();$('gCode').value='';if(!ART.has(id))loadGifts();
  if(!$('gift').open)return; // 待っている間に閉じた。お知らせから開けられる
  if(rw().gifts[id].opened){showing='gift-'+id;drawGift();giftPage('gShow')}else showBox(id)
 }catch(e){say({missing:'gMissing',net:'gNet',broken:'gBroken',save:'gSave'}[e.code]||'gBroken')}finally{taking=false;$('gGo').disabled=false}};
const drawGift=()=>{const k=showing,o=outfit(k);if(!o)return;$('gName').textContent=t('got',outName(o));$('gWear').innerHTML=pup('cheer',o,190);
 const m=o.message?.[ko()?'ko':'ja']||'';$('gText').replaceChildren(...lines(m));$('gText').className=m.length>90?'long':'';$('gNote').hidden=!!o.layers;const on=rw().wear===k;$('gNow').hidden=on;$('gLater').textContent=t(on?'close':'gLater')};
const showLetter=k=>{showing=k;drawGift();giftPage('gLetter')};
// 中身を見せた時点で「開けた」と記録する。途中で閉じたら、次は箱からやり直せる。
// 開封済みの再生では何も書かない(受取日や所持が変わらないように)
const reveal=()=>{clearTimeout(popping);popping=0;const k=showing,id=k.slice(5);
 if(!rw().gifts[id]?.opened&&!act(d=>{const g=d.rewards.gifts[id];if(!g)return false;g.opened=true;d.rewards.owned[k]??={at:new Date().toISOString(),by:'gift'}},{again:reveal})){$('gTap').classList.remove('pop');return}
 drawGift();giftPage('gShow');$('gWear').classList.remove('yay');void $('gWear').offsetWidth;$('gWear').classList.add('yay')};
$('gTap').onclick=()=>{if(popping||matchMedia('(prefers-reduced-motion: reduce)').matches)return reveal();$('gTap').classList.add('pop');popping=setTimeout(reveal,1950)};
$('gift').onclose=()=>{clearTimeout(popping);popping=0;showing=null;const k=returnTo;returnTo=null;if(k)openAlbum(k);else drawPet()};
$('gFormF').onsubmit=e=>{e.preventDefault();takeGift($('gCode').value)};
$('gRead').onclick=()=>giftPage('gLetter');
$('gNow').onclick=()=>{const k=showing;if(act(d=>{d.rewards.wear=k},{again:()=>$('gNow').onclick()})){returnTo=null;$('gift').close();react('wear')}};
$('gLater').onclick=()=>$('gift').close();
$('wearL').onclick=()=>{const k=sel;$('wear').close();showLetter(k)};
$('gOpen').onclick=()=>{$('wear').close();openGift()};
