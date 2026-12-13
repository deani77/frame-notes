const placeCache=new Map()
function nearbyName(gps){
 if(!gps)return ''
 const rad=Math.PI/180
 let best=25,place=''
 const band=Math.floor(gps.lat)
 for(let i=band-1;i<=band+1;i++){
  if(!townBands[i])continue
  if(!placeCache.has(i)){
   const raw=Uint8Array.from(atob(townBands[i]),c=>c.charCodeAt(0))
   placeCache.set(i,JSON.parse(fflate.strFromU8(fflate.gunzipSync(raw))))
   if(placeCache.size>8)placeCache.delete(placeCache.keys().next().value)
  }
  for(const [y,x,name,country] of placeCache.get(i)){
   const lat=y/1e5,lon=x/1e5
   if(Math.abs(lat-gps.lat)>.23)continue
   const d=Math.sin((lat-gps.lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(gps.lat*rad)*Math.sin((lon-gps.lon)*rad/2)**2
   const km=12742*Math.asin(Math.sqrt(d))
   if(km<best){
    best=km
    let region=country
    try{region=new Intl.DisplayNames(['en'],{type:'region'}).of(country)||country}catch{}
    place=name===region?name:name+', '+region
   }
  }
 }
 return place
}
