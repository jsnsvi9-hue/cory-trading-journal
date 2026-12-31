const root = new URL(self.registration.scope)
const ns='cory-scale-'+root.pathname+'-'
const ver=ns+'5'
const files=['./','manifest.webmanifest','icon-192.png','icon-512.png'].map(p=>new URL(p,root).href)
const options={cache:'reload',credentials:'same-origin'}
async function isAsset(key,response){
  if(!response.ok||response.redirected||response.status!==200)return false
  if(key===files[0])return (await response.clone().text()).includes('id="installApp"')
  if(key===files[1]){
    try{return (await response.clone().json()).short_name==='加仓计算器'}catch{return false}
  }
  return (response.headers.get('Content-Type')||'').startsWith('image/png')
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const entries=await Promise.all(files.map(async key=>{
      const response=await fetch(new Request(key,options))
      if(!(await isAsset(key,response)))throw new Error('Missing app resource')
      return [key,response]
    }))
    const store=await caches.open(ver)
    await Promise.all(entries.map(([key,response])=>store.put(key,response)))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys()
    await Promise.all(keys.filter(k=>k.startsWith(ns)&&k!==ver).map(k=>caches.delete(k)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET')return
  const url=new URL(req.url)
  if(url.origin!==root.origin)return
  const key=url.pathname===root.pathname+'index.html'?files[0]:url.origin+url.pathname
  if(!files.includes(key))return
  event.respondWith((async()=>{
    let live
    try{
      live=await fetch(req,{cache:'no-cache'})
    }catch{
      return (await caches.match(key,{cacheName:ver}))||Response.error()
    }
    if(await isAsset(key,live)){
      try{await (await caches.open(ver)).put(key,live.clone())}catch{}
    }
    return live
  })())
})

