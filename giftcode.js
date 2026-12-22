// プレゼントの暗号化と復号。画面には触れない(作成ツール・テストと共用)。標準の WebCrypto だけを使う。
const Gift=(()=>{
const A='0123456789ABCDEFGHJKMNPQRSTVWXYZ',N=20,MAGIC='BORIGFT1',BLOCK=65536,HEAD=8+12,TAG=16,POSES=['idle','nap','jump','cheer'];
const E=new TextEncoder,D=new TextDecoder,fail=code=>{throw Object.assign(new Error(code),{code})},obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const show=s=>'BORI-'+s.match(/.{4}/g).join('-');
// コードから、ファイル名(id)と鍵を別々に作る。id から鍵やコードは求められない
const derive=async(code,info,bits)=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:E.encode('kaimono-gift-v1'),info:E.encode(info)},await crypto.subtle.importKey('raw',E.encode(code),'HKDF',false,['deriveBits']),bits));
const key=async(code,use)=>crypto.subtle.importKey('raw',await derive(code,'key',256),'AES-GCM',false,[use]);
const id=async code=>[...await derive(code,'id',128)].map(b=>b.toString(16).padStart(2,'0')).join('');
const aad=i=>E.encode(MAGIC+i);
const text=(x,n)=>typeof x==='string'&&!!x.trim()&&x.length<=n;
const problems=p=>{const o=[];if(!obj(p)||p.v!==1)return['形式が正しくありません'];
 if(!text(p.name,40)||!text(p.names?.ko,40))o.push('日本語名と韓国語名が必要です');if(!text(p.message?.ja,3000)||!text(p.message?.ko,3000))o.push('日本語と韓国語のメッセージが必要です(それぞれ3000文字まで)');
 for(const k of POSES)if(!/^UklGR[A-Za-z0-9+/]+=*$/.test(p.images?.[k]||''))o.push(k+' の画像(WebP)がありません');return o};
return{POSES,BLOCK,MAGIC,id,problems,
 // 32種の文字を20個 = 100ビット。256は32で割り切れるので偏らない
 newCode:()=>show([...crypto.getRandomValues(new Uint8Array(N))].map(b=>A[b&31]).join('')),
 // 貼り付けた文章からコードを探す。小文字・全角・空白・読み違えやすい文字(O I L)は直す
 find(raw){const s=String(raw).normalize('NFKC').toUpperCase().replace(/[‐-―−ー]/g,'-'),fix=x=>{x=x.replace(/-/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');return[...x].every(c=>A.includes(c))?show(x):null};
  const m=s.match(/BORI((?:-[0-9A-Z]{4}){5})(?![0-9A-Z-])/)||s.replace(/[\s-]/g,'').match(/^BORI([0-9A-Z]{20})$/);return m?fix(m[1]):null},
 // 中身の大きさが分からないよう、64KB の倍数に揃える。IV は毎回新しく作る(鍵もコードごとに違う)
 async seal(code,payload){const bad=problems(payload);if(bad.length)throw new Error(bad.join('\n'));const j=E.encode(JSON.stringify(payload)),size=Math.ceil((HEAD+TAG+4+j.length)/BLOCK)*BLOCK,plain=new Uint8Array(size-HEAD-TAG);
  new DataView(plain.buffer).setUint32(0,j.length);plain.set(j,4);const i=await id(code),iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(i)},await key(code,'encrypt'),plain)),out=new Uint8Array(size);out.set(E.encode(MAGIC));out.set(iv,8);out.set(ct,HEAD);return{id:i,bytes:out}},
 async open(code,bytes){if(bytes.length<=HEAD+TAG||D.decode(bytes.subarray(0,8))!==MAGIC)fail('broken');
  try{const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(8,HEAD),additionalData:aad(await id(code))},await key(code,'decrypt'),bytes.slice(HEAD))),n=new DataView(plain.buffer).getUint32(0),p=JSON.parse(D.decode(plain.subarray(4,4+n)));
   if(!problems(p).length)return p}catch{}fail('broken')},
}})();
if(typeof module!=='undefined')module.exports=Gift;
