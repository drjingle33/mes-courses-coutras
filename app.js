const $=id=>document.getElementById(id);
const defaults=['Boulangerie','Fruits et légumes','Boucherie / Volaille','Poissonnerie','Charcuterie / Fromage','Produits frais','Épicerie salée','Épicerie sucrée','Boissons','Surgelés','Hygiène / Beauté','Entretien','Animalerie','Divers'];
let s={products:[],list:[],receipts:[],rays:defaults,budget:100,monthBudget:400,showDone:false};
try{Object.assign(s,JSON.parse(localStorage.getItem('courses-coutras')||'{}'))}catch(e){}
let page='Accueil',edit=null,pending=[],photo='',ocr=null,ticketDate=null,ticketTotal=null;
const selectedProducts=new Set();
const APP_VERSION='1.3.3';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>(+n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const id=()=>crypto.randomUUID?.()||Date.now()+Math.random()+'';
const save=()=>{try{localStorage.setItem('courses-coutras',JSON.stringify(s));return true}catch(e){alert('Stockage plein. Exportez vos données et réduisez les photos.');return false}};
const prod=i=>s.products.find(p=>p.id===i.product);
const total=(done=null)=>s.list.filter(i=>done===null||i.done===done).reduce((a,i)=>a+(prod(i)?.price||0)*i.qty,0);
const pic=p=>p?.photo?`<img class="thumb" src="${p.photo}" alt="">`:'<div class="thumb row" style="justify-content:center">🛒</div>';
const rayOpts=v=>s.rays.map(r=>`<option ${r===v?'selected':''}>${esc(r)}</option>`).join('');
const field=(label,key,value='',type='text')=>`<label>${label}<input name="${key}" type="${type}" value="${esc(value)}" ${type==='number'?'step="0.01" min="0"':''}></label>`;
function go(p){page=p;render()}
function render(){
$('nav').innerHTML=['Accueil','Courses','Produits','Tickets','Réglages'].map(p=>`<button class="${p===page?'active':''}" onclick="go('${p}')">${{Accueil:'⌂',Courses:'🛒',Produits:'📦',Tickets:'📄',Réglages:'⚙️'}[p]}<br>${p}</button>`).join('');
let a='';
if(page==='Accueil'){
let spent=s.receipts.filter(r=>r.date.startsWith(new Date().toISOString().slice(0,7))).reduce((x,r)=>x+r.total,0);
a=`<h1>Bonjour 👋</h1><div class="card"><small>MON MAGASIN</small><h2>Leclerc Coutras</h2><small>Budget des courses en cours</small><div class="total">${money(total(true))} / ${money(s.budget)}</div><progress max="${Math.max(s.budget,1)}" value="${total(true)}"></progress><p>${s.list.filter(i=>i.done).length}/${s.list.length} articles achetés</p><button style="width:100%" onclick="go('Courses')">Voir ma liste</button></div><div class="card"><small>Dépenses du mois (tickets validés)</small><div class="total">${money(spent)}</div><p>Budget mensuel : ${money(s.monthBudget)}</p></div><div class="tools"><button onclick="openProduct()">＋ Nouveau produit</button><button class="green" onclick="go('Tickets')">📄 Scanner un ticket</button></div>`;
}
if(page==='Courses'){
a=`<h1>Mes courses</h1><div class="card"><small>Panier estimé</small><div class="total">${money(total(true))}</div><p>Reste à acheter : ${money(total(false))} · Liste totale : ${money(total())}</p></div><div class="tools"><button onclick="openAdd()">＋ Ajouter</button><button class="secondary" onclick="newList()">Nouvelle liste</button></div>`;
for(const r of s.rays){let items=s.list.filter(i=>!i.done&&prod(i)?.ray===r);if(items.length)a+=`<section class="card"><h2>${esc(r)}</h2>${items.map(itemHTML).join('')}</section>`}
let done=s.list.filter(i=>i.done);if(done.length)a+=`<button class="secondary" style="width:100%" onclick="s.showDone=!s.showDone;save();render()">Articles achetés (${done.length}) ${s.showDone?'▲':'▼'}</button>${s.showDone?`<div class="card">${done.map(itemHTML).join('')}</div>`:''}`;
if(!s.list.length)a+='<div class="card">Ajoutez vos produits pour préparer votre liste.</div>';
}
if(page==='Produits'){
a=`<h1>Mes produits</h1><button onclick="openProduct()">＋ Créer un produit</button><input id="search" placeholder="Rechercher un produit" oninput="filterProducts()"><div id="products"></div>`;
}
if(page==='Tickets'){
a=`<h1>Mes tickets</h1><div class="card"><h2>Importer un ticket</h2><p class="muted">PDF texte, photo, capture d'écran ou texte copié.</p><div class="tools"><button onclick="pick('application/pdf,image/*','ticket')">Importer</button><button onclick="pick('image/*','camera')">Photographier</button></div><label>Ou collez le texte du ticket<textarea id="ticketText" rows="6" placeholder="Libellés et prix..."></textarea></label><button onclick="parseTicket()">Analyser le texte</button><p class="muted">Pour les photos, le moteur OCR doit être chargé avec Internet la première fois. Les PDF image nécessitent une capture d'écran ou une photo.</p><div id="scanStatus"></div></div><div id="review"></div><h2>Historique</h2>${s.receipts.slice().reverse().map(r=>`<div class="card"><b>${esc(r.date)}</b><span style="float:right">${money(r.total)}</span><p>${r.lines.length} lignes</p><button class="secondary" onclick="showReceipt('${r.id}')">Voir le ticket</button></div>`).join('')||'<p>Aucun ticket validé.</p>'}`;
}
if(page==='Réglages'){
a=`<h1>Réglages</h1><div class="card"><h2>Mise à jour de l’application</h2><p>Version installée : v${APP_VERSION}</p><p id="updateStatus" class="muted" role="status">Prête à vérifier.</p><button id="updateButton" onclick="checkForUpdate()">Rechercher une mise à jour</button><button id="applyUpdate" style="display:none" onclick="applyUpdate()">Mettre à jour maintenant</button></div><div class="card"><h2>Budget</h2>${field('Budget par courses (€)','budget',s.budget,'number')}${field('Budget mensuel (€)','month',s.monthBudget,'number')}<button onclick="s.budget=Number(document.querySelector('[name=budget]').value);s.monthBudget=Number(document.querySelector('[name=month]').value);save();render()">Enregistrer</button></div><div class="card"><h2>Ordre des rayons</h2>${s.rays.map((r,i)=>`<div class="row item"><div class="grow">${esc(r)}</div><button class="secondary" onclick="moveRay(${i},-1)">↑</button><button class="secondary" onclick="moveRay(${i},1)">↓</button></div>`).join('')}<button onclick="addRay()">＋ Rayon</button></div><div class="card"><h2>Sauvegarde</h2><div class="tools"><button onclick="exportData()">Exporter JSON</button><button class="secondary" onclick="pick('application/json','backup')">Restaurer</button></div><p class="muted">Exportez régulièrement vos données, notamment avant de changer de téléphone.</p></div>`;
}
$('app').innerHTML=a;
if(page==='Produits')filterProducts();
if(page==='Tickets'&&pending.length)review();
if(page==='Réglages')updateUI();
}
function itemHTML(i){let p=prod(i);if(!p)return '';return `<div class="item"><div class="row">${pic(p)}<div class="grow"><b>${esc(p.name)}</b><div class="muted">${i.qty} × ${money(p.price)}</div></div><span class="money">${money(i.qty*p.price)}</span><button class="check ${i.done?'done':''}" onclick="toggle('${i.id}')">${i.done?'✓':'○'}</button></div><div class="row"><button class="link" onclick="qty('${i.id}',-1)">−</button>${i.qty}<button class="link" onclick="qty('${i.id}',1)">＋</button><button class="link" onclick="quickPrice('${p.id}')">Prix</button><button class="link" onclick="removeItem('${i.id}')">Retirer</button></div></div>`}
function toggle(k){let i=s.list.find(x=>x.id===k);i.done=!i.done;save();render()}
function qty(k,d){let i=s.list.find(x=>x.id===k);i.qty=Math.max(1,i.qty+d);save();render()}
function removeItem(k){s.list=s.list.filter(i=>i.id!==k);save();render()}
function newList(){if(s.list.length&&!confirm('Effacer la liste actuelle ? Les produits et tickets restent enregistrés.'))return;s.list=[];s.showDone=false;save();render()}
function dialog(title,content,fn){$('ft').textContent=title;$('fields').innerHTML=content;$('form').onsubmit=e=>{e.preventDefault();fn(new FormData(e.target));dlg.close();render()};dlg.showModal()}
function openAdd(){if(!s.products.length){openProduct();return}selectedProducts.clear();let groups=s.rays.map(r=>`<h3>${esc(r)}</h3>${s.products.filter(p=>p.ray===r).map(p=>`<label class="multirow"><input type="checkbox" value="${esc(p.id)}" onchange="selectForList(this)"><span>${esc(p.name)} <small>${money(p.price)}</small></span></label>`).join('')}`).join('');dialog('Ajouter plusieurs produits',`<p>Cochez les produits dans chaque rayon.</p><input placeholder="Rechercher" oninput="filterMulti(this.value)"><div id="multiProducts" class="multilist">${groups}</div><p id="multiCount" role="status">0 produit sélectionné</p><label>Quantité par produit<input name="qty" type="number" min="1" step="1" value="1"></label>`,f=>{if(!selectedProducts.size){alert('Sélectionnez au moins un produit.');return}let q=Math.max(1,Math.floor(+f.get('qty')||1));for(const k of selectedProducts){let i=s.list.find(x=>x.product===k);if(i){i.qty+=q;i.done=false}else s.list.push({id:id(),product:k,qty:q,done:false})}save();selectedProducts.clear()});}
function selectForList(el){if(el.checked)selectedProducts.add(el.value);else selectedProducts.delete(el.value);$('multiCount').textContent=selectedProducts.size+' produit(s) sélectionné(s)'}
function filterMulti(q){q=q.toLowerCase();document.querySelectorAll('#multiProducts .multirow').forEach(el=>{el.hidden=!el.textContent.toLowerCase().includes(q)})}
function openProduct(k){let p=s.products.find(x=>x.id===k)||{};photo=p.photo||'';dialog(k?'Modifier le produit':'Nouveau produit',`${field('Nom','name',p.name)}${field('Marque','brand',p.brand)}<label>Rayon<select name="ray">${rayOpts(p.ray)}</select></label>${field('Allée / emplacement','aisle',p.aisle)}${field('Prix (€)','price',p.price||0,'number')}${field('Code-barres','barcode',p.barcode)}<label>Photo<input type="file" accept="image/*" capture="environment" onchange="readPhoto(this.files[0])"></label>`,f=>{let name=String(f.get('name')).trim();if(!name){alert('Nom requis');return}let v={id:k||id(),name,brand:f.get('brand'),ray:f.get('ray'),aisle:f.get('aisle'),price:+f.get('price'),barcode:f.get('barcode'),photo,history:p.history||[]};if(k)s.products=s.products.map(x=>x.id===k?v:x);else s.products.push(v);save()})}
function readPhoto(f){if(!f)return;let u=URL.createObjectURL(f),im=new Image;im.onload=()=>{let c=document.createElement('canvas'),scale=Math.min(1,600/Math.max(im.width,im.height));c.width=im.width*scale;c.height=im.height*scale;c.getContext('2d').drawImage(im,0,0,c.width,c.height);photo=c.toDataURL('image/jpeg',.72);URL.revokeObjectURL(u)};im.src=u}
function filterProducts(){let q=($('search')?.value||'').toLowerCase();$('products').innerHTML=s.products.filter(p=>(p.name+' '+p.brand+' '+p.barcode).toLowerCase().includes(q)).map(p=>`<div class="card"><div class="row">${pic(p)}<div class="grow"><b>${esc(p.name)}</b><div class="muted">${esc(p.brand)} · ${esc(p.ray)} ${esc(p.aisle)}</div></div><b>${money(p.price)}</b></div><div class="tools"><button class="secondary" onclick="openProduct('${p.id}')">Modifier</button><button onclick="quickAdd('${p.id}')">＋ Liste</button></div></div>`).join('')||'<div class="card">Aucun produit.</div>'}
function quickAdd(k){let i=s.list.find(x=>x.product===k);if(i){i.qty++;i.done=false}else s.list.push({id:id(),product:k,qty:1,done:false});save();alert('Ajouté à la liste')}
function quickPrice(k){let p=s.products.find(x=>x.id===k);let n=prompt('Prix du jour (€)',p.price);if(n===null||!Number.isFinite(Number(n.replace(',','.'))))return;let v=Number(n.replace(',','.'));p.history.push({date:new Date().toISOString().slice(0,10),old:p.price,price:v});p.price=v;save();render()}
function moveRay(i,d){let j=i+d;if(j<0||j>=s.rays.length)return;[s.rays[i],s.rays[j]]=[s.rays[j],s.rays[i]];save();render()}
function addRay(){let r=prompt('Nom du rayon');if(r&&!s.rays.includes(r)){s.rays.push(r);save();render()}}
function pick(accept,mode){$('file').accept=accept;$('file').dataset.mode=mode;if(mode==='camera')$('file').setAttribute('capture','environment');else $('file').removeAttribute('capture');$('file').click()}
$('file').onchange=async e=>{let f=e.target.files[0],mode=e.target.dataset.mode;if(!f)return;if(mode==='backup'){try{let v=JSON.parse(await f.text());if(!v.products||!v.list||!v.receipts||!v.rays)throw Error();if(confirm('Remplacer les données actuelles ?')){s=v;save();render()}}catch{alert('Sauvegarde invalide')}return}try{if(f.type==='application/pdf'){await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';let doc=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise,lines=[];for(let i=1;i<=doc.numPages;i++){let p=await doc.getPage(i),t=await p.getTextContent(),rows={};t.items.forEach(x=>{let y=Math.round(x.transform[5]);(rows[y]??=[]).push(x)});Object.keys(rows).sort((a,b)=>b-a).forEach(y=>lines.push(rows[y].sort((a,b)=>a.transform[4]-b.transform[4]).map(x=>x.str).join(' ')))}$('ticketText').value=lines.join('\n');if(!$('ticketText').value.trim())alert('PDF sans texte. Faites une capture d’écran puis importez-la pour OCR.')}else{ $('scanStatus').textContent='Lecture OCR en cours…';await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');let result=await Tesseract.recognize(f,'fra+eng');$('ticketText').value=result.data.text;$('scanStatus').textContent='Lecture terminée. Vérifiez le texte.'}}catch(err){alert('Lecture impossible : vérifiez la connexion Internet ou utilisez le texte copié.')}e.target.value='';if($('ticketText').value.trim())parseTicket()};
function loadScript(src){return new Promise((ok,no)=>{let x=document.createElement('script');x.src=src;x.onload=ok;x.onerror=no;document.head.append(x)})}
function parseTicket(){
 const t=$('ticketText').value;if(!t.trim())return alert('Ajoutez le texte du ticket.');
 pending=[];ticketDate=null;ticketTotal=null;
 const rows=t.split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
 const num=x=>Number(x.replace(',','.'));
 const amount='(-?\\d+[.,]\\d{2})';
 let carry='',qty=1,unit=null; let fallbackDate=null;
 const meta=/^(?:reste\s+[àa]|amex|1\s+5%|3\s+20%|lot\s+liste|cumul\s+disponible|vous\s+avez|total|sous.total|tva|carte|cb\b|especes|monnaie|remise|bon\b|solde|montant|net\b|[àa]\s+payer|reglement|règlement|credit|debit)/i;
 const datePattern=/\b(\d{2})[\/.-](\d{2})[\/.-](\d{2}|\d{4})\b/;
 const dateISO=d=>{let y=Number(d[3]);if(y<100)y+=2000;let v=new Date(y,Number(d[2])-1,Number(d[1]));return v.getFullYear()===y&&v.getMonth()===Number(d[2])-1&&v.getDate()===Number(d[1])?`${y}-${d[2]}-${d[1]}`:null};
 const explicit=rows.find(l=>/date|ticket|leclerc/i.test(l)&&!meta.test(l)&&datePattern.test(l));
 if(explicit)ticketDate=dateISO(explicit.match(datePattern));
 const payable=rows.find(l=>/^reste\s+[àa]\s+payer/i.test(l))||rows.find(l=>/net\s+[àa]\s+payer|total\s+[àa]\s+payer/i.test(l));
 if(payable){let a=payable.match(/(\d+[.,]\d{2})/);if(a)ticketTotal=num(a[1]);}
 let inFooter=false;
 for(let line of rows){
  let d=line.match(datePattern);
  if(d&&!ticketDate&&!meta.test(line)&&!fallbackDate)fallbackDate=dateISO(d);
  if(/^reste\s+[àa]\s+payer|^amex|^total\s+[àa]\s+payer/i.test(line))inFooter=true;
  if(inFooter||meta.test(line)){carry='';qty=1;unit=null;continue;}
  let tm=line.match(new RegExp('\\b(?:TOTAL\\s+(?:A\\s+PAYER|NET|TTC)|NET\\s+A\\s+PAYER|A\\s+PAYER)\\s*[:.]?\\s*'+amount,'i'));
  if(tm&&ticketTotal===null)ticketTotal=num(tm[1]);
  if(/^\d+(?:[.,]\d+)?\s*[xX]\s*\d+[.,]\d{2}\s*€?/.test(line)){
   let q=line.match(/^(\d+(?:[.,]\d+)?)\s*[xX]\s*(\d+[.,]\d{2})/);qty=num(q[1]);unit=num(q[2]);
  }
  let m=line.match(new RegExp('^(.*?\\S)\\s+('+amount.slice(1,-1)+')\\s*€?(?:\\s+\\d{1,2})?\\s*$'));
  if(!m){
   if(/^[A-ZÀ-Ü][A-ZÀ-Ü0-9\s'’/().-]{2,}$/.test(line)&&!/\b(TOTAL|TVA|CARTE|MAGASIN|LECLERC|TICKET|CAISSE|BONJOUR|MERCI|DATE|ARTICLE|QUANTITE|SOUS.TOTAL|REMISE)\b/i.test(line))carry=line;
   continue;
  }
  let name=m[1].replace(/\.{2,}/g,'').trim(),price=num(m[2]);
  if(meta.test(name)||/^(?:\d+\s+)?(?:TVA|BASE|TAUX|MONTANT)/i.test(name)){carry='';qty=1;unit=null;continue;}
  if(/^(TOTAL|SOUS.TOTAL|TVA|CARTE|CB\b|ESPECES|MONNAIE|REMISE|BON |SOLDE|MONTANT|NET |A PAYER|REGLEMENT|CREDIT|DEBIT)/i.test(name)){carry='';qty=1;unit=null;continue}
  if(/^\d/.test(name)&&carry){name=carry;carry=''}
  else carry='';
  if(name.length<2)continue;
  pending.push({id:id(),name,price,qty,unit,ray:suggestedRay(name),include:true,product:s.products.find(p=>p.name.toUpperCase()===name.toUpperCase())?.id||''});
  qty=1;unit=null;
 }
 if(!ticketDate)ticketDate=fallbackDate;
 if(!pending.length)return alert('Aucune ligne détectée. Vérifiez le texte extrait du PDF.');
 review();
}
function suggestedRay(name){
 const n=name.toUpperCase();
 const rules=[['Fruits et légumes',/CELERI|ORANGE|PDT |POMME DE TERRE|OIGNON|LIME |BANANE|CAROTTE|POIREAU|SALADE/],['Boucherie / Volaille',/JARRET|VEAU|BOEUF|BŒUF|POULET|PORC|DINDE|AGNEAU|STEAK/],['Poissonnerie',/SAUMON|PAVE |POISSON|CREVETTE|THON FRAIS/],['Produits frais',/BEURRE|RACLETTE|YAOURT|LAIT FRAIS|CREME FRAICHE|CRÈME FRAÎCHE/],['Charcuterie / Fromage',/EMMENTAL|JAMBON|SAUCISSON|FROMAGE/],['Boissons',/BIERE|LEFFE|KARMELIET|CREMANT|LUBERON|AOP .*75CL|AOC .*BALLARIN|SODA|JUS DE FRUIT/],['Entretien',/ESSUIE TOUT|ESSUIE-TOUT|LESSIVE|EPONGE|NETTOYANT/],['Épicerie salée',/TOMATE|PZ CONC|SCE CRUD|PATES|PÂTES|RIZ |CONSERVE/],['Surgelés',/SURGELE|SURGELÉ/],['Hygiène / Beauté',/SHAMPOO|DENTIFRICE|SAVON/],['Animalerie',/CROQUETTE/]];
 for(const [r,re] of rules)if(re.test(n)&&s.rays.includes(r))return r;return s.rays.includes('Divers')?'Divers':s.rays[0];
}
function review(){let el=$('review');if(!el)return;el.innerHTML=`<div class="card"><h2>Vérifier avant validation</h2><p class="muted">Corrigez les noms, prix et produits associés. Prix de ligne : total payé pour chaque article. Décochez totaux, TVA et lignes non pertinentes. Saisissez les remises en négatif si vous les incluez.</p>${ticketDate?'Date du ticket : '+ticketDate:''}<label>Date d'achat à vérifier<input type="date" value="${esc(ticketDate||'')}" onchange="ticketDate=this.value||null"></label><p>${pending.length} lignes · Total détecté : ${ticketTotal===null?'non détecté':money(ticketTotal)} · Total sélectionné : ${money(pending.filter(l=>l.include).reduce((a,l)=>a+l.price,0))}</p>${pending.map((l,i)=>`<div class="item"><label><input style="width:auto" type="checkbox" ${l.include?'checked':''} onchange="pending[${i}].include=this.checked"> Inclure</label><input value="${esc(l.name)}" onchange="pending[${i}].name=this.value"><small>Quantité : ${l.qty||1} ${l.unit?' · Prix unitaire : '+money(l.unit):''}</small><input type="number" step=".01" value="${l.price}" onchange="pending[${i}].price=+this.value"><label>Rayon<select onchange="pending[${i}].ray=this.value">${rayOpts(l.ray)}</select></label><select onchange="pending[${i}].product=this.value"><option value="">Nouveau produit / ligne libre</option>${s.products.map(p=>`<option value="${p.id}" ${l.product===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>`).join('')}<button onclick="validateTicket()">Valider le ticket</button></div>`}
function validateTicket(){if(!ticketDate){alert('Renseignez la date d’achat avant validation.');return}if(ticketTotal===null){alert('Montant à payer non détecté. Vérifiez le ticket avant validation.');return}let lines=pending.filter(l=>l.include),total=Math.round(lines.reduce((a,l)=>a+l.price,0)*100)/100;if(!lines.length)return alert('Aucune ligne sélectionnée');if(ticketTotal!==null&&Math.abs(ticketTotal-total)>0.01&&!confirm('Attention : total sélectionné '+money(total)+' différent du total détecté '+money(ticketTotal)+'. Enregistrer quand même ?'))return;if(s.receipts.some(r=>r.total===total&&JSON.stringify(r.lines.map(l=>l.name))===JSON.stringify(lines.map(l=>l.name)))&&!confirm('Ticket identique déjà présent. Continuer ?'))return;for(let l of lines){let p=s.products.find(x=>x.id===l.product);if(!p&&l.price>=0){p={id:id(),name:l.name,brand:'',ray:l.ray||suggestedRay(l.name),aisle:'',price:l.unit||l.price,barcode:'',photo:'',history:[]};s.products.push(p);l.product=p.id;}if(p&&l.price>=0){p.history.push({date:ticketDate||new Date().toISOString().slice(0,10),old:p.price,price:l.unit||l.price});p.price=l.unit||l.price}}s.receipts.push({id:id(),date:ticketDate||new Date().toISOString().slice(0,10),total,lines});pending=[];if(save()){render();alert('Ticket enregistré. Les produits sont disponibles dans Produits et peuvent être ajoutés à la liste de courses.')}}
function showReceipt(k){let r=s.receipts.find(x=>x.id===k);dialog('Ticket du '+r.date,`<p>${r.lines.map(l=>esc(l.name)+' — '+money(l.price)).join('<br>')}</p><b>${money(r.total)}</b>`,()=>{})}
function exportData(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));a.download='mes-courses-sauvegarde.json';a.click();URL.revokeObjectURL(a.href)}
let updateReg=null, updateWorker=null, updateRegistration=null, remoteVersion=null;
const workerURL=new URL('./sw.js',document.baseURI).href;
const workerScope=new URL('./',workerURL).pathname;
const versionURL=new URL('./version.json',document.baseURI).href;
function updateUI(){if(page!=='Réglages')return;const b=$('applyUpdate');if(b)b.style.display=(updateWorker||remoteVersion)?'block':'none';}
function updateMessage(msg){if(page==='Réglages'&&$('updateStatus'))$('updateStatus').textContent=msg;}
function readyWorker(w){updateWorker=w;updateMessage('Nouvelle version téléchargée. Prête à installer.');updateUI();}
function watchWorker(w){if(!w)return;if(w.state==='installed'&&navigator.serviceWorker.controller)readyWorker(w);w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)readyWorker(w);});}
function registerUpdater(force=false){if(updateRegistration&&!force)return updateRegistration;const p=navigator.serviceWorker.register(workerURL,{scope:workerScope,updateViaCache:'none'}).then(r=>{updateReg=r;if(r.waiting&&navigator.serviceWorker.controller)readyWorker(r.waiting);watchWorker(r.installing);r.addEventListener('updatefound',()=>watchWorker(r.installing));return r;});updateRegistration=p;p.catch(()=>{if(updateRegistration===p)updateRegistration=null;});return p;}
async function checkForUpdate(){
 if(!navigator.onLine){updateMessage('Appareil hors ligne.');return;}
 updateMessage('Recherche en cours…');
 try{
  const res=await fetch(versionURL,{cache:'no-store'});
  if(!res.ok)throw new Error('HTTP '+res.status);
  const v=await res.json();
  if(!/^\\d+\\.\\d+\\.\\d+$/.test(v.version))throw new Error('Version distante invalide');
  remoteVersion=v.version!==APP_VERSION?v.version:null;updateUI();
 }catch(e){updateMessage('Impossible de joindre le fichier de version : '+e.message);return;}
 if(!('serviceWorker' in navigator)){updateMessage(remoteVersion?'Version '+remoteVersion+' disponible. Rechargez la page.':'Version à jour (service hors ligne indisponible).');return;}
 try{
  let r=await registerUpdater();
  if(!r.active&&!r.installing&&!r.waiting){
   // Répare l’enregistrement vide rencontré sur Safari.
   await r.unregister();updateRegistration=null;updateReg=null;
   r=await registerUpdater(true);
  }
  if(r.active||r.installing||r.waiting)await r.update();
  if(r.waiting&&navigator.serviceWorker.controller)readyWorker(r.waiting);
  else if(r.installing){watchWorker(r.installing);updateMessage('Téléchargement de la mise à jour…');}
  else updateMessage(remoteVersion?'Version '+remoteVersion+' disponible. Rechargez la page.':(r.active?'Application à jour (v'+APP_VERSION+').':'Version v'+APP_VERSION+' publiée. Service hors ligne en cours d’activation.'));
 }catch(e){updateMessage(remoteVersion?'Version '+remoteVersion+' disponible. Rechargez la page.':'Version v'+APP_VERSION+' publiée. Service hors ligne indisponible : '+e.name+' — '+e.message);}
}
function applyUpdate(){if(updateWorker){updateMessage('Installation en cours…');updateWorker.postMessage({type:'SKIP_WAITING'});}else if(remoteVersion){location.reload();}else checkForUpdate();}
render();
if('serviceWorker' in navigator){let reloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!reloaded){reloaded=true;location.reload();}});registerUpdater().catch(()=>{});}
