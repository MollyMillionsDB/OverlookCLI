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
const shareStates={
  missing:'Required network storage is missing',failed:'Mount unit failed',
  different:'Unexpected filesystem at this path','automount-off':'On-demand mount is not armed',
  idle:'Ready on demand',manual:'Manual mount · inactive',optional:'Optional mount · not attached',
  mounted:'Mounted',unknown:'Mount evidence incomplete',changing:'Mount state is changing'
}
function shareFresh(d){
  const age=Date.now()/1000-d.shares?.at
  return mode!=='Stale'&&(!d.live||age>=0&&age<=660)
}
function shareAlerts(d){
  const s=d.shares,out=[]
  if(!s)return out
  const old=!shareFresh(d)
  for(const r of s.rows){
    let label=['missing','failed','different','automount-off'].includes(r.state)?shareStates[r.state]:null
    if(!label&&r.prior)label='Last report · '+shareStates[r.prior]+' · Current state unknown'
    if(!label&&r.state==='unknown')label='Cannot establish mount state'
    if(!label&&r.capacity?.status==='timeout')label='Capacity check timed out · Availability unknown'
    if(!label&&r.capacity?.status==='unavailable')label='Capacity read failed · Availability unknown'
    if(!label&&r.capacity?.status==='busy')label='Capacity check still blocked · Availability unknown'
    if(label)out.push(r.target+' · '+(old?'Last report · ':'')+label)
  }
  if(old||s.status!=='ok')out.push('Network storage · '+(old?'Sample out of date':'Incomplete discovery · Check Storage'))
  return out
}
function networkStorage(root,compact=false){
  const s=data.shares
  if(!s&&!standalone)return
  const p=groupBox(root,'Network storage',compact?'': 'NFS shares can use the same disk. Space is shown per filesystem and never added together.')
  if(!s)return el(p,'p','No network storage observation yet.','muted')
  const fresh=shareFresh(data)
  const stamp=t=>new Date(t*1000).toLocaleString()
  el(p,'small',(fresh?'Checked ':'Historical sample · ')+stamp(s.at),fresh?'muted':'warn')
  if(s.status!=='ok')el(p,'p','Incomplete evidence. Check '+(s.gaps?.join(', ')||'host access')+' before interpreting missing shares.','warn')
  if(!s.rows.length&&s.status==='ok')el(p,'p','No NFS shares configured or observed.')
  const seen=new Map()
  const size=n=>n>=2**40?(n/2**40).toFixed(2)+' TiB':(n/2**30).toFixed(1)+' GiB'
  for(const r of s.rows){
    const c=r.capacity
    const warn=['unknown','failed','different','missing','automount-off'].includes(r.state)
    line(p,r.target,shareStates[r.state]||'Unknown',warn?'warn':'')
    if(r.prior)el(p,'small','Last report · '+shareStates[r.prior],'warn')
    if(c){
      const key=JSON.stringify([r.device,r.source,r.root])
      if(seen.has(key))el(p,'small','Shares capacity with '+seen.get(key))
      else{
        seen.set(key,r.target)
        if(c.status!=='ok')el(p,'small',({timeout:'Capacity check timed out',busy:'Capacity worker still busy',limit:'Sample limit reached',unavailable:'Capacity read failed'})[c.status]||'Capacity unknown','warn')
        if(c.at){
          const current=fresh&&c.status==='ok'&&(!data.live||c.at<=Date.now()/1000&&Date.now()/1000-c.at<=660)
          const base=c.used+c.available
          const summary=size(c.available)+' available · '+size(c.used)+' used of '+size(c.total)
          el(p,'div',current?summary:'Last measured '+stamp(c.at)+' · '+summary,current?'':'warn')
          if(current&&base)meter(p,100*c.used/base)
        }else el(p,'small','Available space unknown')
      }
    }
    if(!compact)detail(p,'Mount details · '+r.target,{Expectation:r.policy,Export:r.source||'Not confirmed',Device:r.device||'Unknown',
      Access:r.readonly==null?'Unknown':r.readonly?'Read only':'Read and write'})
  }
  if(compact&&window.ridgeJump)button(p,'Inspect storage',()=>window.ridgeJump('Storage'))
}
function alerts(d){
  const list=shareAlerts(d)
  for(const [k,v] of Object.entries(d.sources||{}))if(v===null&&!(k==='tasks'&&d.sources.kb===null))list.push('Source · '+k+' · '+(d.source_errors?.[k]||'source unavailable'))
  if(d.sources?.kb?.skipped)list.push('KB · '+d.sources.kb.skipped+' skipped')
  if(d.sources?.proxy?.status==='partial')list.push('Source · proxy coverage partial')
  const failures=new Map()
  for(const job of d.jobs||[]){
    if(job.issue&&job.watched&&job.issue!=='scheduler failed')list.push(job.name+' · '+job.issue)
    for(const service of job.failed_jobs||[])failures.set('unit:'+service,service+' · recorded '+job.results[service]+' · '+job.name+' '+(job.schedule||'unknown'))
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
  for(const c of d.checks)if(['unhealthy','failed','restarting','dead'].includes(c.assessment)){
    const key=c.kind+':'+c.name
    const collision=c.kind==='container'&&d.checks.some(x=>x.kind==='unit'&&x.name===c.name)
    if(!failures.has(key))failures.set(key,(collision?'Container '+c.name:c.name)+' · '+c.assessment)
  }
  for(const r of serviceEvidence(d).rows){
    if((r.incident&&!failures.has(r.id))||r.result==='Conflicting results')
      failures.set(r.id,(r.kind==='container'?'Container ':'')+r.name+' · '+r.operation)
    if(!r.current&&failures.has(r.id))failures.set(r.id,'Last report · '+failures.get(r.id))
  }
  return [...failures.values(),...list]
}
// Identity is scoped to the runtime. Names and routes alone cannot join runtimes.
function serviceEvidence(d){
  const found=new Map(),unlinked=new Set()
  for(const row of [...d.docker,...d.checks]){
    const kind=row.kind||'container'
    if(!row.name||!(kind==='container'||kind==='unit'&&row.name.endsWith('.service')))continue
    const id=kind+':'+row.name
    if(!found.has(id))found.set(id,{id,kind,name:row.name,health:new Set(),routes:new Set(),status:new Set()})
    const item=found.get(id)
    for(const result of [row.health,row.assessment])
      if(['healthy','unhealthy','starting'].includes(result))item.health.add(result)
    if(row.healthcheck)item.check=row.healthcheck
    const state=row.state||(kind==='unit'?row.assessment:null)||row.substate
    if(state)item.status.add(state)
    if(row.substate)item.substate=row.substate
    if(row.last_result)item.last=row.last_result
    if(row.state==='failed')item.failure='failed'
    if(['failed','dead','restarting','not_running','paused','removing'].includes(row.assessment))item.failure=row.assessment
    if(kind==='container'&&['exited','dead','restarting','paused','removing','created'].includes(row.state))item.failure=row.state
  }
  const targets=new Map()
  for(const [, ,url,backend,,,basis] of d.sources?.services||[]){
    const key=new URL(url).href
    if(!targets.has(key))targets.set(key,new Set())
    targets.get(key).add(backend&&!['group','conflict'].includes(basis)?'container:'+backend:null)
  }
  for(const [url,ids] of targets){
    const item=ids.size===1&&found.get([...ids][0])
    if(item)item.routes.add(url)
    else unlinked.add(url)
  }
  const rows=[...found.values()]
  const now=Date.now()/1000
  const timely=source=>source&&(!d.live||
    Number.isFinite(source.at)&&Number.isFinite(source.ttl)&&source.at<=now&&now-source.at<=source.ttl)
  const meta=d.checks.find(c=>c.kind==='coverage')
  const source=d.coverage.checks
  // A partial check collection may have lost just one provider. Only
  // trust the other when its completeness flag and row count both agree.
  const usable=(provider,kind)=>mode!=='Stale'&&timely(source)&&
    meta?.[provider+'_complete']!==false&&(source.status==='ok'||
    (source.status==='partial'&&meta?.[provider+'_complete']===true&&
     meta[provider+'_count']===d.checks.filter(row=>row.kind===kind).length))
  const native=usable('systemd','unit')
  const containers=usable('docker','container')&&
    ((!d.live&&!d.coverage.docker)||(timely(d.coverage.docker)&&d.coverage.docker.status==='ok'))
  const fresh=native&&(!d.docker.length&&!rows.some(r=>r.kind==='container')||containers)
  for(const r of rows){
    r.current=r.kind==='unit'?native:containers
    r.result=r.status.size>1||r.health.size>1||r.failure&&r.health.has('healthy')?'Conflicting results':r.health.size?[...r.health][0]:
      r.kind==='unit'?'Runtime evidence only':({absent:'No check configured',disabled:'Check disabled',configured:'Awaiting result'})[r.check]||'No check result'
    const state=[...r.status][0]
    r.incident=r.result==='Conflicting results'||r.result==='unhealthy'||['dead','restarting','failed'].includes(r.failure)
    r.running=!r.incident&&r.current&&(state==='running'||state==='active'&&r.substate==='running')
    r.operation=r.result==='Conflicting results'?r.result:r.result==='unhealthy'?'unhealthy':
      r.incident?r.failure:r.running?'Running':state==='active'&&r.substate==='exited'?'Active · exited':
      state==='inactive'?'Inactive':state?state[0].toUpperCase()+state.slice(1):'Unknown'
    r.checked=r.current&&!r.failure&&r.health.size===1&&['healthy','unhealthy'].includes(r.result)
  }
  const running=rows.filter(r=>r.running),incidents=rows.filter(r=>r.incident&&r.current)
  const other=rows.filter(r=>r.current&&!r.running&&!r.incident)
  const unknown=rows.filter(r=>!r.current||r.operation==='Unknown'||r.operation==='Unavailable')
  const complete=fresh&&rows.length>0&&!unknown.length
  const summary=!rows.length?'No service evidence':!fresh||unknown.length?'Service evidence incomplete':
    incidents.length?incidents.length+' service issue'+(incidents.length===1?'':'s'):
    running.length===rows.length?running.length+' running':running.length+' running · '+other.length+' other states'
  return {rows,unlinked,fresh,complete,running,incidents,other,summary,checked:rows.filter(r=>r.checked)}
}
function serviceSummary(p,scope,details=false){
  if(!details){
    const group=groupBox(p,'Service operations','Host services and containers are counted separately. Running describes the process. Application checks are listed under Coverage.')
    line(group,'Current observations',scope.summary)
    for(const [label,items] of [['Needs attention',scope.incidents],['Running',scope.running],['Other states',scope.other],['Last reported',scope.rows.filter(r=>!r.current)]]){
      if(!items.length)continue
      const list=section(group,label,items.length,label==='Needs attention')
      for(const r of items)detail(list,r.name+' · '+r.operation,{
        Source:r.kind==='unit'?'Host service':'Container',Runtime:[...r.status].join(', ')||'Unknown',
        'Last result':r.last||'Not supplied','Application check':r.result})
    }
    button(group,'See service coverage',()=>window.ridgeJump('Coverage'))
    return
  }
  const {rows,unlinked,checked,fresh}=scope
  const group=groupBox(p,'Service coverage','Each observed container or host service counts once. Multiple addresses do not add services. A running process does not confirm that an app responds.')
  line(group,'Services with a usable health result',!rows.length?'No runtime inventory':checked.length+' of '+rows.length+(fresh?'':' · partial'))
  for(const [key,name] of [['checks','Service checks'],['docker','Container inventory']]){
    const src=data.coverage[key]
    if(!src)continue
    const age=Number.isFinite(src.at)?' · '+new Date(src.at*1000).toLocaleString():''
    line(group,name,src.status+age)
  }
  if(rows.some(r=>r.result==='Conflicting results'))el(group,'p','Conflicting evidence · Compare the runtime and check results before relying on them.','warn')
  if(rows.some(r=>!r.checked))el(group,'small','A missing check is a coverage gap. Inspect the service configuration or its own monitoring for application health.')
  if(!fresh)el(group,'p','Check or container data is incomplete or outside its time window. Results below are recorded observations.','warn')
  if(unlinked.size)line(group,'Addresses without one confirmed backend',String(unlinked.size))
  for(const [name,items] of [['Health checks',checked],['Other evidence',rows.filter(r=>!r.checked)]]){
    if(!items.length)continue
    const list=section(group,name,items.length)
    for(const r of items)detail(list,r.name+' · '+(r.failure||r.result),{
      Source:r.kind==='unit'?'Host service':'Container',Runtime:[...r.status].join(', ')||'Unknown',
      'Health evidence':r.result,'Reported results':[...r.health].join(', ')||'None',Addresses:[...r.routes].join(', ')||'No confirmed link',
      'Web availability':'Not tested'})
  }
}
function overview(p){
  const g=box(p,'grid overview-grid'),issues=alerts(data),h=data.history.at(-1),cs=containersOf(data)
  const headline=box(p,'summary-line')
  const ops=standalone?serviceEvidence(data):null
  el(headline,'strong',issues.length?issues.length+' requiring attention':ops?.summary||'No issues reported',issues.length||ops&&(!ops.complete)?'warn':'accent')
  if(issues.length)button(headline,'Inspect',()=>{if(window.ridgeJump)return window.ridgeJump('Attention');current='Attention';render()})
  p.insertBefore(headline,g)
  const checked=cs.filter(r=>['healthy','unhealthy','starting'].includes(r.health||r.assessment))
  if(standalone){
    stat(g,'Running services',ops.complete?String(ops.running.length):'—')
    stat(g,'Service issues',ops.complete?String(ops.incidents.length):'—')
    button(p,'See service operations',()=>window.ridgeJump('Monitoring'))
  }else{
  stat(g,'Passed container checks',checked.length?checked.filter(r=>(r.health||r.assessment)==='healthy').length+' of '+checked.length:'—')
  if(cs.length)stat(g,'Containers reporting health',checked.length+' of '+cs.length,100*checked.length/cs.length)
  }
  stat(g,'CPU usage',pct(h?.cpu),h?.cpu)
  spark(g,'cpu')
  stat(g,'Memory used',pct(h?.memory),h?.memory)
  spark(g,'memory')
  if(!standalone&&!cs.length)el(p,'p','No container evidence in this sample.','warn')
  if(!standalone&&cs.length)el(p,'p',cs.length+' containers · '+cs.filter(c=>c.assessment==='running_unchecked').length+' running without a check result · '+cs.filter(c=>!c.assessment).length+' unassessed.','muted')
  displayIssues(p,issues.slice(0,5))
  if(issues.length>5)el(p,'small','See Attention for all '+issues.length+' entries.')
}
function displayIssues(p,issues){
  for(const t of issues){
    const failure=/ · (failed|unhealthy|dead|recorded|restarting|overdue|scheduler inactive)|last unhealthy/.test(t)
    const historical=t.startsWith('Last report · ')
    const parts=t.replace(/^Last report · /,'').split(' · '),card=box(p,(failure&&!historical?'bad':'warn')+' note')
    el(card,'strong',historical?'Last report · '+parts[0]:failure?'Problem · '+parts[0]:parts[0]==='Source'?'Source · '+parts[1]:'Review · '+parts[0])
    const job=data.jobs?.find(j=>j.failed_jobs?.includes(parts[0]))
    const result=job?.results?.[parts[0]]||data.checks.find(c=>c.kind==='unit'&&c.name===parts[0])?.last_result
    if(window.ridgeJump&&parts[0].startsWith('/'))button(card,'Inspect storage',()=>window.ridgeJump('Storage'))
    if(result==='exit-code'){
      el(card,'div','Last execution failed'+(job?.schedule==='waiting'?' · Timer still armed':''))
      const evidence=el(card,'details')
      el(evidence,'summary','Technical evidence')
      line(evidence,parts[0],result)
      if(job)line(evidence,job.name,job.schedule||'Unknown')
    }else el(card,'div',parts.slice(parts[0]==='Source'?2:1).join(' · '))
    if(parts[1]?.startsWith('recorded exit-code')||result==='exit-code'){
      el(card,'p','The cause is unknown. Check the service journal for this run.')
    }
    if(job&&['Attention','Monitoring'].includes(current)){
      line(card,'Last trigger',job.last||'Unknown')
      line(card,'Next calendar trigger',job.next||'Not reported')
    }
  }
}
function host(p){
  const h=data.host[0],s=data.history.at(-1),g=box(p,'grid')
  if(!h)return el(p,'p','Host unavailable')
  stat(g,'Logical CPUs',h.cpus);stat(g,'Uptime',(h.uptime_s/86400).toFixed(1)+' days')
  stat(g,'Available memory',(h.available_kib/2**20).toFixed(1)+' GiB')
  stat(g,standalone?'Local disk used':'Root used',s?.total?Math.round(s.used/2**30)+' / '+Math.round(s.total/2**30)+' GiB':'Unknown',s?.total?100*s.used/s.total:null)
  if(standalone)networkStorage(p,true)
  line(p,h.os,h.kernel+' · '+h.arch)
  for(const r of data.checks.filter(r=>r.kind==='pressure'&&r.sample==='some'))
    line(p,r.name.toUpperCase()+' pressure · 60s',pct(r.avg60))
}
let comparisons=[],metric='CPU',duration='15 min',charts=[]
function chart(p){
  const metrics={'CPU':'cpu','Memory':'memory','CPU pressure':'cpu_psi','I/O pressure':'io_psi','Memory pressure':'memory_psi'}
  const bar=box(p,'stack'),key=select(bar,'Metric',Object.keys(metrics),draw),span=select(bar,'Window',['360 min','60 min','15 min','5 min'],draw)
  key.value=metric;span.value=duration
  const compare=standalone?null:select(bar,'Compare',['Single metric','CPU + Memory'],draw)
  const controls=box(bar,'stack')
  const area=box(p,'plot'),caption=el(p,'small')
  let plot
  function draw(){
    p.querySelector('details.bounded')?.remove()
    if(compare?.selectedIndex&&!['CPU','Memory'].includes(key.value))key.value='CPU'
    key.disabled=!!compare?.selectedIndex
    metric=key.value;duration=span.value
    const end=data.history.at(-1)?.at,start=end-parseInt(duration)*60,field=metrics[metric]
    const rows=data.history.filter(s=>s.at>=start),values=rows.map(s=>s[field]).filter(Number.isFinite)
    plot?.destroy();charts=charts.filter(c=>c!==plot);area.replaceChildren()
    if(standalone){
      comparisons=comparisons.filter(x=>x!==metric)
      controls.replaceChildren()
      const choices=Object.keys(metrics).filter(x=>x!==metric&&!comparisons.includes(x))
      if(choices.length){
        const add=select(controls,'Add metric',['Add metric…',...choices],value=>{
          if(add.selectedIndex){comparisons.push(value);draw();controls.querySelector('select,button')?.focus()}
        })
      }
      for(const name of comparisons)button(controls,'Remove '+name,()=>{
        comparisons=comparisons.filter(x=>x!==name);draw();controls.querySelector('select,button')?.focus()
      })
    }
    const names=standalone?comparisons:compare.selectedIndex?[metric==='CPU'?'Memory':'CPU']:[]
    const series=[metric,...names]
    function summary(title,k){
      const nums=rows.map(s=>s[k]).filter(Number.isFinite)
      if(!nums.length)return title+' · No values'
      return title+' · '+nums.length+' readings · latest '+pct(nums.at(-1))+(rows.at(-1)[k]==null?' (last sample missing)':'')+' · low '+pct(Math.min(...nums))+
        ' · mean '+pct((nums.reduce((a,b)=>a+b)/nums.length).toFixed(1))+' · high '+pct(Math.max(...nums))
    }
    caption.style.whiteSpace='pre-line'
    caption.textContent=series.map(x=>summary(x,metrics[x])).join('\n')
    area.hidden=series.every(x=>rows.filter(s=>Number.isFinite(s[metrics[x]])).length<2)
    if(area.hidden){caption.textContent+=' · Waiting for more samples';return}
    const clock=x=>new Date(x*1000).toLocaleTimeString([],{hour12:false})
    caption.textContent+='\n'+Math.round((end-rows[0].at)/6)/10+' of '+duration+' · local time'
    const points=[]
    for(const s of rows){
      const last=points.at(-1)
      if(last&&s.at-last.x>(data.live?35:120))points.push({x:last.x+1,y:null})
      points.push({x:s.at,y:s[field]??null})
    }
    const pressure=series.filter(x=>metrics[x].includes('psi'))
    const mixed=standalone&&pressure.length&&pressure.length!==series.length
    const axis=name=>mixed&&pressure.includes(name)?'pressure':'y'
    const second=names.map((name,i)=>{
      const samples=new Map(rows.map(s=>[s.at,s[metrics[name]]]))
      return {label:name+' %',yAxisID:axis(name),data:points.map(({x})=>({x,y:samples.get(x)??null})),
        borderColor:standalone?['#96410e','#494799','#a12659','#435865'][i]:'#94bfff',
        borderDash:[5+i*2,3],borderWidth:2,pointRadius:rows.length<20?3:0}
    })
    const canvas=el(area,'canvas');canvas.role='img';canvas.ariaLabel=caption.textContent
    const light=document.body.classList.contains('assembly')
    plot=new Chart(canvas,{type:'line',data:{datasets:[{label:metric+' %',yAxisID:axis(metric),data:points,borderColor:light?'#15725e':'#74e0bd',backgroundColor:'#74e0bd17',fill:true,borderWidth:2,pointRadius:values.length<20?3:0},...second]},
      options:{animation:false,maintainAspectRatio:false,interaction:{intersect:false,mode:'nearest',axis:'x'},
        plugins:{legend:{display:!!second.length,labels:{color:light?'#334a42':'#c6d5e4'}},tooltip:{callbacks:{title:items=>clock(items[0].parsed.x)}}},
        scales:{x:{type:'linear',min:rows[0].at,max:end,ticks:{callback:clock,maxTicksLimit:6,color:light?'#455b52':'#aabfd1'}},
          ...(mixed?{pressure:{type:'linear',position:'right',min:0,suggestedMax:1,
            title:{display:true,text:'Pressure (%)'},grid:{drawOnChartArea:false},ticks:{callback:x=>x+'%'}}}:{}),
          y:{title:{display:!!mixed,text:'Usage (%)'},min:0,max:series.every(x=>metrics[x].includes('psi'))?Math.max(1,...rows.flatMap(r=>series.map(x=>r[metrics[x]]).filter(Number.isFinite))):100,ticks:{color:light?'#455b52':'#aabfd1',callback:x=>x+'%'},grid:{color:light?'#d6ddd4':'#304153'}}}}})
    charts.push(plot)
    const table=section(area.parentElement,'Sample values',rows.length)
    table.className='bounded'
    for(const s of rows)line(table,clock(s.at),series.map(x=>(second.length?x+' ':'')+pct(s[metrics[x]])).join(' · '))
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
    health:c.health||healthText(c),
    networks:links.filter(r=>r.kind==='network').map(r=>r.resource).join(', ')||absence('connections'),
    published:links.filter(r=>r.kind==='published').map(r=>r.address+':'+r.port+' → '+r.resource).join(', ')||absence('connections'),
    binds:links.filter(r=>r.kind==='bind').map(r=>r.resource+' → '+r.destination+(r.readonly?' ro':' rw')).join('\n')||absence('connections'),
    usage:usage?usage.cpu+' CPU · '+usage.memory:c.state&&c.state!=='running'?'Not applicable':absence('usage')}
}
function endpoints(p){
  const search=el(box(p,'stack'),'input')
  search.placeholder='Filter names, protocols, addresses or ports'
  const list=box(p,'bounded')
  function draw(){
    list.replaceChildren()
    const groups=new Map()
    for(const key of ['interfaces','listeners','published']){
      const rows=key==='published'?(data.connections||[]).filter(r=>r.kind===key):(data[key]||[])
      if(!rows.length)line(list,key,absence(key==='published'?'connections':key))
      for(const r of rows){
        const name=key==='interfaces'?(r.name==='lo'?'Loopback':/^(veth|br-|docker)/.test(r.name)?'Virtual interfaces':'Other interfaces'):
          key==='listeners'?'Listening · '+r.protocol:'Published · '+r.container
        const title=key==='interfaces'?r.name+' · '+r.state:endpoint(r.address,r.port)
        const caption=key==='interfaces'?r.addresses?.join(', ')||'No addresses observed':r.container?r.resource:r.state
        if(!(name+' '+title+' '+caption).toLowerCase().includes(search.value.toLowerCase()))continue
        if(!groups.has(name))groups.set(name,[])
        groups.get(name).push([title,caption])
      }
    }
    for(const [name,rows] of groups){
      const group=section(list,name,rows.length,!!search.value||name==='Other interfaces'||$('#density').value==='Detailed')
      for(const [title,caption] of rows)line(group,title,caption)
    }
    if(!list.children.length)el(list,'p','No matches')
  }
  search.oninput=draw;draw()
  el(p,'small','Interface grouping uses name hints. Listening sockets and published ports do not establish reachability.')
}
function inventory(p){
  const b=box(p,'stack'),q=el(b,'input');q.placeholder='Filter by name or project'
  const s=select(b,'Kind',['All','Containers','Units'],draw),list=box(p,'bounded')
  button(b,'Clear filters',()=>{s.selectedIndex=0;q.value='';draw()})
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
function groupBox(parent,title,copy){
  const card=box(parent,'ridgegroup')
  el(card,'h3',title)
  if(copy)el(card,'p',copy,'muted')
  return card
}
function healthText(c){
  if(c.assessment!=='running_unchecked')return (c.assessment||c.state||'Unknown').replaceAll('_',' ')
  if(standalone)return 'Running'
  return ({absent:'No Docker check configured',disabled:'Docker check disabled',configured:'Check configured · no result yet'})[c.healthcheck]||'Running · no health result supplied by Docker'
}
function mounts(root){
  let p=groupBox(root,'Filesystem capacity','Local root filesystem (/). Application paths and virtual views do not add capacity.')
  const h=data.history.at(-1),grid=box(p,'grid')
  const gib=n=>n==null?'Unknown':(n/2**30).toFixed(1)+' GiB'
  stat(grid,'Local disk used',gib(h?.used),h?.total?100*h.used/h.total:null)
  stat(grid,'Local disk available',gib(h?.free))
  stat(grid,'Local disk capacity',gib(h?.total))
  networkStorage(root)
  p=groupBox(root,'Physical storage','Disk and partition sizes include overlapping space.')
  const disks=section(p,'Block devices',data.devices?.length||0,true)
  for(const disk of data.devices||[])line(disks,disk.name+' · '+disk.type,gib(disk.bytes))
  if(!data.devices?.length)line(disks,'Block devices',absence('devices'))
  p=groupBox(root,'Mounted storage','Layers can share a target. Expand a filesystem type to inspect its paths.')
  const mountStatus=data.coverage.storage?.status
  if(!data.storage||mountStatus&&mountStatus!=='ok')
    el(p,'p','Host mount inventory · '+(mountStatus||'unavailable')+'. Check Coverage before interpreting missing paths.','warn')
  if(data.storage){
    const layers=new Map(),origins=new Map()
    for(const row of data.storage){
      const label=/^(nfs|cifs|smb|9p|ceph)/.test(row.type)?'Remote':/^(fuse|fuseblk)(\.|$)/.test(row.type)?'FUSE':
        row.type==='fusectl'?'Kernel controls':
        row.type==='autofs'?'Automount':row.device?.startsWith('0:')?'Other and kernel filesystems':'Block-backed'
      if(!origins.has(row.device))origins.set(row.device,[])
      origins.get(row.device).push(row.target)
      if(!layers.has(label))layers.set(label,[])
      layers.get(label).push(row)
    }
    el(p,'div','Host mount table · '+data.storage.length+' layers · '+new Set(data.storage.map(r=>r.target)).size+' unique targets','over')
    const list=box(p,'bounded')
    for(const [name,rows] of layers){
      const group=section(list,name,rows.length,['Remote','FUSE'].includes(name))
      for(const r of rows){
        const views=origins.get(r.device).filter(t=>t!==r.target)
        detail(group,r.target+' · '+r.type+' · '+r.device,views.length?{...r,other_targets_on_device:views}:r)
      }
    }
    if(!data.storage.length)line(p,'Host mounts',absence('storage'))
  }
  p=groupBox(root,'Application paths','These paths show where applications access data. They can share storage and do not represent extra capacity.')
  for(const kind of ['volume','bind']){
    const rows=(data.connections||[]).filter(c=>c.kind===kind)
    const group=section(p,kind==='volume'?'Attached Docker volumes':'Declared bind mounts',rows.length)
    const list=box(group,'bounded')
    for(const r of rows)line(list,r.resource,r.container+' → '+r.destination+' · '+(r.readonly?'ro':'rw'))
    if(!rows.length)el(group,'small','No records in this sample. Check connection coverage and CLI version.')
  }
  el(p,'div','Mounts visible to the host and each application','over')
  const groups=new Map()
  for(const m of data.mounts){
    if(!groups.has(m.namespace))groups.set(m.namespace,[])
    groups.get(m.namespace).push(m)
  }
  for(const [name,rows] of groups){
    const section=el(p,'details')
    section.open=name==='host'||rows.some(m=>m.present===false)
    el(section,'summary',name+' · '+rows.length+(rows.length===1?' entry':' entries'))
    for(const m of rows)if(m.present===false)line(section,m.namespace+' · '+m.target,'Not observed','warn')
  else detail(section,m.target+'  /  '+m.type+'  /  '+(m.readonly?'ro':'rw'),m)
  }
  el(p,'p','Shared views','over')
  for(const e of data.relationships.filter(e=>e.via))line(p,e.via+' → '+e.subject,e.view+' · inferred')
}
function monitoring(root){
  const fleet=containersOf(data)
  let p=groupBox(root,'Requires attention')
  const problems=alerts(data).filter(t=>!t.startsWith('Source · ')&&!t.startsWith('KB · '))
  if(problems.length)displayIssues(p,problems)
  else el(p,'p','No incidents reported in the available evidence.')
  if(standalone)serviceSummary(root,serviceEvidence(data))
  else{
  p=groupBox(root,'Application health','Docker health results describe containers. A running process alone cannot confirm application health.')
  const grid=box(p,'grid overview-grid')
  const count=state=>fleet.filter(c=>c.assessment===state).length
  stat(grid,'Containers observed',fleet.length)
  stat(grid,'Passed',count('healthy'))
  stat(grid,'Failed',count('unhealthy'),null,count('unhealthy')?'bad':'')
  const unchecked=fleet.filter(c=>c.assessment==='running_unchecked')
  stat(grid,'Running without a result',unchecked.length)
  if(unchecked.length){
    const reasons=new Map()
    for(const c of unchecked)reasons.set(healthText(c),(reasons.get(healthText(c))||0)+1)
    for(const [label,n] of reasons)line(p,label,String(n))
  }
  const other=fleet.length-count('healthy')-count('unhealthy')-unchecked.length
  if(other)line(p,'Other states or missing assessment',String(other))
  if(data.coverage.checks?.status!=='ok'||data.coverage.docker?.status!=='ok')el(p,'small','Inventory may be incomplete. Counts apply to observed records only.','warn')
  for(const [label,rows] of [['Running without a result',fleet.filter(c=>c.assessment==='running_unchecked')],
    ['Other states',fleet.filter(c=>!['healthy','unhealthy','running_unchecked'].includes(c.assessment))],
    ['Checked',fleet.filter(c=>['healthy','unhealthy'].includes(c.assessment))]]){
    if(!rows.length)continue
    const list=section(p,label,rows.length,rows.some(c=>c.assessment==='unhealthy'))
    for(const c of rows)line(list,c.name,healthText(c),tone(c.assessment))
  }
  }
  const monitors=groupBox(root,'Monitoring systems','Last recorded results. Native monitors own notification delivery.')
  p=monitors
  if(!data.monitors.length)el(p,'p','No monitor evidence · '+data.coverage.monitors.status,'warn')
  for(const m of data.monitors){
    line(p,m.name,m.freshness+' · '+m.age_s+'s',tone(m.freshness))
    line(p,'Last health',m.last_health,tone(m.last_health));line(p,'Delivery',m.delivery_status,tone(m.delivery_status))
    const counts=['observed','stable','unknown'].map(k=>m[k+'_count'])
    if(counts.every(n=>n===0))el(p,'small','No observed, persistent or unknown issues at sample time.')
    else for(const [i,label] of ['Observed issues','Persistent issues','Unknown results'].entries())line(p,label,counts[i]??'Unknown')
  }
  const timers=data.jobs||data.checks.filter(c=>c.name?.endsWith('.timer')).map(c=>({name:c.name,schedule:c.assessment,last:c.last_trigger,next:c.next_trigger,results:{}}))
  p=groupBox(root,'Scheduled operations · '+timers.length,'Waiting means the timer is armed. The recorded result belongs to the job it triggered.')
  root.append(monitors)
  if(data.inventory_at)el(p,'small','Schedule sample · '+new Date(data.inventory_at*1000).toLocaleString())
  if(!timers.length)el(p,'p',data.coverage.checks?.status==='ok'?'No timers observed.':'Schedule evidence unavailable or incomplete.','muted')
  const rest=el(p,'details')
  el(rest,'summary','Other loaded timers · '+timers.filter(j=>!j.watched&&!j.failed_jobs?.length&&!j.issue).length)
  for(const job of timers){
    const priority=job.watched||job.failed_jobs?.length||!!job.issue
    const row=el(priority?p:rest,'details');row.open=!!job.failed_jobs?.length||!!job.issue
    el(row,'summary',job.name+' · '+(job.schedule||'unknown')+(Object.keys(job.results).length&&!job.failed_jobs?.length?' · '+[...new Set(Object.values(job.results))].join(', '):'')+(job.issue?' · '+job.issue:'')+(job.failed_jobs?.length?' · job error':''),job.failed_jobs?.length?'bad':job.issue?'warn':'')
    line(row,'Scheduler',job.schedule||'Unknown')
    line(row,'Last trigger',job.last||'Unknown')
    line(row,'Next calendar trigger',job.next||'Not reported')
    for(const [service,result] of Object.entries(job.results))line(row,service+' · recorded result',result)
    if(!Object.keys(job.results).length)el(row,'small','No linked job evidence')
  }
  p.append(rest)
  el(p,'p','A successful job result does not verify backup contents or restore capability.','muted')

}
function coverage(p){
  if(standalone){serviceSummary(p,serviceEvidence(data),true);networkStorage(p,true)}
  const all=containersOf(data),links=imported?data.sources?.services||[]:config
  const proxy=data.sources?.proxy
  if(proxy){
    const panel=section(p,'Declared proxy routes · '+proxy.status,proxy.routes.length)
    for(const route of proxy.routes){
      const match=links.find(r=>new URL(r[imported?2:3]).href===new URL(route.url).href)
      const backend=match?.[imported?3:4]
      const basis=match?.[6]==='upstream'?'exact upstream':'configured'
      line(panel,route.url,route.upstream+' · '+(match?(backend?basis+' → '+backend:'URL only'):'outside launcher policy'))
    }
    el(panel,'small','Literal root routes only. Configuration does not prove availability.')
    if(proxy.issues?.length)el(panel,'p',proxy.issues.join(', '),'warn')
  }
  const mapped=standalone?new Set(serviceEvidence(data).rows.filter(r=>r.routes.size).map(r=>r.name)):new Set(links.map(entry=>entry[imported?3:4]).filter(Boolean))
  const inventory=all.filter(c=>!c.observation)
  const unmapped=inventory.filter(c=>!mapped.has(c.name)).map(c=>c.name)
  const unmatched=[...mapped].filter(name=>!inventory.some(c=>c.name===name))
  if(data.coverage.docker?.status!=='ok')
    line(p,'Container link coverage',absence('docker'),'warn')
  else
    detail(p,(standalone?'Service addresses · ':'Launcher · ' )+links.length+' URLs · '+unmapped.length+(unmapped.length===1?' container':' containers')+' without confirmed links',{
      unclassified:unmapped.join(', ')||'None observed','configured but unseen':unmatched.join(', ')||'None observed'})
  if(unmapped.length){
    const group=section(p,'Containers without confirmed URL mappings',unmapped.length)
    el(group,'small','A shortcut can exist without a known backend. Supporting containers may have no browser interface.')
    for(const c of inventory)if(!mapped.has(c.name))detail(group,c.name+' · '+(c.project||'Unclassified'),facts(c))
  }
  for(const row of data.audit||[])detail(p,row.domain.replaceAll('_',' ')+' · '+row.assessment,row)
  if(data.audit?.length)el(p,'p','This comparison uses an additional inventory pass. Changes between samples are possible.','muted')
  if(!data.audit?.length)line(p,'Independent audit',absence('audit'))
  el(p,'small','Comparisons are point-in-time. Unit files may include templates and aliases. A missing link is not a service failure.')
  if(data.version)line(p,'Installed CLI',data.version)
  const later=all.filter(c=>c.observation)
  if(later.length)line(p,'Usage sample only · inventory unconfirmed',later.map(c=>c.name).join(', '),'warn')
  if(data.scope){
    detail(p,'Scope · mounted namespaces',data.scope.mounts)
    detail(p,'Scope · broad search',data.scope.inventory)
    line(p,'Inventory captured',data.inventory_at==null?absence('docker'):localTime(data.inventory_at))
  }
  const sources=section(p,'Data sources',Object.keys(data.sources||{}).length,true)
  for(const [name,value] of Object.entries(data.sources||{}))
    line(sources,name,value==null?(data.source_errors?.[name]||'unavailable'):(name==='kb'&&value.origin||'loaded'),value==null?'warn':'accent')
  const collectors=section(p,'Collectors',Object.keys(data.coverage).length,Object.values(data.coverage).some(c=>c.status!=='ok')||$('#density').value==='Detailed')
  for(const [name,c] of Object.entries(data.coverage))line(collectors,name,[c.status,...c.reasons].join(' · '),tone(c.status))
  for(const r of [...data.relationships,...data.checks])if(r.relation==='coverage'||r.kind==='coverage')detail(p,'Scope · '+(r.relation?'relationships':'checks'),r)
}

const mapTrail={items:[],at:-1}
function topology(p){
  const bar=box(p,'stack'),filter=select(bar,'Evidence',['All evidence','Observed','Declared','Inferred','Native'],draw)
  const focus=select(bar,'Focus',['All nodes','Upstream','Downstream','Both directions'],highlight)
  focus.selectedIndex=3
  const grouping=select(bar,'Group containers',['Containers','Compose projects'],()=>{branch='';draw()})
  const layer=select(bar,'Topology view',['Selected storage','Network membership','Published ports','All binds','Native units','Proxy routes','Docker volumes'],draw)
  const ridge=document.body.classList.contains('assembly')
  if(standalone){
    for(const [index,label] of [[0,'Tracked storage paths'],[1,'Container networks'],[4,'Host services and timers']]){
      const option=layer.options[index]
      option.value=option.value
      option.textContent=label
    }
  }
  const bindScope=select(ridge?bar:document.createElement("div"),'Bind detail',['Overview','Services','Exact paths'],()=>{branch='';draw()})
  let branch=''
  const historyBar=box(p,'stack maptrail')
  historyBar.hidden=!ridge
  const back=button(historyBar,'← Back',()=>restore(mapTrail.at-1))
  const forward=button(historyBar,'Forward →',()=>restore(mapTrail.at+1))
  button(historyBar,'Reset map',()=>{layer.selectedIndex=filter.selectedIndex=grouping.selectedIndex=bindScope.selectedIndex=0;focus.selectedIndex=3;branch='';draw()})
  const loss=el(historyBar,'small','','warn')
  let replay=false
  function buttons(){
    back.disabled=mapTrail.at<=0
    forward.disabled=mapTrail.at>=mapTrail.items.length-1
  }
  function record(){
    if(!ridge||replay)return
    loss.textContent=''
    const point={branch,controls:[layer,filter,grouping,bindScope,unit,focus].map(c=>c.value),
      id:node?.isNode()?node.id():null,edge:node?.isEdge()?JSON.stringify([node.source().id(),node.target().id(),node.data('row')]):null}
    const key=JSON.stringify(point)
    if(mapTrail.items[mapTrail.at]?.key!==key){
      mapTrail.items.splice(mapTrail.at+1)
      mapTrail.items.push({...point,key})
      if(mapTrail.items.length>40)mapTrail.items.shift()
      mapTrail.at=mapTrail.items.length-1
    }
    viewport();buttons()
  }
  function viewport(){
    if(!ridge||replay||!cy||cy.destroyed()||!mapTrail.items[mapTrail.at])return
    mapTrail.items[mapTrail.at].camera={zoom:cy.zoom(),pan:{...cy.pan()},w:cy.width(),h:cy.height()}
  }
  function restore(index){
    const state=mapTrail.items[index]
    if(!state)return
    replay=true;mapTrail.at=index;loss.textContent=''
    ;[layer,filter,grouping,bindScope,unit,focus].forEach((c,i)=>{c.value=state.controls[i]})
    branch=state.branch
    draw()
    if(cy){
      const match=state.id?cy.getElementById(state.id):state.edge?cy.edges().filter(e=>JSON.stringify([e.source().id(),e.target().id(),e.data('row')])===state.edge):null
      node=match?.length?match[0]:null
      highlight()
      const m=state.camera
      if(m&&m.w===cy.width()&&m.h===cy.height())cy.viewport(m)
    }
    if(((state.id||state.edge)&&!node)||(branch&&!cy)||layer.selectedIndex===4&&!unit.value)
      loss.textContent='Selection missing from this sample. Go back or reset the map.'
    replay=false;buttons()
  }
  const crumbs=box(p,'stack crumbs')
  p.restoreBranch=value=>{branch=value;draw()}
  function drill(target){
    if(!ridge||layer.selectedIndex!==3||!target?.isNode?.()||bindScope.selectedIndex===2)return false
    const type=target.data('type')
    if(type==='set'){bindScope.selectedIndex=1;branch=''}
    else if(['container','project','folder'].includes(type)){branch=target.id();bindScope.selectedIndex=2}
    else return false
    draw()
    return true
  }
  const unit=select(bar,'Native unit',Array.from(new Set(data.checks.filter(r=>r.kind==='unit').map(c=>c.name).concat((data.connections||[]).filter(r=>r.unit).map(r=>r.unit)))).sort(),draw)
  const pick=select(bar,'Select node',['Select a node…'],()=>{
    node=cy.getElementById(pick.value)
    if(drill(node))return
    if(!node.length)node=null
    highlight()
    if(node)cy.zoom(Math.max(.95,cy.zoom())).center(node)
  })
  const palette=getComputedStyle(p),color=k=>palette.getPropertyValue('--map-'+k).trim()
  const colors={Observed:color('observed'),Declared:color('declared'),Inferred:color('inferred'),Native:color('native')}
  const hint=el(p,'div',null,'muted')
  hint.setAttribute('aria-live','polite')
  const scope=el(p,'small',null,'muted')
  const area=box(p,'map'),tools=box(p,'stack')
  const links=el(p,'details'),linkTitle=el(links,'summary'),listing=box(links,'bounded')
  const detached=el(p,'details'),detachedTitle=el(detached,'summary'),unlinked=box(detached,'bounded')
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
    ['Views','Storage uses the selected paths. All binds includes declared sources outside those paths. Host services and timers show direct systemd dependencies. A shared network does not prove traffic.'],
    ['Direction','Follow arrows downstream to possible consumers. Trace them upstream to find resources a service may depend on.'],
    ['Parallel arrows','Observed means a mount was visible. Declared means a bind was configured. Both may describe the same connection.'],
    ['Dashed arrows','An indirect connection through a shared view is inferred. Actual file use is unknown.'],
    ['systemd','Unit relationships include startup order and optional dependencies. Click an arrow for its exact evidence.'],
    ['Explore','Drag the background to pan, scroll to zoom, or use Fit. Filtering evidence changes which paths can be traced.']
  ]){const row=el(help,'p',null,'muted');el(row,'strong',title+' · ');el(row,'span',desc)}
  const info=box(p)
  let cy,node,frame
  button(tools,'−',()=>cy?.zoom(cy.zoom()/1.25));button(tools,'+',()=>cy?.zoom(cy.zoom()*1.25))
  button(tools,'Fit',()=>cy?.fit(undefined,32))
  button(tools,'Focus selection',()=>{
    if(!cy||!node){hint.textContent='Select a resource first.';return}
    const subset=node.isNode()?node.closedNeighborhood():node.union(node.connectedNodes())
    cy.fit(subset,38)
    if(cy.zoom()<.85)cy.zoom(.85).center(node)
  })
  button(tools,'Clear',()=>{
    if(layer.selectedIndex===3&&ridge){branch='';bindScope.selectedIndex=0;draw();return}
    node=null;highlight();frame?.()})
  function highlight(){
    if(!cy)return
    record()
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
    if(node.isNode())for(const neighbor of node.neighborhood().nodes().intersection(keep))
      line(info,neighbor.data('label'),neighbor.data('type'))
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
  bar.prepend(layer)
  function draw(){
    if(cy){cy.destroy();graphs=graphs.filter(g=>g!==cy)}
    cy=null;node=null;frame=null
    pick.length=1;info.replaceChildren()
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
    bindScope.hidden=!ridge||view!==3
    if(view!==3){branch='';bindScope.selectedIndex=0}
    p.dataset.branch=branch
    crumbs.replaceChildren();crumbs.hidden=!ridge||view!==3
    if(!crumbs.hidden){
      button(crumbs,'All binds',()=>{branch='';bindScope.selectedIndex=0;draw()})
      if(bindScope.selectedIndex)button(crumbs,'Docker services',()=>{branch='';bindScope.selectedIndex=1;draw()})
      if(branch)el(crumbs,'strong','/ '+branch.slice(branch.indexOf(':')+1))
    }
    const grouped=ridge&&view===3
    const depth=bindScope.selectedIndex
    const binds=grouped?(data.connections||[]).filter(r=>r.kind==='bind'):[]
    const folder=path=>path.split('/').filter(Boolean)
    const roots=new Map()
    for(const r of binds){
      const parts=folder(r.resource)
      if(!roots.has(parts[0]))roots.set(parts[0],parts.slice(0,-1))
      const common=roots.get(parts[0])
      while(common.length&&common.some((v,i)=>parts[i]!==v||i>=parts.length-1))common.pop()
    }
    const groupPath=path=>{
      const parts=folder(path),prefix=roots.get(parts[0])
      return '/'+(prefix?.length?prefix:parts.slice(0,1)).join('/')
    }
    const groupsByPair=new Map()
    filter.hidden=view!==0
    grouping.hidden=view===4
    legend.hidden=view!==0
    scope.textContent=[
      'Storage paths included in discovery · '+(data.scope?.inventory?.targets?.join(' · ')||'No path list supplied'),
      'Ovals are networks. Rectangles are containers or projects. Traffic is unknown.','Containers → published host ports · reachability unknown',
      'Declared bind sources across containers','Direct systemd references for '+(unit.value||'the selected host service or timer'),
      'Configured upstream → URL · reachability and activation unknown',
      'Attached volumes → containers · detached volumes excluded'
    ][view]
    listing.replaceChildren()
    if(grouped){
      scope.textContent='Declared binds · '+binds.length+' total · '+(branch?'Showing '+branch.slice(branch.indexOf(':')+1)+' · Clear for overview':depth===2?'Exact paths':'Select Docker services, a folder or service to expand. Folders group paths only.')
      grouping.hidden=depth===0
    }
    if(view!==4&&!grouped)for(const c of containersOf(data))id('container',c.name)
    if(view===4&&unit.value)id('unit',unit.value)
    for(const r of data.connections||[]){
      const row={...r,relation:r.kind,subject:r.container||r.unit}
      if(view===1&&r.kind==='network')edge(id('network',r.resource),id('container',r.container),'Observed',row)
      if(view===2&&r.kind==='published')edge(id('container',r.container),id('endpoint',endpoint(r.address,r.port)+'/'+r.resource.split('/')[1]),'Observed',row)
      if(view===6&&r.kind==='volume')edge(id('volume',r.resource),id('container',r.container),'Declared',row)
      if(view===3&&r.kind==='bind'){
        if(!grouped){edge(id('path',r.resource),id('container',r.container),'Declared',row);continue}
        const root=groupPath(r.resource)
        const project=grouping.selectedIndex&&data.docker.find(c=>c.name===r.container)?.project
        if(branch&&branch!=='folder:'+root&&branch!=='container:'+r.container&&branch!=='project:'+project)continue
        const target=depth?id('container',r.container):id('set','Docker services')
        if(depth===2){edge(id('path',r.resource),target,'Declared',row);continue}
        const source=id('folder',root),key=JSON.stringify([source,target])
        if(!groupsByPair.has(key)){
          const summary={relation:'Grouped declarations',subject:nodes.get(target).data.label,paths:[]}
          groupsByPair.set(key,summary)
          edge(source,target,'Declared',summary)
        }
        groupsByPair.get(key).paths.push(r.container+' · '+r.resource+' → '+r.destination+(r.readonly?' ro':' rw'))
      }
      if(view===4&&r.unit&&(r.unit===unit.value||r.resource===unit.value)){
        const pair=[id('unit',r.resource),id('unit',r.unit)]
        if(r.kind==='Triggers')pair.reverse()
        edge(...pair,'Native',row)
      }
    }
    if(view===5&&!data.sources?.proxy?.routes?.length)scope.textContent='No proxy routes available · inspect Coverage'
    if(view===5)for(const r of data.sources?.proxy?.routes||[])
      edge(id(!r.named_group&&data.docker.some(c=>c.name===r.upstream)?'container':'upstream',r.upstream),id('url',r.url),'Declared',{...r,relation:'Configured proxy',subject:r.host})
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
    if(grouped&&branch)scope.textContent=edges.length+' binds here · '+branch.slice(branch.indexOf(':')+1)+' · '+binds.length+' across all services'
    const connected=new Set(edges.flatMap(e=>[e.data.source,e.data.target]))
    const isolated=[...nodes.keys()].filter(k=>!connected.has(k))
    linkTitle.textContent='Relationship list · '+edges.length+' links · '+isolated.length+' isolated'
    const choose=id=>{if(cy){node=cy.getElementById(id);highlight();cy.zoom(1).center(node)}}
    for(const {data:e} of edges.slice(0,800)){
      const a=nodes.get(e.source).data.label,b=nodes.get(e.target).data.label
      const item=el(listing,'details')
      el(item,'summary',a+(view===1?' ↔ ':' → ')+b+' · '+e.row.relation)
      const actions=box(item,'stack')
      button(actions,'Locate '+a,()=>choose(e.source))
      button(actions,'Locate '+b,()=>choose(e.target))
      for(const [k,v] of Object.entries(e.row))if(v!=null)line(item,k.replaceAll('_',' '),String(v))
    }
    detached.hidden=!isolated.length
    detachedTitle.textContent='Resources without links in this view · '+isolated.length
    unlinked.replaceChildren()
    for(const key of isolated.slice(0,400)){
      const n=nodes.get(key).data
      line(unlinked,n.label,n.type)
      nodes.delete(key)
    }
    const limited=edges.length>800||connected.size+isolated.length>400
    area.hidden=tools.hidden=limited||!edges.length
    if(area.hidden){
      legend.hidden=true
      record()
      focus.disabled=pick.disabled=true
      if(grouped&&!edges.length){
        scope.textContent=binds.length?'No binds match the selected branch.':'No declared bind paths in this sample.'
        hint.textContent=binds.length?'Use All binds above to return to the overview.':
          data.coverage.connections?.status==='ok'?'Try Docker volumes for named storage, or refresh after a bind is added.':
          'Connection evidence is incomplete. Check Coverage and refresh the inventory.'
        return
      }
      hint.textContent=limited?'Map exceeds the interactive limit. Narrow the discovery scope. Inventory remains available.':
        view===6&&data.coverage.connections?.status==='ok'?'No attached Docker volumes observed. Bind mounts appear under All binds.':
        'No relationships observed in this view. Check filters and Coverage.'
      return
    }
    for(const {data:n} of nodes.values())el(pick,'option',n.label+' · '+n.type).value=n.id
    pick.disabled=false
    // A row per route keeps shared upstreams aligned. The list retains full labels.
    if(view===5&&edges.length){
      let index=0
      const ordered=new Map()
      for(const {data:e} of edges){
        if(!ordered.has(e.source))ordered.set(e.source,new Set())
        ordered.get(e.source).add(e.target)
      }
      for(const [source,targets] of ordered){
        nodes.get(source).position={x:0,y:68*(index+(targets.size-1)/2)}
        for(const target of targets)nodes.get(target).position={x:296,y:68*index++}
      }
    }
    cy=cytoscape({container:area,elements:[...nodes.values(),...edges],minZoom:.15,maxZoom:3,
      style:[
        {selector:'node',style:{label:'data(label)',color:color('ink'),'font-size':15,'text-valign':'center',shape:'roundrectangle',width:122,height:46,'background-color':color('container'),'text-wrap':'ellipsis','text-max-width':112}},
        {selector:'node[type="url"]',style:{width:246,'text-max-width':232,'background-color':color('path')}},
        {selector:'node[type="folder"]',style:{width:156,'text-max-width':150,'background-color':color('path')}},
        {selector:'node[type="network"]',style:{shape:'ellipse',width:155,'background-color':color('path')}},
        {selector:'node[type="path"]',style:{'background-color':color('path')}},
        {selector:'node[type="unit"]',style:{'background-color':color('unit')}},
        {selector:'edge',style:{width:2,'curve-style':'bezier','target-arrow-shape':view===1?'none':'triangle','line-color':'data(color)','target-arrow-color':'data(color)'}},
        {selector:'edge[kind="Inferred"]',style:{'line-style':'dashed'}},
        {selector:'.dim',style:{opacity:.12}},{selector:'node.chosen',style:{'border-color':ridge?'#cf7028':'white','border-width':4}},{selector:'edge.chosen',style:{width:5,'line-color':ridge?'#cf7028':'white','target-arrow-color':ridge?'#cf7028':'white'}}],
      layout:{name:view===5&&edges.length?'preset':view===0||view===1||view===4||grouped?'breadthfirst':'grid',roots:view===1?'node[type="network"]':undefined,directed:view!==1,padding:28,spacingFactor:1.04}})
    graphs.push(cy)
    const graph=cy
    frame=()=>{
      graph.resize().fit(undefined,28)
      if(graph.zoom()<.84){
        // Keep labels legible on entry. Fit remains an explicit overview.
        const first=graph.nodes().sort((a,b)=>a.position('y')-b.position('y')||a.position('x')-b.position('x'))[0]
        const x=view===5?Math.max(76,area.clientWidth/2-160):area.clientWidth/2-.95*first.position('x')
        graph.zoom(.95).pan({x,y:48-.95*first.position('y')})
        const bounds=graph.elements().renderedBoundingBox()
        if(bounds.w<=area.clientWidth-16)graph.panBy({x:(area.clientWidth-bounds.w)/2-bounds.x1,y:0})
        if(bounds.h<=area.clientHeight-16)graph.panBy({x:0,y:(area.clientHeight-bounds.h)/2-bounds.y1})
        if(!scope.textContent.includes('Pan to explore'))scope.textContent+=' · Pan to explore, Fit for overview'
      }
    }
    frame()
    let width=area.clientWidth,height=area.clientHeight
    const resize=new ResizeObserver(()=>{
      if(graph.destroyed()||(width===area.clientWidth&&height===area.clientHeight))return
      width=area.clientWidth;height=area.clientHeight
      frame()
    })
    resize.observe(area)
    graph.on('destroy',()=>resize.disconnect())
    graph.on('pan zoom',viewport)
    cy.on('tap',e=>{if(drill(e.target))return;node=e.target===cy?null:e.target;highlight()})
    highlight()

  }
  if(ridge&&mapTrail.at>=0)restore(mapTrail.at)
  else draw()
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
    const matches=t=>t.toLowerCase().includes(q.value.trim().toLowerCase())
    const live=(imported?.sources?.services||[]).map(([name,group,url,container,icon])=>[name,group,config[icon??2][2],url,container])
    const entries=launcher(imported?live:config,data).map((entry,i)=>{
      const row=imported?.sources?.services?.[i]
      return {...entry,aliases:row?.[5]||[],configured:row?.[6]==='configured'}
    })
    for(const group of new Set(entries.map(e=>e.group))){
      const rows=entries.filter(e=>e.group===group&&matches(e.name+' '+group+' '+e.container+' '+e.url+' '+e.aliases.join(' ')))
      if(!rows.length)continue
      el(list,'div',group,'over');const g=box(list,'grid')
      for(const r of rows){
        const a=el(g,'a',null,'tile');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer'
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
        svg.setAttribute('width',28);svg.setAttribute('height',28)
        const icon=document.createElementNS(svg.namespaceURI,'path')
        icon.setAttribute('d',r.icon);icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width',2);icon.setAttribute('fill','none')
        svg.append(icon);a.append(svg)
        el(a,'b',r.name+(mode==='Long data'?long:''));el(a,'small',r.container?(r.configured?'Configured · ':'')+r.container:'URL only','d-block');if(r.container)el(a,'small','● '+r.status.replaceAll('_',' '),tone(r.status))
      }
    }
    if(!list.children.length)el(list,'p',q.value?'No matching shortcuts. Check Coverage for container mappings.':'No shortcuts available. Inspect Coverage for route evidence.','muted')
    if(q.value&&imported)for(const item of data.sources?.kb?.items||[])
      if(matches(item.name+' '+item.home))line(list,item.name,item.home)
    if(q.value)for(const [name,md] of Object.entries(docs))if(matches(name+' '+md))detail(list,'KB · '+name,{document:md})
  }draw()
  el(p,'small','Status describes the backing container. HTTP availability is untested.')
}
function transferPanel(p){
  const rows=transfers(imported?data.sources.rpc:{result:'success',arguments:{torrents:['Debian live','Open movies','Public domain books','Map tiles','Linux archive','Museum audio'].map((name,i)=>({
    name:name+(mode==='Long data'?long:''),percentDone:[.72,.38,1,.91,1,1][i],status:[4,4,6,4,0,6][i],
    rateDownload:[12,5,0,2,0,0][i]*1048576,rateUpload:i===4?0:i*125000,uploadRatio:[.8,.12,4.1,-1,7.2,2][i]}))}})
  if(document.body.classList.contains('assembly')){
    const modes={'Transferring':t=>t.up||t.down,'Downloading':t=>t.down,'Uploading':t=>t.up,'Seeding':t=>t.status===6,
      'Queued':t=>[1,3,5].includes(t.status),'Checking':t=>t.status===2,'Issues':t=>t.error,'All':()=>true,
      'Best ratio':t=>t.ratio!=null,'Lowest ratio':t=>t.ratio!=null}
    const bar=box(p,'stack'),filter=select(bar,'Transfers',Object.keys(modes),show)
    const q=el(bar,'input');q.placeholder='Filter transfers';q.oninput=show
    const list=box(p,'bounded')
    function show(){
      const items=rows.filter(t=>modes[filter.value](t)&&t.name.toLowerCase().includes(q.value.toLowerCase()))
      items.sort((a,b)=>filter.value.includes('ratio')?(a.ratio-b.ratio)*(filter.value==='Best ratio'?-1:1):b.down-a.down||b.up-a.up)
      list.replaceChildren();el(list,'p',items.length+' of '+rows.length+' transfers · '+rows.filter(t=>t.error).length+' issues')
      for(const t of items.slice(0,200)){
        const row=box(list,'compactTransfer')
        el(row,'span',t.name)
        el(row,'small',(t.error?'Error · ':'')+Math.round(t.progress)+'% · ↓ '+Math.ceil(t.down/1024)+' ↑ '+Math.ceil(t.up/1024)+' KiB/s · Ratio '+(t.ratio?.toFixed(2)??'—'))
        if(t.progress<100)meter(row,t.progress)
      }
      if(items.length>200)el(list,'small','Showing 200. Narrow the filter for more.')
    }
    show();return
  }
  const s=select(box(p,'stack'),'Order',['Active','Best ratio','Lowest ratio'],draw),list=box(p)
  function draw(){
    list.replaceChildren()
    const sorted=s.selectedIndex?rows.filter(r=>r.ratio!=null).sort((a,b)=>(a.ratio-b.ratio)*(s.selectedIndex===1?-1:1)):rows.filter(r=>r.active||r.error||r.status===2).sort((a,b)=>Number(b.error)-Number(a.error)||b.down-a.down||b.up-a.up)
    if(!sorted.length)el(list,'p','No matching transfers','muted')
    for(const r of sorted.slice(0,document.body.classList.contains('assembly')?sorted.length:5)){
      line(list,r.name,(r.error?'Error · ':r.status===2?'Verifying · ':'')+Math.round(r.progress)+'%',r.error?'bad':'accent');meter(list,r.progress)
      el(list,'small','↓ '+(r.down/1048576).toFixed(1)+' MiB/s   ↑ '+(r.up/1024).toFixed(0)+' KiB/s   ·   Ratio '+(r.ratio??'—'))
    }
  }draw()
}
function news(p,priv){
  const titles=priv?['Open film collection','Creative Commons sound library','Public domain archive','Regional maps']:
    ['Designing tools that last','Inside a compressed filesystem','How a kernel schedules work','Preserving the early web']
  const rows=imported?data.sources[priv?'tracker':'news']:feed('<rss><channel>'+titles.map(t=>'<item><title>'+t+'</title></item>').join('')+'</channel></rss>',priv)
  renderFeed(p,rows,priv)
  el(p,'small',priv?'Private feed · titles only':imported?'Hacker News · captured':'Sample headlines · offline')
}
function work(p){
  if(imported){
    const kb=data.sources.kb,items=kb.items.filter(x=>x.status)
    if(window.ridgeProject?.()){
      const selected=items.find(r=>r.name===window.ridgeProject())
      button(p,'← All projects',window.clearProject)
      if(selected)window.projectView(p,selected)
      else el(p,'p','This project is no longer in the selected index.')
      return
    }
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
        if(window.showProject)button(list,row.name+' · '+row.status,()=>window.showProject(row),'projectline')
        else if(kb.docs?.[row.name])detail(list,row.name+' · '+row.status,{topic:row.home,excerpt:kb.docs[row.name]})
        else if(document.body.classList.contains('assembly'))detail(list,row.name,{topic:row.home,status:row.status,...(row.activity?{activity:row.activity}:{}),excerpt:'Only the index entry is available. No section selected for this note.'})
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
  if(imported?.live||document.body.classList.contains('assembly')){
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
  Infrastructure:{Overview:overview,'Host & capacity':host,History:chart,Inventory:inventory,Network:endpoints,Storage:mounts,Monitoring:monitoring,
    Attention:p=>{const a=alerts(data);if(!a.length)el(p,'p','No reported issues in this sample.','accent');displayIssues(p,a)},
    Coverage:coverage,Topology:topology},
  Services:{Launcher:services,Transmission:transferPanel},
  Feeds:{TorrentLeech:p=>news(p,true),'Hacker News':p=>news(p,false)},
  Work:{Projects:work,Tasks:taskPanel},Knowledge:{Documents:knowledge}}
if(standalone){
  delete groups.Knowledge
  delete groups.Work.Projects
}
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
    if(standalone){
      for(const field of ['sources','source_errors','last_read']){
        for(const key of ['kb','priority','tasks'])if(d[field])delete d[field][key]
      }
      for(const key of ['notes','writable','taskName'])delete d[key]
    }
    imported=d
    docs={...d.sources?.kb?.docs}
    if(typeof d.sources?.tasks==='string')docs['Task list']=d.sources.tasks
    $('footer').textContent='Private snapshot · no automatic refresh or writes. Reset for synthetic data.'
    const age=Date.now()/1000-d.at
    $('#scenario').value=age<0||age>180?'Stale':'Normal';$('#scenario').disabled=true
    $('header .tag').textContent='Local snapshot · '+d.environment
    $('header span:last-child').textContent=d.at?'Host · '+localTime(d.at):'Host unavailable'
    if(d.live){
      $('header .tag').textContent='Live lab · SSH'
      $('footer').textContent='Host every 15s · monitors every minute · inventory every 5 min. Interactive panels hold their view until Refresh.'
    }
    render()
}
function render(){
  if(location.protocol==='http:'&&!imported&&$('#reset').hidden)return
  if(imported?.live)rememberPanels()
  charts.forEach(c=>c.destroy());charts=[]
  graphs.forEach(g=>g.destroy());graphs=[]
  mode=$('#scenario').value;data=model()
  if(document.body.classList.contains('assembly')&&window.drawAssembly?.())return
  const stage=$('#stage');stage.style.width=$('#size').value;stage.replaceChildren()
  stage.dataset.density=$('#density').value
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.textContent===current))
  for(const name of new Set([current,$('#pair').value].filter(Boolean))){
    const p=box(el(stage,'article'),'inner')
    el(p,'div','Component  /  '+String(Object.keys(panels).indexOf(name)+1).padStart(2,'0'),'over')
    p.parentElement.dataset.panel=name
    el(p,'h2',window.drawAssembly&&name==='Launcher'?'Services':name)
    freshness(p,name)
    if(mode==='Loading'){el(p,'div',null,'spinner-border spinner-border-sm');el(p,'span','  Loading…');continue}
    if(mode==='Empty'){el(p,'p','No records in this sample.','muted');continue}
    if(mode==='Failure'&&!Object.hasOwn(groups.Infrastructure,name)){el(p,'p','Source unavailable. Retry with the next sample.','bad note');continue}
    if(name==='Launcher'&&data.sources?.proxy?.status==='partial')el(p,'p','Some routes could not be read. See Coverage.','warn note')
    if(imported?.sources?.kb?.origin&&['Projects','Documents','Tasks'].includes(name))
      el(p,'p',imported.sources.kb.origin,'muted')
    if(imported && !(standalone&&name==='Tasks') && !Object.hasOwn(groups.Infrastructure,name)&&!['Preferences','Feed connections','Shortcuts','Latest 24 hours'].includes(name)){
      const key=({Tasks:'tasks',Transmission:'rpc',TorrentLeech:'tracker','Hacker News':'news',Launcher:'services'})[name]||'kb'
      const src=imported.sources||{}
      if(name==='Tasks'&&src.tasks==null){
        el(p,'p','No shared task document connected. Switch to synthetic mode for disposable edits.','muted');continue
      }
      if(src[key]==null&&name!=='Launcher'&&!(name==='Transmission'&&data.client)){
        el(p,'p',key in src?(data.source_errors?.[key]||'Source unavailable at capture.'):'Source disabled for this capture.','warn note');continue
      }
      if(name==='Documents'&&!Object.keys(docs).length&&!window.drawAssembly){
        el(p,'p','No selected sections available.','muted');continue
      }
    }
    if(imported&&['Topology','Network','Inventory'].includes(name)&&data.coverage.connections?.status!=='ok')
      el(p,'p','Structural links · '+absence('connections'),'warn note')
    if(imported&&data.coverage.relationships.status!=='ok'&&['Topology','Storage'].includes(name))
      el(p,'p','Incomplete relationship search · inspect Coverage.','warn note')
    if(mode==='Stale')el(p,'p','Historical sample · current state unknown.','warn note')
    if(mode==='Partial')el(p,'p','Incomplete sample · some evidence unavailable.','warn note')
    try{panels[name](p);if(imported?.live&&(!window.drawAssembly||!['Documents','Preferences','Feed connections','Launcher','Tasks','Topology','Inventory','Transmission'].includes(name)))restorePanel(p,name)}catch(e){if(!imported)throw e;el(p,'p','Unsupported or incomplete data','warn')}
  }
}
for(const id of ['scenario','size','pair','density'])$('#'+id).onchange=render
const originalFooter=$('footer').textContent
$('#reset').onclick=()=>{
  views.clear();imported=null;file.value='';$('#scenario').disabled=false
  $('header .tag').textContent='●  Synthetic data';$('header span:last-child').textContent='ATLAS / 11:00 UTC'
  $('footer').textContent=originalFooter
  reset();for(const id of ['scenario','size','pair','density'])$('#'+id).selectedIndex=0;render()}
if(location.origin==='http://127.0.0.1:8765'&&/^\/[0-9a-f]{32}\/$/.test(location.pathname)){
  $('#reset').hidden=true
  $('#sample').closest('details').hidden=true
  $('#scenario').disabled=true
  $('header .tag').textContent='Connecting…'
  let latest,timer,busy=false,offline=false,lastContact
  const refresh=button($('.tools'),'Refresh',()=>{
    if(offline||!latest||Math.abs(Date.now()/1000-latest.generated)>90)poll()
    else activate(latest)
  },'active')
  const contact=el($('header').parentElement,'small',null,'muted')
  $('header').after(contact)
  contact.setAttribute('role','status')
  // Keep the age of held observations visible even if the panel is not redrawn.
  function updateAges(){
    for(const tag of document.querySelectorAll('[data-observed]')){
      const age=Date.now()/1000-Number(tag.dataset.observed)
      tag.textContent=tag.dataset.source+' · '+elapsed(age)
      if(age>Number(tag.dataset.ttl)){
        tag.className='warn'
        tag.textContent+=' · stale'
      }
    }
  }
  refresh.disabled=true
  async function poll(){
    if(busy)return
    busy=true;clearTimeout(timer)
    if(offline){refresh.disabled=true;refresh.textContent='Retrying…'}
    try{
      const response=await fetch('state',{cache:'no-store',signal:AbortSignal.timeout(8000)})
      if(!response.ok)throw Error()
      const sample=await response.json()
      if(!sample.live||!Number.isFinite(sample.generated)||Math.abs(Date.now()/1000-sample.generated)>90)throw Error()
      latest=sample
      refresh.disabled=false;refresh.textContent='Refresh'
      if(!window.ridgeDirty?.()&&(offline||!imported||(document.body.classList.contains('front')&&!window.ridgeEditing)||(!window.ridgeEditing&&!$('#pair').value&&['Overview','Host & capacity','History','Monitoring','Attention'].includes(current)&&
        !$('#stage :focus')&&!$('#stage details:not([open]) details[open]')&&!$('#stage canvas:hover'))))activate(latest)
      else { $('header .tag').textContent='View held · Refresh for latest';window.ridgeLatest=latest }
      offline=false;lastContact=new Date().toLocaleString()
      contact.textContent=''
    }catch{
      refresh.disabled=false;refresh.textContent='Reconnect'
      $('header .tag').textContent='Disconnected · current state unknown'
      contact.textContent=(lastContact?'Last fresh response · '+lastContact:'No fresh response yet')+' · Retrying every 15 seconds'
      if(imported&&!offline&&!window.ridgeDirty?.()){$('#scenario').value='Stale';render()}
      offline=true
    }finally{busy=false;updateAges();timer=setTimeout(poll,15000)}
  }
  poll()
}else if(captured){
  button($('.tools'),'Server snapshot',()=>activate(captured),'active')
  activate(captured)
}else render()
