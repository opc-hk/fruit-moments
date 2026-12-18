const prefix='fruit-moments-static-'
const current=prefix+'5874c1b58289'
const base=self.registration.scope
const list=["index.html","licenses.txt","assets/ar-D5WCDt2t.css","assets/ar-Dan3wALI.js","assets/bg-CdRJTGuU.webp","assets/browser-CqDbEFy1.js","assets/flat-BgNVrG1H.js","assets/fruit-BJFuiGhb.webp","assets/index-C9J5CLUq.js","assets/index-DqJuHtQr.css","assets/logo-C2PEydmm.webp","assets/rapier-OnF19VgH.js","assets/room-Cs-ks7Az.webp","assets/three-LdxBOIur.js"]
const files=new Set(list.map(path=>new URL(path,base).href))
const entry=new URL('index.html',base).href
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(current)
    await cache.addAll([...files])
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==current)await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(base))return
  if(req.mode==='navigate'){
    const url=new URL(req.url)
    url.search='';url.hash=''
    if(url.href!==base&&url.href!==entry)return
    // Never put invitation parameters into Cache Storage.
    event.respondWith((async()=>{
      try{
        const live=await fetch(req)
        if(live.ok||live.status<500)return live
      }catch{}
      const offline=await caches.open(current).then(cache=>cache.match(entry))
      return offline||Response.error()
    })())
  }else if(files.has(req.url)){
    event.respondWith(caches.open(current).then(async cache=>(await cache.match(req))||fetch(req)))
  }
})
