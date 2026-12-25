// Phones build the map in here. When this worker stops, the browser takes back all of its memory at once, also the waste.
// In the page itself that waste (more than 100 MB) stayed during the heaviest part of the start.
importScripts('dress.js', 'furniture.js', 'rooms.js', 'map.js', 'pack.js');
onmessage = e => {
  const { X, Z, ...map } = buildMap(e.data), send = new Set(); // functions cannot be sent; the page makes X and Z again
  map.pack = packCharts(map, 2048); map.world.charts = map.pack.charts = null; send.add(map.pack.luv.buffer);
  for (const s of [map.world, map.props]) { s.parts = cutParts(s); s.idx = s.bake = null; for (const p of s.parts) send.add(p.idx.buffer); for (const k in s) if (ArrayBuffer.isView(s[k])) send.add(s[k].buffer); }
  postMessage(map, [...send]);
};
