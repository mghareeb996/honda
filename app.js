/* الهوندا — prototype
   البيانات دلوقتي من لقطة الشيت (data.js). لما الباك اند يشتغل،
   بيتغير مصدر القراءة والكتابة في مكان واحد بس: DATASOURCE تحت. */

const STORE_KEY = "honda_queue_v1";
const CACHE_KEY = "honda_cache_v1";

const CONFIG = { mode: HONDA_API.ready ? "live" : "demo" };   // "demo" = بيانات نموذج، "live" = الباك اند بتاع Apps Script
/* في وضع الشيت مفيش أي بيانات نمو في الصفحة — البيانات بتيجي من الشيت بس */
const S = (CONFIG.mode === "live")
  ? { summary: {}, petrol: [], oil: [], maintenance: [], prices: (window.SNAPSHOT || {}).prices || {"80":20.75,"92":22.25,"95":24} }
  : window.SNAPSHOT;
const PRICES = S.prices || {"80":20.75,"92":22.25,"95":24};
/* أسعار البنزين: اللي أكدتها إنت على الموبايل بتغلب على الافتراضي */
(function(){ try { const o = JSON.parse(localStorage.getItem("honda_prices_v1") || "null"); if (o) ["80","92","95"].forEach(k => { if (Number(o[k]) > 0) PRICES[k] = Number(o[k]); }); } catch (e) {} })();
function pendingPrices(){
  try {
    const m = (new URLSearchParams(location.search).get("np") || "").split(",").map(x => x.split(":"));
    const o = {}; m.forEach(([k, v]) => { if (["80","92","95"].includes(k) && Number(v) > 0 && Number(v) < 200) o[k] = Number(v); });
    return Object.keys(o).length ? o : null;
  } catch (e) { return null; }
}
function pricesAlert(){
  const np = pendingPrices();
  const changed = np && Object.keys(np).some(k => Math.abs((PRICES[k] || 0) - np[k]) > 0.001);
  return changed ? `<div class="card alert"><h2>${ic("fuel")} سعر البنزين اتغيّر</h2>
      <p class="hint">${Object.keys(np).map(k => `بنزين ${k}: ${fmt(PRICES[k], 2)} ← <b>${fmt(np[k], 2)}</b> ج`).join(" · ")}<br>من صفحة وزارة البترول. اتأكد وبعدين اضغط تطبيق.</p>
      <div class="row2"><button class="btn" id="np-apply">تطبيق الأسعار</button><button class="btn ghost" id="np-skip">تجاهل</button></div></div>` : "";
}
function pricesCard(){
  return `<div class="card"><h2>${ic("fuel")} أسعار البنزين اللي التطبيق بيحسب بيها</h2>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px">${["80","92","95"].map(k => `<div class="field"><label>بنزين ${k}</label><input type="number" inputmode="decimal" step="0.25" data-price="${k}" value="${PRICES[k] ?? ""}"></div>`).join("")}</div>
      <p class="hint">بتتبعت لك إشعار لما السعر يتغيّر على موقع الوزارة، وإنت اللي بتأكد. الأسعار دي بتحسب اللترات بس، مش بتتكتب في الشيت.</p></div>`;
}
function wirePrices(){
  const save = o => { try { localStorage.setItem("honda_prices_v1", JSON.stringify(o)); } catch (e) {} };
  const cur = () => ({ "80": PRICES["80"], "92": PRICES["92"], "95": PRICES["95"] });
  const ap = $("#np-apply"), sk = $("#np-skip");
  const clean = () => { history.replaceState(null, "", location.pathname); render(); };
  if (ap) ap.onclick = () => { const np = pendingPrices(); const o = Object.assign(cur(), np); Object.assign(PRICES, o); save(o); toast("الأسعار اتحدّثت ✅"); clean(); };
  if (sk) sk.onclick = clean;
  document.querySelectorAll("[data-price]").forEach(el => el.onchange = () => {
    const v = Number(el.value); if (!(v > 0)) return;
    PRICES[el.dataset.price] = v; save(cur()); toast("اتحفظ");
  });
}
const FUELS = ["92", "95", "80"];
const VAPID_PUBLIC = "BIk7hE6Jz6ToyN6kOA1wI3D22vAd0ybnWAuwbz5cUwKJcMyZkduXdPMYDvpCkW7l9ZrLPPfBXztDQ3o8Tsd8giQ";
function fuelOptions(selected){
  return FUELS.map(f => {
    const p = PRICES[f];
    const label = p ? `${f} — ${fmt(p, 2)} ج/لتر` : f;
    return `<option value="${f}" ${String(selected) === f ? "selected" : ""}>${label}</option>`;
  }).join("");
}
const state = { tab: "add", seg: "petrol", logSeg: "petrol", openMonths: {}, queue: loadQueue() };
/* ⚠️ مفتاح الكود: false = التطبيق بيفتح من غير كود (وضع التجربة بس)
   لازم ترجع true قبل ما التطبيق يتوصل بالشيت الحقيقي */
const REQUIRE_CODE = false;
let unlocked = (CONFIG.mode !== "live") || !REQUIRE_CODE;
const APP_VER = "v37";
/* بيانات تجريبية: لحد ما الشيت الحقيقي يتوصل. بتتحط "تجريبي" على كل تنبيه. غيّرها false وقت التوصيل الحقيقي. */
const TEST_DATA = true;
/* آخر قراءة ناجحة: بنحفظها على الموبايل عشان الحالة والسجل ميفضلوش فاضيين
   لو النت أو الشيت اتأخر */
let lastGoodAt = null;
let syncFresh = false;
window.addEventListener("error", e => {
  if (window.__errShown) return;
  window.__errShown = 1;
  try { toast("خطأ في التطبيق: " + ((e && e.message) || "") + " (" + APP_VER + ")", true); } catch (_) {}
});

/* ---------- helpers ---------- */
const $ = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => [...root.querySelectorAll(sel)];
const num = n => (n === null || n === undefined || n === "" || isNaN(n)) ? null : Number(n);
const fmt = (n, d=0) => n === null ? "—" : Number(n).toLocaleString("en-US", {minimumFractionDigits:d, maximumFractionDigits:d});
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };

const AR_MONTHS = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
/* الشيت بيخزن "24-11-2026 -Tuesday" */
function parseSheetDate(v){
  if (!v) return null;
  const m = String(v).match(/(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (m) return new Date(+m[3], +m[2]-1, +m[1]);
  const d = new Date(v); return isNaN(d) ? null : d;
}
function shortDate(v){
  const d = parseSheetDate(v); if (!d) return v || "—";
  return `${d.getDate()} ${AR_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function loadQueue(){ try { return JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); } catch(e){ return []; } }
function saveQueue(){ try { localStorage.setItem(STORE_KEY, JSON.stringify(state.queue)); } catch(e){} }
function applyData(d){
  Object.assign(S, {
    summary: d.summary || S.summary, petrol: d.petrol || [], oil: d.oil || [],
    maintenance: d.maintenance || [], prices: d.prices || S.prices
  });
}
function saveCache(d){
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      at: new Date().toISOString(), summary: d.summary || {}, petrol: d.petrol || [],
      oil: d.oil || [], maintenance: d.maintenance || [], prices: d.prices || {}
    }));
  } catch(e) {}
}
function loadCache(){ try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch(e){ return null; } }
function hhmm(d){ return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; }

function lastPetrol(){
  const list = [...S.petrol].filter(p => p.odo);
  return list.length ? list[list.length-1] : null;
}
/* العداد الحالي = أعلى قراءة مسجلة في البنزين أو الزيت (اللي أكبر) */
function currentOdo(){
  const cands = [];
  if (S.summary && typeof S.summary.odo === "number") cands.push(S.summary.odo);
  [...S.petrol, ...S.oil].forEach(r => { if (r && typeof r.odo === "number" && r.odo > 0) cands.push(r.odo); });
  return cands.length ? Math.max(...cands) : null;
}
/* أقل عدد كيلوات مسموح في أي سطر جديد = أعلى قراءة مسجلة (بنزين أو زيت) */
function minOdo(){
  const c = currentOdo();
  return (c && c > 0) ? Math.round(c) : null;
}
/* ---------- تكلفة الكيلو شهريًا ---------- */
function monthBuckets(){
  const map = {};
  (S.petrol || []).forEach(p => {
    const d = parseSheetDate(p.date);
    if (!d) return;
    const key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    if (!map[key]) map[key] = { key: key, m: d.getMonth(), y: d.getFullYear(), spend: 0, km: 0, litres: 0, n: 0 };
    map[key].spend += p.amount || 0;
    map[key].km += p.km || 0;
    map[key].litres += p.litres || 0;
    map[key].n++;
  });
  return Object.values(map).sort((a, b) => (a.key < b.key ? -1 : 1));
}

function costPerKmCard(){
  const buckets = monthBuckets().filter(b => b.km > 0);
  if (buckets.length < 2) return "";
  const rows = buckets.slice(-6);
  const max = Math.max(...rows.map(b => b.spend / b.km));
  const last = rows[rows.length - 1], prev = rows[rows.length - 2];
  const cLast = last.spend / last.km, cPrev = prev.spend / prev.km;
  const diff = cPrev ? ((cLast - cPrev) / cPrev) * 100 : 0;
  const up = diff > 0;
  const body = rows.map(b => {
    const c = b.spend / b.km;
    const w = Math.max(6, Math.round((c / max) * 100));
    return `<div class="mline">
      <span class="mlabel">${AR_MONTHS[b.m]} ${String(b.y).slice(2)}</span>
      <span class="mbar"><i style="width:${w}%"></i></span>
      <span class="mval">${fmt(c, 2)} ج/كم</span>
      <span class="mkm">${fmt(b.km)} كم</span>
    </div>`;
  }).join("");
  return `<div class="card">
    <h2>${ic("chart")} تكلفة الكيلو شهريًا</h2>
    ${body}
    <p class="hint">${up ? "▲" : "▼"} ${Math.abs(diff).toFixed(1)}% عن ${AR_MONTHS[prev.m]} — ${fmt(cLast, 2)} ج/كم الشهر ده مقابل ${fmt(cPrev, 2)} ج/كم.</p>
  </div>`;
}

/* ---------- الوضع النهاري/الليلي ---------- */
function themeNow(){ return localStorage.getItem("honda_theme") || "dark"; }
function applyTheme(){
  const t = themeNow();
  document.documentElement.setAttribute("data-theme", t);
  const m = document.getElementById("theme-color-meta");
  if (m) m.setAttribute("content", t === "light" ? "#f4f6fb" : "#0b1220");
}
function toggleTheme(){
  localStorage.setItem("honda_theme", themeNow() === "light" ? "dark" : "light");
  applyTheme();
  toast(themeNow() === "light" ? "الوضع النهاري" : "الوضع الليلي");
}
applyTheme();

/* ---------- إشعارات (Web Push) ---------- */
function pushSupported(){
  return ("serviceWorker" in navigator) && ("PushManager" in window) && ("Notification" in window);
}
function isStandalone(){
  return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
}
function pushButtonLabel(){
  if (!pushSupported()) return "الإشعارات مش مدعومة";
  if (Notification.permission === "granted" && localStorage.getItem("honda_push_on") === "1") return "الإشعارات مفعّلة — اقفلها";
  return "فعّل الإشعارات";
}
function pushSupportText(){
  if (!pushSupported()) return "المتصفح ده مش بيدعم الإشعارات. على الآيفون لازم iOS 16.4 أو أحدث، والتطبيق على الشاشة الرئيسية.";
  if (!isStandalone()) return "عشان الإشعارات تشتغل على الآيفون: Share ← Add to Home Screen، وبعدين افتح التطبيق من الأيقونة وفعّلها من هنا.";
  if (Notification.permission === "denied") return "الإشعارات مرفوضة من إعدادات الآيفون — Settings ← Notifications ← الهوندا ← Allow.";
  if (Notification.permission === "granted" && localStorage.getItem("honda_push_on") === "1") return "مفعّلة ✓ — هتوصلك تنبيهات الزيت والفلتر والتفويلة.";
  return "هنبعتلك تنبيه لما الزيت أو الفلتر يقرب، ولما تعدي مدة التفويلة.";
}
function b64ToU8(b64){
  const pad = "=".repeat((4 - b64.length % 4) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
async function pushSubscribe(){
  if (!pushSupported()) { toast("الإشعارات مش مدعومة على المتصفح ده", true); return; }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") { toast("لازم توافق على الإشعارات", true); render(); return; }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(VAPID_PUBLIC) });
  await HONDA_API.append({ kind: "push-sub", sub: sub.toJSON(), ua: navigator.userAgent });
  localStorage.setItem("honda_push_on", "1");
  toast("الإشعارات اتفعّلت ✅");
  render();
}
async function pushUnsubscribe(){
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
  } catch (_) {}
  localStorage.removeItem("honda_push_on");
  toast("الإشعارات اتقفلت");
  render();
}

function minOdoExcludingLast(){
  const rows = S.petrol.slice(0, -1).map(p => Number(p.odo)).filter(n => n > 0);
  const oils = (S.oil || []).map(o => Number(o.odo)).filter(n => n > 0);
  const all = rows.concat(oils);
  return all.length ? Math.round(Math.max(...all)) : null;
}
function odoLowMessage(){
  const m = minOdo();
  return m ? "العداد أقل من آخر قراءة مسجلة (" + fmt(m) + " كم) — اكتب قراءة العداد الصح" : "العداد أقل من آخر قراءة مسجلة";
}
function odoTooLow(odo){
  const m = minOdo();
  if (!m || !odo || Number(odo) >= m) return false;
  const msg = odoLowMessage();
  showErr(msg); toast(msg, true);
  return true;
}

function monthSpend(now = new Date()){
  return S.petrol.reduce((sum, p) => {
    const d = parseSheetDate(p.date);
    if (d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) return sum + (p.amount || 0);
    return sum;
  }, 0);
}

let toastTimer;
function toast(msg, bad=false){
  const el = $("#toast");
  el.textContent = msg;
  el.className = "toast show" + (bad ? " bad" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = "toast"; }, 2600);
}


/* ---------- icons (svg, عشان متعتمدش على إيموجي في أي جهاز) ---------- */
const ICONS = {
  chart:  '<path d="M4 20V6M4 20h16"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12" y="9" width="3" height="9" rx="1"/><rect x="17" y="5" width="3" height="13" rx="1"/>',
  bell:   '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  fuel:   '<path d="M4 21V5a2 2 0 0 1 2-2h4.5a2 2 0 0 1 2 2v16"/><path d="M3 21h11"/><path d="M12.5 9.5h2.2a2 2 0 0 1 2 2V17a1.6 1.6 0 0 0 3.2 0v-6.2L18 8.6"/><path d="M6.5 6.8h3.5v3.4H6.5z"/>',
  oil:    '<path d="M12 3.2s6.2 6.4 6.2 10.4A6.2 6.2 0 0 1 5.8 13.6C5.8 9.6 12 3.2 12 3.2z"/>',
  wrench: '<path d="M15.2 3.5a4.5 4.5 0 0 0-4.1 6.3L3.6 17.3a1.8 1.8 0 0 0 2.6 2.6l7.5-7.5a4.5 4.5 0 0 0 5.6-6.2l-2.6 2.6-2.4-2.4 2.6-2.6a4.5 4.5 0 0 0-1.7-.3z"/>',
  money:  '<rect x="2.5" y="6" width="19" height="12" rx="2.2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  calendar:'<rect x="3.2" y="5" width="17.6" height="16" rx="2.2"/><path d="M3.2 10h17.6M8 3v4M16 3v4"/>'
};
const ic = (name, cls='') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;

/* ---------- قراءة حية من الشيت ---------- */
let lastReadError = null;
function readErrorText(e){
  const code = (e && e.code) || "";
  if (code === "unauthorized") return "الكود مش مظبوط — جرّب تاني.";
  if (code === "timeout") return "الشيت ماردّش — اتأكد من النت وجرّب تاني.";
  if (code === "network") return "مفيش اتصال بالشيت — اتأكد من النت وجرّب تاني.";
  if (code === "aborted") return "الطلب اتقطع قبل ما يوصل (الآيفون قطع الاتصال) — جرّب تاني.";
  if (code === "no api") return "رابط الشيت مش متظبط في التطبيق.";
  return "الشيت رد بخطأ: " + ((e && e.message) || code || "غير معروف");
}
/* بيكتب سبب الفشل مع كل طريقة اتصال جربها: jsonp / fetch */
function errDetail(e){
  const code = (e && e.code) || "";
  const parts = (e && e.parts) ? e.parts.filter(Boolean) : [];
  const all = parts.length ? parts : (code ? [code] : []);
  return all.length ? " · " + all.join(" + ") : "";
}
async function loadLive(quiet=false){
  if (!HONDA_API.ready) return false;
  if (REQUIRE_CODE && !HONDA_API.hasCode) return false;
  try {
    const d = await HONDA_API.read();
    applyData(d);
    reconcileQueue();
    saveCache(d);
    lastGoodAt = d.server_time ? new Date(d.server_time) : new Date();
    if (isNaN(lastGoodAt.getTime())) lastGoodAt = new Date();
    syncFresh = true;
    unlocked = true;
    setConnBanner("live");
    setSyncLine(d.server_time);
    render();
    if (!quiet) toast("اتقرأ من الشيت");
    return true;
  } catch (e) {
    lastReadError = e || new Error("unknown");
    const msg = readErrorText(e);
    if (CONFIG.mode === "live" && REQUIRE_CODE && !unlocked) { codeGate(msg, (e && e.code) || ""); return false; }
    syncFresh = false;
    setConnBanner(lastGoodAt ? "cache" : "down");
    setSyncLine();
    toast(msg, true);
    return false;
  }
}

/* لو السطر اللي كان "مش متأكد" بان في الشيت، بنشيله من الانتظار من غير ما نزعجه */
function rowExistsIn(q){
  const list = q.kind === "petrol" ? S.petrol : q.kind === "oil" ? S.oil : S.maintenance;
  return (list || []).some(r => {
    if (Number(r.amount) !== Number(q.amount)) return false;
    if (q.odo && r.odo && Number(r.odo) !== Number(q.odo)) return false;
    const a = parseSheetDate(r.date), b = parseSheetDate(q.date);
    return (a && b) ? a.getTime() === b.getTime() : true;
  });
}
function reconcileQueue(){
  if (!state.queue || !state.queue.length) return;
  const before = state.queue.length;
  state.queue = state.queue.filter(q => !rowExistsIn(q));
  if (state.queue.length !== before) saveQueue();
}

/* شريط الحالة اللي تحت الهيدر: متوصل / آخر نسخة محفوظة / مش متوصل */
function setConnBanner(kind){
  const b = document.querySelector(".demo-banner");
  if (!b) return;
  b.classList.toggle("live", kind === "live");
  if (kind === "live") b.textContent = "متوصل بالشيت — أي إدخال بيتكتب على طول";
  else if (kind === "cache") b.textContent = "مفيش اتصال بالشيت دلوقتي — بيعرض آخر قراءة محفوظة" + (lastGoodAt ? " (" + hhmm(lastGoodAt) + ")" : "");
  else b.textContent = "مش قادر أوصل للشيت — دوس تحديث وجرّب تاني";
}

/* ---------- أول مرة: كود التطبيق ---------- */
function codeGate(msg, detail){
  const bn = document.querySelector(".demo-banner");
  if (bn) bn.style.display = "none";
  $("#view").innerHTML = `
    <div class="card" style="margin-top:18px">
      <h2>كود التطبيق</h2>
      <p class="hint" id="gate-msg">${msg || "ده الكود اللي بيحمي شيتك — أرقام بس، وبيتخزن على الموبايل بس. أول مرة بتختاره إنت (٤ أرقام على الأقل) وبعد كده بتكتبه زي ما هو."}</p>
      <p class="hint" style="opacity:.75"><b>إصدار التطبيق: ${APP_VER}</b>${detail ? " · " + detail : ""}</p>
      <div class="field"><label>الكود</label><input type="password" id="code-in" inputmode="numeric" pattern="[0-9]*" maxlength="12" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></div>
      <button class="btn primary" id="code-save">دخول</button>
      <p class="hint" id="gate-busy" style="display:none;margin-top:8px">بنتأكد من الكود… استنى ثانية</p>
      <button class="btn ghost" id="code-reset" style="margin-top:8px;width:100%">امسح الكود المحفوظ وجرّب من جديد</button>
    </div>`;
  let busy = false;
  const fail = (msg, detail) => {
    busy = false;
    if (detail === "unauthorized") HONDA_API.setCode("");   // الكود غلط بس هو اللي يتمسح
    codeGate(msg, detail);
  };
  const go = async () => {
    if (busy) return;
    const v = $("#code-in").value.trim();
    if (!/^[0-9]{4,}$/.test(v)) return toast("الكود أرقام بس، ٤ أرقام على الأقل", true);
    busy = true;
    const btn = $("#code-save");
    if (btn) { btn.disabled = true; btn.textContent = "بيفتح…"; }
    const busyLine = $("#gate-busy"); if (busyLine) busyLine.style.display = "";
    try {
      HONDA_API.setCode(v);
      lastReadError = null;
      const ok = await loadLive(true);
      if (!ok) {
        const code = (lastReadError && lastReadError.code) || "";
        fail(readErrorText(lastReadError), code);
        return;
      }
      const b = document.querySelector(".demo-banner");
      if (b) b.style.display = "";
      unlocked = true;
      state.tab = "add"; state.seg = "petrol"; state.logSeg = "petrol";
      render();
      if (document.querySelector("#code-in")) { location.reload(); return; }
      toast("تمام، التطبيق متوصل بالشيت");
    } catch (err) {
      fail("حصل خطأ غير متوقع — جرّب تاني.", (err && err.message) || "exception");
    }
  };
  $("#code-save").onclick = go;
  $("#code-in").onkeydown = e => { if (e.key === "Enter") go(); };
  const reset = $("#code-reset");
  if (reset) reset.onclick = () => { HONDA_API.setCode(""); lastReadError = null; codeGate(); };
}

/* ---------- submit: بيبعت للباك اند لو شغال، وإلا بيحفظ في الانتظار ---------- */
/* ---------- إرسال ---------- */
function queueEntry(entry, state_){
  state.queue.push({ ...entry, at: new Date().toISOString(), qstate: state_ || "queued" });
  saveQueue();
}

/* بعد الكتابة: بنقرا الشيت تاني عشان الأرقام تتحدّث */
async function refreshAfterWrite(){
  try { await withTimeout(loadLive(true), 22000, "timeout"); return true; }
  catch (e) { return false; }
}

/* لو الشيت مش بيبعت رد (فورم مخفي)، بنتأكد بالقراءة إن السطر وصل فعلاً
   true = اتأكدنا إنه موجود · false = الشيت اتقرا ومفيش سطر · null = مش عارفين */
async function confirmWritten(entry){
  for (let i = 0; i < 3; i++){
    /* الشيت بياخد لحظة لحد ما يكتب السطر — بنستنى قبل أول قراءة وبين المحاولات */
    await new Promise(r => setTimeout(r, i === 0 ? 2500 : 4000));
    try {
      const d = await withTimeout(HONDA_API.read(), 16000, "timeout");
      const list = entry.kind === "petrol" ? (d.petrol || [])
                 : entry.kind === "oil" ? (d.oil || []) : (d.maintenance || []);
      const hit = list.some(r => {
        if (Number(r.amount) !== Number(entry.amount)) return false;
        if (entry.odo && r.odo && Number(r.odo) !== Number(entry.odo)) return false;
        const a = parseSheetDate(r.date), b = parseSheetDate(entry.date);
        if (a && b) return a.getTime() === b.getTime();
        return true;
      });
      if (hit){
        applyData(d); saveCache(d);
        lastGoodAt = new Date(); syncFresh = true;
        setConnBanner("live"); setSyncLine(); render();
        return true;
      }
      if (i === 2) return false;      // اتقرا ٣ مرات والسطر مش موجود
    } catch (e) {
      if (i === 2) return null;
    }
  }
  return null;
}

/* "sent" = الشيت أكّد · "unconfirmed" = الشيت اتقرا والسطر مش موجود
   "queued" = مش عارفين، متخزنة على الموبايل */
async function submit(entry){
  if (CONFIG.mode === "live" && HONDA_API.ready) {
    let r = null;
    try {
      r = await withTimeout(HONDA_API.append(entry), 30000, "timeout");
    } catch (e) {
      if (e && e.code === "odo_low") {
        const msg = odoLowMessage();
        showErr(msg + " · الشيت رفض السطر");
        return "rejected";
      }
      queueEntry(entry, "queued");
      const msg = "الإضافة اتخزنت على الموبايل — مش مرفوعة للشيت";
      showErr(msg + " · " + ((e && e.code) || (e && e.message) || "fail"), true);
      return "queued";
    }
    if (r && r.via === "fetch") { await refreshAfterWrite(); return "sent"; }
    /* سقف زمني للتأكيد — الزر ميفضلش معلّق أبدًا */
    const ok = await withTimeout(confirmWritten(entry), 22000, "timeout").catch(() => null);
    if (ok === true) { await refreshAfterWrite(); return "sent"; }
    if (ok === false) {
      queueEntry(entry, "unconfirmed");
      showErr("اتبعتت للشيت بس لسه مارجعش تأكيد — استنى ثانية ودوس تحديث، أو \"تحقق من الشيت\" في السجل قبل ما تبعت تاني");
      return "unconfirmed";
    }
    queueEntry(entry, "unconfirmed");
    showErr("الشيت بطيء ومش راضي يتقرا — التفويلة محفوظة على الموبايل. دوس تحديث وشوف لو ظهرت في السجل");
    return "unconfirmed";
  }
  queueEntry(entry, "queued");
  return "queued";
}

/* زر الحفظ: بيتقفل وبيبان عليه إنه بيبعت، وبيترجع حالته في الآخر */
async function saveFlow(btn, entries){
  const orig = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "بيبعت… بستنى تأكيد الشيت"; }
  showErr("");
  try {
    const out = [];
    for (const e of entries) out.push(await submit(e));
    return out;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = orig || "حفظ"; }
  }
}

/* تحقق من سطر متخزن على الموبايل (مش متأكد إنه وصل) */
async function verifyQueued(i){
  const q = state.queue[i];
  if (!q) return;
  toast("بتأكد من الشيت…");
  const ok = await confirmWritten(q);
  if (ok === true){
    state.queue.splice(i, 1); saveQueue();
    toast("كانت اتكتبت في الشيت ✅");
    render();
  } else if (ok === false){
    toast("لسه مش في الشيت — دوس ابعت تاني", true);
    showErr("السطر ده مش موجود في الشيت — تقدر تبعته تاني من تاب الإضافة");
  } else {
    toast("الشيت مش راضي يتقرا — جرّب تحديث", true);
  }
}

/* ---------- shell ---------- */
function setSyncLine(serverTime){
  if (CONFIG.mode === "live" && REQUIRE_CODE && !unlocked) {
    $("#sync-line").firstChild.textContent = "بيانات الشيت · ";
    $("#sync-time").textContent = "مقفول — اكتب الكود";
    return;
  }
  let now = serverTime ? new Date(serverTime) : (lastGoodAt || new Date());
  if (isNaN(now.getTime())) now = new Date();
  const t = hhmm(now);
  $("#sync-time").textContent = (syncFresh ? "آخر قراءة " : "آخر قراءة محفوظة ") + t;
  $("#sync-line").firstChild.textContent = CONFIG.mode === "live" ? "بيانات الشيت · " : "بيانات نموذج · ";
}

function renderTabs(){
  $$("#tabbar .tab").forEach(b => b.classList.toggle("active", b.dataset.tab === state.tab));
}

function render(){
  renderTabs();
  if (CONFIG.mode === "live" && REQUIRE_CODE && !unlocked) { codeGate(); return; }
  if (state.tab === "add") renderAdd();
  if (state.tab === "status") renderStatus();
  if (state.tab === "log") renderLog();
  try { window.scrollTo({top:0}); } catch(e) {}
}

/* ---------- tab 1: add ---------- */
const SEGS = [
  {id:"petrol", label: ic("fuel") + " بنزين"},
  {id:"oil",    label: ic("oil") + " زيت وفلتر"},
  {id:"maint",  label: ic("wrench") + " صيانة"}
];
const USAGE = ["بدون تكييف","ميكس","تكييف","سفر"];
const CATS = ["فرامل","بنزين و وقود","دركسيون","كهربا و إضاءة","عفشة و جنوط","ردياتير و تبريد","طوارئ","رخص و أوراق"];

function renderAdd(){
  const seg = SEGS.map(s => `<button data-seg="${s.id}" class="${state.seg===s.id?"on":""}">${s.label}</button>`).join("");
  let body = "";
  if (state.seg === "petrol") body = petrolForm();
  if (state.seg === "oil") body = oilForm();
  if (state.seg === "maint") body = maintForm();
  $("#view").innerHTML = `<div class="seg">${seg}</div>${body}`;

  $$("#view .seg button").forEach(b => b.onclick = () => { state.seg = b.dataset.seg; render(); });

  if (state.seg === "petrol") wirePetrol();
  if (state.seg === "oil") wireOil();
  if (state.seg === "maint") wireMaint();
}

function petrolForm(){
  const last = lastPetrol();
  return `
  <div class="card">
    <h2>${ic("fuel")} تفويلة جديدة <span class="muted small">— بتتكتب في تاب Petrol</span></h2>

    <div class="field">
      <label>التاريخ</label>
      <input type="date" id="f-date" dir="ltr" style="text-align:start" value="${todayISO()}">
    </div>

    <div class="row2">
      <div class="field">
        <label>المبلغ (جنيه) <span class="calc-badge" id="f-amount-badge"></span></label>
        <input type="number" id="f-amount" inputmode="decimal" placeholder="600">
      </div>
      <div class="field">
        <label>نوع البنزين</label>
        <select id="f-fuel">${fuelOptions("92")}</select>
      </div>
    </div>

    <div class="field">
      <label>اللترات <span class="calc-badge" id="f-litres-badge"></span> <span class="muted small" id="f-litres-label"></span></label>
      <input type="number" id="f-litres" inputmode="decimal" placeholder="20">
    </div>
    <p class="hint" id="f-two-way-hint">اكتب اللي إنت عارفه — المبلغ أو اللترات — والتاني بيتحسب لوحده بسعر النوع المختار.</p>

    <div class="field">
      <label>عدد الكيلوات (العداد)</label>
      <input type="number" id="f-odo" inputmode="numeric" min="${minOdo() || ""}" placeholder="${currentOdo() ? Math.round(currentOdo()) : (last ? Math.round(last.odo) : "")}">
      <div class="hint" id="odo-hint">${last ? `آخر عداد مسجل: ${fmt(last.odo)} — ${shortDate(last.date)}` : ""}</div>
    </div>

    <div class="row2">
      <div class="field">
        <label>فل تانك؟</label>
        <select id="f-full"><option>نعم</option><option>لا</option></select>
      </div>
      <div class="field">
        <label>الاستخدام</label>
        <select id="f-usage">${USAGE.map((u,i)=>`<option ${i===0?"selected":""}>${u}</option>`).join("")}</select>
      </div>
    </div>

    <div class="preview" id="preview">
      <div class="pl-title">قبل الحفظ — الحساب زي صيغ الشيت</div>
      <div class="pgrid">
        <div class="pitem"><span class="muted">اللترات</span><b id="p-litres">—</b></div>
        <div class="pitem"><span class="muted">سعر اللتر</span><b id="p-price">—</b></div>
        <div class="pitem"><span class="muted">مشوار التفويلة</span><b id="p-km">—</b></div>
        <div class="pitem"><span class="muted">كم/لتر</span><b id="p-kmpl">—</b></div>
        <div class="pitem"><span class="muted">لتر/100 كم</span><b id="p-l100">—</b></div>
        <div class="pitem"><span class="muted">تكلفة الكيلو</span><b id="p-cpk">—</b></div>
      </div>
    </div>

    <button class="btn" id="save-btn">حفظ التفويلة</button>
    <p class="hint" style="text-align:center;margin-top:10px">اللترات و كم/لتر في الشيت بتتحسب بصيغتك، التطبيق بيبعت الأرقام اللي بتكتبها بس</p>
  </div>`;
}

function wirePetrol(){
  const last = lastPetrol();
  const els = {amount:$("#f-amount"), litres:$("#f-litres"), fuel:$("#f-fuel"), odo:$("#f-odo"), date:$("#f-date"), full:$("#f-full"), usage:$("#f-usage")};
  let mode = "amount";   /* إيه اللي هو كاتبه: المبلغ ولا اللترات */
  const upd = () => {
    const amount = num(els.amount.value), price = PRICES[els.fuel.value] || 0;
    const odo = num(els.odo.value);
    const litres = (mode === "litres" ? num(els.litres.value) : null) || (amount && price ? amount / price : null);
    const km = (odo && last && last.odo) ? odo - last.odo : null;
    $("#p-price").textContent = price ? `${fmt(price,2)} ج` : "—";
    const ll = $("#f-litres-label");
    if (ll) ll.textContent = price ? `سعر اللتر ${fmt(price,2)} ج — ${els.fuel.value}` : "";
    const ab = $("#f-amount-badge"), lb = $("#f-litres-badge");
    if (ab) ab.textContent = mode === "litres" ? "محسوب" : "إنت كاتبه";
    if (lb) lb.textContent = mode === "amount" ? "محسوب" : "إنت كاتبه";
    $("#p-litres").textContent = litres ? `${fmt(litres,2)} لتر` : "—";
    $("#p-km").textContent = km !== null ? `${fmt(km)} كم` : "—";
    $("#p-kmpl").textContent = (km !== null && litres) ? `${fmt(km/litres,2)}` : "—";
    $("#p-l100").textContent = (km !== null && litres && km > 0) ? `${fmt(litres/km*100,2)}` : "—";
    $("#p-cpk").textContent = (km !== null && km > 0 && amount) ? `${fmt(amount/km,2)} ج` : "—";
    const hint = $("#odo-hint");
    const mn = minOdo();
    if (odo && mn && odo < mn) { hint.className = "hint warn"; hint.textContent = `العداد أقل من آخر قراءة مسجلة (${fmt(mn)} كم) — مش هيتحفظ`; }
    else if (last) { hint.className = "hint"; hint.textContent = `آخر عداد مسجل: ${fmt(last.odo)} — ${shortDate(last.date)}` + (mn ? ` · أقل قراءة مسموحة: ${fmt(mn)} كم` : ""); }
  };
  /* الخانتين شغالين في الاتجاهين: اللي بيكتبه هو الأصل، والتاني بيتحسب بسعر النوع */
  const sync = (from) => {
    const price = PRICES[els.fuel.value] || 0;
    if (price) {
      if (from === "amount") {
        const a = num(els.amount.value);
        els.litres.value = a > 0 ? String(Math.round(a / price * 100) / 100) : "";
      } else {
        const l = num(els.litres.value);
        els.amount.value = l > 0 ? String(Math.round(l * price * 100) / 100) : "";
      }
    }
    upd();
  };
  els.amount.addEventListener("input", () => { mode = "amount"; sync("amount"); });
  els.litres.addEventListener("input", () => { mode = "litres"; sync("litres"); });
  els.fuel.addEventListener("change", () => sync(mode));
  els.odo.addEventListener("input", upd);
  upd();

  $("#save-btn").onclick = async () => {
    const amount = num(els.amount.value), odo = num(els.odo.value);
    if (!amount || amount <= 0) return toast("اكتب المبلغ الأول", true);
    if (!odo || odo <= 0) return toast("اكتب قراءة العداد", true);
    if (odoTooLow(odo)) return;
    const out = await saveFlow($("#save-btn"), [{kind:"petrol", date:els.date.value, amount, fuel:els.fuel.value, odo,
      full:els.full.value, usage:els.usage.value}]);
    const r = out[0];
    if (r === "sent") { toast("اتسجلت في الشيت ✅"); renderAdd(); }
    else if (r === "rejected") { /* الرسالة ظاهرة في الشريط الأحمر */ }
    else if (r === "queued") toast("اتخزنت على الموبايل — مش مرفوعة للشيت", true);
    else toast("اتبعتت للشيت — لسه بيتأكد، بص على السجل", true);
  };
}

function oilForm(){
  const lastOil = [...S.oil].reverse().find(o => o.odo);
  return `
  <div class="card">
    <h2>${ic("oil")} زيت وفلتر <span class="muted small">— بتتكتب في تاب Oil and Filter</span></h2>
    <div class="field"><label>التاريخ</label><input type="date" id="f-date" dir="ltr" style="text-align:start" value="${todayISO()}"></div>
    <div class="row2">
      <div class="field"><label>الصيانة</label><input type="text" id="f-item" placeholder="زيت كاسترول ماجنتيك"></div>
      <div class="field"><label>المبلغ (جنيه)</label><input type="number" id="f-amount" inputmode="decimal" placeholder="1400"></div>
    </div>
    <div class="field">
      <label>عدد الكيلوات عند التغيير</label>
      <input type="number" id="f-odo" inputmode="numeric" min="${minOdo() || ""}" placeholder="${lastOil ? Math.round(lastOil.odo) : ""}">
      <div class="hint">${lastOil ? `آخر تغيير: ${fmt(lastOil.odo)} — ${shortDate(lastOil.date)}` : ""}${minOdo() ? ` · أقل قراءة مسموحة: ${fmt(minOdo())} كم` : ""}</div>
    </div>
    <div class="field">
      <label>تحب تضيفهم إزاي؟</label>
      <select id="f-split">
        <option value="one">سطر واحد باللي كتبته</option>
        <option value="two">زيت + فلتر كسطرين منفصلين (زي شغلك)</option>
      </select>
      <div class="hint">لو اخترت سطرين، هيسألك على مبلغ الفلتر لوحده</div>
    </div>
    <div class="field" id="filter-wrap" style="display:none">
      <label>مبلغ الفلتر</label><input type="number" id="f-filter-amount" inputmode="decimal" placeholder="250">
    </div>
    <button class="btn" id="save-btn">حفظ</button>
  </div>`;
}

function wireOil(){
  const split = $("#f-split"), wrap = $("#filter-wrap");
  split.onchange = () => { wrap.style.display = split.value === "two" ? "block" : "none"; };
  $("#save-btn").onclick = async () => {
    const amount = num($("#f-amount").value), odo = num($("#f-odo").value), item = $("#f-item").value.trim();
    if (!item) return toast("اكتب نوع الصيانة", true);
    if (!amount) return toast("اكتب المبلغ", true);
    if (!odo) return toast("اكتب قراءة العداد", true);
    if (odoTooLow(odo)) return;
    const rows = [{item, amount}];
    if (split.value === "two"){
      const fa = num($("#f-filter-amount").value);
      if (!fa) return toast("اكتب مبلغ الفلتر", true);
      rows[0].item = item.startsWith("زيت") ? item : "زيت " + item;
      rows.push({item:"فلتر زيت", amount:fa});
    }
    const out = await saveFlow($("#save-btn"), rows.map(r => ({kind:"oil", date:$("#f-date").value, item:r.item, amount:r.amount, odo})));
    const sent = out.every(x => x === "sent");
    if (sent) { toast(rows.length === 2 ? "اتسجلوا سطرين في الشيت ✅" : "اتسجلت في الشيت ✅"); renderAdd(); }
    else if (out.some(x => x === "rejected")) { /* الرسالة ظاهرة في الشريط الأحمر */ }
    else if (out.some(x => x === "queued")) toast("في سطور اتخزنت على الموبايل — مش مرفوعة للشيت", true);
    else toast("اتبعتت للشيت — لسه بيتأكد، بص على السجل", true);
  };
}

const QUICK_MAINT = [
  { label: "تيل فرامل", item: "تغيير تيل فرامل", cat: "فرامل" },
  { label: "بطارية", item: "بطارية جديدة", cat: "كهربا و إضاءة" },
  { label: "ضبط زوايا", item: "ضبط زوايا", cat: "عفشة و جنوط" },
  { label: "مياه ردياتير", item: "مياه ردياتير", cat: "ردياتير و تبريد" },
  { label: "زيت باور", item: "زيت باور", cat: "دركسيون" },
  { label: "رخصة", item: "تجديد رخصة", cat: "رخص و أوراق" }
];

function maintForm(){
  return `
  <div class="card">
    <h2>${ic("wrench")} صيانة أو قطعة غيار <span class="muted small">— بتتكتب في تاب Maintenance</span></h2>
    <div class="quick-row">${QUICK_MAINT.map((q, i) => `<button type="button" class="chip-btn" data-q="${i}">${q.label}</button>`).join("")}</div>
    <div class="field"><label>التاريخ</label><input type="date" id="f-date" dir="ltr" style="text-align:start" value="${todayISO()}"></div>
    <div class="field"><label>الصيانة / القطعة</label><input type="text" id="f-item" placeholder="تغيير زيت فرامل"></div>
    <div class="row2">
      <div class="field"><label>الفئة</label><select id="f-cat">${CATS.map(c=>`<option>${c}</option>`).join("")}</select></div>
      <div class="field"><label>المبلغ (جنيه)</label><input type="number" id="f-amount" inputmode="decimal" placeholder="350"></div>
    </div>
    <div class="field"><label>عدد الكيلوات (اختياري)</label><input type="number" id="f-odo" inputmode="numeric" placeholder="290181"></div>
    <div class="field"><label>ملاحظات</label><textarea id="f-notes" placeholder="اسم الورشة، الضمان…"></textarea></div>
    <button class="btn" id="save-btn">حفظ</button>
  </div>`;
}

function wireMaint(){
  document.querySelectorAll("[data-q]").forEach(b => b.onclick = () => {
    const q = QUICK_MAINT[Number(b.dataset.q)];
    if (!q) return;
    $("#f-item").value = q.item;
    $("#f-cat").value = q.cat;
    $("#f-item").focus();
    toast("جاهزة — زوّد المبلغ بس");
  });

  $("#save-btn").onclick = async () => {
    const item = $("#f-item").value.trim(), amount = num($("#f-amount").value);
    if (!item) return toast("اكتب الصيانة", true);
    if (!amount) return toast("اكتب المبلغ", true);
    const mOdo = num($("#f-odo").value);
    if (mOdo && odoTooLow(mOdo)) return;
    const out = await saveFlow($("#save-btn"), [{kind:"maint", date:$("#f-date").value, item, cat:$("#f-cat").value,
      amount, odo:num($("#f-odo").value), notes:$("#f-notes").value.trim()}]);
    const r = out[0];
    if (r === "sent") { toast("اتسجلت في الشيت ✅"); renderAdd(); }
    else if (r === "queued") toast("اتخزنت على الموبايل — مش مرفوعة للشيت", true);
    else toast("اتبعتت للشيت — لسه بيتأكد، بص على السجل", true);
  };
}

/* ---------- tab 2: status ---------- */
function renderStatus(){
  if (CONFIG.mode === "live" && !S.petrol.length && !S.oil.length && !S.maintenance.length){
    $("#view").innerHTML = `<div class="card" style="margin-top:18px">
      <h2>مفيش بيانات من الشيت</h2>
      <p class="hint">التطبيق متوصل بالشيت بس لسه مقراش حاجة. اضغط تحديث.</p>
      <button class="btn primary" id="empty-refresh">تحديث</button></div>`;
    $("#empty-refresh").onclick = () => loadLive();
    return;
  }
  const sum = S.summary, last = lastPetrol();
  const odo = currentOdo() ?? (last && last.odo);
  const nextOil = sum.next_oil;
  const kmLeft = (nextOil != null && odo != null) ? (nextOil - odo) : sum.km_left;
  const interval = 4000;
  const left = Math.max(0, Math.min(interval, kmLeft ?? interval));
  const pct = Math.round(left / interval * 100);
  const oilSoon = kmLeft !== null && kmLeft !== undefined && kmLeft <= 500;
  const spend = monthSpend();
  const chart = kmplChart();
  const since = daysSinceLastFill();

  $("#view").innerHTML = `
    ${kmLeft !== null && kmLeft !== undefined && kmLeft <= 1000 ? `<div class="card alert ${kmLeft <= 0 ? "due" : ""}">
      <h2>${ic("oil")} ${kmLeft <= 0 ? "الزيت مستحق التغيير" : "الزيت قرّب"}</h2>
      <p class="hint">${kmLeft <= 0
        ? `العداد عدّى ميعاد تغيير الزيت بـ ${fmt(Math.abs(kmLeft))} كم — غيّره في أقرب وقت.`
        : `فاضل ${fmt(kmLeft)} كم على تغيير الزيت (الجاي عند ${fmt(nextOil)} كم).`}</p>
    </div>` : ""}

    ${pricesAlert()}
    ${window.HONDA_SVC ? HONDA_SVC.alerts(S, odo) : ""}

    ${since !== null && since >= remindDays() ? `<div class="card alert">
      <h2>${ic("calendar")} بقالك ${since} يوم من غير تفويلة</h2>
      <p class="hint">آخر تفويلة كانت ${shortDate(last && last.date)} — لو فوّلت، سجّلها من تاب إضافة.</p>
    </div>` : ""}

    <div class="kpis">
      <div class="kpi accent">
        <div class="k-label">العداد دلوقتي</div>
        <div class="k-val">${fmt(odo)}<span>كم</span></div>
      </div>
      <div class="kpi ${oilSoon ? "warn" : ""}">
        <div class="k-label">باقي على تغيير الزيت</div>
        <div class="k-val">${fmt(kmLeft)}<span>كم</span></div>
      </div>
      <div class="kpi">
        <div class="k-label">مصروف البنزين الشهر ده</div>
        <div class="k-val">${fmt(spend)}<span>ج</span></div>
      </div>
      <div class="kpi">
        <div class="k-label">متوسط الاستهلاك</div>
        <div class="k-val">${fmt(sum.avg_kmpl,2)}<span>كم/لتر</span></div>
      </div>
    </div>

    <div class="card">
      <h2>${ic("oil")} الزيت</h2>
      <div class="bar ${oilSoon ? "warn" : ""}"><i style="width:${pct}%"></i></div>
      <div class="oilrow"><span>آخر تغيير عند ${fmt(nextOil - interval)}</span><span>الجاي عند ${fmt(nextOil)}</span></div>
      <p class="hint">${oilSoon ? `فاضل ${fmt(kmLeft)} كم — جهّز تغيير الزيت.` : `فاضل ${fmt(kmLeft)} كم.`}</p>
    </div>

    ${window.HONDA_SVC ? HONDA_SVC.card(S, odo) : ""}

    ${pricesCard()}

    ${chart ? `<div class="card">
      <h2>${ic("fuel")} كم/لتر — آخر ${chart.count} تفويلة</h2>
      ${chart.svg}
      <div class="oilrow"><span>أقل ${fmt(chart.min,2)}</span><span>أعلى ${fmt(chart.max,2)}</span></div>
    </div>` : ""}

    <div class="card">
      <h2>${ic("money")} الإجماليات</h2>
      <div class="pgrid">
        <div class="pitem"><span class="muted">بنزين</span><b>${fmt(sum.fuel_spend)} ج</b></div>
        <div class="pitem"><span class="muted">زيت وفلتر</span><b>${fmt(sum.oil_total)} ج</b></div>
        <div class="pitem"><span class="muted">صيانة</span><b>${fmt(sum.maint_total)} ج</b></div>
        <div class="pitem"><span class="muted">الإجمالي</span><b>${fmt(sum.grand_total)} ج</b></div>
      </div>
    </div>

    ${costPerKmCard()}

    <div class="card">
      <h2>${ic("money")} نسخة احتياطية</h2>
      <p class="hint">بتطلع كل السجل (بنزين، زيت وفلتر، صيانة) من آخر قراءة للشيت.</p>
      <div class="row2">
        <button class="btn ghost" id="exp-xlsx">Excel</button>
        <button class="btn ghost" id="exp-pdf">PDF</button>
      </div>
      <p class="hint">PDF: بيتعمل جوه التطبيق، وبعدين اضغط "حفظ / مشاركة" واختار Save to Files.</p>
    </div>

    <div class="card">
      <h2>${ic("bell")} الإشعارات</h2>
      <p class="hint" id="push-state">${pushSupportText()}</p>
      <button class="btn ghost" id="push-btn">${pushButtonLabel()}</button>
    </div>

    ${last ? `<div class="card">
      <h2>${ic("fuel")} تعديل آخر تفويلة</h2>
      <div class="row2">
        <div class="field"><label>المبلغ (جنيه)</label><input type="number" id="e-amount" inputmode="decimal" value="${last.amount ?? ""}"></div>
        <div class="field"><label>العداد</label><input type="number" id="e-odo" inputmode="numeric" value="${last.odo ?? ""}"></div>
      </div>
      <div class="row2">
        <div class="field"><label>نوع البنزين</label><select id="e-fuel">${fuelOptions(last.fuel)}</select></div>
        <div class="field"><label>الاستخدام</label><select id="e-usage">${USAGE.map(u => `<option ${last.usage === u ? "selected" : ""}>${u}</option>`).join("")}</select></div>
      </div>
      <button class="btn" id="e-save">احفظ التعديل</button>
      <p class="hint">بيتعدل سطر ${shortDate(last.date)} بس، والخلايا اللي إنت كتبتها فقط — الصيغ والألوان مش بتتلمس.</p>
    </div>` : ""}

    <div class="card">
      <h2>${ic("calendar")} تذكير التفويلة</h2>
      <p class="hint">نبّهني لو عدّى على آخر تفويلة</p>
      <select id="remind-days">
        ${[5, 7, 10, 14].map(n => `<option value="${n}" ${remindDays() === n ? "selected" : ""}>${n} أيام</option>`).join("")}
      </select>
    </div>

    <p class="hint" style="text-align:center;margin-bottom:16px">كل الأرقام دي محسوبة في الشيت نفسه</p>`;

  if (TEST_DATA) document.querySelectorAll(".card.alert h2").forEach(h => { if (!h.dataset.t) { h.dataset.t = "1"; h.insertAdjacentText("afterbegin", "تجريبي · "); } });
  wirePrices();
  if (window.HONDA_SVC) HONDA_SVC.wire(S, odo, () => render());

  const sel = $("#remind-days");
  if (sel) sel.onchange = () => { setRemindDays(Number(sel.value)); render(); };

  const xb = $("#exp-xlsx"), pb = $("#exp-pdf");
  if (xb) xb.onclick = async () => { try { const r = await HONDA_EXPORT.xlsx(S); if (r !== "cancelled") toast("ملف Excel جاهز ✅"); } catch (e) { toast("مش قادر أطلع Excel", true); } };
  if (pb) pb.onclick = () => { const r = HONDA_EXPORT.pdf(S); if (r === "ready") toast("PDF جاهز"); };

  const pushBtn = $("#push-btn");
  if (pushBtn) pushBtn.onclick = async () => {
    pushBtn.disabled = true;
    try {
      if (Notification.permission === "granted" && localStorage.getItem("honda_push_on") === "1") await pushUnsubscribe();
      else await pushSubscribe();
    } catch (e) {
      showErr("مش قادر أفعّل الإشعارات" + (e && e.message ? " · " + e.message : ""), true);
      toast("مش قادر أفعّل الإشعارات", true);
    } finally { pushBtn.disabled = false; }
  };

  const eSave = $("#e-save");
  if (eSave) eSave.onclick = async () => {
    const amount = num($("#e-amount").value), odo = num($("#e-odo").value);
    if (!amount || amount <= 0) return toast("اكتب المبلغ", true);
    if (!odo || odo <= 0) return toast("اكتب قراءة العداد", true);
    const mn = minOdoExcludingLast();
    if (mn && odo < mn) { const m = "العداد أقل من القراءة اللي قبلها (" + fmt(mn) + " كم)"; showErr(m); toast(m, true); return; }
    const orig = eSave.textContent;
    eSave.disabled = true; eSave.textContent = "بيحفظ…";
    showErr("");
    try {
      const r = await withTimeout(HONDA_API.append({ kind: "petrol-edit", amount, odo,
        fuel: $("#e-fuel").value, usage: $("#e-usage").value, full: last.full || "نعم" }), 30000, "timeout");
      toast("اتعدلت في الشيت ✅");
      await loadLive(true);
    } catch (e) {
      if (e && e.code === "odo_low") { const m = odoLowMessage(); showErr(m + " · الشيت رفض التعديل"); toast(m, true); }
      else { showErr("مش قادر أعدّل دلوقتي — جرّب تاني" + (e && e.code ? " · " + e.code : ""), true); toast("مش قادر أعدّل", true); }
    } finally {
      eSave.disabled = false; eSave.textContent = orig || "احفظ التعديل";
    }
  };
}

/* ---------- تذكيرات + رسم بياني ---------- */
const REMIND_KEY = "honda_remind_days";
function remindDays(){ const v = Number(localStorage.getItem(REMIND_KEY)); return v >= 1 ? v : 7; }
function setRemindDays(n){ try { localStorage.setItem(REMIND_KEY, String(n)); } catch (e) {} }

function daysSinceLastFill(){
  const list = [...S.petrol].filter(p => parseSheetDate(p.date));
  if (!list.length) return null;
  const d = parseSheetDate(list[list.length - 1].date);
  const today = new Date(); today.setHours(0, 0, 0, 0); d.setHours(0, 0, 0, 0);
  const days = Math.round((today - d) / 86400000);
  return days >= 0 ? days : null;
}

/* رسم بسيط لكم/لتر لآخر التفويلات — SVG جوه الصفحة، من غير أي مكتبة */
function kmplChart(){
  const rows = S.petrol.filter(p => p && Number(p.kmpl) > 0).slice(-8);
  if (rows.length < 2) return null;
  const w = 300, h = 96, pad = 6;
  const vals = rows.map(r => Number(r.kmpl));
  const max = Math.max(...vals), min = Math.min(...vals);
  const span = (max - min) || 1;
  const step = (w - pad * 2) / (vals.length - 1);
  const y = v => h - pad - ((v - min) / span) * (h - pad * 2);
  const pts = vals.map((v, i) => `${(pad + i * step).toFixed(1)},${y(v).toFixed(1)}`);
  const bars = vals.map((v, i) => {
    const x = pad + i * step;
    return `<rect x="${(x - 7).toFixed(1)}" y="${y(v).toFixed(1)}" width="14" height="${Math.max(2, h - pad - y(v)).toFixed(1)}" rx="3" fill="#1d4ed8" opacity=".55"/>`;
  }).join("");
  const svg = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none" style="display:block">
    ${bars}
    <polyline points="${pts.join(" ")}" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${vals.map((v, i) => `<circle cx="${(pad + i * step).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3" fill="#93c5fd"/>`).join("")}
  </svg>`;
  return { svg, count: vals.length, min, max };
}

/* ---------- tab 3: log (مجموعة بالشهور، الشهر الحالي مفتوح) ---------- */
const MONTH_KEY = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
function monthLabel(key){
  if (key === "none") return "بدون تاريخ";
  const [y, m] = key.split("-");
  return `${AR_MONTHS[Number(m)-1]} ${y}`;
}
function groupByMonth(list){
  const groups = new Map();
  list.forEach(r => {
    const d = parseSheetDate(r.date);
    const key = d ? MONTH_KEY(d) : "none";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  });
  return [...groups.entries()].sort((a, b) => {
    if (a[0] === "none") return 1;
    if (b[0] === "none") return -1;
    return b[0].localeCompare(a[0]);          // الأحدث الأول
  });
}
function renderLog(){
  const queued = state.queue.slice().reverse();
  const segs = [["petrol","بنزين","تفويلة"],["oil","زيت وفلتر","بند"],["maint","صيانة","بند"]];
  const seg = state.logSeg;
  const unit = (segs.find(x => x[0] === seg) || ["","","بند"])[2];
  const source = seg === "petrol" ? S.petrol : seg === "oil" ? S.oil : S.maintenance;
  const rowHtml = r => {
    if (seg === "petrol") return `
      <div class="entry">
        <div class="entry-top"><span class="entry-date">${shortDate(r.date)}</span><span class="entry-amt">${fmt(r.amount)} ج</span></div>
        <div class="entry-meta">
          <span class="chip">${fmt(r.litres,2)} لتر</span>
          <span class="chip">${r.fuel}</span>
          <span class="chip">${fmt(r.odo)} كم</span>
          ${r.km ? `<span class="chip">${fmt(r.km)} كم مشوار</span>` : ""}
          ${r.kmpl ? `<span class="chip good">${fmt(r.kmpl,2)} كم/لتر</span>` : ""}
          <span class="chip">${r.usage || ""}</span>
        </div>
      </div>`;
    if (seg === "oil") return `
      <div class="entry">
        <div class="entry-top"><span class="entry-date">${shortDate(r.date)}</span><span class="entry-amt">${fmt(r.amount)} ج</span></div>
        <div class="entry-meta"><span class="chip">${r.item}</span><span class="chip">${fmt(r.odo)} كم</span>
        ${r.next_km ? `<span class="chip">الجاي عند ${fmt(r.next_km)}</span>` : ""}</div>
      </div>`;
    return `
      <div class="entry">
        <div class="entry-top"><span class="entry-date">${shortDate(r.date)}</span><span class="entry-amt">${fmt(r.amount)} ج</span></div>
        <div class="entry-meta"><span class="chip">${r.cat}</span><span class="chip" style="max-width:100%">${r.item}</span></div>
      </div>`;
  };
  const curKey = MONTH_KEY(new Date());
  const isOpen = key => {
    const id = seg + ":" + key;
    return state.openMonths[id] !== undefined ? state.openMonths[id] : key === curKey;
  };
  const groups = groupByMonth([...(source || [])].reverse());
  const groupsHtml = groups.map(([key, rows]) => {
    const total = rows.reduce((t, r) => t + (Number(r.amount) || 0), 0);
    const open = isOpen(key);
    return `<div class="mgroup${open ? " open" : ""}">
      <button class="mhead" data-mk="${key}">
        <span class="chev">▸</span>
        <span class="mname">${monthLabel(key)}</span>
        <span class="mmeta">${rows.length} ${unit} · ${fmt(total)} ج</span>
      </button>
      <div class="mlist">${rows.map(rowHtml).join("")}</div>
    </div>`;
  }).join("");
  const queuedHtml = queued.length ? `<div class="section-title">في الانتظار (من التطبيق)</div>
    ${queued.map((q, qi) => `<div class="entry"><div class="entry-top">
      <span class="entry-date">${q.item || (q.kind === "petrol" ? "تفويلة" : "")} · ${shortDate(q.date)}</span>
      <span class="entry-amt">${fmt(q.amount)} ج</span></div>
      <div class="entry-meta"><span class="chip demo">${q.qstate === "unconfirmed" ? "اتبعتت — لسه بيتأكد" : "مش مرفوعة للشيت"}</span>
      ${q.odo ? `<span class="chip">${fmt(q.odo)} كم</span>` : ""}
      <button class="chip" data-qi="${qi}" style="cursor:pointer">تحقق من الشيت</button></div></div>`).join("")}` : "";

  $("#view").innerHTML = `
    <div class="seg">${segs.map(([id, label]) => `<button data-log="${id}" class="${state.logSeg===id?"on":""}">${label}</button>`).join("")}</div>
    ${queuedHtml}
    <div class="section-title">من الشيت</div>
    ${groupsHtml || `<div class="list"><p class="muted small">مفيش سجلات</p></div>`}`;
  $$("#view .seg button").forEach(b => b.onclick = () => { state.logSeg = b.dataset.log; render(); });
  $$("#view [data-qi]").forEach(b => b.onclick = () => verifyQueued(+b.dataset.qi));
  $$("#view .mhead").forEach(b => b.onclick = () => {
    const open = b.parentElement.classList.toggle("open");
    state.openMonths[seg + ":" + b.dataset.mk] = open;
  });
}

/* ---------- boot ---------- */
$("#tabbar").addEventListener("click", e => {
  const b = e.target.closest(".tab"); if (!b) return;
  state.tab = b.dataset.tab; render();
});
/* لو فيه نسخة أحدث: بنوري شريط ونسيبه هو يدوس — مش بنعمل ريلود لوحدنا
   (الريلود التلقائي على نت ضعيف بيطلّع "Failed to reload") */
function reloadIfNewer(){
  return withTimeout(fetch("version.json?bypass=1&t=" + Date.now(), { cache: "no-store" }).then(r => r.json()), 5000)
    .then(j => {
      if (!j || !j.build || j.build === APP_VER) return false;
      showUpdateBar(j.build);
      return true;
    })
    .catch(() => false);
}
function showUpdateBar(build){
  const bar = document.getElementById("update-bar");
  if (!bar || bar.style.display === "block") return;
  bar.innerHTML = "";
  const span = document.createElement("span");
  span.textContent = "فيه نسخة أحدث (" + build + ") — ";
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = "حدّث التطبيق";
  b.style.cssText = "background:#f8d98a;color:#3b2f0b;border:0;border-radius:8px;font:inherit;font-size:11.5px;padding:3px 10px;cursor:pointer";
  b.onclick = () => { if (navigator.onLine === false) { toast("مفيش نت — جرّب بعد ما النت يرجع", true); return; } location.reload(); };
  bar.appendChild(span); bar.appendChild(b);
  bar.style.display = "block";
}
const themeBtn = $("#theme-btn");
if (themeBtn) themeBtn.onclick = toggleTheme;

$("#refresh-btn").onclick = async () => {
  const btn = $("#refresh-btn");
  if (btn && btn.classList.contains("spin")) return;
  if (btn) btn.classList.add("spin");
  showErr("");
  toast("بيقرأ من الشيت…");
  /* الشيت أحيانًا بياخد وقته (خصوصًا على نت الموبايل) — بنطمنه إننا لسه بنستنى */
  const slow = setTimeout(() => { toast("الشيت بطيء… بستنى لحد ٣٠ ثانية"); }, 7000);
  try {
    if (CONFIG.mode === "live") {
      let ok = false;
      try {
        ok = await withTimeout(loadLive(), 30000, "timeout");
      } catch (e) {
        lastReadError = e;
        ok = false;
      }
      if (!ok) {
        const code = (lastReadError && lastReadError.code) || "";
        const msg = readErrorText(lastReadError);
        toast(msg, true);
        showErr(msg + errDetail(lastReadError) + (lastGoodAt ? " · باعرض آخر نسخة محفوظة (" + hhmm(lastGoodAt) + ")" : ""), true);
      } else {
        showErr("");
      }
      reloadIfNewer();               // مش بنستناها — لو فيه نسخة أحدث بيعمل ريلود لوحده
      return;
    }
    setSyncLine();
    render();
    toast("اتحدّث");
  } catch (e) {
    const msg = "مش قادر أحدّث — جرّب تاني";
    toast(msg, true);
    showErr(msg + " · " + ((e && e.message) || "exception"));
  } finally {
    clearTimeout(slow);
    if (btn) btn.classList.remove("spin");
  }
};
/* أي عملية شبكة ليها سقف زمني — مفيش انتظار لانهائي */
function withTimeout(promise, ms, code){
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(Object.assign(new Error(code || "timeout"), { code: code || "timeout" })), ms);
    Promise.resolve(promise).then(
      v => { clearTimeout(t); resolve(v); },
      e => { clearTimeout(t); reject(e); }
    );
  });
}
function showErr(msg, diag){
  const el = document.getElementById("err-banner");
  if (!el) return;
  if (!msg) { el.style.display = "none"; el.innerHTML = ""; return; }
  /* زرار "تشخيص" بيظهر بس لما تكون مشكلة اتصال — مش في كل رسالة */
  el.innerHTML = '<span class="eb-txt"></span><span class="eb-btns">' +
    (diag ? '<button type="button" id="eb-diag">تشخيص</button>' : '') +
    '<button type="button" id="eb-close">×</button></span>';
  el.querySelector(".eb-txt").textContent = APP_VER + " · " + msg;
  el.style.display = "flex";
  el.querySelector("#eb-close").onclick = () => showErr("");
  const d = el.querySelector("#eb-diag");
  if (d) d.onclick = () => { el.querySelector(".eb-txt").textContent = APP_VER + " · بجرب الاتصال…"; diagnose(); };
}
/* بيجرب التلات طرق وبيوري نتيجة كل واحدة */
async function diagnose(){
  const out = [];
  try { await withTimeout(HONDA_API._jsonpRead(), 12000); out.push("jsonp ok"); }
  catch (e) { out.push("jsonp " + ((e && e.code) || "fail")); }
  try { const r = await withTimeout(fetch(HONDA_API._readUrl("read"), { cache: "no-store" }), 12000); const j = await r.json(); out.push("fetch " + (j && j.ok ? "ok" : (j && j.error) || "bad")); }
  catch (e) { out.push("fetch " + ((e && e.code) || (e && e.name) || "fail")); }
  try { await withTimeout(HONDA_API._iframePost({ kind: "ping" }), 9000); out.push("post ok"); }
  catch (e) { out.push("post " + ((e && e.code) || "fail")); }
  const el = document.getElementById("err-banner");
  if (el) { const t = el.querySelector(".eb-txt"); if (t) t.textContent = APP_VER + " · " + out.join(" · "); }
}

/* لو الصفحة اللي شغالة قديمة، نقوله بصراحة */
(function checkBuild(){
  try {
    withTimeout(fetch("version.json?bypass=1&t=" + Date.now(), { cache: "no-store" }).then(r => r.json()), 4000)
      .then(j => { if (j && j.build && j.build !== APP_VER) showUpdateBar(j.build); })
      .catch(() => {});
  } catch (_) {}
})();

const [hashTab, hashSeg] = (location.hash || "").replace("#", "").split("/");
if (["add","status","log"].includes(hashTab)) state.tab = hashTab;
if (["petrol","oil","maint"].includes(hashSeg)) state.seg = hashSeg;
if (CONFIG.mode === "live") {
  /* بنعرض آخر قراءة محفوظة على طول — الحالة والسجل ميفضلوش فاضيين لو النت بطيء */
  const cached = loadCache();
  if (cached) {
    applyData(cached);
    const t = cached.at ? new Date(cached.at) : null;
    lastGoodAt = (t && !isNaN(t.getTime())) ? t : null;
    syncFresh = false;
  }
  setConnBanner(cached ? "cache" : "live");
  setSyncLine();
  render();
  if (!REQUIRE_CODE) {
    unlocked = true;
    loadLive(true).then(ok => { if (!ok) { setConnBanner(lastGoodAt ? "cache" : "down"); setSyncLine(); } });
  }
  else if (HONDA_API.hasCode) { loadLive(true); }
  else codeGate();
} else {
  setSyncLine();
  render();
}
