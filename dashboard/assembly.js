(()=>{
if(!$('#shell'))return
const home=$('#home'),search=$('#find input'),results=$('#results'),isLive=$('#reset').hidden
let tab='Home'
const pages={Home:[],Work:['Projects','Tasks'],Infrastructure:Object.keys(groups.Infrastructure),
  Knowledge:['Documents'],Services:['Launcher','Transmission','Hacker News','TorrentLeech']}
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
shapes.push('M7 3h6l6 9-6 9H7l6-9Z','M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17M15 5v17')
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
function jump(n){
  if(['Projects','Transmission'].includes(n))views.delete(n)
  go(owner(n),n)
}
function tick(){
  const time=new Date(),hour=time.getHours()
  home.dataset.light=hour<6||hour>=21?'night':hour<10?'dawn':hour>=17?'sunset':'day'
  if(!$('.brief'))return
  $('.brief small').textContent=time.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})
  $('.clock').textContent=time.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})
}
setInterval(tick,10000)
document.addEventListener('visibilitychange',tick)
function balance(){
  const grid=home.querySelector('.appgrid')
  if(!grid||!grid.clientWidth)return
  const n=grid.childElementCount,capacity=Math.max(1,Math.floor((grid.clientWidth+6)/92))
  const rows=Math.ceil(n/capacity)
  grid.style.setProperty('--across',Math.ceil(n/rows)||1)
}
new ResizeObserver(balance).observe(home)
for(const name of Object.keys(pages))button($('#tabs'),name,()=>go(name))

function links(){
  return launcher((data.sources?.services||[]).map(([name,group,url,c,i])=>[name,group,i,url,c]),data)
}
function entry(p,r,i){
  const a=el(p,isLive?'a':'button',null,'shortcut')
  if(isLive){a.href=r.url;a.target='_blank';a.rel='noopener noreferrer'}
  else a.onclick=()=>jump('Launcher')
  a.title=isLive?r.name+' · '+r.url:r.name+' · Preview service inventory'
  const host=new URL(r.url).hostname
  const label=r.name.toLowerCase()===host&&!/^[\d.:]+$/.test(host)?host.split('.')[0]:r.name
  const brands={adguard:['AdGuard',5],portainer:['Portainer',4],plex:['Plex',8],transmission:['Transmission',1],syncthing:['Syncthing',3],wireguard:['WireGuard',5],komga:['Komga',2],bluemap:['BlueMap',9],voxeldash:['VoxelDash',7]}
  const known=Object.hasOwn(brands,label.toLowerCase())?brands[label.toLowerCase()]:null
  const name=known?.[0]||label.charAt(0).toUpperCase()+label.slice(1)
  const idx=known?.[1]??(isLive?(r.icon??2):i%8)
  if(!known&&isLive&&idx===2)el(a,'span',name.slice(0,2).toUpperCase(),'glyph g'+(i%8)).setAttribute('aria-hidden','true')
  else icon(a,idx)
  el(a,'span',name,'appname')
  if(['failed','dead','unhealthy','restarting'].includes(r.status))el(a,'small',r.status,'bad')
}
function lookup(){
  results.replaceChildren()
  const raw=search.value.toLowerCase().trim(),q=raw.replace(/^(\d{2})(\d{2})$/,'$1.$2')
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
    const row=button(list,'',()=>{
      if(key){metric=label;views.delete('History')}
      jump(key?'History':'Storage')
    })
    el(row,'span',label);el(row,'strong',pct(v))
    if(key)spark(list,key)
    else meter(row,v)
  }

}
function attention(p){
  const issues=alerts(data)
  const b=card(p,'Attention','Attention','attention')
  for(const t of issues.slice(0,2)){
    const service=t.split(' · ')[0],job=data.jobs?.find(j=>j.failed_jobs?.includes(service))
    const row=button(b,job?service.replace(/\.service$/,'')+' · last run failed':t,()=>jump('Attention'),'issue')
    if(job){
      row.title=t
      el(row,'small','Timer '+(job.schedule||'unknown')+(job.next?' · Next '+job.next:''))
    }
  }
  if(!issues.length)el(b,'small',mode==='Stale'?'Current state unknown':'No issues reported in this sample')
  if(issues.length>2)button(b,'+'+(issues.length-2)+' more',()=>jump('Attention'),'footlink')
}
function downloads(p){
  const b=card(p,'Transmission','Transmission','downloads')
  if(!data.sources?.rpc){el(b,'small','Source unavailable');return}
  let all
  try{all=transfers(data.sources.rpc)}catch{el(b,'small','Invalid transfer sample');return}
  const rate=n=>n>=1048576?(n/1048576).toFixed(1)+' MiB/s':Math.ceil(n/1024)+' KiB/s'
  const total=k=>rate(all.reduce((a,t)=>a+t[k],0))
  const rank=t=>t.error?0:t.down?1:t.status===2?2:t.up?3:t.status===4?4:5
  const active=all.filter(t=>rank(t)<5).sort((a,b)=>rank(a)-rank(b)||b.down-a.down||b.up-a.up)
  el(b,'div','↓ '+total('down')+'     ↑ '+total('up'),'rates')
  for(const t of active.slice(0,4)){
    const row=button(b,'',()=>{jump('Transmission')},'transfer')
    row.title=t.name
    el(row,'span',t.name)
    el(row,'small',t.error?'Check transfer':t.status===2?'Verifying':t.down?'↓ '+rate(t.down):t.up?'↑ '+rate(t.up):'Waiting')
    if(t.progress<100&&!t.error&&t.status!==2)meter(row,t.progress)
  }
  const count=f=>all.filter(f).length
  el(b,'small',count(t=>t.down)+' downloading · '+count(t=>t.up)+' uploading · '+count(t=>t.status===6&&rank(t)===5)+' idle seeding')
  if(active.length>4)button(b,'View all '+active.length+' active',()=>jump('Transmission'),'footlink')
}
function projectsCard(p){
  const b=card(p,'In progress','Projects','projects')
  const pins=data.sources?.priority||[]
  const rank=x=>{const i=pins.indexOf(x.name.split(' ')[0]);return i<0?Infinity:i}
  const rows=data.sources?.kb?.items?.filter(x=>x.status==='in-progress').sort((a,b)=>rank(a)-rank(b)||(b.activity||'').localeCompare(a.activity||'')||Number(!data.sources.kb.docs?.[a.name])-Number(!data.sources.kb.docs?.[b.name]))
  if(!rows?.length)el(b,'small',rows?'No active projects':'KB unavailable')
  else{
    for(const row of rows.slice(0,4)){
      const item=button(b,'',()=>{
        if(data.sources.kb.docs?.[row.name]){
          jump('Documents')
          const doc=$('#stage select');doc.value=row.name;doc.onchange()
          return
        }
        jump('Projects')
        const input=$('#stage input'),status=$('#stage select')
        if(input&&status){status.value='in-progress';$('#stage select[aria-label="Topic"]').selectedIndex=0;input.value=row.name;input.oninput()}
      },'project')
      el(item,'span',row.name.replace(/^\d+\.\d+ /,''));el(item,'small',row.home.replace(/^\d+ /,'')+(row.activity?' · '+row.activity:''))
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
const shown={news:5,tracker:5}
function headlines(p,priv=false){
  const key=priv?'tracker':'news',name=priv?'TorrentLeech':'Hacker News'
  if(priv&&!(key in (data.sources||{})))return
  const b=card(p,name,name,'stories '+key)
  const rows=data.sources?.[key]
  if(rows){
    const body=box(b,'feedbody')
    function paint(){
      body.replaceChildren()
      for(let i=0;i<Math.min(rows.length,shown[key]);i+=5)renderFeed(body,rows.slice(i,i+5),priv)
      if(!rows.length)el(body,'small','No headlines')
      const controls=box(body,'feedbuttons')
      const change=n=>{shown[key]=n;paint();body.querySelector('button')?.focus({preventScroll:true})}
      if(rows.length>shown[key])button(controls,'Show '+Math.min(rows.length-shown[key],5)+' more',()=>change(shown[key]+5),'footlink')
      if(shown[key]>5)button(controls,'Show fewer',()=>{change(5);b.scrollIntoView({block:'nearest'})},'footlink')
    }
    paint()
  }
  else el(b,'small','Source unavailable')
}
function draw(){

  home.replaceChildren()
  if(mode==='Stale')el(home,'div','Historical sample · current state unknown','warn')
  const grid=box(home,'board')
  {
    const hero=box(grid,'hero')
    hero.append($('#mountains').content.cloneNode(true))
    const heading=box(hero,'brief')
    el(heading,'small');el(heading,'div','','clock');tick()
    const issues=alerts(data)
    button(heading,issues.length?issues.length+' to review · '+issues[0].split(' · ')[0].slice(0,30)+' ↗':'View system  ↗',()=>jump(issues.length?'Attention':'Overview'))
    meters(hero);servicesCard(grid)
    const bottom=box(grid,'spread'),workcol=box(bottom,'workcol'),feedcol=box(bottom,'feedcol'),ops=box(bottom,'ops')
    projectsCard(workcol);checklist(workcol)
    headlines(feedcol);headlines(feedcol,true);attention(ops);downloads(ops)
  }
  balance()
}
const apply=$('#apply'),source=$('#source')
function status(){
  const tag=$('header .tag').textContent
  const offline=tag.includes('Disconnected')
  source.textContent=isLive?tag.replace('Live lab · SSH','Live'):'Sample data · links preview only'
  source.classList.toggle('warn',offline||tag.includes('held'))
  $('#contact').textContent=offline?$('main [role=status]')?.textContent||'':data?.at?
    (isLive?'Host sample · ':'Sample · ')+new Date(data.at*1000).toLocaleTimeString('en-GB'):''
  apply.hidden=!isLive
  if(isLive){const b=$('.tools button.active');apply.disabled=!b||b.disabled;apply.textContent=b?.textContent||'Refresh'}
}
apply.onclick=()=>$('.tools button.active')?.click()
new MutationObserver(status).observe($('header'),{subtree:true,childList:true,characterData:true})
window.drawAssembly=()=>{
  const front=tab==='Home'
  document.body.dataset.layout='ridge'
  document.body.classList.toggle('front',front)
  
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
