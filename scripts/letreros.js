// Detecta la bandera (el letrero) de los grifos independientes cruzando con OpenStreetMap.
//
//   node scripts/letreros.js            (no hace nada si data/letreros.json tiene menos de 7 dias)
//   node scripts/letreros.js --forzar
//
// Facilito publica la razon social del operador, no el letrero: un Petroperu operado por
// "INVERSIONES XYZ S.A.C." aparece igual que un grifo sin marca. OpenStreetMap si guarda la
// marca (brand/name) de cada estacion, con coordenadas. Se cruzan por cercania:
//  - el punto de OSM se asigna solo al grifo de Facilito mas cercano a el (un letrero no
//    puede pintar a dos grifos vecinos);
//  - se acepta si esta a menos de MAX_M metros;
//  - si cerca del grifo hay letreros de marcas distintas, se descarta (ambiguo).
// Solo se guarda para independientes: en las cadenas manda el operador, que es seguro.
// OSM puede estar desactualizado (un Pecsa rebautizado, por ejemplo): la app lo presenta
// como "letrero segun OpenStreetMap", no como dato oficial.
//
// Si Overpass falla, se conserva el archivo anterior y se sale con codigo 0: el cron no
// debe romperse por un servicio de terceros.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SALIDA = path.join(ROOT, 'data', 'letreros.json');
const DATA = path.join(ROOT, 'data', 'data.js');
const MAX_M = 70;          // distancia maxima grifo <-> punto OSM
const HOLGURA_M = 30;      // otra marca a menos de (mas cercano + esto) => ambiguo
const VIGENCIA_DIAS = 7;
const BBOX = '-12.55,-77.25,-11.7,-76.6';   // sur, oeste, norte, este: Lima + Callao
const SERVIDORES = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

// Marcas que interesan. Terpel no va: dejo la venta minorista en Peru y sus
// estaciones pasaron a Primax, asi que en OSM es casi siempre un letrero viejo.
const MARCAS = [
  [/PETRO ?PERU/, 'Petroperú'],
  [/PECSA|\bPESCA\b/, 'Pecsa'],
  [/REPSOL/, 'Repsol'],
  [/PRIMAX/, 'Primax'],
  [/\bAVA\b/, 'AVA'],
  [/PETRO ?AMERICA/, 'PetroAmérica'],
  [/ENERGIGAS/, 'Energigas'],
  [/GAZEL/, 'Gazel'],
  [/\bSHELL\b/, 'Shell'],
  [/\bMOBIL\b/, 'Mobil']
];

function marcaDe(tags) {
  const s = [tags.brand, tags.name, tags.operator].filter(Boolean).join(' ')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const m = MARCAS.find(([re]) => re.test(s));
  return m ? m[1] : null;
}

function metros(a, b) {
  const t = Math.PI / 180;
  const x = (b.lon - a.lon) * t * Math.cos((a.lat + b.lat) / 2 * t);
  const y = (b.lat - a.lat) * t;
  return 6371000 * Math.hypot(x, y);
}

async function overpass() {
  const q = `[out:json][timeout:90];nwr["amenity"="fuel"](${BBOX});out center tags;`;
  let ultimo;
  for (const url of SERVIDORES) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': 'grifos-lima/1.0 (github.com/Yufagb/grifos-lima)',
                   'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(q)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()).elements;
    } catch (e) { ultimo = e; }
  }
  throw ultimo;
}

(async () => {
  if (!process.argv.includes('--forzar') && fs.existsSync(SALIDA)) {
    const previo = JSON.parse(fs.readFileSync(SALIDA, 'utf8'));
    const dias = (Date.now() - new Date(previo._generado).getTime()) / 864e5;
    if (dias < VIGENCIA_DIAS) {
      console.log(`letreros: vigentes (${dias.toFixed(1)} dias), no se consulta OSM`);
      return;
    }
  }

  global.window = {};
  require(DATA);
  const grifos = global.window.DATA.map(r => ({ cod: r[0], m: r[1], lat: r[5], lon: r[6] }));

  const puntos = (await overpass())
    .map(e => ({ lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon, marca: marcaDe(e.tags || {}) }))
    .filter(p => p.marca && p.lat != null);

  // cada punto OSM se queda con su grifo mas cercano
  const porGrifo = {};
  for (const p of puntos) {
    let mejor = null, dMejor = Infinity;
    for (const g of grifos) {
      const d = metros(p, g);
      if (d < dMejor) { dMejor = d; mejor = g; }
    }
    if (mejor && dMejor <= MAX_M) (porGrifo[mejor.cod] = porGrifo[mejor.cod] || []).push({ marca: p.marca, d: dMejor });
  }

  const salida = {
    _comentario: 'Generado por scripts/letreros.js. Letrero (bandera) de grifos independientes ' +
      'segun OpenStreetMap, cruzado por cercania. No editar a mano: se regenera cada semana.',
    _generado: new Date().toISOString(),
    _fuente: 'OpenStreetMap (ODbL), via Overpass API'
  };
  let ambiguos = 0;
  const cuenta = {};
  for (const g of grifos) {
    if (g.m !== 'I' || !porGrifo[g.cod]) continue;
    const c = porGrifo[g.cod].sort((a, b) => a.d - b.d);
    const marcas = new Set(c.filter(x => x.d <= c[0].d + HOLGURA_M).map(x => x.marca));
    if (marcas.size > 1) { ambiguos++; continue; }
    salida[g.cod] = c[0].marca;
    cuenta[c[0].marca] = (cuenta[c[0].marca] || 0) + 1;
  }

  fs.writeFileSync(SALIDA, JSON.stringify(salida, null, 1) + '\n', 'utf8');
  const total = Object.values(cuenta).reduce((s, n) => s + n, 0);
  console.log(`letreros: ${puntos.length} puntos OSM con marca, ${total} independientes identificados, ${ambiguos} ambiguos`);
  console.log('  ', JSON.stringify(cuenta));
})().catch(e => {
  console.error('letreros: no pude consultar OpenStreetMap (' + e.message + '). Se conserva el archivo anterior.');
});
