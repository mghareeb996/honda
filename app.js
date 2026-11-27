/* الهوندا — prototype
   البيانات دلوقتي من لقطة الشيت (data.js). لما الباك اند يشتغل،
   بيتغير مصدر القراءة والكتابة في مكان واحد بس: DATASOURCE تحت. */

const STORE_KEY = "honda_queue_v1";

const CONFIG = { mode: HONDA_API.ready ? "live" : "demo" };   // "demo" = بيانات نموذج، "live" = الباك اند بتاع Apps Script
/* في وضع الشيت مفيش أي بيانات نمو في الصفحة — البيانات بتيجي من الشيت بس */
const S = (CONFIG.mode === "live")
  ? { summary: {}, petrol: [], oil: [], maintenance: [], prices: (window.SNAPSHOT || {}).prices || {"80":20.75,"92":22.25,"95":24} }
  : window.SNAPSHOT;
const PRICES = S.prices || {"80":20.75,"92":22.25,"95":24};
const state = { tab: "add", seg: "petrol", logSeg: "petrol", openMonths: {}, queue: loadQueue() };
/* ⚠️ مفتاح الكود: false = التطبيق بيفتح من غير كود (وضع التجربة بس)
   لازم ترجع true قبل ما التطبيق يتوصل بالشيت الحقيقي */
const REQUIRE_CODE = false;
let unlocked = (CONFIG.mode !== "live") || !REQUIRE_CODE;
const APP_VER = "v13";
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
function saveQueue(){ localStorage.setItem(STORE_KEY, JSON.stringify(state.queue)); }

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
  if (code === "no api") return "رابط الشيت مش متظبط في التطبيق.";
  return "الشيت رد بخطأ: " + ((e && e.message) || code || "غير معروف");
}
async function loadLive(quiet=false){
  if (!HONDA_API.ready) return false;
  if (REQUIRE_CODE && !HONDA_API.hasCode) return false;
  try {
    const d = await HONDA_API.read();
    Object.assign(S, {
      summary: d.summary || S.summary, petrol: d.petrol || [], oil: d.oil || [],
      maintenance: d.maintenance || [], prices: d.prices || S.prices
    });
    unlocked = true;
    setSyncLine(d.server_time);
    render();
    if (!quiet) toast("اتقرأ من الشيت");
    return true;
  } catch (e) {
    lastReadError = e || new Error("unknown");
    const msg = readErrorText(e);
    if (CONFIG.mode === "live" && REQUIRE_CODE && !unlocked) { codeGate(msg, (e && e.code) || ""); return false; }
    toast(msg, true);
    return false;
  }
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
async function submit(entry){
  if (CONFIG.mode === "live" && HONDA_API.ready) {
    try {
      await HONDA_API.append(entry);
      await loadLive(true);
      return "sent";
    }
    catch (e) {
      state.queue.push({ ...entry, at: new Date().toISOString() });
      saveQueue();
      showErr("الإضافة اتخزنت على الموبايل بس — مش مرفوعة للشيت · " + ((e && e.code) || (e && e.message) || "fail"));
      return "queued";
    }
  }
  state.queue.push({ ...entry, at: new Date().toISOString() });
  saveQueue();
  return "queued";
}

/* ---------- shell ---------- */
function setSyncLine(serverTime){
  if (CONFIG.mode === "live" && REQUIRE_CODE && !unlocked) {
    $("#sync-line").firstChild.textContent = "بيانات الشيت · ";
    $("#sync-time").textContent = "مقفول — اكتب الكود";
    return;
  }
  let now = serverTime ? new Date(serverTime) : new Date();
  if (isNaN(now.getTime())) now = new Date();
  const t = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
  $("#sync-time").textContent = `آخر قراءة ${t}`;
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
        <label>المبلغ (جنيه)</label>
        <input type="number" id="f-amount" inputmode="decimal" placeholder="600">
      </div>
      <div class="field">
        <label>نوع البنزين</label>
        <select id="f-fuel">
          <option value="92" selected>92</option>
          <option value="95">95</option>
          <option value="80">80</option>
        </select>
      </div>
    </div>

    <div class="field">
      <label>عدد الكيلوات (العداد)</label>
      <input type="number" id="f-odo" inputmode="numeric" placeholder="${currentOdo() ? Math.round(currentOdo()) : (last ? Math.round(last.odo) : "")}">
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
  const els = {amount:$("#f-amount"), fuel:$("#f-fuel"), odo:$("#f-odo"), date:$("#f-date"), full:$("#f-full"), usage:$("#f-usage")};
  const upd = () => {
    const amount = num(els.amount.value), price = PRICES[els.fuel.value] || 0;
    const odo = num(els.odo.value);
    const litres = amount && price ? amount / price : null;
    const km = (odo && last && last.odo) ? odo - last.odo : null;
    $("#p-price").textContent = price ? `${fmt(price,2)} ج` : "—";
    $("#p-litres").textContent = litres ? `${fmt(litres,2)} لتر` : "—";
    $("#p-km").textContent = km !== null ? `${fmt(km)} كم` : "—";
    $("#p-kmpl").textContent = (km !== null && litres) ? `${fmt(km/litres,2)}` : "—";
    $("#p-l100").textContent = (km !== null && litres && km > 0) ? `${fmt(litres/km*100,2)}` : "—";
    $("#p-cpk").textContent = (km !== null && km > 0 && amount) ? `${fmt(amount/km,2)} ج` : "—";
    const hint = $("#odo-hint");
    if (odo && last && odo < last.odo) { hint.className = "hint warn"; hint.textContent = `العداد أقل من آخر قراءة (${fmt(last.odo)})`; }
    else if (last) { hint.className = "hint"; hint.textContent = `آخر عداد مسجل: ${fmt(last.odo)} — ${shortDate(last.date)}`; }
  };
  Object.values(els).forEach(e => e.addEventListener("input", upd));
  upd();

  $("#save-btn").onclick = () => {
    const amount = num(els.amount.value), odo = num(els.odo.value);
    if (!amount || amount <= 0) return toast("اكتب المبلغ الأول", true);
    if (!odo || odo <= 0) return toast("اكتب قراءة العداد", true);
    submit({kind:"petrol", date:els.date.value, amount, fuel:els.fuel.value, odo,
      full:els.full.value, usage:els.usage.value}).then(r => {
        toast(r === "sent" ? "اتسجلت في الشيت" : "اتسجلت في المعاينة — لسه مش مرفوعة للشيت");
        renderAdd();
      });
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
      <input type="number" id="f-odo" inputmode="numeric" placeholder="${lastOil ? Math.round(lastOil.odo) : ""}">
      <div class="hint">${lastOil ? `آخر تغيير: ${fmt(lastOil.odo)} — ${shortDate(lastOil.date)}` : ""}</div>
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
  $("#save-btn").onclick = () => {
    const amount = num($("#f-amount").value), odo = num($("#f-odo").value), item = $("#f-item").value.trim();
    if (!item) return toast("اكتب نوع الصيانة", true);
    if (!amount) return toast("اكتب المبلغ", true);
    if (!odo) return toast("اكتب قراءة العداد", true);
    const rows = [{item, amount}];
    if (split.value === "two"){
      const fa = num($("#f-filter-amount").value);
      if (!fa) return toast("اكتب مبلغ الفلتر", true);
      rows[0].item = item.startsWith("زيت") ? item : "زيت " + item;
      rows.push({item:"فلتر زيت", amount:fa});
    }
    Promise.all(rows.map(r => submit({kind:"oil", date:$("#f-date").value, item:r.item, amount:r.amount, odo}))).then(res => {
      const sent = res.every(x => x === "sent");
      toast(sent ? (rows.length === 2 ? "اتسجلوا سطرين في الشيت" : "اتسجلت في الشيت")
                 : (rows.length === 2 ? "اتسجلوا سطرين في المعاينة" : "اتسجلت في المعاينة"));
      renderAdd();
    });
  };
}

function maintForm(){
  return `
  <div class="card">
    <h2>${ic("wrench")} صيانة <span class="muted small">— بتتكتب في تاب Maintenance</span></h2>
    <div class="field"><label>التاريخ</label><input type="date" id="f-date" dir="ltr" style="text-align:start" value="${todayISO()}"></div>
    <div class="field"><label>الصيانة</label><input type="text" id="f-item" placeholder="تغيير زيت فرامل"></div>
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
  $("#save-btn").onclick = () => {
    const item = $("#f-item").value.trim(), amount = num($("#f-amount").value);
    if (!item) return toast("اكتب الصيانة", true);
    if (!amount) return toast("اكتب المبلغ", true);
    submit({kind:"maint", date:$("#f-date").value, item, cat:$("#f-cat").value,
      amount, odo:num($("#f-odo").value), notes:$("#f-notes").value.trim()}).then(r => {
        toast(r === "sent" ? "اتسجلت في الشيت" : "اتسجلت في المعاينة — لسه مش مرفوعة للشيت");
        renderAdd();
      });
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
  const pct = Math.round(left / interval * 100);   // البار بيبين اللي فاضل مش اللي اتصرف
  const oilSoon = kmLeft !== null && kmLeft !== undefined && kmLeft < 500;
  const spend = monthSpend();

  $("#view").innerHTML = `
    <div class="kpis">
      <div class="kpi accent">
        <div class="k-label">العداد دلوقتي</div>
        <div class="k-val">${fmt(odo)}<span>كم</span></div>
      </div>
      <div class="kpi ${oilSoon?"warn":""}">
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
      <div class="bar ${oilSoon?"warn":""}"><i style="width:${pct}%"></i></div>
      <div class="oilrow"><span>آخر تغيير عند ${fmt(nextOil - interval)}</span><span>الجاي عند ${fmt(nextOil)}</span></div>
      <p class="hint">${oilSoon ? `فاضل ${fmt(kmLeft)} كم — الزيت قرّب يخلص، جهز تغيير.` : `فاضل ${fmt(kmLeft)} كم — لسه في وقت قبل تغيير الزيت.`}</p>
    </div>

    <div class="card">
      <h2>${ic("fuel")} آخر تفويلة</h2>
      ${last ? `
        <div class="entry-top"><span class="entry-date">${shortDate(last.date)}</span><span class="entry-amt">${fmt(last.amount)} ج</span></div>
        <div class="entry-meta">
          <span class="chip">${fmt(last.litres,2)} لتر</span>
          <span class="chip">${fmt(last.odo)} كم</span>
          <span class="chip">${fmt(last.km)} كم مشوار</span>
          <span class="chip good">${fmt(last.kmpl,2)} كم/لتر</span>
          <span class="chip">${last.usage}</span>
        </div>` : `<p class="muted small">مفيش تفويلات مسجلة</p>`}
    </div>

    <div class="card">
      <h2>${ic("money")} الإجماليات من الشيت</h2>
      <div class="pgrid">
        <div class="pitem"><span class="muted">بنزين</span><b>${fmt(sum.fuel_spend)} ج</b></div>
        <div class="pitem"><span class="muted">زيت وفلتر</span><b>${fmt(sum.oil_total)} ج</b></div>
        <div class="pitem"><span class="muted">صيانة</span><b>${fmt(sum.maint_total)} ج</b></div>
        <div class="pitem"><span class="muted">الإجمالي</span><b>${fmt(sum.grand_total)} ج</b></div>
        <div class="pitem"><span class="muted">تكلفة الكيلو</span><b>${fmt(sum.cost_per_km,2)} ج</b></div>
        <div class="pitem"><span class="muted">لتر/100 كم</span><b>${fmt(sum.avg_l100,2)}</b></div>
      </div>
    </div>

    ${(S.months && S.months.length) ? `<div class="card">
      <h2>${ic("calendar")} البنزين شهريًا</h2>
      ${S.months.map(m => `<div class="pitem" style="padding:7px 0;border-bottom:1px solid var(--line)">
        <span class="muted">${m.month}</span><b>${fmt(m.fuel)} ج · ${fmt(m.km)} كم · ${fmt(m.kmpl,2)} كم/لتر</b></div>`).join("")}
    </div>` : ""}
    <p class="hint" style="text-align:center;margin-bottom:16px">كل الأرقام دي محسوبة في الشيت نفسه</p>`;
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
    ${queued.map(q => `<div class="entry"><div class="entry-top">
      <span class="entry-date">${q.item || (q.kind === "petrol" ? "تفويلة" : "")} · ${shortDate(q.date)}</span>
      <span class="entry-amt">${fmt(q.amount)} ج</span></div>
      <div class="entry-meta"><span class="chip demo">مش مرفوعة للشيت</span>
      ${q.odo ? `<span class="chip">${fmt(q.odo)} كم</span>` : ""}</div></div>`).join("")}` : "";

  $("#view").innerHTML = `
    <div class="seg">${segs.map(([id, label]) => `<button data-log="${id}" class="${state.logSeg===id?"on":""}">${label}</button>`).join("")}</div>
    ${queuedHtml}
    <div class="section-title">من الشيت</div>
    ${groupsHtml || `<div class="list"><p class="muted small">مفيش سجلات</p></div>`}`;
  $$("#view .seg button").forEach(b => b.onclick = () => { state.logSeg = b.dataset.log; render(); });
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
function reloadIfNewer(){
  return withTimeout(fetch("version.json?bypass=1&t=" + Date.now(), { cache: "no-store" }).then(r => r.json()), 4000)
    .then(j => {
      if (j && j.build && j.build !== APP_VER) { location.reload(); return true; }
      return false;
    })
    .catch(() => false);
}
$("#refresh-btn").onclick = async () => {
  const btn = $("#refresh-btn");
  if (btn && btn.classList.contains("spin")) return;
  if (btn) btn.classList.add("spin");
  showErr("");
  toast("بيقرأ من الشيت…");
  try {
    if (CONFIG.mode === "live") {
      let ok = false;
      try {
        ok = await withTimeout(loadLive(), 14000, "timeout");
      } catch (e) {
        lastReadError = e;
        ok = false;
      }
      if (!ok) {
        const code = (lastReadError && lastReadError.code) || "";
        const msg = readErrorText(lastReadError);
        toast(msg, true);
        showErr(msg + (code ? " · " + code : ""));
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
function showErr(msg){
  const el = document.getElementById("err-banner");
  if (!el) return;
  if (!msg) { el.style.display = "none"; el.innerHTML = ""; return; }
  el.innerHTML = '<span class="eb-txt"></span>' +
    '<button type="button" id="eb-diag">تشخيص</button>' +
    '<button type="button" id="eb-close">×</button>';
  el.querySelector(".eb-txt").textContent = APP_VER + " · " + msg;
  el.style.display = "flex";
  el.querySelector("#eb-close").onclick = () => showErr("");
  el.querySelector("#eb-diag").onclick = () => { el.querySelector(".eb-txt").textContent = APP_VER + " · بجرب الاتصال…"; diagnose(); };
}
/* بيجرب التلات طرق وبيوري نتيجة كل واحدة */
async function diagnose(){
  const out = [];
  try { await withTimeout(HONDA_API._jsonpRead(), 9000); out.push("jsonp ok"); }
  catch (e) { out.push("jsonp " + ((e && e.code) || "fail")); }
  try { const r = await withTimeout(fetch(HONDA_API._readUrl("read"), { cache: "no-store" }), 9000); const j = await r.json(); out.push("fetch " + (j && j.ok ? "ok" : (j && j.error) || "bad")); }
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
      .then(j => {
        if (!j || !j.build || j.build === APP_VER) return;
        const bar = document.getElementById("update-bar");
        if (!bar) return;
        bar.textContent = "فيه نسخة أحدث من التطبيق (" + j.build + ") — اقفل التطبيق من مبدّل التطبيقات وافتحه تاني";
        bar.style.display = "block";
      })
      .catch(() => {});
  } catch (_) {}
})();

const [hashTab, hashSeg] = (location.hash || "").replace("#", "").split("/");
if (["add","status","log"].includes(hashTab)) state.tab = hashTab;
if (["petrol","oil","maint"].includes(hashSeg)) state.seg = hashSeg;
if (CONFIG.mode === "live") {
  const banner = document.querySelector(".demo-banner");
  banner.classList.add("live");
  banner.textContent = "متوصل بالشيت — أي إدخال بيتكتب على طول";
  setSyncLine();
  if (!REQUIRE_CODE) { unlocked = true; loadLive(true); }
  else if (HONDA_API.hasCode) { $("#view").innerHTML = '<div class="card" style="margin-top:18px"><p class="hint">بيفتح…</p></div>'; loadLive(true); }
  else codeGate();
} else {
  setSyncLine();
  render();
}
