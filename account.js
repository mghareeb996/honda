/* حساب تجريبي محلي (ستاب) — مفيش أي اتصال بسيرفر. كله بيتخزن على الموبايل */
(function(){
  const K="honda_profile_v1", BRANDS=["HONDA","TOYOTA","HYUNDAI","NISSAN","KIA","CHEVROLET","MERCEDES-BENZ","BMW","OTHER"];
  /* تنظيف مرة واحدة: أي أرقام قديمة من نسخ الاختبار */
  try{ if(!localStorage.getItem("honda_clean_v40")){
    Object.keys(localStorage).filter(k=>k.startsWith("honda_")&&k!=="honda_theme"&&k!==K).forEach(k=>localStorage.removeItem(k));
    localStorage.setItem("honda_clean_v40","1"); } }catch(e){}
  const $=(s,r=document)=>r.querySelector(s);
  const get=()=>{try{return JSON.parse(localStorage.getItem(K))||{}}catch(e){return{}}};
  const put=p=>{try{localStorage.setItem(K,JSON.stringify(p))}catch(e){}};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  function applyHeader(){
    const p=get(), h=$("h1"); if(!h) return;
    const name=(p.app||"HONDA").toUpperCase();
    h.firstChild.nodeValue=name+" "; 
    let b=$("#brand-chip"); if(!b){b=document.createElement("span");b.id="brand-chip";b.className="brand-chip";$(".top-main > div").appendChild(b);}
    b.textContent=p.brand||"";b.style.display=p.brand?"":"none";
  }
  function overlay(html){
    let o=$("#acc-ov"); if(!o){o=document.createElement("div");o.id="acc-ov";document.body.appendChild(o);}
    o.innerHTML=html; o.style.display="flex"; return o;
  }
  const close=()=>{const o=$("#acc-ov");if(o)o.style.display="none";};
  function stepLogin(){
    const o=overlay(`<div class="acc-card"><div class="acc-logo">HONDA</div><h2>أهلاً بيك</h2>
      <p class="acc-note">دخول تجريبي — الحساب محفوظ على موبايلك بس</p>
      <label>الإيميل</label><input id="a-mail" type="email" dir="ltr" placeholder="you@example.com">
      <label>كلمة السر</label><input id="a-pass" type="password" dir="ltr" placeholder="••••••">
      <button class="btn acc-main" id="a-go">دخول / حساب جديد</button></div>`);
    $("#a-go",o).onclick=()=>{const m=$("#a-mail",o).value.trim();
      if(!/.+@.+\..+/.test(m)){$("#a-mail",o).classList.add("bad");return;}
      const p=get();p.user=m;put(p);stepName();};
  }
  function stepName(){
    const o=overlay(`<div class="acc-card"><div class="acc-step">1 / 2</div><h2>سمّي تطبيقك</h2>
      <p class="acc-note">اكتب الاسم بالإنجليزي، هيظهر في الأعلى</p>
      <input id="a-name" dir="ltr" maxlength="14" placeholder="MY CAR" class="acc-name">
      <button class="btn acc-main" id="a-next">التالي</button></div>`);
    const i=$("#a-name",o); i.focus();
    $("#a-next",o).onclick=()=>{const v=i.value.trim();if(!v){i.classList.add("bad");return;}
      const p=get();p.app=v.toUpperCase();put(p);stepBrand();};
  }
  function stepBrand(){
    const p0=get();
    const o=overlay(`<div class="acc-card"><div class="acc-step">2 / 2</div><h2>اختار ماركة عربيتك</h2>
      <div class="brand-grid">${BRANDS.map(b=>`<button class="brand-tile${p0.brand===b?" sel":""}" data-b="${esc(b)}">${b}</button>`).join("")}</div>
      <button class="btn acc-main" id="a-done" disabled>تمام</button></div>`);
    let pick=p0.brand||"";const done=$("#a-done",o);done.disabled=!pick;
    o.querySelectorAll(".brand-tile").forEach(t=>t.onclick=()=>{pick=t.dataset.b;
      o.querySelectorAll(".brand-tile").forEach(x=>x.classList.toggle("sel",x===t));done.disabled=false;});
    done.onclick=()=>{const p=get();p.brand=pick;p.done=1;put(p);close();applyHeader();toast2("اتجهز تطبيقك");};
  }
  function toast2(m){ if(window.toast) try{window.toast(m);return;}catch(e){} const t=$("#toast");if(t){t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200);} }
  /* لوحة المالك — أرقام بس، وهمية */
  function panel(){
    const p=get();
    const o=overlay(`<div class="acc-card wide"><button class="acc-x" id="p-x" aria-label="إغلاق">×</button>
      <h2>${esc(p.app||"HONDA")}</h2><p class="acc-note">${esc(p.user||"")} · ${esc(p.brand||"")}</p>
      <div class="own-title">لوحة المالك (أرقام وهمية)</div>
      <div class="own-grid">
        <div><b>128</b><span>مستخدم</span></div><div><b>41</b><span>نشط الأسبوع ده</span></div>
        <div><b>1,962</b><span>تسجيل بنزين</span></div><div><b>57</b><span>تسجيل صيانة</span></div></div>
      <p class="acc-note">أرقام بس — مفيش أسماء ولا بيانات حد.</p>
      <button class="btn ghost" id="p-pdf">احفظ PDF</button>
      <button class="btn ghost" id="p-push">جرّب إشعار</button>
      <button class="btn ghost" id="p-edit">غيّر الاسم / الماركة</button>
      <button class="btn ghost" id="p-out">خروج</button></div>`);
    $("#p-x",o).onclick=close;
    $("#p-edit",o).onclick=stepName;
    $("#p-out",o).onclick=()=>{put({});applyHeader();stepLogin();};
    $("#p-pdf",o).onclick=()=>{close();const b=document.querySelector("#exp-pdf");
      if(b){b.click();} else { document.querySelector('[data-tab=status]').click(); setTimeout(()=>{const x=document.querySelector("#exp-pdf");if(x)x.click();},400);} };
    $("#p-push",o).onclick=async()=>{
      const msg={t:(p.app||"HONDA")+" — تذكير",b:"باقي 3,660 كم على تغيير الزيت (إشعار تجريبي)"};
      try{ if("Notification" in window){ const r=Notification.permission==="granted"?"granted":await Notification.requestPermission();
        if(r==="granted"){const reg=await navigator.serviceWorker.getRegistration(); if(reg){await reg.showNotification(msg.t,{body:msg.b,icon:"icon-192.png"});banner(msg);return;}}} }catch(e){}
      banner(msg);
    };
  }
  function banner(m){close();let b=$("#push-banner");if(!b){b=document.createElement("div");b.id="push-banner";document.body.appendChild(b);}
    b.innerHTML=`<b>${esc(m.t)}</b><span>${esc(m.b)}</span>`;b.classList.add("show");setTimeout(()=>b.classList.remove("show"),5000);}
  function init(){
    const bar=$(".top-actions");
    const btn=document.createElement("button");btn.className="icon-btn";btn.id="acc-btn";btn.setAttribute("aria-label","حسابي");
    btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>';
    btn.onclick=()=>get().done?panel():stepLogin(); bar.prepend(btn);
    applyHeader(); if(!get().done) stepLogin();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
