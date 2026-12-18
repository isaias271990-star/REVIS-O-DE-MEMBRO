
const $=id=>document.getElementById(id), fmt=n=>n.toLocaleString('pt-PT');
let data=[],book={},db=null,ready=true;
let rows={},queue={};
const state=r=>book[r[0]]===undefined?'p':book[r[0]]===r[4]?'c':'x';
function paint(r){
  const e=rows[r[0]],v=book[r[0]];
  if(document.activeElement!==e.input)e.input.value=v===undefined?'':v;
  e.input.disabled=!ready;
  const s=state(r);
  e.dif.textContent=s==='p'?'—':s==='c'?'Conferido':(r[4]-v>0?'+':'')+fmt(r[4]-v);
  e.dif.className='num '+(s==='c'?'ok':s==='x'?'bad':'');
}
function totals(){
  const set=data.filter(r=>!$('d').value||r[1]===$('d').value);
  const done=set.filter(r=>book[r[0]]!==undefined);
  const sum=(a,f)=>a.reduce((t,r)=>t+f(r),0);
  $('org').textContent=fmt(set.filter(r=>r[3]).length);
  $('nao').textContent=fmt(set.filter(r=>!r[3]).length);
  $('acms').textContent=fmt(sum(set,r=>r[4]));
  $('livro').textContent=ready?fmt(sum(done,r=>book[r[0]])):'—';
  $('dif').textContent=ready&&done.length?fmt(sum(done,r=>r[4]-book[r[0]])):'—';
  $('feitas').textContent=ready?fmt(done.length)+' de '+fmt(set.length):'—';
}
function filter(){
  const q=$('q').value.trim().toLowerCase(),d=$('d').value,s=$('s').value,vis={};
  for(const r of data){
    const show=(!d||r[1]===d)&&(!q||r[2].toLowerCase().includes(q))&&(!s||state(r)===s);
    rows[r[0]].el.style.display=show?'':'none';
    if(show)vis[r[1]]=1;
  }
  document.querySelectorAll('h2').forEach(h=>h.style.display=vis[h.textContent]?'':'none');
  totals();
}
function save(r,input){
  const t=input.value.trim();
  if(input.validity.badInput||(t&&!/^\d{1,6}$/.test(t))){$('msg').textContent='Escreva um número inteiro, sem pontos nem espaços. Não foi guardado.';return}
  $('msg').textContent='';
  const v=t?Number(t):null;
  queue[r[0]]=(queue[r[0]]||Promise.resolve()).then(async()=>{
    const res=await db.from('igrejas').update({livro:v}).eq('id',r[0]).select('id');
    if(res.error||!res.data.length)throw res.error;
    if(v===null)delete book[r[0]];else book[r[0]]=v;
    paint(r);totals();
  }).catch(()=>{$('msg').textContent='Não foi possível guardar "'+r[2]+'". Verifique a ligação e volte a escrever o número.'});
}
function build(){
  let last;
  for(const r of data){
    if(r[1]!==last){last=r[1];
      const h=document.createElement('h2');h.textContent=last;$('list').append(h);
      $('d').add(new Option(last,last));}
    const el=document.createElement('div');el.className='row';
    const name=document.createElement('div');name.textContent=r[2];
    const sm=document.createElement('small');sm.textContent=r[3]?'Organizada':'Não organizada';name.append(sm);
    const a=document.createElement('div');a.className='num';a.textContent=fmt(r[4]);
    const input=document.createElement('input');input.inputMode='numeric';input.setAttribute('aria-label','Membros no livro: '+r[2]);
    input.onchange=()=>save(r,input);
    const dif=document.createElement('div');
    el.append(name,a,input,dif);$('list').append(el);
    rows[r[0]]={el,input,dif};paint(r);
  }
}
let hist=[];
const mes=p=>p.slice(5,7)+'/'+p.slice(0,4);
function periodos(){
  const m={};
  for(const x of hist){
    if($('d').value&&x.distrito!==$('d').value)continue;
    const t=m[x.periodo]||(m[x.periodo]={p:x.periodo,acms:0,livro:0,l:0,total:0});
    t.acms+=x.acms;t.livro+=x.livro||0;t.l+=x.lancadas;t.total+=x.total;
  }
  return Object.values(m).sort((a,b)=>a.p.localeCompare(b.p)).map((t,i,a)=>({...t,v:i?t.acms-a[i-1].acms:null}));
}
function growth(){
  const list=periodos();
  $('cresc').hidden=!list.length;
  $('ctit').textContent='Crescimento'+($('d').value?' · '+$('d').value:'');
  $('cbody').textContent='';
  for(const t of list){
    const tr=document.createElement('tr');
    for(const c of [mes(t.p),fmt(t.acms),t.v===null?'—':(t.v>0?'+':'')+fmt(t.v),t.l?fmt(t.livro):'—',fmt(t.l)+' de '+fmt(t.total)]){
      const td=document.createElement('td');td.textContent=c;tr.append(td);
    }
    $('cbody').append(tr);
  }
}
function excel(){
  const linhas=data.filter(r=>rows[r[0]].el.style.display!=='none').map(r=>{
    const v=book[r[0]],s=state(r);
    return{Distrito:r[1],'Igreja / grupo':r[2],Tipo:r[3]?'Organizada':'Não organizada',ACMS:r[4],Livro:v===undefined?'':v,
      'Diferença (ACMS - Livro)':v===undefined?'':r[4]-v,'Situação':s==='p'?'Por lançar':s==='c'?'Conferido':'Divergente'};
  });
  if(!linhas.length){$('msg').textContent='Não há igrejas para baixar com estes filtros.';return}
  const wb=XLSX.utils.book_new(),ws=XLSX.utils.json_to_sheet(linhas);
  ws['!cols']=[32,45,16,8,8,22,12].map(wch=>({wch}));
  XLSX.utils.book_append_sheet(wb,ws,'Igrejas');
  const c=periodos().map(t=>({'Período':mes(t.p),ACMS:t.acms,'Variação':t.v===null?'':t.v,Livro:t.l?t.livro:'','Lançadas':t.l,Total:t.total}));
  if(c.length)XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(c),'Crescimento');
  XLSX.writeFile(wb,'revisao-membros.xlsx');
}
function clear(){
  data=[];book={};rows={};queue={};hist=[];$('cresc').hidden=true;
  $('list').textContent='';$('d').length=1;$('q').value='';$('s').value='';
  $('app').hidden=true;$('login').hidden=false;
}
async function load(){
  $('login').hidden=true;$('msg').textContent='A carregar…';
  const res=await db.from('igrejas').select('*').order('ordem');
  if(res.error){$('msg').textContent='Não foi possível carregar os dados. Actualize a página.';return}
  clear();$('login').hidden=true;
  if(!res.data.length){$('msg').textContent='Esta conta não tem acesso a nenhum distrito. Fale com o responsável de TI.';$('app').hidden=false;return}
  data=res.data.map(x=>[x.id,x.distrito,x.nome,x.organizada?1:0,x.acms]);
  res.data.forEach(x=>{if(x.livro!==null)book[x.id]=x.livro});
  build();totals();$('app').hidden=false;$('msg').textContent='';
  const h=await db.from('crescimento').select('*');
  hist=h.error?[]:h.data;growth();
}
if(SUPABASE_URL.startsWith('https://')){
  db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
  ['q','d','s'].forEach(i=>$(i).addEventListener('input',filter));
  $('d').addEventListener('input',growth);
  $('xls').onclick=excel;
  $('pdf').onclick=()=>window.print();
  let novo=false;
  $('modo').onclick=()=>{
    novo=!novo;$('msg').textContent='';
    $('codigo').hidden=!novo;$('codigo').required=novo;
    $('pass').minLength=novo?8:0;
    $('pass').placeholder=novo?'Nova palavra-passe (mínimo 8 caracteres)':'Palavra-passe';
    $('pass').autocomplete=novo?'new-password':'current-password';
    $('go').textContent=novo?'Criar conta':'Entrar';
    $('modo').textContent=novo?'Já tenho conta':'Primeira vez? Criar conta';
  };
  $('login').onsubmit=async e=>{
    e.preventDefault();$('msg').textContent='Aguarde…';
    const email=$('email').value.trim(),password=$('pass').value;
    const res=novo
      ?await db.auth.signUp({email,password,options:{data:{codigo:$('codigo').value.trim()}}})
      :await db.auth.signInWithPassword({email,password});
    if(res.error||!res.data.session){
      $('msg').textContent=novo?'Não foi possível criar a conta. Confirme o e-mail e o código com o responsável de TI. Se já criou a conta, escolha "Já tenho conta".':'Não foi possível entrar. Verifique o e-mail e a palavra-passe.';
      return;
    }
    $('pass').value='';$('codigo').value='';load();
  };
  $('out').onclick=async()=>{await db.auth.signOut();clear();$('msg').textContent=''};
  db.auth.getSession().then(({data:{session}})=>{if(session)load()});
}else{
  $('login').hidden=true;$('msg').textContent='Falta configurar a base de dados (ficheiro config.js).';
}
