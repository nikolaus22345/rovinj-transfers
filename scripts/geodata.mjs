// One-off helper: extracts the north Adriatic coastline and borders from
// Natural Earth (world-atlas, 1:10m) and writes src/data/region.json.
// Run: npm run geodata   (only needed if you change the map area)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { feature, mesh } from 'topojson-client';

const BBOX = { minLon: 11.1, maxLon: 17.3, minLat: 43.75, maxLat: 47.3 };
export const PROJ = { lon0: 14.0, lat0: 45.4 };
const KX = 111.32 * Math.cos((PROJ.lat0 * Math.PI) / 180); // km per degree lon
const KY = 110.57; // km per degree lat

const project = ([lon, lat]) => [(lon - PROJ.lon0) * KX, (lat - PROJ.lat0) * KY];

// Sutherland-Hodgman polygon clipping against the bbox (lon/lat space)
function clipRing(ring) {
  const edges = [
    [(p) => p[0] >= BBOX.minLon, (a, b) => intersectX(a, b, BBOX.minLon)],
    [(p) => p[0] <= BBOX.maxLon, (a, b) => intersectX(a, b, BBOX.maxLon)],
    [(p) => p[1] >= BBOX.minLat, (a, b) => intersectY(a, b, BBOX.minLat)],
    [(p) => p[1] <= BBOX.maxLat, (a, b) => intersectY(a, b, BBOX.maxLat)],
  ];
  let out = ring;
  for (const [inside, cut] of edges) {
    const input = out;
    out = [];
    if (!input.length) break;
    let prev = input[input.length - 1];
    for (const cur of input) {
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) {
        out.push(cut(prev, cur));
      }
      prev = cur;
    }
  }
  return out;
}
function intersectX(a, b, x) {
  const t = (x - a[0]) / (b[0] - a[0]);
  return [x, a[1] + t * (b[1] - a[1])];
}
function intersectY(a, b, y) {
  const t = (y - a[1]) / (b[1] - a[1]);
  return [a[0] + t * (b[0] - a[0]), y];
}

// Douglas-Peucker simplification (km space). Closed rings are split at the
// point farthest from the start, otherwise the zero-length base collapses them.
function simplify(points, tol) {
  if (points.length < 4) return points;
  const [fx, fy] = points[0];
  const [lx, ly] = points[points.length - 1];
  if (Math.hypot(fx - lx, fy - ly) < 1e-6) {
    let far = 1;
    let best = -1;
    for (let i = 1; i < points.length - 1; i++) {
      const d = Math.hypot(points[i][0] - fx, points[i][1] - fy);
      if (d > best) {
        best = d;
        far = i;
      }
    }
    const a = simplifyOpen(points.slice(0, far + 1), tol);
    const b = simplifyOpen(points.slice(far), tol);
    return a.concat(b.slice(1));
  }
  return simplifyOpen(points, tol);
}
function simplifyOpen(points, tol) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let maxD = 0;
    let idx = -1;
    const [x1, y1] = points[s];
    const [x2, y2] = points[e];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1e-9;
    for (let i = s + 1; i < e; i++) {
      const d = Math.abs(dy * points[i][0] - dx * points[i][1] + x2 * y1 - y2 * x1) / len;
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const area = (pts) => {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return Math.abs(a / 2);
};

const r1 = (n) => Math.round(n * 10) / 10;
const flat = (pts) => pts.flatMap(([x, y]) => [r1(x), r1(y)]);

const onEdge = (p) =>
  Math.abs(p[0] - BBOX.minLon) < 1e-9 ||
  Math.abs(p[0] - BBOX.maxLon) < 1e-9 ||
  Math.abs(p[1] - BBOX.minLat) < 1e-9 ||
  Math.abs(p[1] - BBOX.maxLat) < 1e-9;

function build(tol) {
  const landTopo = JSON.parse(readFileSync('node_modules/world-atlas/land-10m.json', 'utf8'));
  const countriesTopo = JSON.parse(readFileSync('node_modules/world-atlas/countries-10m.json', 'utf8'));

  const land = feature(landTopo, landTopo.objects.land);
  const polys = [];
  const coast = [];
  const geoms = land.type === 'FeatureCollection' ? land.features.map((f) => f.geometry) : [land.geometry];
  for (const g of geoms) {
    const list = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    for (const poly of list) {
      const outer = poly[0];
      // quick reject
      let inBox = false;
      for (const [lon, lat] of outer) {
        if (lon > BBOX.minLon - 1 && lon < BBOX.maxLon + 1 && lat > BBOX.minLat - 1 && lat < BBOX.maxLat + 1) {
          inBox = true;
          break;
        }
      }
      if (!inBox) continue;
      const clipped = clipRing(outer);
      if (clipped.length < 3) continue;
      // coastline: runs of segments that are not on the clip edge
      let run = [];
      for (let i = 0; i < clipped.length; i++) {
        const a = clipped[i];
        const b = clipped[(i + 1) % clipped.length];
        const edgeSeg = onEdge(a) && onEdge(b);
        if (edgeSeg) {
          if (run.length > 1) coast.push(run);
          run = [];
        } else {
          if (!run.length) run.push(project(a));
          run.push(project(b));
        }
      }
      if (run.length > 1) coast.push(run);
      const projected = simplify(clipped.map(project), tol);
      if (projected.length >= 3 && area(projected) > 0.8) polys.push(projected);
    }
  }

  const borders = [];
  const b = mesh(countriesTopo, countriesTopo.objects.countries, (a, c) => a !== c);
  for (const line of b.coordinates) {
    let run = [];
    for (const p of line) {
      const inside = p[0] >= BBOX.minLon && p[0] <= BBOX.maxLon && p[1] >= BBOX.minLat && p[1] <= BBOX.maxLat;
      if (inside) run.push(project(p));
      else {
        if (run.length > 1) borders.push(run);
        run = [];
      }
    }
    if (run.length > 1) borders.push(run);
  }

  const [minx, miny] = project([BBOX.minLon, BBOX.minLat]);
  const [maxx, maxy] = project([BBOX.maxLon, BBOX.maxLat]);
  return {
    proj: { lon0: PROJ.lon0, lat0: PROJ.lat0, kx: +KX.toFixed(4), ky: KY },
    bbox: [r1(minx), r1(miny), r1(maxx), r1(maxy)],
    land: polys.map(flat),
    coast: coast.map((l) => flat(simplify(l, tol))).filter((l) => l.length >= 4),
    borders: borders.map((l) => flat(simplify(l, tol))).filter((l) => l.length >= 4),
  };
}

mkdirSync('src/data', { recursive: true });
const detail = build(0.25);
const poster = build(0.7);
writeFileSync('src/data/region.json', JSON.stringify(detail));
writeFileSync('src/data/region-poster.json', JSON.stringify(poster));
const count = (d) => d.land.reduce((n, r) => n + r.length / 2, 0);
console.log(
  `region.json: ${detail.land.length} polygons, ${count(detail)} pts, ${JSON.stringify(detail).length} bytes; poster: ${count(poster)} pts, ${JSON.stringify(poster).length} bytes`
);
