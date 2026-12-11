{
/* ================= Outils ================= */
const $=s=>document.querySelector(s);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const today=()=>ymd(new Date());
const diffD=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const EXAM='2027-03-30';
const JOURS=['dim.','lun.','mar.','mer.','jeu.','ven.','sam.'];
const MOIS=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const fdate=s=>{const d=pd(s);return JOURS[d.getDay()]+' '+d.getDate()+' '+MOIS[d.getMonth()]};
const hm=m=>{m=Math.round(m);return m>=60?Math.floor(m/60)+' h'+(m%60?' '+pad(m%60):''):m+' min'};
const hash=s=>{let h=5381;for(const c of s)h=(h*33+c.charCodeAt(0))>>>0;return h.toString(36)};
const mondayOf=s=>{const d=pd(s);const k=(d.getDay()+6)%7;d.setDate(d.getDate()-k);return ymd(d)};
function toast(t){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>e.style.display='none',2600)}

/* ================= Contenu ================= */
const MODS={fr:'Français',ma:'Mathématiques',arts:'Arts',sci:'Sciences et technologie',hg:'Histoire-géo-EMC',lv:'Langue vivante',eps:'EPS (oral)',se:'Système éducatif (oral)'};
const MCOL={fr:'var(--c-fr)',ma:'var(--c-ma)',arts:'var(--c-arts)',sci:'var(--c-autre)',hg:'var(--c-autre)',lv:'var(--c-autre)',eps:'var(--c-oral)',se:'var(--c-oral)',rev:'var(--c-autre)'};
const NOT={};NOTIONS.forEach(n=>NOT[n.id]=n);
const BASECARDS=CARDS.map(c=>({id:'c'+hash(c[1]),n:'n'+c[0],q:c[1],a:c[2]}));
OEUVRES.forEach((o,i)=>{
 BASECARDS.push({id:'co'+i+'a',n:'n193',q:'Œuvre du corpus : qui a créé « '+o.t+' »'+(o.y?' ('+o.y+')':'')+' ?',a:o.a+'. '+o.k,oe:i});
 BASECARDS.push({id:'co'+i+'b',n:'n193',q:'Quelle exploitation pédagogique pour « '+o.t+' » ('+o.a+') ?',a:o.p,oe:i});
});
const BASEQ=QUIZ.map(q=>({id:'q'+hash(q[1]+q[2].join('|')),n:'n'+q[0],q:q[1],ch:q[2],ok:q[3],ex:q[4]}));

/* ================= Données et synchronisation ================= */
const AREAS=['settings','srs','quiz','errors','journal','exams','sessions','notes','biblio','cards','plan','drafts'];
const LS='crpe27-v1';
let S={};AREAS.forEach(a=>S[a]={});
try{const raw=localStorage.getItem(LS);if(raw){const o=JSON.parse(raw);AREAS.forEach(a=>S[a]=o[a]||{})}}catch(e){}
let syncState='local';const dirty=new Set();let fbAuth=null,fs=null,fbUser=null,busy=false;
function persist(){try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}}
function save(area,id,obj){obj.t=Date.now();S[area][id]=obj;persist();dirty.add(area);queueSync()}
function del(area,id){S[area][id]={del:1,t:Date.now()};persist();dirty.add(area);queueSync()}
const items=a=>Object.entries(S[a]).filter(([k,v])=>v&&!v.del);
const get=(a,id)=>{const v=S[a][id];return v&&!v.del?v:null};
function setSync(s){syncState=s;const t={local:'Données sur cet appareil uniquement',out:'Synchro : non connecté',wait:'Synchronisation en attente…',ok:'Synchronisé',err:'Hors ligne : enregistré sur cet appareil'}[s];document.querySelectorAll('.syncst').forEach(e=>e.textContent=t)}
let qt;function queueSync(){if(!fbUser)return;setSync('wait');clearTimeout(qt);qt=setTimeout(flush,1500)}
function merge(a,rem){let ch=false,newer=false;const L=S[a];for(const[k,v]of Object.entries(rem||{})){if(!L[k]||(v.t||0)>(L[k].t||0)){L[k]=v;ch=true}}for(const[k,v]of Object.entries(L)){const r=rem&&rem[k];if(!r||(v.t||0)>(r.t||0))newer=true}return{ch,newer}}
const col=()=>fs.collection('users').doc(fbUser.uid).collection('state');
async function pull(){if(!fbUser)return;try{const snap=await col().get();const seen=new Set();let ch=false;
 snap.forEach(d=>{const a=d.id;if(!S[a])return;seen.add(a);const m=merge(a,(d.data()||{}).items);if(m.ch)ch=true;if(m.newer)dirty.add(a)});
 AREAS.forEach(a=>{if(!seen.has(a)&&Object.keys(S[a]).length)dirty.add(a)});if(ch){persist();softRender()}
 if(dirty.size)await flush();else setSync('ok')}catch(e){setSync('err')}}
async function flush(){if(!fbUser||busy)return;busy=true;try{for(const a of [...dirty]){dirty.delete(a);const ref=col().doc(a);
 const d=await ref.get();if(d.exists){const m=merge(a,(d.data()||{}).items);if(m.ch){persist();softRender()}}
 try{await ref.set({items:JSON.parse(JSON.stringify(S[a])),updatedAt:Date.now()})}catch(e){dirty.add(a);throw e}}
 setSync('ok')}catch(e){setSync('err');setTimeout(flush,15000)}finally{busy=false}}
async function initSync(){
 if(!(window.FB&&FB.apiKey&&FB.projectId&&window.firebase)){setSync('local');return}
 try{firebase.initializeApp(FB);fbAuth=firebase.auth();fs=firebase.firestore()}catch(e){setSync('local');return}
 setSync('out');
 fbAuth.onAuthStateChanged(u=>{const had=!!fbUser;fbUser=u||null;if(fbUser){if(!had)setTimeout(pull,0)}else setSync('out');setTimeout(softRender,0)});
 if(fbAuth.isSignInWithEmailLink(location.href)){let m='';try{m=localStorage.getItem('crpe27-mail')||''}catch(e){}
  if(m)finishLink(m);else askMail()}
 setInterval(()=>{if(fbUser&&document.visibilityState==='visible')pull()},60000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&fbUser)pull()});
 addEventListener('online',()=>{if(fbUser)pull()});
}
async function finishLink(m){try{await fbAuth.signInWithEmailLink(m,location.href);try{localStorage.removeItem('crpe27-mail')}catch(e){}toast('Connecté : synchronisation activée')}catch(e){toast('Lien expiré ou invalide : redemandez un lien')}history.replaceState(null,'',location.pathname+'#reglages');render()}
function askMail(){const d=$('#dlg');d.dataset.k='mail';if(d.open)d.close();d.innerHTML=`<h2>Confirmer la connexion</h2><p class="small mute">Pour finir la connexion sur cet appareil, saisissez l'adresse e-mail qui a reçu le lien.</p><label for="cfm">Adresse e-mail</label><input id="cfm" type="email" autocomplete="email"><button class="p" style="margin-top:12px;width:100%" data-act="cfmail">Valider</button>`;try{d.showModal()}catch(e){d.setAttribute('open','')}}
function softRender(){const dl=$('#dlg');if(dl.open&&dl.dataset.k==='onb'&&isOnb()){dl.close();dl.removeAttribute('open')}const f=document.activeElement;if(f&&/INPUT|TEXTAREA|SELECT/.test(f.tagName))return;if(document.querySelector('dialog[open]'))return;if(view.lock)return;render()}

/* ================= Réglages et profil ================= */
const DEF={voie:'B5',opt:'arts',doms:['arts','sci','hg'],wd:120,we:240,rest:-1,newPer:15,rappel:'19:00'};
const set=()=>Object.assign({},DEF,get('settings','main')||{});
const isOnb=()=>!!get('settings','main');
function ecritMods(){const s=set();return s.voie==='B5'?['fr','ma',s.opt]:['fr','ma',...s.doms]}
function weights(){const s=set(),w={};if(s.voie==='B5'){w.fr=1;w.ma=1;w[s.opt]=1}else{w.fr=2.5;w.ma=2.5;s.doms.forEach(d=>w[d]=1)}return w}
const visN=n=>n.v==='2V'||n.v===(set().voie==='B5'?'B5':'B3');
const notions=()=>NOTIONS.filter(visN);
const planNotions=m=>notions().filter(n=>n.m===m&&!n.o);
function allCards(){const vis=new Set(notions().map(n=>n.id));const s=set();return BASECARDS.filter(c=>vis.has(c.n)&&(c.oe==null||OEUVRES[c.oe].v.includes(s.voie==='B5'?'5':'3'))).concat(items('cards').map(([id,c])=>({id,n:c.n,q:c.q,a:c.a,own:1})))}
function allQuiz(){const vis=new Set(notions().map(n=>n.id));return BASEQ.filter(q=>vis.has(q.n))}

/* ================= Maîtrise ================= */
function notionScore(nid){
 const sig=[];const st=(get('notes',nid)||{}).st;if(st)sig.push({a:0,b:.5,c:1}[st]);
 const qs=BASEQ.filter(q=>q.n===nid).map(q=>get('quiz',q.id)).filter(Boolean);
 if(qs.length){let ok=0,tot=0;qs.forEach(r=>{ok+=r.ok||0;tot+=(r.ok||0)+(r.ko||0)});if(tot)sig.push(ok/tot)}
 const cs=allCards().filter(c=>c.n===nid);const seen=cs.filter(c=>get('srs',c.id));
 if(seen.length)sig.push(cs.reduce((s,c)=>{const r=get('srs',c.id);return s+(r?Math.min(r.iv/21,1):0)},0)/cs.length);
 return sig.length?sig.reduce((a,b)=>a+b,0)/sig.length:0;
}
function modScore(m){const ns=planNotions(m);if(!ns.length)return 0;return ns.reduce((s,n)=>s+notionScore(n.id),0)/ns.length}

/* ================= Planning ================= */
function doneByMod(){const r={};items('sessions').forEach(([k,v])=>{r[v.m]=(r[v.m]||0)+(v.min||0)});return r}
function sujetFor(m){const s=set();if(s.voie==='B5')return SUJETS.find(x=>x.voie==='B5'&&x.mod===(m==='fr'||m==='ma'?m:'arts'))||null;return SUJETS.find(x=>x.voie==='B3'&&x.mod===m)||null}
function genPlan(regenToday){
 const s=set(),t=today(),out={};if(t>=EXAM)return out;
 const w=weights(),mods=Object.keys(w),wsum=mods.reduce((a,m)=>a+w[m],0);
 const adj={};mods.forEach(m=>adj[m]=w[m]/wsum*(1.3-modScore(m)));const asum=mods.reduce((a,m)=>a+adj[m],0);mods.forEach(m=>adj[m]/=asum);
 const done=doneByMod(),alloc={};mods.forEach(m=>alloc[m]=done[m]||0);let total=mods.reduce((a,m)=>a+alloc[m],0);
 const examMods=s.voie==='B5'?['fr','ma','app']:['e1','e2'];let ei=0;const nextN={};
 for(let d=t;d<EXAM;d=addD(d,1)){
  const imp=get('plan','imp-'+d);if(imp){out[d]=imp.blocks;continue}
  if(d===t&&!regenToday){const c=get('plan','day-'+d);if(c){out[d]=c.blocks;c.blocks.forEach(b=>{if(alloc[b.m]!=null){alloc[b.m]+=b.min;total+=b.min}});continue}}
  const dow=pd(d).getDay();let cap=(dow===0||dow===6)?s.we:s.wd;if(dow===s.rest)cap=0;
  const blocks=[];
  if(d>=addD(EXAM,-3)){if(cap>0)blocks.push({m:'rev',min:Math.min(cap,60),k:'rev'})}
  else{
   if(dow===6&&d>='2027-02-01'&&cap>0){const em=examMods[ei++%examMods.length];const dur=s.voie==='B5'?180:240;blocks.push({m:em,min:dur,k:'exam'});cap=Math.max(0,cap-dur)}
   const nb=cap>=150?3:cap>=75?2:cap>=20?1:0;const blk=nb?Math.max(20,Math.round(cap/nb/5)*5):0;
   for(let i=0;i<nb;i++){let best=null,bv=-1e9;for(const m of mods){if(blocks.some(b=>b.m===m&&nb<=mods.length))continue;const v=adj[m]*(total+blk)-alloc[m];if(v>bv){bv=v;best=m}}if(!best)best=mods[i%mods.length];
    const ns=planNotions(best).filter(n=>notionScore(n.id)<.7&&(get('notes',n.id)||{}).st!=='c');nextN[best]=nextN[best]||0;const nn=ns.length?ns[nextN[best]++%ns.length]:null;
    blocks.push({m:best,min:blk,k:'learn',n:nn?nn.id:null});alloc[best]+=blk;total+=blk}
  }
  out[d]=blocks;
  if(d===t)save('plan','day-'+d,{blocks});
 }
 return out;
}
const BLK={rev:'Révision légère : cartes et fiches',e1:'Sujet blanc écrit 1 (français et maths)',e2:'Sujet blanc écrit 2',app:'Sujet blanc épreuve d\'application'};
function blockLabel(b){if(b.k==='exam')return BLK[b.m]||('Sujet blanc '+MODS[b.m]);if(b.k==='rev')return BLK.rev;return MODS[b.m]+(b.n&&NOT[b.n]?' : '+NOT[b.n].t:'')}
function blockMod(b){if(b.m==='app')return set().opt;if(b.m==='e1')return 'fr';if(b.m==='e2')return set().doms[0];return b.m}

/* ================= Révisions : cartes ================= */
function dueCards(){const t=today(),s=set(),all=allCards();const due=all.filter(c=>{const r=get('srs',c.id);return r&&r.due<=t});
 const newToday=items('srs').filter(([k,v])=>v.first===t).length;const fresh=all.filter(c=>!get('srs',c.id)).slice(0,Math.max(0,s.newPer-newToday));return{due,fresh}}
function grade(id,g){const t=today();let r=Object.assign({ef:2.5,iv:0,rep:0,lap:0,first:t},get('srs',id)||{});
 if(g===1){r.rep=0;r.iv=0;r.lap++;r.due=t;addError('card',id)}
 else{r.rep++;if(r.rep===1)r.iv=g===4?3:1;else if(r.rep===2)r.iv=g===2?3:g===3?4:7;else r.iv=Math.max(1,Math.round(r.iv*(g===2?1.2:g===3?r.ef:r.ef*1.3)));r.ef=Math.max(1.3,r.ef+(g===2?-.15:g===4?.15:0));r.due=addD(t,r.iv);if(g>=3&&view.errMode)resolveError('card:'+id)}
 r.last=t;save('srs',id,r)}
function addError(type,ref,extra){const id=type+':'+ref;const e=Object.assign({type,ref,n:0,d:today()},get('errors',id)||{},extra||{});e.n=(e.n||0)+1;e.res=0;e.d=today();save('errors',id,e)}
function resolveError(id){const e=get('errors',id);if(e){e.res=1;save('errors',id,e)}}

/* ================= Installation ================= */
let instEvt=null;
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEvt=e;if(route()==='accueil'||route()==='reglages')softRender()});
addEventListener('appinstalled',()=>{instEvt=null;toast('Appli installée');render()});
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
function installBox(force){if(isStandalone())return force?'<p class="small">L\'appli est installée sur cet appareil.</p>':'';
 let hid=false;try{hid=localStorage.getItem('crpe27-noinst')==='1'}catch(e){}if(hid&&!force)return '';
 const body=instEvt?`<p class="small">Ajoutez l'appli à votre écran d'accueil : elle s'ouvre comme une vraie appli et marche sans réseau.</p><button class="p" data-act="install">Installer l'appli</button>`
  :isIOS()?`<p class="small">Sur iPhone : touchez le bouton <b>Partager</b> de Safari (carré avec une flèche), puis <b>« Sur l'écran d'accueil »</b>. Installez-la avant de commencer : l'appli installée ne voit pas les données saisies dans Safari, sauf avec la synchronisation.</p>`
  :`<p class="small">Chrome ou Edge sur PC : icône d'installation à droite de la barre d'adresse. Android : menu ⋮ puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».</p>`;
 return `<section class="box" style="margin-bottom:20px;border-color:var(--acc)"><h2>Installer l'appli</h2>${body}${force?'':'<button class="s g" style="margin-top:8px" data-act="noinst">Ne plus afficher</button>'}</section>`}

/* ================= Navigation ================= */
const NAV=[['accueil','Aujourd\'hui'],['planning','Planning'],['fiches','Fiches'],['cartes','Cartes'],['quiz','Quiz'],['sujets','Sujets blancs'],['suivi','Suivi'],['arts','Module arts'],['erreurs','Carnet d\'erreurs'],['journal','Journal'],['biblio','Bibliographie'],['focus','Concentration'],['reglages','Réglages']];
const BOT=[['accueil','Aujourd\'hui'],['cartes','Cartes'],['quiz','Quiz'],['fiches','Fiches'],['plus','Plus']];
let view={};
function route(){const h=(location.hash||'#accueil').slice(1);return h||'accueil'}
function go(h){if(location.hash==='#'+h)render();else location.hash=h}
function nav(){const r=route().split('-')[0];
 $('#side').innerHTML='<div class="brand">CRPE 2027</div>'+NAV.map(([k,l])=>`<a href="#${k}" class="${r===k||(r==='fiche'&&k==='fiches')||(r==='sujet'&&k==='sujets')?'on':''}">${l}</a>`).join('')+'<div class="sync syncst"></div>';
 $('#bottom').innerHTML=BOT.map(([k,l])=>`<a href="#${k}" class="${r===k?'on':''}">${l}</a>`).join('');setSync(syncState)}

/* ================= Vues ================= */
const V={};
V.accueil=()=>{
 const t=today(),s=set(),j=diffD(t,EXAM),plan=genPlan();const bl=plan[t]||[];const{due,fresh}=dueCards();
 const errs=items('errors').filter(([k,e])=>!e.res).length;
 const wk=mondayOf(t);const wmin=items('sessions').filter(([k,v])=>v.d>=wk).reduce((a,[k,v])=>a+v.min,0);
 const phase=t>=EXAM?'Écrits en cours ou passés':t>=addD(EXAM,-3)?'Derniers jours : révision légère':t>='2027-03-01'?'Entraînement : sujets blancs et révision ciblée':t>='2027-02-01'?'Apprentissage + un sujet blanc par semaine':'Apprentissage : fiches, cartes, quiz';
 const [rh,rm]=s.rappel.split(':').map(Number);const now=new Date();const late=now.getHours()*60+now.getMinutes()>=rh*60+rm;
 const left=bl.filter((b,i)=>!get('sessions','pb-'+t+'-'+i)).length;
 return `${late&&(due.length+fresh.length>0||left>0)?`<div class="alert">Rappel de ${esc(s.rappel)} : ${due.length+fresh.length} cartes et ${left} séance(s) restent pour aujourd'hui.</div>`:''}
 ${installBox(false)}<div class="hero"><div><div class="big">J-${Math.max(0,j)}</div><p>avant l'écrit du ${fdate(EXAM)} 2027</p></div>
 <div><h1>${esc(phase)}</h1><p>Voie ${s.voie==='B5'?'bac+5':'bac+3'} · ${s.voie==='B5'?'application : '+esc(MODS[s.opt]):'domaines : '+s.doms.map(d=>esc(MODS[d])).join(', ')}</p><p>Cette semaine : <b>${hm(wmin)}</b> de révision enregistrées</p></div></div>
 <div class="two"><section class="box"><h2>À faire aujourd'hui</h2>
 <div class="task"><div style="flex:1"><b>Cartes</b> · ${due.length} à revoir, ${fresh.length} nouvelles</div><button class="a" data-act="cards" ${due.length+fresh.length?'':'disabled'}>Réviser</button></div>
 ${bl.length?bl.map((b,i)=>{const id='pb-'+t+'-'+i,dn=!!get('sessions',id);return `<div class="task ${dn?'done':''}"><input type="checkbox" aria-label="Séance faite" data-on="blk" data-i="${i}" ${dn?'checked':''}><div style="flex:1" class="tt"><span class="dot" style="background:${MCOL[blockMod(b)]||'var(--c-autre)'}"></span><b>${hm(b.min)}</b> · <span class="clamp" style="display:inline">${esc(blockLabel(b))}</span></div>${b.k==='exam'?`<button class="s" data-act="goexam" data-m="${b.m}">Lancer</button>`:b.n?`<button class="s g" data-act="open" data-h="fiche-${b.n}">Fiche</button>`:''}</div>`}).join(''):'<p class="mute">Pas de séance prévue aujourd\'hui (jour de repos ou planning vide).</p>'}
 ${errs?`<div class="task"><div style="flex:1"><b>Carnet d'erreurs</b> · ${errs} à revoir</div><button class="s" data-act="open" data-h="erreurs">Ouvrir</button></div>`:''}
 </section><section class="box"><h2>Maîtrise des épreuves écrites</h2>${ecritMods().map(m=>{const v=Math.round(modScore(m)*100);return `<p style="margin:12px 0 4px"><b>${esc(MODS[m])}</b> <span class="mute small">${v} %</span></p><div class="bar"><i style="width:${v}%"></i></div>`}).join('')}
 <p class="small mute" style="margin-top:14px">Calcul : statut des fiches, réussite aux quiz et intervalles des cartes.</p>
 <div class="row" style="margin-top:10px"><button class="g" data-act="open" data-h="focus">Lancer un Pomodoro</button><button class="g" data-act="open" data-h="journal">Noter ma séance</button></div></section></div>`;
};

V.planning=()=>{
 const s=set(),t=today(),plan=genPlan();const days=Object.keys(plan);
 const start=mondayOf(t);let cells='';for(let d=start;d<=EXAM;d=addD(d,1)){const b=plan[d]||[];const tot=b.reduce((a,x)=>a+x.min,0);
  cells+=`<div class="${d===t?'today':''} ${d===EXAM||d==='2027-03-31'?'ex':''}"><b>${pd(d).getDate()} ${pd(d).getDate()===1||d===start?MOIS[pd(d).getMonth()]:''}</b>${d===EXAM?'Écrits':d<t?'':b.map(x=>`<span class="dot" style="background:${MCOL[blockMod(x)]||'var(--c-autre)'}" title="${esc(blockLabel(x))}"></span>`).join('')+(tot?`<br>${hm(tot)}`:'')}</div>`}
 const tot=days.reduce((a,d)=>a+plan[d].reduce((x,b)=>x+b.min,0),0);const per={};days.forEach(d=>plan[d].forEach(b=>{const m=b.k==='rev'?'rev':blockMod(b);per[m]=(per[m]||0)+b.min}));
 const next=days.slice(0,7);
 return `<h1>Planning de révision</h1><p class="mute">Calé sur l'écrit du 30 mars 2027 : ${hm(tot)} planifiées d'ici là. Les séances non faites sont redistribuées automatiquement sur les jours suivants, en donnant plus de temps aux matières les moins maîtrisées.</p>
 <div class="two"><section class="box"><h2>7 prochains jours</h2>${next.map(d=>`<p style="margin:12px 0 4px"><b>${fdate(d)}</b></p>${plan[d].length?plan[d].map(b=>`<div class="small clamp"><span class="dot" style="background:${MCOL[blockMod(b)]||'var(--c-autre)'}"></span><b>${hm(b.min)}</b> · ${esc(blockLabel(b))}</div>`).join(''):'<div class="small mute">Repos</div>'}`).join('')}
 <div class="row" style="margin-top:14px"><button class="g" data-act="replan">Replanifier aujourd'hui aussi</button></div></section>
 <section class="box"><h2>Répartition</h2>${Object.entries(per).map(([m,v])=>`<p style="margin:10px 0 4px">${esc(MODS[m]||'Révision légère')} <span class="mute small">${hm(v)}</span></p><div class="bar"><i style="width:${Math.round(v/tot*100)}%;background:${MCOL[m]||'var(--c-autre)'}"></i></div>`).join('')}
 <h3 style="margin-top:20px">Mes disponibilités</h3><div class="row"><div style="flex:1"><label for="pwd">Minutes en semaine</label><input id="pwd" type="number" min="0" step="15" value="${s.wd}" data-on="setnum" data-k="wd"></div><div style="flex:1"><label for="pwe">Minutes le week-end</label><input id="pwe" type="number" min="0" step="15" value="${s.we}" data-on="setnum" data-k="we"></div></div>
 <label for="prest">Jour de repos</label><select id="prest" data-on="setnum" data-k="rest">${[[-1,'Aucun'],[1,'Lundi'],[2,'Mardi'],[3,'Mercredi'],[4,'Jeudi'],[5,'Vendredi'],[6,'Samedi'],[0,'Dimanche']].map(([v,l])=>`<option value="${v}" ${s.rest==v?'selected':''}>${l}</option>`).join('')}</select>
 <p class="small mute">Sujets blancs : chaque samedi à partir du 1er février, en alternant les épreuves. Les 3 derniers jours : révision légère.</p></section></div>
 <section class="box" style="margin-top:20px"><h2>Calendrier jusqu'aux écrits</h2><div class="cal">${['lun.','mar.','mer.','jeu.','ven.','sam.','dim.'].map(x=>`<b class="small mute">${x}</b>`).join('')}${cells}</div></section>
 <details class="box" style="margin-top:20px"><summary>Importer mon planning existant</summary><p class="small mute">Une ligne par séance : date;matière;minutes. Matières : fr, ma, arts, sci, hg, lv. Exemple : 2027-01-12;fr;90. Les jours importés remplacent le planning automatique.</p><textarea id="impl" placeholder="2027-01-12;fr;90"></textarea><div class="row" style="margin-top:8px"><button class="p" data-act="impplan">Importer</button><button class="g" data-act="clrimp">Effacer les jours importés</button></div></details>`;
};

V.fiches=()=>{
 const f=view.ff||{m:'',q:'',st:''};const s=set();
 let ns=notions().filter(n=>(!f.m||n.m===f.m)&&(!f.q||(n.t+' '+n.s+' '+(KEYS[+n.id.slice(1)]||'')+' '+((get('notes',n.id)||{}).tx||'')).toLowerCase().includes(f.q.toLowerCase()))&&(!f.st||((get('notes',n.id)||{}).st||'a')===f.st));
 const groups={};ns.forEach(n=>{const k=MODS[n.m]+' · '+n.s;(groups[k]=groups[k]||[]).push(n)});
 const ST={a:'À voir',b:'En cours',c:'Maîtrisée'};
 return `<h1>Fiches de cours</h1><p class="mute">${ns.length} notions pour la voie ${s.voie==='B5'?'bac+5':'bac+3'}, tirées du référentiel. Chaque fiche renvoie à votre manuel (chapitre et page à saisir) et garde vos notes.</p>
 <div class="row" style="margin-bottom:14px"><input style="flex:2" type="search" placeholder="Rechercher une notion, un mot de vos notes…" value="${esc(f.q)}" data-on="ff" data-k="q" aria-label="Rechercher">
 <select style="flex:1" data-on="ff" data-k="m" aria-label="Matière"><option value="">Toutes les matières</option>${Object.keys(MODS).map(m=>`<option value="${m}" ${f.m===m?'selected':''}>${MODS[m]}</option>`).join('')}</select>
 <select style="flex:1" data-on="ff" data-k="st" aria-label="Statut"><option value="">Tous statuts</option>${Object.entries(ST).map(([k,l])=>`<option value="${k}" ${f.st===k?'selected':''}>${l}</option>`).join('')}</select></div>
 ${Object.entries(groups).map(([g,l])=>`<h3 style="margin-top:22px">${esc(g)}</h3><ul class="list">${l.map(n=>{const no=get('notes',n.id)||{};const st=no.st||'a';return `<li class="row"><a href="#fiche-${n.id}" style="flex:1;text-decoration:none"><b>${esc(n.t)}</b><br><span class="tag">${esc(n.lv)}</span>${n.o?'<span class="tag">oral</span>':''}${KEYS[+n.id.slice(1)]?'<span class="tag acc">points clés</span>':''}${no.ch||no.pg?`<span class="tag">manuel ${esc(no.ch?'ch. '+no.ch:'')} ${esc(no.pg?'p. '+no.pg:'')}</span>`:''}</a><span class="tag ${st==='c'?'acc':''}">${ST[st]}</span></li>`}).join('')}</ul>`).join('')||'<p>Aucune notion ne correspond.</p>'}`;
};

V.fiche=(nid)=>{
 const n=NOT[nid];if(!n)return '<p>Fiche introuvable.</p>';const no=get('notes',nid)||{};const k=KEYS[+nid.slice(1)];
 const cs=allCards().filter(c=>c.n===nid),qs=allQuiz().filter(q=>q.n===nid);const sc=Math.round(notionScore(nid)*100);
 return `<p><a href="#fiches">← Toutes les fiches</a></p><h1>${esc(n.t)}</h1>
 <p><span class="tag">${esc(MODS[n.m])}</span><span class="tag">${esc(n.s)}</span><span class="tag">Niveau ${esc(n.lv)}</span><span class="tag">${n.v==='2V'?'les deux voies':n.v==='B5'?'bac+5':'bac+3'}</span>${n.src?`<span class="tag">source : ${esc(n.src)}</span>`:''}</p>
 <div class="two"><section class="box"><h2>Points clés</h2>${k?`<div class="pre">${esc(k)}</div>`:'<p class="mute">Pas encore de points clés rédigés pour cette notion : travaillez-la dans votre manuel, puis résumez-la dans vos notes ci-contre.</p>'}
 <h3 style="margin-top:20px">Statut</h3><div class="row">${[['a','À voir'],['b','En cours'],['c','Maîtrisée']].map(([v,l])=>`<button class="s ${(no.st||'a')===v?'p':'g'}" data-act="nst" data-n="${nid}" data-v="${v}">${l}</button>`).join('')}</div>
 <p class="small mute">Maîtrise estimée : ${sc} %</p>
 <div class="row">${cs.length?`<button class="a" data-act="cardsN" data-n="${nid}">Réviser les ${cs.length} cartes</button>`:''}${qs.length?`<button class="g" data-act="quizN" data-n="${nid}">Quiz (${qs.length} questions)</button>`:''}</div></section>
 <section class="box"><h2>Mon manuel et mes notes</h2><div class="row"><div style="flex:1"><label for="fch">Manuel : chapitre</label><input id="fch" value="${esc(no.ch||'')}" data-on="note" data-n="${nid}" data-k="ch" placeholder="ex. 4"></div><div style="flex:1"><label for="fpg">Page(s)</label><input id="fpg" value="${esc(no.pg||'')}" data-on="note" data-n="${nid}" data-k="pg" placeholder="ex. 112-118"></div></div>
 <label for="ftx">Mes notes (enregistrées automatiquement)</label><textarea id="ftx" data-on="note" data-n="${nid}" data-k="tx" style="min-height:200px">${esc(no.tx||'')}</textarea>
 <h3 style="margin-top:18px">Ajouter une carte</h3><label for="cq">Recto (question)</label><input id="cq"><label for="ca">Verso (réponse)</label><textarea id="ca" style="min-height:80px"></textarea><button class="p" style="margin-top:8px" data-act="addcard" data-n="${nid}">Ajouter la carte</button>
 ${cs.filter(c=>c.own).length?`<h3 style="margin-top:18px">Mes cartes</h3><ul class="list">${cs.filter(c=>c.own).map(c=>`<li class="row"><span style="flex:1">${esc(c.q)}</span><button class="s g" data-act="delcard" data-id="${c.id}">Supprimer</button></li>`).join('')}</ul>`:''}</section></div>`;
};

V.cartes=()=>{
 const sess=view.cs;
 if(!sess||sess.done){const{due,fresh}=dueCards();const byM={};[...due,...fresh].forEach(c=>{const m=NOT[c.n]?NOT[c.n].m:'?';byM[m]=(byM[m]||0)+1});
  const total=allCards().length,seen=allCards().filter(c=>get('srs',c.id)).length;
  return `<h1>Cartes en répétition espacée</h1><p class="mute">${total} cartes, ${seen} déjà vues. Chaque carte revient au moment où vous êtes sur le point de l'oublier. Clavier : espace pour retourner, 1 à 4 pour noter.</p>
  ${sess&&sess.done?`<div class="note">Séance terminée : ${sess.n} cartes revues.</div>`:''}
  <div class="grid"><div class="box"><h2>${due.length+fresh.length} cartes du jour</h2><p>${due.length} à revoir, ${fresh.length} nouvelles</p><button class="a" data-act="cards" ${due.length+fresh.length?'':'disabled'}>Commencer</button></div>
  ${Object.entries(byM).map(([m,c])=>`<div class="box"><h3>${esc(MODS[m]||m)}</h3><p>${c} cartes du jour</p><button class="g" data-act="cardsM" data-m="${m}">Cette matière seulement</button></div>`).join('')}
  <div class="box"><h3>Entraînement libre</h3><p class="small mute">Revoir toutes les cartes d'une matière, même non dues.</p><select id="freem" aria-label="Matière">${Object.keys(MODS).map(m=>`<option value="${m}">${MODS[m]}</option>`).join('')}</select><button class="g" style="margin-top:8px" data-act="cardsFree">Lancer</button></div></div>`}
 const c=sess.q[0];if(!c){sess.done=true;return V.cartes()}
 const n=NOT[c.n];
 return `<div class="row" style="justify-content:space-between"><a href="#cartes" data-act="endcards">← Terminer</a><span class="mute">${sess.q.length} restante(s) · ${sess.n} revue(s)</span></div>
 <div class="card3" style="margin-top:14px"><span class="small mute">${esc(n?MODS[n.m]+' · '+n.t:'')}</span><div style="margin-top:10px">${esc(c.q)}</div>${sess.show?`<div class="v pre">${esc(c.a)}</div>`:''}</div>
 ${sess.show?`<div class="grades">${[[1,'À revoir'],[2,'Difficile'],[3,'Bien'],[4,'Facile']].map(([g,l])=>`<button class="gr${g}" data-act="grade" data-g="${g}">${l}</button>`).join('')}</div>`:`<div class="row" style="margin-top:16px"><button class="p" style="flex:1" data-act="flip">Voir la réponse</button></div>`}`;
};

V.quiz=()=>{
 const qz=view.qz;
 if(!qz||qz.end){const byM={};allQuiz().forEach(q=>{const m=NOT[q.n].m;byM[m]=(byM[m]||0)+1});
  return `<h1>Quiz</h1><p class="mute">Questions à choix multiple avec correction expliquée. Une mauvaise réponse part dans le carnet d'erreurs.</p>
  ${qz&&qz.end?`<div class="note"><b>Score : ${qz.ok} / ${qz.list.length}</b>${qz.ok<qz.list.length?' · les questions manquées sont dans le carnet d\'erreurs.':' · sans faute.'}</div>`:''}
  <div class="grid">${Object.entries(byM).map(([m,c])=>`<div class="box"><h3>${esc(MODS[m])}</h3><p>${c} questions</p><button class="a" data-act="quizM" data-m="${m}">10 questions</button></div>`).join('')}
  <div class="box"><h3>Tout mélanger</h3><p>${allQuiz().length} questions</p><button class="g" data-act="quizM" data-m="">10 questions</button></div></div>`}
 const q=qz.list[qz.i];const a=qz.ans;
 return `<div class="row" style="justify-content:space-between"><a href="#quiz" data-act="endquiz">← Arrêter</a><span class="mute">Question ${qz.i+1} / ${qz.list.length} · ${qz.ok} bonne(s)</span></div>
 <div class="box" style="margin-top:14px"><p class="small mute">${esc(MODS[NOT[q.n].m])} · ${esc(NOT[q.n].t)}</p><h2>${esc(q.q)}</h2>
 ${q.ch.map((c,i)=>`<button class="choice ${a!=null?(i===q.ok?'ok':i===a?'ko':''):'g'}" data-act="ans" data-i="${i}" ${a!=null?'disabled':''}>${esc(c)}</button>`).join('')}
 ${a!=null?`<div class="note">${a===q.ok?'<b>Bonne réponse.</b> ':'<b>Réponse attendue : '+esc(q.ch[q.ok])+'.</b> '}${esc(q.ex)}</div><button class="p" data-act="nextq">${qz.i+1<qz.list.length?'Question suivante':'Voir le score'}</button>`:''}</div>`;
};

V.sujets=()=>{
 const s=set();const list=SUJETS.filter(x=>x.voie===s.voie);const ex=items('exams').sort((a,b)=>b[1].d<a[1].d?-1:1);
 return `<h1>Sujets blancs chronométrés</h1><p class="mute">Format de votre voie (${s.voie==='B5'?'3 h par écrit':'4 h par écrit'}) : minuteur, copie saisie ou sur papier, puis grille d'auto-notation et éléments de corrigé. Sujets originaux rédigés pour l'entraînement ; pour les annales officielles et les cahiers Nathan, utilisez « note externe ».</p>
 <div class="grid">${list.map(x=>{const dr=get('drafts',x.id);return `<div class="box"><h3>${esc(x.titre)}</h3><p class="small mute">${hm(x.duree)} · ${x.grille.length} critères</p><button class="a" data-act="open" data-h="sujet-${x.id}">${dr&&dr.st?'Reprendre':'Commencer'}</button></div>`}).join('')}
 <div class="box"><h3>Note externe</h3><p class="small mute">Sujet Nathan, annale, devoir de prépa.</p><button class="g" data-act="extexam">Saisir une note</button></div></div>
 <h2 style="margin-top:26px">Mes notes</h2>${ex.length?`<div class="scroll"><table><tr><th>Date</th><th>Épreuve</th><th>Note</th><th>Source</th><th></th></tr>${ex.map(([id,e])=>`<tr><td>${fdate(e.d)}</td><td>${esc(MODS[e.m]||e.m)}</td><td><b>${e.note}</b> / 20${e.note<=5?' <span class="tag warn">éliminatoire</span>':''}</td><td>${esc(e.src||'')}</td><td><button class="s g" data-act="delexam" data-id="${id}">Supprimer</button></td></tr>`).join('')}</table></div>`:'<p class="mute">Aucune note pour l\'instant.</p>'}`;
};

V.sujet=(sid)=>{
 const x=SUJETS.find(y=>y.id===sid);if(!x)return '<p>Sujet introuvable.</p>';
 const dr=Object.assign({st:0,el:0,run:0,cp:'',phase:'write'},get('drafts',sid)||{});
 if(dr.phase==='eval'){return `<p><a href="#sujets">← Sujets blancs</a></p><h1>Auto-notation : ${esc(x.titre)}</h1><p class="mute">Notez chaque critère honnêtement à l'aide des éléments de corrigé. Chaque point perdu peut partir dans le carnet d'erreurs.</p>
  <div class="two"><section class="box"><table>${x.grille.map(([c,mx],i)=>`<tr><td>${esc(c)}</td><td style="width:120px"><input type="number" min="0" max="${mx}" step="0.25" id="gr${i}" value="${dr.g&&dr.g[i]!=null?dr.g[i]:''}" aria-label="Points ${esc(c)}"></td><td class="mute">/ ${mx}</td></tr>`).join('')}</table>
  <div class="row" style="margin-top:12px"><button class="p" data-act="saveeval" data-id="${sid}">Calculer et enregistrer la note</button><button class="g" data-act="backwrite" data-id="${sid}">Revoir ma copie</button></div></section>
  <section class="box"><h2>Éléments de corrigé</h2><div class="pre small">${esc(x.corrige)}</div></section></div>`}
 const el=dr.el+(dr.run?Date.now()-dr.st:0);const rest=Math.max(0,x.duree*60000-el);
 return `<div class="row" style="justify-content:space-between"><a href="#sujets">← Sujets blancs</a><span class="mute">${esc(x.titre)}</span></div>
 <div class="row exbar" style="justify-content:center;gap:12px;margin:8px 0"><div class="timer sm" id="extm" style="font-size:56px;margin:0">${fmtT(rest)}</div>
 <button class="s ${dr.run?'g':'a'}" data-act="extoggle" data-id="${sid}">${dr.run?'Pause':dr.el?'Reprendre':'Démarrer'}</button><button class="s p" data-act="exend" data-id="${sid}">Corriger</button></div>
 <div class="exam"><section class="box sujet"><div class="pre">${esc(x.texte)}</div></section>
 <section><label for="excp">Ma copie (enregistrée automatiquement ; vous pouvez aussi composer sur papier)</label><textarea id="excp" data-on="excp" data-id="${sid}">${esc(dr.cp)}</textarea></section></div>`;
};
function fmtT(ms){const s=Math.ceil(ms/1000);return Math.floor(s/3600)+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60)}

V.suivi=()=>{
 const s=set(),t=today();const mods=ecritMods();const ex=items('exams').map(x=>x[1]);
 const avg=m=>{const l=ex.filter(e=>e.m===m||(m===s.opt&&e.m==='app'));return l.length?Math.round(l.reduce((a,e)=>a+e.note,0)/l.length*10)/10:null};
 const sim=Object.assign({},get('settings','sim')||{});
 const val=(k,d)=>sim[k]!=null&&sim[k]!==''?sim[k]:(d!=null?d:'');
 let simHtml,res;
 if(s.voie==='B5'){const f=[['fr','Écrit français',1,avg('fr')],['ma','Écrit maths',1,avg('ma')],['app','Écrit application',1,avg(s.opt)],['lec','Oral : leçon',4,null],['ent','Oral : entretien',2,null]];
  simHtml=f.map(([k,l,c,d])=>`<div><label for="sim${k}">${l} (coef ${c}) /20</label><input id="sim${k}" type="number" min="0" max="20" step="0.5" value="${esc(val(k,d))}" data-on="sim" data-k="${k}"></div>`).join('');
  const g=k=>parseFloat(val(k,f.find(x=>x[0]===k)[3]));const e=['fr','ma','app'].map(g);const o=[g('lec'),g('ent')];
  const al=[];e.forEach((v,i)=>{if(!isNaN(v)&&v<=5)al.push(f[i][1]+' : '+v+'/20 est éliminatoire (5 ou moins).')});if(o[0]===0||o[1]===0)al.push('Un 0 à un oral est éliminatoire.');
  const adm=e.every(v=>!isNaN(v))?Math.round(e.reduce((a,b)=>a+b,0)/3*100)/100:null;const tot=e.concat(o).every(v=>!isNaN(v))?Math.round((e[0]+e[1]+e[2]+4*o[0]+2*o[1])/9*100)/100:null;
  res=`${al.map(a=>`<div class="alert">${esc(a)}</div>`).join('')}<p>Moyenne d'admissibilité (3 écrits) : <b>${adm!=null?adm+' / 20':'à compléter'}</b></p><p>Moyenne finale estimée (coef 9) : <b>${tot!=null?tot+' / 20':'à compléter'}</b></p><p class="small mute">La barre d'admissibilité varie selon l'académie et l'année : elle n'est pas connue à l'avance.</p>`}
 else{const f=[['e1f','Écrit 1 : partie français /10',null],['e1m','Écrit 1 : partie maths /10',null],['e2','Écrit 2 (coef 3) /20',null],['o1','Oral 1 (coef 5) /20',null],['o2','Oral 2 (coef 3) /20',null]];
  simHtml=f.map(([k,l])=>`<div><label for="sim${k}">${l}</label><input id="sim${k}" type="number" min="0" max="20" step="0.5" value="${esc(val(k))}" data-on="sim" data-k="${k}"></div>`).join('');
  const g=k=>parseFloat(val(k));const al=[];if(g('e1f')<=2.5)al.push('Partie français de l\'écrit 1 : 2,5/10 ou moins est éliminatoire.');if(g('e1m')<=2.5)al.push('Partie maths de l\'écrit 1 : 2,5/10 ou moins est éliminatoire.');
  const e1=g('e1f')+g('e1m');const adm=!isNaN(e1)&&!isNaN(g('e2'))?Math.round((5*e1+3*g('e2'))/8*100)/100:null;const tot=adm!=null&&!isNaN(g('o1'))&&!isNaN(g('o2'))?Math.round((5*e1+3*g('e2')+5*g('o1')+3*g('o2'))/16*100)/100:null;
  res=`${al.map(a=>`<div class="alert">${esc(a)}</div>`).join('')}<p>Moyenne d'admissibilité (écrits, coef 8) : <b>${adm!=null?adm+' / 20':'à compléter'}</b></p><p>Moyenne finale estimée (coef 16) : <b>${tot!=null?tot+' / 20':'à compléter'}</b></p>`}
 const weeks=[];for(let i=7;i>=0;i--){const st=addD(mondayOf(t),-7*i),en=addD(st,7);weeks.push([st,items('sessions').filter(([k,v])=>v.d>=st&&v.d<en).reduce((a,[k,v])=>a+v.min,0)])}
 const mx=Math.max(60,...weeks.map(w=>w[1]));
 const cnt={a:0,b:0,c:0};mods.forEach(m=>planNotions(m).forEach(n=>cnt[(get('notes',n.id)||{}).st||'a']++));
 return `<h1>Suivi de progression</h1><div class="two"><section class="box"><h2>Maîtrise par épreuve</h2>${mods.map(m=>{const v=Math.round(modScore(m)*100),a=avg(m===s.opt&&s.voie==='B5'?s.opt:m);return `<p style="margin:12px 0 4px"><b>${esc(MODS[m])}</b> <span class="mute small">${v} % · ${planNotions(m).length} notions${a!=null?' · sujets blancs : '+a+'/20':''}</span></p><div class="bar"><i style="width:${v}%;background:${MCOL[m]}"></i></div>`}).join('')}
 <p class="small mute" style="margin-top:12px">Notions d'écrit : ${cnt.c} maîtrisées, ${cnt.b} en cours, ${cnt.a} à voir.</p>
 <h3 style="margin-top:22px">Temps de révision (8 semaines)</h3><div class="wk" style="margin-bottom:26px">${weeks.map(([st,m])=>`<div style="height:${Math.round(m/mx*100)}%" title="${hm(m)}"><span>${pd(st).getDate()}/${pd(st).getMonth()+1}</span></div>`).join('')}</div><p class="small mute">Cette semaine : ${hm(weeks[7][1])}.</p>
 <h3>Notions les plus fragiles</h3><ul class="list">${mods.flatMap(m=>planNotions(m)).filter(n=>get('quiz',BASEQ.find(q=>q.n===n.id)?.id||'x')||get('notes',n.id)).map(n=>[n,notionScore(n.id)]).sort((a,b)=>a[1]-b[1]).slice(0,6).map(([n,v])=>`<li><a href="#fiche-${n.id}">${esc(n.t)}</a> <span class="mute small">${Math.round(v*100)} %</span></li>`).join('')||'<li class="mute">Faites quelques quiz pour voir apparaître vos points faibles.</li>'}</ul></section>
 <section class="box"><h2>Simulateur de moyenne (voie ${s.voie==='B5'?'bac+5':'bac+3'})</h2><p class="small mute">Pré-rempli avec la moyenne de vos sujets blancs quand elle existe.</p><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">${simHtml}</div><div id="simres" style="margin-top:14px">${res}</div></section></div>`;
};

V.arts=()=>{
 const s=set(),tab=view.at||'oe';const vv=s.voie==='B5'?'5':'3';const oe=OEUVRES.map((o,i)=>[o,i]).filter(([o])=>o.v.includes(vv));
 const head=`<h1>Module arts</h1><p class="mute">Épreuve d'application ${s.voie==='B5'?'bac+5':'(écrit 2 bac+3)'} : arts plastiques, éducation musicale, histoire des arts.</p><div class="tabs">${[['oe','Corpus d\'œuvres'],['fi','Fiches arts'],['ca','Cartes « reconnaître l\'œuvre »']].map(([k,l])=>`<button class="${tab===k?'on':'g'}" data-act="atab" data-k="${k}">${l}</button>`).join('')}</div>`;
 if(tab==='fi'){const ns=notions().filter(n=>n.m==='arts');return head+`<ul class="list">${ns.map(n=>`<li><a href="#fiche-${n.id}"><b>${esc(n.t)}</b></a><br><span class="tag">${esc(n.s)}</span>${KEYS[+n.id.slice(1)]?'<span class="tag acc">points clés</span>':''}</li>`).join('')}</ul>`}
 if(tab==='ca'){const cs=allCards().filter(c=>c.oe!=null);return head+`<p>${cs.length} cartes sur les œuvres du corpus, intégrées à vos révisions du jour.</p><button class="a" data-act="cardsOe">Réviser ces cartes maintenant</button>`}
 return head+`<div class="note">${s.voie==='B5'?'Corpus 2027 bac+5 repris d\'un site de préparation, non vérifié sur un texte officiel : à confirmer sur devenirenseignant.gouv.fr.':'Œuvres du programme complémentaire bac+3 (sessions 2027 à 2029) citées par des sites de préparation, non vérifiées.'} Les images ne sont pas intégrées (droits) : consultez-les dans votre manuel ou sur le site du musée.</div>
 <div class="grid">${oe.map(([o,i])=>{const no=get('notes','o'+i)||{};return `<div class="box"><span class="tag">${esc(o.d)}</span><h3 style="margin-top:6px">${esc(o.t)}</h3><p class="small"><b>${esc(o.a)}</b>${o.y?', '+esc(o.y):''}</p><p class="small">${esc(o.k)}</p><p class="small"><b>Piste en classe :</b> ${esc(o.p)}</p><label for="on${i}">Mon analyse, mes liens</label><textarea id="on${i}" style="min-height:80px" data-on="note" data-n="o${i}" data-k="tx">${esc(no.tx||'')}</textarea></div>`}).join('')}</div>`;
};

V.erreurs=()=>{
 const show=view.es||'open';const all=items('errors').sort((a,b)=>b[1].d<a[1].d?-1:1);const l=all.filter(([k,e])=>show==='all'||!e.res);
 const desc=e=>{if(e.type==='quiz'){const q=BASEQ.find(x=>x.id===e.ref);return q?['Quiz',q.q,q.n]:null}if(e.type==='card'){const c=allCards().find(x=>x.id===e.ref);return c?['Carte',c.q,c.n]:null}return [e.type==='sujet'?'Sujet blanc':'Note',e.txt||'',e.n2||null]};
 return `<h1>Carnet d'erreurs</h1><p class="mute">Chaque mauvaise réponse et chaque point perdu en sujet blanc arrive ici. Une erreur réussie en révision ciblée sort du carnet.</p>
 <div class="row" style="margin-bottom:14px"><button class="a" data-act="errrev" ${all.some(([k,e])=>!e.res&&(e.type==='quiz'||e.type==='card'))?'':'disabled'}>Réviser mes erreurs</button><button class="g" data-act="erradd">Ajouter une erreur</button><select data-on="es" style="width:auto" aria-label="Filtre"><option value="open" ${show==='open'?'selected':''}>À revoir</option><option value="all" ${show==='all'?'selected':''}>Toutes</option></select></div>
 <ul class="list">${l.map(([id,e])=>{const d=desc(e);if(!d)return '';return `<li class="row"><div style="flex:1"><span class="tag ${e.res?'acc':'warn'}">${e.res?'résolue':d[0]}</span>${e.n>1?`<span class="tag">${e.n} fois</span>`:''}<span class="small mute"> ${fdate(e.d)}</span><br>${esc(d[1])}${d[2]&&NOT[d[2]]?`<br><a class="small" href="#fiche-${d[2]}">${esc(NOT[d[2]].t)}</a>`:''}</div>${e.res?'':`<button class="s g" data-act="errok" data-id="${esc(id)}">Résolue</button>`}</li>`}).join('')||'<li class="mute">Aucune erreur à revoir. Bravo.</li>'}</ul>`;
};

V.journal=()=>{
 const t=today();const todayMin=items('sessions').filter(([k,v])=>v.d===t).reduce((a,[k,v])=>a+v.min,0);
 const l=items('journal').sort((a,b)=>b[1].d<a[1].d?-1:b[1].d>a[1].d?1:b[1].t-a[1].t);const wk={};l.forEach(([id,e])=>{const w=mondayOf(e.d);(wk[w]=wk[w]||[]).push([id,e])});
 const R=['','Difficile','Moyen','Correct','Bien','Très bien'];
 return `<h1>Journal de bord</h1><div class="two"><section class="box"><h2>Note de séance</h2>
 <div class="row"><div style="flex:1"><label for="jd">Date</label><input id="jd" type="date" value="${t}"></div><div style="flex:1"><label for="jm">Matière</label><select id="jm">${Object.keys(MODS).map(m=>`<option value="${m}">${MODS[m]}</option>`).join('')}</select></div></div>
 <div class="row"><div style="flex:1"><label for="jmin">Temps passé (min)</label><input id="jmin" type="number" min="0" step="5" value="${todayMin||''}"></div><div style="flex:1"><label for="jr">Ressenti</label><select id="jr">${[5,4,3,2,1].map(v=>`<option value="${v}" ${v===3?'selected':''}>${R[v]}</option>`).join('')}</select></div></div>
 <label for="jdif">Difficulté rencontrée</label><input id="jdif"><label for="jtx">Note libre</label><textarea id="jtx" style="min-height:90px"></textarea>
 <label class="row" style="color:var(--ink)"><input type="checkbox" id="jcount" style="width:20px;min-height:0"> Compter ce temps dans mon suivi (si non chronométré)</label>
 <button class="p" style="margin-top:10px" data-act="jsave">Enregistrer</button>
 <details style="margin-top:18px"><summary>Reprendre mon journal existant</summary><p class="small mute">Collez une entrée par ligne : date;texte (date au format 2026-11-05).</p><textarea id="jimp"></textarea><button class="g" data-act="jimp">Importer</button></details></section>
 <section>${Object.entries(wk).map(([w,es])=>{const min=items('sessions').filter(([k,v])=>v.d>=w&&v.d<addD(w,7)).reduce((a,[k,v])=>a+v.min,0);const rs=es.filter(x=>x[1].r);const mr=rs.length?Math.round(rs.reduce((a,x)=>a+x[1].r,0)/rs.length):0;
  return `<div class="box soft" style="margin-bottom:14px"><h3>Semaine du ${fdate(w)}</h3><p class="small">${hm(min)} de révision enregistrées · ${es.length} note(s)${mr?' · ressenti moyen : '+R[mr]:''}</p><ul class="list">${es.map(([id,e])=>`<li><b>${fdate(e.d)}</b> ${e.m?'<span class="tag">'+esc(MODS[e.m]||'')+'</span>':''}${e.min?'<span class="tag">'+hm(e.min)+'</span>':''}${e.r?'<span class="tag">'+R[e.r]+'</span>':''}${e.dif?'<br><i>'+esc(e.dif)+'</i>':''}${e.tx?'<div class="pre small">'+esc(e.tx)+'</div>':''}<button class="s g" data-act="jdel" data-id="${id}">Supprimer</button></li>`).join('')}</ul></div>`}).join('')||'<p class="mute">Aucune note pour l\'instant.</p>'}</section></div>`;
};

V.biblio=()=>{
 const l=BIBLIO.map((b,i)=>['b'+i,b]).concat(items('cards').length?[]:[]).concat(items('biblio').filter(([k,v])=>v.own).map(([k,v])=>[k,v]));
 const ST={a:'À lire',b:'En cours',c:'Lu'};
 return `<h1>Bibliographie et ressources</h1><p class="mute">Ouvrages et textes officiels avec leur statut. Les liens mènent aux sites officiels ; vérifiez la version en vigueur à la rentrée 2026.</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Ressource</th><th>Matière</th><th>Type</th><th>Statut</th></tr></thead><tbody>${l.map(([id,b])=>{const st=(get('biblio',id)||{}).st||'a';return `<tr><td>${b.u&&/^https:\/\//.test(b.u)?`<a href="${esc(b.u)}" target="_blank" rel="noopener">${esc(b.t)}</a>`:esc(b.t)}</td><td>${esc(b.m)}</td><td>${esc(b.k)}</td><td><select data-on="bst" data-id="${id}" aria-label="Statut">${Object.entries(ST).map(([k,v])=>`<option value="${k}" ${st===k?'selected':''}>${v}</option>`).join('')}</select></td></tr>`}).join('')}</tbody></table></div>
 <section class="box" style="margin-top:20px"><h2>Ajouter une ressource</h2><div class="row"><div style="flex:2"><label for="bt">Titre</label><input id="bt"></div><div style="flex:1"><label for="bm">Matière</label><input id="bm" placeholder="Arts"></div><div style="flex:1"><label for="bu">Lien (https://, facultatif)</label><input id="bu"></div></div><button class="p" style="margin-top:10px" data-act="badd">Ajouter</button></section>`;
};

/* Pomodoro */
let P=(()=>{try{return JSON.parse(localStorage.getItem('crpe27-pomo'))||null}catch(e){return null}})()||{mode:'work',run:0,end:0,rem:25*60000,m:'fr',w:25,b:5,cyc:0};
const savP=()=>{try{localStorage.setItem('crpe27-pomo',JSON.stringify(P))}catch(e){}};
function pRem(){return P.run?Math.max(0,P.end-Date.now()):P.rem}
V.focus=()=>`<h1>Mode concentration</h1><p class="mute">Minuteur Pomodoro : chaque période de travail terminée est comptée dans votre temps de révision, par matière.</p>
 <div class="box" style="text-align:center"><p><span class="tag ${P.mode==='work'?'acc':''}">${P.mode==='work'?'Travail':'Pause'}</span> <span class="mute small">${P.cyc} période(s) terminée(s) aujourd'hui</span></p>
 <div class="timer" id="ptm">${fmtM(pRem())}</div>
 <div class="row" style="justify-content:center"><button class="a" data-act="ptog">${P.run?'Pause':'Démarrer'}</button><button class="g" data-act="pstop">Arrêter et enregistrer</button><button class="g" data-act="pskip">${P.mode==='work'?'Passer à la pause':'Passer au travail'}</button></div>
 <div class="row" style="max-width:560px;margin:16px auto 0"><div style="flex:2"><label for="pm">Matière</label><select id="pm" data-on="pset" data-k="m">${Object.keys(MODS).map(m=>`<option value="${m}" ${P.m===m?'selected':''}>${MODS[m]}</option>`).join('')}</select></div><div style="flex:1"><label for="pw">Travail (min)</label><input id="pw" type="number" min="5" value="${P.w}" data-on="pset" data-k="w"></div><div style="flex:1"><label for="pb">Pause (min)</label><input id="pb" type="number" min="1" value="${P.b}" data-on="pset" data-k="b"></div></div></div>`;
function fmtM(ms){const s=Math.ceil(ms/1000);return pad(Math.floor(s/60))+':'+pad(s%60)}
function logSession(m,min,src){if(min<1)return;const id='s'+Date.now().toString(36);save('sessions',id,{d:today(),m,min:Math.round(min),src})}
function beep(){try{const c=new(window.AudioContext||window.webkitAudioContext)();const o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.value=.15;o.start();o.stop(c.currentTime+.6)}catch(e){}}
function pTick(){if(P.run&&Date.now()>=P.end){if(P.mode==='work'){logSession(P.m,P.w,'pomodoro');P.cyc++;P.mode='break';P.rem=P.b*60000}else{P.mode='work';P.rem=P.w*60000}P.run=0;savP();beep();toast(P.mode==='break'?'Période terminée : pause !':'Pause terminée');if(route()==='focus')render()}
 const e=$('#ptm');if(e)e.textContent=fmtM(pRem());document.title=P.run?fmtM(pRem())+' · Révisions CRPE 2027':'Révisions CRPE 2027';
 const x=$('#extm');if(x){const sid=route().slice(6);const dr=get('drafts',sid);const su=SUJETS.find(y=>y.id===sid);if(dr&&su){const el=dr.el+(dr.run?Date.now()-dr.st:0);x.textContent=fmtT(Math.max(0,su.duree*60000-el));if(dr.run&&el>=su.duree*60000&&!dr.over){dr.over=1;save('drafts',sid,dr);beep();toast('Temps écoulé')}}}}

V.reglages=()=>{const s=set();return `<h1>Réglages</h1><div class="two"><section class="box"><h2>Ma voie</h2>${profileForm(s)}<button class="p" style="margin-top:12px" data-act="saveprof">Enregistrer</button></section>
 <section class="box"><h2>Rappels</h2><label for="rh">Heure du rappel quotidien</label><input id="rh" type="time" value="${esc(s.rappel)}" data-on="setstr" data-k="rappel">
 <p class="small mute">Dans l'appli : un bandeau s'affiche après cette heure s'il reste des cartes ou des séances. Sur téléphone : ajoutez un rappel quotidien à votre agenda (fichier .ics, compatible Android et iPhone), qui sonne même appli fermée.</p>
 <button class="g" data-act="ics">Ajouter le rappel à mon agenda</button>
 <div style="margin-top:24px">${installBox(true)}</div>
 <h2 style="margin-top:24px">Cartes</h2><label for="np">Nouvelles cartes par jour</label><input id="np" type="number" min="0" max="100" value="${s.newPer}" data-on="setnum" data-k="newPer">
 <h2 style="margin-top:24px">Synchronisation PC et téléphone</h2><p class="small mute">État : <span class="syncst"></span>.</p>${syncBox()}
 <h2 style="margin-top:24px">Sauvegarde</h2><p class="small mute">Gardez aussi une sauvegarde en fichier, par exemple chaque semaine.</p>
 <div class="row"><button class="g" data-act="export">Exporter mes données</button><label class="row" style="margin:0"><span class="small" style="color:var(--ink)">Restaurer :</span><input type="file" accept="application/json,.json" data-on="import" style="width:auto"></label></div>
 <div id="exout"></div></section></div>`};
function syncBox(){if(!fbAuth)return '<p class="small mute">La synchronisation n\'est pas encore configurée : vos données restent sur cet appareil.</p>';
 if(fbUser)return `<p class="small">Connecté : ${esc(fbUser.email||'')}</p><div class="row"><button class="g" data-act="sbpull">Synchroniser maintenant</button><button class="g" data-act="sbout">Se déconnecter</button></div>`;
 return `<label for="sbmail">Votre adresse e-mail</label><input id="sbmail" type="email" autocomplete="email"><button class="p" style="margin-top:8px" data-act="sbin">Recevoir le lien de connexion</button><p class="small mute">Ouvrez le lien reçu sur chaque appareil (PC et téléphone) : vos révisions se fusionnent automatiquement.</p>`}
function profileForm(s){return `<label>Voie du concours</label><div class="row">${[['B5','Bac+5 (dernière session)'],['B3','Bac+3']].map(([v,l])=>`<label class="row" style="margin:0;color:var(--ink)"><input type="radio" name="voie" value="${v}" ${s.voie===v?'checked':''} style="width:20px;min-height:0" data-on="voiepick"> ${l}</label>`).join('')}</div>
 <div id="pf5" ${s.voie==='B5'?'':'hidden'}><label for="popt">Épreuve d'application (bac+5)</label><select id="popt">${['arts','sci','hg'].map(m=>`<option value="${m}" ${s.opt===m?'selected':''}>${MODS[m]}</option>`).join('')}</select></div>
 <div id="pf3" ${s.voie==='B3'?'':'hidden'}><label>3 domaines de l'écrit 2 (bac+3)</label><div class="row">${['arts','sci','hg','lv'].map(m=>`<label class="row" style="margin:0;color:var(--ink)"><input type="checkbox" name="dom" value="${m}" ${s.doms.includes(m)?'checked':''} style="width:20px;min-height:0"> ${MODS[m]}</label>`).join('')}</div></div>
 <div class="row"><div style="flex:1"><label for="owd">Minutes de révision en semaine</label><input id="owd" type="number" min="0" step="15" value="${s.wd}"></div><div style="flex:1"><label for="owe">Le week-end</label><input id="owe" type="number" min="0" step="15" value="${s.we}"></div></div>`}
function readProfile(){const s=set();const v=document.querySelector('input[name=voie]:checked');const d=[...document.querySelectorAll('input[name=dom]:checked')].map(x=>x.value);
 if(v)s.voie=v.value;s.opt=$('#popt').value;if(d.length!==3&&s.voie==='B3'){toast('Choisissez exactement 3 domaines');return null}if(d.length===3)s.doms=d;
 s.wd=+$('#owd').value||0;s.we=+$('#owe').value||0;return s}
function saveSet(s){const o={};Object.keys(DEF).forEach(k=>o[k]=s[k]);save('settings','main',o)}

/* ================= Rendu ================= */
function render(){
 if(!isOnb()){nav();$('#main').innerHTML='<h1>Bienvenue</h1><p>Configurez votre voie pour commencer.</p>';onboard();return}
 nav();const r=route();let h;
 if(r.startsWith('fiche-'))h=V.fiche(r.slice(6));else if(r.startsWith('sujet-'))h=V.sujet(r.slice(6));else if(r==='plus')h=`<h1>Toutes les rubriques</h1><p id="mobsync" class="syncst"></p><div class="grid">${NAV.map(([k,l])=>`<a class="box" href="#${k}" style="text-decoration:none"><h3>${l}</h3></a>`).join('')}</div>`;else h=(V[r]||V.accueil)();
 $('#main').innerHTML=h;setSync(syncState);
}
function onboard(){const d=$('#dlg');if(d.open)return;d.dataset.k='onb';d.innerHTML=`<h2>Préparer le CRPE 2027</h2><p class="small mute">Ces choix filtrent les contenus et construisent votre planning jusqu'à l'écrit du 30 mars 2027. Modifiables ensuite dans Réglages.</p>${profileForm(DEF)}<button class="p" style="margin-top:16px;width:100%" data-act="saveprof">C'est parti</button>`;try{d.showModal()}catch(e){d.setAttribute('open','')}}

/* ================= Actions ================= */
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function startCards(list){view.cs={q:list,n:0,show:false};view.errMode=false;go('cartes');}
function startQuiz(list){if(!list.length){toast('Aucune question disponible');return}view.qz={list,i:0,ok:0,ans:null};go('quiz')}
function pickQuiz(pool){const sc=q=>{const r=get('quiz',q.id);return r?((r.ko||0)>(r.ok||0)?0:2)+Math.random():1+Math.random()};return pool.sort((a,b)=>sc(a)-sc(b)).slice(0,10)}
const ACT={
 open:d=>go(d.h),
 cards:()=>{const{due,fresh}=dueCards();startCards(shuffle(due).concat(fresh))},
 cardsM:d=>{const{due,fresh}=dueCards();startCards(shuffle(due).concat(fresh).filter(c=>NOT[c.n]&&NOT[c.n].m===d.m))},
 cardsN:d=>startCards(allCards().filter(c=>c.n===d.n)),
 cardsOe:()=>startCards(shuffle(allCards().filter(c=>c.oe!=null))),
 cardsFree:()=>{const m=$('#freem').value;startCards(shuffle(allCards().filter(c=>NOT[c.n]&&NOT[c.n].m===m)))},
 flip:()=>{view.cs.show=true;render()},
 grade:d=>{const s=view.cs,c=s.q.shift(),g=+d.g;grade(c.id,g);s.n++;if(g===1)s.q.push(c);s.show=false;if(!s.q.length)s.done=true;render()},
 endcards:(d,b,e)=>{e.preventDefault();if(view.cs)view.cs.done=true;view.errMode=false;go('cartes')},
 quizM:d=>startQuiz(pickQuiz(allQuiz().filter(q=>!d.m||NOT[q.n].m===d.m))),
 quizN:d=>startQuiz(shuffle(allQuiz().filter(q=>q.n===d.n))),
 ans:d=>{const z=view.qz,q=z.list[z.i],i=+d.i;z.ans=i;const r=Object.assign({ok:0,ko:0},get('quiz',q.id)||{});if(i===q.ok){r.ok++;z.ok++;if(z.err)resolveError('quiz:'+q.id)}else{r.ko++;addError('quiz',q.id)}r.last=today();save('quiz',q.id,r);render()},
 nextq:()=>{const z=view.qz;z.i++;z.ans=null;if(z.i>=z.list.length)z.end=true;render()},
 endquiz:(d,b,e)=>{e.preventDefault();if(view.qz)view.qz.end=true;go('quiz')},
 nst:d=>{const n=Object.assign({},get('notes',d.n)||{});n.st=d.v;save('notes',d.n,n);render()},
 addcard:d=>{const q=$('#cq').value.trim(),a=$('#ca').value.trim();if(!q||!a){toast('Remplissez le recto et le verso');return}save('cards','u'+Date.now().toString(36),{n:d.n,q,a});toast('Carte ajoutée');render()},
 delcard:d=>{del('cards',d.id);render()},
 replan:()=>{genPlan(true);toast('Planning recalculé');render()},
 impplan:()=>{const by={};let bad=0;$('#impl').value.split('\n').map(l=>l.trim()).filter(Boolean).forEach(l=>{const[dt,m,mn]=l.split(/[;,\t]/).map(x=>(x||'').trim());if(!/^\d{4}-\d{2}-\d{2}$/.test(dt)||!MODS[m]||!(+mn>0)){bad++;return}(by[dt]=by[dt]||[]).push({m,min:+mn,k:'learn'})});
  Object.entries(by).forEach(([dt,b])=>save('plan','imp-'+dt,{blocks:b}));toast(Object.keys(by).length+' jour(s) importé(s)'+(bad?', '+bad+' ligne(s) ignorée(s)':''));render()},
 clrimp:()=>{items('plan').filter(([k])=>k.startsWith('imp-')).forEach(([k])=>del('plan',k));toast('Jours importés effacés');render()},
 goexam:d=>{const s=set();let x;if(d.m==='app')x=sujetFor('arts');else if(d.m==='e1')x=SUJETS.find(y=>y.id==='b3-e1-1');else if(d.m==='e2')x=SUJETS.find(y=>y.id==='b3-e2-1');else x=sujetFor(d.m);if(s.voie==='B5'&&d.m==='app'&&s.opt!=='arts'){toast('Pas encore de sujet blanc intégré pour cette option : utilisez une annale et saisissez la note');go('sujets');return}go(x?'sujet-'+x.id:'sujets')},
 extoggle:d=>{const dr=Object.assign({st:0,el:0,run:0,cp:'',phase:'write'},get('drafts',d.id)||{});if(dr.run){dr.el+=Date.now()-dr.st;dr.run=0}else{dr.st=Date.now();dr.run=1}save('drafts',d.id,dr);render()},
 exend:d=>{const dr=Object.assign({st:0,el:0,run:0,cp:'',phase:'write'},get('drafts',d.id)||{});if(dr.run){dr.el+=Date.now()-dr.st;dr.run=0}dr.phase='eval';save('drafts',d.id,dr);render()},
 backwrite:d=>{const dr=get('drafts',d.id);dr.phase='write';save('drafts',d.id,dr);render()},
 saveeval:d=>{const x=SUJETS.find(y=>y.id===d.id),dr=get('drafts',d.id);const g=x.grille.map((c,i)=>{const v=parseFloat($('#gr'+i).value);return isNaN(v)?null:Math.min(c[1],Math.max(0,v))});if(g.some(v=>v==null)){toast('Notez tous les critères');return}
  const tot=x.grille.reduce((a,c)=>a+c[1],0),sc=g.reduce((a,b)=>a+b,0);const note=Math.round(sc/tot*20*4)/4;
  const m=x.mod==='frma'?'fr':x.mod==='autres'?set().doms[0]:x.mod;save('exams','e'+Date.now().toString(36),{d:today(),m:x.voie==='B5'&&x.mod==='arts'?'arts':m,note,src:x.titre,sid:x.id,min:Math.round(dr.el/60000)});
  x.grille.forEach((c,i)=>{if(g[i]<c[1])addError('sujet',x.id+'-'+i,{txt:x.titre+' : '+c[0]+' ('+g[i]+'/'+c[1]+')'})});
  if(dr.el>60000)logSession(x.voie==='B5'?(x.mod==='arts'?'arts':x.mod):'fr',dr.el/60000,'sujet');
  save('drafts',d.id,{st:0,el:0,run:0,cp:dr.cp,phase:'write',g});toast('Note enregistrée : '+note+' / 20');go('sujets')},
 extexam:()=>{const s=set();const d=$('#dlg');d.dataset.k='';d.innerHTML=`<h2>Saisir une note externe</h2><label for="xm">Épreuve</label><select id="xm">${ecritMods().map(m=>`<option value="${m}">${MODS[m]}</option>`).join('')}</select><label for="xn">Note sur 20</label><input id="xn" type="number" min="0" max="20" step="0.25"><label for="xs">Source (ex. Nathan cahier, chap. 3 p. 45 ; annale 2025)</label><input id="xs"><div class="row" style="margin-top:14px"><button class="p" data-act="xsave">Enregistrer</button><button class="g" data-act="dclose">Annuler</button></div>`;d.showModal()},
 xsave:()=>{const n=parseFloat($('#xn').value);if(isNaN(n)||n<0||n>20){toast('Note entre 0 et 20');return}save('exams','e'+Date.now().toString(36),{d:today(),m:$('#xm').value,note:n,src:$('#xs').value.trim()||'Note externe'});$('#dlg').close();render()},
 dclose:()=>$('#dlg').close(),
 delexam:d=>{del('exams',d.id);render()},
 atab:d=>{view.at=d.k;render()},
 errok:d=>{resolveError(d.id);render()},
 errrev:()=>{const es=items('errors').filter(([k,e])=>!e.res);const qs=es.filter(([k,e])=>e.type==='quiz').map(([k,e])=>BASEQ.find(q=>q.id===e.ref)).filter(Boolean);const cs=es.filter(([k,e])=>e.type==='card').map(([k,e])=>allCards().find(c=>c.id===e.ref)).filter(Boolean);
  if(qs.length){view.qz={list:shuffle(qs).slice(0,15),i:0,ok:0,ans:null,err:1};if(cs.length)toast('Quiz d\'abord, puis vos cartes en erreur depuis le carnet');go('quiz')}else{view.cs={q:shuffle(cs),n:0,show:false};view.errMode=true;go('cartes')}},
 erradd:()=>{const d=$('#dlg');d.dataset.k='';d.innerHTML=`<h2>Ajouter une erreur</h2><label for="et">Ce que je dois revoir</label><textarea id="et"></textarea><div class="row" style="margin-top:14px"><button class="p" data-act="esave">Ajouter</button><button class="g" data-act="dclose">Annuler</button></div>`;d.showModal()},
 esave:()=>{const t=$('#et').value.trim();if(!t)return;save('errors','note:'+Date.now().toString(36),{type:'note',ref:'',txt:t,n:1,d:today(),res:0});$('#dlg').close();render()},
 jsave:()=>{const e={d:$('#jd').value||today(),m:$('#jm').value,min:+$('#jmin').value||0,r:+$('#jr').value,dif:$('#jdif').value.trim(),tx:$('#jtx').value.trim()};if(!e.dif&&!e.tx&&!e.min){toast('La note est vide');return}const id='j'+Date.now().toString(36);save('journal',id,e);if($('#jcount').checked&&e.min)save('sessions','js'+id,{d:e.d,m:e.m,min:e.min,src:'journal'});toast('Note enregistrée');render()},
 jdel:d=>{del('journal',d.id);if(get('sessions','js'+d.id))del('sessions','js'+d.id);render()},
 jimp:()=>{let n=0;$('#jimp').value.split('\n').forEach((l,i)=>{const m=l.match(/^\s*(\d{4}-\d{2}-\d{2})\s*[;,\t]\s*(.+)$/);if(m){save('journal','ji'+Date.now().toString(36)+i,{d:m[1],tx:m[2]});n++}});toast(n+' entrée(s) importée(s)');render()},
 badd:()=>{const t=$('#bt').value.trim();if(!t)return;const u=$('#bu').value.trim();save('biblio','u'+Date.now().toString(36),{own:1,t,m:$('#bm').value.trim()||'Divers',k:'Perso',u:/^https:\/\//.test(u)?u:'',st:'a'});render()},
 ptog:()=>{if(P.run){P.rem=pRem();P.run=0}else{P.end=Date.now()+P.rem;P.run=1}savP();render()},
 pstop:()=>{if(P.mode==='work'){const el=P.w*60000-pRem();logSession(P.m,el/60000,'pomodoro');if(el>=60000)toast(hm(el/60000)+' enregistrées')}P.run=0;P.mode='work';P.rem=P.w*60000;savP();render()},
 pskip:()=>{P.run=0;P.mode=P.mode==='work'?'break':'work';P.rem=(P.mode==='work'?P.w:P.b)*60000;savP();render()},
 saveprof:()=>{const s=readProfile();if(!s)return;saveSet(s);const d=$('#dlg');if(d.open)d.close();d.removeAttribute('open');save('plan','day-'+today(),{blocks:[]});del('plan','day-'+today());toast('Profil enregistré');render()},
 ics:async()=>{const s=set(),[h,m]=s.rappel.split(':');const st=today().replace(/-/g,'');const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//revisions-crpe//FR','BEGIN:VEVENT','UID:crpe2027-rappel@revisions','DTSTAMP:'+st+'T000000Z','DTSTART:'+st+'T'+pad(h)+pad(m)+'00','DURATION:PT15M','RRULE:FREQ=DAILY;UNTIL=20270330T000000Z','SUMMARY:Révisions CRPE : cartes et séance du jour','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Révisions CRPE','TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');await offerFile('rappel-crpe-2027.ics',ics,'text/calendar')},
 export:async()=>{await offerFile('revisions-crpe-2027-'+today()+'.json',JSON.stringify({app:'crpe27',v:1,date:today(),data:S}),'application/json')},
 sbin:async()=>{const m=$('#sbmail').value.trim();if(!/^\S+@\S+\.\S+$/.test(m)){toast('Adresse e-mail invalide');return}try{await fbAuth.sendSignInLinkToEmail(m,{url:location.origin+location.pathname,handleCodeInApp:true});try{localStorage.setItem('crpe27-mail',m)}catch(e){}toast('Lien envoyé : ouvrez votre messagerie')}catch(e){toast('Échec de l\'envoi : '+(e.code||e.message))}},
 cfmail:()=>{const m=$('#cfm').value.trim();if(!m)return;$('#dlg').close();finishLink(m)},
 sbout:async()=>{await fbAuth.signOut();render()},
 sbpull:async()=>{await pull();toast(syncState==='ok'?'Synchronisé':'Synchronisation impossible pour l\'instant');render()},
 install:async()=>{if(!instEvt)return;instEvt.prompt();try{await instEvt.userChoice}catch(e){}instEvt=null;render()},
 noinst:()=>{try{localStorage.setItem('crpe27-noinst','1')}catch(e){}render()},
 copyout:async()=>{try{await navigator.clipboard.writeText($('#exta').value);toast('Copié')}catch(e){$('#exta').select();toast('Sélectionné : copiez avec Ctrl+C')}},
};
async function offerFile(name,text,type){try{const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);toast('Fichier téléchargé')}catch(e){const o=$('#exout');if(o)o.innerHTML=`<textarea id="exta" readonly>${esc(text)}</textarea><button class="g" data-act="copyout">Copier</button>`}}
const ON={
 voiepick:(d,el)=>{const a=$('#pf5'),b=$('#pf3');if(a)a.hidden=el.value!=='B5';if(b)b.hidden=el.value!=='B3'},
 blk:(d,el)=>{const t=today(),b=(genPlan()[t]||[])[+d.i];if(!b)return;const id='pb-'+t+'-'+d.i;if(el.checked)save('sessions',id,{d:t,m:b.k==='rev'?'rev':blockMod(b),min:b.min,src:'plan'});else del('sessions',id);render()},
 setnum:(d,el)=>{const s=set();s[d.k]=+el.value;saveSet(s);if(d.k!=='newPer'){del('plan','day-'+today())}if(route()==='planning')render()},
 setstr:(d,el)=>{const s=set();s[d.k]=el.value;saveSet(s)},
 ff:(d,el)=>{view.ff=Object.assign({m:'',q:'',st:''},view.ff||{});view.ff[d.k]=el.value;const pos=el.selectionStart;render();if(d.k==='q'){const i=document.querySelector('[data-on=ff][data-k=q]');i.focus();try{i.setSelectionRange(pos,pos)}catch(e){}}},
 note:(d,el)=>{const n=Object.assign({},get('notes',d.n)||{});n[d.k]=el.value;save('notes',d.n,n)},
 excp:(d,el)=>{const dr=Object.assign({st:0,el:0,run:0,cp:'',phase:'write'},get('drafts',d.id)||{});dr.cp=el.value;save('drafts',d.id,dr)},
 sim:(d,el)=>{const s=Object.assign({},get('settings','sim')||{});s[d.k]=el.value;save('settings','sim',s);setTimeout(()=>{const r=document.activeElement&&document.activeElement.id;render();const f=r&&document.getElementById(r);if(f)f.focus()},0)},
 es:(d,el)=>{view.es=el.value;render()},
 bst:(d,el)=>{const b=Object.assign({},get('biblio',d.id)||{});b.st=el.value;save('biblio',d.id,b)},
 pset:(d,el)=>{P[d.k]=d.k==='m'?el.value:Math.max(1,+el.value||1);if(!P.run)P.rem=(P.mode==='work'?P.w:P.b)*60000;savP();if(d.k!=='m')render()},
 import:(d,el)=>{const f=el.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const o=JSON.parse(r.result);if(o.app!=='crpe27')throw 0;AREAS.forEach(a=>{merge(a,o.data[a]||{});dirty.add(a)});persist();queueSync();toast('Données restaurées');render()}catch(e){toast('Fichier non reconnu')}};r.readAsText(f)},
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&ACT[b.dataset.act]){ACT[b.dataset.act](b.dataset,b,e)}});
let deb={};
document.addEventListener('input',e=>{const el=e.target;if(!el.dataset||!el.dataset.on)return;const k=el.dataset.on,dk=k+(el.id||'');if(k==='sim'){const s=Object.assign({},get('settings','sim')||{});s[el.dataset.k]=el.value;save('settings','sim',s);return}if(['note','excp','ff'].includes(k)){clearTimeout(deb[dk]);deb[dk]=setTimeout(()=>ON[k](el.dataset,el),k==='ff'?250:500)}});
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset||!el.dataset.on)return;const k=el.dataset.on;if(['note','excp','ff'].includes(k)){clearTimeout(deb[k+(el.id||'')]);ON[k](el.dataset,el);return}if(ON[k])ON[k](el.dataset,el)});
document.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(route()==='cartes'&&view.cs&&!view.cs.done){if(e.code==='Space'&&!view.cs.show){e.preventDefault();ACT.flip()}else if(view.cs.show&&/^[1-4]$/.test(e.key))ACT.grade({g:e.key})}});
window.addEventListener('hashchange',()=>{$('#toast').style.display='none';render();window.scrollTo(0,0)});
setInterval(pTick,1000);
render();initSync();
}
