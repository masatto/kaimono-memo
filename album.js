// 思い出アルバム: 受け取ったプレゼントと、期間限定の衣装を日付順に見返す。
// 保存データは読むだけ(着替えを除く)。演出の再生でも、受取日や所持は変わらない。
const valid8=at=>typeof at==='string'&&!isNaN(Date.parse(at));
const memories=()=>{const own=rw().owned,a=giftIds().map(id=>rw().gifts[id].opened?{key:'gift-'+id,gift:id,at:rw().gifts[id].at}:{closed:id});
 for(const i of CAT?.items||[])if(Catalog.unlock(i).type==='date'&&Object.hasOwn(own,i.id))a.push({key:i.id,at:own[i.id].at});
 const n=m=>m.closed?Infinity:valid8(m.at)?Date.parse(m.at):-Infinity;return a.sort((x,y)=>n(x)===n(y)?0:n(y)-n(x))}; // まだ開けていない箱 → 新しい順 → 日付なし
const letterOf=o=>o?.message?.[ko()?'ko':'ja']||'',dated=at=>valid8(at)?when(at):t('aNoDate');
let page=null; // 開いている1件の key。一覧のときは null
const drawAlbum=()=>{const L=memories(),m=page&&L.find(m=>m.key===page),o=m&&outfit(page);if(!o)page=null;$('aList').hidden=!!o;$('aShow').hidden=!o;
 if(o){$('aName').textContent=outName(o);$('aAt').textContent=dated(m.at);$('aPup').innerHTML=pup('cheer',o,190);$('aNote').hidden=!!o.layers;$('aRead').hidden=!letterOf(o);$('aPlay').hidden=!m.gift;$('aWear').hidden=rw().wear===page;return}
 $('aNone').hidden=!!L.length;if(!L.length)$('aPup0').innerHTML=pup('idle',outfit(rw().wear),150);
 $('aRows').replaceChildren(...L.map(m=>{const o=m.closed?null:outfit(m.key),pic=el('span',{className:'thumb'}),b=el('button',{},pic,el('span',{},el('b',{textContent:o?outName(o):t('aBox')}),el('small',{textContent:o?dated(m.at):t('gOpenB')})),icon('M9 6l6 6-6 6'));
  if(o)pic.innerHTML=pup('idle',o,64);else pic.append(...['base','lid'].map(x=>el('img',{src:`opening/box-${x}.webp`,alt:''})));
  b.onclick=()=>{if(m.closed){$('album').close();showBox(m.closed)}else{page=m.key;drawAlbum();$('album').scrollTop=0;$('aBack').focus({preventScroll:true})}};return el('li',{},b)}))};
const openAlbum=key=>{page=key||null;drawAlbum();if(!$('album').open)$('album').showModal();$('album').scrollTop=0};
$('aBack').onclick=()=>{const k=page;page=null;drawAlbum();$('aRows').children[memories().findIndex(m=>m.key===k)]?.firstChild.focus()};
// 手紙と再生はプレゼントの画面を借りる。閉じたらこのページに戻る
$('aRead').onclick=()=>{returnTo=page;$('album').close();showLetter(returnTo)};
$('aPlay').onclick=()=>{returnTo=page;$('album').close();showBox(returnTo.slice(5))};
$('aWear').onclick=()=>{const k=page;if(act(d=>{d.rewards.wear=k},{again:()=>$('aWear').onclick()})){$('album').close();react('wear')}};
$('aGo').onclick=()=>{$('wear').close();openAlbum()};
