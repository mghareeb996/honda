/* الاتصال بالباك اند (Apps Script) — بيشتغل لما رابط /exec يكون متظبط تحت
   القراءة بـ JSONP (مش بيتأثر بـ CORS)، والكتابة POST نص عادي (مش JSON عشان مفيش preflight)
   الكود اللي بيحمي الشيت بيتخزن على الموبايل بس (localStorage) — مش في الكود ولا في الريبو. */

const API_URL = "https://script.google.com/macros/s/AKfycbx29feLkZP4UXAJFP5Se5XFXOIGy0-gJHptyZbeV-s16-4ttFJmzIMfKcczB32oRKKS/exec";
const CODE_KEY = "honda_code_v1";
/* خطأ شبكة موحّد: الكود نص، عشان ميتلخبطش مع كود DOMException الرقمي */
const tag = (code, msg) => Object.assign(new Error(msg || code), { code });

const HONDA_API = {
  cfg: { url: API_URL, code: "" },

  get ready() { return !!this.cfg.url; },
  get hasCode() { return !!this.cfg.code; },

  init() {
    try { this.cfg.code = localStorage.getItem(CODE_KEY) || ""; } catch (e) { this.cfg.code = ""; }
    return this;
  },

  setCode(v) {
    this.cfg.code = String(v || "").trim();
    try { localStorage.setItem(CODE_KEY, this.cfg.code); } catch (e) {}
  },

  /* قراءة — بنجرب fetch الأول (CORS مسموح من Apps Script) ولو اتمنع نرجع لـ JSONP */
  _readUrl(action){
    return this.cfg.url + (this.cfg.url.includes("?") ? "&" : "?") +
      "action=" + action + "&code=" + encodeURIComponent(this.cfg.code) + "&t=" + Date.now();
  },

  async _fetchRead(){
    const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 20000);
    try {
      const res = await fetch(this._readUrl("read"), { method: "GET", cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
      const data = await res.json();
      if (data && data.ok) return data;
      throw Object.assign(new Error((data && data.error) || "bad response"), { code: (data && data.error) || "bad response" });
    } catch (err) {
      /* AbortError في سفاري بييجي باسم AbortError وكود رقمي 20 — لازم نفرقه عن رد الشيت */
      if (err && (err.name === "AbortError" || err.code === 20)) throw tag("aborted");
      if (err && typeof err.code === "string") throw err;
      throw tag("network");
    } finally { clearTimeout(timer); }
  },

  _jsonpRead(){
    const self = this;
    return new Promise((resolve, reject) => {
      const cb = "hondaCb_" + Math.random().toString(36).slice(2);
      const s = document.createElement("script");
      const t = setTimeout(() => { cleanup(); reject(tag("timeout")); }, 20000);
      function cleanup(){ clearTimeout(t); delete window[cb]; s.remove(); }
      window[cb] = data => {
        cleanup();
        if (data && data.ok) resolve(data);
        else reject(Object.assign(new Error((data && data.error) || "bad response"), { code: (data && data.error) || "bad response" }));
      };
      s.onerror = () => { cleanup(); reject(tag("network")); };
      s.src = self.cfg.url + (self.cfg.url.includes("?") ? "&" : "?") +
        "action=read&callback=" + cb + "&code=" + encodeURIComponent(self.cfg.code) + "&t=" + Date.now();
      document.head.appendChild(s);
    });
  },

  /* JSONP و fetch بنفس الوقت: أي واحد ينجح الأول هو اللي نحسبه.
     على الآيفون fetch ساعات بيتقطع (aborted) و JSONP بيكمل عادي، والعكس. */
  read(){
    if (!this.ready) return Promise.reject(Object.assign(new Error("no api"), { code: "no api" }));
    return new Promise((resolve, reject) => {
      let settled = false, left = 2;
      const errs = [];
      const ok = d => { if (!settled) { settled = true; resolve(d); } };
      const bad = e => {
        errs.push(e || tag("fail"));
        if (--left > 0 || settled) return;
        settled = true;
        const hard = errs.find(x => x && (x.code === "unauthorized" || x.code === "no api"));
        const err = hard || errs[0] || tag("fail");
        err.parts = errs.map(x => (x && x.code) || "fail");
        reject(err);
      };
      try { this._jsonpRead().then(ok, bad); } catch (e) { bad(e); }
      try { this._fetchRead().then(ok, bad); } catch (e) { bad(e); }
    });
  },

  /* إرسال من غير ما نقرا الرد (فورم مخفي) — بيمشي حتى لو fetch اتمنع */
  _iframePost(entry){
    return new Promise((resolve, reject) => {
      const name = "hondaPost_" + Math.random().toString(36).slice(2);
      const ifr = document.createElement("iframe");
      ifr.name = name; ifr.style.display = "none";
      const form = document.createElement("form");
      form.method = "POST"; form.action = this.cfg.url; form.target = name; form.style.display = "none";
      Object.keys(entry || {}).forEach(k => {
        const i = document.createElement("input");
        i.type = "hidden"; i.name = k; i.value = String(entry[k] == null ? "" : entry[k]);
        form.appendChild(i);
      });
      const c = document.createElement("input");
      c.type = "hidden"; c.name = "code"; c.value = this.cfg.code || "";
      form.appendChild(c);
      document.body.appendChild(ifr); document.body.appendChild(form);
      let done = false;
      const finish = ok => {
        if (done) return; done = true;
        setTimeout(() => { try { form.remove(); ifr.remove(); } catch (_) {} }, 2000);
        ok ? resolve({ ok: true, via: "iframe" }) : reject(Object.assign(new Error("network"), { code: "network" }));
      };
      /* مش بنعتبر الرد تأكيد — الفريم ممكن يتقفل من غير ما السطر يوصل،
         فبنسيب ثانية ونص للشيت وبعدها بنأكد بالقراءة */
      ifr.onload = () => setTimeout(() => finish(true), 1500);
      setTimeout(() => finish(false), 20000);
      try { form.submit(); } catch (e) { finish(false); }
    });
  },

  /* كتابة سطر جديد
     بيرجع {via:"fetch", data} لما الشيت نفسه يرد (ده تأكيد حقيقي)،
     و{via:"iframe", unconfirmed:true} لما نضطر نستخدم الفورم المخفي (مش بنشوف الرد). */
  async append(entry) {
    if (!this.ready) throw Object.assign(new Error("no api"), { code: "no api" });
    const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 15000);
    try {
      const res = await fetch(this.cfg.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },   // مش application/json — عشان مفيش preflight
        body: JSON.stringify({ ...entry, code: this.cfg.code }),
        signal: ctrl ? ctrl.signal : undefined
      });
      const data = await res.json();
      if (!data || !data.ok) throw Object.assign(new Error((data && data.error) || "rejected"), { code: (data && data.error) || "rejected" });
      return { ok: true, via: "fetch", data };
    } catch (err) {
      /* الرد اللي جاي من الشيت نفسه بس هو اللي بيوقفنا؛ أي قطع/تايم آوت بنكمل بالفورم */
      if (err && typeof err.code === "string" && err.code !== "network" && err.code !== "timeout" && err.code !== "aborted") throw err;
      await this._iframePost(entry);      // خطة تانية: فورم مخفي من غير CORS — الرد مش بيتشاف
      return { ok: true, via: "iframe", unconfirmed: true };
    } finally { clearTimeout(timer); }
  }
};

HONDA_API.init();
