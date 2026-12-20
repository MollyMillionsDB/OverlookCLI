const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER,headless:true})
  try {
    const page=await browser.newPage({viewport:{width:1360,height:940}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected request')})
    await page.goto(pathToFileURL('Overlook-Lab.html').href)
    const result=await page.evaluate(()=>{
      const bad=[]
      for(const size of ['360px','100%']){
        $('#size').value=size
        for(const state of $('#scenario').options){
          $('#scenario').value=state.value
          for(const name of Object.keys(panels)){
            current=name;render()
            const card=$('article')
            if(card.scrollWidth>card.clientWidth+1)bad.push([name,size,mode])
          }
        }
      }
      $('#reset').click()
      current='Topology';render()
      const g=graphs[0]
      const focus=$('select[aria-label="Focus"]'),pick=$('select[aria-label="Select node"]')
      if(!focus.disabled)throw Error('Missing focus guard')
      pick.value='path:/archive';pick.onchange()
      if(focus.disabled)throw Error('Direction unavailable')
      focus.value='Upstream';focus.onchange()
      const before=g.nodes('.dim').length
      focus.value='Downstream';focus.onchange()
      if(before<=g.nodes('.dim').length)throw Error('Direction unchanged')
      g.nodes().first().emit('tap')
      if(!g.nodes('.chosen').length)throw Error('node selection')
      g.edges().first().emit('tap')
      if(!g.edges('.chosen').length)throw Error('edge selection')
      const grouping=$('select[aria-label="Group containers"]')
      grouping.selectedIndex=1;grouping.onchange()
      graphs[0].nodes('[type="project"][label="notes"]').first().emit('tap')
      if(!$('article').textContent.includes('notes-db'))throw Error('Project grouping')
      const s=$('article select');s.value='Inferred';s.onchange()
      if(graphs[0].edges().length!==3)throw Error('inference')
      const changed=structuredClone(fixture)
      changed.docker.push({name:'new-worker',state:'exited'},{name:'isolated',state:'running'})
      changed.connections.push({container:'new-worker',kind:'network',resource:'floor'},
        {container:'new-worker',kind:'bind',resource:'/spool',destination:'/in',readonly:true})
      changed.usage.push({name:'late-arrival',cpu:'0%',memory:'0B / 256MiB'})
      changed.sources={services:[]}
      activate(changed)
      for(const name of ['Inventory','Launcher','Topology']){
        current=name;render()
        for(const label of ['new-worker','isolated','late-arrival'])
          if(!$('article').textContent.includes(label))throw Error('Missing resource in '+name)
        if(name==='Launcher'&&$('article a'))throw Error('Invented link')
      }
      const layer=$('select[aria-label="Topology view"]')
      for(const value of ['Network membership','Published ports','All binds','Native units']){
        layer.value=value;layer.onchange()
        if(!graphs[0].nodes().length)throw Error('Empty '+value)
        if(value==='Network membership'&&!graphs[0].nodes('[label="floor"]').length)throw Error('Membership')
      }
      $('#reset').click()
      const md='# Tasks\r\n- [ ] One\r\n'
      if(edit(md,md,'toggle',1)!=='# Tasks\r\n- [x] One\r\n')throw Error('Markdown')
      let failures=0
      for(const fn of [()=>edit('changed',md,'remove',1),()=>edit(md,md,'add','a\nb'),
        ()=>feed('<!DOCTYPE rss><rss/>',true),()=>transfers({result:'denied'}),
        ()=>launcher([['a','b','c','javascript:alert(1)']],fixture)]){
        try{fn()}catch{failures++}
      }
      if(failures!==5)throw Error('guardrails')
      const rss='<rss><channel><item><title>A</title><link>CANARY</link><comments>https://news.ycombinator.com/item?id=23</comments></item></channel></rss>'
      if(JSON.stringify(feed(rss,true)).includes('CANARY')||feed(rss,true)[0].url||!feed(rss,false)[0].url)throw Error('rss')
      return bad
    })
    assert.deepEqual(result,[])
    await page.selectOption('#pair','Projects')
    await page.waitForFunction(()=>{const g=graphs[0],r=g.elements().renderedBoundingBox();return r.x1>=0&&r.x2<=document.querySelector('.map').clientWidth},null,{timeout:4000})
    page.setDefaultTimeout(4000)
    await page.getByRole('button',{name:'Tasks',exact:true}).click()
    await page.selectOption('#pair','Documents')
    await page.fill('form input','<img src=x> test')
    await page.click('form button')
    assert.equal(await page.locator('img').count(),0)
    await page.locator('input[type=checkbox]').first().click()
    await page.getByText('Remove',{exact:true}).first().click()
    await page.getByText('Confirm',{exact:true}).click()
    await page.getByRole('button',{name:'Launcher'}).click()
    await page.fill('article input','reading room')
    assert.ok(await page.locator('article details').count())
    await page.setViewportSize({width:375,height:812})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const json=await page.evaluate(()=>JSON.stringify(fixture))
    await page.setInputFiles('#sample',{name:'sample.json',mimeType:'application/json',buffer:Buffer.from(json)})
    await page.waitForSelector('header .tag:has-text("Local snapshot")')
    assert.ok(await page.isDisabled('#scenario'))
    await page.evaluate(()=>{
      activate({...fixture,sources:{services:[['Archive','Apps','https://example.invalid','reader']],
        kb:{items:[{name:'Integration',status:'in-progress',home:'Review'}],docs:{Selected:'## Summary\nOnly this'},skipped:0},
        rpc:null,news:[{title:'Headline',url:null}]}})
      for(const [name,expected] of Object.entries({Projects:'Integration',Documents:'Only this',Launcher:'Archive',
          Transmission:'Source unavailable',TorrentLeech:'disabled','Hacker News':'Headline',Tasks:'No shared task'})){
        current=name;render()
        if(!$('article').textContent.includes(expected))throw Error(name)
      }
      activate({...fixture,sources:{tasks:'- [ ] Review sample'}})
      current='Tasks';render()
      $('article input[type=checkbox]').click()
      if(docs['Task list']!=='- [x] Review sample'||imported.sources.tasks!=='- [ ] Review sample')
        throw Error('Review edits escaped the sandbox')
    })
    await page.click('#reset')
    const live=await browser.newPage()
    live.on('pageerror',e=>errors.push(e.message))
    const sample=await page.evaluate(()=>structuredClone(fixture))
    const now=Math.floor(Date.now()/1000)
    Object.assign(sample,{at:now,generated:now,live:true,sources:{services:[],proxy:{routes:[
      {host:'app.example.invalid',url:'https://app.example.invalid',upstream:'reader'}]}},
      jobs:[{watched:true,name:'example.timer',issue:'overdue',results:{}}]})
    const html=require('node:fs').readFileSync('Overlook-Lab.html','utf8').replace("connect-src 'none'","connect-src 'self'")
    await live.route('**/*',r=>r.request().url().endsWith('/state')?r.fulfill({json:sample}):r.fulfill({contentType:'text/html',body:html}))
    await live.goto('http://127.0.0.1:8765/'+'a'.repeat(32)+'/')
    await live.waitForSelector('header .tag:has-text("Live lab")',{timeout:5000})
    await live.getByRole('button',{name:'Monitoring',exact:true}).click()
    await live.waitForSelector('summary:has-text("example.timer")')
    await live.getByRole('button',{name:'Topology',exact:true}).click()
    await live.locator('[aria-label="Topology view"]').selectOption({label:'Proxy routes'})
    assert.equal(await live.evaluate(()=>graphs[0].edges().length),1)
    await live.close()
    assert.deepEqual(errors,[])
    console.log('17 components × 7 scenarios × 2 widths, graph, editing, search, privacy and mobile passed')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
