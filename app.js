'use strict';
const $=id=>document.getElementById(id),fmt=n=>Number(n).toLocaleString('pt-PT');
const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let db=null,data=[],hist=[],sede=false,editId=null,cells=new Map(),queue={},pastores={},locs={},mem=[],memEdit=null,memTok=0,pDist=null,isAdmin=false,meEmail='',equipa=[],eqEmail=null;
const MCAMPOS={data_nascimento:'mnasc',data_batismo:'mbat',voto:'mvoto',pastor_oficiante:'mofi',pai:'mpai',mae:'mmae',estado_civil:'mciv',genero:'mgen',local_nascimento:'mlocal',telefone:'mtel',email:'memail',endereco:'mend'};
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
  const ab=document.querySelector('[data-v="'+v+'"].on');if(ab){const g=ab.closest('.grp');if(g)g.classList.remove('shut')}
  say('');window.scrollTo(0,0);
  if(v==='map')renderMap();
  if(v==='dash')renderDash();
  if(v==='mem')renderMemSel();
  if(v==='eq')loadEquipa();
  if(v==='qual')renderQualSel();
  if(v==='rel')renderRelSel();
  if(v==='aud')loadAud(true);
  if(v==='coord')renderCoord();
}

function distHead(d,edit){
  const h=mk('h3','dh',d);
  h.append(mk('span','mute',' · '+pastorTxt(d).replace('Pastor do distrito','Pastor')));
  if(edit){const b=mk('button','edit noprint','Pastor');b.type='button';b.style.marginLeft='10px';b.onclick=()=>openPastor(d);h.append(b)}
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
function lineChart(list,box){
  box=box||$('chart');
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
    s+=`<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="#2a3a57"/><text x="${L-8}" y="${yy+4}" text-anchor="end">${esc(fmt(Math.round(v)))}</text>`}
  const line=(vals,col)=>{
    const pts=vals.map((v,i)=>v===null?null:[x(i),y(v)]).filter(Boolean);
    let o=pts.length>1?`<polyline fill="none" stroke="${col}" stroke-width="3" points="${pts.map(p=>p.join(',')).join(' ')}"/>`:'';
    return o+pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="${col}"/>`).join('');
  };
  s+=line(list.map(t=>t.acms),'#5aa9e6')+line(full,'#d99a1e');
  list.forEach((t,i)=>{s+=`<text x="${x(i)}" y="${H-10}" text-anchor="middle">${esc(mes(t.p))}</text>`});
  box.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Crescimento de membros por período">${s}</svg>`;
}
function donut(a,b){
  const C=2*Math.PI*70,t=a+b;
  const seg=(v,off,col)=>`<circle r="70" cx="100" cy="100" fill="none" stroke="${col}" stroke-width="34" stroke-dasharray="${C*v/t} ${C}" stroke-dashoffset="${-C*off/t}" transform="rotate(-90 100 100)"/>`;
  const body=t?seg(a,0,'#5aa9e6')+seg(b,a,'#d99a1e'):'<circle r="70" cx="100" cy="100" fill="none" stroke="#2a3a57" stroke-width="34"/>';
  $('donut').innerHTML=`<svg viewBox="0 0 200 200" width="230" role="img" aria-label="Membros por tipo">${body}<text x="100" y="106" text-anchor="middle" style="font-size:20px;font-weight:700;fill:#e6edf7">${esc(fmt(t))}</text></svg>`;
  const lg=$('dleg');lg.textContent='';
  for(const [n,v,c] of [['Igrejas organizadas',a,'#5aa9e6'],['Grupos',b,'#d99a1e']]){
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
  if(sede)s.add(new Option('+ Novo distrito…','__novo'));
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
  const inc=$('minc').checked;
  const set=mem.filter(m=>(!q||m.nome.toLowerCase().includes(q))&&(!inc||(m.estado!=='Falecido'&&FALTA(m))));
  if(!set.length)L.append(mk('p','mute',mem.length?'Nenhum nome encontrado.':'Ainda não há nomes nesta igreja ou grupo.'));
  set.forEach((m,i)=>{
    const row=mk('div','mrow'),n=mk('div');n.append(m.nome);
    const det=[m.genero,m.telefone,m.data_batismo?'Baptizado em '+new Date(m.data_batismo+'T12:00').toLocaleDateString('pt-PT'):''].filter(Boolean).join(' · ');
    if(det)n.append(mk('small',null,det));
    if(inc){const f=[['data_nascimento','data de nascimento'],['data_batismo','baptismo'],['genero','género'],['estado_civil','estado civil'],['pai','pai'],['mae','mãe'],['local_nascimento','nascimento']].filter(([c])=>!m[c]).map(x=>x[1]);n.append(mk('small',null,'Falta: '+f.join(', ')))}
    const b=mk('button','edit','Editar');b.type='button';b.onclick=()=>openMem(m);
    const f=mk('button','edit','Ficha');f.type='button';f.title='Imprimir a ficha deste membro';f.onclick=()=>imprimirFicha(m);
    const ac=mk('div','acts2');ac.append(b,f);
    row.append(mk('div','num',String(i+1)),n,mk('div',m.estado==='Activo'?'':'bad',m.estado),ac);L.append(row);
  });
}

/* ---------- Ficha de membro (A4) ---------- */
function imprimirFicha(m){
  const ig=curIgreja();if(!ig||!m)return;
  const F=$('ficha');F.textContent='';
  const dt=v=>v?new Date(v+'T12:00').toLocaleDateString('pt-PT'):'';
  const hd=mk('div','fh'),img=document.createElement('img');img.src='logo.png';img.alt='';img.className='logo';
  const tx=mk('div');tx.append(mk('b',null,'Igreja Adventista do Sétimo Dia'),mk('div',null,'Missão Leste de Angola'),mk('h1',null,'Ficha de Membro'));
  const ft=mk('div','foto',''),fi=mk('span',null,'Foto 3×4');ft.append(fi);hd.append(img,tx,ft);F.append(hd);
  const T=mk('table','ft');
  const L=[['Nome completo',m.nome],['Igreja / Grupo',ig.nome],['Distrito',ig.distrito],['Estado na igreja',m.estado],['Género',m.genero],['Data de nascimento',dt(m.data_nascimento)],['Estado civil',m.estado_civil],['Local de nascimento',m.local_nascimento],['Nome do pai',m.pai],['Nome da mãe',m.mae],['Data de baptismo',dt(m.data_batismo)],['Pastor oficiante',m.pastor_oficiante],['Voto',m.voto],['Telefone',m.telefone],['E-mail',m.email],['Endereço',m.endereco]];
  for(const [k,v] of L){const tr=mk('tr');tr.append(mk('th',null,k),mk('td',null,v||''));T.append(tr)}
  F.append(T);
  const as=mk('div','fa');
  for(const t of ['Pastor do distrito','Secretário da igreja','Membro'])as.append(mk('div',null,t));
  F.append(as,mk('p','fd','Emitido em '+new Date().toLocaleDateString('pt-PT')+' · Documento com dados pessoais: guardar com cuidado.'));
  document.body.classList.add('print-ficha');
  const fim=()=>{document.body.classList.remove('print-ficha');F.textContent='';window.removeEventListener('afterprint',fim)};
  window.addEventListener('afterprint',fim);
  let feito=false;const go=()=>{if(feito)return;feito=true;window.print()};
  if(img.complete&&img.naturalWidth)go();else{img.onload=go;img.onerror=go}
}
const limpa=s=>s.replace(/\s+/g,' ').trim();
function openMem(m){
  memEdit=m||null;$('mmsg').textContent='';$('mtit').textContent=m?'Editar membro':'Novo membro';
  $('mnome').value=m?m.nome:'';$('mest').value=m?m.estado:'Activo';
  for(const [k,id] of Object.entries(MCAMPOS))$(id).value=m&&m[k]?m[k]:'';
  $('mbat').max=$('mnasc').max=new Date().toISOString().slice(0,10);$('mdel').hidden=!m||!isAdmin;$('mfic').hidden=!m;$('dm').showModal();$('mnome').focus();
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
  if(res.error||(memEdit&&!res.data.length)){const m=res.error&&res.error.message||'';$('mmsg').textContent=/permission|denied|column|schema/i.test(m)?'Falta uma permissão na base de dados. Corra o ficheiro ficha-permissoes.sql no Supabase. ('+m+')':'Não foi possível guardar. Verifique a ligação e a sua permissão.'+(m?' ('+m+')':'');return}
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
  const ws=XLSX.utils.json_to_sheet(mem.map((m,i)=>({'Nº':i+1,Nome:m.nome,Estado:m.estado,Género:m.genero||'','Estado civil':m.estado_civil||'','Data de nascimento':m.data_nascimento||'','Data de baptismo':m.data_batismo||'','Pastor oficiante':m.pastor_oficiante||'',Voto:m.voto||'','Nome do pai':m.pai||'','Nome da mãe':m.mae||'','Lugar de nascimento':m.local_nascimento||'',Telefone:m.telefone||'','E-mail':m.email||'',Endereço:m.endereco||'',Igreja:r.nome,Distrito:r.distrito,'Pastor do distrito':pastores[r.distrito]||''})));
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



/* ---------- Página inicial: distritos e igrejas ---------- */
let selD=null,pinD=null,pgD=1,pgI=1;
const PD=10,PI=15;
const COR={azul:'#5aa9e6',ouro:'#d99a1e',terra:'#c2562f',cinza:'#94a3b8'};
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
const corDe=o=>o.lan===0?COR.cinza:o.lan<o.tot?COR.ouro:(o.div?COR.terra:COR.azul);
function pager(box,total,page,size,go){
  box.textContent='';const n=Math.max(1,Math.ceil(total/size));
  if(n<2)return;
  const b=(t,p,dis)=>{const x=mk('button','btn sec',t);x.type='button';x.disabled=dis;x.onclick=()=>go(p);return x};
  box.append(b('« Anterior',page-1,page<=1),mk('span','mute','Página '+page+' de '+n),b('Seguinte »',page+1,page>=n));
}

function ringSvg(parts,centro){
  const C=2*Math.PI*70,t=sum(parts,p=>p[1]);let off=0,body='';
  if(!t)body='<circle r="70" cx="100" cy="100" fill="none" stroke="#2a3a57" stroke-width="30"/>';
  for(const [n,v,c] of parts){if(!v)continue;body+=`<circle r="70" cx="100" cy="100" fill="none" stroke="${c}" stroke-width="30" stroke-dasharray="${C*v/t} ${C}" stroke-dashoffset="${-C*off/t}" transform="rotate(-90 100 100)"/>`;off+=v}
  return `<svg viewBox="0 0 200 200" width="150" role="img" aria-label="${esc(parts.map(p=>p[0]+': '+p[1]).join(', '))}">${body}<text x="100" y="108" text-anchor="middle" style="font-size:26px;font-weight:700;fill:#e6edf7">${esc(centro)}</text></svg>`;
}
function ringCard(titulo,parts,centro,nota){
  const c=mk('div','card hc'),h=mk('h2',null,titulo),b=mk('div','ringb'),s=mk('div');s.innerHTML=ringSvg(parts,centro);
  const l=mk('div','ringl');
  for(const [n,v,col] of parts){const d=mk('div');const bb=mk('b',null,fmt(v));bb.style.color=col;d.append(bb,mk('span',null,n));l.append(d)}
  b.append(s,l);c.append(h,b);if(nota)c.append(mk('p','mute small',nota));return c;
}

function contar(el,para,f){
  f=f||fmt;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||!para){el.textContent=f(para);return}
  const t0=performance.now(),D=1100;
  const p=t=>{const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);el.textContent=f(Math.round(para*e));if(k<1)requestAnimationFrame(p)};
  requestAnimationFrame(p);
}
function renderHero(st){
  const H=$('hero');H.textContent='';
  const n=data.length,lan=sum(st,o=>o.lan),pct=n?lan*100/n:0,tot=sum(st,o=>o.mem);
  const L=mk('div','hl');
  const R=2*Math.PI*84,arco=R*.75;
  const g=mk('div','gauge');
  g.innerHTML=`<svg viewBox="0 0 200 200" role="img" aria-label="Revisão lançada: ${Math.round(pct)}%"><defs><linearGradient id="gg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#6cc4e0"/><stop offset=".55" stop-color="#5cd6a0"/><stop offset="1" stop-color="#f3c14b"/></linearGradient></defs><circle cx="100" cy="100" r="84" fill="none" stroke="#243553" stroke-width="16" stroke-linecap="round" stroke-dasharray="${arco} ${R}" transform="rotate(135 100 100)"/><circle class="gv" cx="100" cy="100" r="84" fill="none" stroke="url(#gg)" stroke-width="16" stroke-linecap="round" stroke-dasharray="0 ${R}" transform="rotate(135 100 100)"/></svg>`;
  const c=mk('div','gc'),num=mk('b',null,'0%');c.append(num,mk('span',null,'da revisão lançada'));g.append(c);
  L.append(g);
  const T=mk('div','ht');
  T.append(mk('span','eyebrow','REVISÃO REDENTIVA DE MEMBROS'));
  const big=mk('div','hbig'),bn=mk('b',null,'0');big.append(bn,mk('span',null,' membros na Missão Leste de Angola'));T.append(big);
  const falta=n-lan;
  T.append(mk('p','hmsg',!n?'Ainda não há igrejas registadas.':falta===0?'Revisão concluída em todas as igrejas e grupos. Glória a Deus!':lan===0?'A caminhada começa agora: '+fmt(n)+' igrejas e grupos esperam pela revisão do livro.':'Já foram lançadas '+fmt(lan)+' de '+fmt(n)+' igrejas e grupos. Faltam '+fmt(falta)+' para concluir.'));
  if(falta>0){const b=mk('button','btn','Continuar a revisão');b.type='button';b.onclick=()=>show('rev');T.append(b)}
  L.append(T);H.append(L);
  const P=mk('div','pod');
  const rank=st.filter(o=>o.lan>0).sort((x,y)=>y.pct-x.pct||y.mem-x.mem).slice(0,3);
  P.append(mk('span','eyebrow','PÓDIO DA REVISÃO'));
  if(st.length<2||!rank.length){P.append(mk('p','mute small',st.length<2?'O pódio aparece para quem acompanha mais de um distrito.':'Ainda nenhum distrito começou a revisão. O primeiro a lançar sobe ao pódio.'))}
  else{
    const row=mk('div','podrow'),ordem=[1,0,2].filter(i=>rank[i]);
    const cor=['#f3c14b','#cbd5e1','#d98c5f'];
    for(const i of ordem){
      const o=rank[i],c=mk('div','pc p'+(i+1));
      const m=mk('div','medal',String(i+1));m.style.background=cor[i];
      const b=mk('div','pbar');b.style.setProperty('--h',(i===0?100:i===1?78:62)+'px');
      b.append(mk('b',null,Math.round(o.pct)+'%'));
      c.append(m,mk('div','pn',o.d),b);row.append(c);
    }
    P.append(row);
  }
  H.append(P);
  requestAnimationFrame(()=>{
    const gv=g.querySelector('.gv');gv.style.transition=matchMedia('(prefers-reduced-motion:reduce)').matches?'none':'stroke-dasharray 1.2s cubic-bezier(.2,.7,.2,1)';
    gv.setAttribute('stroke-dasharray',(arco*Math.min(100,pct)/100)+' '+R);
  });
  contar(num,Math.round(pct),v=>v+'%');contar(bn,tot);
}
function renderHome(){
  const st=dStats(),tot=sum(st,o=>o.mem),nI=sum(st,o=>o.ig),nG=sum(st,o=>o.gr),lan=sum(st,o=>o.lan),n=data.length,dv=sum(st,o=>o.div);
  const comLoc=data.filter(r=>r.lat!=null&&r.lng!=null).length;
  renderHero(st);
  const K=$('hk');K.textContent='';
  for(const [t,v,s,cl] of [['Membros no ACMS',fmt(tot),'em '+fmt(st.length)+' distritos',''],['Igrejas organizadas',fmt(nI),'',''],['Grupos',fmt(nG),'não organizados','o'],['Revisão do livro',n?Math.round(lan*100/n)+'%':'—',fmt(lan)+' de '+fmt(n)+' lançadas','g'],['Divergências',fmt(dv),'entre livro e ACMS','p']]){
    const k=mk('div','kpi '+cl);k.append(mk('span',null,t),mk('b',null,v),mk('small',null,s));K.append(k)}
  const G=$('hcards');G.textContent='';
  G.append(ringCard('Igrejas e Grupos',[['Igrejas',nI,'#5aa9e6'],['Grupos',nG,'#d99a1e']],fmt(nI+nG)));
  const certas=data.filter(r=>r.livro!==null&&r.livro===r.acms).length,porRever=data.filter(r=>r.livro===null).length;
  G.append(ringCard('Revisão do livro',[['Certas',certas,'#5cb85c'],['Com divergência',dv,'#ff7b7b'],['Por rever',porRever,'#94a3b8']],n?Math.round(lan*100/n)+'%':'—'));
  const cg=mk('div','card hc'),ch=mk('div');cg.append(mk('h2',null,'Crescimento de membros'),ch);
  const lst=periodos('');lineChart(lst,ch);if(lst.length<2)cg.append(mk('p','mute small','A evolução aparece a partir do segundo período guardado.'));G.append(cg);
  const T=$('htop');T.textContent='';
  const top=st.slice(0,8),max=top.length?top[0].mem||1:1;
  for(const o of top){const r=mk('div','bar'),w=mk('div'),i=mk('i');i.style.width=Math.max(2,o.mem*100/max)+'%';w.append(i);r.append(mk('span',null,o.d),w,mk('span',null,fmt(o.mem)));r.style.cursor='pointer';r.onclick=()=>selectD(o.d);T.append(r)}
  const A=$('hatt');A.textContent='';
  const sem=st.filter(o=>o.lan===0).length;
  const it=(t,v,f)=>{const r=mk('div','att'),b=mk('b',null,v);r.append(b,mk('span',null,t));if(f){const x=mk('button','edit',f[0]);x.type='button';x.onclick=f[1];r.append(x)}A.append(r)};
  it('divergências entre livro e ACMS',fmt(dv),['Abrir revisão',()=>show('rev')]);
  it('igrejas e grupos por rever',fmt(porRever),['Abrir revisão',()=>show('rev')]);
  it('distritos com a revisão por começar',fmt(sem),null);
  it('igrejas e grupos com coordenadas',fmt(comLoc)+' / '+fmt(n),['Coordenadas',()=>show('coord')]);
  if(isAdmin){const p=equipa.filter(x=>x.estado==='pendente').length;it('pedidos de acesso por aprovar',fmt(p),['Equipa',()=>show('eq')])}
}
function renderMap(){
  const st=dStats();
  $('mTot').textContent=fmt(sum(st,o=>o.mem))+' membros';
  if(selD&&!st.some(o=>o.d===selD))selD=null;
  renderHome();paintList();paintPanel(selD);paintIgr();
}
function selectD(d){selD=selD===d?null:d;pgI=1;paintPanel(selD);paintList();paintIgr()}
function paintPanel(d){
  const P=$('mpanel');P.textContent='';
  const st=dStats(),o=d&&st.find(x=>x.d===d);
  const g=mk('div','mst');
  P.hidden=!o;
  if(!o)return;
  if(0){
    P.append(mk('h3',null,'Toda a Missão'),mk('p','mute','Escolha um distrito na lista para ver só as suas igrejas.'));
    for(const [n,v] of [['Membros no ACMS',sum(st,x=>x.mem)],['Distritos',st.length],['Igrejas',sum(st,x=>x.ig)],['Grupos',sum(st,x=>x.gr)],['Revisão lançada',Math.round(sum(st,x=>x.lan)*100/Math.max(1,sum(st,x=>x.tot)))+'%']]){const c=mk('div');c.append(mk('b',null,typeof v==='number'?fmt(v):v),mk('span',null,n));g.append(c)}
    P.append(g);return;
  }
  P.append(mk('h3',null,o.d),mk('p','mute',pastorTxt(o.d)));
  for(const [n,v] of [['Membros no ACMS',fmt(o.mem)],['Igrejas',fmt(o.ig)],['Grupos',fmt(o.gr)],['Revisão lançada',fmt(o.lan)+' de '+fmt(o.tot)],['Divergências',fmt(o.div)],['Variação',o.v===null?'—':(o.v>0?'+':'')+fmt(o.v)]]){const c=mk('div');c.append(mk('b',null,v),mk('span',null,n));g.append(c)}
  P.append(g);
  const a=mk('div','acts2 noprint');
  const bt=(t,f,cl)=>{const b=mk('button','btn '+(cl||''),t);b.type='button';b.onclick=f;a.append(b)};
  bt('Abrir revisão',()=>{$('rd').value=d;renderRev();show('rev')});
  bt('Membros',()=>{$('md').value=d;show('mem')},'sec');
  bt('Ver todos os distritos',()=>selectD(d),'sec');
  P.append(a);
}
function paintList(){
  const L=$('dlist');L.textContent='';
  const st=dStats(),max=Math.max(1,...st.map(o=>o.mem));
  const n=Math.max(1,Math.ceil(st.length/PD));if(pgD>n)pgD=n;
  for(const o of st.slice((pgD-1)*PD,pgD*PD)){
    const r=mk('div','mrow2'+(o.d===selD?' on':''));r.tabIndex=0;r.onclick=()=>selectD(o.d);r.onkeydown=e=>{if(e.key==='Enter')selectD(o.d)};
    const dot=mk('span','dot');dot.style.background=corDe(o);
    const pb=mk('div','pb'),i=mk('i');i.style.width=Math.max(2,o.mem*100/max)+'%';pb.append(i);
    r.append(dot,mk('span',null,o.d),pb,mk('span','num',fmt(o.mem)),mk('span','mute',o.ig+' ig. · '+o.gr+' gr.'));
    L.append(r);
  }
  pager($('mpg'),st.length,pgD,PD,p=>{pgD=p;paintList()});
  $('mdc').textContent=fmt(st.length)+' distritos';
}
function paintIgr(){
  const q=$('hq').value.trim().toLowerCase();
  const L=data.filter(r=>(!selD||r.distrito===selD)&&(!q||r.nome.toLowerCase().includes(q)));
  const n=Math.max(1,Math.ceil(L.length/PI));if(pgI>n)pgI=n;
  $('hti').textContent='Igrejas e grupos'+(selD?' · '+selD:'');
  $('hic').textContent=fmt(L.length)+' resultados';
  const box=$('hlist');box.textContent='';
  for(const r of L.slice((pgI-1)*PI,pgI*PI)){
    const row=mk('div','hrow'),nm=mk('div');nm.append(r.nome);nm.append(mk('small',null,r.distrito));
    const est=r.livro===null?['Por rever','b']:r.livro===r.acms?['Certo','a']:['Diverge','x'];
    row.append(nm,mk('span','mute',r.org?'Igreja':'Grupo'),mk('span','num',fmt(r.acms)),mk('span','num',r.livro===null?'—':fmt(r.livro)),mk('span','pill '+est[1],est[0]));
    box.append(row);
  }
  pager($('hpg'),L.length,pgI,PI,p=>{pgI=p;paintIgr()});
}

/* ---------- Palavras-passe ---------- */
let senhaAlvo=null;
function openSenha(email){
  senhaAlvo=email||null;$('smsg').textContent='';$('s1').value='';$('s2').value='';
  $('stit').textContent=email?'Nova palavra-passe para esta conta':'Mudar palavra-passe';
  $('semail').textContent=email||meEmail;
  $('sadm').hidden=!email;$('sl2').hidden=!!email;$('s1').type=email?'text':'password';
  $('sok').textContent='Guardar';$('sok').disabled=false;$('dsen').showModal();$('s1').focus();
}
function gerarSenha(){
  const A='abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=new Uint32Array(10);crypto.getRandomValues(b);
  $('s1').value=[...b].map(x=>A[x%A.length]).join('');
}
async function guardarSenha(e){
  e.preventDefault();const p=$('s1').value;
  if($('sok').textContent==='Fechar'){$('dsen').close();return}
  if(p.length<8){$('smsg').textContent='A palavra-passe precisa de pelo menos 8 caracteres.';return}
  $('sok').disabled=true;$('smsg').textContent='Aguarde…';
  if(senhaAlvo){
    const r=await db.rpc('redefinir_senha',{p_email:senhaAlvo,p_senha:p});$('sok').disabled=false;
    if(r.error){$('smsg').textContent=/Conta n/.test(r.error.message)?'Esta conta não existe.':'Não foi possível guardar. Verifique se correu o ficheiro novidades.sql no Supabase.';return}
    $('smsg').style.color='var(--ok)';$('smsg').textContent='Feito. A nova palavra-passe é: '+p+' — entregue-a em privado.';$('sok').textContent='Fechar';
  }else{
    if(p!==$('s2').value){$('sok').disabled=false;$('smsg').textContent='As duas palavras-passe não são iguais.';return}
    const r=await db.auth.updateUser({password:p});$('sok').disabled=false;
    if(r.error){$('smsg').textContent=erroEntrada(r.error,true);return}
    $('smsg').style.color='var(--ok)';$('smsg').textContent='Palavra-passe alterada.';$('sok').textContent='Fechar';
  }
}

/* ---------- Ligar a outras páginas ---------- */
const FALTA=m=>!m.data_nascimento||!m.data_batismo||!m.genero||!m.estado_civil||!m.pai||!m.mae||!m.local_nascimento;
function abrirMembros(distrito,igrejaId,incompletas,procura){
  show('mem');$('md').value=distrito;renderMemSel();
  $('mi').value=igrejaId;$('minc').checked=!!incompletas;$('mq').value=procura||'';loadMem();
}

/* ---------- Qualidade dos dados ---------- */
function renderQualSel(){fillSel('qd',sede?'Todos os distritos':'');loadQual()}
async function loadQual(){
  const d=$('qd').value||null;$('qmsg').textContent='A analisar…';
  const [f,r]=await Promise.all([db.rpc('fichas_em_falta',{p_distrito:d}),db.rpc('repetidos',{p_distrito:d})]);
  if(f.error||r.error){$('qmsg').textContent='Não foi possível analisar. Verifique se correu o ficheiro novidades.sql no Supabase.';return}
  $('qmsg').textContent='';paintFich(f.data);paintRep(r.data);
}
function paintFich(rows){
  const L=$('qfich');L.textContent='';
  if(!rows.length){L.append(mk('p','mute','Ainda não há nomes registados neste âmbito.'));return}
  const tot=sum(rows,r=>+r.total),ok=sum(rows,r=>+r.completas);
  L.append(mk('p',null,fmt(ok)+' de '+fmt(tot)+' fichas completas ('+Math.round(ok*100/tot)+'%).'));
  const h=mk('div','qrow h');for(const t of ['Igreja ou grupo','Total','Completas','Sem baptismo','Sem pai','Sem mãe',''])h.append(mk('span',null,t));L.append(h);
  for(const r of rows){
    const row=mk('div','qrow');
    row.append(mk('span',null,r.igreja+(sede&&!$('qd').value?' · '+r.distrito:'')),mk('span','num',fmt(+r.total)),mk('span','num',Math.round(r.completas*100/r.total)+'%'),
      mk('span','num',fmt(+r.sem_batismo)),mk('span','num',fmt(+r.sem_pai)),mk('span','num',fmt(+r.sem_mae)));
    const b=mk('button','edit','Ver');b.type='button';b.title='Abrir só as fichas incompletas';b.onclick=()=>abrirMembros(r.distrito,r.igreja_id,true);row.append(b);L.append(row);
  }
}
function paintRep(rows){
  const L=$('qrep');L.textContent='';
  if(!rows.length){L.append(mk('p','mute','Nenhum nome repetido encontrado.'));return}
  const g=new Map();for(const r of rows){if(!g.has(r.chave))g.set(r.chave,[]);g.get(r.chave).push(r)}
  L.append(mk('p',null,(g.size===1?'1 nome aparece':fmt(g.size)+' nomes aparecem')+' mais de uma vez.'+(rows.length>=2000?' (A lista foi cortada nos primeiros 2000.)':'')));
  for(const list of g.values()){
    const box=mk('div','qgrp');
    for(const r of list){
      const row=mk('div','qr');const n=mk('div');n.append(r.nome);
      n.append(mk('small',null,[r.igreja+' · '+r.distrito,r.pai?'Pai: '+r.pai:'',r.mae?'Mãe: '+r.mae:''].filter(Boolean).join(' · ')));
      const b=mk('button','edit','Abrir');b.type='button';b.onclick=()=>abrirMembros(r.distrito,r.igreja_id,false,r.nome);
      row.append(mk('div','pill '+(r.forca==='Provável'?'b':'a'),r.forca),n,mk('div',r.estado==='Activo'?'':'bad',r.estado),b);box.append(row);
    }
    L.append(box);
  }
}

/* ---------- Relatório oficial do distrito ---------- */
let relTok=0;
function renderRelSel(){fillSel('rpd',sede?'Todos os distritos (Missão)':'');renderRel()}
async function renderRel(){
  const tok=++relTok,d=$('rpd').value,set=data.filter(r=>!d||r.distrito===d),B=$('rpbody');
  const est=await db.rpc('membros_por_estado',{p_distrito:d||null});
  if(tok!==relTok)return;
  B.textContent='';
  const rh=mk('div','rh'),im=mk('img');im.src='logo.png';im.alt='';const t=mk('div');
  t.append(mk('h2',null,'Relatório de Revisão Redentiva de Membros'),mk('p',null,'Igreja Adventista do Sétimo Dia · Missão Leste de Angola · '+(d?'Distrito '+d:'Todos os distritos')));
  rh.append(im,t);B.append(rh);
  const agora=new Date();
  B.append(mk('p','mute small',(d?pastorTxt(d)+' · ':'')+'Emitido em '+agora.toLocaleDateString('pt-PT')+' às '+agora.toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'})+' · Dados do ACMS: 12-2026'));
  const lan=set.filter(r=>r.livro!==null),div=lan.filter(r=>r.livro!==r.acms);
  const kp=mk('div','kp');
  for(const [n,v] of [['Igrejas organizadas',fmt(set.filter(r=>r.org).length)],['Grupos',fmt(set.filter(r=>!r.org).length)],['Membros no ACMS',fmt(sum(set,r=>r.acms))],
    ['Membros no livro (lançados)',fmt(sum(lan,r=>r.livro))],['Revisão lançada',fmt(lan.length)+' de '+fmt(set.length)],['Divergências',fmt(div.length)],
    ['Diferença ACMS − Livro',fmt(sum(lan,r=>r.acms-r.livro))],['Conferidas',fmt(lan.length-div.length)]]){
    const c=mk('div');c.append(mk('b',null,v),mk('span',null,n));kp.append(c)}
  B.append(kp);
  const tab=(cab,linhas)=>{
    const tb=mk('table'),h=mk('tr');cab.forEach(([x,num])=>h.append(mk('th',num?'n':'',x)));tb.append(h);
    for(const l of linhas){const tr=mk('tr');l.forEach((x,i)=>tr.append(mk('td',cab[i][1]?'n':'',String(x))));tb.append(tr)}
    return tb};
  if(d){
    B.append(mk('h3',null,'Igrejas e grupos'));
    B.append(tab([['Igreja ou grupo'],['Tipo'],['ACMS',1],['Livro',1],['Diferença',1],['Situação']],
      set.map(r=>[r.nome,r.org?'Igreja':'Grupo',fmt(r.acms),r.livro===null?'—':fmt(r.livro),r.livro===null?'—':fmt(r.acms-r.livro),r.livro===null?'Por lançar':r.livro===r.acms?'Conferido':'Divergência'])));
  }else{
    B.append(mk('h3',null,'Resumo por distrito'));
    B.append(tab([['Distrito'],['Pastor'],['Igrejas',1],['Grupos',1],['ACMS',1],['Livro (lançadas)',1],['Lançadas',1],['Divergências',1]],
      dStats().sort((a,b)=>a.d.localeCompare(b.d)).map(o=>{const s=data.filter(r=>r.distrito===o.d&&r.livro!==null);return[o.d,pastores[o.d]||'—',fmt(o.ig),fmt(o.gr),fmt(o.mem),fmt(sum(s,r=>r.livro)),fmt(o.lan)+'/'+fmt(o.tot),fmt(o.div)]})));
  }
  B.append(mk('h3',null,'Nomes registados na lista de membros'));
  if(est.error||!est.data.length)B.append(mk('p','mute','Ainda não há nomes registados'+(est.error?' (ou falta correr o ficheiro novidades.sql).':'.')));
  else B.append(tab([['Estado'],['Nomes',1]],[...est.data.map(x=>[x.estado,fmt(+x.total)]),['Total',fmt(sum(est.data,x=>+x.total))]]));
  const sig=mk('div','sig');for(const x of ['Pastor do distrito','Presidente da comissão de revisão','Secretário da comissão','Data e carimbo'])sig.append(mk('div',null,x));
  B.append(sig);
}

/* ---------- Registo de alterações (administrador) ---------- */
let audUlt=null;
const CAMPO={livro:'Livro',acms:'ACMS',nome:'Nome',estado:'Estado',genero:'Género',estado_civil:'Estado civil',data_nascimento:'Data de nascimento',data_batismo:'Data de baptismo',voto:'Voto',pastor_oficiante:'Pastor oficiante',pai:'Pai',mae:'Mãe',local_nascimento:'Lugar de nascimento',telefone:'Telefone',email:'E-mail',endereco:'Endereço',pastor:'Pastor',lat:'Latitude',lng:'Longitude',organizada:'Organizada',distrito:'Distrito'};
const vv=v=>v===null||v===undefined||v===''?'—':String(v);
function descrever(x){
  const ig=x.tabela==='igrejas'?((data.find(r=>r.id===x.registo)||{}).nome||x.registo):'';
  if(x.operacao==='UPDATE'){
    const ks=Object.keys(x.depois||{}).filter(k=>k!=='ordem');
    return[x.tabela==='igrejas'?ig:x.tabela==='distritos'?'Distrito '+x.registo:'Membro',ks.map(k=>(CAMPO[k]||k)+': '+vv(x.antes&&x.antes[k])+' → '+vv(x.depois[k])).join(' · ')];
  }
  const r=x.operacao==='INSERT'?x.depois:x.antes,v=x.operacao==='INSERT'?'Novo':'Removido';
  if(x.tabela==='membros')return[v+' membro',(r&&r.nome)||''];
  if(x.tabela==='igrejas')return[v==='Novo'?'Nova igreja ou grupo':'Igreja ou grupo removido',(r&&r.nome)||''];
  return[v==='Novo'?'Distrito criado':'Distrito removido',x.registo||''];
}
async function loadAud(reset){
  if(!isAdmin)return;
  if(reset){audUlt=null;$('alist').textContent='';fillSel('ad','Todos os distritos')}
  const r=await db.rpc('alteracoes',{p_distrito:$('ad').value||null,p_antes:audUlt,p_limite:100});
  if(r.error){say('Não foi possível carregar o registo. Verifique se correu o ficheiro novidades.sql no Supabase.');return}
  if(reset&&!r.data.length)$('alist').append(mk('p','mute','Ainda não há alterações registadas.'));
  for(const x of r.data){
    const [t,d]=descrever(x),row=mk('div','arow'),a=mk('div');
    a.append(new Date(x.quando).toLocaleString('pt-PT',{dateStyle:'short',timeStyle:'short'}),mk('small',null,x.quem||'sistema'));
    const b=mk('div');b.append(t,mk('small',null,x.distrito||''));
    row.append(a,b,mk('div',null,d));$('alist').append(row);audUlt=x.id;
  }
  $('amais').hidden=r.data.length<100;
}

/* ---------- Importar membros de um ficheiro ---------- */
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const IMP=[
  ['nome','Nome completo *',['nome','nome completo','name','membro','nomes']],
  ['igreja','Igreja ou grupo (opcional)',['igreja','grupo','igreja ou grupo','congregacao','local de culto']],
  ['genero','Género',['genero','sexo']],
  ['estado_civil','Estado civil',['estado civil','estadocivil']],
  ['data_nascimento','Data de nascimento',['data de nascimento','nascimento','data nascimento','data de nasc','nasc','aniversario','aniversário']],
  ['data_batismo','Data de baptismo',['data de baptismo','data de batismo','baptismo','batismo','data batismo','data baptismo']],
  ['pastor_oficiante','Pastor oficiante',['pastor oficiante','oficiante','pastor']],
  ['voto','Voto',['voto']],
  ['pai','Nome do pai',['pai','nome do pai','nome pai']],
  ['mae','Nome da mãe',['mae','nome da mae','nome mae']],
  ['local_nascimento','Lugar de nascimento',['lugar de nascimento','naturalidade','local de nascimento','natural de']],
  ['telefone','Telefone',['telefone','telemovel','contacto','telf','tel','celular']],
  ['email','E-mail',['email','e-mail','correio']],
  ['endereco','Endereço',['endereco','morada','residencia']],
  ['estado','Estado na igreja',['estado','situacao','estado na igreja']]
];
const LIM={nome:120,voto:200,pastor_oficiante:120,pai:120,mae:120,local_nascimento:120,telefone:30,email:120,endereco:250};
let imp=null,impStop=false;
function openImport(){
  imp={wb:null,cols:[],rows:[],prontos:null};impStop=false;
  $('ifile').value='';$('ifolha').hidden=true;$('imap').hidden=true;$('iprev').hidden=true;$('icheck').hidden=true;$('iok').hidden=true;$('imsg').textContent='';$('imsg').style.color='';
  $('dimp').showModal();
}
async function lerFicheiro(){
  const f=$('ifile').files[0];if(!f)return;
  if(!window.XLSX){$('imsg').textContent='Não foi possível preparar a leitura de ficheiros (precisa de internet).';return}
  $('imsg').textContent='A ler o ficheiro…';
  try{
    const buf=await f.arrayBuffer();let wb;
    if(/\.csv$/i.test(f.name)){
      let txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){txt=new TextDecoder('windows-1252').decode(buf)}
      const l1=txt.split(/\r?\n/)[0]||'';
      wb=XLSX.read(txt,{type:'string',FS:(l1.split(';').length>l1.split(',').length)?';':','});
    }else wb=XLSX.read(buf,{type:'array'});
    imp.wb=wb;const s=$('isheet');s.length=0;wb.SheetNames.forEach(n=>s.add(new Option(n,n)));
    $('ifolha').hidden=wb.SheetNames.length<2;$('imsg').textContent='';escolherFolha();
  }catch(e){$('imsg').textContent='Não foi possível ler este ficheiro. Confirme que é um Excel (.xlsx) ou CSV.'}
}
function escolherFolha(){
  const ws=imp.wb.Sheets[$('isheet').value];
  const all=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:''}).filter(r=>r.some(c=>String(c).trim()!==''));
  if(all.length<2){$('imsg').textContent='O ficheiro não tem linhas de dados.';$('imap').hidden=true;return}
  imp.cols=all[0].map((c,i)=>String(c).trim()||'Coluna '+(i+1));imp.rows=all.slice(1);imp.prontos=null;
  const M=$('imap');M.textContent='';M.className='imap';M.hidden=false;
  const usados=new Set();
  for(const [k,lab,syn] of IMP){
    const l=mk('label',null,lab),s=mk('select');s.id='im_'+k;s.add(new Option('— não usar —',-1));
    imp.cols.forEach((c,i)=>s.add(new Option(c,i)));
    const g=imp.cols.findIndex((c,i)=>!usados.has(i)&&syn.includes(norm(c)));
    if(g>=0){s.value=g;usados.add(g)}
    s.onchange=()=>{imp.prontos=null;$('iprev').hidden=true;$('iok').hidden=true;mostrarDestino()};
    l.append(s);M.append(l);
  }
  const d=mk('p','mute small');d.id='idest';M.append(d);
  $('icheck').hidden=false;$('iprev').hidden=true;$('iok').hidden=true;mostrarDestino();
}
const col=k=>+$('im_'+k).value;
function mostrarDestino(){
  const ci=curIgreja(),d=$('md').value;
  $('idest').textContent=col('igreja')>=0?'Cada linha vai para a igreja ou grupo indicado na coluna, dentro do distrito '+d+'.':'Todos os nomes vão para: '+(ci?ci.nome+' ('+d+')':'(escolha primeiro uma igreja na lista de membros)')+'.';
}
function dataISO(v){
  if(v===''||v==null)return null;
  let y,m,d;
  if(typeof v==='number'){const t=new Date(Math.round((v-25569)*864e5));y=t.getUTCFullYear();m=t.getUTCMonth()+1;d=t.getUTCDate()}
  else{
    const s=String(v).trim();let x;
    if(x=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)){y=+x[1];m=+x[2];d=+x[3]}
    else if(x=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/)){d=+x[1];m=+x[2];y=+x[3]}
    else return undefined;
  }
  const t=new Date(Date.UTC(y,m-1,d));
  if(t.getUTCFullYear()!==y||t.getUTCMonth()!==m-1||t.getUTCDate()!==d||y<1900||t>new Date())return undefined;
  return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
}
function normGenero(v){const s=norm(v);if(!s)return null;if(/^(m|masc|masculino|homem|h)$/.test(s))return'Masculino';if(/^(f|fem|feminino|mulher)$/.test(s))return'Feminino';return undefined}
function normCivil(v){
  const s=norm(v);if(!s)return null;
  if(/^solteir/.test(s))return'Solteiro(a)';if(/^casad/.test(s))return'Casado(a)';if(/uniao|amigad|concubin/.test(s))return'União de facto';
  if(/^viuv/.test(s))return'Viúvo(a)';if(/^divorc|^separad/.test(s))return'Divorciado(a)';return undefined;
}
function normEstado(v){
  const s=norm(v);if(!s)return'Activo';
  if(/^activ|^ativ/.test(s))return'Activo';if(/^transf/.test(s))return'Transferido';if(/^falec|^morr/.test(s))return'Falecido';if(/paradeiro|desconhec|desaparec/.test(s))return'Paradeiro desconhecido';return undefined;
}
async function existentes(ids){
  const out=new Map(ids.map(i=>[i,new Set()]));
  for(let i=0;i<ids.length;i+=25){
    const part=ids.slice(i,i+25);let a=0;
    for(;;){
      const r=await db.from('membros').select('igreja_id,nome,pai,mae').in('igreja_id',part).order('id').range(a,a+999);
      if(r.error)throw r.error;
      r.data.forEach(x=>out.get(x.igreja_id).add(norm(x.nome)+'|'+norm(x.pai)+'|'+norm(x.mae)));
      if(r.data.length<1000)break;a+=1000;
    }
  }
  return out;
}
async function prevImport(){
  if(col('nome')<0){$('imsg').textContent='Escolha a coluna do nome.';return}
  const multi=col('igreja')>=0,ci=curIgreja(),dist=$('md').value;
  if(!multi&&!ci){$('imsg').textContent='Escolha primeiro a igreja ou grupo na lista de membros, ou indique a coluna da igreja.';return}
  $('imsg').style.color='';$('imsg').textContent='A verificar…';$('icheck').disabled=true;
  const igs=new Map(data.filter(r=>r.distrito===dist).map(r=>[norm(r.nome),r]));
  const prob=[],st={vazias:0,semIgreja:0,dup:0,dataMa:0,genNao:0,civNao:0,estNao:0,cortados:0};
  const cand=[];
  imp.rows.forEach((row,n)=>{
    const linha=n+2,g=k=>col(k)>=0?row[col(k)]:'';
    const nome=limpa(String(g('nome')));
    if(!nome){st.vazias++;return}
    let ig=ci;
    if(multi){ig=igs.get(norm(g('igreja')))||igs.get(norm(String(g('igreja')).replace(/\(grupo\)/i,'')));if(!ig){st.semIgreja++;if(prob.length<12)prob.push('Linha '+linha+': igreja «'+g('igreja')+'» não encontrada no distrito');return}}
    const o={igreja_id:ig.id,nome:nome.slice(0,120)};if(nome.length>120)st.cortados++;
    const dt=dataISO(g('data_batismo'));if(dt===undefined){st.dataMa++;if(prob.length<12)prob.push('Linha '+linha+': data de baptismo inválida, ignorada');o.data_batismo=null}else o.data_batismo=dt;
    const dn=dataISO(g('data_nascimento'));if(dn===undefined||(dn&&(dn<'1900-01-01'||dn>new Date().toISOString().slice(0,10)))){st.dataMa++;if(prob.length<12)prob.push('Linha '+linha+': data de nascimento inválida, ignorada');o.data_nascimento=null}else o.data_nascimento=dn;
    const ge=normGenero(g('genero'));if(ge===undefined){st.genNao++;o.genero=null}else o.genero=ge;
    const cv=normCivil(g('estado_civil'));if(cv===undefined){st.civNao++;o.estado_civil=null}else o.estado_civil=cv;
    const es=normEstado(g('estado'));if(es===undefined){st.estNao++;o.estado='Activo'}else o.estado=es;
    for(const k of ['pastor_oficiante','voto','pai','mae','local_nascimento','telefone','email','endereco']){
      let v=limpa(String(g(k)==null?'':g(k)));if(v.length>LIM[k]){v=v.slice(0,LIM[k]);st.cortados++}o[k]=v||null}
    cand.push(o);
  });
  let ex;try{ex=await existentes([...new Set(cand.map(o=>o.igreja_id))])}catch(e){$('icheck').disabled=false;$('imsg').textContent='Não foi possível verificar os nomes já registados. Tente de novo.';return}
  const prontos=[];
  for(const o of cand){
    const k=norm(o.nome)+'|'+norm(o.pai)+'|'+norm(o.mae),S=ex.get(o.igreja_id);
    if(S.has(k)){st.dup++;continue}S.add(k);prontos.push(o);
  }
  imp.prontos=prontos;$('icheck').disabled=false;$('imsg').textContent='';
  const P=$('iprev');P.textContent='';P.className='iprev';P.hidden=false;
  P.append(mk('p',null,fmt(prontos.length)+' membros prontos a importar.'));
  const av=[];
  if(st.dup)av.push(fmt(st.dup)+' já existem (mesmo nome, pai e mãe) e serão ignorados');
  if(st.semIgreja)av.push(fmt(st.semIgreja)+' sem igreja correspondente (ignorados)');
  if(st.vazias)av.push(fmt(st.vazias)+' linhas sem nome (ignoradas)');
  if(st.dataMa)av.push(fmt(st.dataMa)+' datas de baptismo inválidas (ficam em branco)');
  if(st.genNao)av.push(fmt(st.genNao)+' géneros não reconhecidos (ficam em branco)');
  if(st.civNao)av.push(fmt(st.civNao)+' estados civis não reconhecidos (ficam em branco)');
  if(st.estNao)av.push(fmt(st.estNao)+' estados não reconhecidos (ficam «Activo»)');
  if(st.cortados)av.push(fmt(st.cortados)+' textos demasiado longos foram cortados');
  if(av.length){const u=mk('ul');av.forEach(x=>u.append(mk('li',null,x)));P.append(u)}
  if(prob.length){const u=mk('ul','mute small');prob.forEach(x=>u.append(mk('li',null,x)));P.append(u)}
  if(prontos.length){
    const tb=mk('table'),h=mk('tr');['Nome','Género','Baptismo','Pai','Mãe','Telefone'].forEach(x=>h.append(mk('th',null,x)));tb.append(h);
    for(const o of prontos.slice(0,6)){const tr=mk('tr');[o.nome,o.genero||'',o.data_batismo||'',o.pai||'',o.mae||'',o.telefone||''].forEach(x=>tr.append(mk('td',null,x)));tb.append(tr)}
    P.append(tb);
  }
  $('iok').textContent='Importar '+fmt(prontos.length);$('iok').hidden=!prontos.length;$('iok').disabled=false;
}
async function correrImport(){
  const L=imp.prontos;if(!L||!L.length)return;
  $('iok').disabled=true;$('icheck').disabled=true;impStop=false;
  const P=$('iprev'),bar=mk('div','ibar'),bi=mk('i');bar.append(bi);P.append(bar);
  let feitos=0;
  for(let i=0;i<L.length;i+=500){
    if(impStop)break;
    const r=await db.from('membros').insert(L.slice(i,i+500));
    if(r.error){$('imsg').textContent='Parou depois de gravar '+fmt(feitos)+' membros. Não foi possível gravar o resto. Se voltar a importar, os que já entraram serão ignorados.';$('imsg').style.color='';$('icheck').disabled=false;loadMem();return}
    feitos+=Math.min(500,L.length-i);bi.style.width=Math.round(feitos*100/L.length)+'%';$('imsg').textContent='A gravar… '+fmt(feitos)+' de '+fmt(L.length);
  }
  imp.prontos=null;$('iok').hidden=true;$('icheck').disabled=false;$('imsg').style.color='var(--ok)';
  $('imsg').textContent=impStop?'Parado. Foram gravados '+fmt(feitos)+' membros.':'Concluído: '+fmt(feitos)+' membros importados.';
  loadMem();
}


/* ---------- Actualizar ACMS (administrador) ---------- */
let acmsLido=null,pdfLib=null;
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
function loadPdfJs(){
  if(pdfLib)return pdfLib;
  pdfLib=new Promise((res,rej)=>{
    const sc=document.createElement('script');sc.src=PDFJS+'pdf.min.js';
    sc.onload=async()=>{
      try{
        const w=await (await fetch(PDFJS+'pdf.worker.min.js')).text();
        window.pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([w],{type:'text/javascript'}));
        res(window.pdfjsLib);
      }catch(e){rej(e)}
    };
    sc.onerror=()=>{pdfLib=null;rej(new Error('pdfjs'))};document.head.append(sc);
  });
  return pdfLib;
}
const numPT=s=>parseInt(String(s).replace(/\./g,''),10);
async function lerAcmsPdf(buf){
  const lib=await loadPdfJs();
  const doc=await lib.getDocument({data:new Uint8Array(buf)}).promise;
  const L=[],av=[],pastores={};let periodo=null,dist=null,sub=0,conf=null;
  let X={agr:26,ig:198,tipo:353,cid:414,mem:541};
  for(let p=1;p<=doc.numPages;p++){
    const tc=await (await doc.getPage(p)).getTextContent();
    const it=tc.items.filter(i=>i.str.trim()!=='').map(i=>({s:i.str.trim(),x:i.transform[4],y:i.transform[5]}));
    const pm=it.map(i=>i.s).join(' ').match(/Per[ií]odo:\s*(\d{1,2})-(\d{4})/);
    if(pm&&!periodo)periodo=pm[2]+'-'+pm[1].padStart(2,'0')+'-01';
    const h=it.find(i=>i.s==='Agrupamento');
    let ytop=Infinity;
    if(h){
      ytop=h.y;const pick=n=>{const f=it.find(i=>i.s===n&&Math.abs(i.y-h.y)<3);return f?f.x:null};
      X={agr:h.x,ig:pick('Igreja')??X.ig,tipo:pick('Tipo')??X.tipo,cid:pick('Cidade')??X.cid,mem:pick('Membros')??X.mem};
    }
    const rows=[];
    for(const i of it.filter(i=>i.y<ytop-3).sort((a,b)=>b.y-a.y)){
      const r=rows[rows.length-1];
      if(r&&Math.abs(r.y-i.y)<=3)r.it.push(i);else rows.push({y:i.y,it:[i]});
    }
    for(const r of rows){
      r.it.sort((a,b)=>a.x-b.x);
      const txt=r.it.map(i=>i.s).join(' ');
      if(/P[áa]gina\s+\d+\s+de/.test(txt))continue;
      const tot=txt.match(/Total\s+Igreja:\s*([\d.]+).*?Grupo:\s*([\d.]+).*?Membros\s+([\d.]+)/);
      if(tot){conf={igrejas:numPT(tot[1]),grupos:numPT(tot[2]),membros:numPT(tot[3])};continue}
      const isNum=i=>/^[\d.]+$/.test(i.s)&&i.x>=X.mem-30;
      const num=r.it.find(isNum);
      const agr=r.it.filter(i=>i.x<X.ig-12&&!isNum(i));
      const dtxt=agr.filter(i=>i.x<X.agr+12).map(i=>i.s).join(' ');
      const ptxt=agr.filter(i=>i.x>=X.agr+12).map(i=>i.s).join(' ');
      const ig=r.it.filter(i=>i.x>=X.ig-12&&i.x<X.tipo-8&&!isNum(i));
      const tipo=r.it.find(i=>i.x>=X.tipo-8&&i.x<X.cid-8&&!isNum(i));
      if(dtxt){if(dtxt!==dist)sub=0;dist=dtxt}
      if(ptxt&&dist)pastores[dist]=((pastores[dist]||'')+' '+ptxt).trim();
      if(tipo&&ig.length&&num){
        L.push({distrito:dist,nome:ig.map(i=>i.s).join(' '),tipo:tipo.s,membros:numPT(num.s)});sub+=numPT(num.s);
      }else if(num&&!tipo&&!ig.length){
        if(sub!==numPT(num.s))av.push('O subtotal de '+dist+' no ficheiro ('+num.s+') não bate com a soma das linhas ('+fmt(sub)+').');
        sub=0;
      }else if(ig.length||tipo){av.push('Linha não reconhecida: '+txt.slice(0,80))}
    }
  }
  return{periodo,linhas:L,conf,avisos:av,pastores};
}
function lerAcmsExcel(buf,nome){
  let wb;
  if(/\.csv$/i.test(nome)){
    let txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){txt=new TextDecoder('windows-1252').decode(buf)}
    const l1=txt.split(/\r?\n/)[0]||'';wb=XLSX.read(txt,{type:'string',FS:(l1.split(';').length>l1.split(',').length)?';':','});
  }else wb=XLSX.read(buf,{type:'array'});
  const all=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''}).filter(r=>r.some(c=>String(c).trim()!==''));
  const hi=all.findIndex(r=>r.some(c=>/^membros$|^n[uú]mero de membros$|^total$/.test(norm(c)))&&r.some(c=>/^(igreja|nome|igreja ou grupo)$/.test(norm(c))));
  if(hi<0)throw new Error('cabecalho');
  const H=all[hi].map(norm),f=(...n)=>H.findIndex(x=>n.includes(x));
  const cd=f('distrito','agrupamento'),ci=f('igreja','nome','igreja ou grupo'),ct=f('tipo'),cm=f('membros','numero de membros','total');
  if(ci<0||cm<0)throw new Error('cabecalho');
  const L=[];let dist=null;
  for(const r of all.slice(hi+1)){
    if(cd>=0&&String(r[cd]).trim())dist=String(r[cd]).trim();
    const n=String(r[ci]).trim(),m=r[cm];
    if(!n||m===''||isNaN(numPT(m)))continue;
    if(!dist)continue;
    L.push({distrito:dist,nome:n,tipo:ct>=0?String(r[ct]).trim():'',membros:numPT(m)});
  }
  return{periodo:null,linhas:L,conf:null,avisos:[],pastores:{}};
}
function casarAcms(linhas){
  const por=new Map(),porNome=new Map();
  for(const r of data){
    const k=norm(r.distrito)+'|'+norm(r.nome);if(!por.has(k))por.set(k,[]);por.get(k).push(r);
    const n=norm(r.nome);if(!porNome.has(n))porNome.set(n,[]);porNome.get(n).push(r);
  }
  const usados=new Set(),out=[];
  for(const l of linhas){
    const org=/^igreja/i.test(l.tipo)?true:/^grupo/i.test(l.tipo)?false:null;
    let ig=(por.get(norm(l.distrito)+'|'+norm(l.nome))||[]).find(x=>!usados.has(x.id)),movida=false;
    if(!ig){const c=(porNome.get(norm(l.nome))||[]).filter(x=>!usados.has(x.id));if(c.length===1){ig=c[0];movida=true}}
    if(ig)usados.add(ig.id);
    out.push({l,ig,org:org===null?(ig?ig.org:true):org,movida});
  }
  return{out,ausentes:data.filter(r=>!usados.has(r.id))};
}
function pvAcms(){
  const A=acmsLido,box=$('aprev');box.textContent='';$('aok').hidden=true;
  if(!A.linhas.length){$('amsg2').textContent='Não encontrei nenhuma igreja neste ficheiro. Confirme que é o relatório «Total de Membros por Igreja» do ACMS.';return}
  const {out,ausentes}=casarAcms(A.linhas);A.casado=out;A.ausentes=ausentes;
  const tot=sum(A.linhas,l=>l.membros),nI=out.filter(o=>o.org).length;
  const novas=out.filter(o=>!o.ig),mov=out.filter(o=>o.ig&&o.movida),alt=out.filter(o=>o.ig&&o.ig.acms!==o.l.membros),igual=out.length-novas.length-alt.length;
  const antes=sum(data,r=>r.acms);
  box.append(mk('p',null,'Ficheiro lido: '+fmt(A.linhas.length)+' linhas ('+fmt(nI)+' igrejas e '+fmt(out.length-nI)+' grupos), total de '+fmt(tot)+' membros.'));
  if(A.conf){
    const ok=A.conf.membros===tot&&A.conf.igrejas+A.conf.grupos===A.linhas.length;
    const p=mk('p',ok?'ok':'bad',ok?'✔ Confere com o total do próprio ficheiro ('+fmt(A.conf.membros)+' membros, '+fmt(A.conf.igrejas+A.conf.grupos)+' linhas).':'⚠ Não confere com o total do ficheiro ('+fmt(A.conf.membros)+' membros, '+fmt(A.conf.igrejas+A.conf.grupos)+' linhas). Confira antes de aplicar.');box.append(p)}
  A.avisos.slice(0,6).forEach(a=>box.append(mk('p','bad small',a)));
  const g=mk('div','mst');
  for(const [n,v] of [['Hoje no site',fmt(antes)],['Novo total',fmt(tot)],['Diferença',(tot-antes>0?'+':'')+fmt(tot-antes)],['Números alterados',fmt(alt.length)],['Sem mudança',fmt(igual)],['Novas',fmt(novas.length)],['Mudaram de distrito',fmt(mov.length)],['Já não aparecem',fmt(ausentes.length)]]){const c=mk('div');c.append(mk('b',null,v),mk('span',null,n));g.append(c)}
  box.append(g);
  const lista=(tit,arr,f)=>{if(!arr.length)return;box.append(mk('h3','dh',tit+' ('+fmt(arr.length)+')'));arr.slice(0,12).forEach(x=>box.append(mk('p','small',f(x))));if(arr.length>12)box.append(mk('p','mute small','… e mais '+fmt(arr.length-12)+'.'))};
  lista('Maiores alterações',alt.sort((a,b)=>Math.abs(b.l.membros-b.ig.acms)-Math.abs(a.l.membros-a.ig.acms)),o=>o.l.distrito+' · '+o.ig.nome+': '+fmt(o.ig.acms)+' → '+fmt(o.l.membros));
  lista('Novas igrejas ou grupos',novas,o=>o.l.distrito+' · '+o.l.nome+' ('+(o.org?'igreja':'grupo')+', '+fmt(o.l.membros)+')');
  lista('Mudaram de distrito',mov,o=>o.ig.nome+': '+o.ig.distrito+' → '+o.l.distrito);
  lista('Já não aparecem no ficheiro',ausentes,r=>r.distrito+' · '+r.nome+' ('+fmt(r.acms)+')');
  if(!$('apm').value){const d=new Date();$('apm').value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
  $('amsg2').textContent='';$('aok').hidden=false;
}
async function lerAcms(){
  const f=$('afile').files[0];if(!f)return;
  $('aprev').textContent='';$('aok').hidden=true;$('amsg2').style.color='';$('amsg2').textContent='A ler o ficheiro…';
  try{
    const buf=await f.arrayBuffer();
    acmsLido=/\.pdf$/i.test(f.name)?await lerAcmsPdf(buf):lerAcmsExcel(buf,f.name);
    if(acmsLido.periodo)$('apm').value=acmsLido.periodo.slice(0,7);
    pvAcms();
  }catch(e){
    $('amsg2').textContent=/cabecalho/.test(e.message)?'Não encontrei as colunas «Igreja» e «Membros» neste ficheiro.':'Não foi possível ler este ficheiro. Confirme que é o relatório do ACMS (PDF) ou um Excel com as colunas Distrito, Igreja, Tipo e Membros.';
  }
}
async function aplicarAcms(){
  const A=acmsLido;if(!A||!A.casado)return;
  const m=$('apm').value;if(!m){$('amsg2').textContent='Escolha o mês a que os números dizem respeito.';return}
  const per=m+'-01',ult=hist.reduce((a,x)=>x.periodo>a?x.periodo:a,'');
  if(ult&&per<ult.slice(0,7)+'-01'){$('amsg2').textContent='Esse mês é anterior ao último período guardado ('+mes(ult)+').';return}
  const nova=A.casado.filter(o=>!o.ig).length;
  if(!confirm('Vai actualizar os números do ACMS para '+mes(per)+' ('+fmt(A.casado.length)+' linhas, '+fmt(nova)+' novas). O período anterior fica guardado no histórico. Continuar?'))return;
  $('aok').disabled=true;$('amsg2').style.color='';$('amsg2').textContent='A gravar…';
  const linhas=A.casado.map(o=>({id:o.ig?o.ig.id:null,distrito:o.l.distrito,nome:o.l.nome,organizada:o.org,acms:o.l.membros}));
  const r=await db.rpc('actualizar_acms',{p_periodo:per,p_linhas:linhas,p_ausentes_a_zero:$('azero').checked});
  $('aok').disabled=false;
  if(r.error){$('amsg2').textContent=/anterior/.test(r.error.message)?'Esse mês é anterior ao último período guardado.':'Não foi possível actualizar. Verifique se correu o ficheiro acms.sql no Supabase.';return}
  acmsLido=null;$('afile').value='';$('aprev').textContent='';$('aok').hidden=true;
  await refresh();show('dash');
  say('ACMS actualizado para '+mes(per)+': '+fmt(r.data.actualizadas)+' actualizadas, '+fmt(r.data.novas)+' novas, total '+fmt(r.data.membros)+' membros.');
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
    add('Membros',m.dados.map(x=>{const r=ig.get(x.igreja_id)||{};return{Distrito:r.distrito||'',Igreja:r.nome||'',ID_Igreja:x.igreja_id,Nome:x.nome,Estado:x.estado,Género:x.genero||'','Estado civil':x.estado_civil||'','Data de nascimento':x.data_nascimento||'','Data de baptismo':x.data_batismo||'','Pastor oficiante':x.pastor_oficiante||'',Voto:x.voto||'','Nome do pai':x.pai||'','Nome da mãe':x.mae||'','Lugar de nascimento':x.local_nascimento||'',Telefone:x.telefone||'','E-mail':x.email||'',Endereço:x.endereco||'',Registado:x.criado||''}}),[28,32,14,40,14,10,14,14,14,24,24,28,28,24,14,28,36,22]);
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
  data=res.data.map(x=>({id:x.id,distrito:x.distrito,nome:x.nome,org:!!x.organizada,acms:x.acms,livro:x.livro,ordem:x.ordem,lat:x.lat,lng:x.lng}));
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
  $('navEq').hidden=!(isAdmin&&info.aprovado);$('bk').hidden=!(isAdmin&&info.aprovado);$('admBloc').hidden=!(isAdmin&&info.aprovado);$('navAud').hidden=!(isAdmin&&info.aprovado);$('navAcms').hidden=!(isAdmin&&info.aprovado);
  if(!info.aprovado){$('pmail').textContent=email;$('meRole').textContent='AGUARDA APROVAÇÃO';say('');show('pend');return}
  document.querySelectorAll('.grp:not(.gnames)').forEach(g=>g.classList.add('shut'));
  say('A carregar…');if(await refresh()&&data.length)say('');show('map');
  if(isAdmin){loadEquipa();bkNota()}
}
/* ---------- Equipa (administrador) ---------- */
async function loadEquipa(){
  if(!isAdmin)return;
  const r=await db.rpc('equipa');
  if(r.error){say('Não foi possível carregar a equipa. Verifique se correu o ficheiro equipa.sql.');return}
  equipa=r.data;renderEquipa();if($('v-map').classList.contains('on'))renderHome();
}
function renderEquipa(){
  const L=$('eqlist');L.textContent='';
  const pend=equipa.filter(x=>x.estado==='pendente'),ap=equipa.filter(x=>x.estado!=='pendente');
  $('navEqT').textContent='Equipa'+(pend.length?' ('+pend.length+')':'');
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
    const pw=mk('button','edit','Senha');pw.type='button';pw.title='Definir nova palavra-passe';pw.onclick=()=>openSenha(x.email);
    row.append(n,mk('span','pill '+(x.admin?'c':'a'),x.admin?'Administrador':'Aprovado'),alt,del,pw);L.append(row);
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
  document.querySelectorAll('.gh').forEach(b=>b.onclick=()=>{const g=b.parentNode;g.classList.toggle('shut');b.setAttribute('aria-expanded',!g.classList.contains('shut'))});
  $('cd').onchange=$('csem').onchange=renderCoord;$('cq').oninput=renderCoord;
  $('out').onclick=async()=>{await db.auth.signOut();leave()};
  $('hq').oninput=()=>{pgI=1;paintIgr()};
  $('mudasen').onclick=()=>openSenha(null);$('sform').onsubmit=guardarSenha;$('scan').onclick=()=>$('dsen').close();$('sgen').onclick=gerarSenha;
  $('qd').oninput=loadQual;$('qgo').onclick=loadQual;
  $('rpd').oninput=renderRel;$('rpgo').onclick=()=>window.print();
  $('ad').oninput=()=>loadAud(true);$('ago').onclick=()=>loadAud(true);$('amais').onclick=()=>loadAud(false);
  $('minc').onchange=renderMem;
  $('afile').onchange=lerAcms;$('aok').onclick=aplicarAcms;
  $('mimp').onclick=openImport;$('ifile').onchange=lerFicheiro;$('isheet').onchange=escolherFolha;$('icheck').onclick=prevImport;$('iok').onclick=correrImport;$('icancel').onclick=()=>{impStop=true;$('dimp').close()};
  $('xls').onclick=excel;$('bk').onclick=backup;
  $('pdf').onclick=()=>{show('rev');window.print()};
  $('dd').oninput=renderDash;
  ['rq','rd','rs'].forEach(i=>$(i).addEventListener('input',renderRev));
  ['gq','gd'].forEach(i=>$(i).addEventListener('input',renderIgr));
  $('novo').onclick=()=>openDlg(null);
  $('eform').onsubmit=guardarEq;$('ecan').onclick=()=>$('deq').close();$('pverif').onclick=()=>enter(meEmail);
  ESTADOS.forEach(s=>{$('mest').add(new Option(s,s));$('pest').add(new Option(s,s))});
  $('md').oninput=renderMemSel;$('mi').oninput=loadMem;$('mq').addEventListener('input',renderMem);
  $('mfic').onclick=()=>{if(memEdit)imprimirFicha(memEdit)};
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

/* ---------- Coordenadas das igrejas ---------- */
const LATLNG=/(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,2}(?:\.\d+)?)/;
function lerCoord(t){
  const m=LATLNG.exec(String(t).trim().replace(/\u2212/g,'-'));if(!m)return null;
  const lat=+m[1],lng=+m[2];
  if(!(lat>=-19&&lat<=-4&&lng>=11&&lng<=25))return{erro:'Estas coordenadas ficam fora de Angola. Em Angola a latitude é negativa (ex.: -11.78) e a longitude é positiva (ex.: 19.91).'};
  return{lat:Math.round(lat*1e5)/1e5,lng:Math.round(lng*1e5)/1e5};
}
function renderCoord(){
  const sel=$('cd');
  if(!sel.options.length||sel.dataset.n!==String(distritos().length)){const v=sel.value;sel.length=0;sel.add(new Option('Todos os distritos',''));for(const d of distritos())sel.add(new Option(d,d));sel.value=v;sel.dataset.n=distritos().length}
  const q=$('cq').value.trim().toLowerCase(),d=sel.value,so=$('csem').checked;
  const tem=r=>r.lat!=null&&r.lng!=null;
  $('ctot').textContent=fmt(data.filter(tem).length)+' / '+fmt(data.length);
  const L=data.filter(r=>(!d||r.distrito===d)&&(!q||r.nome.toLowerCase().includes(q))&&(!so||!tem(r)));
  $('ccount').textContent=fmt(L.length)+' igrejas e grupos'+(L.length>150?' (a mostrar as primeiras 150; use o filtro)':'');
  const box=$('clist');box.textContent='';
  for(const r of L.slice(0,150)){
    const row=mk('div','crow'),n=mk('div');n.append(r.nome);n.append(mk('small',null,r.distrito+(r.org?' · Igreja':' · Grupo')));
    const inp=document.createElement('input');inp.placeholder='-11.78350, 19.91720';inp.setAttribute('aria-label','Coordenadas de '+r.nome);if(tem(r))inp.value=r.lat+', '+r.lng;
    const loc=mk('button','edit','Localizar');loc.type='button';
    const sv=mk('button','edit','Guardar');sv.type='button';
    const st=mk('small');st.style.gridColumn='1/-1';
    const set=(t,c)=>{st.textContent=t;st.className=c||''};
    sv.onclick=()=>guardarCoord(r,inp.value,set);
    loc.onclick=async()=>{
      loc.disabled=true;set('A procurar…');
      try{
        const j=await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ao&q='+encodeURIComponent(r.nome+', '+r.distrito+', Angola'),{headers:{'Accept-Language':'pt'}})).json();
        if(j[0]){inp.value=(Math.round(+j[0].lat*1e5)/1e5)+', '+(Math.round(+j[0].lon*1e5)/1e5);set('Encontrei um local possível: confirme no mapa e carregue em Guardar.')}
        else set('Não encontrei este nome. Escreva as coordenadas à mão.');
      }catch(e){set('Sem ligação ao serviço de mapas. Escreva as coordenadas à mão.')}
      loc.disabled=false;
    };
    row.append(n,inp,loc,sv);
    if(tem(r)){const a=mk('a','edit','Ver no mapa');a.href='https://www.openstreetmap.org/?mlat='+r.lat+'&mlon='+r.lng+'#map=16/'+r.lat+'/'+r.lng;a.target='_blank';a.rel='noopener';a.style.textDecoration='none';st.append(a)}
    row.append(st);box.append(row);
  }
}
async function guardarCoord(r,txt,set){
  const c=lerCoord(txt);
  if(!c){set('Escreva dois números: latitude e longitude.','bad');return}
  if(c.erro){set(c.erro,'bad');return}
  const res=await db.from('igrejas').update({lat:c.lat,lng:c.lng}).eq('id',r.id).select('id');
  if(res.error){set(/lat|lng|column/i.test(res.error.message)?'Falta correr o ficheiro coordenadas.sql no Supabase.':'Não foi possível guardar: '+res.error.message,'bad');return}
  if(!res.data||!res.data.length){set('Sem permissão para alterar esta igreja.','bad');return}
  r.lat=c.lat;r.lng=c.lng;set('✔ Guardado.','ok');$('ctot').textContent=fmt(data.filter(x=>x.lat!=null&&x.lng!=null).length)+' / '+fmt(data.length);
}
