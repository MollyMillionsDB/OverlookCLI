(()=>{
if(!$('#shell'))return
const home=$('#home'),search=$('#find input'),results=$('#results'),isLive=$('#reset').hidden
let layout='atlas',tab='Home'
const pages={Home:[],Work:['Projects','Tasks'],Infrastructure:Object.keys(groups.Infrastructure),
  Knowledge:['Documents'],More:['Launcher','Transmission','Hacker News','TorrentLeech']}
const owner=n=>Object.keys(pages).find(k=>pages[k].includes(n))
const sample=()=>{
  const d=structuredClone(fixture),now=Math.floor(Date.now()/1000)
  for(const s of d.history)s.at+=now-d.at
  d.at=now
  d.checks.push({kind:'unit',name:'catalog-sync.service',assessment:'failed',last_result:'exit-code'})
  d.sources={
    services:['Cinema','Transfers','Notebook','File sync','Library','Gateway','Photos','Calendar'].map((name,i)=>
      [name,'Apps','https://'+name.toLowerCase().replace(' ','-')+'.example.invalid',['cinema','transfer','notes','sync','reader','gateway','',''][i],i%4]),
    kb:{items:['Archive integrity','Reading room','Offline maps','Photo library','Catalog migration'].map((name,i)=>({
      name,home:['Storage','Library','Maps','Media','Library'][i],status:i===4?'done':'in-progress'})),skipped:0,
      docs:{'Reading room':'## Access\nThe library holds the shared collection.\n## Next steps\nVerify catalog sync after import.',
        'Archive integrity':'## Storage\nCompare the archive inventory against the latest backup.',
        'Library guide':docs['Library guide']}},
    tasks:'- [ ] Verify the archive backup\n- [ ] Review calendar access\n- [ ] Tag the new map collection\n- [x] Import the photo index',
    rpc:{result:'success',arguments:{torrents:['Debian live image','Open street maps','Public domain films','Field recordings'].map((name,i)=>({
      name,percentDone:[.72,.38,.9,1][i],status:i===3?6:4,rateDownload:[8,5,2,0][i]*1048576,rateUpload:260000,uploadRatio:1+i/3}))}},
    news:['Building a search engine for a personal archive','What happens when a filesystem runs out of space?','A small computer for the workshop','Designing type for maps and wayfinding','The quiet return of the home server','Inside a tiny database engine'].map((title,i)=>({
      title,published:now-3600*(i+1),score:[318,204,182,154,96,44][i],domain:['index','kernel','hardware','type','infra','storage'][i]+'.example.invalid'})),
    tracker:[{title:'The open cinema collection · 4K'},{title:'Field notes from the Arctic · 1080p'},{title:'Independent animation archive'}]}
  d.environment='demo'
  return d
}
const shapes=[
 'M5 4v16l15-8Z','M7 3v14m-5-5 5 5 5-5M17 21V7m-5 5 5-5 5 5',
 'M5 3h14v18H5zM9 3v18m3-13h4m-4 4h3','M3 9a9 9 0 0 1 17-2m0-4v5h-5m6 7a9 9 0 0 1-17 2m0 4v-5h5',
 'M3 4v16m5-16v16m5-16v16m3-16 5 16','M12 2 3 6v6q1 7 9 10 8-3 9-10V6Z M8 12l3 3 5-6',
 'M3 4h18v16H3ZM3 17l6-6 4 4 3-3 5 5 M16 8h.1','M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18m-14 5h3m4 0h3']
function icon(p,i){
  const node=box(p,'glyph g'+i)
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
  const path=document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',shapes[i]);svg.append(path);node.append(svg)
}
function go(next,page){
  tab=next;current=page||pages[next][0]||'Overview'
  results.hidden=true;search.value=''
  render();window.scrollTo(0,0)
}
const jump=n=>go(owner(n),n)
for(const name of Object.keys(pages))button($('#tabs'),name,()=>go(name))
for(const b of document.querySelectorAll('#choices button'))b.onclick=()=>{layout=b.dataset.layout;render()}
function links(){
  return launcher((data.sources?.services||[]).map(([name,group,url,c,i])=>[name,group,i,url,c]),data)
}
function entry(p,r,i){
  const a=el(p,isLive?'a':'button',null,'shortcut')
  if(isLive){a.href=r.url;a.target='_blank';a.rel='noopener noreferrer'}
  else a.onclick=()=>jump('Launcher')
  a.title=isLive?r.url:'Preview service inventory'
  const idx=isLive?(r.icon??2):i%8
  if(isLive&&idx===2)el(a,'span',r.name.slice(0,2).toUpperCase(),'glyph g'+(i%8))
  else icon(a,idx)
  el(a,'span',r.name,'appname')
  if(['failed','dead','unhealthy','restarting'].includes(r.status))el(a,'small',r.status,'bad')
}
function lookup(){
  results.replaceChildren()
  const q=search.value.toLowerCase().trim()
  results.hidden=!q
  if(!q||!data?.sources)return
  links().forEach((r,i)=>{
    if([r.name,r.url,r.group,r.container,...(data.sources.services[i][5]||[])].join(' ').toLowerCase().includes(q))entry(results,r,i)
  })
  for(const [name,body] of Object.entries(data.sources.kb?.docs||{})){
    if((name+' '+body).toLowerCase().includes(q))button(results,'KB · '+name,()=>{jump('Documents');const doc=$('#stage select');if(doc){doc.value=name;doc.onchange()}})
  }
  for(const item of data.sources.kb?.items||[]){
    if(item.status&&!data.sources.kb.docs?.[item.name]&&(item.name+' '+item.home).toLowerCase().includes(q))
      button(results,'Work · '+item.name,()=>{
        jump('Projects')
        const input=$('#stage input'),status=$('#stage select')
        if(input&&status){status.value='All';const topic=$('#stage select[aria-label="Topic"]');if(topic)topic.selectedIndex=0;input.value=item.name;input.oninput()}
      })
  }
  if(!results.children.length)el(results,'small','No matching services, projects or excerpts')
}
search.oninput=lookup;search.onfocus=lookup
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){results.hidden=true;search.blur()}
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches('input,textarea,select')){
    e.preventDefault();search.focus()
  }
  if(e.target===search&&e.key==='Enter'&&!results.hidden)results.querySelector('a,button')?.click()
})
document.addEventListener('click',e=>{if(!e.target.closest('#find'))results.hidden=true})
function card(p,title,target,cls){
  const block=box(p,'block '+cls)
  const heading=el(block,'h2')
  button(heading,title,()=>jump(target))
  const arrow=button(heading,'↗',()=>jump(target))
  arrow.ariaLabel='Open '+target
  return block
}
function servicesCard(p){
  const b=card(p,'Services','Launcher','apps'),grid=box(b,'appgrid')
  links().forEach((r,i)=>entry(grid,r,i))
  if(!grid.children.length)el(b,'small','No shortcuts available · see Coverage')
}
function meters(p){
  const b=card(p,'System','Host & capacity','system'),s=data.history.at(-1),list=box(b,'readings')
  const root=s?.total&&s.used!=null?Math.round(s.used/s.total*100):null
  for(const [label,key,v] of [['CPU','cpu',s?.cpu],['Memory','memory',s?.memory],['Root disk','',root]]){
    const row=button(list,'',()=>jump(key?'History':'Storage'))
    el(row,'span',label);el(row,'strong',pct(v))
    if(key)spark(list,key)
    else meter(row,v)
  }
  const cs=containersOf(data),checked=cs.filter(c=>['healthy','unhealthy','starting'].includes(c.health||c.assessment))
  button(b,cs.length?checked.length+' of '+cs.length+' containers checked':'Container coverage unknown',()=>jump('Monitoring'),'footlink')
}
function attention(p){
  const issues=alerts(data)
  const b=card(p,'Attention','Attention','attention')
  for(const t of issues.slice(0,2))button(b,t,()=>jump('Attention'),'issue')
  if(!issues.length)el(b,'small',mode==='Stale'?'Current state unknown':'No issues reported in this sample')
  if(issues.length>2)button(b,'+'+(issues.length-2)+' more',()=>jump('Attention'),'footlink')
}
function downloads(p){
  const b=card(p,'Transmission','Transmission','downloads')
  if(!data.sources?.rpc){el(b,'small','Source unavailable');return}
  const items=transfers(data.sources.rpc).filter(t=>t.active)
  for(const t of items.slice(0,4)){
    const row=button(b,'',()=>jump('Transmission'),'transfer')
    el(row,'span',t.name);el(row,'small',Math.round(t.progress)+'%');meter(row,t.progress)
  }
  if(!items.length)el(b,'small','No active transfers')
  else el(b,'small','↓ '+(items.reduce((a,r)=>a+r.down,0)/1048576).toFixed(1)+' MiB/s · '+items.length+' active')
}
function projectsCard(p){
  const b=card(p,'In progress','Projects','projects')
  const rows=data.sources?.kb?.items?.filter(x=>x.status==='in-progress')
  if(!rows?.length)el(b,'small',rows?'No active projects':'KB unavailable')
  else{
    for(const row of rows.slice(0,4)){
      const item=button(b,'',()=>{jump('Projects')
        const input=$('#stage input'),status=$('#stage select')
        if(input&&status){status.value='in-progress';$('#stage select[aria-label="Topic"]').selectedIndex=0;input.value=row.name;input.oninput()}
      },'project')
      el(item,'span',row.name);el(item,'small',row.home)
    }
    if(rows.length>4)button(b,'View all '+rows.length,()=>jump('Projects'),'footlink')
  }
}
function checklist(p){
  const b=card(p,'Tasks','Tasks','checklist')
  const rows=data.sources?.tasks==null?null:tasks(data.sources.tasks).filter(r=>!r.done)
  if(!rows?.length)el(b,'small',rows?'No open tasks':'Checklist unavailable')
  else for(const t of rows.slice(0,4))button(b,t.title,()=>jump('Tasks'),'todo')
}
function headlines(p,priv=false){
  const key=priv?'tracker':'news',name=priv?'TorrentLeech':'Hacker News'
  if(priv&&!(key in (data.sources||{})))return
  const b=card(p,name,name,'stories '+key)
  if(data.sources?.[key])renderFeed(b,data.sources[key],priv)
  else el(b,'small','Source unavailable')
}
function draw(){
  const ridge=layout==='ridge'
  const expanded=[...home.querySelectorAll('details[open]')].map(e=>e.parentElement.className)
  home.replaceChildren()
  if(mode==='Stale')el(home,'div','Historical sample · current state unknown','warn')
  const grid=box(home,'board')
  if(!ridge){
    const left=box(grid,'rail'),center=box(grid,'center'),right=box(grid,'rail')
    meters(left);attention(left);downloads(left)
    servicesCard(center);headlines(center);headlines(center,true)
    projectsCard(right);checklist(right)
  }else{
    const hero=box(grid,'hero')
    hero.append($('#mountains').content.cloneNode(true))
    const heading=box(hero,'brief')
    el(heading,'small',new Date(data.at*1000).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}))
    el(heading,'div',new Date(data.at*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),'clock')
    const issues=alerts(data)
    button(heading,issues.length?issues.length+' to review  ↗':'View system  ↗',()=>jump(issues.length?'Attention':'Overview'))
    meters(hero);servicesCard(grid)
    const bottom=box(grid,'spread'),workcol=box(bottom,'workcol'),feedcol=box(bottom,'feedcol'),ops=box(bottom,'ops')
    projectsCard(workcol);checklist(workcol)
    headlines(feedcol);headlines(feedcol,true);attention(ops);downloads(ops)
  }
  for(const d of home.querySelectorAll('details'))if(expanded.includes(d.parentElement.className))d.open=true
}
const apply=$('#apply'),source=$('#source')
function status(){
  const tag=$('header .tag').textContent
  const offline=tag.includes('Disconnected')
  source.textContent=isLive?tag:'Sample data · links preview only'
  source.classList.toggle('warn',offline)
  $('#contact').textContent=offline?$('main [role=status]')?.textContent||'':data?.at?
    (isLive?'Host sample · ':'Sample · ')+new Date(data.at*1000).toLocaleTimeString('en-GB'):''
  apply.hidden=!isLive
  if(isLive){const b=$('.tools button.active');apply.disabled=!b||b.disabled;apply.textContent=b?.textContent||'Refresh'}
}
apply.onclick=()=>$('.tools button.active')?.click()
new MutationObserver(status).observe($('header'),{subtree:true,childList:true,characterData:true})
window.drawAssembly=()=>{
  const front=tab==='Home'
  document.body.dataset.layout=layout
  document.body.classList.toggle('front',front)
  for(const b of document.querySelectorAll('#choices button'))b.setAttribute('aria-pressed',b.dataset.layout===layout)
  for(const b of document.querySelectorAll('#tabs button'))b.setAttribute('aria-pressed',b.textContent===tab)
  const sub=$('#subnav');sub.replaceChildren();sub.hidden=front
  home.hidden=!front
  if(!front)for(const n of pages[tab]){
    const b=button(sub,n,()=>jump(n));b.setAttribute('aria-pressed',n===current)
  }
  status()
  if(front){
    $('#stage').replaceChildren()
    draw()
  }
  if(search.value&&!results.hidden)lookup()
  return front
}
document.addEventListener('click',e=>{
  if(e.target.closest('#stage')&&current==='Attention'&&tab==='Infrastructure')
    for(const b of document.querySelectorAll('#subnav button'))b.setAttribute('aria-pressed',b.textContent===current)
})
if(!isLive&&!captured)activate(sample())
else if(imported)render()
else{status();el(home,'p','Waiting for the first observation…')}
})()
