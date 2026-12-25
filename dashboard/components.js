// Shared presentation primitives. State is private to this tab.
const views=new Map()
function rememberPanels(){
  for(const panel of document.querySelectorAll('article[data-panel]')){
    if(panel.dataset.panel==='Feed connections')continue
    const controls={}
    for(const input of panel.querySelectorAll('select,input:not([type=checkbox])')){
      const key=input.ariaLabel||input.placeholder
      if(key&&key!=='Add a task')controls[key]=input.value
    }
    const graph=graphs.find(g=>!g.destroyed()&&panel.contains(g.container()))
    const map=graph&&{zoom:graph.zoom(),pan:{...graph.pan()},width:graph.width(),height:graph.height(),
      ids:graph.nodes().map(n=>n.id()).join('\n')}
    const details=new Map([...panel.querySelectorAll('details')].map(d=>[d.firstElementChild?.textContent,d.open]))
    views.set(panel.dataset.panel,{branch:panel.querySelector(".inner")?.dataset.branch,controls,details,map,scroll:panel.querySelector('.bounded')?.scrollTop})
  }
}
function restorePanel(panel,name){
  const view=views.get(name)
  if(!view)return
  const inputs=[...panel.querySelectorAll('select,input:not([type=checkbox])')]
  // Restore layer, evidence and grouping before resolving the selected identity.
  const order=x=>x.ariaLabel==='Focus'?2:x.ariaLabel==='Select node'?1:0
  for(const input of inputs.sort((a,b)=>order(a)-order(b))){
    const value=view.controls[input.ariaLabel||input.placeholder]
    if(value==null||input.value===value||input.disabled)continue
    if(input.options&&![...input.options].some(o=>o.value===value))continue
    input.value=value
    if(input.options)input.onchange?.()
    else input.oninput?.()
  }
  if(view.branch&&panel.restoreBranch)panel.restoreBranch(view.branch)
  for(const d of panel.querySelectorAll('details')){
    const key=d.firstElementChild?.textContent
    if(view.details.has(key))d.open=view.details.get(key)
  }
  const list=panel.querySelector('.bounded')
  if(list&&view.scroll)list.scrollTop=view.scroll
  const graph=graphs.find(g=>!g.destroyed()&&panel.contains(g.container())),m=view.map
  if(graph&&m&&graph.width()===m.width&&graph.height()===m.height&&graph.nodes().map(n=>n.id()).join('\n')===m.ids)
    graph.viewport({zoom:m.zoom,pan:m.pan})
}
const localTime=at=>new Date(at*1000).toLocaleString('sv-SE')
function elapsed(seconds){
  if(seconds<0)return 'Clock mismatch'
  if(seconds<60)return 'Just now'
  if(seconds<3600)return Math.floor(seconds/60)+'m ago'
  if(seconds<86400)return Math.floor(seconds/3600)+'h ago'
  return Math.floor(seconds/86400)+'d ago'
}
function freshness(p,name){
  if(!data.live)return
  const keys=({Overview:['host','checks','monitors'],Monitoring:['monitors','checks'],History:['host'],
    'Host & capacity':['host','checks'],Inventory:['docker','usage'],Network:['interfaces','listeners','connections'],
    Storage:['storage','mounts','connections'],Topology:['relationships','connections','proxy'],
    Launcher:['proxy','docker'],Projects:['kb'],Documents:['kb'],Tasks:['kb'],
    Transmission:['rpc'],'Hacker News':['news'],TorrentLeech:['tracker'],'Latest 24 hours':['tracker_day'],Attention:['checks','monitors']})[name]||[]
  const row=box(p,'freshness')
  for(const key of keys){
    const c=data.coverage[key],at=c?.at||data.last_read?.[key]
    if(!c&&!(key in data.sources))continue
    const issue=c?c.status!=='ok'&&c.status:data.sources[key]==null&&'unavailable'
    const tag=el(row,'small',key+' · '+(issue||(at?elapsed(Date.now()/1000-at):'unknown')),issue?'warn':'muted')
    if(at)tag.title=localTime(at)
    if(at&&!issue){
      const ttl=c?.ttl||({kb:420,proxy:420,news:1020,tracker:1020,tracker_day:1020,rpc:100})[key]||660
      Object.assign(tag.dataset,{observed:at,source:key,ttl})
      if(Date.now()/1000-at>ttl){tag.className='warn';tag.textContent+=' · stale'}
    }
  }
}
function endpoint(address,port){
  return (address?.includes(':')&&!address.startsWith('[')?'['+address+']':address)+':'+port
}
function section(p,title,count,open=false){
  const block=el(p,'details')
  block.open=open
  el(block,'summary',title+' · '+count)
  return block
}
function spark(p,key){
  const points=data.history.slice(-32)
  if(points.length<3)return
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 124 25');svg.setAttribute('aria-hidden','true')
  const path=document.createElementNS(svg.namespaceURI,'path')
  let d='',prev
  points.forEach((s,i)=>{
    if(s[key]==null){prev=null;return}
    d+=(prev&&s.at-prev<=(data.live?35:120)?'L':'M')+(124*i/(points.length-1))+' '+(24-s[key]*.23)
    prev=s.at
  })
  path.setAttribute('d',d);svg.append(path);p.lastElementChild.append(svg)
}
function renderFeed(p,rows,priv){
  if(!rows.length)el(p,'p','No headlines')
  const limit=($('#density').value==='Compact'?3:5)
  const more=el(p,'details')
  el(more,'summary','Show '+Math.max(0,rows.length-limit)+' more')
  rows.forEach((r,i)=>{
    const row=box(i<limit?p:more,'headline'),article=!priv&&/^https?:\/\//.test(r.article||'')
    const title=el(row,article?'a':'b',r.title+(mode==='Long data'?long:''))
    if(article){title.href=r.article;title.rel='noopener noreferrer';title.target='_blank'}
    if(priv){if(r.category)el(row,'small',r.category);return}
    const meta=el(row,'small',[r.published?elapsed((data.generated||data.at)-r.published):'',r.domain,
      r.author,r.category,r.score!=null?r.score+' points':''].filter(Boolean).join(' · '))
    if(r.url&&/^https:\/\//.test(r.url)){
      const a=el(meta,'a',r.comments==null?'Discussion':r.comments+' comments')
      a.href=r.url;a.rel='noopener noreferrer';a.target='_blank'
    }
  })
  if(rows.length>limit)p.append(more);else more.remove()
}
