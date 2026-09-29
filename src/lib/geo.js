// Map helpers used at build time: projection, clipping and the static SVG maps
// (hero poster and route maps). The 3D hero uses the same projection.
import { readFileSync } from 'node:fs';

const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
export const region = load('../data/region.json');
export const poster = load('../data/region-poster.json');

const { lon0, lat0, kx, ky } = region.proj;
export const project = ([lon, lat]) => [(lon - lon0) * kx, (lat - lat0) * ky];

const pairs = (flat) => {
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
  return out;
};

// Sutherland-Hodgman against an axis-aligned rectangle (km space)
function clipPolygon(points, [x0, y0, x1, y1]) {
  const edges = [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((x0 - a[0]) / (b[0] - a[0])) * (b[1] - a[1])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((x1 - a[0]) / (b[0] - a[0])) * (b[1] - a[1])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((y0 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((y1 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), y1]],
  ];
  let out = points;
  for (const [inside, cut] of edges) {
    const input = out;
    out = [];
    if (!input.length) break;
    let prev = input[input.length - 1];
    for (const cur of input) {
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) out.push(cut(prev, cur));
      prev = cur;
    }
  }
  return out;
}

function clipLine(points, [x0, y0, x1, y1]) {
  const runs = [];
  let run = [];
  for (const p of points) {
    if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1) run.push(p);
    else {
      if (run.length > 1) runs.push(run);
      run = [];
    }
  }
  if (run.length > 1) runs.push(run);
  return runs;
}

const f1 = (n) => (Math.round(n * 10) / 10).toString();
const pt = ([x, y]) => `${f1(x)} ${f1(-y)}`; // SVG y grows downwards

function pathOf(lines, close) {
  return lines
    .map((pts) => 'M' + pts.map(pt).join('L') + (close ? 'Z' : ''))
    .join('');
}

// Route path in km, straight from config waypoints ([lon, lat])
export const routeKm = (route) => (route.path || [route.at]).map(project);

// Fit a view box of the given aspect (w/h) around a set of points
export function fitView(points, aspect, pad = 0.18, minW = 80) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  let w = Math.max(x1 - x0, minW);
  let h = Math.max(y1 - y0, minW / aspect);
  w *= 1 + pad * 2;
  h *= 1 + pad * 2;
  if (w / h > aspect) h = w / aspect;
  else w = h * aspect;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
}

// Percent position of a km point inside a view box (for HTML labels)
export function toPercent([x, y], [x0, y0, x1, y1]) {
  return [((x - x0) / (x1 - x0)) * 100, ((y1 - y) / (y1 - y0)) * 100];
}

/**
 * Static SVG map.
 * view: [x0, y0, x1, y1] in km. routes: [{ id, km: [[x,y]...] }]. active: route id.
 */
export function mapSvg({ view, routes = [], active, detail = false, label = '', className = 'map-svg' }) {
  const data = detail ? region : poster;
  const [x0, y0, x1, y1] = view;
  const margin = (x1 - x0) * 0.1;
  const box = [x0 - margin, y0 - margin, x1 + margin, y1 + margin];

  const land = data.land
    .map((flat) => clipPolygon(pairs(flat), box))
    .filter((p) => p.length > 2);
  const coast = data.coast.flatMap((flat) => clipLine(pairs(flat), box));
  const borders = data.borders.flatMap((flat) => clipLine(pairs(flat), box));

  const routePaths = routes
    .map((r) => {
      const cls = r.id === active ? 'm-route is-active' : 'm-route';
      return `<path class="${cls}" data-route="${r.id}" d="${pathOf([r.km], false)}" vector-effect="non-scaling-stroke"/>`;
    })
    .join('');

  const vb = `${f1(x0)} ${f1(-y1)} ${f1(x1 - x0)} ${f1(y1 - y0)}`;
  const pid = `sea-${className}`;
  return (
    `<svg class="${className}" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" ` +
    (label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"') +
    ` focusable="false">` +
    // the sea: a fine dot grid (7 km), like the 3D map
    `<defs><pattern id="${pid}" width="7" height="7" patternUnits="userSpaceOnUse"><circle class="m-dot" cx="3.5" cy="3.5" r="0.85"/></pattern></defs>` +
    `<rect x="${f1(box[0])}" y="${f1(-box[3])}" width="${f1(box[2] - box[0])}" height="${f1(box[3] - box[1])}" fill="url(#${pid})"/>` +
    `<path class="m-land" d="${pathOf(land, true)}"/>` +
    `<path class="m-coast" d="${pathOf(coast, false)}" vector-effect="non-scaling-stroke"/>` +
    `<path class="m-border" d="${pathOf(borders, false)}" vector-effect="non-scaling-stroke"/>` +
    routePaths +
    `</svg>`
  );
}

// Label anchor points for countries and the sea (lon, lat)
export const areaLabels = [
  { key: 'IT', at: [12.55, 45.95] },
  { key: 'SI', at: [14.75, 45.95] },
  { key: 'HR', at: [15.35, 45.2] },
  { key: 'sea', at: [13.05, 44.75] },
];
