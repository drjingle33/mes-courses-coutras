const $=id=>document.getElementById(id);
const defaults=['Boulangerie','Fruits et légumes','Boucherie / Volaille','Poissonnerie','Charcuterie / Fromage','Produits frais','Épicerie salée','Épicerie sucrée','Boissons','Surgelés','Hygiène / Beauté','Entretien','Animalerie','Divers'];
let s={products:[],list:[],receipts:[],rays:defaults,budget:100,monthBudget:400,showDone:false};
try{Object.assign(s,JSON.parse(localStorage.getItem('courses-coutras')||'{}'))}catch(e){}
let page='Accueil',edit=null,pending=[],photo='',ocr=null,ticketDate=null,ticketTotal=null,ticketGross=null,ticketDiscount=0;
const selectedProducts=new Set();
const APP_VERSION='1.3.6';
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

function parseLeclerc(text){
 const rows=text.split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
 const num=x=>Math.round(Number(x.replace(',','.'))*100);
 const amount='([0-9]+[.,][0-9]{2})';
 let date=null,gross=null,discount=0,paid=null,ray='',carry='',qty=1,unit=null,footer=false,started=false;
 const articles=[];
 const dm=rows.find(x=>/^Ticket\s+\d{2}\/\d{2}\/\d{2,4}/i.test(x))?.match(/(\d{2})\/(\d{2})\/(\d{2,4})/);
 if(dm)date=(dm[3].length===2?'20':'')+dm[3]+'-'+dm[2]+'-'+dm[1];
 const fallback=rows.find(x=>/caisse|ticket/i.test(x)&&/\d{2}\/\d{2}\/\d{2,4}/.test(x))?.match(/(\d{2})\/(\d{2})\/(\d{2,4})/);
 if(!date&&fallback)date=(fallback[3].length===2?'20':'')+fallback[3]+'-'+fallback[2]+'-'+fallback[1];
 const grossRow=rows.find(x=>/^Total\s+\d+\s+articles/i.test(x));
 const discountRow=rows.find(x=>/^Bon\s+imm[ée]diat/i.test(x));
 const paidRow=rows.find(x=>/^Reste\s+[àa]\s+payer/i.test(x))||rows.find(x=>/^(?:net|total)\s+[àa]\s+payer/i.test(x));
 const lastAmount=x=>{const a=x?.match(new RegExp(amount+'\\s*$'));return a?num(a[1]):null};
 gross=lastAmount(grossRow); discount=lastAmount(discountRow)||0; paid=lastAmount(paidRow);
 const categories={
 'EPICERIE':'Épicerie salée','LIQUIDES':'Boissons','DPH':'Entretien',
 'FRUITS ET LEGUMES':'Fruits et légumes','CREMERIE':'Produits frais',
 'BOUCHERIE TRADITIONNELLE':'Boucherie / Volaille','POISSONNERIE':'Poissonnerie'
 };
 const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 for(const line of rows){
  if(/^Total\s+\d+\s+articles|^Reste\s+[àa]\s+payer|^BONS DE REDUCTION/i.test(line)){footer=true;break;}
  if(/^>>/.test(line)){started=true;ray=categories[norm(line.replace(/^>>\s*/,''))]||suggestedRay(line);carry='';qty=1;unit=null;continue;}
  if(footer||/^(?:Bon\s+imm|Amex|CUMUL|Lot\s+LISTE)/i.test(line))continue;
  const multi=line.match(new RegExp('^([0-9]+(?:[.,][0-9]+)?)\\s*(kg)?\\s*[xX]\\s*'+amount+'\\s*€(?:\\s*\\/\\s*kg)?\\s+'+amount+'\\s+\\d+\\s*$','i'));
  if(multi&&carry){qty=Number(multi[1].replace(',','.'));unit=num(multi[3]);const price=num(multi[4]);articles.push({name:carry,price:price/100,qty,unit:unit/100,ray:ray||suggestedRay(carry)});carry='';qty=1;unit=null;continue;}
  const item=line.match(new RegExp('^(.+?)\\s+'+amount+'\\s+\\d{1,2}\\s*$'));
  if(item){
   let name=item[1];const price=num(item[2]);
   if(/^\d+(?:[.,]\d+)?\s*[xX]\s*€?$/.test(name)&&carry){name=carry;carry='';}
   if(/^(?:TVA|BASE|TAUX|MONTANT)/i.test(name))continue;
   if(started||! /^(?:Total|Carte|Ticket|Caisse|Date|Leclerc)/i.test(name))articles.push({name,price:price/100,qty,unit:unit===null?null:unit/100,ray:ray||suggestedRay(name)});
   qty=1;unit=null;continue;
  }
  const q=line.match(/^(\d+(?:[.,]\d+)?)\s*[xX]\s*(\d+[.,]\d{2})/i);
  if(q&&carry){qty=Number(q[1].replace(',','.'));unit=num(q[2]);continue;}
  if(/^[A-ZÀ-Ü][A-ZÀ-Ü0-9\s'’/().,=+%-]{2,}$/.test(line)&&! /^(?:TOTAL|TVA|CARTE|MAGASIN|LECLERC|TICKET|CAISSE|BONJOUR|MERCI|DATE|ARTICLE|QUANTITE|SOUS.TOTAL|REMISE|BON |SOLDE|MONTANT|NET |A PAYER|REGLEMENT|CREDIT|DEBIT)/i.test(line))carry=line;
 }
 return {date,gross:gross===null?null:gross/100,discount:discount/100,paid:paid===null?null:paid/100,articles};
}
function parseTicket(){
 const t=$('ticketText').value;if(!t.trim())return alert('Ajoutez le texte du ticket.');
 const result=parseLeclerc(t);
 ticketDate=result.date;ticketTotal=result.paid;ticketGross=result.gross;ticketDiscount=result.discount;
 pending=result.articles.map(l=>({...l,id:id(),include:true,product:s.products.find(p=>p.name.toUpperCase()===l.name.toUpperCase())?.id||''}));
 if(!pending.length)return alert('Aucune ligne détectée. Vérifiez le texte extrait du PDF.');
 review();
}
function suggestedRay(name){
 const n=name.toUpperCase();
 const rules=[['Fruits et légumes',/CELERI|ORANGE|PDT |POMME DE TERRE|OIGNON|LIME |BANANE|CAROTTE|POIREAU|SALADE/],['Boucherie / Volaille',/JARRET|VEAU|BOEUF|BŒUF|POULET|PORC|DINDE|AGNEAU|STEAK/],['Poissonnerie',/SAUMON|PAVE |POISSON|CREVETTE|THON FRAIS/],['Produits frais',/BEURRE|RACLETTE|YAOURT|LAIT FRAIS|CREME FRAICHE|CRÈME FRAÎCHE/],['Charcuterie / Fromage',/EMMENTAL|JAMBON|SAUCISSON|FROMAGE/],['Boissons',/BIERE|LEFFE|KARMELIET|CREMANT|LUBERON|AOP .*75CL|AOC .*BALLARIN|SODA|JUS DE FRUIT/],['Entretien',/ESSUIE TOUT|ESSUIE-TOUT|LESSIVE|EPONGE|NETTOYANT/],['Épicerie salée',/TOMATE|PZ CONC|SCE CRUD|PATES|PÂTES|RIZ |CONSERVE/],['Surgelés',/SURGELE|SURGELÉ/],['Hygiène / Beauté',/SHAMPOO|DENTIFRICE|SAVON/],['Animalerie',/CROQUETTE/]];
 for(const [r,re] of rules)if(re.test(n)&&s.rays.includes(r))return r;return s.rays.includes('Divers')?'Divers':s.rays[0];
}

const cents=n=>Math.round(Number(n)*100);
function selectedGross(){return pending.filter(l=>l.include).reduce((a,l)=>a+cents(l.price),0);}
function refreshTicketTotals(){const e=$('ticketTotals');if(!e)return;const gross=selectedGross(),discount=cents(ticketDiscount),paid=cents(ticketTotal);const ok=gross===cents(ticketGross)&&gross-discount===paid;e.textContent='Articles sélectionnés : '+money(gross/100)+' · Total ticket : '+(ticketGross===null?'non détecté':money(ticketGross))+' · Remise : '+money(ticketDiscount)+' · À payer : '+(ticketTotal===null?'non détecté':money(ticketTotal))+' · Calcul : '+money((gross-discount)/100)+(ok?' ✓':' — écart à vérifier');}
function review(){let el=$('review');if(!el)return;el.innerHTML=`<div class="card"><h2>Vérifier avant validation</h2><p class="muted">Les remises sont séparées des articles. Vérifiez les rayons, quantités et prix avant d’enregistrer.</p><label>Date d'achat<input type="date" value="${esc(ticketDate||'')}" onchange="ticketDate=this.value||null"></label><label>Total des articles (€)<input type="number" step=".01" value="${ticketGross??''}" onchange="ticketGross=this.value===''?null:+this.value;refreshTicketTotals()"></label><label>Remise (€)<input type="number" min="0" step=".01" value="${ticketDiscount}" onchange="ticketDiscount=+this.value;refreshTicketTotals()"></label><label>Montant payé (€)<input type="number" min="0" step=".01" value="${ticketTotal??''}" onchange="ticketTotal=this.value===''?null:+this.value;refreshTicketTotals()"></label><p id="ticketTotals" role="status"></p>${pending.map((l,i)=>`<div class="item"><label><input style="width:auto" type="checkbox" ${l.include?'checked':''} onchange="pending[${i}].include=this.checked;refreshTicketTotals()"> Inclure</label><input value="${esc(l.name)}" onchange="pending[${i}].name=this.value"><small>Quantité : ${l.qty||1} ${l.unit?' · Prix unitaire : '+money(l.unit):''}</small><label>Prix de ligne (€)<input type="number" step=".01" value="${l.price}" onchange="pending[${i}].price=+this.value;refreshTicketTotals()"></label><label>Rayon<select onchange="pending[${i}].ray=this.value">${rayOpts(l.ray)}</select></label><select onchange="pending[${i}].product=this.value"><option value="">Nouveau produit / ligne libre</option>${s.products.map(p=>`<option value="${p.id}" ${l.product===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>`).join('')}<button onclick="validateTicket()">Valider le ticket</button></div>`;refreshTicketTotals();}
function validateTicket(){
 if(!ticketDate||ticketTotal===null||ticketGross===null){alert('Renseignez la date, le total des articles et le montant payé.');return;}
 let lines=pending.filter(l=>l.include),gross=selectedGross(),discount=cents(ticketDiscount),paid=cents(ticketTotal);
 if(!lines.length||discount<0)return alert('Vérifiez les lignes et la remise.');
 if(gross!==cents(ticketGross)||gross-discount!==paid){alert('Les montants ne correspondent pas. Corrigez le ticket avant validation.');return;}
 if(s.receipts.some(r=>r.date===ticketDate&&cents(r.total)===paid&&JSON.stringify(r.lines.map(l=>l.name))===JSON.stringify(lines.map(l=>l.name)))&&!confirm('Ticket identique déjà présent. Continuer ?'))return;
 const previous=JSON.stringify(s);
 for(let l of lines){let p=s.products.find(x=>x.id===l.product);if(!p&&l.price>=0){p={id:id(),name:l.name,brand:'',ray:l.ray||suggestedRay(l.name),aisle:'',price:l.unit||l.price,barcode:'',photo:'',history:[]};s.products.push(p);l.product=p.id;}if(p&&l.price>=0){p.history??=[];p.history.push({date:ticketDate,old:p.price,price:l.unit||l.price});p.price=l.unit||l.price;p.ray=l.ray||p.ray;}}
 s.receipts.push({id:id(),date:ticketDate,total:paid/100,gross:gross/100,discount:discount/100,lines:lines.map(l=>({...l}))});
 if(!save()){s=JSON.parse(previous);return;}pending=[];render();alert('Ticket enregistré. Les produits sont disponibles dans Produits et peuvent être ajoutés à la liste de courses.');
}
function showReceipt(k){let r=s.receipts.find(x=>x.id===k);dialog('Ticket du '+r.date,`<p>${r.lines.map(l=>esc(l.name)+' — '+money(l.price)).join('<br>')}</p>${r.gross!==undefined?`<p>Articles : ${money(r.gross)} · Remise : − ${money(r.discount)}</p>`:''}<b>Payé : ${money(r.total)}</b>`,()=>{})}
function exportData(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));a.download='mes-courses-sauvegarde.json';a.click();URL.revokeObjectURL(a.href)}

let updateReg=null, updateWorker=null, remoteVersion=null;
const workerURL=new URL('./sw.js',document.baseURI).href;
const workerScope=new URL('./',workerURL).pathname;
const versionURL=new URL('./version.json',document.baseURI).href;
function updateUI(){if(page!=='Réglages')return;const b=$('applyUpdate');if(b)b.style.display=(updateWorker||remoteVersion)?'block':'none';}
function updateMessage(msg){if(page==='Réglages'&&$('updateStatus'))$('updateStatus').textContent=msg;}
function readyWorker(w){updateWorker=w;updateUI();}
function watchWorker(w){if(!w)return;if(w.state==='installed'&&navigator.serviceWorker.controller)readyWorker(w);w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)readyWorker(w);});}
async function registerUpdater(){if(!('serviceWorker' in navigator))return null;const r=await navigator.serviceWorker.register(workerURL,{scope:workerScope,updateViaCache:'none'});updateReg=r;if(r.waiting&&navigator.serviceWorker.controller)readyWorker(r.waiting);watchWorker(r.installing);r.addEventListener('updatefound',()=>watchWorker(r.installing));return r;}
async function checkForUpdate(){
 updateMessage('Recherche de la version publiée…');
 try{
  const res=await fetch(versionURL+'?check='+Date.now(),{cache:'no-store'});
  if(!res.ok)throw Error('HTTP '+res.status);
  const v=await res.json();if(!/^\d+\.\d+\.\d+$/.test(v.version))throw Error('Format de version invalide');
  const remote=v.version.split('.').map(Number),local=APP_VERSION.split('.').map(Number);let cmp=0;for(let i=0;i<3;i++){if(remote[i]!==local[i]){cmp=remote[i]-local[i];break;}}remoteVersion=cmp>0?v.version:null;updateUI();
 }catch(e){updateMessage('Impossible de vérifier GitHub : '+e.message);return;}
 let offline='Service hors ligne non vérifié.';
 try{const r=await registerUpdater();if(r){if(r.active&&!r.installing){await r.update();offline='Service hors ligne enregistré.';}else offline='Service hors ligne en cours d’activation.';if(r.waiting&&navigator.serviceWorker.controller)readyWorker(r.waiting);}}catch(e){offline='Service hors ligne indisponible : '+e.message+'.'+await missingFiles();}
 updateMessage((remoteVersion?'Nouvelle version v'+remoteVersion+' disponible.':'Application à jour (v'+APP_VERSION+').')+' '+offline);
}
async function missingFiles(){
 const files=['index.html','style.css','app.js','sw.js','manifest.json','icons/icon-192.png','icons/icon-512.png'],bad=[];
 for(const f of files){try{const r=await fetch(new URL(f,document.baseURI).href+'?check='+Date.now(),{cache:'no-store'});if(!r.ok)bad.push(f+' ('+r.status+')');}catch(e){bad.push(f+' (réseau)');}}
 return bad.length?' Fichiers introuvables : '+bad.join(', '):'';
}
function applyUpdate(){
 if(updateWorker){updateMessage('Installation en cours…');updateWorker.postMessage({type:'SKIP_WAITING'});setTimeout(()=>location.reload(),1500);}
 else if(remoteVersion){location.reload();}
 else checkForUpdate();
}
render();
if('serviceWorker' in navigator){let reloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!reloaded){reloaded=true;location.reload();}});registerUpdater().catch(()=>{});}
