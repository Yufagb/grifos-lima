// Contornos de los 50 distritos de Lima y Callao para el mapa (zonas que el usuario evita).
//
//   node scripts/distritos.js
//
// Se corre a mano, una vez: los limites distritales casi no cambian. Sale de Nominatim
// (OpenStreetMap), un pedido por distrito respetando su limite de 1 por segundo. Se queda
// con el limite administrativo de rango 16 (distrito; 12 es provincia o region) y lo
// simplifica para que el archivo pese poco. Escribe data/distritos.js.
const fs = require('fs');
const path = require('path');
const { DISTRITOS } = require('./ubigeo');

const SALIDA = path.join(__dirname, '..', 'data', 'distritos.js');
const UA = 'grifos-lima/1.0 (github.com/Yufagb/grifos-lima)';
const espera = ms => new Promise(r => setTimeout(r, ms));
const titulo = s => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
  .replace(/\b(De|Del|La|Las|Los|El)\b/g, w => w.toLowerCase()).replace(/^(.)/, c => c.toUpperCase());
const redondear = g => JSON.parse(JSON.stringify(g, (k, v) => typeof v === 'number' ? +v.toFixed(5) : v));

(async () => {
  const features = [], faltan = [];
  for (const dep of Object.values(DISTRITOS)) {
    const provincia = dep.zona === 'K' ? 'Callao' : 'Lima';
    for (const nombre of dep.nombres) {
      const q = titulo(nombre) + ', ' + provincia;
      const url = 'https://nominatim.openstreetmap.org/search?format=geojson&polygon_geojson=1' +
        '&polygon_threshold=0.0003&limit=8&countrycodes=pe&q=' + encodeURIComponent(q);
      let f = null;
      try {
        const j = await (await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es' } })).json();
        f = j.features.find(x => x.properties.category === 'boundary' && x.properties.type === 'administrative' &&
          x.properties.place_rank === 16 && /Polygon/.test(x.geometry.type));
      } catch (e) { /* queda en faltan */ }
      if (f) {
        features.push({ type: 'Feature', properties: { d: nombre, n: f.properties.name || titulo(nombre) },
          geometry: redondear(f.geometry) });
        console.log('  ok', nombre);
      } else { faltan.push(nombre); console.log('  FALTA', nombre); }
      await espera(1100);
    }
  }
  const fc = { type: 'FeatureCollection', features };
  fs.writeFileSync(SALIDA,
    '// Generado por scripts/distritos.js. Limites distritales de OpenStreetMap (ODbL), via Nominatim.\n' +
    '// d = nombre como lo publica Facilito (clave), n = nombre para mostrar.\n' +
    'window.DISTRITOS_GEO = ' + JSON.stringify(fc) + ';\n', 'utf8');
  console.log(`\n${features.length} distritos, ${(fs.statSync(SALIDA).size / 1024).toFixed(0)} KB` +
    (faltan.length ? `. Faltan: ${faltan.join(', ')}` : ''));
})();
