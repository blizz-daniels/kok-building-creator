import { defineConfig, type Plugin } from 'vite'

function offline():Plugin {
  return {
    name:'kok-offline',
    apply:'build',
    generateBundle(_,bundle){
      const files=['./','./index.html',...Object.keys(bundle).map(name=>'./'+name)]
      const version=Object.keys(bundle).join(':')
      this.emitFile({type:'asset',fileName:'sw.js',source:`
const cacheName = 'kok-building:' + ${JSON.stringify(version)}
self.addEventListener('install',event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(${JSON.stringify(files)})).then(() => self.skipWaiting()))
})
self.addEventListener('activate',event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('kok-building:') && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch',event => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin || !request.url.startsWith(self.registration.scope)) return
  if(request.mode === 'navigate'){
    event.respondWith(fetch(request).catch(() => caches.open(cacheName).then(cache => cache.match('./index.html'))))
  } else {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(request, {ignoreVary:true})).then(response => response || fetch(request)))
  }
})
`})
    }
  }
}
export default defineConfig({base:'./',plugins:[offline()],build:{chunkSizeWarningLimit:700,rollupOptions:{output:{manualChunks:{three:['three']}}}}})
