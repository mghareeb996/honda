/* تذكيرات الصيانة الدورية — الفواصل بتحددها إنت، محفوظة على الموبايل بس (مش في الشيت) */
(function(){
  const KEY = "honda_svc_v1";
  const PRESETS = [
    { id: "air",   name: "فلتر هواء",       km: 20000, kw: ["فلتر هواء", "فلتر الهواء"] },
    { id: "cabin", name: "فلتر مكيف",       km: 15000, kw: ["فلتر مكيف", "فلتر تكييف", "فلتر المكيف"] },
    { id: "gear",  name: "زيت فتيس / ناقل الحركة", km: 40000, kw: ["زيت فتيس", "فتيس", "ناقل"] },
    { id: "plugs", name: "بوجيهات",         km: 40000, kw: ["بوجي", "شمعات"] },
    { id: "brake", name: "زيت فرامل",       km: 40000, kw: ["زيت فرامل"] },
    { id: "cool",  name: "مياه الردياتير",  km: 40000, kw: ["ردياتير", "مياه رادياتير"] }
  ];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const n = v => { v = Number(String(v).replace(/[^\d.]/g, "")); return isFinite(v) && v > 0 ? v : null; };
  function load(){ try { const j = JSON.parse(localStorage.getItem(KEY) || "null"); if (j && Array.isArray(j.items)) return j; } catch (e) {} return { items: PRESETS.map(p => ({ id: p.id, name: p.name, km: p.km, last: null, on: false })) }; }
  function save(st){ try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function detect(it, S){
    const kw = (PRESETS.find(p => p.id === it.id) || {}).kw;
    if (!kw) return null;
    const rows = [...(S.maintenance || []), ...(S.oil || [])].filter(r => r && r.odo > 0 && r.item && kw.some(k => String(r.item).indexOf(k) >= 0));
    return rows.length ? Math.max(...rows.map(r => Number(r.odo))) : null;
  }
  function status(S, odo){
    const st = load();
    return st.items.filter(it => it.on).map(it => {
      const last = it.last != null ? it.last : detect(it, S);
      const left = (last != null && odo != null) ? last + it.km - odo : null;
      return Object.assign({}, it, { lastUsed: last, left, auto: it.last == null && last != null });
    });
  }
  function fmt(x){ return Math.round(x).toLocaleString("en-US"); }
  function alerts(S, odo){
    return status(S, odo).filter(s => s.left != null && s.left <= 1000).map(s =>
      `<div class="card alert ${s.left <= 0 ? "due" : ""}"><h2>${s.left <= 0 ? "مستحق: " : "قرّب: "}${esc(s.name)}</h2>
       <p class="hint">${s.left <= 0 ? `عدّى الميعاد بـ ${fmt(-s.left)} كم` : `فاضل ${fmt(s.left)} كم`} (كل ${fmt(s.km)} كم).</p></div>`).join("");
  }
  function card(S, odo){
    const st = load();
    const rows = st.items.map((it, i) => {
      const last = it.last != null ? it.last : detect(it, S);
      const left = (it.on && last != null && odo != null) ? last + it.km - odo : null;
      const sub = !it.on ? "مقفول" : last == null ? "حدّد آخر مرة" : left <= 0 ? `متأخر ${fmt(-left)} كم` : `فاضل ${fmt(left)} كم`;
      return `<details class="svc-it"><summary><b>${esc(it.name)}</b><span class="chip ${it.on && left != null && left <= 1000 ? "demo" : ""}">${sub}</span></summary>
        <div class="row2">
          <div class="field"><label>كل كام كم</label><input type="number" inputmode="numeric" data-svc="km" data-i="${i}" value="${it.km}"></div>
          <div class="field"><label>آخر مرة عند عداد</label><input type="number" inputmode="numeric" data-svc="last" data-i="${i}" value="${it.last != null ? it.last : (last != null ? last : "")}" placeholder="${last != null ? last : ""}"></div>
        </div>
        <div class="row2">
          <button class="btn ghost" data-svc="now" data-i="${i}">اتغيّر دلوقتي</button>
          <button class="btn ghost" data-svc="tog" data-i="${i}">${it.on ? "قفل التذكير" : "شغّل التذكير"}</button>
        </div>
        ${PRESETS.some(p => p.id === it.id) ? "" : `<button class="btn ghost" data-svc="del" data-i="${i}">مسح</button>`}
        ${it.last == null && last != null ? `<p class="hint">آخر مرة اتحسبت من سجل الصيانة (${fmt(last)}).</p>` : ""}
      </details>`;
    }).join("");
    return `<div class="card"><h2>تذكيرات الصيانة الدورية</h2>
      <p class="hint">شغّل اللي عايزه وحدّد الفاصل بالكيلومتر. بيتخزن على موبايلك بس، والشيت مش بيتلمس.</p>
      ${rows}
      <div class="row2"><div class="field"><label>بند جديد</label><input type="text" id="svc-new-name" placeholder="مثلاً: سير الكاتينة"></div>
      <div class="field"><label>كل كام كم</label><input type="number" inputmode="numeric" id="svc-new-km" placeholder="60000"></div></div>
      <button class="btn ghost" data-svc="add">أضف بند</button></div>`;
  }
  function wire(S, odo, rerender){
    document.querySelectorAll("[data-svc]").forEach(el => {
      const act = el.dataset.svc, i = Number(el.dataset.i);
      const ev = (act === "km" || act === "last") ? "change" : "click";
      el.addEventListener(ev, () => {
        const st = load(), it = st.items[i];
        if (act === "km"){ const v = n(el.value); if (v) it.km = v; }
        else if (act === "last"){ it.last = n(el.value); if (it.last != null) it.on = true; }
        else if (act === "now"){ if (odo == null) return; it.last = Math.round(odo); it.on = true; }
        else if (act === "tog"){ it.on = !it.on; }
        else if (act === "del"){ st.items.splice(i, 1); }
        else if (act === "add"){
          const nm = (document.getElementById("svc-new-name").value || "").trim(), km = n(document.getElementById("svc-new-km").value);
          if (!nm || !km) return;
          st.items.push({ id: "c" + Date.now(), name: nm, km, last: odo != null ? Math.round(odo) : null, on: true });
        }
        save(st); rerender();
      });
    });
  }
  window.HONDA_SVC = { alerts, card, wire };
})();
