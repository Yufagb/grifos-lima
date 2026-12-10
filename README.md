# Precios de combustible — Lima y Callao (Primax, Repsol, AVA, Petroperú y más)

**App en vivo: https://yufagb.github.io/grifos-lima/**

Los precios se actualizan solos cada 3 horas
([workflow](.github/workflows/actualizar.yml)). Cada cambio republica el sitio.

## Marco normativo

El **Procedimiento PRICE**, aprobado por Resolución de Consejo Directivo
**Osinergmin N° 256-2021-OS/CD** (publicada el 27/12/2021, reemplaza a la RCD
N° 394-2005-OS/CD), rige lo que Facilito publica. Tres artículos importan acá:

- **Art. 5** — el registro de precios «debe ser actualizado **inmediatamente** cuando
  los precios sean objeto de alguna modificación». No hay ventana horaria ni día fijo:
  un precio puede cambiar a cualquier hora. Por eso el cron sondea cada 3 horas en vez
  de una vez al día.
- **Art. 3** — los agentes registran su lista de precios **sin considerar los descuentos
  comerciales**. Es decir, el precio de Facilito es el de lista: aplicar encima tu
  descuento de convenio, que es lo que hace esta app, es lo correcto. Pero ojo: un grifo
  puede tener promociones propias que tampoco están reflejadas.
- **Art. 18** — Facilito publica el último precio reportado «hasta por el plazo máximo de
  **treinta (30) días calendario**». Un grifo que no reporte puede mostrar un precio de
  hasta un mes atrás. La fecha que ves en la app es cuándo *nosotros* consultamos, no
  cuándo el grifo fijó ese precio.


Datos scrapeados de **Facilito (Osinergmin)** para comparar el precio real que pagas
aplicando tus descuentos de convenio.

| Marca | Descuento aplicado |
|---|---|
| Primax (solo COESTI) | S/ 1.00 por galón (deducido de tus últimos 4 consumos) |
| Repsol (solo Repsol Comercial) | S/ 3.00 por galón |
| AVA | S/ 0.00 — sin convenio (ver promociones abajo) |

### AVA no tiene convenio, pero sí promociones

AVA es la marca de **GLOBAL FUEL S.A.** (23 estaciones en Lima y Callao). No hay un descuento
permanente como el tuyo en Primax o Repsol, pero sí campañas:

- **PLIN** — S/ 2.00 por galón en Regular y Premium, del 01/09/2026 al 31/12/2026 o hasta agotar
  el fondo promocional de S/ 12 000. Hay que pedirla en caja **antes** de pagar y pagar escaneando
  el QR con PLIN; máximo una por orden y por usuario, no acumulable.
- **Club El Comercio** — S/ 1.50 por galón en Premium y S/ 1.00 en Regular y Diesel, con cupón
  desde la web o app del club más DNI. Solo para suscriptores activos.

En la app, el campo *AVA* de **Ajustes** viene en 0.00; ponle 2.00 si vas a pagar con PLIN.
Aun así, con los precios actuales AVA queda cara: mediana de Premium S/ 23.99 de lista, contra
S/ 22.89 de Primax y S/ 24.49 de Repsol. Con PLIN baja a S/ 21.99, todavía por encima de lo que
pagas en Repsol (S/ 21.49) con tu convenio. Son cifras de setiembre de 2026: la sección
*Comparar marcas* de la app da las de hoy.

### Petroperú, Pecsa y las afiliadas

Facilito publica **la razón social del operador, no el letrero**. Petroperú no opera grifos en
Lima: todas sus estaciones son de terceros con su bandera, así que en Facilito aparecen como
«INVERSIONES XYZ S.A.C.», igual que un grifo sin marca. Lo mismo pasa con las **afiliadas** de
Repsol y Primax: el letrero es de la marca, pero el operador es otro.

`scripts/letreros.js` lo resuelve cruzando con **OpenStreetMap**, que sí guarda la marca de cada
estación con sus coordenadas:

- Baja de Overpass todas las estaciones (`amenity=fuel`) de Lima y Callao con su `brand`/`name`.
- Cada punto de OSM se asigna **solo al grifo de Facilito más cercano a él**, y solo si está a
  menos de 70 m. Si cerca de un grifo hay letreros de marcas distintas, se descarta por ambiguo.
- Se aplica solo a independientes; en las cadenas manda el operador, que es dato oficial.
- Se refresca una vez por semana y, si Overpass falla, se conserva el archivo anterior.

Resultado al 09/12/2026: 280 independientes identificados (63 Petroperú, 73 Repsol afiliadas,
78 Primax afiliadas, 43 Pecsa, 12 PetroAmérica…). Con Premium, **Petroperú tiene la mediana más
baja** (S/ 19.49), por debajo de Repsol con tu convenio (S/ 19.99) y de Primax (S/ 20.99).

OSM puede tener letreros viejos (un Pecsa rebautizado, por ejemplo): la app lo muestra como
*letrero según OpenStreetMap*. Terpel se ignora porque dejó la venta minorista en Perú.

Los convenios valen **solo en la red propia**: Primax en estaciones **COESTI** (el QR de convenio
lo dice: «Aplica solo para estaciones de servicio de red propia (Coesti Primax)») y Repsol Más en
**Repsol Comercial**. En las afiliadas, incluidas las 2 que Facilito marca como «Primax afiliada»,
la app muestra el precio de lista con la etiqueta *afiliada: sin tu descuento*. *Comparar marcas*
separa red propia y afiliadas. Hay un campo de descuento para Petroperú (viene en 0.00).

## Archivos

- `data/data.js` — todos los grifos de Lima Metropolitana y Callao (cadenas e independientes),
  con **coordenadas oficiales de Osinergmin** y los tres productos (Regular, Premium, Diesel B5 S-50).
- `data/premium-lima-callao.csv` — tabla final: precio de lista, descuento, precio final,
  coordenadas y código Osinergmin de cada grifo.
- `app/index.html` — mapa interactivo: todos los grifos con su precio, ranking, búsqueda
  alrededor y buscador de grifos sobre una ruta A → B.
- `data/letreros.json` — letrero de cada independiente según OpenStreetMap (`scripts/letreros.js`).
- `scripts/build.js` — regenera el CSV y el resumen comparativo.
- `app/sw.js` — service worker: la app abre sin conexión con los últimos precios vistos.

## Uso

Bajar precios frescos y regenerar todo:

```bash
node scripts/letreros.js && node scripts/actualizar.js && node scripts/build.js && node scripts/mymaps.js && node scripts/historia.js
```

`actualizar.js` no necesita navegador: `MapaAction.do` responde a un GET pelado, sin sesión
ni reCAPTCHA. Por eso `.github/workflows/actualizar.yml` puede correrlo solo cada 3 horas.

Luego `node scripts/serve.js` y abre http://localhost:5173/app/. También funciona abriendo
`app/index.html` con doble clic, aunque así no hay modo sin conexión.

En la app:

**¿Lleno o poquito?** — el panel de arriba dice si los precios vienen subiendo, bajando o
quietos, con la línea de los últimos 30 días y un consejo concreto: llenar hoy si suben
(más de S/ 0.15 en 7 días), poner solo lo necesario si bajan, carga normal si están quietos.
Sale de `data/historia.js`, que `scripts/historia.js` arma con el historial de git: cada
corrida del cron dejó una foto de precios, y eso es la serie de tiempo. Es un **índice
encadenado** (cada día mide el cambio de los mismos grifos que el día anterior), así no
salta cuando entran grifos nuevos ni cuando una foto viene incompleta. Cada tarjeta muestra
además cuánto cambió ese grifo en 7 días. No predice nada: muestra hacia dónde vienen.

**Se instala como app** — al agregarla a la pantalla de inicio queda con ícono y nombre
propios, recuerda tus elecciones (combustible, marcas, descuentos, galones, radio) y abre sin
conexión con los últimos precios que vio.

**Comparar marcas** — mediana del precio con tus descuentos por bandera, en toda la ciudad.

**Arriba, siempre a mano:** combustible (Premium / Regular / Diesel), marcas y **↻ Actualizar**,
que consulta Facilito en vivo a través del Worker de Cloudflare.

**Cerca de mí** — escribe un lugar, usa ◎ (tu ubicación) o ⌖ (marcar en el mapa) y busca solo.
Radio, galones y orden (costo total / precio / distancia); cambiarlos rehace la búsqueda.
Da una recomendación con su porqué, comparando contra el más barato y el más cercano.

**En mi ruta** — A y B, cada uno con ◎ y ⌖, y botón para invertirlos. Traza la ruta con OSRM y, si falla
o tarda más de 8 s, con Valhalla (FOSSGIS); los dos son gratis y sin clave. Luego
lista los grifos a menos del desvío elegido, por **costo total** (tanqueo + combustible del
desvío ida y vuelta). Etiquetas: *precio más bajo*, *más cerca de B*, desvío y % del trayecto.

**Buscador**
- Busca primero entre los propios grifos (`repsol javier prado`, `primax surquillo`) y luego
  lugares en OpenStreetMap (Photon → Nominatim), **acotado a Lima y Callao**. Sin ese acote
  Photon buscaba en todo el mundo.
- Flechas y Enter para elegir. Si escribes y pulsas buscar sin elegir, toma el primer resultado.
- ◎ y ⌖ muestran la dirección real (geocodificación inversa), no coordenadas.
- Negocios pequeños que no están en OpenStreetMap: márcalos con ⌖, o pega tu API key de Google
  (Places API New) en *Ajustes* — se guarda solo en tu navegador.

**Mapa** — MapLibre GL con los estilos de **OpenFreeMap** (Positron de día, Dark de noche): mapa
vectorial gratis, sin clave ni límite de uso. Los grifos son una capa GeoJSON que dibuja la GPU y
las etiquetas de precio **no se enciman**: MapLibre oculta las que chocan y deja primero las
destacadas y las más baratas. De lejos solo muestran precio el top 10 o los resultados; desde
zoom 12, todos los que caben. Las afiliadas son un aro (píldora blanca). Con una búsqueda activa,
los grifos fuera de ella quedan tenues.
En el celular el mapa queda fijo arriba y la lista se desplaza por debajo.

**Cadenas e independientes** — la app trae **todos los grifos** de Lima y Callao (unos 720).
Los chips son por **letrero**: Primax, Repsol y AVA (propias y afiliadas), Petroperú, Pecsa y
*Otros* (sin letrero identificado). Por defecto se ven Primax, Repsol, AVA y Petroperú. En el
mapa, las afiliadas llevan borde punteado. Las cifras cambian a medida que Osinergmin da de alta
o de baja estaciones.

Un independiente aparece con su **razón social**, que es lo único que Facilito publica para
identificarlo: ahí están los afiliados a Petroperú y a otras banderas, porque **Facilito no
publica la marca del letrero**, solo el operador.

**Señal de precio atípico** — un grifo cuyo precio está más de 8 % por debajo de la mediana del
mercado se marca con *precio muy por debajo del mercado*. No prueba nada, pero es la señal clásica
de que algo no cuadra (menos octanaje, adulteración, surtidor descalibrado). En setiembre eran 6 grifos,
todos independientes. Osinergmin **no publica sanciones ni resultados de calidad por grifo**:
lo único que hay es la línea de denuncia 0800-41800.

**Zonas que evito** — marca los distritos a los que no vas (por defecto San Juan de Lurigancho,
Carabayllo, Rímac y Villa El Salvador). Sus grifos desaparecen de la lista, del mapa y de
*Comparar marcas*, y en el mapa la zona se ve rayada en rojo con su nombre. Un grifo se oculta si su
distrito según Facilito está marcado **o** si cae dentro del polígono de la zona: los límites de
OpenStreetMap coinciden con el distrito de Facilito en el 96 % de los grifos, y el resto está en
avenidas limítrofes. Los contornos salen de `scripts/distritos.js` (Nominatim, se corre una vez) y
quedan en `data/distritos.js` (94 KB).

Además:
- **Tocar un distrito en el mapa** (fuera de un grifo) abre un aviso para evitarlo o volver a mostrarlo.
- **Solo de noche**: con esa casilla las zonas se aplican de 7 p. m. a 6 a. m.; de día se ve todo.
- **Rutas que las esquivan**: OSRM devuelve hasta tres alternativas y se elige la que menos pasa por
  tus zonas (los tramos a menos de 150 m del borde no cuentan: suelen ser la avenida que hace de
  límite). Si ninguna las evita, o si el origen o el destino está dentro, la app lo avisa. Valhalla
  no sirve para esto: su servidor público rechaza zonas de más de 10 km de perímetro.

**Distancias por calle** — en *cerca de mí* las distancias y el costo del viaje salen de la tabla de
OSRM (una consulta para hasta 80 grifos), no de la línea recta. Si falla, vuelve a la estimación.

**Alerta de precio** — en Ajustes pones un precio (con tus descuentos) y, al abrir la app, un aviso
arriba dice cuántos grifos están a ese precio o menos y cuál es el más barato. Solo funciona con la
app abierta: avisar con la app cerrada necesitaría un servidor de notificaciones.

**Cuántos mostrar** — junto al combustible: Top 5, 10, 15, 25, 50 o todos, para el ranking, *cerca
de mí* y *en mi ruta*.

**Navegación** — cada grifo trae Google Maps y Waze con las coordenadas oficiales de Osinergmin.

**Ajustes y filtros** (plegado, con resumen visible): descuentos por marca, rango de precio,
API key de Google y proxy alternativo.

## Cómo se scrapeó

`buscadorEESS.jsp` valida un token reCAPTCHA v3 **en el servidor**, así que `curl` recibe
`errorRecaptcha.jsp`. Todo se hace desde el navegador, regenerando el token con
`grecaptcha.execute()` en cada POST a `PreciosCombustibleAutomotorAction.do`:

1. `method=inicio` con `departamento_elegido`
2. `method=cambiarProvincia` con `provincia`
3. `method=cambiarProducto` con `producto=127` y `distrito=9999999`
   (el comodín devuelve **toda la provincia** de una sola vez)

Esa tabla da distrito, razón social, dirección y precio — pero **no coordenadas**.
Las coordenadas salen de otro endpoint, el que alimenta el mapa de Facilito:

```
/facilito/actions/MapaAction.do?departamento=150000&provincia=150100
  &distrito=9999999&producto=127&method=mostrarMapa&subtitulocabecera=1&tipo=LIQ&codigoOSI=0
```

La respuesta es una página con Google Maps que trae los datos embebidos en
`var listaPuntos = eval('(' + '[...]' + ')')`. Ese JSON tiene lo que importa:

```json
{"codigoOsinergmin":"9149","latitud":-12.173354,"longitud":-76.97784,
 "unidad":"REPSOL COMERCIAL S.A.C.","direccion":"CARRETERA PANAMERICANA SUR KM. 14.00 - URB. SAN JUAN",
 "productos":[{"producto":"GASOHOL REGULAR","precioVenta":19.99},
              {"producto":"GASOHOL PREMIUM","precioVenta":20.99},
              {"producto":"Diesel B5 S-50 UV","precioVenta":25.99}]}
```

Para extraerlo: buscar `[{` después de `listaPuntos` y cortar en `+ ')'` (no en el primer `}]`,
que cierra el array interno `productos`). El distrito no viene aquí; se une con la tabla de
precios normalizando la dirección.

Una versión anterior geocodificaba las direcciones contra Nominatim: **quedaba mal**.
El grifo 9149, por ejemplo, caía a 2.2 km de su ubicación real. No uses geocodificación
mientras `MapaAction` esté disponible.

## Limitaciones

- Los precios son los que cada grifo declara a Osinergmin; pueden estar desactualizados
  respecto al surtidor.
- Un par de grifos no reportan alguno de los tres productos; en la app desaparecen del mapa
  al seleccionar ese combustible.
- Se incluyen las estaciones de COESTI S.A. (Primax), Repsol Comercial S.A.C., GLOBAL FUEL S.A.
  (AVA) y dos afiliadas Primax. Si tu convenio no aplica en afiliadas, filtra por marca.
- El distrito no viene en `MapaAction.do`. Para grifos que aún no estaban en `data.js` se resolvió
  con geocodificación inversa y se revisó a mano; queda guardado en `data/distritos-extra.json`.
