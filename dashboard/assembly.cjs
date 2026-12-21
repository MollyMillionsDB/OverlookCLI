const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LAB_BROWSER,headless:true})
 try{
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('external request')})
  p.setDefaultTimeout(2500)
  await p.goto(pathToFileURL('Overlook-Compare.html').href)
  assert.deepEqual(errors,[])
  const hit=name=>p.getByRole('button',{name,exact:true}).click()
  { const name='Ridge'

   for(const width of [1440,1167,960,760,375]){
    await p.setViewportSize({width,height:960})
    if(process.env.LAB_VISUAL&&[1440,375].includes(width))await p.screenshot({path:'visual/'+name[0]+width+'.png',fullPage:true})
    assert.equal(await p.locator('.appgrid .shortcut').count(),8)
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+width)
   }
   await p.setViewportSize({width:1280,height:840})
   await p.getByText('Memory',{exact:true}).click()
   assert.equal(await p.getByLabel('Metric',{exact:true}).inputValue(),'Memory')
   await hit('Home')
   await hit('Show 1 more')
   await hit('Show fewer')
   await hit('Work')
   await p.waitForSelector('article[data-panel="Projects"]')
   await hit('Tasks')
   await hit('＋ Add task')
   await p.getByLabel('Task title').fill('Review preview')
   await hit('Confirm')
   await hit('Complete Review preview')
   await hit('Confirm')
   await hit('Settings')
   await p.getByLabel('Landscape',{exact:true}).selectOption('Night')
   await hit('Save changes')
   await hit('Services')
   await hit('Shortcuts')
   await p.getByLabel('Display name · Cinema').fill('Movies')
   await hit('Save changes')
   await hit('Home')
   assert.equal(await p.locator('#home').getAttribute('data-light'),'night')
   assert.ok(await p.getByText('Movies',{exact:true}).isVisible())
   await hit('Infrastructure')
   await hit('Topology')
   await p.waitForSelector('.map canvas')
   await hit('Knowledge')
   await hit('Home')
   await p.keyboard.press('/')
   await p.keyboard.type('archive integrity')
   await p.keyboard.press('Enter')
   assert.equal(await p.getByLabel('Document',{exact:true}).inputValue(),'Archive integrity')
   await hit('Home')
  }
  assert.deepEqual(errors,[])
  const live=await browser.newPage({viewport:{width:375,height:840}})
  live.on('pageerror',e=>errors.push(e.message))
  const sample=await p.evaluate(()=>structuredClone(imported))
  sample.live=true
  sample.generated=Math.floor(Date.now()/1000)
  sample.last_read={}
  sample.sources.services.push(['UnusuallyLongServiceName'.repeat(4),'Apps','https://extra.example.invalid','',2])
  sample.sources.services.push(['North','Apps','https://north.example.invalid','',2],['West','Apps','https://west.example.invalid','',2])
  sample.sources.kb.items.push({name:'42.12 Archive',home:'Records',status:'in-progress'},{name:'Old',home:'Records',status:'done'},{name:'More',home:'Records',status:'in-progress'})
  sample.connections=['one','two'].map(container=>({kind:'bind',container,resource:'/example/apps/'+container+'/data',destination:'/data'}))
  sample.sources.rpc=null
  delete sample.sources.tracker
  const html=require('node:fs').readFileSync('Overlook-Compare.html','utf8').replace("connect-src 'none'","connect-src 'self'")
  let saved={version:'',prefs:{}}
  await live.route('**/*',r=>{
    if(r.request().url().endsWith('/preferences')){
      const body=r.request().postDataJSON()
      if(body.prefs){assert.equal(body.version,saved.version);saved={version:'1',prefs:body.prefs}}
      return r.fulfill({json:saved})
    }
    return r.request().url().endsWith('/state')?r.fulfill({json:sample}):r.fulfill({contentType:'text/html',body:html})})
  await live.goto('http://127.0.0.1:8765/'+'a'.repeat(32)+'/')
  await live.waitForSelector('#home .shortcut',{timeout:4000})
  { const name='Ridge'

   assert.equal(await live.locator('#home a.shortcut').count(),11)
   assert.match(await live.locator('#home').innerText(),/Source unavailable/)
   assert.equal(await live.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  }
  for(const width of [390,972,1200,1600]){
    await live.setViewportSize({width,height:900})
    await live.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    const counts=await live.locator('.appgrid .shortcut').evaluateAll(nodes=>{
      const rows={}
      for(const node of nodes){const top=node.getBoundingClientRect().top;rows[top]=(rows[top]||0)+1}
      return Object.values(rows)
    })
    assert.ok(Math.min(...counts)>1,JSON.stringify(counts))
    assert.ok(await live.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(width===1200&&process.env.LAB_VISUAL)await live.screenshot({path:'visual/Ridge11.png',fullPage:true})
  }
  await live.locator('#apply').click({timeout:2000})
  const jump=async name=>live.getByRole('button',{name,exact:true}).click({timeout:2000})
  await live.getByRole('searchbox').fill('4212')
  await jump('Work · 42.12 Archive')
  await jump('Home')
  await jump('View all 6')
  assert.equal(await live.getByPlaceholder('Search projects').inputValue(),'')
  await live.getByLabel('Project status').selectOption({label:'done'})
  await jump('Home')
  await jump('View all 6')
  assert.equal(await live.getByLabel('Project status').inputValue(),'in-progress')
  await jump('Infrastructure')
  await jump('Topology')
  await live.getByLabel('Topology view').selectOption({label:'All binds'})
  const pick=live.getByLabel('Select node')
  await pick.selectOption({label:'Docker services · set'},{timeout:2000})
  await pick.selectOption({label:'one · container'},{timeout:2000})
  assert.match(await pick.innerText(),/example\/apps\/one\/data/)
  assert.doesNotMatch(await pick.innerText(),/example\/apps\/two/)
  await jump('Refresh')
  assert.match(await pick.innerText(),/example\/apps\/one\/data/)
  assert.doesNotMatch(await pick.innerText(),/example\/apps\/two/)
  await jump('Clear')
  assert.match(await pick.innerText(),/Docker services/)
  await jump('Settings')
  await live.getByLabel('Landscape',{exact:true}).selectOption('Night')
  await jump('Save changes')
  await live.getByText('Saved on this server').waitFor({timeout:3000})
  assert.equal(saved.prefs.light,'Night')
  await live.close()
  assert.deepEqual(errors,[])
  console.log('Ridge passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
