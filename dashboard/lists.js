// Local task data is independent of host observations and preference revisions.
const localLists=(()=>{
  let state,selected,send,repaint,loading=false,busy=false,error='',draft,live
  const current=()=>state?.lists.find(g=>g.id===selected)
  const id=()=>crypto.randomUUID()
  const item=title=>({title,id:id(),done:false,archived:false})
  function start(connected,post,render){
    live=connected;send=post;repaint=render
    if(live)reload()
    else {
      selected=id()
      state={lists:[{name:'Tasks',id:selected,items:['Verify the archive backup','Review calendar access','Tag the new map collection'].map(item)}]}
    }
  }
  async function reload(){
    if(busy||draft||loading)return
    loading=true
    try{
      state=await send('lists',{})
      selected??=state.lists[0].id
      error=''
    }catch{error='Could not load tasks. Check the server and try again.'}
    finally{loading=false;if(imported&&!window.ridgeDirty?.()&&document.querySelector('.localList'))repaint()}
  }
  function preview(req){
    const copy=structuredClone(state),g=copy.lists.find(x=>x.id===req.list)
    const row=g?.items.find(x=>x.id===req.id)
    switch(req.op){
      case 'create':copy.lists.push({id:id(),name:req.title,items:[]});break
      case 'rename':g.name=req.title;break
      case 'add':g.items.push(item(req.title));break
      case 'edit':row.title=req.title;break
      case 'delete':g.items=g.items.filter(x=>x.id!==req.id);break
      case 'complete':case 'reopen':row.done=req.op==='complete';break
      case 'restore':case 'archive':row.archived=req.op==='archive';break
    }
    return copy
  }
  async function change(op,row,title){
    if(busy||loading)return
    const req={version:state.version,op}
    if(op!=='create')req.list=selected
    if(row)req.id=row.id
    if(title!==undefined)req.title=title.trim()
    busy=true
    try{
      state=live?await send('lists',req):preview(req)
      if(op==='create')selected=state.lists.at(-1).id
      draft=null;error=''
    }catch(e){error=e.message+' Copy any unsaved text before cancelling and reloading.'}
    finally{
      busy=false;repaint()
      const inputs=[...document.querySelectorAll('.localList input')]
      const target=inputs.find(x=>x.dataset.item===row?.id)||inputs[0]||document.querySelector('.localList button')
      target?.focus({preventScroll:true})
    }
  }
  function show(parent,compact=false,widget={}){
    const root=box(parent,'localList')
    if(error)el(root,'p',error,'warn').setAttribute('role','alert')
    if(!state){
      if(error)button(root,'Reload tasks',reload)
      else el(root,'small','Loading tasks…')
      return
    }
    const group=compact?(widget.list?state.lists.find(g=>g.id===widget.list):state.lists[0]):current()
    const open=()=>{if(!draft&&!busy){selected=group.id;window.ridgeJump('Tasks')}}
    if(!compact){
      const bar=box(root,'stack')
      const pick=el(bar,'select')
      pick.ariaLabel='Task list'
      for(const g of state.lists)el(pick,'option',g.name).value=g.id
      pick.value=selected
      pick.onchange=()=>{if(busy||loading){pick.value=selected;return}selected=pick.value;repaint()}
      button(bar,'New list',()=>edit('create'))
      if(group)button(bar,'Rename list',()=>edit('rename',null,group.name))
      if(live)button(bar,'Reload tasks',reload)
      el(root,'small',live?'Shared on this server · Checkboxes save immediately. Use Save for edits.':'Demo only · Reloading the page resets these tasks.','muted')
    }else if(group){
      const heading=parent.querySelector('h2 button')
      heading.textContent=group.name
      heading.onclick=open
    }
    if(draft&&draft.widget!==widget.id)root.inert=true
    function edit(op,row,value=''){
      if(busy||draft||loading)return
      if(group)selected=group.id
      draft={op,row,value,widget:widget.id}
      repaint()
      document.querySelector('.localList form input')?.focus()
    }
    if(!group&&(!draft||draft.widget!==widget.id)){el(root,'p','List unavailable. Choose another list in Edit Home.');return}
    if(draft&&draft.widget===widget.id){
      root.querySelectorAll('button,select').forEach(x=>x.disabled=true)
      const form=el(root,'form',null,'stack')
      const field=el(form,'input')
      const list=['create','rename'].includes(draft.op)
      field.ariaLabel=list?'List name':'Task title'
      field.placeholder=field.ariaLabel;field.required=true;field.maxLength=list?64:180
      field.value=draft.value
      field.oninput=()=>{draft.value=field.value}
      form.onsubmit=e=>{
        e.preventDefault()
        if(field.value.trim()&&!busy){form.inert=true;change(draft.op,draft.row,field.value)}
      }
      el(form,'button',draft.op==='add'?'Add task':'Save','active').type='submit'
      button(form,'Cancel',()=>{draft=null;repaint()}).type='button'
      return
    }
    if(loading)root.inert=true
    if(compact&&error)button(root,'Reload tasks',reload)
    button(root,'＋ Add task',()=>edit('add'),'addTask')
    function display(p,t){
      const line=box(p,'taskrow')
      if(!t.archived){
        const check=el(line,'input')
        check.type='checkbox';check.checked=t.done;check.dataset.item=t.id
        check.ariaLabel=(t.done?'Reopen ':'Complete ')+t.title
        check.onchange=()=>{
          if(busy||loading){check.checked=t.done;return}
          selected=group.id;check.disabled=true;change(t.done?'reopen':'complete',t)
        }
      }
      el(line,'span',t.title)
      button(line,'Edit',()=>edit('edit',t,t.title))
      if(!compact){
        button(line,t.archived?'Restore':'Archive',()=>change(t.archived?'restore':'archive',t))
        if(t.archived)button(line,'Delete',()=>{
          if(confirm('Permanently delete “'+t.title+'”?'))change('delete',t)
        })
      }
    }
    const active=group.items.filter(t=>!t.done&&!t.archived)
    for(const t of active.slice(0,compact?widget.limit||5:active.length))display(root,t)
    if(!active.length)el(root,'p','No open tasks.','muted')
    if(compact){
      button(root,'View list · '+active.length+' open',open,'footlink')
      return
    }
    for(const [name,rows] of [['Completed',group.items.filter(t=>t.done&&!t.archived)],['Archived',group.items.filter(t=>t.archived)]]){
      const groupBox=el(root,'details')
      el(groupBox,'summary',name+' · '+rows.length)
      for(const t of rows)display(groupBox,t)
    }
  }
  return {start,show,reload,groups:()=>state?.lists||[],pending:()=>busy||!!draft}
})()
