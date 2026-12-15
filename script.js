/* ==========================================================
   HISTORIAL ESCOLAR 2026 · script.js
   1) CONFIG   2) Categorías   3) Carga de datos   4) Render   5) Modal
   ========================================================== */

/* ---------- 1) CONFIGURACIÓN (único bloque que hay que editar) ---------- */
const CONFIG = {
  // URL de la implementación de Apps Script (termina en /exec). Ver Code.gs.
  // Mientras esté vacía, el sitio muestra eventos de ejemplo.
  API_URL: "https://script.google.com/macros/s/AKfycbz1K6z43JtC1_EvbGVGesf1p2eCm0rmVRixka93ilcJhBo3WE01p1_c3j0u1Nv_WMMF1Q/exec",
  FORM_URL: "https://docs.google.com/forms/d/e/1FAIpQLSd-HzuouM66mlkn2AoI8hpugGR_D0Aviyg8uB79NCcPFYubUQ/viewform?usp=header",
  MOTTO: "Cada experiencia compartida es parte de nuestra historia.", // ← reemplazar por la frase institucional
  HERO_IMAGE: "" // opcional: foto de la comunidad, ej. "hero.jpg"

};

/* ---------- 2) CATEGORÍAS ----------
   key: id de la sección · label: título · short: texto del menú
   match: palabras (sin tildes, minúsculas) para reconocer la categoría que llega del Forms */
const CATEGORIES = [
  { key: "actos",        label: "Actos escolares",                                   short: "Actos",         match: ["acto"],
    intro: "Las fechas patrias y celebraciones que nos reunieron como comunidad." },
  { key: "proyectos",    label: "Proyectos institucionales",                         short: "Proyectos",     match: ["proyecto"],
    intro: "Ideas que se construyeron en las aulas y crecieron con toda la escuela." },
  { key: "jornadas",     label: "Jornadas de reflexión",                             short: "Jornadas",      match: ["jornada", "reflexion"],
    intro: "Espacios para pensar, dialogar y aprender juntos." },
  { key: "salidas",      label: "Salidas educativas",                                short: "Salidas",       match: ["salida"],
    intro: "El aprendizaje también ocurre fuera del edificio escolar." },
  { key: "deportivas",   label: "Actividades deportivas, culturales y recreativas",  short: "Deporte y cultura", match: ["deportiv", "cultural", "recreativ"],
    intro: "Movimiento, arte y juego en la vida cotidiana de la escuela." },
  { key: "encuentros",   label: "Participación de encuentros y exposiciones",        short: "Encuentros",    match: ["encuentro", "exposicion"],
    intro: "Cuando la escuela salió a mostrar y compartir su trabajo." }
];

/* ---------- Utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const catOf = raw => CATEGORIES.find(c => c.match.some(m => norm(raw).includes(m)));
const fmtDate = iso => {
  if (!iso) return "";
  const d = new Date(iso + (iso.length === 10 ? "T12:00:00" : ""));
  return isNaN(d) ? "" : d.toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });
};

/* ---------- 3) CARGA DE DATOS ---------- */
async function loadEvents() {
  if (!CONFIG.API_URL) return demoEvents();
  const res = await fetch(CONFIG.API_URL);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const json = await res.json();
  return (json.events || []).map(e => ({ ...e, cat: catOf(e.categoria), fotos: e.fotos || [] }))
    .filter(e => e.cat) // ignora registros sin categoría reconocible
    .sort((a, b) => {
      // Orden cronológico: del más antiguo al más reciente; los registros sin fecha van al final.
      if (!a.fecha && !b.fecha) return 0;
      if (!a.fecha) return 1;
      if (!b.fecha) return -1;
      return a.fecha.localeCompare(b.fecha);
    });
}

function demoEvents() {
  const d = (cat, titulo, grados, fecha, resena) => ({ categoria: cat, titulo, grados, fecha, resena, fotos: [], cat: catOf(cat) });
  return [
    d("Actos escolares", "Acto por el 25 de Mayo", "1° a 7° grado", "2026-05-22", "Ejemplo de reseña. Cuando conectes la planilla, aquí aparecerán los acontecimientos reales cargados desde el formulario."),
    d("Proyectos institucionales", "Huerta escolar", "3° y 4° grado", "2026-04-10", "Ejemplo de reseña de un proyecto institucional."),
    d("Salidas educativas", "Visita al museo", "5° grado", "", "Registro sin fecha: se muestra igual, al final de la lista.")
  ];
}

/* ---------- 4) RENDER ---------- */
function buildSkeleton() {
  // Menú
  $("#navList").innerHTML = `<li><a href="#inicio">Inicio</a></li>` +
    CATEGORIES.map(c => `<li><a href="#${c.key}">${esc(c.short)}</a></li>`).join("");
  // Secciones
  $("#sections").innerHTML = CATEGORIES.map(c => `
    <section class="section" id="${c.key}">
      <header class="section__head"><h2>${esc(c.label)}</h2><p>${esc(c.intro)}</p></header>
      <div class="grid" id="grid-${c.key}">${'<div class="skeleton"></div>'.repeat(3)}</div>
    </section>`).join("");
  $("#heroMotto").textContent = $("#footMotto").textContent = CONFIG.MOTTO;
  if (CONFIG.HERO_IMAGE) $("#heroBg").style.backgroundImage =
    `linear-gradient(180deg,rgba(18,61,64,.55),rgba(18,61,64,.9)),url("${CONFIG.HERO_IMAGE}")`;
}

let EVENTS = [];

function cardHTML(e, i) {
  const foto = e.fotos[0];
  const photo = foto
    ? `<div class="card__photo"><img src="${esc(foto)}" alt="${esc(e.titulo)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'card__photo--empty',innerHTML:'<img src=logo.jpg alt=>'}))"></div>`
    : `<div class="card__photo card__photo--empty"><img src="logo.jpg" alt=""></div>`;
  const count = e.fotos.length > 1 ? `<span class="card__count">${e.fotos.length} fotos</span>` : "";
  const meta = [e.grados, fmtDate(e.fecha)].filter(Boolean).join(" · ");
  return `<button class="card" data-i="${i}" aria-label="Abrir: ${esc(e.titulo || "Acontecimiento")}">
    <div style="position:relative">${photo.replace("</div>", count + "</div>")}</div>
    <div class="card__body">
      <span class="chip">${esc(e.cat.short)}</span>
      <h3>${esc(e.titulo || "Acontecimiento sin título")}</h3>
      ${meta ? `<p class="meta">${esc(meta)}</p>` : ""}
      ${e.resena ? `<p class="excerpt">${esc(e.resena)}</p>` : ""}
    </div></button>`;
}

function emptyHTML() {
  return `<div class="empty">Todavía no hay publicaciones en esta sección. <a href="${CONFIG.FORM_URL}" target="_blank" rel="noopener">Sumá el primer acontecimiento desde el formulario.</a></div>`;
}

function render() {
  const fill = (id, list) => {
    $(id).innerHTML = list.length ? list.map(e => cardHTML(e, EVENTS.indexOf(e))).join("") : emptyHTML();
  };
  // Inicio: los 6 acontecimientos más recientes con fecha, mostrados en orden cronológico
  const dated = EVENTS.filter(e => e.fecha);
  fill("#grid-recientes", dated.length ? dated.slice(-6) : EVENTS.slice(0, 6));
  CATEGORIES.forEach(c => fill("#grid-" + c.key, EVENTS.filter(e => e.cat === c)));
}

/* ---------- 5) MODAL Y GALERÍA ---------- */
const modal = $("#modal");
let cur = { fotos: [], n: 0 };

function openModal(i) {
  const e = EVENTS[i];
  cur = { fotos: e.fotos, n: 0 };
  $("#mCat").textContent = e.cat.label;
  $("#mTitle").textContent = e.titulo || "Acontecimiento sin título";
  $("#mMeta").textContent = [e.grados && "Participan: " + e.grados, fmtDate(e.fecha)].filter(Boolean).join(" · ");
  $("#mText").textContent = e.resena || "";
  $("#mThumbs").innerHTML = e.fotos.length > 1
    ? e.fotos.map((f, k) => `<button data-k="${k}" aria-label="Foto ${k + 1}"><img src="${esc(f)}" alt="" referrerpolicy="no-referrer"></button>`).join("") : "";
  const multi = e.fotos.length > 1;
  $("#mPrev").hidden = $("#mNext").hidden = !multi;
  showPhoto(0);
  modal.showModal();
}

function showPhoto(n) {
  const f = cur.fotos;
  cur.n = (n + f.length) % (f.length || 1);
  const img = $("#mImg");
  img.hidden = !f.length;
  if (f.length) { img.src = f[cur.n]; img.alt = $("#mTitle").textContent + " (foto " + (cur.n + 1) + ")"; img.referrerPolicy = "no-referrer"; }
  document.querySelectorAll("#mThumbs button").forEach((b, k) => b.classList.toggle("on", k === cur.n));
}

document.addEventListener("click", ev => {
  const card = ev.target.closest(".card");
  if (card) openModal(+card.dataset.i);
  const th = ev.target.closest("#mThumbs button");
  if (th) showPhoto(+th.dataset.k);
  if (ev.target === modal) modal.close(); // clic en el fondo
});
$("#mClose").onclick = () => modal.close();
$("#mPrev").onclick = () => showPhoto(cur.n - 1);
$("#mNext").onclick = () => showPhoto(cur.n + 1);
modal.addEventListener("keydown", ev => {
  if (ev.key === "ArrowLeft") showPhoto(cur.n - 1);
  if (ev.key === "ArrowRight") showPhoto(cur.n + 1);
});

/* ---------- Menú móvil y sección activa ---------- */
const toggle = $("#navToggle"), list = $("#navList");
toggle.onclick = () => {
  const open = list.classList.toggle("open");
  toggle.setAttribute("aria-expanded", open);
};
list.addEventListener("click", ev => { if (ev.target.tagName === "A") { list.classList.remove("open"); toggle.setAttribute("aria-expanded", false); } });

function watchSections() {
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) document.querySelectorAll(".nav__list a").forEach(a =>
      a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id));
  }), { rootMargin: "-40% 0px -55% 0px" });
  document.querySelectorAll("section[id]").forEach(s => io.observe(s));
}

/* ---------- Inicio ---------- */
(async function init() {
  buildSkeleton();
  watchSections();
  try {
    EVENTS = await loadEvents();
  } catch (err) {
    console.error(err);
    EVENTS = [];
    $("#grid-recientes").innerHTML = `<div class="empty">No pudimos cargar los acontecimientos. Revisá tu conexión y volvé a intentar en unos minutos.</div>`;
    return;
  }
  render();
})();
