// Run with Node 20+ from the repository root. No network or real photos needed.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const exifr = require('../vendor/exifr.js')
const context = vm.createContext({
  fflate: require('../vendor/fflate.js'), atob, Blob, Uint8Array, DataView
})
const read = file => fs.readFileSync(file, 'utf8')
const app = read('src/app.js')
const gps = app.slice(app.indexOf('function sourceLocation'), app.indexOf('function gpsInfo'))
vm.runInContext([read('vendor/cities.js'), read('src/towns.js'), gps].join('\n'), context)
const {nearbyName, sourceLocation, addGPS, locationPolicy, exportLocation} = context
assert.equal(nearbyName({lat:3.1412, lon:101.68653}), 'Kuala Lumpur')
assert.equal(nearbyName({lat:2.81667, lon:103.48333}), 'Kuala Rompin, Pahang')
assert.equal(nearbyName({lat:2.43120, lon:103.84050}), 'Mersing, Johor')
assert.equal(nearbyName({lat:3.06270, lon:103.08920}), 'Muadzam Shah, Pahang')
assert.equal(nearbyName({lat:2.70830, lon:102.50470}), 'Rompin, Negeri Sembilan')
assert.equal(nearbyName({lat:40.71427, lon:-74.00597}), 'New York City, New York')
assert.equal(nearbyName({lat:0, lon:0}), '')
// A missing or ambiguous region is a town-only label, not a country fallback.
const zlib = require('node:zlib')
const blank = vm.createContext({fflate: require('../vendor/fflate.js'),atob,Uint8Array})
const rows = [[100000,100000,'Town only','MY',''], [120000,120000,'StateTown','MY','StateTown']]
const wrapped = zlib.gzipSync(JSON.stringify(rows)).toString('base64')
vm.runInContext('const townBands='+JSON.stringify({'1':wrapped})+';\n'+read('src/towns.js'),blank)
assert.equal(blank.nearbyName({lat:1,lon:1}), 'Town only')
assert.equal(blank.nearbyName({lat:1.2,lon:1.2}), 'StateTown')

assert.equal(sourceLocation({latitude:10}), null)
assert.equal(sourceLocation({latitude:91,longitude:0}), null)
const markup = read('src/page.html')
assert.match(markup, /<select id=gpsMode><option value=label selected>/)
async function check() {
  const jpeg = new Blob([Uint8Array.of(255,216,255,217)], {type:'image/jpeg'})
  const location=sourceLocation({latitude:3.1412,longitude:101.68653})
  for (const [mode,showPlace,keepGPS] of [
    ['label',true,false], ['both',true,true], ['file',false,true],
    ['off',false,false], ['unknown',false,false]
  ]) {
    assert.equal(locationPolicy(mode).showPlace,showPlace)
    assert.equal(locationPolicy(mode).keepGPS,keepGPS)
    const output=await exportLocation(jpeg,location,mode)
    if (keepGPS) assert.ok(await exifr.gps(Buffer.from(await output.arrayBuffer())))
    else assert.equal(output,jpeg)
    assert.equal(await exportLocation(jpeg,null,mode),jpeg)
  }
  for (const [latitude,longitude] of [[3.1412,101.68653],[-12.3456789,-45.6789123],[0,0],[90,180]]) {
    const loc = sourceLocation({latitude,longitude})
    const once = await addGPS(jpeg,loc)
    const twice = await addGPS(once,loc)
    assert.equal(once.size,twice.size)
    const coords = await exifr.gps(Buffer.from(await twice.arrayBuffer()))
    assert.ok(Math.abs(coords.latitude-latitude)<1e-8)
    assert.ok(Math.abs(coords.longitude-longitude)<1e-8)
  }
  console.log('Offline lookup and JPEG coordinate round trips passed.')
}
check().catch(error=>{console.error(error);process.exitCode=1})
