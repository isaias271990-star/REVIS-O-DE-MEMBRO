'use strict';
const $=id=>document.getElementById(id),fmt=n=>Number(n).toLocaleString('pt-PT');
const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let db=null,data=[],hist=[],sede=false,editId=null,cells=new Map(),queue={},pastores={},locs={},mem=[],memEdit=null,memTok=0,pDist=null,isAdmin=false,meEmail='',equipa=[],eqEmail=null;
const MCAMPOS={data_batismo:'mbat',voto:'mvoto',pastor_oficiante:'mofi',pai:'mpai',mae:'mmae',estado_civil:'mciv',genero:'mgen',local_nascimento:'mlocal',telefone:'mtel',email:'memail',endereco:'mend'};
const MCOLS='id,nome,estado,'+Object.keys(MCAMPOS).join(',');
const ESTADOS=['Activo','Transferido','Falecido','Paradeiro desconhecido'];
const pastorTxt=d=>pastores[d]?'Pastor do distrito: '+pastores[d]:'Pastor do distrito: sem nome registado';
const state=r=>r.livro===null?'p':r.livro===r.acms?'c':'x';
const mes=p=>p.slice(5,7)+'/'+p.slice(0,4);
const distritos=()=>[...new Set(data.map(r=>r.distrito))];
const say=t=>{$('amsg').textContent=t||''};
const sum=(a,f)=>a.reduce((t,r)=>t+f(r),0);

function fillSel(id,first){
  const s=$(id),v=s.value;s.length=0;
  if(first)s.add(new Option(first,''));
  for(const d of distritos())s.add(new Option(d,d));
  if([...s.options].some(o=>o.value===v))s.value=v;
}
function show(v){
  pinD=null;document.body.classList.remove('pin-mode');
  document.querySelectorAll('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));
  document.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  say('');window.scrollTo(0,0);
  if(v==='map')renderMap();
  if(v==='dash')renderDash();
  if(v==='mem')renderMemSel();
  if(v==='eq')loadEquipa();
}

function distHead(d,edit){
  const h=mk('h3','dh',d);
  h.append(mk('span','mute',' · '+pastorTxt(d).replace('Pastor do distrito','Pastor')));
  if(edit){const b=mk('button','edit noprint','✎ Pastor');b.type='button';b.style.marginLeft='10px';b.onclick=()=>openPastor(d);h.append(b)}
  return h;
}
/* ---------- Dashboard ---------- */
function periodos(d){
  const m={};
  for(const x of hist){
    if(d&&x.distrito!==d)continue;
    const t=m[x.periodo]||(m[x.periodo]={p:x.periodo,acms:0,livro:0,l:0,total:0});
    t.acms+=x.acms;t.livro+=x.livro||0;t.l+=x.lancadas;t.total+=x.total;
  }
  return Object.values(m).sort((a,b)=>a.p.localeCompare(b.p)).map((t,i,a)=>({...t,v:i?t.acms-a[i-1].acms:null}));
}
function lineChart(list){
  const box=$('chart');
  if(!list.length){box.textContent='Ainda não há períodos guardados.';return}
  const W=620,H=260,L=60,R=18,T=16,B=34;
  const full=list.map(t=>t.total&&t.l===t.total?t.livro:null);
  const all=list.map(t=>t.acms).concat(full.filter(v=>v!==null));
  let lo=Math.min(...all),hi=Math.max(...all);
  if(lo===hi){lo=lo*.95;hi=hi*1.05||1}else{const p=(hi-lo)*.15;lo-=p;hi+=p}
  const x=i=>list.length===1?L+(W-L-R)/2:L+i*(W-L-R)/(list.length-1);
  const y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  let s='';
  for(let k=0;k<=4;k++){const v=lo+(hi-lo)*k/4,yy=y(v);
    s+=`<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="#e2e8f0"/><text x="${L-8}" y="${yy+4}" text-anchor="end">${esc(fmt(Math.round(v)))}</text>`}
  const line=(vals,col)=>{
    const pts=vals.map((v,i)=>v===null?null:[x(i),y(v)]).filter(Boolean);
    let o=pts.length>1?`<polyline fill="none" stroke="${col}" stroke-width="3" points="${pts.map(p=>p.join(',')).join(' ')}"/>`:'';
    return o+pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="${col}"/>`).join('');
  };
  s+=line(list.map(t=>t.acms),'#1e3a8a')+line(full,'#d99a1e');
  list.forEach((t,i)=>{s+=`<text x="${x(i)}" y="${H-10}" text-anchor="middle">${esc(mes(t.p))}</text>`});
  box.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Crescimento de membros por período">${s}</svg>`;
}
function donut(a,b){
  const C=2*Math.PI*70,t=a+b;
  const seg=(v,off,col)=>`<circle r="70" cx="100" cy="100" fill="none" stroke="${col}" stroke-width="34" stroke-dasharray="${C*v/t} ${C}" stroke-dashoffset="${-C*off/t}" transform="rotate(-90 100 100)"/>`;
  const body=t?seg(a,0,'#1e3a8a')+seg(b,a,'#d99a1e'):'<circle r="70" cx="100" cy="100" fill="none" stroke="#e2e8f0" stroke-width="34"/>';
  $('donut').innerHTML=`<svg viewBox="0 0 200 200" width="230" role="img" aria-label="Membros por tipo">${body}<text x="100" y="106" text-anchor="middle" style="font-size:20px;font-weight:700;fill:#1e293b">${esc(fmt(t))}</text></svg>`;
  const lg=$('dleg');lg.textContent='';
  for(const [n,v,c] of [['Igrejas organizadas',a,'#1e3a8a'],['Grupos',b,'#d99a1e']]){
    const s=mk('span');const i=mk('i');i.style.background=c;s.append(i,n+': '+fmt(v)+(t?' ('+Math.round(v*100/t)+'%)':''));lg.append(s);
  }
}
function renderDash(){
  const d=$('dd').value,set=data.filter(r=>!d||r.distrito===d);
  const tot=sum(set,r=>r.acms),done=set.filter(r=>r.livro!==null);
  $('dpast').textContent=d?pastorTxt(d):'';
  $('bTotal').textContent=fmt(tot)+' membros';
  $('kOrg').textContent=fmt(set.filter(r=>r.org).length);
  $('kGrp').textContent=fmt(set.filter(r=>!r.org).length);
  $('kRev').textContent=set.length?Math.round(done.length*100/set.length)+'%':'—';
  $('kRevS').textContent=fmt(done.length)+' de '+fmt(set.length)+' lançadas';
  $('kDiv').textContent=fmt(done.filter(r=>r.livro!==r.acms).length);
  const list=periodos(d);
  lineChart(list);
  $('cnote').textContent=list.length<2?'A evolução aparece a partir do segundo período guardado.':'';
  donut(sum(set.filter(r=>r.org),r=>r.acms),sum(set.filter(r=>!r.org),r=>r.acms));
  const m={};data.forEach(r=>m[r.distrito]=(m[r.distrito]||0)+r.acms);
  const top=Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,10),max=top.length?top[0][1]||1:1;
  $('cBars').hidden=!(sede&&!d);
  const bars=$('bars');bars.textContent='';
  for(const [n,v] of top){
    const r=mk('div','bar'),w=mk('div'),i=mk('i');i.style.width=Math.max(2,v*100/max)+'%';w.append(i);
    r.append(mk('span',null,n),w,mk('span',null,fmt(v)));bars.append(r);
  }
  $('cTab').hidden=!list.length;
  const tb=$('cbody');tb.textContent='';
  for(const t of list){
    const tr=mk('tr');
    for(const c of [mes(t.p),fmt(t.acms),t.v===null?'—':(t.v>0?'+':'')+fmt(t.v),t.l?fmt(t.livro):'—',fmt(t.l)+' de '+fmt(t.total)])tr.append(mk('td',null,c));
    tb.append(tr);
  }
}

/* ---------- Revisão ---------- */
function revSet(){
  const q=$('rq').value.trim().toLowerCase(),d=$('rd').value,s=$('rs').value;
  return data.filter(r=>(!d||r.distrito===d)&&(!q||r.nome.toLowerCase().includes(q))&&(!s||state(r)===s));
}
function paintDif(r){
  const c=cells.get(r.id);if(!c)return;
  const s=state(r);
  c.dif.textContent=s==='p'?'—':s==='c'?'Conferido':(r.acms-r.livro>0?'+':'')+fmt(r.acms-r.livro);
  c.dif.className='num '+(s==='c'?'ok':s==='x'?'bad':'');
}
function rsum(){
  const d=$('rd').value,set=data.filter(r=>!d||r.distrito===d),done=set.filter(r=>r.livro!==null);
  $('rsum').textContent='Lançadas: '+fmt(done.length)+' de '+fmt(set.length)+' · Diferença (ACMS − Livro) nas lançadas: '+fmt(sum(done,r=>r.acms-r.livro));
}
function renderRev(){
  const set=revSet(),L=$('rlist');L.textContent='';cells.clear();let last;
  if(!set.length)L.append(mk('p','mute','Nenhuma igreja ou grupo encontrado.'));
  for(const r of set){
    if(r.distrito!==last){last=r.distrito;L.append(distHead(last,false))}
    const row=mk('div','row'),n=mk('div');n.append(r.nome,mk('small',null,r.org?'Organizada':'Não organizada'));
    const inp=document.createElement('input');inp.inputMode='numeric';inp.value=r.livro===null?'':r.livro;
    inp.setAttribute('aria-label','Membros no livro: '+r.nome);inp.onchange=()=>save(r,inp);
    const dif=mk('div','num');
    row.append(n,mk('div','num',fmt(r.acms)),inp,dif);L.append(row);cells.set(r.id,{inp,dif});paintDif(r);
  }
  rsum();
}
function save(r,inp){
  const t=inp.value.trim();
  if(t&&!/^\d{1,6}$/.test(t)){say('Escreva um número inteiro, sem pontos nem espaços. Não foi guardado.');return}
  say('');const v=t?Number(t):null;
  queue[r.id]=(queue[r.id]||Promise.resolve()).then(async()=>{
    const res=await db.from('igrejas').update({livro:v}).eq('id',r.id).select('id');
    if(res.error||!res.data.length)throw 0;
    r.livro=v;paintDif(r);rsum();
  }).catch(()=>say('Não foi possível guardar "'+r.nome+'". Verifique a ligação e volte a escrever o número.'));
}

/* ---------- Igrejas e grupos ---------- */
function renderIgr(){
  const q=$('gq').value.trim().toLowerCase(),d=$('gd').value;
  const set=data.filter(r=>(!d||r.distrito===d)&&(!q||r.nome.toLowerCase().includes(q)));
  $('gcount').textContent=fmt(set.length)+' registos';
  const L=$('glist');L.textContent='';let last;
  for(const r of set){
    if(r.distrito!==last){last=r.distrito;L.append(distHead(last,true))}
    const row=mk('div','trow'),n=mk('div');n.append(r.nome);
    const p=mk('span','pill '+(r.org?'a':'b'),r.org?'Organizada':'Grupo');
    const b=mk('button','edit','Editar');b.type='button';b.onclick=()=>openDlg(r);
    row.append(n,p,mk('div','num',fmt(r.acms)),b);L.append(row);
  }
}
function fillDlgDistritos(){
  const s=$('fd');s.length=0;
  for(const d of distritos())s.add(new Option(d,d));
  if(sede)s.add(new Option('➕ Novo distrito…','__novo'));
}
function toggleNovo(){$('lnovo').hidden=$('fd').value!=='__novo'}
function openDlg(r){
  editId=r?r.id:null;$('dmsg').textContent='';fillDlgDistritos();
  $('dtit').textContent=r?'Editar igreja / grupo':'Nova igreja / grupo';
  if(r){$('fd').value=r.distrito;$('fnome').value=r.nome;$('ft').value=r.org?'1':'0'}
  else{$('fd').value=$('gd').value||distritos()[0];$('fnome').value='';$('ft').value='1';$('fn').value=''}
  $('fd').disabled=!!r;toggleNovo();$('dlg').showModal();$('fnome').focus();
}
async function guardar(e){
  e.preventDefault();
  const nome=$('fnome').value.trim(),org=$('ft').value==='1',m=t=>{$('dmsg').textContent=t};
  let dist=$('fd').value;
  if(dist==='__novo')dist=$('fn').value.trim();
  if(!nome||!dist){m('Preencha o distrito e o nome.');return}
  if(data.some(r=>r.distrito===dist&&r.nome.toLowerCase()===nome.toLowerCase()&&r.id!==editId)){m('Já existe uma igreja ou grupo com este nome neste distrito.');return}
  $('dok').disabled=true;m('A guardar…');
  let res;
  if(editId)res=await db.from('igrejas').update({nome,organizada:org}).eq('id',editId).select('id');
  else{
    const id='n-'+[...crypto.getRandomValues(new Uint8Array(6))].map(b=>b.toString(16).padStart(2,'0')).join('');
    res=await db.from('igrejas').insert({id,distrito:dist,nome,organizada:org});
  }
  $('dok').disabled=false;
  if(res.error||(editId&&!res.data.length)){m('Não foi possível guardar. Verifique a ligação e a sua permissão.');return}
  $('dlg').close();await refresh();say(editId?'Alterações guardadas.':'"'+nome+'" foi acrescentada. O ACMS começa em 0.');
}

/* ---------- Pastor do distrito ---------- */
function openPastor(d){pDist=d;$('pdist').textContent=d;$('pnome').value=pastores[d]||'';$('pamsg').textContent='';$('dpas').showModal();$('pnome').focus()}
async function savePastor(e){
  e.preventDefault();const p=$('pnome').value.trim();$('paok').disabled=true;
  const res=await db.from('distritos').upsert({distrito:pDist,pastor:p});$('paok').disabled=false;
  if(res.error){$('pamsg').textContent='Não foi possível guardar. Verifique a ligação e a sua permissão.';return}
  pastores[pDist]=p;$('dpas').close();renderDash();renderRev();renderIgr();$('mpast').textContent=pastorTxt($('md').value);say('Pastor guardado.');
}

/* ---------- Membros ---------- */
const curIgreja=()=>data.find(r=>r.id===$('mi').value);
function renderMemSel(){
  fillSel('md','');
  const d=$('md').value,s=$('mi'),v=s.value;s.length=0;
  for(const r of data.filter(x=>x.distrito===d))s.add(new Option(r.nome+(r.org?'':' (grupo)'),r.id));
  if([...s.options].some(o=>o.value===v))s.value=v;
  $('mpast').textContent=d?pastorTxt(d):'';
  loadMem();
}
async function loadMem(){
  const id=$('mi').value,tok=++memTok;mem=[];renderMem();
  if(!id)return;
  $('msum').textContent='A carregar nomes…';
  let all=[],a=0;
  for(;;){
    const r=await db.from('membros').select(MCOLS).eq('igreja_id',id).order('nome').order('id').range(a,a+999);
    if(tok!==memTok)return;
    if(r.error){$('msum').textContent='Não foi possível carregar os nomes. Verifique se correu o ficheiro membros.sql.';return}
    all=all.concat(r.data);if(r.data.length<1000)break;a+=1000;
  }
  mem=all;renderMem();
}
function renderMem(){
  const r=curIgreja(),L=$('mlist');L.textContent='';
  if(!r){$('msum').textContent='Escolha uma igreja ou grupo.';return}
  const q=$('mq').value.trim().toLowerCase(),act=mem.filter(m=>m.estado==='Activo').length;
  $('msum').textContent=r.nome+' · Nomes registados: '+fmt(mem.length)+' (activos: '+fmt(act)+') · Livro: '+(r.livro===null?'—':fmt(r.livro))+' · ACMS: '+fmt(r.acms);
  const set=mem.filter(m=>!q||m.nome.toLowerCase().includes(q));
  if(!set.length)L.append(mk('p','mute',mem.length?'Nenhum nome encontrado.':'Ainda não há nomes nesta igreja ou grupo.'));
  set.forEach((m,i)=>{
    const row=mk('div','mrow'),n=mk('div');n.append(m.nome);
    const det=[m.genero,m.telefone,m.data_batismo?'Baptizado em '+new Date(m.data_batismo+'T12:00').toLocaleDateString('pt-PT'):''].filter(Boolean).join(' · ');
    if(det)n.append(mk('small',null,det));
    const b=mk('button','edit','Editar');b.type='button';b.onclick=()=>openMem(m);
    row.append(mk('div','num',String(i+1)),n,mk('div',m.estado==='Activo'?'':'bad',m.estado),b);L.append(row);
  });
}
const limpa=s=>s.replace(/\s+/g,' ').trim();
function openMem(m){
  memEdit=m||null;$('mmsg').textContent='';$('mtit').textContent=m?'Editar membro':'Novo membro';
  $('mnome').value=m?m.nome:'';$('mest').value=m?m.estado:'Activo';
  for(const [k,id] of Object.entries(MCAMPOS))$(id).value=m&&m[k]?m[k]:'';
  $('mbat').max=new Date().toISOString().slice(0,10);$('mdel').hidden=!m;$('dm').showModal();$('mnome').focus();
}
async function saveMem(e){
  e.preventDefault();const r=curIgreja(),nome=limpa($('mnome').value),estado=$('mest').value;
  if(!r||!nome)return;
  if(mem.some(x=>x.nome.toLowerCase()===nome.toLowerCase()&&(!memEdit||x.id!==memEdit.id))){
    $('mmsg').textContent='Já existe este nome na lista. Se for outra pessoa, junte um pormenor (ex.: "filho").';return}
  const f={nome,estado};
  for(const [k,id] of Object.entries(MCAMPOS))f[k]=limpa($(id).value)||null;
  $('mok').disabled=true;
  const res=memEdit?await db.from('membros').update(f).eq('id',memEdit.id).select('id')
                   :await db.from('membros').insert({igreja_id:r.id,...f});
  $('mok').disabled=false;
  if(res.error||(memEdit&&!res.data.length)){$('mmsg').textContent='Não foi possível guardar. Verifique a ligação e a sua permissão.';return}
  $('dm').close();await loadMem();say('Guardado.');
}
async function delMem(){
  if(!memEdit||!confirm('Eliminar "'+memEdit.nome+'" da lista?'))return;
  const res=await db.from('membros').delete().eq('id',memEdit.id).select('id');
  if(res.error||!res.data.length){$('mmsg').textContent='Não foi possível eliminar.';return}
  $('dm').close();await loadMem();say('Nome eliminado.');
}
function openPaste(){$('pmsg').textContent='';$('ptxt').value='';$('pest').value='Activo';$('dp').showModal();$('ptxt').focus()}
async function savePaste(e){
  e.preventDefault();const r=curIgreja();if(!r)return;
  const seen=new Set(mem.map(m=>m.nome.toLowerCase())),add=[];let rep=0,longo=0;
  for(let l of $('ptxt').value.split(/\r?\n/)){
    l=limpa(l.replace(/^\s*\d+\s*[.)\-–]\s*/,''));
    if(!l)continue;if(l.length>120){longo++;continue}
    const k=l.toLowerCase();if(seen.has(k)){rep++;continue}
    seen.add(k);add.push({igreja_id:r.id,nome:l,estado:$('pest').value});
  }
  if(!add.length){$('pmsg').textContent='Não há nomes novos para acrescentar.'+(rep?' Repetidos: '+rep+'.':'');return}
  if(add.length>3000){$('pmsg').textContent='Máximo de 3 000 nomes de cada vez.';return}
  $('pok').disabled=true;let ok=0;
  for(let i=0;i<add.length;i+=500){
    $('pmsg').textContent='A guardar… '+fmt(ok)+' de '+fmt(add.length);
    const res=await db.from('membros').insert(add.slice(i,i+500));
    if(res.error){$('pmsg').textContent='Parou depois de '+fmt(ok)+' nomes. Não foi possível guardar o resto. Não cole de novo os que já entraram.';$('pok').disabled=false;await loadMem();return}
    ok+=Math.min(500,add.length-i);
  }
  $('pok').disabled=false;$('dp').close();await loadMem();
  say(fmt(ok)+' nomes acrescentados.'+(rep?' Repetidos saltados: '+rep+'.':'')+(longo?' Linhas demasiado longas ignoradas: '+longo+'.':''));
}
function memExcel(){
  const r=curIgreja();
  if(!r||!mem.length){say('Não há nomes para baixar.');return}
  if(!window.XLSX){say('Não foi possível preparar o Excel. Verifique a ligação à internet.');return}
  const ws=XLSX.utils.json_to_sheet(mem.map((m,i)=>({'Nº':i+1,Nome:m.nome,Estado:m.estado,Género:m.genero||'','Estado civil':m.estado_civil||'','Data de baptismo':m.data_batismo||'','Pastor oficiante':m.pastor_oficiante||'',Voto:m.voto||'','Nome do pai':m.pai||'','Nome da mãe':m.mae||'','Lugar de nascimento':m.local_nascimento||'',Telefone:m.telefone||'','E-mail':m.email||'',Endereço:m.endereco||'',Igreja:r.nome,Distrito:r.distrito,'Pastor do distrito':pastores[r.distrito]||''})));
  ws['!cols']=[5,40,22,11,15,16,28,28,28,28,26,16,28,40,38,30,32].map(wch=>({wch}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Membros');
  XLSX.writeFile(wb,'membros-'+r.nome.replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,40)+'.xlsx');
}

/* ---------- Excel ---------- */
function excel(){
  const linhas=revSet().map(r=>{const s=state(r);
    return{Distrito:r.distrito,'Pastor do distrito':pastores[r.distrito]||'','Igreja / grupo':r.nome,Tipo:r.org?'Organizada':'Não organizada',ACMS:r.acms,Livro:r.livro===null?'':r.livro,
      'Diferença (ACMS - Livro)':r.livro===null?'':r.acms-r.livro,'Situação':s==='p'?'Por lançar':s==='c'?'Conferido':'Divergente'}});
  if(!linhas.length){say('Não há igrejas para baixar com estes filtros.');return}
  if(!window.XLSX){say('Não foi possível preparar o Excel. Verifique a ligação à internet.');return}
  const wb=XLSX.utils.book_new(),ws=XLSX.utils.json_to_sheet(linhas);
  ws['!cols']=[32,32,45,16,8,8,22,12].map(wch=>({wch}));
  XLSX.utils.book_append_sheet(wb,ws,'Igrejas');
  const c=periodos($('rd').value).map(t=>({'Período':mes(t.p),ACMS:t.acms,'Variação':t.v===null?'':t.v,Livro:t.l?t.livro:'','Lançadas':t.l,Total:t.total}));
  if(c.length)XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(c),'Crescimento');
  XLSX.writeFile(wb,'revisao-membros.xlsx');
}



/* ---------- Mapa vivo ---------- */
let map=null,mapLayer=null,layer='mem',selD=null,pinD=null,geoStop=false,LP=null;
const COR={azul:'#1e3a8a',ouro:'#d99a1e',terra:'#c2562f',cinza:'#94a3b8',ceu:'#0284c7'};
function loadLeaflet(){
  if(window.L)return Promise.resolve(true);
  if(LP)return LP;
  LP=new Promise(res=>{
    const c=document.createElement('link');c.rel='stylesheet';c.href='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';document.head.append(c);
    const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
    s.onload=()=>res(true);s.onerror=()=>{LP=null;res(false)};document.head.append(s);
  });
  return LP;
}
function dStats(){
  const m={};
  for(const r of data){
    const o=m[r.distrito]||(m[r.distrito]={d:r.distrito,mem:0,ig:0,gr:0,lan:0,tot:0,div:0});
    o.mem+=r.acms;r.org?o.ig++:o.gr++;o.tot++;
    if(r.livro!==null){o.lan++;if(r.livro!==r.acms)o.div++}
  }
  for(const o of Object.values(m)){const l=periodos(o.d);o.v=l.length>1?l[l.length-1].v:null;o.pct=o.tot?o.lan*100/o.tot:0}
  return Object.values(m).sort((a,b)=>b.mem-a.mem);
}
function corDe(o){
  if(layer==='rev')return o.lan===0?COR.cinza:o.lan<o.tot?COR.ouro:(o.div?COR.terra:COR.azul);
  if(layer==='cre')return o.v===null?COR.cinza:o.v>0?COR.azul:o.v<0?COR.terra:COR.ouro;
  return COR.azul;
}
function legenda(){
  const L={mem:[[COR.azul,'Bolha maior = mais membros']],
    rev:[[COR.cinza,'Revisão por começar'],[COR.ouro,'A meio'],[COR.azul,'Concluída e certa'],[COR.terra,'Concluída com divergências']],
    cre:[[COR.azul,'Cresceu'],[COR.terra,'Diminuiu'],[COR.ouro,'Igual'],[COR.cinza,'Sem período anterior']]}[layer];
  const b=$('mleg');b.textContent='';
  for(const [c,t] of L){const r=mk('div');const i=mk('i');i.style.background=c;r.append(i,t);b.append(r)}
}
async function renderMap(){
  const st=dStats();
  $('mTot').textContent=fmt(sum(st,o=>o.mem))+' membros';
  $('mloc').hidden=!st.some(o=>!locs[o.d]);
  paintList();paintPanel(selD);
  const ok=await loadLeaflet();
  if(!ok){$('mapmsg').textContent='Não foi possível carregar o mapa (precisa de internet). A lista abaixo continua a funcionar.';document.querySelector('.mapbox').hidden=true;return}
  document.querySelector('.mapbox').hidden=false;$('mapmsg').textContent=st.some(o=>locs[o.d])?'':'Os distritos ainda não têm localização. Carregue em «Localizar distritos» para o mapa os procurar sozinho.';
  if(!map){
    map=L.map('map',{scrollWheelZoom:true}).setView([-12,20],6);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:12,attribution:'© OpenStreetMap'}).addTo(map);
    mapLayer=L.layerGroup().addTo(map);
    map.on('click',e=>{if(pinD)guardarPino(pinD,e.latlng.lat,e.latlng.lng)});
  }
  map.invalidateSize();drawMap(true);
}
function drawMap(fit){
  if(!map)return;
  legenda();mapLayer.clearLayers();
  const st=dStats(),max=Math.max(1,...st.map(o=>o.mem)),pts=[];
  for(const o of st){
    const p=locs[o.d];if(!p)continue;
    const sel=o.d===selD;
    const m=L.circleMarker([p.lat,p.lng],{radius:9+30*Math.sqrt(o.mem/max),color:sel?COR.ouro:'#fff',weight:sel?5:2,fillColor:corDe(o),fillOpacity:.82});
    m.bindTooltip(o.d+' · '+fmt(o.mem),{direction:'top'});
    m.on('click',()=>{if(pinD)return;selectD(o.d)});
    m.addTo(mapLayer);pts.push([p.lat,p.lng]);
  }
  if(fit&&pts.length)map.fitBounds(pts,{padding:[50,50],maxZoom:8});
}
function selectD(d){
  selD=d;paintPanel(d);paintList();drawMap(false);
  const p=locs[d];if(map&&p)map.panTo([p.lat,p.lng]);
}
function paintPanel(d){
  const P=$('mpanel');P.textContent='';
  const st=dStats(),o=d&&st.find(x=>x.d===d);
  if(!o){
    P.append(mk('h3',null,'Toda a Missão'),mk('p','mute','Escolha um distrito no mapa ou na lista.'),mk('div','big',fmt(sum(st,x=>x.mem))));
    P.append(mk('p','mute','membros no ACMS'));
    const g=mk('div','mst');
    for(const [n,v] of [['Distritos',st.length],['Igrejas',sum(st,x=>x.ig)],['Grupos',sum(st,x=>x.gr)],['Revisão lançada',Math.round(sum(st,x=>x.lan)*100/Math.max(1,sum(st,x=>x.tot)))+'%']]){const c=mk('div');c.append(mk('b',null,typeof v==='number'?fmt(v):v),mk('span',null,n));g.append(c)}
    P.append(g);return;
  }
  P.append(mk('h3',null,o.d),mk('p','mute',pastorTxt(o.d)),mk('div','big',fmt(o.mem)),mk('p','mute','membros no ACMS'));
  const g=mk('div','mst');
  for(const [n,v] of [['Igrejas',fmt(o.ig)],['Grupos',fmt(o.gr)],['Revisão lançada',fmt(o.lan)+' de '+fmt(o.tot)],['Divergências',fmt(o.div)],['Variação',o.v===null?'—':(o.v>0?'+':'')+fmt(o.v)],['Localização',locs[o.d]?'No mapa':'Sem pino']]){const c=mk('div');c.append(mk('b',null,v),mk('span',null,n));g.append(c)}
  P.append(g);
  const a=mk('div','acts2');
  const bt=(t,f,cl)=>{const b=mk('button','btn '+(cl||''),t);b.type='button';b.onclick=f;a.append(b)};
  bt('Abrir revisão',()=>{$('rd').value=d;renderRev();show('rev')});
  bt('Igrejas e grupos',()=>{$('gd').value=d;renderIgr();show('igr')},'sec');
  bt('Membros',()=>{$('md').value=d;show('mem')},'sec');
  bt(locs[o.d]?'📍 Mover pino':'📍 Colocar pino',()=>pedirPino(d),'sec');
  P.append(a);
}
function paintList(){
  const L=$('mlist');L.textContent='';
  const st=dStats(),max=Math.max(1,...st.map(o=>o.mem));
  for(const o of st){
    const r=mk('div','mrow2'+(o.d===selD?' on':''));r.tabIndex=0;r.onclick=()=>selectD(o.d);r.onkeydown=e=>{if(e.key==='Enter')selectD(o.d)};
    const dot=mk('span','dot');dot.style.background=corDe(o);
    const pb=mk('div','pb'),i=mk('i');i.style.width=Math.max(2,o.mem*100/max)+'%';pb.append(i);
    r.append(dot,mk('span',null,o.d),pb,mk('span','num',fmt(o.mem)));
    if(locs[o.d])r.append(mk('span','sem',''));else{const b=mk('button','edit noprint','📍 Colocar');b.type='button';b.onclick=e=>{e.stopPropagation();pedirPino(o.d)};r.append(b)}
    L.append(r);
  }
}
function pedirPino(d){
  pinD=d;selD=d;document.querySelector('.mapbox').classList.add('pin-mode');document.body.classList.add('pin-mode');
  $('mapmsg').textContent='Clique no mapa no sítio onde fica a sede do distrito '+d+'.';
  window.scrollTo(0,0);
}
async function guardarPino(d,lat,lng){
  lat=Math.round(lat*1e5)/1e5;lng=Math.round(lng*1e5)/1e5;
  const r=await db.from('distritos').upsert({distrito:d,lat,lng});
  pinD=null;document.body.classList.remove('pin-mode');
  if(r.error){$('mapmsg').textContent='Não foi possível guardar o pino. Verifique se correu o ficheiro mapa.sql no Supabase.';return}
  locs[d]={lat,lng};$('mapmsg').textContent='Pino de '+d+' guardado.';
  $('mloc').hidden=!dStats().some(o=>!locs[o.d]);
  paintPanel(d);paintList();drawMap(false);
}
async function localizarTodos(){
  const falta=dStats().filter(o=>!locs[o.d]).map(o=>o.d);
  if(!falta.length)return;
  const bt=$('mloc');bt.disabled=true;let ok=0;
  for(let i=0;i<falta.length;i++){
    const d=falta[i];$('mapmsg').textContent='A procurar '+d+' ('+(i+1)+' de '+falta.length+')…';
    try{
      const q=encodeURIComponent(d.toLowerCase().replace(/^distrito (de |do |da )?/i,'')+', Angola');
      const r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ao&q='+q,{headers:{'Accept-Language':'pt'}});
      const j=await r.json();
      if(j[0]){const lat=Math.round(+j[0].lat*1e5)/1e5,lng=Math.round(+j[0].lon*1e5)/1e5;
        const w=await db.from('distritos').upsert({distrito:d,lat,lng});
        if(w.error){$('mapmsg').textContent='Não foi possível guardar. Verifique se correu o ficheiro mapa.sql no Supabase.';break}
        locs[d]={lat,lng};ok++;drawMap(false);paintList()}
    }catch(e){$('mapmsg').textContent='Sem ligação ao serviço de localização. Tente mais tarde ou coloque os pinos à mão.';break}
    await new Promise(r=>setTimeout(r,1100));
  }
  bt.disabled=false;$('mloc').hidden=!dStats().some(o=>!locs[o.d]);
  $('mapmsg').textContent='Localizados '+ok+' de '+falta.length+'. Confira no mapa: se algum estiver no sítio errado, abra o distrito e carregue em «Mover pino».';
  drawMap(true);paintList();
}

/* ---------- Cópia de segurança (administrador) ---------- */
const BKK='revis_backup';
function bkGet(){try{return localStorage.getItem(BKK)||''}catch(e){return ''}}
function bkNota(){
  const n=$('bknote');if(!n)return;
  if(!isAdmin){n.hidden=true;return}
  const d=bkGet(),dias=d?Math.floor((Date.now()-new Date(d).getTime())/864e5):null;
  if(dias!==null&&dias<30){n.hidden=true;return}
  n.textContent=d?'Faz '+dias+' dias que não descarrega uma cópia de segurança.':'Ainda não descarregou nenhuma cópia de segurança neste computador.';
  const b=document.createElement('button');b.type='button';b.className='btn';b.textContent='Descarregar agora';b.onclick=backup;n.append(b);n.hidden=false;
}
async function pagina(tabela,cols,ord){
  let all=[],a=0;
  for(;;){
    let q=db.from(tabela).select(cols);ord.forEach(o=>{q=q.order(o)});
    const r=await q.range(a,a+999);
    if(r.error)return{erro:tabela};
    all=all.concat(r.data);if(r.data.length<1000)break;a+=1000;
  }
  return{dados:all};
}
async function backup(){
  if(!isAdmin)return;
  if(!window.XLSX){say('Não foi possível preparar o ficheiro. Verifique a ligação à internet.');return}
  const bt=$('bk');bt.disabled=true;say('A preparar a cópia de segurança… pode demorar um pouco.');
  try{
    const ig=new Map(data.map(r=>[r.id,r]));
    let m=await pagina('membros',MCOLS+',igreja_id,criado',['igreja_id','nome','id']),simples=false;
    if(m.erro){m=await pagina('membros','id,nome,estado,igreja_id,criado',['igreja_id','nome','id']);simples=!m.erro}
    if(m.erro){say('Não foi possível ler os nomes dos membros. Verifique se correu o ficheiro membros.sql no Supabase.');return}
    const h=await pagina('historico','*',['periodo','id']);
    if(h.erro){say('Não foi possível ler o histórico. Verifique se correu o ficheiro historico.sql no Supabase.');return}
    const wb=XLSX.utils.book_new();
    const add=(nome,linhas,cols)=>{const ws=XLSX.utils.json_to_sheet(linhas.length?linhas:[{}]);if(cols)ws['!cols']=cols.map(wch=>({wch}));XLSX.utils.book_append_sheet(wb,ws,nome)};
    add('Igrejas',data.map(r=>({ID:r.id,Distrito:r.distrito,Nome:r.nome,Tipo:r.org?'Organizada':'Não organizada',ACMS:r.acms,Livro:r.livro===null?'':r.livro,Ordem:r.ordem})),[14,30,45,16,8,8,8]);
    add('Membros',m.dados.map(x=>{const r=ig.get(x.igreja_id)||{};return{Distrito:r.distrito||'',Igreja:r.nome||'',ID_Igreja:x.igreja_id,Nome:x.nome,Estado:x.estado,Género:x.genero||'','Estado civil':x.estado_civil||'','Data de baptismo':x.data_batismo||'','Pastor oficiante':x.pastor_oficiante||'',Voto:x.voto||'','Nome do pai':x.pai||'','Nome da mãe':x.mae||'','Lugar de nascimento':x.local_nascimento||'',Telefone:x.telefone||'','E-mail':x.email||'',Endereço:x.endereco||'',Registado:x.criado||''}}),[28,32,14,40,14,10,14,14,24,24,28,28,24,14,28,36,22]);
    add('Historico',h.dados.map(x=>({Período:x.periodo,ID_Igreja:x.id,Distrito:x.distrito,ACMS:x.acms,Livro:x.livro===null?'':x.livro})),[12,14,30,8,8]);
    add('Pastores',Object.keys(pastores).sort().map(d=>({Distrito:d,Pastor:pastores[d]})),[32,40]);
    if(equipa.length)add('Equipa',equipa.map(x=>({...x})),[36,16,16]);
    const hoje=new Date(),p=n=>String(n).padStart(2,'0'),dia=hoje.getFullYear()+'-'+p(hoje.getMonth()+1)+'-'+p(hoje.getDate());
    XLSX.writeFile(wb,'copia-seguranca-'+dia+'.xlsx');
    try{localStorage.setItem(BKK,hoje.toISOString())}catch(e){}
    bkNota();say('Cópia descarregada: '+fmt(data.length)+' igrejas e '+fmt(m.dados.length)+' nomes. Guarde o ficheiro num sítio seguro e privado.'+(simples?' Atenção: faltam os campos novos do membro (baptismo, pais, telefone…). Corra o ficheiro ficha.sql no Supabase e faça outra cópia.':''));
  }finally{bt.disabled=false}
}

/* ---------- Dados e sessão ---------- */
async function refresh(){
  const res=await db.from('igrejas').select('*').order('ordem');
  if(res.error){say('Não foi possível carregar os dados. Actualize a página.');return false}
  data=res.data.map(x=>({id:x.id,distrito:x.distrito,nome:x.nome,org:!!x.organizada,acms:x.acms,livro:x.livro,ordem:x.ordem}));
  const rank={};data.forEach(r=>{if(!(r.distrito in rank)||r.ordem<rank[r.distrito])rank[r.distrito]=r.ordem});
  data.sort((a,b)=>rank[a.distrito]-rank[b.distrito]||a.ordem-b.ordem);
  const h=await db.from('crescimento').select('*');hist=h.error?[]:h.data;
  const pp=await db.from('distritos').select('*');pastores={};locs={};if(!pp.error)pp.data.forEach(x=>{pastores[x.distrito]=x.pastor||'';if(x.lat!=null&&x.lng!=null)locs[x.distrito]={lat:x.lat,lng:x.lng}});
  sede=distritos().length>1;
  $('meRole').textContent=sede?'SEDE · TODOS OS DISTRITOS':(data[0]?data[0].distrito:'SEM ACESSO');
  fillSel('dd',sede?'Todos os distritos':'');fillSel('rd',sede?'Todos os distritos':'');fillSel('gd',sede?'Todos os distritos':'');fillSel('md','');
  if(!data.length)say('Esta conta não tem acesso a nenhum distrito. Fale com o responsável de TI.');
  renderDash();renderRev();renderIgr();if($('v-map').classList.contains('on'))renderMap();return true;
}
async function enter(email){
  $('auth').hidden=true;$('app').hidden=false;meEmail=email;
  $('meNome').textContent=email;$('av').textContent=(email||'?')[0].toUpperCase();
  const me=await db.rpc('eu'),info=me.error||!me.data||!me.data[0]?{aprovado:true,admin:false}:me.data[0];
  isAdmin=!!info.admin;
  document.querySelectorAll('[data-v],#xls,#pdf').forEach(b=>b.hidden=!info.aprovado);
  $('navEq').hidden=!(isAdmin&&info.aprovado);$('bk').hidden=!(isAdmin&&info.aprovado);
  if(!info.aprovado){$('pmail').textContent=email;$('meRole').textContent='AGUARDA APROVAÇÃO';say('');show('pend');return}
  say('A carregar…');if(await refresh()&&data.length)say('');show('map');
  if(isAdmin){loadEquipa();bkNota()}
}
/* ---------- Equipa (administrador) ---------- */
async function loadEquipa(){
  if(!isAdmin)return;
  const r=await db.rpc('equipa');
  if(r.error){say('Não foi possível carregar a equipa. Verifique se correu o ficheiro equipa.sql.');return}
  equipa=r.data;renderEquipa();
}
function renderEquipa(){
  const L=$('eqlist');L.textContent='';
  const pend=equipa.filter(x=>x.estado==='pendente'),ap=equipa.filter(x=>x.estado!=='pendente');
  $('navEq').textContent='👤 Equipa'+(pend.length?' ('+pend.length+')':'');
  L.append(mk('h3','dh','Pedidos a aguardar aprovação ('+pend.length+')'));
  if(!pend.length)L.append(mk('p','mute','Nenhum pedido pendente.'));
  for(const x of pend){
    const row=mk('div','erow'),n=mk('div');n.append(x.email);
    if(x.criado)n.append(mk('small',null,'Registou-se em '+new Date(x.criado).toLocaleDateString('pt-PT')));
    const b=mk('button','edit','Aprovar');b.type='button';b.onclick=()=>openEq(x,'Aprovar acesso');
    row.append(n,mk('span','pill b','Pendente'),b,mk('span'));L.append(row);
  }
  L.append(mk('h3','dh','Com acesso ('+ap.length+')'));
  for(const x of ap){
    const row=mk('div','erow'),n=mk('div');n.append(x.email);
    n.append(mk('small',null,x.distrito||'Todos os distritos (sede)'));
    const alt=mk('button','edit','Alterar');alt.type='button';alt.onclick=()=>openEq(x,'Alterar acesso');
    const del=mk('button','edit del','Remover');del.type='button';del.onclick=()=>removerEq(x);
    if(x.admin||x.email.toLowerCase()===meEmail.toLowerCase())del.hidden=true;
    row.append(n,mk('span','pill '+(x.admin?'c':'a'),x.admin?'Administrador':'Aprovado'),alt,del);L.append(row);
  }
}
function openEq(x,t){
  eqEmail=x.email;$('etit').textContent=t;$('eemail').textContent=x.email;$('emsg').textContent='';
  const s=$('edist');s.length=0;s.add(new Option('Todos os distritos (sede)',''));
  for(const d of distritos())s.add(new Option(d,d));
  s.value=x.distrito||'';$('deq').showModal();
}
async function guardarEq(e){
  e.preventDefault();$('eok').disabled=true;
  const r=await db.rpc('aprovar',{p_email:eqEmail,p_distrito:$('edist').value||null});$('eok').disabled=false;
  if(r.error){$('emsg').textContent='Não foi possível guardar. Tente de novo.';return}
  $('deq').close();await loadEquipa();say('Acesso guardado para '+eqEmail+'.');
}
async function removerEq(x){
  if(!confirm('Remover '+x.email+'? A conta será apagada e a pessoa terá de se registar de novo.'))return;
  const r=await db.rpc('remover',{p_email:x.email});
  if(r.error){say('Não foi possível remover.');return}
  await loadEquipa();say('Acesso removido.');
}
function leave(){
  data=[];hist=[];cells.clear();queue={};pastores={};locs={};selD=null;mem=[];memTok++;isAdmin=false;equipa=[];
  ['dd','rd','gd','md','mi'].forEach(i=>$(i).length=0);['rq','gq','mq'].forEach(i=>$(i).value='');$('rs').value='';
  $('app').hidden=true;$('auth').hidden=false;$('msg').textContent='';
}

function erroEntrada(err,novo){
  const m=((err&&err.message)||'').toLowerCase(),det=err?' (Detalhe: '+err.message+')':'';
  if(!err)return novo?'A conta foi criada, mas o Supabase pede confirmação por e-mail. Avise o administrador: deve desligar «Confirm email» em Authentication.':'Não foi possível entrar.';
  if(/already registered|already been registered|user_already_exists/.test(m))return 'Este e-mail já tem conta. Carregue em «Já tenho conta» e entre com a sua palavra-passe.';
  if(/password.*(at least|short|weak|characters)|weak_password/.test(m))return 'A palavra-passe é fraca ou curta. Use 8 ou mais caracteres, com letras e números.'+det;
  if(/rate limit|too many|over_.*_limit|security purposes/.test(m))return 'Demasiadas tentativas seguidas. Espere alguns minutos e tente outra vez.';
  if(/signups? not allowed|signup.*disabled/.test(m))return 'O registo de novas contas está desligado no Supabase. Avise o administrador.';
  if(/invalid.*email|email.*invalid|unable to validate email/.test(m))return 'O e-mail não é válido. Confira se está escrito sem espaços e com @.'+det;
  if(/invalid login|invalid_credentials|invalid credentials/.test(m))return 'E-mail ou palavra-passe errados. Se nunca criou conta, carregue em «Primeira vez? Criar conta».';
  if(/failed to fetch|network|load failed/.test(m))return 'Sem ligação à internet ou ao servidor. Verifique a rede e tente outra vez.';
  return (novo?'Não foi possível criar a conta.':'Não foi possível entrar.')+det;
}
if(SUPABASE_URL.startsWith('https://')){
  db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
  let novo=false;
  $('pass').oninvalid=e=>e.target.setCustomValidity('A palavra-passe precisa de pelo menos 8 caracteres.');$('pass').oninput=e=>e.target.setCustomValidity('');
  $('email').oninvalid=e=>e.target.setCustomValidity('Escreva um e-mail válido, por exemplo nome@gmail.com.');$('email').oninput=e=>e.target.setCustomValidity('');
  $('showp').onchange=()=>{$('pass').type=$('showp').checked?'text':'password'};
  $('modo').onclick=()=>{
    novo=!novo;$('msg').textContent='';
    $('pass').minLength=novo?8:0;
    $('pass').placeholder=novo?'Nova palavra-passe (mínimo 8 caracteres)':'Palavra-passe';
    $('pass').autocomplete=novo?'new-password':'current-password';
    $('go').textContent=novo?'Criar conta':'Entrar';
    $('modo').textContent=novo?'Já tenho conta':'Primeira vez? Criar conta';
    $('hint').hidden=!novo;
  };
  $('login').onsubmit=async e=>{
    e.preventDefault();$('msg').textContent='Aguarde…';
    const email=$('email').value.trim(),password=$('pass').value;
    const res=novo?await db.auth.signUp({email,password})
                  :await db.auth.signInWithPassword({email,password});
    if(res.error||!res.data||!res.data.session){
      $('msg').textContent=erroEntrada(res.error,novo);
      return;
    }
    $('pass').value='';enter(email);
  };
  document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>show(b.dataset.v));
  $('out').onclick=async()=>{await db.auth.signOut();leave()};
  document.querySelectorAll('#mlay .chip').forEach(b=>b.onclick=()=>{layer=b.dataset.l;document.querySelectorAll('#mlay .chip').forEach(c=>c.classList.toggle('on',c===b));drawMap(false);paintList()});
  $('mloc').onclick=localizarTodos;
  $('xls').onclick=excel;$('bk').onclick=backup;
  $('pdf').onclick=()=>{show('rev');window.print()};
  $('dd').oninput=renderDash;
  ['rq','rd','rs'].forEach(i=>$(i).addEventListener('input',renderRev));
  ['gq','gd'].forEach(i=>$(i).addEventListener('input',renderIgr));
  $('novo').onclick=()=>openDlg(null);
  $('eform').onsubmit=guardarEq;$('ecan').onclick=()=>$('deq').close();$('pverif').onclick=()=>enter(meEmail);
  ESTADOS.forEach(s=>{$('mest').add(new Option(s,s));$('pest').add(new Option(s,s))});
  $('md').oninput=renderMemSel;$('mi').oninput=loadMem;$('mq').addEventListener('input',renderMem);
  $('madd').onclick=()=>openMem(null);$('mpaste').onclick=openPaste;$('mxls').onclick=memExcel;$('mprint').onclick=()=>window.print();
  $('mform').onsubmit=saveMem;$('mcan').onclick=()=>$('dm').close();$('mdel').onclick=delMem;
  $('pform').onsubmit=savePaste;$('pcan').onclick=()=>$('dp').close();
  $('paform').onsubmit=savePastor;$('pacan').onclick=()=>$('dpas').close();
  $('fd').onchange=toggleNovo;$('dcan').onclick=()=>$('dlg').close();$('dform').onsubmit=guardar;
  db.auth.getSession().then(({data:{session}})=>{if(session)enter(session.user.email)});
}else{
  $('login').querySelectorAll('input,button').forEach(e=>e.disabled=true);
  $('msg').textContent='Falta configurar a base de dados (ficheiro config.js).';
}
