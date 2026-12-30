import { HOST_FILE } from '@/world/layout';

/** Land, as [latitude, from, to, from, to ...] in degrees, one row every five degrees. */
const LAND = [
  [82, -85, -25], [77, -110, -20, 98, 110], [72, -125, -75, -55, -22, 52, 58, 70, 145], [67, -165, -65, -52, -32, 12, 40, 42, 180],
  [62, -165, -92, -78, -65, -50, -43, -22, -14, 6, 178], [57, -160, -152, -134, -93, -77, -62, -6, -3, 8, 14, 22, 140, 156, 162],
  [52, -128, -80, -78, -56, -10, 0, 5, 142, 156, 159], [47, -124, -65, -58, -53, -3, 140], [42, -124, -71, -8, 3, 10, 16, 20, 50, 53, 132, 141, 145],
  [37, -122, -76, -8, -1, 13, 16, 22, 24, 28, 120, 127, 129, 137, 141], [32, -117, -80, -9, 10, 12, 24, 36, 121, 131, 133],
  [27, -114, -98, -82, -81, -13, 34, 36, 49, 52, 120], [22, -110, -98, -83, -77, -16, 37, 40, 59, 69, 91, 93, 114, 120, 121],
  [17, -104, -89, -73, -69, -16, 38, 43, 55, 73, 83, 95, 107, 120, 122], [12, -91, -84, -73, -71, -17, 43, 44, 48, 75, 80, 98, 100, 102, 109, 122, 125],
  [7, -83, -60, -13, 48, 80, 82, 98, 100, 123, 126], [2, -78, -51, 9, 46, 97, 103, 109, 118, 120, 124],
  [-3, -80, -42, 9, 41, 101, 106, 110, 116, 119, 123, 130, 142], [-8, -79, -35, 13, 39, 105, 115, 138, 147], [-13, -77, -38, 13, 40, 49, 50, 131, 136, 142, 144],
  [-18, -72, -39, 12, 38, 44, 49, 123, 146], [-23, -70, -42, 14, 35, 44, 48, 114, 150], [-28, -71, -49, 15, 33, 114, 153], [-33, -72, -52, 18, 29, 115, 134, 137, 152],
  [-38, -73, -58, 140, 149, 174, 177], [-43, -74, -64, 145, 148, 171, 173], [-48, -74, -66, 167, 169], [-53, -74, -68],
  [-73, -100, -60, -10, 170], [-78, -160, -60, -20, 165], [-83, -180, 180],
];

/** Draws the turning globe. Plain code with nothing from outside: it is sent as text, to run beside the page. */
const SPIN = `function spin(c, land, still) {
  var x = c.getContext('2d'), n = c.width, R = n * 0.46, dots = [], r = Math.PI / 180;
  for (var lat = 84; lat > -88; lat -= 2.5) {
    var row = land[0], step = 2.5 / Math.max(Math.cos(lat * r), 0.12);
    for (var i = 0; i < land.length; i++) if (Math.abs(land[i][0] - lat) < Math.abs(row[0] - lat)) row = land[i];
    if (Math.abs(row[0] - lat) > 3) continue;
    for (var lon = -180; lon < 180; lon += step)
      for (var k = 1; k < row.length; k += 2)
        if (lon >= row[k] && lon <= row[k + 1]) { dots.push(lat * r, lon * r); break; }
  }
  var last = -99, tilt = 0.38, ct = Math.cos(tilt), st = Math.sin(tilt);
  function draw(now) {
    if (!still && !spin.calm) requestAnimationFrame(draw);
    if (now - last < 30 && !spin.calm) return;
    last = now;
    var turn = now * 0.00042 + 1.3;
    x.clearRect(0, 0, n, n);
    for (var i = 0; i < dots.length; i += 2) {
      var cl = Math.cos(dots[i]), a = dots[i + 1] + turn;
      var px = cl * Math.sin(a), y0 = Math.sin(dots[i]), z0 = cl * Math.cos(a);
      var py = y0 * ct - z0 * st, pz = y0 * st + z0 * ct;
      if (pz < 0) { x.fillStyle = 'rgba(216,176,136,0.13)'; }
      else {
        var lit = Math.max(0, -px * 0.62 + py * 0.42 + pz * 0.66);
        x.fillStyle = 'rgba(' + (190 + 60 * lit | 0) + ',' + (160 + 68 * lit | 0) + ',' + (135 + 72 * lit | 0) + ',' + (0.3 + 0.7 * lit) + ')';
      }
      var s = n * 0.0062 * (pz < 0 ? 0.8 : 0.75 + pz * 0.7);
      x.beginPath(); x.arc(n / 2 + px * R, n / 2 - py * R, s, 0, 7); x.fill();
    }
    if (!still && spin.calm) setTimeout(function(){ draw(performance.now()) }, 900);
  }
  draw(0);
}`;

/**
 * Runs while the page is still arriving. The globe turns on its own thread, so it stays smooth while
 * the scene is being built; the man's model starts downloading at the same time.
 */
export const EARLY = `(function(){
  try { window.__host = fetch(${JSON.stringify(HOST_FILE)}, { priority: 'low' }).then(function(r){ return r.ok ? r : null }, function(){ return null }); } catch (e) {}
  var c = document.getElementById('globe'), land = ${JSON.stringify(LAND)}; if (!c) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  ${SPIN}
  try {
    var w = new Worker(URL.createObjectURL(new Blob([spin.toString() + ';onmessage=function(e){if(e.data==="calm")spin.calm=1;else spin(e.data[0],e.data[1],e.data[2])}'])));
    var o = c.transferControlToOffscreen(); w.postMessage([o, land, still], [o]); window.__globe = w; window.__calm = function(){ w.postMessage('calm') };
  } catch (e) { try { window.__calm = function(){ spin.calm = 1 }; spin(c, land, still) } catch (e) {} }
})()`;
