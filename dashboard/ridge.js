// Private settings use revision-checked replacement. Demo state lasts for one tab.
let prefs={},version='',ready=!isLive,selectedNote='',selectedProject='',pendingTask=''
const shown={}
const hidden=k=>(prefs.hidden||[]).includes(k)
const notice=el($('#shell'),'div','','notice')
notice.setAttribute('role','status')
let noticeTimer
function message(t){
  clearTimeout(noticeTimer)
  notice.textContent=t
  if(standalone&&t)noticeTimer=setTimeout(()=>{notice.textContent=''},4000)
}
async function post(kind,value){
  const res=await fetch(kind,{method:'POST',headers:{'Content-Type':'application/json','X-Ridge':'1'},
    body:JSON.stringify(value),signal:AbortSignal.timeout(12000)})
  if(res.status===409&&kind==='subscriptions')throw Error('Feeds changed elsewhere. Cancel this edit and reload connections before retrying.')
  if(res.status===400&&kind==='subscriptions')throw Error('Check the name, public HTTPS address and credentials. Re-enter secrets when changing address or authentication.')
  if(res.status===409&&kind==='lists')throw Error('Tasks changed elsewhere. Reload the list and review your edit.')
  if(res.status===409&&kind!=='preferences')throw Error('The knowledge base changed. Refresh and check the latest document before retrying.')
  if(!res.ok)throw Error(res.status===409?'Changed elsewhere. Copy your edits, discard changes, then reload saved settings and reapply them.':
    'Request failed. Check source, permissions and input. Verify changes before retrying.')
  return res.json()
}
let saving=false,dirty=()=>false,reviewDraft=()=>{}
const iconNames=['Play','Transfers','Book','Sync','Library','Shield','Photo','Calendar','Chevron','Map']
function draftChanges(before,after,services){
  const changes=[]
  const compare=(id,label,a,b)=>{
    if(JSON.stringify(a)===JSON.stringify(b))return
    const format=v=>typeof v==='boolean'?(v?'On':'Off'):Array.isArray(v)?v.join(', ')||'None':String(v||'Default')
    changes.push({id,label,description:format(a)+' → '+format(b)})
  }
  if(JSON.stringify(before.layout)!==JSON.stringify(after.layout))
    changes.push({id:'layout',label:'Home layout',description:'Widget order, selection or display settings changed'})
  compare('home','Landscape',before.light||'Auto',after.light||'Auto')
  compare('auto','Show new services',before.auto!==false,after.auto!==false)
  for(const [id,title] of Object.entries({projects:'In progress',tasks:'Tasks',downloads:'Transfer activity',...feeds})){
    compare(feeds[id]?id:'home',title+' on Home',!before.hidden?.includes(id),!after.hidden?.includes(id))
    if(!feeds[id])continue
    for(const [key,name] of Object.entries({limit:'entries',include:'include',exclude:'exclude',category:'category'})){
      const get=x=>x.feeds?.[id]?.[key]||(key==='limit'?x.count||5:'')
      compare(id,title+' · '+name,get(before),get(after))
    }
  }
  const pins=x=>x.pins||data.sources?.priority||[]
  compare('pins','Priority documents',pins(before),pins(after))
  for(const [url,a] of Object.entries(before.apps||{})){
    const b=after.apps?.[url],name=services.get(url)||a.name||new URL(url).host
    if(!b){changes.push({id:url,label:name,description:'Remove saved customization'});continue}
    for(const [key,title] of Object.entries({show:'on Home',name:'display name',category:'category',icon:'icon',order:'position'})){
      const get=x=>key==='order'?x.order+1:key==='icon'&&/^@\d$/.test(x.icon)?iconNames[x.icon[1]]:x[key]|| (key==='show'?false:'')
      compare(url,name+' · '+title,get(a),get(b))
    }
  }
  return changes
}
let taskEditor=null
window.ridgeDirty=()=>(standalone&&localLists.pending())||saving||dirty()||!!taskEditor?.changed()
function leaveDraft(){
  if(standalone&&localLists.pending()){message('Finish the task edit or cancel it first.');return false}
  if(taskEditor){
    if(taskEditor.changed()){taskEditor.warn();return false}
    taskEditor.close()
  }
  if(saving){message('Wait for the current save to finish.');return false}
  if(dirty()){reviewDraft();return false}
  dirty=()=>false
  return true
}
window.addEventListener('beforeunload',event=>{
  if(window.ridgeDirty()){event.preventDefault();event.returnValue=true}
})
async function loadPrefs(){
  if(standalone&&(window.ridgeDirty()||window.ridgeEditing))return false
  const initial=version
  try{
    const result=await post('preferences',{})
    if((standalone&&(window.ridgeDirty()||window.ridgeEditing))||!result.prefs||typeof result.version!=='string'||initial!==version)return false
    if(!ready||result.version!==version){
      prefs=result.prefs;version=result.version;ready=true
      if(imported&&!window.ridgeDirty()&&!rearranging&&['Home','Settings','Services'].includes(tab))render()
    }
    return true
  }catch{message('Preferences unavailable. Retry loading saved settings.');return false}
}
// Reapply only the remaining draft scopes after a local save or discard.
let carry=null,destination=null
function transferScope(target,source,id){
  function copy(to,from,key){
    if(Object.hasOwn(from,key))to[key]=structuredClone(from[key])
    else delete to[key]
  }
  if(id==='layout')copy(target,source,'layout')
  else if(id==='auto')copy(target,source,'auto')
  else if(id==='home'||Object.hasOwn(feeds,id)){
    const keys=id==='home'?['tasks','downloads']:[id]
    target.hidden=[...(target.hidden||[]).filter(k=>!keys.includes(k)),
      ...(source.hidden||[]).filter(k=>keys.includes(k))]
    if(id==='home')copy(target,source,'light')
    else copy(target.feeds??={},source.feeds||{},id)
  }else copy(target.apps??={},source.apps||{},id)
}
function resumeDraft(next){
  const before=structuredClone(next)
  if(carry)for(const id of carry.ids)transferScope(next,carry.next,id)
  carry=null
  return before
}
function finishDraft(label){
  const resume=destination
  if(standalone)layoutDraft=null
  destination=null
  dirty=()=>false;rearranging=false;window.ridgeEditing=false
  if(resume)resume()
  else render()
  message(label)
}
function scopedControls(p,next,before){
  const baseVersion=version
  const services=new Map(links().map(r=>[r.url,r.name]))
  const changes=()=>draftChanges(before,next,services)
  dirty=()=>changes().length>0
  let active=null
  const status=el(p,'div','','notice saveStatus')
  status.setAttribute('role','status')
  const bar=box(p,'stack draftBar')
  const review=el(bar,'details')
  const summary=el(review,'summary')
  const list=box(review,'draftList')
  const scopes=[...p.querySelectorAll('[data-draft]')]
  const local=new Map()
  function update(){
    if(!p.isConnected)return
    const pending=changes(),ids=new Set(pending.map(x=>x.id))
    if(!ids.size)destination=null
    for(const node of scopes){
      const changed=ids.has(node.dataset.draft)
      node.classList.toggle('modified',changed)
      const actions=local.get(node)
      if(actions)actions.hidden=!changed||active!==node||!!destination
    }
    const global=!!pending.length&&(!!destination||!local.has(active)||[...ids].some(id=>id!==active.dataset.draft))
    bar.hidden=!global
    bar.classList.toggle('pending',global)
    document.body.classList.toggle('hasDraft',global)
    summary.textContent=pending.length+' unsaved change'+(pending.length===1?'':'s')
    list.replaceChildren()
    for(const item of pending)el(list,'div',item.label+' · '+item.description)
    stay.hidden=!destination
    if(global&&active?.contains(document.activeElement)){
      const field=document.activeElement
      if(field.getBoundingClientRect().bottom>bar.getBoundingClientRect().top)field.scrollIntoView({block:'center'})
    }
    if(!global)review.open=false
    saveAll.textContent=ids.size>1?'Save all':'Save changes'
    discardAll.textContent=ids.size>1?'Discard all':'Discard changes'
  }
  async function resolve(save,node){
    if(saving)return
    const ids=new Set(changes().map(x=>x.id))
    const chosen=node?[node.dataset.draft]:[...ids]
    const payload=structuredClone(prefs)
    const y=window.scrollY
    for(const id of chosen){transferScope(payload,next,id);ids.delete(id)}
    if(save&&chosen.includes('layout')){
      // Resolve old default-list placeholders only when saving the edited layout.
      const first=localLists.groups()[0]
      if(first)for(const widget of payload.layout||[]){
        if(widget.kind==='tasks'&&!widget.list)widget.list=first.id
      }
    }
    if(save){
      if(!ready)return
      saving=true;p.inert=true
      try{
        const result=isLive?await post('preferences',{version:baseVersion,prefs:payload}):{prefs:payload,version}
        prefs=result.prefs;version=result.version
        for(const key of Object.keys(shown))delete shown[key]
      }catch(e){
        destination=null;update()
        status.textContent=e.message;status.scrollIntoView({block:'nearest'})
        return
      }finally{saving=false;p.inert=false}
    }
    if(ids.size)carry={ids,next}
    const moving=!!destination
    const label=save?(isLive?'Saved on this server':'Saved for this demo tab'):'Changes discarded'
    finishDraft(label)
    if(!moving){
      window.scrollTo(0,y)
      const target=[...document.querySelectorAll('#stage [data-draft]')].find(x=>x.dataset.draft===node?.dataset.draft)
      const focus=target?.querySelector('summary,input,select')||$('#stage h2')
      if(focus){if(focus.tagName==='H2')focus.tabIndex=-1;focus.focus({preventScroll:true})}
    }
  }
  const stay=button(bar,'Keep editing',()=>{destination=null;review.open=false;update()},'keepEditing')
  const discardAll=button(bar,'Discard changes',()=>resolve(false))
  const saveAll=button(bar,'Save changes',()=>resolve(true),'active')
  saveAll.disabled=!ready
  for(const node of scopes){
    if(node.matches('label,.movable'))continue
    const host=node.querySelector('details')||node
    const actions=box(host,'stack localActions')
    local.set(node,actions)
    button(actions,'Discard',()=>resolve(false,node))
    button(actions,'Save changes',()=>resolve(true,node),'active').disabled=!ready
  }
  reviewDraft=()=>{active=null;update();review.open=true;summary.focus()}
  function activateScope(e){
    if(!p.isConnected||bar.contains(e.target))return
    const node=e.target.closest?.('[data-draft]')
    active=node&&p.contains(node)?node:null
    if(active?.matches('details:not([open])')||active?.matches('.serviceCard:not(:has(details[open]))'))active=null
    if(active)destination=null
    for(const drawer of p.querySelectorAll('.serviceCard details[open]')){
      if(!drawer.closest('.serviceCard').contains(e.target))drawer.open=false
    }
    update()
  }
  for(const type of ['input','change'])p.addEventListener(type,activateScope)
  p.addEventListener('click',e=>{
    if(!e.target.isConnected){update();return}
    if(!e.target.closest('summary'))activateScope(e)
    else queueMicrotask(()=>activateScope(e))
  })
  p.addEventListener('toggle',e=>{
    if(e.target.matches('details')&&e.target.open&&!bar.contains(e.target))activateScope(e)
    else if(active?.contains(e.target)&&!e.target.open){active=null;update()}
  },true)
  window.ridgeOutside=e=>{
    if(!p.isConnected||!e.target.isConnected||p.contains(e.target)||bar.contains(e.target))return
    activateScope(e)
  }
  if(isLive&&tab!=='Home')button(p,'Reload saved settings',async()=>{
    if(saving)return
    if(dirty()){reviewDraft();return}
    if(await loadPrefs())render()
  })
  update()
}
document.addEventListener('click',e=>window.ridgeOutside?.(e))

function saveControl(p,next,baseline){
  if(standalone&&baseline)return scopedControls(p,next,baseline)
  const local=el(p,'div','','notice saveStatus')
  local.setAttribute('role','status')
  function report(text,target=local){
    if(!target)return message(text)
    target.textContent=text
    target.scrollIntoView({block:'center',behavior:'instant'})
  }
  const baseVersion=version,original=JSON.stringify(next)
  const before=JSON.parse(original)
  const services=new Map(links().map(r=>[r.url,r.name]))
  const changes=()=>draftChanges(before,next,services)
  dirty=()=>changes().length>0
  const bar=box(p,'stack draftBar')
  const review=el(bar,'details')
  const summary=el(review,'summary')
  summary.setAttribute('aria-live','polite')
  const list=box(review,'draftList')
  el(review,'small','Save or discard before leaving. Close this list to keep editing.')
  const refresh=()=>{
    if(!bar.isConnected)return
    const pending=changes(),ids=new Set(pending.map(x=>x.id))
    bar.classList.toggle('pending',!!pending.length)
    document.body.classList.toggle('hasDraft',!!pending.length)
    review.hidden=discard.hidden=!pending.length
    if(!pending.length)review.open=false
    summary.textContent=pending.length+' unsaved change'+(pending.length===1?'':'s')
    list.replaceChildren()
    for(const item of pending){
      const row=box(list)
      el(row,'strong',item.label)
      el(row,'span',item.description)
    }
    for(const node of p.querySelectorAll('[data-draft]'))node.classList.toggle('modified',ids.has(node.dataset.draft))
  }
  reviewDraft=()=>{refresh();review.open=true;summary.focus()}
  for(const type of ['input','change','click','pointerup','keydown'])p.addEventListener(type,refresh)
  const discard=button(bar,'Discard changes',()=>{
    if(saving)return
    dirty=()=>false;rearranging=false;window.ridgeEditing=false
    render();message('Changes discarded')
    notice.scrollIntoView({block:'nearest'})
  })
  review.hidden=discard.hidden=true
  const save=button(bar,'Save changes',async()=>{
    if(saving)return
    const payload=structuredClone(next)
    // Keep saved URLs, including hidden and temporarily absent services.
    // Unedited new entries need no preference slot.
    if(payload.apps){
      const initial=JSON.parse(original).apps||{}
      for(const [url,row] of Object.entries(payload.apps))
        if(!prefs.apps?.[url]&&JSON.stringify(row)===JSON.stringify(initial[url])&&!rearranging)
          delete payload.apps[url]
      if(Object.keys(payload.apps).length>128){
        report('Limit of 128 saved shortcuts. Restore defaults for another service or forget an absent shortcut.')
        return
      }
    }
    const size=new TextEncoder().encode(JSON.stringify({version:'0'.repeat(24),prefs:payload})).length
    if(size>24576){report('Settings exceed 24 KiB. Shorten labels or remove unused shortcuts.');return}
    saving=true;p.inert=true
    try{
      const updated=isLive?await post('preferences',{version:baseVersion,prefs:payload}):{prefs:payload,version}
      dirty=()=>false;rearranging=false;window.ridgeEditing=false;prefs=updated.prefs;version=updated.version
      for(const key of Object.keys(shown))delete shown[key]
      const moved=p.dataset.moved
      render()
      const target=tab==='Home'?$('#home .apps'):$('#stage .saveStatus')
      const label=isLive?'Saved on this server':'Saved for this demo tab'
      if(tab==='Home'&&target){
        const note=el(target,'div','','notice')
        note.setAttribute('role','status')
        report(label,note)
        const shortcut=[...target.querySelectorAll('.shortcut')].find(x=>x.dataset.url===moved)
        ;(shortcut||target.querySelector('button'))?.focus()
      }else{
        report(label,target)
        target?.parentElement.querySelector('.saveStatus + .stack button.active')?.focus({preventScroll:true})
      }
    }catch(e){review.open=false;report(e.message)}
    finally{saving=false;p.inert=false}
  },'active')
  save.disabled=!ready
  if(isLive)button(bar,'Reload saved settings',async()=>{
    if(saving)return
    if(dirty()){reviewDraft();return}
    saving=true;p.inert=true
    try{if(await loadPrefs()){dirty=()=>false;render();message('Saved settings loaded')}}
    finally{saving=false;p.inert=false}
  })
}
function check(p,title,value,onchange){
  const label=el(p,'label',null,'setting'),input=el(label,'input')
  input.type='checkbox';input.checked=value;input.onchange=()=>onchange(input.checked)
  el(label,'span',title)
}
const feeds={news:'Hacker News',tracker:'Latest 100',tracker_day:'Latest 24 hours'}
function limit(key){return prefs.feeds?.[key]?.limit||prefs.count||5}
function stories(key){
  const rules=prefs.feeds?.[key]||{}
  const words=k=>(rules[k]||'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean)
  const yes=words('include'),no=words('exclude'),seen=new Set()
  if(key==='tracker_day'&&!hidden('tracker'))
    for(const row of stories('tracker')||[])seen.add(row.title.trim().toLowerCase())
  return data.sources?.[key]?.filter(row=>{
    const title=row.title.trim().toLowerCase()
    if(seen.has(title)||yes.length&&!yes.some(w=>title.includes(w))||no.some(w=>title.includes(w))||
      rules.category&&rules.category!==row.category)return false
    seen.add(title);return true
  })
}
function textField(p,label,value,max,change){
  const wrap=el(p,'label',label,'field')
  const input=el(wrap,'input')
  input.value=value||'';input.maxLength=max;input.ariaLabel=label
  input.oninput=()=>change(input.value.trim())
  return input
}
function settings(p){
  const next=structuredClone(prefs),sources=data.sources||{}
  el(p,'p',isLive?'Shared on this server. Save to apply to other devices.':'Preview · preferences last until reload.','muted')
  const baseline=resumeDraft(next)
  const top=groupBox(p,'Home dashboard','Choose which sections appear on Home. Hiding a section leaves its data and connection intact.')
  top.dataset.draft='home'
  const bar=box(top,'stack')
  el(bar,'span','Landscape')
  select(bar,'Landscape',['Auto','Dawn','Day','Sunset','Night'],v=>next.light=v).value=next.light||'Auto'
  el(top,'p','Landscape changes the banner artwork. Auto follows the time on this device.','muted')
  function toggle(parent,key,name){
    check(parent,name,!next.hidden?.includes(key),on=>{
      next.hidden=(next.hidden||[]).filter(k=>k!==key);if(!on)next.hidden.push(key)
    })
  }
  if('kb' in sources)toggle(top,'projects','Show active projects in In progress')
  if(standalone||'tasks' in sources)toggle(top,'tasks',standalone?'Show local tasks on Home':'Show the shared task list')
  if('rpc' in sources||isLive&&data.client)toggle(top,'downloads','Show transfer progress and speeds')
  if(standalone){
    const connections=groupBox(p,'RSS and Atom','Connect a feed here. In Edit Home, add it as a widget and choose its title, filters and entry count.')
    button(connections,'Manage feed connections',()=>jump('Feed connections'))
  }
  const available=Object.keys(feeds).filter(k=>k in sources)
  if(available.length){
    const block=groupBox(p,'Feeds','These filters affect built-in feeds on Home. Manage additional subscriptions under Feed connections. Separate keywords with commas. Any inclusion matches, exclusions win.')
    for(const k of available){
      const row=el(block,'details')
      row.dataset.draft=k
      el(row,'summary',feeds[k]+(k==='news'?'':' · Private RSS'))
      toggle(row,k,'Show on Home')
      const rules=(next.feeds??={})[k]??={}
      el(row,'span','Entries shown ')
      select(row,'Entries · '+feeds[k],['3','5','8'],v=>rules.limit=Number(v)).value=String(rules.limit||limit(k))
      for(const field of ['include','exclude'])textField(row,field==='include'?'Include keywords':'Exclude keywords',rules[field],100,s=>rules[field]=s)
      const cats=[...new Set([rules.category,...(sources[k]||[]).map(r=>r.category)].filter(Boolean))]
      if(cats.length)select(row,'Category · '+feeds[k],['All categories',...cats],v=>rules.category=v==='All categories'?'':v).value=rules.category||'All categories'
    }
  }
  if(sources.kb){
    const block=groupBox(p,'Priority documents','Pinned documents appear here in order. Active projects also move up on Home.')
    block.dataset.draft='pins'
    const pins=[...(prefs.pins||sources.priority||[])]
    const changed=()=>{next.pins=pins;paint()}
    const list=box(block,'pinlist')
    const notes=sources.kb.items.filter(x=>/^\d\d\.\d\d /.test(x.name))
    const q=textField(block,'Find a document','',90,paint)
    const matches=box(block,'pinlist')
    function paint(){
      list.replaceChildren();matches.replaceChildren()
      pins.forEach((id,i)=>{
        const row=box(list,'stack')
        const note=notes.find(x=>x.name.startsWith(id+' '))
        el(row,'span',note?.name||id+' · unavailable')
        if(i)button(row,'Move up',()=>{pins.splice(i-1,0,...pins.splice(i,1));changed()})
        button(row,'Remove',()=>{pins.splice(i,1);changed()})
      })
      if(pins.length>=30)el(list,'small','30 document limit reached. Remove a pin to add another.')
      if(!q.value.trim())return
      for(const n of notes.filter(x=>x.name.toLowerCase().includes(q.value.toLowerCase())&&!pins.includes(x.name.slice(0,5))).slice(0,8))
        button(matches,'Pin '+n.name,()=>{pins.push(n.name.slice(0,5));q.value='';changed()}).disabled=pins.length>=30
      if(!matches.children.length)el(matches,'small','No additional matching documents')
    }
    paint()
  }
  saveControl(p,next,baseline)
  const diag=groupBox(p,'Connections','Sources are configured on the server. Last successful samples are shown where available.')
  for(const [key,title] of Object.entries({kb:'Knowledge and projects',tasks:'Shared checklist',proxy:'Service routes',rpc:'Transfer activity',...feeds})){
    if(!(key in sources))continue
    const age=data.last_read?.[key]
    line(diag,title,(sources[key]==null?'Unavailable · '+(data.source_errors?.[key]||'check server configuration'):sources[key]?.status==='partial'?'Partial':'Connected')+(age?' · '+elapsed(Date.now()/1000-age):''),sources[key]==null?'warn':'muted')
  }
}
function directClient(p){
  const a=el(p,'a','Open Transmission in a new tab ↗','footlink')
  a.href=data.client;a.target='_blank';a.rel='noopener noreferrer'
}
function client(p){
  if(!isLive||!data.client)return transferPanel(p)
  directClient(p)
  el(p,'p','The client controls your server. Some browsers or servers block embedded access. The direct link remains available.','muted')
  const show=button(p,'Try embedded client',()=>{
    show.remove()
    embedClient(p)
  })
}
function embedClient(p){
  const frame=el(p,'iframe',null,'client')
  frame.title='Transmission web client';frame.referrerPolicy='no-referrer'
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-downloads')
  frame.src=data.client
}
function sortedApps(){
  return links().map((r,i)=>({r,i,p:prefs.apps?.[r.url]}))
    .sort((a,b)=>(a.p?.order??a.i)-(b.p?.order??b.i)||a.i-b.i)
}
function draft(items){
  const next=structuredClone(prefs)
  next.apps||={}
  items.forEach(({r,p},order)=>next.apps[r.url]={show:p?.show??prefs.auto!==false,name:'',icon:'',...p,order})
  return next
}
function catalog(p){
  const items=sortedApps(),next=draft(items)
  const baseline=resumeDraft(next)
  const filter=textField(p,'Find a service','',128,value=>{
    let count=0
    for(const card of list.children){
      card.hidden=!card.dataset.search.includes(value.toLowerCase())
      if(!card.hidden)count++
    }
    miss.hidden=!!count||!value||!items.length
  })
  const miss=box(p,'stack')
  miss.hidden=true
  el(miss,'span','No matching services.').setAttribute('role','status')
  button(miss,'Clear search',()=>{filter.value='';filter.oninput();filter.focus()})
  check(p,'Show new services on Home',next.auto!==false,on=>next.auto=on)
  p.lastElementChild.dataset.draft='auto'
  const list=box(p,'catalog')
  const labels=iconNames
  for(const {r,i} of items){
    const row=next.apps[r.url]||{icon:"",name:"",category:"",show:next.auto!==false,order:i},card=box(list,'serviceCard')
    card.dataset.draft=r.url
    card.dataset.search=serviceIndex(r)
    const head=box(card,'serviceHead')
    function preview(){
      head.replaceChildren()
      entry(head,r,i,true,standalone?row:undefined)
    }
    preview()
    const target=new URL(r.url)
    el(card,'small',(row.category||r.group)+' · '+target.host+(target.pathname==='/'?'':target.pathname))
    const observed=containersOf(data).find(x=>x.name===r.container)
    const reason=r.association==='group'?'Named proxy group · no container health assigned':
      r.association==='conflict'?'Conflicting backends · no health assigned':
      r.container?'Linked to '+r.container+' · container not observed':
      r.association==='upstream'?'Proxy route · no matching container':'Web address only · no linked container'
    el(card,'p',observed?observed.name+' · '+healthText(observed):reason,'muted')
    if(data.client&&new URL(r.url).origin===new URL(data.client).origin)button(card,'Open transfer client',()=>jump('Transmission'))
    const drawer=el(card,'details')
    el(drawer,'summary','Customize '+r.name)
    const fields=box(drawer)
    function controls(){
      fields.replaceChildren()
      fields.oninput=fields.onchange=()=>{next.apps[r.url]=row;preview()}
      check(fields,'Show on Home',row.show,v=>row.show=v)
      textField(fields,'Display name · '+r.name,row.name,64,v=>row.name=v)
      textField(fields,'Category',row.category,40,v=>row.category=v)
      const choices=box(fields,'icons')
      const input=textField(fields,'Initials or emoji',/^@\d$/.test(row.icon)?'':row.icon,8,v=>{row.icon=v;paint()})
      function paint(){
        choices.replaceChildren()
        labels.forEach((name,index)=>{
          const b=button(choices,'',()=>{next.apps[r.url]=row;row.icon='@'+index;input.value='';paint();preview();if(standalone)choices.dispatchEvent(new Event('input',{bubbles:true}))})
          b.ariaLabel=name+' icon';b.title=name;b.setAttribute('aria-pressed',row.icon==='@'+index);icon(b,index)
        })
      }
      paint()
      button(fields,'Restore defaults',()=>{
        Object.assign(row,{icon:'',name:'',category:'',show:next.auto!==false,order:i})
        if(prefs.apps?.[r.url])delete next.apps[r.url]
        else next.apps[r.url]=row
        controls();preview()
        if(standalone)drawer.dispatchEvent(new Event('change',{bubbles:true}))
        el(fields,'small','Save to clear the saved name, order, icon and visibility override.')
      })
    }
    controls()
  }
  const active=new Set(items.map(x=>x.r.url))
  const absent=Object.keys(baseline.apps).filter(url=>!active.has(url))
  if(absent.length){
    const stale=el(p,'details')
    el(stale,'summary','Saved shortcuts absent from this sample · '+absent.length)
    el(stale,'p','A source may be offline. Only select addresses whose customization you want to forget on Save.')
    for(const url of absent)check(stale,'Forget '+url,!next.apps[url],on=>{
      if(on)delete next.apps[url]
      else next.apps[url]=structuredClone(prefs.apps[url])
    })
  }
  if(!items.length)el(p,'p','No service addresses available. Check Connections in Settings.')
  el(p,'small','Status describes the linked container. Web availability is untested.')
  saveControl(p,next,baseline)
}
let rearranging=false
function arrange(p){
  const items=sortedApps(),next=draft(items)
  const panel=box(p,'arrange')
  if(items.length>128){
    el(panel,'p','Up to 128 services can be ordered. Reduce the configured list to arrange shortcuts.')
    button(panel,'Cancel',()=>{rearranging=false;window.ridgeEditing=false;render()})
    return
  }
  el(panel,'strong','Arrange shortcuts')
  el(panel,'p','Drag a shortcut or use the arrows to move it. Save to share the order across devices.')
  const undo=[],feedback=el(panel,'small','')
  feedback.setAttribute('role','status')
  const revert=button(panel,'Undo move',()=>{
    const last=undo.pop()
    if(last)move(last[0],last[1],true)
  })
  revert.disabled=true
  const grid=box(panel,'appgrid')
  let from=-1
  function move(a,b,back=false){
    if(a<0||b<0||b>=items.length||a===b)return
    if(!back)undo.push([b,a])
    panel.dataset.moved=items[a].r.url
    revert.disabled=!undo.length
    items.splice(b,0,...items.splice(a,1))
    items.forEach(({r},i)=>next.apps[r.url].order=i)
    paint()
    const moved=grid.querySelector('[data-index="'+b+'"] button')
    moved?.focus()
    feedback.textContent=moved?.ariaLabel||''
    if(standalone)grid.dispatchEvent(new Event('change',{bubbles:true}))
  }
  function paint(){
    grid.replaceChildren()
    const visible=items.filter(x=>next.apps[x.r.url].show)
    for(const [j,item] of visible.entries()){
      const {r}=item,index=items.indexOf(item)
      const tile=box(grid,'shortcut movable')
      tile.dataset.draft=r.url
      const grip=button(tile,'',()=>{})
      const preview=document.createDocumentFragment()
      entry(preview,r,item.i,true)
      grip.append(...preview.firstChild.childNodes)
      const title=grip.querySelector('.appname').textContent
      grip.title=title+' · '+r.url
      grip.ariaLabel=title+', position '+(j+1)+' of '+visible.length
      grip.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return
        e.preventDefault()
        move(index,items.indexOf(visible[j+(e.key==='ArrowLeft'?-1:1)]))
      }
      grip.style.touchAction='none'
      grip.onpointerdown=e=>{
        if(e.button!==0)return
        from=index;grip.setPointerCapture(e.pointerId);tile.classList.add('moving')
      }
      const target=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('.movable')
      grip.onpointermove=e=>{
        if(from===index)for(const t of grid.children)t.classList.toggle('drop',t===target(e))
      }
      grip.onpointerup=e=>{
        const to=target(e),a=from;from=-1
        for(const t of grid.children)t.classList.remove('moving','drop')
        if(to)move(a,Number(to.dataset.index))
      }
      grip.onpointercancel=()=>{from=-1;paint()}
      tile.dataset.index=index
      const bar=box(tile,'stack')
      for(const [d,label] of [[-1,'←'],[1,'→']]){
        const b=button(bar,label,()=>move(index,items.indexOf(visible[j+d])))
        b.disabled=!visible[j+d];b.ariaLabel=(d<0?'Move earlier · ':'Move later · ')+title
      }
    }
  }
  paint()
  if(standalone){
    scopedControls(panel,next,structuredClone(next))
    button(panel,'Cancel',()=>{destination=null;finishDraft('Order unchanged')})
    return
  }
  saveControl(panel,next)
  button(panel.lastElementChild,'Cancel',()=>{dirty=()=>false;rearranging=false;window.ridgeEditing=false;render()})
}
function markdown(p,text){
  p.replaceChildren()
  for(const line of text.split(/\r?\n/)){
    if(!line.trim())continue
    const block=el(p,/^#{1,6} /.test(line)?'h3':'p')
    const clean=line.replace(/^#{1,6} /,'').replace(/^- \[[xX]\] /,'☑ ').replace(/^- \[ \] /,'☐ ').replace(/^- /,'• ')
    for(const part of clean.split(/(\[[^\]\n]+\]\([^)]+\)|\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\x60[^\x60]+\x60)/g)){
      const m=part.match(/^\[(.+?)\]\((.+)\)$/)
      if(m||part.startsWith('[[')){
        const target=m?m[2]:part.slice(2,-2).split('|')[0]
        const title=m?m[1]:part.slice(2,-2).split('|').pop()
        if(/^https?:\/\/[^\s\\]+$/i.test(target)){
          try{
            const url=new URL(target)
            if(!url.username&&!url.password){
              const a=el(block,'a',title);a.href=url.href;a.rel='noopener noreferrer';a.target='_blank';continue
            }
          }catch{}
        }
        let name=target.split('#')[0].split('/').pop().replace(/\.md$/,'')
        try{name=decodeURIComponent(name)}catch{}
        if(data.sources.kb.items.some(x=>x.name===name))button(block,title,()=>openNote(name),'inlineLink')
        else el(block,'span',title)
      }else if(part.startsWith('**'))el(block,'strong',part.slice(2,-2))
      else if(part.startsWith('\x60'))el(block,'code',part.slice(1,-1))
      else block.append(part)
    }
  }
}
function openNote(name){
  jump('Documents',{note:name})
}
function library(p){
  const kb=data.sources.kb
  const items=kb.items||[],bar=box(p,'stack')
  const area=select(bar,'Area',['All areas',...new Set(items.map(x=>x.area).filter(Boolean))],topics)
  const topic=select(bar,'Topic',[],filter)
  const search=el(bar,'input');search.placeholder='Find a note';search.oninput=filter
  const doc=select(p,'Document',[],show),out=box(p,'reading')
  let ticket=0
  function topics(){
    topic.replaceChildren();el(topic,'option','All topics')
    for(const home of new Set(items.filter(x=>!area.selectedIndex||x.area===area.value).map(x=>x.home)))el(topic,'option',home)
    filter()
  }
  function filter(){
    doc.replaceChildren()
    const names=new Set(items.filter(x=>(!area.selectedIndex||x.area===area.value)&&(!topic.selectedIndex||x.home===topic.value)).map(x=>x.name))
    if(!area.selectedIndex&&!topic.selectedIndex)for(const k of Object.keys(kb.docs||{}))names.add(k)
    for(const name of names)if(name.toLowerCase().includes(search.value.trim().toLowerCase().replace(/^(\d\d)(\d\d)$/,'$1.$2')))el(doc,'option',name)
    if([...doc.options].some(o=>o.value===selectedNote))doc.value=selectedNote
    show()
  }
  function show(){
    const id=++ticket,name=doc.value
    out.replaceChildren()
    if(!name){el(out,'p','No matching notes');return}
    selectedNote=name
    const excerpt=kb.docs?.[name]
    const controls=box(out,'stack'),copy=box(out,'copy')
    if(excerpt)markdown(copy,excerpt)
    else el(copy,'p',data.notes?'Select Read note to retrieve the body.':'Index entry only · no excerpt selected.','muted')
    if(data.notes)button(controls,'Read note',async()=>{
      try{
        const result=await post('note',{revision:kb.revision,name})
        if(id===ticket)markdown(copy,result.body)
      }catch{if(id===ticket)el(controls,'small','Note unavailable, changed or over 64 KiB. Refresh to retry.','warn')}
    })
    if(name===data.taskName)button(controls,'Open tasks',()=>jump('Tasks'))
  }
  topics()
}
function project(p,item){
  el(p,'h3',item.name)
  line(p,'Topic',item.home)
  if(item.activity)line(p,'Last worked',item.activity)
  if(item.next)line(p,'Next action',item.next)
  const excerpt=data.sources.kb.docs?.[item.name]
  if(excerpt)markdown(box(p,'reading'),excerpt)
  else if(!item.next)el(p,'p','No next action or overview recorded in this sample.','muted')
  const id=item.name.match(/^\d\d\.\d\d /)?.[0].trim()
  if(id)for(const t of tasks(data.sources.tasks||''))if(t.title.includes(id))line(p,t.title,t.done?'Done':'Open')
  button(p,'Open in Knowledge',()=>openNote(item.name))
}
function taskList(p,compact=false){
  const text=data.sources.tasks
  if(text==null){el(p,'small','Checklist unavailable');return}
  const rows=tasks(text),canEdit=!isLive||data.writable,rev=data.sources.kb?.revision
  if(pendingTask&&pendingTask===rev)el(p,'p','Saved · waiting for the next KB sample','muted taskPending').tabIndex=-1
  if(!canEdit)el(p,'small','Read-only · shared checklist')
  if(!isLive)el(p,'small','Demo · changes last until reload')
  const editable=canEdit&&(!isLive||rev!==pendingTask)&&mode!=='Stale'
  async function change(op,index,title){
    if(isLive){
      const result=await post('task',{revision:rev,name:data.taskName,op,index,title})
      if(!result.saved)throw Error('Save not confirmed')
      pendingTask=rev
    }else{
      const lines=text.split('\n')
      if(op==='add')lines.push('- [ ] '+title)
      else if(op==='edit')lines[index]=lines[index].slice(0,6)+title
      else if(op==='remove')lines.splice(index,1)
      else lines[index]=lines[index].replace(/^\- \[(.)\]/,(_,c)=>c===' '?'- [x]':'- [ ]')
      data.sources.tasks=lines.join('\n')
    }
    render()
  }
  function editor(op,row){
    const dialog=el(document.body,'dialog',null,'taskedit')
    el(dialog,'h3',({add:'New task',edit:'Edit task',toggle:row?.done?'Reopen task':'Complete task',remove:'Remove task'})[op])
    dialog.setAttribute('aria-label',dialog.querySelector('h3').textContent)
    const input=el(dialog,'input');input.maxLength=180;input.ariaLabel='Task title';input.value=row?.title||''
    input.readOnly=!['add','edit'].includes(op)
    const msg=el(dialog,'p',isLive?'Saves to the shared KB checklist.':'Temporary demo change.','muted')
    const status=el(dialog,'p','','notice')
    status.setAttribute('role','status')
    const initial=input.value
    const bar=box(dialog,'stack')
    const save=button(bar,'Confirm',async()=>{
      if(!input.value.trim()||/[\r\n]/.test(input.value))return
      save.disabled=true;cancel.disabled=true;input.disabled=true
      status.textContent='Saving…'
      try{
        await change(op,row?.index,input.value.trim())
        dialog.close()
        const scope=compact?home:$('#stage')
        const controls=scope.querySelectorAll('.taskrow button:first-child')
        const target=controls[Math.min(row?.index??controls.length-1,controls.length-1)]||scope.querySelector('.addTask,.taskPending')
        target?.focus()
      }
      catch(e){msg.textContent=e.message;save.disabled=cancel.disabled=input.disabled=false;input.oninput()}
    },'active')
    const cancel=button(bar,'Cancel',()=>dialog.close())
    const editorState=taskEditor={
      changed:()=>save.disabled||input.value!==initial,
      warn:()=>{if(!save.disabled){status.textContent='Unsaved task title. Confirm or discard before leaving.';input.focus()}},
      close:()=>dialog.close()
    }
    input.oninput=()=>{
      status.textContent=editorState.changed()?'Unsaved task title':''
      cancel.textContent=editorState.changed()?'Discard changes':'Cancel'
    }
    dialog.oncancel=e=>{if(editorState.changed()){e.preventDefault();editorState.warn()}}
    dialog.onclose=()=>{if(taskEditor===editorState)taskEditor=null;dialog.remove()}
    dialog.showModal();input.focus()
    input.onkeydown=e=>{if(e.key==='Enter'&&!input.readOnly)save.click()}
  }
  if(editable)button(p,'＋ Add task',()=>editor('add'),'addTask')
  let displayed=0
  for(const row of rows){
    if(compact&&(row.done||displayed>=4))continue
    const line=box(p,'taskrow')
    if(editable)button(line,row.done?'☑':'☐',()=>editor('toggle',row)).ariaLabel=(row.done?'Reopen ':'Complete ')+row.title
    else el(line,'span',row.done?'☑':'☐')
    el(line,'span',row.title,row.done?'muted':'')
    if(editable&&!compact)for(const op of ['edit','remove'])button(line,op,()=>editor(op,row)).ariaLabel=op+' '+row.title
    displayed++
  }
  if(!displayed)el(p,'small','No open tasks')
}
