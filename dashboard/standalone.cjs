const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.LAB_BROWSER,headless:true})
 try{
  const p=await b.newPage(),errors=[]
  p.setDefaultTimeout(2300)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.goto(pathToFileURL('Overlook-Compare.html').href)
  const touch=await b.newPage({hasTouch:true,viewport:{width:375,height:820}})
  await touch.goto(pathToFileURL('Overlook-Compare.html').href)
  const tap=name=>touch.getByRole('button',{name,exact:true}).tap()
  await tap('Edit Home')
  const count=await touch.locator('.widgetSlot').count()
  await tap('Add widget')
  assert.equal(await touch.locator('.widgetSlot').count(),count+1)
  await tap('Undo change')
  assert.equal(await touch.locator('.widgetSlot').count(),count)
  await tap('Cancel')
  assert.equal(await touch.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await touch.close()
  const hit=name=>p.getByRole('button',{name,exact:true}).click()
  for(const width of [1280,1100,960,760,375,320]){
    await p.setViewportSize({width,height:860})
    await p.waitForTimeout(100)
    if(process.env.CAPTURE)await p.screenshot({path:'home'+width+'.png',fullPage:true})
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,String(width))
    if(width>=960)assert.equal(await p.locator('.spread').evaluate(x=>getComputedStyle(x).gridTemplateColumns.split(' ').length),3)
  }
  assert.doesNotMatch(await p.locator('body').innerText(),/Knowledge|Projects|Priority documents|KB\b/)
  await hit('Work')
  await hit('＋ Add task')
  await p.getByLabel('Task title').fill('Review preview')
  await hit('Add task')
  await p.getByLabel('Complete Review preview').click()
  await p.getByText('Completed · 1').click()
  await p.getByLabel('Reopen Review preview').click()
  await hit('New list')
  await p.getByLabel('List name').fill('Weekend')
  await hit('Save')
  await hit('Home')
  assert.match(await p.locator('#home').innerText(),/Verify the archive/)
  await p.setViewportSize({width:960,height:850})
  await hit('Arrange shortcuts')
  await p.getByRole('button',{name:'Move later · Cinema'}).click()
  await hit('Save all')
  assert.match(await p.locator('#home .shortcut').first().innerText(),/Transfers/)
  await hit('Edit Home')
  await hit('Add widget')
  await p.getByLabel('Widget list').last().selectOption({label:'Weekend'})
  await p.getByRole('button',{name:'Right',exact:true}).nth(1).click()
  if(process.env.CAPTURE)await p.screenshot({path:'layout.png'})
  await hit('Save changes')
  await p.locator('#home').getByText('Weekend',{exact:true}).waitFor()
  await p.locator('#home .checklist').filter({hasText:'Weekend'}).getByText('＋ Add task').click()
  await p.getByLabel('Task title').fill('Weekend task')
  await hit('Add task')
  assert.equal(await p.getByLabel('Complete Weekend task').count(),1)
  await hit('Edit Home')
  await hit('Reset layout')
  await hit('Undo change')
  assert.equal(await p.getByLabel('Widget list').count(),2)
  await p.getByLabel('Widget list').last().selectOption({label:'Tasks'})
  await hit('Undo change')
  assert.equal(await p.getByLabel('Widget list').last().locator('option:checked').innerText(),'Weekend')
  await hit('Reset layout')
  await hit('Cancel')
  assert.equal(await p.getByLabel('Complete Weekend task').count(),1)
  await hit('Work')
  await p.getByLabel('Task list').selectOption({label:'Weekend'})
  await hit('Rename list')
  await p.getByLabel('List name').fill('Plans')
  await hit('Save')
  await hit('Archive')
  await p.getByText('Archived · 1').click()
  await hit('Restore')
  await hit('Home')
  await p.locator('#home .checklist').getByText('Plans',{exact:true}).waitFor()
  assert.equal(await p.getByLabel('Complete Weekend task').count(),1)
  await hit('Settings')
  assert.doesNotMatch(await p.locator('#stage').innerText(),/Knowledge|Projects|Priority documents|KB\b/)
  await p.setViewportSize({width:1100,height:850})
  await p.getByLabel('Landscape').selectOption({label:'Night'})
  await p.locator('#stage summary').filter({hasText:'Hacker News'}).click()
  await p.getByLabel('Entries · Hacker News').selectOption('3')
  await p.locator('.localActions:visible .active').click()
  await hit('Discard changes')
  assert.equal(await p.getByLabel('Landscape').inputValue(),'Auto')
  assert.equal(await p.getByLabel('Entries · Hacker News').inputValue(),'3')
  await hit('Services')
  await p.getByText('Customize Cinema',{exact:true}).click()
  await p.getByRole('button',{name:'Book icon'}).click()
  const cinema=p.locator('.serviceCard').filter({hasText:'Customize Cinema'})
  assert.equal(await cinema.locator('.serviceHead .g2').count(),1)
  await p.getByText('Customize Transfers',{exact:true}).click()
  await p.getByLabel('Display name · Transfers').fill('New transfers')
  assert.equal(await p.locator('.serviceCard details[open]').count(),1)
  if(process.env.CAPTURE)await p.screenshot({path:'editing.png'})
  await p.locator('.localActions:visible .active').click()
  assert.equal(await p.locator('.serviceCard.modified').count(),1)
  await hit('Home')
  await hit('Discard changes')
  await p.locator('#home .shortcut').first().waitFor()
  assert.match(await p.locator('#home').innerText(),/New transfers/)
  await hit('Settings')
  await p.getByLabel('Landscape').selectOption({label:'Night'})
  await hit('Services')
  await hit('Save changes')
  await cinema.waitFor()
  await p.goBack()
  await p.getByLabel('Landscape').waitFor()
  assert.equal(await p.getByLabel('Landscape').inputValue(),'Night')
  await p.getByLabel('Landscape').selectOption({label:'Day'})
  await p.goForward()
  await hit('Discard changes')
  await cinema.waitFor()
  await hit('Infrastructure')
  if(process.env.CAPTURE)await p.screenshot({path:'overview3.png'})
  await hit('Monitoring')
  await p.getByText('Service operations',{exact:true}).waitFor()
  assert.doesNotMatch(await p.locator('#stage').innerText(),/Services with a usable health result/)
  if(process.env.CAPTURE)await p.screenshot({path:'operations.png'})
  const partial=await p.evaluate(()=>{
    const d={checks:[{kind:'coverage',docker_complete:true,docker_count:1,systemd_complete:false},
      {kind:'container',name:'app',state:'running',assessment:'running_unchecked'}],
      docker:[{name:'app',state:'running'}],coverage:{checks:{status:'partial'},docker:{status:'ok'}}}
    const s=serviceEvidence(d)
    d.checks[0].docker_count=2
    return [s.running.length,s.complete,serviceEvidence(d).running.length]
  })
  assert.deepEqual(partial,[1,false,0])
  const scenarios=await p.evaluate(()=>{
    const ok={status:'ok'},base={docker:[],checks:[],monitors:[],coverage:{checks:ok,docker:ok}}
    const all=Array.from({length:14},(_,i)=>({name:'app'+i,state:'running',...(i<3?{health:'healthy'}:{healthcheck:'absent'})}))
    const unit={name:'host.service',kind:'unit',assessment:'active',substate:'running'}
    const view=d=>{
      const sample={...base,...d},s=serviceEvidence(sample)
      return [s.running.length,s.other.length,s.incidents.length,s.checked.length,alerts(sample).length,s.summary]
    }
    return [view({docker:all}),view({checks:[unit]}),
      view({checks:[unit,{...unit,name:'job.service',assessment:'inactive',substate:'dead'},
        {...unit,name:'failed.service',assessment:'failed',substate:'failed'}]}),
      view({docker:[{name:'bad',state:'dead'},{name:'stopped',state:'exited'}]}),
      view({checks:[unit],docker:all,coverage:{checks:ok,docker:{status:'partial'}}}),
      view({}),view({docker:[{name:'x',state:'running'}],checks:[{name:'x',kind:'container',state:'paused'}]})]
  })
  assert.deepEqual(scenarios,[
    [14,0,0,3,0,'14 running'],[1,0,0,0,0,'1 running'],
    [1,1,1,0,1,'1 service issue'],[0,1,1,0,1,'1 service issue'],
    [1,0,0,0,1,'Service evidence incomplete'],[0,0,0,0,0,'No service evidence'],
    [0,0,1,0,1,'1 service issue']])
  await hit('Coverage')
  if(process.env.CAPTURE)await p.screenshot({path:'coverage.png'})
  const identity=await p.evaluate(()=>{
    const d={docker:[{name:'a',health:'healthy'},{name:'b',health:'unhealthy'}],
      checks:[{name:'a',kind:'unit',assessment:'active'},{name:'a.service',kind:'unit',substate:'running'},
        {name:'b',kind:'container',assessment:'healthy'}],coverage:{checks:{status:'ok'}},
      sources:{services:[['A','','https://a.invalid','a'],['A','','https://b.invalid','a'],['C','','https://c.invalid','']]}}
    const s=serviceEvidence(d)
    return [s.rows.map(r=>r.id),s.checked.map(r=>r.id),s.rows[0].routes.size,s.unlinked.size,s.rows[1].result,
      alerts({...d,monitors:[]}).filter(x=>x.includes('Container b'))]
  })
  assert.deepEqual(identity,[['container:a','container:b','unit:a.service'],['container:a'],2,1,'Conflicting results',['Container b · Conflicting results']])
  const observations=await p.evaluate(()=>{
    const at=Math.floor(Date.now()/1000),ok={status:'ok',at,ttl:60}
    const sample={live:true,docker:[{name:'worker',health:'healthy'}],checks:[],
      coverage:{checks:ok,docker:ok}}
    const results=[ok,{...ok,at:at-120},{...ok,at:at+120},{...ok,status:'partial'}].map(docker=>
      serviceEvidence({...sample,coverage:{checks:ok,docker}}).checked.length)
    const native=serviceEvidence({...sample,docker:[],checks:[{kind:'unit',name:'worker.service',substate:'running'}],
      coverage:{checks:ok}})
    return [results,native.rows.map(r=>r.id),native.checked.length,native.fresh]
  })
  assert.deepEqual(observations,[[1,0,0,0],['unit:worker.service'],0,true])
  const runtimeConflict=await p.evaluate(()=>serviceEvidence({
    docker:[{name:'worker',state:'exited',health:'healthy'}],checks:[],
    coverage:{checks:{status:'ok'}},sources:{}}).rows[0])
  assert.equal(runtimeConflict.checked,false)
  assert.equal(runtimeConflict.result,'Conflicting results')
  await hit('Storage')
  await p.getByText('Application paths',{exact:true}).waitFor()
  if(process.env.CAPTURE)await p.screenshot({path:'storage.png',fullPage:true})
  await p.getByText('Ready on demand',{exact:true}).waitFor()
  assert.match(await p.locator('#stage').innerText(),/1.22 TiB available/)
  const restore=await p.evaluate(()=>{
    const saved=structuredClone(imported)
    imported.shares.rows[0]={target:'/archive',policy:'required',state:'missing'}
    imported.docker=[];imported.checks=[];imported.jobs=[];imported.monitors=[]
    imported.sources={};imported.audit=[]
    return saved
  })
  await hit('Monitoring')
  await p.getByText('Required network storage is missing',{exact:true}).waitFor()
  await hit('Inspect storage')
  await p.getByText('Required network storage is missing',{exact:true}).waitFor()
  await hit('Home')
  assert.match(await p.locator('#home .review').innerText(),/archive.*missing/)
  await hit('Infrastructure');await hit('Attention')
  assert.doesNotMatch(await p.locator('#stage').innerText(),/library/)
  await p.evaluate(saved=>{
    imported=saved
    imported.shares.rows[0].capacity.status='timeout'
    render()
  },restore)
  await p.getByText(/Capacity check timed out/).waitFor()
  await hit('Storage')
  await p.getByText(/Last measured/).waitFor()
  await p.evaluate(saved=>{imported=saved;render()},restore)
  assert.doesNotMatch(await p.locator('#stage').innerText(),/Last measured|timed out/)
  await hit('Topology')
  const view=p.getByLabel('Topology view',{exact:true})
  await view.selectOption({label:'Container networks'})
  await view.selectOption({label:'Host services and timers'})
  await hit('← Back')
  assert.equal(await view.locator('option:checked').innerText(),'Container networks')
  assert.ok(await p.evaluate(()=>graphs[0].nodes('[type="network"]').every(n=>
    n.neighborhood('node').every(m=>m.position('y')!==n.position('y')))))
  if(process.env.CAPTURE)await p.screenshot({path:'network.png'})
  await hit('History')
  await p.getByLabel('Metric',{exact:true}).selectOption({label:'I/O pressure'})
  await p.getByLabel('Add metric').selectOption({label:'CPU'})
  await p.getByLabel('Add metric').selectOption({label:'Memory'})
  await hit('Home')
  await hit('Infrastructure')
  await hit('History')
  assert.equal(await p.getByLabel('Metric',{exact:true}).inputValue(),'I/O pressure')
  assert.equal(await p.locator('#stage button').filter({hasText:/Remove (CPU|Memory)/}).count(),2)
  assert.deepEqual(await p.evaluate(()=>[charts[0].scales.pressure.position,charts[0].scales.y.options.title.text]),['right','Usage (%)'])
  if(process.env.CAPTURE)await p.screenshot({path:'history.png'})
  await hit('Remove CPU')
  const live=await b.newPage()
  live.setDefaultTimeout(3000)
  live.on('pageerror',e=>errors.push(e.message))
  const sample=await p.evaluate(()=>structuredClone(imported))
  sample.live=true
  delete sample.sources.rpc
  sample.client='https://client.example/transmission/web/'
  sample.generated=Math.floor(Date.now()/1000)
  sample.sources.kb={items:[{name:'FORBIDDEN'}],docs:{FORBIDDEN:'PRIVATE'}}
  sample.sources.tasks='- [ ] FORBIDDEN'
  sample.sources.priority=['12.34']
  const html=require('node:fs').readFileSync('Overlook-Compare.html','utf8').replace("connect-src 'none'","connect-src 'self'")
  const state={version:'v',lists:[{id:'one',name:'Errands',items:[{id:'a',title:'Collect',done:false}]}]}
  let db={version:'',sources:[]},preferences={version:'',prefs:{}},conflict=false
  await live.route('**/*',async r=>{
    const url=r.request().url()
    if(url.endsWith('/'))return r.fulfill({contentType:'text/html',body:html})
    if(url.endsWith('/subscriptions')){
      const {op,source}=r.request().postDataJSON()
      if(op==='test')return r.fulfill({json:{ticket:'t',status:'Testing'}})
      if(op==='result')return r.fulfill({json:{status:'Current',count:3}})
      if(op==='save'){
        if(conflict)return r.fulfill({status:409})
        db={version:'1',sources:[{id:'a'.repeat(24),name:source.name,auth:source.auth,enabled:true,minutes:30,status:'Current',
          rows:['Ridge garden','Ridge river','Ridge forest','Second forest','Third forest','Fourth forest'].map(title=>({title}))}]}
      }
      if(op==='remove')db={version:'2',sources:[]}
      return r.fulfill({json:db})
    }
    if(url.endsWith('/preferences')){
      const req=r.request().postDataJSON()
      if(req.prefs){
        preferences={version:'1',prefs:req.prefs}
        await new Promise(resolve=>setTimeout(resolve,250))
      }
      return r.fulfill({json:preferences})
    }
    if(url.endsWith('/state'))return r.fulfill({json:sample})
    if(url.endsWith('/lists'))return r.request().postDataJSON().op?r.fulfill({status:409}):r.fulfill({json:state})
    errors.push(url);return r.abort()
  })
  await live.addInitScript(()=>{
    const interval=window.setInterval
    window.setInterval=(fn,ms,...args)=>{
      if(ms===30000)window.refreshPreferences=fn
      return interval(fn,ms,...args)
    }
  })
  await live.goto('http://127.0.0.1:8765/'+'a'.repeat(32)+'/')
  await live.locator('#home .downloads a').waitFor()
  assert.equal(await live.locator('#home .downloads a').getAttribute('href'),sample.client)
  await live.getByLabel('Complete Collect').click()
  await live.getByText(/Tasks changed elsewhere/).waitFor()
  assert.equal(await live.getByLabel('Complete Collect').isChecked(),false)
  state.lists[0].items[0].title='Changed on another device'
  await live.locator('#apply').click()
  await live.getByLabel('Complete Changed on another device').waitFor()
  await live.locator('#find input').fill('FORBIDDEN')
  assert.match(await live.locator('#results').innerText(),/No matching/)
  assert.doesNotMatch(await live.locator('body').innerText(),/FORBIDDEN|Priority documents/)
  const press=name=>live.getByRole('button',{name,exact:true}).click()
  await live.locator('#find input').fill('')
  await press('Settings');await press('Feed connections');await press('Add feed')
  await live.getByLabel('Display name').fill('Wild places')
  await live.getByLabel('Feed URL').fill('https://reader.example/SECRET')
  await press('Test connection')
  await live.getByText(/Connection successful/).waitFor()
  for(const width of [375,1050]){
    await live.setViewportSize({width,height:840})
    assert(await live.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(process.env.CAPTURE)await live.screenshot({path:'feed'+width+'.png',fullPage:true})
  }
  await press('Home');await press('Keep editing')
  await press('Save feed');await live.getByText('Wild places',{exact:true}).waitFor()
  assert.equal(await live.evaluate(()=>views.has('Feed connections')),false)
  await press('Edit feed')
  assert.equal(await live.getByLabel('Feed URL').inputValue(),'')
  await live.getByLabel('Display name').fill('Forest')
  conflict=true;await press('Save feed')
  await live.getByText(/Feeds changed elsewhere/).waitFor()
  assert.equal(await live.getByLabel('Display name').inputValue(),'Forest')
  conflict=false;await press('Cancel')
  await press('Home');await press('Edit Home')
  for(const [title,word] of [['Outdoors','garden,river'],['Hiking','forest']]){
    await live.getByLabel('Widget type').selectOption({label:'Feed'})
    await press('Add widget')
    await live.getByLabel('Widget title').last().fill(title)
    await live.getByLabel('Include keywords').last().fill(word)
    await live.getByLabel('Exclude keywords').last().fill('river')
    const widget=live.locator('.widgetSlot').filter({has:live.getByLabel('Widget title')}).last()
    assert.equal(await widget.locator('.headline').count(),title==='Hiking'?4:1)
    assert.equal(await widget.locator('input').first().evaluate(i=>getComputedStyle(i).backgroundColor===getComputedStyle(i.closest('.widgetSlot').querySelector('select')).backgroundColor),true)
    if(process.env.CAPTURE)await widget.screenshot({path:'b2widget.png'})
  }
  await press('Save changes')
  await live.getByRole('button',{name:'Edit Home',exact:true}).waitFor()
  assert.deepEqual(preferences.prefs.layout.filter(w=>w.kind==='subscription').map(w=>[w.title,w.include,w.exclude]),
    [['Outdoors','garden,river','river'],['Hiking','forest','river']])
  await live.getByText('Ridge forest',{exact:true}).waitFor()
  assert.doesNotMatch(JSON.stringify(preferences),/SECRET/)
  assert.equal(await live.getByText('Ridge garden',{exact:true}).count(),1)
  assert.equal(await live.getByText('Ridge river',{exact:true}).count(),0)
  await live.getByText('Fourth forest',{exact:true}).waitFor()
  preferences.prefs.layout.find(w=>w.title==='Hiking').limit=3
  preferences.version='2'
  await live.evaluate(()=>window.refreshPreferences())
  await live.getByText('Fourth forest',{exact:true}).waitFor({state:'detached'})
  assert.equal(await live.getByText('Ridge garden',{exact:true}).count(),1)
  await press('Hiking');await press('Remove feed')
  await live.getByText(/Affected Home widgets.*2/).waitFor()
  await press('Remove connection')
  await live.getByText(/No custom feeds/).waitFor()
  await press('Home')
  assert.equal(await live.getByText(/Source removed/).count(),2)
  state.lists.push({id:'two',name:'Other',items:[]})
  await live.reload()
  await live.getByLabel('Complete Changed on another device').waitFor()
  await press('Edit Home')
  assert.equal(preferences.prefs.layout.find(w=>w.kind==='tasks').list,'one')
  await live.getByLabel('Widget list').first().selectOption({label:'Other'})
  await press('Save changes')
  await live.getByRole('button',{name:'Other',exact:true}).waitFor()
  await press('Edit Home')
  await live.getByLabel('Widget list').first().selectOption({label:'Errands'})
  await press('Save changes')
  await live.getByRole('button',{name:'Edit Home',exact:true}).waitFor()
  assert.equal(preferences.prefs.layout.find(w=>w.kind==='tasks').list,'one')
  state.lists.shift()
  await live.reload()
  await live.getByText(/List unavailable/).waitFor()
  await press('Edit Home')
  await live.getByLabel('Widget list').first().selectOption({label:'Other'})
  await press('Save changes')
  await live.getByRole('button',{name:'Other',exact:true}).waitFor()
  assert.equal(preferences.prefs.layout.find(w=>w.kind==='tasks').list,'two')
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
