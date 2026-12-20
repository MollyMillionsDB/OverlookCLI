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
  for(const name of ['A · Atlas','B · Ridge']){
   await hit(name)
   for(const width of [1440,1167,960,760,375]){
    await p.setViewportSize({width,height:960})
    if(process.env.LAB_VISUAL&&[1440,375].includes(width))await p.screenshot({path:'visual/'+name[0]+width+'.png',fullPage:true})
    assert.equal(await p.locator('.appgrid .shortcut').count(),8)
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+width)
   }
   await p.setViewportSize({width:1280,height:840})
   await hit('Work')
   await p.waitForSelector('article[data-panel="Projects"]')
   await hit('Tasks')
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
  sample.sources.rpc=null
  delete sample.sources.tracker
  const html=require('node:fs').readFileSync('Overlook-Compare.html','utf8').replace("connect-src 'none'","connect-src 'self'")
  await live.route('**/*',r=>r.request().url().endsWith('/state')?r.fulfill({json:sample}):r.fulfill({contentType:'text/html',body:html}))
  await live.goto('http://127.0.0.1:8765/'+'a'.repeat(32)+'/')
  await live.waitForSelector('#home .shortcut',{timeout:4000})
  for(const name of ['A · Atlas','B · Ridge']){
   await live.getByRole('button',{name,exact:true}).click()
   assert.equal(await live.locator('#home a.shortcut').count(),9)
   assert.match(await live.locator('#home').innerText(),/Source unavailable/)
   assert.equal(await live.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  }
  await live.locator('#apply').click({timeout:2000})
  await live.close()
  assert.deepEqual(errors,[])
  console.log('Both layouts passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
