/* الاتصال بالباك اند (Apps Script) — بيشتغل لما رابط /exec يكون متظبط تحت
   القراءة بـ JSONP (مش بيتأثر بـ CORS)، والكتابة POST نص عادي (مش JSON عشان مفيش preflight)
   الكود اللي بيحمي الشيت بيتخزن على الموبايل بس (localStorage) — مش في الكود ولا في الريبو. */

const API_URL = "https://script.google.com/macros/s/AKfycbx29feLkZP4UXAJFP5Se5XFXOIGy0-gJHptyZbeV-s16-4ttFJmzIMfKcczB32oRKKS/exec";
const CODE_KEY = "honda_code_v1";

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
    const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 12000);
    try {
      const res = await fetch(this._readUrl("read"), { method: "GET", cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
      const data = await res.json();
      if (data && data.ok) return data;
      throw Object.assign(new Error((data && data.error) || "bad response"), { code: (data && data.error) || "bad response" });
    } catch (err) {
      if (err && err.code) throw err;                       // رد جه من الشيت نفسه (زي unauthorized)
      throw Object.assign(new Error(err && err.name === "AbortError" ? "timeout" : "network"),
        { code: err && err.name === "AbortError" ? "timeout" : "network" });
    } finally { clearTimeout(timer); }
  },

  _jsonpRead(){
    const self = this;
    return new Promise((resolve, reject) => {
      const cb = "hondaCb_" + Math.random().toString(36).slice(2);
      const s = document.createElement("script");
      const t = setTimeout(() => { cleanup(); reject(Object.assign(new Error("timeout"), { code: "timeout" })); }, 12000);
      function cleanup(){ clearTimeout(t); delete window[cb]; s.remove(); }
      window[cb] = data => {
        cleanup();
        if (data && data.ok) resolve(data);
        else reject(Object.assign(new Error((data && data.error) || "bad response"), { code: (data && data.error) || "bad response" }));
      };
      s.onerror = () => { cleanup(); reject(Object.assign(new Error("network"), { code: "network" })); };
      s.src = self.cfg.url + (self.cfg.url.includes("?") ? "&" : "?") +
        "action=read&callback=" + cb + "&code=" + encodeURIComponent(self.cfg.code) + "&t=" + Date.now();
      document.head.appendChild(s);
    });
  },

  async read(){
    if (!this.ready) throw Object.assign(new Error("no api"), { code: "no api" });
    let first = null;
    try { return await this._fetchRead(); }
    catch (err) {
      first = err;
      if (err.code === "unauthorized" || err.code === "no api") throw err;   // الكود غلط — مفيش فايدة من محاولة تانية
    }
    try { return await this._jsonpRead(); }
    catch (err) {
      const known = err.code && err.code !== "network" && err.code !== "timeout";
      throw known ? err : (first || err);
    }
  },

  /* كتابة سطر جديد */
  async append(entry) {
    if (!this.ready) throw new Error("no api");
    const res = await fetch(this.cfg.url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },   // مش application/json — عشان مفيش preflight
      body: JSON.stringify({ ...entry, code: this.cfg.code })
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "rejected");
    return data;
  }
};

HONDA_API.init();
