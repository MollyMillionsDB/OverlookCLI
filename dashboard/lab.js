'use strict'
const $=s=>document.querySelector(s)
function el(parent,tag,value,cls){
  const n=document.createElement(tag)
  if(value!=null)n.textContent=value
  if(cls)n.className=cls
  parent.append(n)
  return n
}
const box=(p,c)=>el(p,'div',null,c)
function button(p,text,fn,cls){const b=el(p,'button',text,cls);b.onclick=fn;return b}
function select(p,label,options,fn){
  const s=el(p,'select');s.ariaLabel=label
  options.forEach(t=>el(s,'option',t))
  s.onchange=()=>fn(s.value)
  return s
}
function line(p,a,b,cls='muted'){
  const r=box(p,'line item');el(r,'span',a);el(r,'span',b,cls);return r
}
function meter(p,v){
  if(v!=null)box(box(p,'progress'),'progress-bar').style.width=Math.min(100,Math.max(0,v))+'%'
}
function stat(p,k,v,pct,cls){
  const r=box(p,'stat');el(r,'small',k);el(r,'strong',v,cls);meter(r,pct)
}
function detail(p,title,row){
  const d=el(p,'details');el(d,'summary',title)
  el(d,'pre',Object.entries(row).map(([k,v])=>k.replaceAll('_',' ')+'   '+v).join('\n'))
}
const tone=s=>['healthy','fresh','ok','current','active','waiting'].includes(s)?'accent':
  ['failed','unhealthy','dead','denied'].includes(s)?'bad':'warn'
const pct=n=>n==null?'—':n+'%'
const long=' · International collaboration and preservation archive 2026–2031'
let imported=null,data,mode,graphs=[],current='Overview',docs
function reset(){
  docs={'Work view':'# Work view\n## Projects\n- [active] Archive integrity\n- [active] Reading room\n- [active] Shared calendars\n- [planned] Offline access\n- [paused] Storage expansion\n- [done] Migrate catalog\n## Notes\nReview after next inventory.',
  'Task list':'# Task list\n- [ ] Review archive access\n- [ ] Check calendar export\n- [x] Inventory old volumes\n',
  'Library guide':'# Library guide\n## Access\nUse the reading room for shared documents.\n## Ownership\nThe catalog team maintains the archive.'}
}
reset()
function model(){
  if(imported)return imported
  const d=structuredClone(fixture)
  if(mode==='Failure'){
    d.checks[1].assessment='unhealthy'
    Object.assign(d.monitors[0],{last_health:'unhealthy',observed_count:2,stable_count:1,delivery_status:'pending'})
  }
  if(mode==='Stale') Object.assign(d.monitors[0],{age_s:740,freshness:'stale'})
  if(mode==='Partial'){
    d.coverage.relationships={status:'partial',reasons:['timeout']}
    d.relationships[0].systemd_complete=false
    d.relationships=d.relationships.filter(x=>x.relation!=='required_mount')
    d.coverage.monitors={status:'denied',reasons:['denied']};d.monitors=[]
    d.history.slice(20,32).forEach(p=>{p.cpu=null;p.memory=null})
  }
  if(mode==='Long data'){
    d.monitors[0].name+=long
    for(const a of [d.checks,d.docker,d.mounts,d.relationships])
      for(const row of a)for(const key of ['name','namespace','subject','via'])
        if(row[key]==='reader')row[key]='reader-with-an-extremely-long-container-identifier'
  }
  return d
}
function alerts(d){
  const list=[]
  for(const [k,v] of Object.entries(d.sources||{}))if(v===null&&!(k==='tasks'&&d.sources.kb===null))list.push('Source · '+k+' · '+(d.source_errors?.[k]||'source unavailable'))
  if(d.sources?.kb?.skipped)list.push('KB · '+d.sources.kb.skipped+' skipped')
  if(d.sources?.proxy?.status==='partial')list.push('Source · proxy coverage partial')
  const failures=new Map()
  for(const job of d.jobs||[]){
    if(job.issue&&job.watched&&job.issue!=='scheduler failed')list.push(job.name+' · '+job.issue)
    for(const service of job.failed_jobs||[])failures.set(service,service+' · recorded '+job.results[service]+' · '+job.name+' '+(job.schedule||'unknown'))
  }
  const affected=[]
  for(const [name,r] of Object.entries(d.coverage)){
    if(r.status==='ok')continue
    if(r.status==='partial'&&r.reasons?.length===1&&r.reasons[0]==='truncated'&&
       ['checks','relationships'].includes(name)&&d[name].some(c=>c.systemd_complete===false))
      affected.push(name)
    else list.push(name+' · '+r.status)
  }
  if(affected.length)list.push('Incomplete systemd inventory · '+affected.join(' and '))
  for(const r of d.audit||[])if(['different','partial','unknown'].includes(r.assessment))list.push(r.domain+' inventory · '+r.assessment)
  for(const m of d.monitors){
    if(m.freshness!=='fresh')list.push(m.name+' · '+m.freshness)
    if(m.last_health!=='healthy')list.push(m.name+' · last '+m.last_health)
    if(m.delivery_status!=='current')list.push(m.name+' · delivery '+m.delivery_status)
    if(m.unknown_count)list.push(m.name+' · '+m.unknown_count+' unknown')
  }
  for(const c of d.checks)if(['unhealthy','failed','restarting','dead'].includes(c.assessment))if(!failures.has(c.name))failures.set(c.name,c.name+' · '+c.assessment)
  return [...failures.values(),...list]
}
function overview(p){
  const g=box(p,'grid'),issues=alerts(data),h=data.history.at(-1),cs=containersOf(data)
  stat(g,'Attention',issues.length,null,issues.length?'warn':'accent')
  const checked=cs.filter(r=>r.health||['healthy','unhealthy','starting'].includes(r.assessment))
  stat(g,'Healthy containers',checked.length?checked.filter(r=>(r.health||r.assessment)==='healthy').length+' of '+cs.length:'—')
  if(cs.length)stat(g,'Check coverage',Math.round(100*checked.length/cs.length)+'%',100*checked.length/cs.length)
  stat(g,'CPU usage',pct(h?.cpu),h?.cpu)
  stat(g,'Memory used',pct(h?.memory),h?.memory)
  if(!cs.length)el(p,'p','No container evidence in this sample.','warn')
  if(cs.length)el(p,'p',cs.length+' containers · '+cs.filter(c=>c.assessment==='running_unchecked').length+' running without a check result · '+cs.filter(c=>!c.assessment).length+' unassessed.','muted')
  displayIssues(p,issues.slice(0,5))
  if(issues.length>5)el(p,'small','See Attention for all '+issues.length+' entries.')
}
function displayIssues(p,issues){
  for(const t of issues){
    const failure=/ · (failed|unhealthy|dead|recorded|restarting|overdue|scheduler inactive)|last unhealthy/.test(t)
    el(p,'div',(failure?'Problem · ':t.startsWith('Source')?'':'Review · ')+t,(failure?'bad':'warn')+' note')
  }
}
function host(p){
  const h=data.host[0],s=data.history.at(-1),g=box(p,'grid')
  if(!h)return el(p,'p','Host unavailable')
  stat(g,'Logical CPUs',h.cpus);stat(g,'Uptime',(h.uptime_s/86400).toFixed(1)+' days')
  stat(g,'Available memory',(h.available_kib/2**20).toFixed(1)+' GiB')
  stat(g,'Root used',s?.total?Math.round(s.used/2**30)+' / '+Math.round(s.total/2**30)+' GiB':'Unknown',s?.total?100*s.used/s.total:null)
  line(p,h.os,h.kernel+' · '+h.arch)
  for(const r of data.checks.filter(r=>r.kind==='pressure'&&r.sample==='some'))
    line(p,r.name.toUpperCase()+' pressure · 60s',pct(r.avg60))
}
let metric='CPU',duration='15 min',charts=[]
function chart(p){
  const metrics={'CPU':'cpu','Memory':'memory','CPU pressure':'cpu_psi','I/O pressure':'io_psi','Memory pressure':'memory_psi'}
  const bar=box(p,'stack'),key=select(bar,'Metric',Object.keys(metrics),draw),span=select(bar,'Window',['360 min','60 min','15 min','5 min'],draw)
  key.value=metric;span.value=duration
  const area=box(p,'plot'),caption=el(p,'small')
  let plot
  function draw(){
    metric=key.value;duration=span.value
    const end=data.history.at(-1)?.at,start=end-parseInt(duration)*60,field=metrics[metric]
    const rows=data.history.filter(s=>s.at>=start),values=rows.map(s=>s[field]).filter(Number.isFinite)
    plot?.destroy();charts=charts.filter(c=>c!==plot);area.replaceChildren()
    area.hidden=values.length<2
    caption.textContent=values.length+' readings · '+(values.length?'latest '+pct(rows.at(-1)[field]):'No values for this metric')
    if(area.hidden){caption.textContent+=' · Waiting for more samples';return}
    const clock=x=>new Date(x*1000).toISOString().slice(11,19)
    caption.textContent+=' · low '+pct(Math.min(...values))+' · mean '+pct((values.reduce((a,b)=>a+b)/values.length).toFixed(1))+' · high '+pct(Math.max(...values))+' · UTC'
    const points=[]
    for(const s of rows){
      const last=points.at(-1)
      if(last&&s.at-last.x>(data.live?35:120))points.push({x:last.x+1,y:null})
      points.push({x:s.at,y:s[field]??null})
    }
    plot=new Chart(el(area,'canvas'),{type:'line',data:{datasets:[{label:metric+' %',data:points,borderColor:'#74e0bd',backgroundColor:'#74e0bd17',fill:true,borderWidth:2,pointRadius:values.length<20?3:0}]},
      options:{animation:false,maintainAspectRatio:false,interaction:{intersect:false,mode:'nearest',axis:'x'},
        plugins:{legend:{display:false},tooltip:{callbacks:{title:items=>clock(items[0].parsed.x)+' UTC'}}},
        scales:{x:{type:'linear',min:rows[0].at,max:end,ticks:{callback:clock,maxTicksLimit:6,color:'#aabfd1'}},
          y:{min:0,max:field.includes('psi')?Math.max(1,...values):100,ticks:{color:'#aabfd1',callback:x=>x+'%'},grid:{color:'#304153'}}}}})
    charts.push(plot)
  }
  draw()
}
function containersOf(d){
  const found=new Map()
  for(const row of d.docker)found.set(row.name,{...row,kind:'container'})
  for(const row of d.checks)if(row.kind==='container')
    found.set(row.name,{...found.get(row.name),...row})
  for(const row of d.connections||[])if(row.container&&!found.has(row.container))
    found.set(row.container,{kind:'container',name:row.container})
  for(const row of d.usage||[])if(!found.has(row.name))
    found.set(row.name,{kind:'container',name:row.name,observation:'Usage sample only · inventory may have changed'})
  return [...found.values()].sort((a,b)=>a.name.localeCompare(b.name))
}
function absence(key){
  const state=data.coverage[key]
  if(!state||state.status==='missing')return 'Not inspected'
  return state.status==='ok'?'None observed':'Unknown · '+[state.status,...state.reasons].join(' · ')
}
function facts(c){
  const links=(data.connections||[]).filter(r=>r.container===c.name)
  const usage=data.usage?.find(r=>r.name===c.name)
  return {...c,project:c.project||absence('docker'),
    health:c.health||(c.assessment==='running_unchecked'?'Running · no check result':'Unknown'),
    networks:links.filter(r=>r.kind==='network').map(r=>r.resource).join(', ')||absence('connections'),
    published:links.filter(r=>r.kind==='published').map(r=>r.address+':'+r.port+' → '+r.resource).join(', ')||absence('connections'),
    binds:links.filter(r=>r.kind==='bind').map(r=>r.resource+' → '+r.destination+(r.readonly?' ro':' rw')).join('\n')||absence('connections'),
    usage:usage?usage.cpu+' CPU · '+usage.memory:c.state&&c.state!=='running'?'Not applicable':absence('usage')}
}
function endpoints(p){
  for(const key of ['interfaces','listeners','published']){
    const rows=key==='published'?(data.connections||[]).filter(r=>r.kind===key):(data[key]||[])
    el(p,'div',key+' · '+rows.length,'over mt-3')
    if(!rows.length)el(p,'small',absence(key==='published'?'connections':key))
    for(const r of rows){
      if(key==='interfaces')line(p,r.name+' · '+r.state,r.addresses?.join(', ')||'No addresses observed')
      else line(p,r.address+' : '+r.port,r.container?r.container+' → '+r.resource:r.protocol+' · '+r.state)
    }
  }
  el(p,'small','Local sockets and published ports do not establish external reachability or application health.')
}
function inventory(p){
  const b=box(p,'stack'),q=el(b,'input');q.placeholder='Filter by name or project'
  const s=select(b,'Kind',['All','Containers','Units'],draw),list=box(p,'bounded')
  q.oninput=draw
  function draw(){
    list.replaceChildren()
    const rows=[...containersOf(data),...data.checks.filter(r=>r.kind==='unit')]
    for(const c of rows){
      if(s.selectedIndex&&c.kind!==s.value.toLowerCase().slice(0,-1))continue
      if(!(c.name+' '+(c.project||'')).toLowerCase().includes(q.value.toLowerCase()))continue
      detail(list,c.name+' · '+(c.assessment||c.state||'unknown').replaceAll('_',' '),c.kind==='container'?facts(c):c)
    }
    if(!list.children.length)el(list,'p',q.value?'No matches':absence('checks'))
  }draw()
}
function mounts(p){
  el(p,'p','Capacity is sampled on local root only.','muted')
  for(const disk of data.devices||[])line(p,disk.name+' · '+disk.type,(disk.bytes/2**30).toFixed(2)+' GiB')
  if(!data.devices?.length)line(p,'Block devices',absence('devices'))
  const groups=new Map()
  for(const m of data.mounts){
    if(!groups.has(m.namespace))groups.set(m.namespace,[])
    groups.get(m.namespace).push(m)
  }
  for(const [name,rows] of groups){
    const section=el(p,'details')
    section.open=name==='host'||rows.some(m=>m.present===false)
    el(section,'summary',name+' · '+rows.length+' entries')
    for(const m of rows)if(m.present===false)line(section,m.namespace+' · '+m.target,'Not observed','warn')
  else detail(section,m.target+'  /  '+m.type+'  /  '+(m.readonly?'ro':'rw'),m)
  }
  el(p,'p','Shared views','over')
  for(const e of data.relationships.filter(e=>e.via))line(p,e.via+' → '+e.subject,e.view+' · inferred')
}
function monitoring(p){
  const fleet=containersOf(data),grid=box(p,'grid')
  stat(grid,'Containers',fleet.length)
  stat(grid,'Healthy',fleet.filter(x=>x.assessment==='healthy').length)
  stat(grid,'Running unchecked',fleet.filter(x=>x.assessment==='running_unchecked').length)
  stat(grid,'Failed units',data.checks.filter(x=>x.kind==='unit'&&x.assessment==='failed').length)
  el(p,'div','Monitor state at observation','over')
  if(!data.monitors.length)el(p,'p','No monitor evidence · '+data.coverage.monitors.status,'warn')
  for(const m of data.monitors){
    line(p,m.name,m.freshness+' · '+m.age_s+'s',tone(m.freshness))
    line(p,'Last health',m.last_health,tone(m.last_health));line(p,'Delivery',m.delivery_status,tone(m.delivery_status))
    const g=box(p,'grid')
    for(const k of ['observed','stable','unknown'])stat(g,k,m[k+'_count']??'—')
  }
  const timers=data.jobs||data.checks.filter(c=>c.name?.endsWith('.timer')).map(c=>({name:c.name,schedule:c.assessment,last:c.last_trigger,next:c.next_trigger,results:{}}))
  el(p,'div','Native schedules · '+timers.length,'over')
  if(data.inventory_at)el(p,'small','Schedule sample · '+new Date(data.inventory_at*1000).toLocaleString())
  const rest=el(p,'details')
  el(rest,'summary','Other loaded timers · '+timers.filter(j=>!j.watched&&!j.failed_jobs?.length&&j.issue!=='scheduler failed').length)
  for(const job of timers){
    const priority=job.watched||job.failed_jobs?.length||job.issue==='scheduler failed'
    const row=el(priority?p:rest,'details');row.open=!!priority
    el(row,'summary',job.name+' · '+(job.schedule||'unknown')+(job.issue?' · '+job.issue:'')+(job.failed_jobs?.length?' · job error':''),job.failed_jobs?.length?'bad':job.issue?'warn':'')
    line(row,'Scheduler',job.schedule||'Unknown')
    line(row,'Last trigger',job.last||'Unknown')
    line(row,'Next calendar trigger',job.next||'Not reported')
    for(const [service,result] of Object.entries(job.results))line(row,service+' · recorded result',result)
    if(!Object.keys(job.results).length)el(row,'small','No linked job evidence')
  }
  p.append(rest)
  el(p,'p','A successful job result does not verify backup contents or restore capability.','muted')
  el(p,'small','Last recorded results only. Native monitoring owns notifications.')
}
function coverage(p){
  const all=containersOf(data),links=imported?data.sources?.services||[]:config
  const proxy=data.sources?.proxy
  if(proxy)detail(p,'Declared proxy routes · '+proxy.routes.length+' · '+proxy.status,{limitations:proxy.limitations,issues:proxy.issues,...Object.fromEntries(proxy.routes.map((r,i)=>[i,r.url+' → '+r.upstream]))})
  const mapped=new Set(links.map(entry=>entry[imported?3:4]).filter(Boolean))
  const unmapped=all.filter(c=>!mapped.has(c.name)).map(c=>c.name)
  const unmatched=[...mapped].filter(name=>!all.some(c=>c.name===name))
  detail(p,'Launcher · '+links.length+' URLs · '+unmapped.length+' containers without confirmed links',{
    unclassified:unmapped.join(', ')||'None observed','configured but unseen':unmatched.join(', ')||'None observed'})
  for(const row of data.audit||[])detail(p,row.domain.replaceAll('_',' ')+' · '+row.assessment,row)
  if(data.audit?.length)el(p,'p','This comparison uses an additional inventory pass. Changes between samples are possible.','muted')
  if(!data.audit?.length)line(p,'Independent audit',absence('audit'))
  el(p,'small','Comparisons are point-in-time. Unit files may include templates and aliases. A missing link is not a service failure.')
  if(data.version)line(p,'Installed CLI',data.version)
  const later=all.filter(c=>c.observation)
  if(later.length)line(p,'Usage only · possible inventory change',later.map(c=>c.name).join(', '),'warn')
  if(data.scope){
    detail(p,'Scope · mounted namespaces',data.scope.mounts)
    detail(p,'Scope · broad search',data.scope.inventory)
    line(p,'Inventory captured',new Date(data.inventory_at*1000).toISOString())
  }
  for(const [name,value] of Object.entries(data.sources||{}))
    line(p,name,value==null?(data.source_errors?.[name]||'unavailable'):(name==='kb'&&value.origin||'loaded'),value==null?'warn':'accent')
  for(const [name,c] of Object.entries(data.coverage))line(p,name,[c.status,...c.reasons].join(' · '),tone(c.status))
  for(const r of [...data.relationships,...data.checks])if(r.relation==='coverage'||r.kind==='coverage')detail(p,'Scope · '+(r.relation?'relationships':'checks'),r)
}

function topology(p){
  const bar=box(p,'stack'),filter=select(bar,'Evidence',['All evidence','Observed','Declared','Inferred','Native'],draw)
  const focus=select(bar,'Focus',['All nodes','Upstream','Downstream','Both directions'],highlight)
  focus.selectedIndex=3
  const grouping=select(bar,'Group containers',['Containers','Compose projects'],draw)
  const layer=select(bar,'Topology view',['Storage','Network membership','Published ports','All binds','Native units','Proxy routes'],draw)
  const unit=select(bar,'Native unit',Array.from(new Set(data.checks.filter(r=>r.kind==='unit').map(c=>c.name).concat((data.connections||[]).filter(r=>r.unit).map(r=>r.unit)))).sort(),draw)
  const pick=select(bar,'Select node',['Select a node…'],()=>{node=cy.getElementById(pick.value);if(!node.length)node=null;highlight()})
  const palette=getComputedStyle(p),color=k=>palette.getPropertyValue('--map-'+k).trim()
  const colors={Observed:color('observed'),Declared:color('declared'),Inferred:color('inferred'),Native:color('native')}
  const hint=el(p,'div',null,'muted')
  hint.setAttribute('aria-live','polite')
  const area=box(p,'map'),tools=box(p,'stack')
  const legend=box(p,'stack map-key')
  for(const [kind,value] of Object.entries(colors)){
    const item=el(legend,'span',null,'muted')
    el(item,'b',kind==='Inferred'?'┄→ ':'⟶ ').style.color=value
    el(item,'span',kind==='Native'?'systemd':kind)
  }
  const help=el(p,'details')
  el(help,'summary','How to read this map')
  for(const [title,desc] of [
    ['Boxes','Green shows storage paths, blue shows containers or projects, and purple shows systemd units.'],
    ['Views','Storage uses the selected paths. All binds includes declared sources outside those paths. Native units shows one hop around the selected unit. Network membership does not prove traffic.'],
    ['Direction','Follow arrows downstream to possible consumers. Trace them upstream to find resources a service may depend on.'],
    ['Parallel arrows','Observed means a mount was visible. Declared means a bind was configured. Both may describe the same connection.'],
    ['Dashed arrows','An indirect connection through a shared view is inferred. Actual file use is unknown.'],
    ['systemd','Unit relationships include startup order and optional dependencies. Click an arrow for its exact evidence.'],
    ['Explore','Drag the background to pan, scroll to zoom, or use Fit. Filtering evidence changes which paths can be traced.']
  ]){const row=el(help,'p',null,'muted');el(row,'strong',title+' · ');el(row,'span',desc)}
  const info=box(p)
  let cy,node
  button(tools,'−',()=>cy?.zoom(cy.zoom()/1.25));button(tools,'+',()=>cy?.zoom(cy.zoom()*1.25))
  button(tools,'Fit',()=>cy?.fit(undefined,32))
  button(tools,'Clear',()=>{node=null;highlight()})
  function highlight(){
    if(!cy)return
    info.replaceChildren();cy.elements().removeClass('dim chosen')
    focus.disabled=!node?.isNode()||layer.selectedIndex===1
    pick.selectedIndex=0
    if(!node){
      if(layer.selectedIndex===1){hint.textContent='Lines show membership only. Select a network to highlight its members.';return}
      hint.textContent=cy.nodes().length?'Select a box or choose a node above to enable direction. Click an arrow for evidence.':'No connections match this filter.'
      return
    }
    if(node.isNode())pick.value=node.id()
    let keep=node
    if(node.isNode()){
      if(layer.selectedIndex===1)keep=node.closedNeighborhood()
      else if([1,3].includes(focus.selectedIndex))keep=keep.union(node.predecessors())
      if(layer.selectedIndex!==1&&[2,3].includes(focus.selectedIndex))keep=keep.union(node.successors())
      if(layer.selectedIndex!==1&&!focus.selectedIndex)keep=cy.elements()
      const count=keep.nodes().length-1
      const meaning=layer.selectedIndex===1?'direct associations':['all other nodes','possible upstream dependencies','possible downstream consumers','connected nodes'][focus.selectedIndex]
      hint.textContent=node.data('label')+' · '+count+' '+meaning
    }else{
      keep=node.union(node.connectedNodes())
      hint.textContent=node.source().data('label')+(layer.selectedIndex===1?' · ':' → ')+node.target().data('label')+' · '+node.data('kind')
    }
    cy.elements().difference(keep).addClass('dim');node.addClass('chosen')
    el(info,'b',node.data('label')||node.data('kind'))
    if(node.data('type')==='project')
      line(info,'Project members',data.docker.filter(d=>d.project===node.data('label')).map(d=>d.name).join(', '))
    if(node.data('type')==='container'){
      const c=containersOf(data).find(c=>c.name===node.data('label'))
      if(c)detail(info,'Container details',facts(c))
      if(!node.degree())el(info,'small','No links in this view. Other relationships may be unknown.')
    }
    const rows=node.isNode()?node.connectedEdges().intersection(keep):node
    rows.forEach(e=>detail(info,e.data('row').relation+' · '+e.data('row').subject,e.data('row')))
  }
  function draw(){
    if(cy){cy.destroy();graphs=graphs.filter(g=>g!==cy)}
    node=null
    pick.length=1
    const nodes=new Map(),edges=[]
    const id=(type,name)=>{
      if(grouping.selectedIndex && type==='container'){
        const project=data.docker.find(c=>c.name===name)?.project
        if(project){type='project';name=project}
      }
      const key=type+':'+name
      nodes.set(key,{data:{id:key,label:name,type}})
      return key
    }
    function edge(source,target,kind,row){edges.push({data:{source,target,kind,row,color:colors[kind]}})}
    const view=layer.selectedIndex
    unit.hidden=view!==4
    filter.hidden=view!==0
    grouping.hidden=view===4
    legend.hidden=view!==0
    if(view!==4)for(const c of containersOf(data))id('container',c.name)
    if(view===4&&unit.value)id('unit',unit.value)
    for(const r of data.connections||[]){
      const row={...r,relation:r.kind,subject:r.container||r.unit}
      if(view===1&&r.kind==='network')edge(id('network',r.resource),id('container',r.container),'Observed',row)
      if(view===2&&r.kind==='published')edge(id('container',r.container),id('endpoint',r.address+':'+r.port+'/'+r.resource.split('/')[1]),'Observed',row)
      if(view===3&&r.kind==='bind')edge(id('path',r.resource),id('container',r.container),'Declared',row)
      if(view===4&&r.unit&&(r.unit===unit.value||r.resource===unit.value)){
        const pair=[id('unit',r.resource),id('unit',r.unit)]
        if(r.kind==='Triggers')pair.reverse()
        edge(...pair,'Native',row)
      }
    }
    if(view===5)for(const r of data.sources?.proxy?.routes||[])
      edge(id(data.docker.some(c=>c.name===r.upstream)?'container':'upstream',r.upstream),id('url',r.url),'Declared',{...r,relation:'Configured proxy',subject:r.host})
    if(view===0)for(const r of data.relationships){
      const kind=({observed_mount:'Observed',declared_bind:'Declared',inferred_via_shared_view:'Inferred'})[r.relation]||
        (/^(required|wanted|bound|ordering)_(path|mount)$/.test(r.relation)?'Native':null)
      if(!kind||filter.selectedIndex&&filter.value!==kind)continue
      const start=id('path',r.query),target=id(kind==='Native'?'unit':'container',r.subject)
      if(kind==='Inferred'){
        const via=id('container',r.via),view=id('path',r.view)
        edge(start,via,kind,r);edge(via,view,kind,r);edge(view,target,kind,r)
      }else edge(start,target,kind,r)
    }
    for(const {data:n} of nodes.values())el(pick,'option',n.label+' · '+n.type).value=n.id
    if(edges.length>800||nodes.size>400){
      hint.textContent='Map exceeds the interactive limit. Narrow the discovery scope. Inventory remains available.'
      focus.disabled=true;pick.disabled=true;info.replaceChildren();cy=null;return
    }
    pick.disabled=false
    cy=cytoscape({container:area,elements:[...nodes.values(),...edges],minZoom:.15,maxZoom:3,
      style:[
        {selector:'node',style:{label:'data(label)',color:color('ink'),'font-size':12,'text-valign':'center',shape:'roundrectangle',width:122,height:46,'background-color':color('container'),'text-wrap':'ellipsis','text-max-width':112}},
        {selector:'node[type="path"]',style:{'background-color':color('path')}},
        {selector:'node[type="unit"]',style:{'background-color':color('unit')}},
        {selector:'edge',style:{width:2,'curve-style':'bezier','target-arrow-shape':view===1?'none':'triangle','line-color':'data(color)','target-arrow-color':'data(color)'}},
        {selector:'edge[kind="Inferred"]',style:{'line-style':'dashed'}},
        {selector:'.dim',style:{opacity:.18}},{selector:'node.chosen',style:{'border-color':'white','border-width':2}}],
      layout:{name:'breadthfirst',directed:view!==1,padding:26,spacingFactor:1.04}})
    graphs.push(cy)
    const graph=cy
    const resize=new ResizeObserver(()=>{if(!graph.destroyed())graph.resize().fit(undefined,28)})
    resize.observe(area)
    graph.on('destroy',()=>resize.disconnect())
    cy.on('tap',e=>{node=e.target===cy?null:e.target;highlight()})
    highlight()

  }
  draw()
}
const config=[
  ['Cinema','Media','M6 4L20 12 6 20Z','https://cinema.example.invalid','cinema'],
  ['Transfers','Media','M12 3V16M6 10L12 16 18 10M4 20H20','https://transfer.example.invalid','transfer'],
  ['Notes','Workspace','M5 3H19V21H5ZM8 8H16M8 12H16','https://notes.example.invalid','notes'],
  ['File sync','Workspace','M4 12A8 8 0 0 1 18 7L20 9M20 4V9H15M20 12A8 8 0 0 1 6 17L4 15M4 20V15H9','https://sync.example.invalid','sync']]
function services(p){
  const bar=box(p,'stack'),q=el(bar,'input');q.placeholder='Search services and KB';q.oninput=draw
  const list=box(p)
  function draw(){
    list.replaceChildren()
    const matches=t=>t.toLowerCase().includes(q.value.toLowerCase())
    const live=(imported?.sources?.services||[]).map(([name,group,url,container,icon])=>[name,group,config[icon??2][2],url,container])
    const entries=launcher(imported?live:config,data)
    for(const group of new Set(entries.map(e=>e.group))){
      const rows=entries.filter(e=>e.group===group&&matches(e.name+' '+group+' '+e.container+' '+e.url))
      if(!rows.length)continue
      el(list,'div',group,'over');const g=box(list,'grid')
      for(const r of rows){
        const a=el(g,'a',null,'tile');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer'
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
        svg.setAttribute('width',28);svg.setAttribute('height',28)
        const icon=document.createElementNS(svg.namespaceURI,'path')
        icon.setAttribute('d',r.icon);icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width',2);icon.setAttribute('fill','none')
        svg.append(icon);a.append(svg)
        el(a,'b',r.name+(mode==='Long data'?long:''));el(a,'small',r.container||'Backend unresolved','d-block');if(r.container)el(a,'small','● '+r.status.replaceAll('_',' '),tone(r.status))
      }
    }
    const shortcuts=new Set(entries.map(r=>r.container))
    const unclassified=containersOf(data).filter(c=>!shortcuts.has(c.name)&&matches(c.name+' '+(c.project||'')))
    if(unclassified.length){
      const section=el(list,'details')
      section.open=!!q.value
      el(section,'summary','Containers without a confirmed URL mapping · '+unclassified.length)
      el(section,'small','An address may already appear above. Host aliases and shared backends can hide the container identity.')
      for(const c of unclassified)detail(section,c.name+' · '+(c.project||'Unclassified'),facts(c))
    }
    if(q.value&&imported)for(const item of data.sources?.kb?.items||[])
      if(matches(item.name+' '+item.home))line(list,item.name,item.home)
    if(q.value)for(const [name,md] of Object.entries(docs))if(matches(name+' '+md))detail(list,'KB · '+name,{document:md})
    if(!list.children.length)el(list,'p','No local matches')
  }draw()
  el(p,'small','Status describes the backing container. HTTP availability is untested.')
}
function transferPanel(p){
  const rows=transfers(imported?data.sources.rpc:{result:'success',arguments:{torrents:['Debian live','Open movies','Public domain books','Map tiles','Linux archive','Museum audio'].map((name,i)=>({
    name:name+(mode==='Long data'?long:''),percentDone:[.72,.38,1,.91,1,1][i],status:[4,4,6,4,0,6][i],
    rateDownload:[12,5,0,2,0,0][i]*1048576,rateUpload:i===4?0:i*125000,uploadRatio:[.8,.12,4.1,-1,7.2,2][i]}))}})
  const s=select(box(p,'stack'),'Order',['Active','Best ratio','Lowest ratio'],draw),list=box(p)
  function draw(){
    list.replaceChildren()
    const sorted=s.selectedIndex?rows.filter(r=>r.ratio!=null).sort((a,b)=>(a.ratio-b.ratio)*(s.selectedIndex===1?-1:1)):rows.filter(r=>r.active)
    if(!sorted.length)el(list,'p','No matching transfers','muted')
    for(const r of sorted.slice(0,5)){
      line(list,r.name,Math.round(r.progress)+'%','accent');meter(list,r.progress)
      el(list,'small','↓ '+(r.down/1048576).toFixed(1)+' MiB/s   ↑ '+(r.up/1024).toFixed(0)+' KiB/s   ·   Ratio '+(r.ratio??'—'))
    }
  }draw()
}
function news(p,priv){
  const titles=priv?['Open film collection','Creative Commons sound library','Public domain archive','Regional maps']:
    ['Designing tools that last','Inside a compressed filesystem','How a kernel schedules work','Preserving the early web']
  const rows=imported?data.sources[priv?'tracker':'news']:feed('<rss><channel>'+titles.map(t=>'<item><title>'+t+'</title></item>').join('')+'</channel></rss>',priv)
  if(!rows.length)el(p,'p','No headlines')
  const more=el(p,'details')
  el(more,'summary','Show '+Math.max(0,rows.length-5)+' more')
  rows.forEach((r,i)=>{
    const row=box(i<5?p:more,'headline'),article=!priv&&/^https?:\/\//.test(r.article||'')
    const title=el(row,article?'a':'b',r.title+(mode==='Long data'?long:''))
    if(article){title.href=r.article;title.rel='noopener noreferrer';title.target='_blank'}
    const meta=el(row,'small',[r.published?Math.max(0,Math.floor(((data.generated||data.at)-r.published)/3600))+'h ago':'',r.domain].filter(Boolean).join(' · '))
    if(!priv&&r.url&&/^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/.test(r.url)){const a=el(meta,'a',' Discussion');a.href=r.url;a.rel='noreferrer';a.target='_blank'}
  })
  if(rows.length>5)p.append(more);else more.remove()
  el(p,'small',priv?'Private feed · titles only':imported?'Hacker News · captured':'Sample headlines · offline')
}
function work(p){
  if(imported){
    const kb=data.sources.kb,items=kb.items.filter(x=>x.status)
    const labels=[...new Set(['in-progress','done',...items.map(r=>r.status),'All'])]
    const bar=box(p,'stack'),s=select(bar,'Project status',labels,drawActual)
    const area=select(bar,'Topic',['All topics',...new Set(items.map(x=>x.home).sort())],drawActual)
    const q=el(bar,'input');q.placeholder='Search projects';q.oninput=drawActual
    const list=box(p,'bounded')
    function drawActual(){
      list.replaceChildren()
      const rows=items.filter(r=>(s.value==='All'||r.status===s.value)&&(!area.selectedIndex||area.value===r.home)&&
        (r.name+' '+r.home).toLowerCase().includes(q.value.toLowerCase()))
      el(list,'small',rows.length+' of '+items.length+' status-tagged notes · '+kb.skipped+' skipped during collection')
      for(const row of rows){
        if(kb.docs?.[row.name])detail(list,row.name+' · '+row.status,{topic:row.home,excerpt:kb.docs[row.name]})
        else line(list,row.name,row.home+' · '+row.status)
      }
      if(!rows.length)el(list,'p','No matching projects.')
      el(list,'small','Excluded from projects · '+(kb.items.length-items.length)+' other KB notes have no status.')
    }
    drawActual();return
  }
  const s=select(box(p,'stack'),'Project status',['Active','Planned','Paused','Done','All'],draw),list=box(p)
  function draw(){list.replaceChildren();for(const r of projects(docs['Work view']))
    if(s.value==='All'||r.status===s.value.toLowerCase())line(list,r.name+(mode==='Long data'?long:''),r.status,'accent')}
  draw()
}
function knowledge(p){
  const bar=box(p,'stack'),doc=select(bar,'Document',Object.keys(docs),draw),frag=el(bar,'select')
  frag.ariaLabel='Section';frag.onchange=show
  const out=box(p,'reading')
  function show(){
    out.replaceChildren()
    for(const line of excerpt(docs[doc.value],frag.selectedIndex?frag.value:'').split('\n')){
      if(!line.trim())continue
      const tag=/^#{1,4} /.test(line)?'h3':'p'
      const block=el(out,tag)
      for(const part of line.replace(/^#{1,4} /,'').replace(/^- /,'• ').split(/(\*\*[^*]+\*\*|`[^`]+`)/g)){
        if(part.startsWith('**')&&part.endsWith('**'))el(block,'strong',part.slice(2,-2))
        else if(part.startsWith('`')&&part.endsWith('`'))el(block,'code',part.slice(1,-1))
        else block.append(part)
      }
    }
  }
  function draw(){frag.replaceChildren();el(frag,'option','All available sections')
    for(const m of docs[doc.value].matchAll(/^## (.+)$/gm))el(frag,'option',m[1]);show()}
  draw()
}
function taskPanel(p){
  if(imported?.live){
    el(p,'small','Read-only · edit the shared checklist in the KB')
    const rows=tasks(docs['Task list'])
    if(!rows.length)el(p,'p','No checklist items')
    for(const t of rows)line(p,t.title,t.done?'Done':'Open',t.done?'muted':'accent')
    return
  }
  const key='Task list',expected=docs[key],form=el(p,'form',null,'stack'),input=el(form,'input')
  input.placeholder='Add a task';input.maxLength=160;input.required=true
  el(form,'button','Add','active')
  const msg=el(p,'small','Sandbox Markdown · no KB writes')
  function change(op,value){
    try{docs[key]=edit(docs[key],expected,op,value);render()}
    catch(e){msg.textContent=e.message}
  }
  form.onsubmit=e=>{e.preventDefault();change('add',input.value)}
  for(const done of [false,true]){
    el(p,'div',done?'Completed':'Open','over mt-3')
    for(const t of tasks(expected).filter(t=>t.done===done)){
      const r=box(p,'line item'),label=el(r,'label',null,'stack'),c=el(label,'input')
      c.type='checkbox';c.checked=done;c.style.minWidth='0';c.style.flex='none';c.onchange=()=>change('toggle',t.index)
      el(label,done?'s':'span',t.title+(mode==='Long data'?long:''))
      button(r,'Remove',e=>{if(e.target.textContent==='Confirm')change('remove',t.index);else e.target.textContent='Confirm'})
    }
  }
  detail(p,'View Markdown',{source:expected})
}
const groups={
  Infrastructure:{Overview:overview,'Host & capacity':host,History:chart,Inventory:inventory,Network:endpoints,Mounts:mounts,Monitoring:monitoring,
    Attention:p=>{const a=alerts(data);if(!a.length)el(p,'p','No reported issues in this sample.','accent');displayIssues(p,a)},
    Coverage:coverage,Topology:topology},
  Services:{Launcher:services,Transmission:transferPanel},
  Feeds:{TorrentLeech:p=>news(p,true),'Hacker News':p=>news(p,false)},
  Work:{Projects:work,Tasks:taskPanel},Knowledge:{Documents:knowledge}}
const panels=Object.assign({},...Object.values(groups))
for(const [group,items] of Object.entries(groups)){
  el($('nav'),'h3',group)
  for(const name of Object.keys(items)){
    button($('nav'),name,()=>{current=name;render()})
    el($('#pair'),'option',name)
  }
}
const file=$('#sample')
file.onchange=async()=>{
  const f=file.files[0];if(!f)return
  try{
    if(f.size>12582912)throw Error()
    const d=JSON.parse(await f.text())
    if(!Number.isSafeInteger(d.at)||!d.history?.length||d.history.at(-1).at!==d.at||
       !['host','docker','checks','mounts','monitors','relationships'].every(k=>Array.isArray(d[k])&&d.coverage[k].status))throw Error()
    activate(d)
  }catch{ $('#reset').click();$('footer').textContent='Invalid dashboard sample. Use the output of dashboard.sample.' }
}
function activate(d){
    imported=d
    docs={...d.sources?.kb?.docs}
    if(typeof d.sources?.tasks==='string')docs['Task list']=d.sources.tasks
    $('footer').textContent='Private snapshot · no automatic refresh or writes. Reset for synthetic data.'
    const age=Date.now()/1000-d.at
    $('#scenario').value=age<0||age>180?'Stale':'Normal';$('#scenario').disabled=true
    $('header .tag').textContent='Local snapshot · '+d.environment
    $('header span:last-child').textContent=new Date(d.at*1000).toISOString()
    if(d.live){
      $('header .tag').textContent='Live lab · SSH'
      $('footer').textContent='Host every 15s · monitors every minute · inventory every 5 min. Interactive panels hold their view until Refresh.'
    }
    render()
}
function render(){
  if(location.protocol==='http:'&&!imported&&$('#reset').hidden)return
  charts.forEach(c=>c.destroy());charts=[]
  graphs.forEach(g=>g.destroy());graphs=[]
  mode=$('#scenario').value;data=model()
  const stage=$('#stage');stage.style.width=$('#size').value;stage.replaceChildren()
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.textContent===current))
  for(const name of new Set([current,$('#pair').value].filter(Boolean))){
    const p=box(el(stage,'article'),'inner')
    el(p,'div','Component  /  '+String(Object.keys(panels).indexOf(name)+1).padStart(2,'0'),'over')
    el(p,'h2',name)
    if(mode==='Loading'){el(p,'div',null,'spinner-border spinner-border-sm');el(p,'span','  Loading…');continue}
    if(mode==='Empty'){el(p,'p','No records in this sample.','muted');continue}
    if(mode==='Failure'&&!Object.hasOwn(groups.Infrastructure,name)){el(p,'p','Source unavailable. Retry with the next sample.','bad note');continue}
    if(imported?.sources?.kb?.origin&&['Projects','Documents','Tasks'].includes(name))
      el(p,'p',imported.sources.kb.origin,'muted')
    if(imported && !Object.hasOwn(groups.Infrastructure,name)){
      const key=({Tasks:'tasks',Transmission:'rpc',TorrentLeech:'tracker','Hacker News':'news',Launcher:'services'})[name]||'kb'
      const src=imported.sources||{}
      if(name==='Tasks'&&src.tasks==null){
        el(p,'p','No shared task document connected. Switch to synthetic mode for disposable edits.','muted');continue
      }
      if(src[key]==null&&name!=='Launcher'){
        el(p,'p',key in src?(data.source_errors?.[key]||'Source unavailable at capture.'):'Source disabled for this capture.','warn note');continue
      }
      if(name==='Documents'&&!Object.keys(docs).length){
        el(p,'p','No selected sections available.','muted');continue
      }
    }
    if(imported&&['Topology','Network','Inventory'].includes(name)&&data.coverage.connections?.status!=='ok')
      el(p,'p','Structural links · '+absence('connections'),'warn note')
    if(imported&&data.coverage.relationships.status!=='ok'&&['Topology','Mounts'].includes(name))
      el(p,'p','Incomplete relationship search · inspect Coverage.','warn note')
    if(mode==='Stale')el(p,'p','Historical sample · current state unknown.','warn note')
    if(mode==='Partial')el(p,'p','Incomplete sample · some evidence unavailable.','warn note')
    try{panels[name](p)}catch(e){if(!imported)throw e;el(p,'p','Unsupported or incomplete data','warn')}
  }
}
for(const id of ['scenario','size','pair'])$('#'+id).onchange=render
const originalFooter=$('footer').textContent
$('#reset').onclick=()=>{
  imported=null;file.value='';$('#scenario').disabled=false
  $('header .tag').textContent='●  Synthetic data';$('header span:last-child').textContent='ATLAS / 11:00 UTC'
  $('footer').textContent=originalFooter
  reset();for(const id of ['scenario','size','pair'])$('#'+id).selectedIndex=0;render()}
if(location.origin==='http://127.0.0.1:8765'&&/^\/[0-9a-f]{32}\/$/.test(location.pathname)){
  $('#reset').hidden=true
  $('#sample').closest('details').hidden=true
  $('#scenario').disabled=true
  $('header .tag').textContent='Connecting…'
  let latest
  const refresh=button($('.tools'),'Refresh',()=>{if(latest)activate(latest)},'active')
  refresh.disabled=true
  async function poll(){
    try{
      const response=await fetch('state',{cache:'no-store',signal:AbortSignal.timeout(8000)})
      if(!response.ok)throw Error()
      latest=await response.json()
      if(!latest.live||Date.now()/1000-latest.generated>90)throw Error()
      refresh.disabled=false
      if(!imported||(!$('#pair').value&&['Overview','Host & capacity','History','Monitoring','Attention'].includes(current)&&
        !$('#stage :focus')&&!$('#stage details:not([open]) details[open]')&&!$('#stage canvas:hover')))activate(latest)
      else $('header .tag').textContent='View held · Refresh for latest'
    }catch{
      refresh.disabled=true
      $('header .tag').textContent='Disconnected · current state unknown'
      if(imported){$('#scenario').value='Stale';render()}
    }finally{setTimeout(poll,15000)}
  }
  poll()
}else if(captured){
  button($('.tools'),'Server snapshot',()=>activate(captured),'active')
  activate(captured)
}else render()
