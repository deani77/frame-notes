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
const {nearbyName, sourceLocation, addGPS} = context
assert.equal(nearbyName({lat:3.1412, lon:101.68653}), 'Kuala Lumpur, Malaysia')
assert.equal(nearbyName({lat:0, lon:0}), '')
assert.equal(sourceLocation({latitude:10}), null)
assert.equal(sourceLocation({latitude:91,longitude:0}), null)
async function check() {
  const jpeg = new Blob([Uint8Array.of(255,216,255,217)], {type:'image/jpeg'})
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
