// Trusted private service configuration is separate from discovery.
function launcher(config, sample) {
  return config.map(([name,group,icon,url,container])=>{
    const u=new URL(url)
    if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)
      throw Error('Invalid service link')
    const row=sample.checks.find(r=>r.kind==='container'&&r.name===container)
    return {name,group,icon,url:u.href,status:row?.assessment||'unknown',container}
  })
}
function transfers(rpc) {
  if(rpc.result!=='success'||!Array.isArray(rpc.arguments.torrents)||rpc.arguments.torrents.length>4096)
    throw Error('Unavailable')
  return rpc.arguments.torrents.map(({name,percentDone,rateDownload,rateUpload,uploadRatio,status,error})=>{
    if(typeof name!=='string'||![percentDone,rateDownload,rateUpload,uploadRatio,status].every(Number.isFinite)
       ||percentDone<0||percentDone>1||rateDownload<0||rateUpload<0) throw Error('Invalid transfer')
    return {name:name.slice(0,200),progress:100*percentDone,down:rateDownload,up:rateUpload,
            ratio:uploadRatio<0?null:uploadRatio,status,error:typeof error==="number"&&error>0,active:[4,6].includes(status)}
  })
}
function feed(xml, privateFeed) {
  if(xml.length>524288||/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Invalid feed')
  const doc=new DOMParser().parseFromString(xml,'application/xml')
  if(doc.querySelector('parsererror')||!doc.querySelector('rss > channel')) throw Error('Invalid feed')
  return Array.from(doc.querySelectorAll('channel > item')).slice(0,30).map(item=>{
    const get=k=>item.querySelector(k)?.textContent.trim()||''
    const id=get('comments').match(/^https:\/\/news\.ycombinator\.com\/item\?id=(\d+)$/)
    return {title:get('title').slice(0,180),url:!privateFeed&&id?get('comments'):null}
  }).filter(x=>x.title)
}
// Input is a curated set of plain Markdown documents. Never render embedded HTML.
function excerpt(text,heading) {
  const lines=text.split(/\r?\n/)
  if(!heading) return text
  const i=lines.findIndex(l=>l.replace(/^#+ /,'')===heading&&/^#+ /.test(l))
  if(i<0) return ''
  const level=lines[i].indexOf(' ')
  const out=[]
  for(const l of lines.slice(i+1)){
    if(/^#+ /.test(l)&&l.indexOf(' ')<=level) break
    out.push(l)
  }
  return out.join('\n').trim()
}
function projects(md) {
  return excerpt(md,'Projects').split('\n').flatMap(line=>{
    const match=line.match(/^- \[(active|planned|paused|done)\] (.+)$/)
    return match?[{status:match[1],name:match[2]}]:[]
  })
}
function tasks(md) {
  return md.split(/\r?\n/).flatMap((line,index)=>{
    const m=line.match(/^- \[([ xX])\] (.+)$/)
    return m?[{done:m[1]!==' ',title:m[2],index}]:[]
  })
}
function edit(current,expected,op,value) {
  if(current!==expected) throw Error('Document changed. Reload before editing.')
  const sep=current.includes('\r\n')?'\r\n':'\n', lines=current.split(sep)
  if(op==='add'){
    if(typeof value!=='string'||!value.trim()||value.length>160||/[\r\n]/.test(value)) throw Error('Invalid task')
    lines.splice(lines.at(-1)===''?lines.length-1:lines.length,0,'- [ ] '+value.trim())
  } else {
    if(!tasks(current).some(t=>t.index===value)) throw Error('Missing task')
    if(op==='remove') lines.splice(value,1)
    else if(op==='toggle') lines[value]=lines[value].replace(/^(- \[)([ xX])/,(_,start,c)=>start+(c===' '?'x':' '))
    else throw Error('Unknown edit')
  }
  return lines.join(sep)
}
