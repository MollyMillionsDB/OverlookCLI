(()=>{
if(!$('#shell'))return
const home=$('#home'),search=$('#find input'),results=$('#results'),isLive=$('#reset').hidden
let tab='Home'
/*ridge*/
const pages={Home:[],Work:['Projects','Tasks'],Infrastructure:Object.keys(groups.Infrastructure),
  Knowledge:['Documents'],Services:['Launcher'],Client:['Transmission'],Settings:['Preferences'],Feeds:['Hacker News','TorrentLeech','Latest 24 hours']}
if(standalone){delete pages.Knowledge;pages.Work=['Tasks']}
/*subscriptions*/
if(standalone){pages.Settings.push('Feed connections');panels['Feed connections']=subscriptions.panel}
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
  if(standalone)d.shares={status:'ok',at:now,rows:[
    {target:'/archive',policy:'required',state:'mounted',source:'storage.example:/archive',root:'/',device:'0:51',readonly:false,
      capacity:{at:now,status:'ok',total:2**41,used:720*2**30,available:1250*2**30}},
    {target:'/library',policy:'on-demand',state:'idle'}]}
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
// Browser history carries opaque positions only. Private names stay in this tab.
const trail=new Map()
let position=0,restoring=false
const session=crypto.randomUUID?.()||String(performance.timeOrigin)
const route=()=>({tab,page:current,project:selectedProject,note:selectedNote,y:window.scrollY})
const marker=()=>({ridge:session,position})
window.history.replaceState(marker(),'')
window.history.scrollRestoration='manual'
trail.set(0,route())
window.addEventListener('popstate',event=>{
  const state=event.state
  if(state?.ridge!==session)return
  if(restoring&&state.position===position){restoring=false;return}
  const dest=trail.get(state.position)
  if(!dest||!leaveDraft()){
    if(dest&&standalone&&dirty()&&!saving){
      const offset=state.position-position
      destination=()=>window.history.go(offset)
      reviewDraft()
    }
    restoring=true
    window.history.go(position-state.position)
    return
  }
  trail.set(position,route())
  position=state.position
  go(dest.tab,dest.page,dest,true)
})
function go(next,page,detail={},back=false){
  if(!back&&!leaveDraft()){
    if(standalone&&dirty()&&!saving){destination=()=>go(next,page,detail);reviewDraft()}
    return false
  }
  const target=page||pages[next][0]||'Overview'
  if(!back){
    trail.set(position,route())
    if(tab!==next||current!==target||selectedProject!==(detail.project||'')||detail.note&&detail.note!==selectedNote){
      for(const index of trail.keys())if(index>position)trail.delete(index)
      position++
      window.history.pushState(marker(),'')
    }
  }
  if(!back&&['Projects','Transmission'].includes(page))views.delete(page)
  selectedProject=detail.project||''
  if(detail.note!==undefined)selectedNote=detail.note
  if(standalone){layoutDraft=null;subscriptions.leave()}
  message('')
  rearranging=false;window.ridgeEditing=false
  tab=next;current=page||pages[next][0]||'Overview'
  results.hidden=true;search.value=''
  if(next==='Home'&&window.ridgeLatest?.generated>imported?.generated&&mode!=='Stale')activate(window.ridgeLatest)
  else render()
  window.scrollTo(0,detail.y||0)
  trail.set(position,route())
  return true
}
function jump(n,detail){return go(owner(n),n,detail)}
window.ridgeJump=jump
function tick(){
  const time=new Date(),hour=time.getHours()
  home.dataset.light=prefs.light&&prefs.light!=='Auto'?prefs.light.toLowerCase():hour<6||hour>=21?'night':hour<10?'dawn':hour>=17?'sunset':'day'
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
panels.Preferences=settings;panels.Launcher=catalog;panels.Transmission=client;panels.Documents=library;panels.Tasks=standalone?p=>localLists.show(p):taskList
for(const [key,name] of Object.entries(feeds))panels[key==='tracker'?'TorrentLeech':name]=p=>{
  const rows=stories(key)
  if(rows)renderFeed(p,rows,key!=='news')
  else el(p,'p','Feed unavailable')
}
window.showProject=item=>jump('Projects',{project:item.name})
for(const name of Object.keys(pages))if(!['Feeds','Client'].includes(name))button($('#tabs'),name,()=>go(name))

function links(){
  const rows=data.sources?.services||[],unique=new Map()
  launcher(rows.map(([name,group,url,c,i])=>[name,group,i,url,c]),data).forEach((r,i)=>{
    const aliases=rows[i][5]||[],association=rows[i][6]||'configured'
    const prior=unique.get(r.url)
    if(!prior)unique.set(r.url,{...r,aliases:[...aliases],association})
    else{
      prior.aliases.push(r.name,...aliases)
      if(prior.container!==r.container)Object.assign(prior,{container:'',status:'unknown',association:'conflict'})
    }
  })
  return [...unique.values()]
}
function serviceIndex(r){
  const custom=prefs.apps?.[r.url]
  return [custom?.name,custom?.category,r.name,r.url,r.group,r.container,...r.aliases].join(' ').toLowerCase()
}
function entry(p,r,i,inCatalog=false,preview){
  const a=el(p,isLive?'a':inCatalog?'div':'button',null,'shortcut')
  if(isLive){a.href=r.url;a.target='_blank';a.rel='noopener noreferrer'}
  else if(!inCatalog)a.onclick=()=>jump('Launcher')
  a.title=isLive?r.name+' · '+r.url:r.name+' · Preview service inventory'
  const host=new URL(r.url).hostname
  const label=r.name.toLowerCase()===host&&!/^[\d.:]+$/.test(host)?host.split('.')[0]:r.name
  const brands={adguard:['AdGuard',5],portainer:['Portainer',4],plex:['Plex',8],transmission:['Transmission',1],syncthing:['Syncthing',3],wireguard:['WireGuard',5],komga:['Komga',2],bluemap:['BlueMap',9],voxeldash:['VoxelDash',7]}
  const known=Object.hasOwn(brands,label.toLowerCase())?brands[label.toLowerCase()]:null
  const custom=preview??prefs.apps?.[r.url]
  const name=custom?.name||known?.[0]||label.charAt(0).toUpperCase()+label.slice(1)
  const idx=known?.[1]??(isLive?(r.icon??2):i%8)
  if(/^@\d$/.test(custom?.icon))icon(a,Number(custom.icon[1]))
  else if(custom?.icon)el(a,'span',custom.icon,'glyph g'+i%8).setAttribute('aria-hidden','true')
  else if(!known&&isLive&&idx===2)el(a,'span',name.slice(0,2).toUpperCase(),'glyph g'+(i%8)).setAttribute('aria-hidden','true')
  else icon(a,idx)
  el(a,'span',name,'appname')
  if(!inCatalog&&['failed','dead','unhealthy','restarting'].includes(r.status))el(a,'small',r.status,'bad')
}
function lookup(){
  results.replaceChildren()
  const raw=search.value.toLowerCase().trim(),q=raw.replace(/^(\d{2})(\d{2})$/,'$1.$2')
  results.hidden=!q
  if(!q||!data?.sources)return
  links().forEach((r,i)=>{
    if(serviceIndex(r).includes(raw))entry(results,r,i)
  })
  for(const [name,body] of Object.entries(data.sources.kb?.docs||{})){
    if((name+' '+body).toLowerCase().includes(q))button(results,'KB · '+name,()=>openNote(name))
  }
  for(const item of data.sources.kb?.items||[]){
    if(!data.sources.kb.docs?.[item.name]&&(item.name+' '+item.home).toLowerCase().includes(q))
      button(results,(item.status?'Work':'KB')+' · '+item.name,()=>item.status?window.showProject(item):openNote(item.name))
  }
  for(const item of data.checks.filter(r=>['unit','container'].includes(r.kind)&&r.name.toLowerCase().includes(q)).slice(0,12)){
    button(results,item.kind+' · '+item.name,()=>{
      if(!jump('Inventory'))return
      const filter=$('#stage input');filter.value=item.name;filter.oninput()
    })
  }
  if(!results.children.length)el(results,'small',standalone?'No matching services, containers or units':'No matching services, notes, containers or units')
}
search.oninput=lookup;search.onfocus=lookup
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&e.target.closest('#find')){search.focus();results.hidden=true}
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches('input,textarea,select')){
    e.preventDefault();search.focus()
  }
  if(e.target===search&&e.key==='Enter'&&!results.hidden){
    const hits=results.querySelectorAll('a,button')
    if(standalone&&hits.length>1)hits[0].focus()
    else hits[0]?.click()
  }
})
document.addEventListener('click',e=>{if(!e.target.closest('#find'))results.hidden=true})
function card(p,title,target,cls){
  const block=box(p,'block '+cls)
  const heading=el(block,'h2')
  button(heading,title,()=>jump(target))
  if(standalone)return block
  const arrow=button(heading,'↗',()=>jump(target))
  arrow.ariaLabel='Open '+target
  return block
}
function servicesCard(p){
  const b=card(p,'Services','Launcher','apps')
  if(rearranging)return arrange(b)
  const grid=box(b,'appgrid')
  const edit=()=>{if(standalone&&(layoutDraft||localLists.pending()))return;rearranging=true;window.ridgeEditing=true;render()}
  for(const x of sortedApps().filter(x=>x.p?.show??prefs.auto!==false)){
    entry(grid,x.r,x.i)
    const a=grid.lastElementChild
    a.dataset.url=x.r.url
    let hold
    a.onpointerdown=e=>{if(e.button===0)hold=setTimeout(edit,650)}
    a.onpointerup=a.onpointerleave=a.onpointercancel=a.ondragstart=()=>clearTimeout(hold)
  }
  if(grid.children.length){if(!standalone)button(b,'Arrange shortcuts',edit,'footlink orderlink');else b.arrange=edit}
  else button(b,'Choose shortcuts',()=>jump('Launcher'),'footlink')
}
function meters(p){
  const b=card(p,'System','Host & capacity','system'),s=data.coverage.host?.status==='unavailable'?null:data.history.at(-1),list=box(b,'readings')
  const root=s?.total&&s.used!=null?Math.round(s.used/s.total*100):null
  for(const [label,key,v] of [['CPU','cpu',s?.cpu],['Memory','memory',s?.memory],['Root disk','',root]]){
    const row=button(list,'',()=>{
      if(key){metric=label;comparisons=comparisons.filter(x=>x!==label);views.delete('History')}
      jump(key?'History':'Storage')
    })
    el(row,'span',label);el(row,'strong',pct(v))
    if(key)spark(list,key)
    else meter(row,v)
  }

}
function banner(heading){
  const issues=alerts(data)
  const first=issues[0]||'',subject=first.split(' · ')[0]
  const job=data.jobs?.find(j=>j.failed_jobs?.includes(subject))
  const title=job?subject.replace(/\.service$/,'')+' · last run failed':first
  const label=mode==='Stale'?'Current state unknown':!issues.length?(standalone?serviceEvidence(data).summary:'No reported issues'):title.slice(0,60)+(title.length>60?'…':'')+(issues.length>1?' +'+(issues.length-1):'')
  button(heading,label+' ↗',()=>jump(issues.length?'Attention':'Overview'),issues.length?'review':'quiet')
}
function downloads(p){
  const b=card(p,'Transmission','Transmission','downloads')
  if(isLive&&data.client)directClient(b)
  if(!data.sources?.rpc){el(b,'small',!standalone?'Source unavailable':'rpc' in (data.sources||{})?'Transfer activity unavailable':'Transfer activity not connected');return}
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
function projectsCard(p,visible){
  const b=card(p,'In progress','Projects','projects')
  const pins=prefs.pins||data.sources?.priority||[]
  const rank=x=>{const i=pins.indexOf(x.name.split(' ')[0]);return i<0?Infinity:i}
  const rows=data.sources?.kb?.items?.filter(x=>x.status==='in-progress').sort((a,b)=>rank(a)-rank(b)||(b.activity||'').localeCompare(a.activity||'')||Number(!data.sources.kb.docs?.[a.name])-Number(!data.sources.kb.docs?.[b.name]))
  if(!rows?.length)el(b,'small',rows?'No active projects':'KB unavailable')
  else{
    for(const row of rows.slice(0,4)){
      visible.add(row.name)
      const item=button(b,'',()=>window.showProject(row),'project')
      el(item,'span',row.name.replace(/^\d+\.\d+ /,''));el(item,'small',row.home.replace(/^\d+ /,'')+(row.activity?' · '+row.activity:''))
      if(row.next)el(item,'small',row.next,'nextstep')
    }
    if(rows.length>4)button(b,'View all '+rows.length,()=>jump('Projects'),'footlink')
  }
}
function checklist(p){
  const b=card(p,'Tasks','Tasks','checklist')
  taskList(b,true)
}
function headlines(p,key){
  const priv=key!=='news',name=key==='tracker'?'TorrentLeech':feeds[key]
  if(hidden(key))return
  shown[key]??=limit(key)
  if(!(key in (data.sources||{})))return
  const b=card(p,priv?'Private RSS · '+feeds[key]:name,name,'stories '+key)
  const rows=stories(key)
  if(rows){
    const body=box(b,'feedbody')
    function paint(){
      body.replaceChildren()
      for(let i=0;i<Math.min(rows.length,shown[key]);i+=5)renderFeed(body,rows.slice(i,Math.min(shown[key],i+5)),priv)
      if(!rows.length)el(body,'small',data.sources[key].length?'No unique entries match these filters':'No headlines')
      const controls=box(body,'feedbuttons')
      const change=n=>{shown[key]=n;paint();body.querySelector('button')?.focus({preventScroll:true})}
      if(rows.length>shown[key])button(controls,'Show '+Math.min(rows.length-shown[key],5)+' more',()=>change(shown[key]+5),'footlink')
      if(shown[key]>(limit(key)))button(controls,'Show fewer',()=>{change(limit(key));b.scrollIntoView({block:'nearest'})},'footlink')
    }
    paint()
  }
  else el(b,'small','Source unavailable')
}
let layoutDraft=null
function standardLayout(){
  return ['tasks','news','downloads','tracker','tracker_day'].map((kind,i)=>({
    kind,id:kind,col:Math.min(i,2),list:'',limit:5
  }))
}
function homeWidgets(grid){
  const next=layoutDraft?.next
  const editing=!!next
  const layout=next?.layout||prefs.layout||standardLayout()
  const labels={tasks:'Tasks',news:'Hacker News',downloads:'Transfers',tracker:'Private RSS · Latest 100',tracker_day:'Private RSS · Latest 24 hours'}
  labels.subscription='Feed'
  const available=k=>k==='subscription'?subscriptions.all().length>0:k==='tasks'||(k==='downloads'&&isLive&&!!data.client)||(k==='downloads'?'rpc':k) in (data.sources||{})
  const menu=box(grid,'stack layoutTools')
  const board=box(grid,'spread')
  const cols=['workcol','feedcol','ops'].map(c=>box(board,c))
  let from=null
  let prior=editing?structuredClone(next):null
  function remember(){
    if(!editing||JSON.stringify(next)===JSON.stringify(prior))return
    layoutDraft.undo.push(prior)
    if(layoutDraft.undo.length>32)layoutDraft.undo.shift()
    prior=structuredClone(next)
  }
  function redraw(key){
    remember()
    render()
    const focus=[...home.querySelectorAll('[data-widget]')].find(x=>x.dataset.widget===key)
    ;(focus?.querySelector('button')||home.querySelector('.layoutTools button'))?.focus({preventScroll:true})
  }
  function move(w,col,before){
    if(w===before)return
    layout.splice(layout.indexOf(w),1)
    w.col=col
    layout.splice(before?layout.indexOf(before):layout.length,0,w)
    redraw(w.id)
    message(labels[w.kind]+' moved to column '+(col+1))
  }
  if(editing){
    const type=el(menu,'select')
    type.ariaLabel='Widget type'
    for(const [key,name] of Object.entries(labels))if(available(key))el(type,'option',name).value=key
    button(menu,'Add widget',()=>{
      const kind=type.value
      const w={id:crypto.randomUUID(),kind,col:kind==='tasks'?0:kind==='news'?1:2,list:'',limit:5}
      if(kind==='tasks')w.list=localLists.groups()[0]?.id||''
      if(kind==='subscription')Object.assign(w,{list:subscriptions.all()[0].id,title:'',include:'',exclude:'',col:1})
      if(!['tasks','subscription'].includes(kind)&&layout.some(x=>x.kind===kind)){
        message('This source already has a widget.');return
      }
      next.hidden=(next.hidden||[]).filter(k=>k!==kind)
      layout.push(w);redraw(w.id)
    }).disabled=layout.length>=24
    const undo=button(menu,'Undo change',()=>{
      if(!layoutDraft.undo.length)return
      layoutDraft.next=layoutDraft.undo.pop()
      render()
      home.querySelector('.layoutTools button:not(:disabled)')?.focus({preventScroll:true})
      message('Last layout change undone')
    })
    undo.disabled=!layoutDraft.undo.length
    // Treat one text editing session as one undo step.
    board.addEventListener('change',e=>{
      if(e.target.matches('input'))remember()
    })
    board.addEventListener('input',e=>{
      if(e.target.matches('input'))undo.disabled=false
    })
    button(menu,'Reset layout',()=>{next.layout=standardLayout();redraw()})
    button(menu,'Cancel',()=>{destination=null;finishDraft('Layout unchanged')})
    el(menu,'small','Drag a heading or use the move buttons. Removing a widget keeps its data.')

  }else if(!rearranging){
    if(grid.querySelector('.apps').arrange)button(menu,'Arrange shortcuts',grid.querySelector('.apps').arrange)
    button(menu,'Edit Home',()=>{
      if(localLists.pending()||!ready)return
      const before={...structuredClone(prefs),layout:structuredClone(layout)}
      layoutDraft={before,next:structuredClone(before),undo:[]}
      window.ridgeEditing=true;redraw()
    }).disabled=!ready
  }
  for(const [col,container] of cols.entries()){
    if(editing){
      const drop=button(container,'Column '+(col+1)+' · Drop here',()=>{if(from)move(from,col);else message('Choose a widget heading first.')})
      drop.ondragover=e=>e.preventDefault()
      drop.ondrop=e=>{e.preventDefault();if(from)move(from,col)}
    }
    const items=layout.filter(x=>x.col===col)
    for(const [index,w] of items.entries()){
      const blocked=(next||prefs).hidden?.includes(w.kind)
      const present=w.kind==='subscription'||available(w.kind)
      if((!present&&!prefs.layout)||(!editing&&(blocked||!present)))continue
      const slot=box(container,'widgetSlot')
      slot.dataset.widget=w.id
      if(editing){
        const controls=box(slot,'stack widgetControls')
        const grip=button(controls,'⠿ '+labels[w.kind],()=>{
          from=w;message('Choose a column or use the move buttons.')
        })
        grip.draggable=true
        grip.ondragstart=e=>{from=w;e.dataTransfer.setData('text/plain',w.id)}
        slot.ondragover=e=>{if(from)e.preventDefault()}
        slot.ondrop=e=>{e.preventDefault();if(from)move(from,col,w)}
        for(const [label,c,before,disabled] of [
          ['Left',col-1,null,col===0],['Right',col+1,null,col===2],
          ['Up',col,items[index-1],!index],['Down',col,items[index+2],index===items.length-1]
        ])button(controls,label,()=>move(w,c,before)).disabled=disabled
        if(w.kind==='subscription')subscriptions.controls(controls,w,redraw)
        if(w.kind==='tasks'){
          const pick=el(controls,'select');pick.ariaLabel='Widget list'
          const groups=localLists.groups()
          if(w.list&&!groups.some(g=>g.id===w.list)){
            const missing=el(pick,'option','List unavailable · Choose another')
            missing.value=w.list;missing.disabled=true
          }
          for(const g of groups)el(pick,'option',g.name).value=g.id
          pick.value=w.list||groups[0]?.id||''
          pick.onchange=()=>{w.list=pick.value;redraw(w.id)}
          select(controls,'Task limit',['3','5','8'],v=>{w.limit=Number(v);redraw(w.id)}).value=String(w.limit)
        }
        button(controls,'Remove',()=>{layout.splice(layout.indexOf(w),1);redraw()})
        if(blocked)button(controls,'Show on Home',()=>{next.hidden=next.hidden.filter(x=>x!==w.kind);redraw(w.id)})
        if(!available(w.kind))el(slot,'small','Source unavailable')
      }
      if(blocked||!present)continue
      const content=box(slot)
      content.inert=editing
      if(w.kind==='tasks')localLists.show(card(content,'Tasks','Tasks','checklist'),true,w)
      else if(w.kind==='downloads')downloads(content)
      else if(w.kind==='subscription')subscriptions.widget(content,w)
      else headlines(content,w.kind)
    }
    if(!container.children.length&&!editing)container.remove()
  }
  board.dataset.columns=board.children.length
  if(editing)scopedControls(grid,next,layoutDraft.before)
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
    banner(heading)
    meters(hero);servicesCard(grid)
    if(standalone){
      if(layoutDraft)grid.querySelector('.apps').inert=true
      homeWidgets(grid);balance();return
    }
    const bottom=box(grid,'spread'),workcol=box(bottom,'workcol'),feedcol=box(bottom,'feedcol'),ops=box(bottom,'ops')
    const visible=new Set()
    if(!hidden('projects')&&'kb' in (data.sources||{}))projectsCard(workcol,visible)
    const pinned=[]
    for(const id of prefs.pins||data.sources?.priority||[]){
      const matches=data.sources?.kb?.items?.filter(n=>n.name.startsWith(id+' '))||[]
      if(matches.length!==1)pinned.push({reason:id+(matches.length?' · Multiple matching documents':' · Document unavailable')})
      else if(!visible.has(matches[0].name))pinned.push(matches[0])
    }
    if(pinned.length){
      const notes=card(workcol,'Priority documents','Documents','projects')
      for(const n of pinned){
        if(n.reason)el(notes,'p',n.reason,'muted')
        else button(notes,n.name,()=>openNote(n.name),'project')
      }
    }
    if(!hidden('tasks')&&'tasks' in (data.sources||{}))checklist(workcol)
    headlines(feedcol,'news')
    if(!hidden('downloads')&&'rpc' in (data.sources||{}))downloads(ops)
    for(const key of ['tracker','tracker_day'])headlines(ops,key)
    for(const column of [...bottom.children])if(!column.children.length)column.remove()
    bottom.dataset.columns=bottom.children.length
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
    (isLive?'Host sample · ':'Sample · ')+new Date(data.at*1000).toLocaleTimeString('en-GB'):'Host unavailable'
  apply.hidden=!isLive
  if(isLive){const b=$('.tools button.active');apply.disabled=!b||b.disabled;apply.textContent=b?.textContent||'Refresh'}
}
apply.onclick=()=>{
  if(standalone&&localLists.pending()){message('Finish the task edit or cancel it first.');return}
  if(window.ridgeDirty()){reviewDraft();return}
  $('.tools button.active')?.click()
  if(standalone&&isLive){localLists.reload();subscriptions.reload()}
}
new MutationObserver(status).observe($('header'),{subtree:true,childList:true,characterData:true})
window.drawAssembly=()=>{
  dirty=()=>false
  document.body.classList.remove('hasDraft')
  const front=tab==='Home'
  document.title='Overlook · '+(front?'Home':current==='Launcher'?'Services':current)
  document.body.dataset.layout='ridge'
  document.body.classList.toggle('front',front)
  
  for(const b of document.querySelectorAll('#tabs button'))b.setAttribute('aria-pressed',b.textContent===tab)
  const sub=$('#subnav');sub.replaceChildren();sub.hidden=front||pages[tab].length<2
  home.hidden=!front
  if(!front)for(const n of pages[tab]){
    if(tab==='Feeds'&&!(({ 'Hacker News':'news',TorrentLeech:'tracker','Latest 24 hours':'tracker_day'})[n] in data.sources))continue
    const b=button(sub,n==='TorrentLeech'?'Latest 100':n,()=>jump(n));b.setAttribute('aria-pressed',n===current)
  }
  status()
  if(front){
    $('#stage').replaceChildren()
    const active=home.contains(document.activeElement)?document.activeElement:null
    const key=active&&(active.getAttribute('aria-label')||active.textContent)
    draw()
    if(key)[...home.querySelectorAll('button,a')].find(x=>(x.getAttribute('aria-label')||x.textContent)===key)?.focus({preventScroll:true})
  }
  if(search.value&&!results.hidden)lookup()
  return front
}
document.addEventListener('click',e=>{
  if(e.target.closest('#stage')&&current==='Attention'&&tab==='Infrastructure')
    for(const b of document.querySelectorAll('#subnav button'))b.setAttribute('aria-pressed',b.textContent===current)
})
window.ridgeProject=()=>selectedProject
window.projectView=project
window.clearProject=()=>jump('Projects')
if(standalone){
  document.body.classList.add('core')
  localLists.start(isLive,post,render)
  if(isLive)subscriptions.start()
}
if(isLive){loadPrefs();setInterval(()=>{if(tab==='Home'&&!rearranging&&!document.hidden)loadPrefs()},30000)}
if(!isLive&&!captured)activate(sample())
else if(imported)render()
else{status();el(home,'p','Waiting for the first observation…')}
})()
