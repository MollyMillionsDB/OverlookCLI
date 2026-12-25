const subscriptions=(()=>{
  let state={version:'',sources:[]},problem='',epoch=0,editor=false
  const all=()=>state.sources
  const when=at=>at?new Date(at*1000).toLocaleString():'Never'
  const modes={private:'Private URL (titles only)',public:'Public feed with links',basic:'HTTP Basic',bearer:'Bearer token'}
  const onPanel=()=>current==='Feed connections'
  async function reload(){
    if(!onPanel())editor=false
    if(!isLive||saving||editor)return
    const seq=++epoch
    try{
      const latest=await post('subscriptions',{})
      if(seq!==epoch||editor||saving)return
      if(!problem&&JSON.stringify(state)===JSON.stringify(latest))return
      state=latest;problem=''
    }catch{
      if(seq!==epoch||editor||saving)return
      problem='Connections unavailable. Reload to retry.'
    }
    if(imported&&!window.ridgeDirty()&&!window.ridgeEditing&&(tab==='Home'||onPanel()))render()
  }
  function panel(p){
    editor=false;reviewDraft=()=>{}
    el(p,'p','Subscribe once, then add a Feed widget in Edit Home. Removing a widget keeps its subscription.','muted')
    if(!isLive)el(p,'p','Offline preview · Use sample addresses only. No requests or credentials are saved. Testing requires the connected dashboard.','note')
    const body=box(p,'subscriptionList')
    const feedback=el(p,'p','');feedback.setAttribute('role','status')
    async function send(op,id,source){
      if(saving)return
      ++epoch;saving=true;p.inert=true
      feedback.textContent=op==='test'?'Testing connection…':'Working…'
      try{
        let result
        if(isLive)result=await post('subscriptions',{version:state.version,op,id,source})
        else{
          const sources=all().filter(s=>s.id!==id)
          if(op!=='remove')sources.push({id:id||crypto.randomUUID().replaceAll('-','').slice(0,24),name:source.name,
            auth:source.auth,minutes:source.minutes,enabled:source.enabled,status:source.enabled?'Sample':'Disabled',
            rows:source.enabled?[{title:'Sample story · Your feed will appear here'}]:[]})
          result={sources,version:''}
        }
        if(op==='test'){
          const ticket=result.ticket
          for(let i=0;ticket&&result.status==='Testing'&&i<60;i++){
            await new Promise(resolve=>setTimeout(resolve,500))
            result=await post('subscriptions',{op:'result',ticket})
          }
          if(result.status==='Testing')result.status='No test result yet. Retry later.'
          feedback.textContent=result.status==='Current'?'Connection successful · '+result.count+' entries. No changes saved.':result.status
          return
        }
        state=result;editor=false;problem=''
        finishDraft(op==='remove'?'Subscription removed':op==='retry'?'Refresh requested':'Feed saved · Add a Feed widget in Edit Home')
      }catch(e){destination=null;feedback.textContent=e.message;feedback.scrollIntoView({block:'nearest'})}
      finally{saving=false;p.inert=false}
    }
    function edit(s={},remove=false){
      ++epoch;editor=true
      body.replaceChildren()
      const fields=groupBox(body,remove?'Remove '+s.name+'?':s.id?'Edit '+s.name:'New feed',
        remove?'Deletes the connection and its credentials. Reassign or remove any affected Home widgets in Edit Home.':
        'Use a direct public HTTPS endpoint. Redirects and local addresses are blocked. For a key in the path or query, paste the complete private URL.')
      const source={name:s.name||'',url:'',auth:s.auth||'private',username:'',secret:'',enabled:s.enabled??true,minutes:s.minutes||30}
      const original=JSON.stringify(source)
      dirty=()=>remove||JSON.stringify(source)!==original
      const heading=fields.querySelector('h3');heading.tabIndex=-1;heading.focus()
      const id=s.id||''
      if(remove){
        const widgets=(prefs.layout||[]).filter(w=>w.kind==='subscription'&&w.list===id)
        el(fields,'p','Affected Home widgets · '+widgets.length)
        for(const w of widgets)el(fields,'div', (w.title||s.name)+' · Column '+(w.col+1))
      }else{
        const grid=box(fields,'feedForm')
        const input=(key,label,max,masked=false)=>{
          const field=textField(grid,label,source[key],max,v=>source[key]=masked?field.value:v)
          field.autocomplete=masked?'new-password':'off'
          if(masked)field.type='password'
          return field
        }
        const name=input('name','Display name',64)
        const url=input('url','Feed URL',2048,true)
        url.placeholder=s.id?'Leave blank to keep saved URL':'https://…'
        const mode=select(el(grid,'label','Access','field'),'Access',Object.values(modes),v=>{
          source.auth=Object.keys(modes).find(k=>modes[k]===v)
          user.value=secret.value=source.username=source.secret=''
          visibility()
        })
        mode.value=modes[source.auth]
        select(el(grid,'label','Refresh every (minutes)','field'),'Refresh every (minutes)',['15','30','60','180','720','1440'],v=>source.minutes=Number(v)).value=String(source.minutes)
        const user=input('username','Username',128,true),secret=input('secret','Password or token',1024,true)
        function visibility(){
          user.parentElement.hidden=source.auth!=='basic'
          secret.parentElement.hidden=!['basic','bearer'].includes(source.auth)
        }
        visibility()
        if(s.id)el(fields,'small','Blank credentials keep saved values. Re-enter the URL when changing access and the password or token when changing URL.')
        el(fields,'small','Only public feeds show article links. Choose private for signed addresses. Display names are shared.')
        check(fields,'Enable automatic updates',source.enabled,v=>source.enabled=v)
        name.focus()
      }
      const actions=box(fields,'stack')
      const run=op=>{
        if(!remove&&(!source.name||(!id&&!source.url)||source.url&&!source.url.startsWith('https://'))){
          feedback.textContent='Enter a display name and an HTTPS URL.';return
        }
        send(op,id,source)
      }
      if(!remove)button(actions,'Test connection',()=>run('test')).disabled=!isLive
      button(actions,remove?'Remove connection':'Save feed',()=>run(remove?'remove':'save'),'active')
      const cancel=button(actions,'Cancel',()=>{destination=null;editor=false;finishDraft('Edit cancelled')})
      if(remove)cancel.focus()
      const guard=box(fields,'stack draftBar pending')
      guard.hidden=true
      el(guard,'strong','Unsaved feed changes')
      button(guard,'Keep editing',()=>{destination=null;guard.hidden=true})
      button(guard,'Discard changes',()=>{editor=false;finishDraft('Changes discarded')})
      button(guard,remove?'Remove and continue':'Save changes',()=>run(remove?'remove':'save'))
      reviewDraft=()=>{guard.hidden=false;guard.querySelector('button').focus()}
      fields.addEventListener('input',()=>{fields.classList.toggle('modified',dirty());feedback.textContent='';destination=null;guard.hidden=true})
    }
    const actions=box(body,'stack')
    button(actions,'Add feed',()=>edit(),'active').disabled=!!problem||all().length>=16
    if(isLive)button(actions,'Reload connections',reload)
    if(problem)el(body,'p',problem,'warn')
    if(!all().length&&!problem)el(body,'p','No custom feeds connected. Built-in feeds are managed in Preferences.','muted')
    for(const s of all()){
      const node=groupBox(body,s.name,modes[s.auth]+' · Every '+s.minutes+' min')
      el(node,'strong',s.status)
      el(node,'small','Last attempt · '+when(s.attempt)+' · Last success · '+when(s.success))
      if(s.due)el(node,'small','Next automatic check · '+when(s.due))
      const bar=box(node,'stack')
      button(bar,'Edit feed',()=>edit(s))
      if(isLive&&s.enabled)button(bar,'Refresh feed',()=>send('retry',s.id)).disabled=s.status==='Checking'||s.status==='Rate limited'&&s.due>Date.now()/1000
      button(bar,'Remove feed',()=>edit(s,true))
    }
  }
  function controls(p,w,redraw){
    const pick=el(p,'select');pick.ariaLabel='Feed source'
    if(!all().some(s=>s.id===w.list))el(pick,'option','Choose another feed').value=w.list
    for(const s of all())el(pick,'option',s.name).value=s.id
    pick.value=w.list
    pick.onchange=()=>{w.list=pick.value;redraw(w.id)}
    for(const [k,name] of Object.entries({title:'Widget title',include:'Include keywords',exclude:'Exclude keywords'}))
      textField(p,name,w[k],100,v=>{
        w[k]=v
        const preview=p.parentElement.querySelector('[inert]')
        if(preview){preview.replaceChildren();widget(preview,w)}
      })
    select(el(p,'label','Entries shown','field'),'Feed entries',['3','5','8'],v=>{w.limit=Number(v);redraw(w.id)}).value=String(w.limit)
    el(p,'small','Separate keywords with commas. Any inclusion matches, exclusions win.')
  }
  function widget(p,w){
    const s=all().find(x=>x.id===w.list)
    const b=card(p,w.title||s?.name||'Feed','Feed connections','stories')
    if(!s||problem){el(b,'p',problem||'Source removed. Choose another in Edit Home.');return}
    if(!['Current','Unchanged','Sample'].includes(s.status))el(b,'p',s.status+(s.success?' · Last good result '+when(s.success):''),'muted')
    if(!s.rows||!s.enabled)return
    const words=k=>w[k].toLowerCase().split(',').map(x=>x.trim()).filter(Boolean)
    const include=words('include'),exclude=words('exclude')
    const rows=s.rows.filter(r=>{
      const match=k=>r.title.toLowerCase().includes(k)
      return (!include.length||include.some(match))&&!exclude.some(match)
    })
    if(!rows.length){el(b,'small',s.rows.length?'No entries match these filters':'No entries yet');return}
    const body=box(b,'feedbody')
    function paint(n){
      body.replaceChildren()
      for(let i=0;i<Math.min(n,rows.length);i+=5)renderFeed(body,rows.slice(i,Math.min(n,i+5)),s.auth!=='public')
      if(n<rows.length)button(body,'Show more',()=>paint(n+5),'footlink')
      if(n>w.limit)button(body,'Show fewer',()=>paint(w.limit),'footlink')
    }
    paint(w.limit)
  }
  return {all,controls,panel,widget,reload,leave(){editor=false;reviewDraft=()=>{}},start(){reload();setInterval(()=>{if(!document.hidden&&(tab==='Home'||onPanel()))reload()},15000)}}
})()
