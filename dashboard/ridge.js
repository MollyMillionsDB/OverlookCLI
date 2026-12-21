// Private settings use revision-checked replacement. Demo state lasts for one tab.
let prefs={},version='',ready=!isLive,selectedNote='',selectedProject='',pendingTask=''
const shown={}
const hidden=k=>(prefs.hidden||[]).includes(k)
const notice=el($('#shell'),'div','','notice')
notice.setAttribute('role','status')
function message(t){notice.textContent=t}
async function post(kind,value){
  const res=await fetch(kind,{method:'POST',headers:{'Content-Type':'application/json','X-Ridge':'1'},
    body:JSON.stringify(value),signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error(res.status===409?'Changed elsewhere. Refresh and review before retrying.':
    'Request failed. Check source, permissions and input. Verify changes before retrying.')
  return res.json()
}
async function loadPrefs(){
  try{
    const result=await post('preferences',{})
    if(!result.prefs||typeof result.version!=='string')return
    if(!ready||result.version!==version){
      prefs=result.prefs;version=result.version;ready=true
      if(imported&&tab==='Home')render()
    }
  }catch{if(!ready)message('Preferences unavailable · using defaults')}
}
function saveControl(p,next){
  const baseVersion=version
  const bar=box(p,'stack')
  const save=button(bar,'Save changes',async()=>{
    save.disabled=true
    try{
      const updated=isLive?await post('preferences',{version:baseVersion,prefs:next}):{prefs:next,version}
      prefs=updated.prefs;version=updated.version
      for(const key of Object.keys(shown))delete shown[key]
      message(isLive?'Saved on this server':'Saved for this demo tab')
      render()
    }catch(e){message(e.message)}
    finally{save.disabled=false}
  },'active')
  save.disabled=!ready
  if(isLive)button(bar,'Reload saved settings',async()=>{await loadPrefs();render()})
}
function check(p,title,value,onchange){
  const label=el(p,'label',null,'setting'),input=el(label,'input')
  input.type='checkbox';input.checked=value;input.onchange=()=>onchange(input.checked)
  el(label,'span',title)
}
function settings(p){
  const next=structuredClone(prefs)
  el(p,'p',isLive?'Shared on this server. Save to apply to other devices.':'Preview · preferences last until this tab reloads.','muted')
  const bar=box(p,'stack')
  el(bar,'span','Landscape')
  select(bar,'Landscape',['Auto','Dawn','Day','Sunset','Night'],v=>next.light=v).value=prefs.light||'Auto'
  el(bar,'span','Stories per feed')
  select(bar,'Stories per feed',['3','5','8'],v=>next.count=Number(v)).value=String(prefs.count||5)
  el(p,'h3','Home sections')
  for(const [key,name] of Object.entries({projects:'In progress',tasks:'Tasks',downloads:'Transmission',news:'Hacker News',tracker:'TorrentLeech'})){
    const missing=['news','tracker'].includes(key)&&!(key in (data.sources||{}))
    check(p,name+(missing?' · source disabled on server':''),!hidden(key),on=>{
      next.hidden=(next.hidden||[]).filter(k=>k!==key);if(!on)next.hidden.push(key)
    })
  }
  el(p,'h3','Priority projects')
  const pins=el(p,'input')
  pins.ariaLabel='Priority projects';pins.placeholder='42.12, 42.15'
  pins.value=(prefs.pins||data.sources.priority||[]).join(', ')
  pins.oninput=()=>{next.pins=pins.value.split(/[,\s]+/).filter(Boolean)}
  el(p,'p','Enter topic numbers in display order. Manage shortcut names, icons and order under Services.','muted')
  saveControl(p,next)
  el(p,'h3','Sources')
  for(const key of ['kb','proxy','rpc','news','tracker'])line(p,key,!(key in data.sources)?'Disabled':data.sources[key]==null?'Unavailable':'Loaded')
  el(p,'small','Credentials, feed URLs and writer access are configured on the server.')
}
function shortcuts(p){
  const next=structuredClone(prefs)
  next.apps||={}
  check(p,'Show new shortcuts automatically',prefs.auto!==false,on=>next.auto=on)
  el(p,'p','Hiding a shortcut keeps it in the catalogue and search. Use a short label or emoji for a custom icon.','muted')
  links().forEach((r,i)=>{
    const row=box(p,'prefrow')
    const item=next.apps[r.url]||={name:'',icon:'',order:i,show:prefs.auto!==false}
    check(row,r.name,item.show,on=>item.show=on)
    for(const [key,label,max] of [['name','Display name',64],['icon','Icon',8],['order','Order',3]]){
      const input=el(row,'input');input.ariaLabel=label+' · '+r.name;input.placeholder=label
      input.value=item[key];input.maxLength=max
      if(key==='order'){input.type='number';input.min=0;input.max=999}
      input.oninput=()=>item[key]=key==='order'?Number(input.value):input.value.trim()
    }
  })
  saveControl(p,next)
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
  selectedNote=name
  jump('Documents')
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
  if(pendingTask&&pendingTask===rev)el(p,'p','Saved · waiting for the next KB sample','muted')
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
    const input=el(dialog,'input');input.maxLength=180;input.ariaLabel='Task title';input.value=row?.title||''
    input.readOnly=!['add','edit'].includes(op)
    const msg=el(dialog,'p',isLive?'Saves to the shared KB checklist.':'Temporary demo change.','muted')
    const bar=box(dialog,'stack')
    const save=button(bar,'Confirm',async()=>{
      if(!input.value.trim()||/[\r\n]/.test(input.value))return
      save.disabled=true
      try{await change(op,row?.index,input.value.trim());dialog.close()}
      catch(e){msg.textContent=e.message;save.disabled=false}
    },'active')
    button(bar,'Cancel',()=>dialog.close())
    dialog.onclose=()=>dialog.remove()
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
    if(editable&&!compact)for(const op of ['edit','remove'])button(line,op,()=>editor(op,row))
    displayed++
  }
  if(!displayed)el(p,'small','No open tasks')
}
