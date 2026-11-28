/* سحب لتحت للتحديث: من أول الصفحة بس، وبيعمل نفس زرار التحديث (من غير ريلود للصفحة) */
(function(){
  const TH = 70, MAX = 110;
  let startY = null, startX = 0, dy = 0, active = false;
  const el = document.createElement("div");
  el.id = "ptr";
  el.innerHTML = '<span class="ptr-ic">↓</span><span class="ptr-tx">اسحب للتحديث</span>';
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(el));
  if (document.body) document.body.appendChild(el);
  const atTop = () => (window.scrollY || document.documentElement.scrollTop || 0) <= 0;
  const skip = t => t && t.closest && t.closest("input,textarea,select,details[open] summary,.update-bar");
  function show(h, ready){
    el.style.transform = "translateY(" + (h - 46) + "px)";
    el.style.opacity = Math.min(1, h / 40);
    el.classList.toggle("ready", ready);
    el.querySelector(".ptr-tx").textContent = ready ? "سيب عشان يحدّث" : "اسحب للتحديث";
    el.querySelector(".ptr-ic").style.transform = ready ? "rotate(180deg)" : "none";
  }
  function hide(){ el.style.transition = "transform .2s, opacity .2s"; el.style.transform = "translateY(-60px)"; el.style.opacity = 0; setTimeout(() => { el.style.transition = ""; }, 220); }
  document.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || !atTop() || skip(e.target)) { startY = null; return; }
    startY = e.touches[0].clientY; startX = e.touches[0].clientX; dy = 0; active = false;
  }, { passive: true });
  document.addEventListener("touchmove", e => {
    if (startY === null) return;
    const t = e.touches[0];
    const d = t.clientY - startY;
    if (!active){
      if (!atTop() || d < 0) { startY = null; return; }
      if (Math.abs(t.clientX - startX) > Math.abs(d)) { startY = null; return; }
      if (d < 12) return;
      active = true;
    }
    dy = Math.min(MAX, (d - 12) * 0.55);
    if (e.cancelable) e.preventDefault();
    show(dy, dy >= TH * 0.7);
  }, { passive: false });
  function end(){
    if (startY === null) return;
    const go = active && dy >= TH * 0.7;
    startY = null; active = false;
    hide();
    if (go){
      const b = document.getElementById("refresh-btn");
      if (b && !b.classList.contains("spin")) b.click();
    }
  }
  document.addEventListener("touchend", end, { passive: true });
  document.addEventListener("touchcancel", end, { passive: true });
})();
