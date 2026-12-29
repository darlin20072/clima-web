const POS = 'latitude=14.867&longitude=-89.100&timezone=America%2FTegucigalpa';
const URL_CLIMA = `https://api.open-meteo.com/v1/forecast?${POS}&forecast_days=10`
  + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,visibility,uv_index'
  + '&hourly=temperature_2m,weather_code,precipitation_probability,is_day,wind_speed_10m'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset';

const $ = id => document.getElementById(id);
const grados = n => Math.round(n) + '°';
let datos = null, modo = 'temp', promedio = null, ultimaCarga = 0;

function clima(codigo, esDia) {
  const luz = esDia ? ['sun-fill', 'i-sol'] : ['moon-stars-fill', 'i-nube'];
  if (codigo === 0) return ['Despejado', ...luz];
  if (codigo === 1) return ['Mayormente despejado', ...luz];
  if (codigo === 2) return ['Medio nublado', esDia ? 'cloud-sun-fill' : 'cloud-moon-fill', 'i-nube'];
  if (codigo === 3) return ['Nublado', 'cloud-fill', 'i-nube'];
  if (codigo <= 48) return ['Neblina', 'cloud-fog2-fill', 'i-nube'];
  if (codigo <= 57) return ['Llovizna', 'cloud-drizzle-fill', 'i-agua'];
  if (codigo === 65 || codigo === 82) return ['Lluvia fuerte', 'cloud-rain-heavy-fill', 'i-agua'];
  if (codigo >= 95) return ['Tormenta', 'cloud-lightning-rain-fill', 'i-agua'];
  return ['Lluvia', 'cloud-rain-fill', 'i-agua'];
}
const icono = c => `<i class="bi bi-${c[1]} ${c[2]}" role="img" aria-label="${c[0]}"></i>`;
const prob = p => p >= 10 ? Math.round(p / 5) * 5 + '%' : '';

function hora12(t, corta) {
  const h = Number(t.slice(11, 13));
  return (h % 12 || 12) + (corta ? '' : ':' + t.slice(14, 16)) + (h < 12 ? ' a.m.' : ' p.m.');
}
const indiceHora = () => Math.max(datos.hourly.time.findIndex(t => t.slice(0, 13) === datos.current.time.slice(0, 13)), 0);

function pintarHoras() {
  const h = datos.hourly, inicio = indiceHora();
  $('horas').innerHTML = h.time.slice(inicio, inicio + 24).map((t, n) => {
    const i = inicio + n;
    const valor = modo === 'temp' ? grados(h.temperature_2m[i])
      : modo === 'lluvia' ? h.precipitation_probability[i] + '%'
      : Math.round(h.wind_speed_10m[i]);
    return `<div class="hora">${n ? hora12(t, true) : 'Ahora'}
      ${icono(clima(h.weather_code[i], h.is_day[i]))}
      <span class="prob">${modo === 'temp' ? prob(h.precipitation_probability[i]) : ''}</span>${valor}</div>`;
  }).join('');
}

function luna() {
  const ciclo = 29.530588;
  const edad = (((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % ciclo + ciclo) % ciclo;
  const f = edad / ciclo;
  const nombres = ['Luna nueva', 'Creciente', 'Cuarto creciente', 'Gibosa creciente', 'Luna llena', 'Gibosa menguante', 'Cuarto menguante', 'Menguante'];
  const k = Math.cos(2 * Math.PI * f), creciente = f < .5;
  // Borde iluminado (medio círculo) más el límite de la sombra (media elipse)
  const figura = `M50 5 A45 45 0 0 ${creciente ? 1 : 0} 50 95 A${Math.abs(k) * 45} 45 0 0 ${(k > 0) === creciente ? 0 : 1} 50 5`;
  return {
    nombre: nombres[Math.round(f * 8) % 8],
    luz: Math.round((1 - k) / 2 * 100),
    dibujo: `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" fill="#3b4254"/><path d="${figura}" fill="#e8e8ee"/></svg>`
  };
}

function brujula(grad, vel) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="45" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="6" stroke-dasharray="1 3"/>
    <g fill="#fff" font-size="10" text-anchor="middle"><text x="50" y="17">N</text><text x="50" y="90">S</text><text x="86" y="54">E</text><text x="14" y="54">O</text></g>
    <g transform="rotate(${grad + 180} 50 50)" fill="#fff" stroke="#fff" stroke-width="2"><path d="M50 8V28M50 72V92"/><path d="M50 4l-4 8h8z"/></g>
    <text x="50" y="50" fill="#fff" font-size="18" text-anchor="middle">${Math.round(vel)}</text>
    <text x="50" y="63" fill="#fff" font-size="10" text-anchor="middle">km/h</text></svg>`;
}

function pintar() {
  const a = datos.current, h = datos.hourly, d = datos.daily;
  const ahora = clima(a.weather_code, a.is_day);
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Tegucigalpa' });
  const iHoy = Math.max(d.time.indexOf(hoy), 0);

  $('temp').textContent = grados(a.temperature_2m);
  $('estado').textContent = ahora[0];
  $('maxmin').textContent = `Máxima: ${grados(d.temperature_2m_max[iHoy])}  Mínima: ${grados(d.temperature_2m_min[iHoy])}`;
  $('miniTexto').textContent = `${grados(a.temperature_2m)} | ${ahora[0]}`;
  document.body.className = a.weather_code >= 3 ? '' : a.is_day ? 'dia' : 'noche';
  pintarHoras();

  const bajo = Math.min(...d.temperature_2m_min);
  const total = Math.max(...d.temperature_2m_max) - bajo || 1;
  const pos = t => Math.min(Math.max((t - bajo) / total * 100, 0), 100);
  const inicio = indiceHora();
  $('dias').innerHTML = d.time.slice(iHoy).map((f, n) => {
    const i = n + iHoy;
    let codigo = d.weather_code[i], p = d.precipitation_probability_max[i], mm = d.precipitation_sum[i];
    if (!n) { // Hoy: solo las horas que faltan
      const resto = [...h.time.keys()].filter(k => k >= inicio && h.time[k].startsWith(f));
      if (resto.length) {
        codigo = Math.max(...resto.map(k => h.weather_code[k]));
        p = Math.max(...resto.map(k => h.precipitation_probability[k]));
        mm = undefined;
      }
    }
    if (codigo >= 51 && codigo <= 57 && mm < 1) codigo = 3;
    const nombre = n ? new Date(f + 'T12:00').toLocaleDateString('es-HN', { weekday: 'short' }).replace('.', '') : 'Hoy';
    const min = d.temperature_2m_min[i], max = d.temperature_2m_max[i];
    return `<li><span>${nombre[0].toUpperCase() + nombre.slice(1)}</span>
      <span>${icono(clima(codigo, true))}<span class="prob">${codigo >= 51 ? prob(p) : ''}</span></span>
      <span>${grados(min)}</span>
      <span class="barra"><b style="left:${pos(min)}%;width:${pos(max) - pos(min)}%"></b>${n ? '' : `<em style="left:${pos(a.temperature_2m)}%"></em>`}</span>
      <span>${grados(max)}</span></li>`;
  }).join('');

  const tarjeta = (ic, titulo, cuerpo) => `<section class="vidrio"><h2><i class="bi bi-${ic}"></i> ${titulo}</h2>${cuerpo}</section>`;
  const dif = promedio === null ? null : Math.round(d.temperature_2m_max[iHoy]) - Math.round(promedio);
  const l = luna(), uv = Math.round(a.uv_index);
  const km = a.visibility == null ? null : Math.round(a.visibility / 1000);
  const manana = d.precipitation_sum[iHoy + 1];

  $('detalles').innerHTML =
    tarjeta('graph-up-arrow', 'Promedios', dif === null ? '<small>Sin datos todavía</small>'
      : `<strong>${dif > 0 ? '+' : ''}${dif}°</strong><small>respecto a la máxima promedio de estas fechas</small><small>Hoy: ${grados(d.temperature_2m_max[iHoy])}<br>Promedio: ${grados(promedio)}</small>`) +
    tarjeta('wind', 'Viento', `${brujula(a.wind_direction_10m, a.wind_speed_10m)}<small>Ráfagas: ${Math.round(a.wind_gusts_10m)} km/h</small>`) +
    tarjeta('moon-fill', 'Luna', `${l.dibujo}<small>${l.nombre}, ${l.luz}% iluminada</small>`) +
    tarjeta('sunrise-fill', 'Amanecer', `<strong>${hora12(d.sunrise[iHoy])}</strong><small>Atardecer: ${hora12(d.sunset[iHoy])}</small>`) +
    tarjeta('sun-fill', 'Índice UV', `<strong>${uv}</strong><span class="uv"><b style="left:${Math.min(uv / 11, 1) * 100}%"></b></span><small>${uv >= 8 ? 'Muy alto, use protector' : uv >= 6 ? 'Alto, use protector' : uv >= 3 ? 'Moderado' : 'Bajo'}</small>`) +
    tarjeta('thermometer-half', 'Sensación', `<strong>${grados(a.apparent_temperature)}</strong><small>Temperatura real: ${grados(a.temperature_2m)}</small>`) +
    tarjeta('droplet-fill', 'Precipitación', `<strong>${Math.round(d.precipitation_sum[iHoy])} mm</strong><small>Total de hoy</small><small>${manana == null ? '' : `Mañana: ${Math.round(manana)} mm`}</small>`) +
    tarjeta('eye-fill', 'Visibilidad', `<strong>${km === null ? '--' : km + ' km'}</strong><small>${km === null ? 'Sin datos' : km < 10 ? 'La neblina o la humedad la reducen' : 'Buena visibilidad'}</small>`) +
    tarjeta('moisture', 'Humedad', `<strong>${a.relative_humidity_2m}%</strong><small>Punto de rocío: ${grados(a.dew_point_2m)}</small>`) +
    tarjeta('speedometer2', 'Presión', `<strong>${Math.round(a.pressure_msl)}</strong><small>hPa</small>`);

  $('hora').textContent = 'Actualizado: ' + a.time.slice(8, 10) + '/' + a.time.slice(5, 7) + ', ' + hora12(a.time);
}

// Máxima promedio de estas fechas (±3 días) en los últimos 10 años
async function cargarPromedio() {
  const anio = new Date().getFullYear();
  const url = `https://archive-api.open-meteo.com/v1/archive?${POS}&start_date=${anio - 10}-01-01&end_date=${anio - 1}-12-31&daily=temperature_2m_max`;
  try {
    const r = await (await fetch(url)).json();
    const cerca = new Set();
    for (let n = -3; n <= 3; n++) cerca.add(new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA').slice(5));
    const v = r.daily.temperature_2m_max.filter((t, i) => t !== null && cerca.has(r.daily.time[i].slice(5)));
    if (!v.length) return;
    promedio = v.reduce((s, t) => s + t, 0) / v.length;
    if (datos) pintar();
  } catch (e) {}
}

async function cargar() {
  ultimaCarga = Date.now();
  $('actualizar').disabled = true;
  try {
    const r = await fetch(URL_CLIMA);
    if (!r.ok) throw new Error(r.status);
    datos = await r.json();
    pintar();
    $('aviso').hidden = true;
    try { localStorage.setItem('clima2', JSON.stringify(datos)); } catch (e) {}
  } catch (e) {
    try { datos = datos || JSON.parse(localStorage.getItem('clima2')); } catch (err) {}
    if (datos) pintar(); else $('estado').textContent = 'Sin pronóstico';
    $('aviso').textContent = datos ? 'No se pudo actualizar. Está viendo el último pronóstico guardado.' : 'No se pudo cargar. Revise el internet y toque Actualizar.';
    $('aviso').hidden = false;
  }
  $('actualizar').disabled = false;
}

$('modos').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  modo = b.dataset.modo;
  [...$('modos').children].forEach(x => x.classList.toggle('activo', x === b));
  $('modoTexto').textContent = { temp: 'Temperatura (°C)', lluvia: 'Probabilidad de lluvia', viento: 'Viento (km/h)' }[modo];
  if (datos) pintarHoras();
});
window.addEventListener('scroll', () => $('mini').classList.toggle('ver', $('cabeza').getBoundingClientRect().bottom < 60), { passive: true });
$('actualizar').addEventListener('click', cargar);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && Date.now() - ultimaCarga > 900000) cargar();
});
cargar();
cargarPromedio();

/* ===== Animaciones e interacción ===== */
const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lienzo = document.createElement('canvas');
lienzo.id = 'cielo';
document.body.prepend(lienzo);
const ctx = lienzo.getContext('2d');
let particulas = [], tipo = '';

function prepararCielo() {
  lienzo.width = innerWidth;
  lienzo.height = innerHeight;
  if (!datos) return;
  const c = datos.current.weather_code;
  tipo = c >= 51 ? 'lluvia' : c >= 2 ? 'nubes' : datos.current.is_day ? 'sol' : 'estrellas';
  const cuantas = { lluvia: c >= 61 ? 140 : 60, nubes: 7, sol: 1, estrellas: 80 }[tipo];
  particulas = Array.from({ length: cuantas }, () => ({ x: Math.random(), y: Math.random(), v: .4 + Math.random() }));
}

function dibujar(t) {
  const W = lienzo.width, H = lienzo.height;
  ctx.clearRect(0, 0, W, H);
  const mancha = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  particulas.forEach(p => {
    if (tipo === 'lluvia') {
      p.y = (p.y + p.v * .012) % 1;
      ctx.strokeStyle = 'rgba(180,220,255,.35)';
      ctx.beginPath();
      ctx.moveTo(p.x * W, p.y * H);
      ctx.lineTo(p.x * W - 3, p.y * H + 14 * p.v);
      ctx.stroke();
    } else if (tipo === 'nubes') {
      p.x = (p.x + p.v * .0004) % 1;
      mancha(p.x * (W + 400) - 200, p.y * H * .6, 120 + p.v * 70, 'rgba(255,255,255,.11)');
    } else if (tipo === 'sol') {
      mancha(W * .85, H * .08, 190 + Math.sin(t / 900) * 25, 'rgba(255,226,130,.55)');
    } else {
      ctx.fillStyle = `rgba(255,255,255,${.35 + Math.abs(Math.sin(t / 700 * p.v + p.x * 9)) * .6})`;
      ctx.fillRect(p.x * W, p.y * H * .7, p.v * 1.6, p.v * 1.6);
    }
  });
  if (!quieto) requestAnimationFrame(dibujar);
}

// Las tarjetas aparecen al bajar
const observador = new IntersectionObserver(lista => lista.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('visible'); observador.unobserve(e.target); }
}));
document.querySelectorAll('main > section, #detalles').forEach(el => { el.classList.add('aparece'); observador.observe(el); });

const pintarBase = pintar;
pintar = function () {
  const abierto = [...$('dias').children].findIndex(li => li.classList.contains('abierto'));
  pintarBase();
  const d = datos.daily;
  const salto = d.time.length - $('dias').children.length;
  [...$('dias').children].forEach((li, n) => {
    const i = n + salto;
    li.tabIndex = 0;
    li.classList.toggle('abierto', n === abierto);
    li.insertAdjacentHTML('beforeend', `<div class="extra">Probabilidad de lluvia en el día: ${d.precipitation_probability_max[i]}%<br>
      Agua esperada: ${d.precipitation_sum[i]} mm<br>Sale el sol ${hora12(d.sunrise[i])}, se oculta ${hora12(d.sunset[i])}</div>`);
  });
  prepararCielo();
  if (quieto) dibujar(0);
};

const abrir = e => { const li = e.target.closest('li'); if (li) li.classList.toggle('abierto'); };
$('dias').addEventListener('click', abrir);
$('dias').addEventListener('keydown', e => { if (e.key === 'Enter') abrir(e); });
addEventListener('resize', () => { prepararCielo(); if (quieto) dibujar(0); });
if (!quieto) requestAnimationFrame(dibujar);