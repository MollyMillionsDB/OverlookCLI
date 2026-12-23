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
  assert.match(await p.locator('#home').innerText(),/Weekend/)
  await hit('Settings')
  assert.doesNotMatch(await p.locator('#stage').innerText(),/Knowledge|Projects|Priority documents|KB\b/)
  const live=await b.newPage()
  live.setDefaultTimeout(3000)
  live.on('pageerror',e=>errors.push(e.message))
  const sample=await p.evaluate(()=>structuredClone(imported))
  sample.live=true
  sample.generated=Math.floor(Date.now()/1000)
  sample.sources.kb={items:[{name:'FORBIDDEN'}],docs:{FORBIDDEN:'PRIVATE'}}
  sample.sources.tasks='- [ ] FORBIDDEN'
  sample.sources.priority=['12.34']
  const html=require('node:fs').readFileSync('Overlook-Compare.html','utf8').replace("connect-src 'none'","connect-src 'self'")
  const state={version:'v',lists:[{id:'one',name:'Errands',items:[{id:'a',title:'Collect',done:false}]}]}
  await live.route('**/*',r=>{
    const url=r.request().url()
    if(url.endsWith('/'))return r.fulfill({contentType:'text/html',body:html})
    if(url.endsWith('/preferences'))return r.fulfill({json:{version:'',prefs:{}}})
    if(url.endsWith('/state'))return r.fulfill({json:sample})
    if(url.endsWith('/lists'))return r.request().postDataJSON().op?r.fulfill({status:409}):r.fulfill({json:state})
    errors.push(url);return r.abort()
  })
  await live.goto('http://127.0.0.1:8765/'+'a'.repeat(32)+'/')
  await live.getByLabel('Complete Collect').click()
  await live.getByText(/Tasks changed elsewhere/).waitFor()
  assert.equal(await live.getByLabel('Complete Collect').isChecked(),false)
  await live.locator('#find input').fill('FORBIDDEN')
  assert.match(await live.locator('#results').innerText(),/No matching/)
  assert.doesNotMatch(await live.locator('body').innerText(),/FORBIDDEN|Priority documents/)
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
