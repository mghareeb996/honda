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

  /* قراءة */
  read() {
    const self = this;
    return new Promise((resolve, reject) => {
      if (!self.ready) return reject(new Error("no api"));
      const cb = "hondaCb_" + Math.random().toString(36).slice(2);
      const s = document.createElement("script");
      const t = setTimeout(() => { cleanup(); reject(new Error("timeout")); }, 15000);
      function cleanup() { clearTimeout(t); delete window[cb]; s.remove(); }
      window[cb] = data => { cleanup(); data && data.ok ? resolve(data) : reject(new Error(data && data.error || "bad response")); };
      s.onerror = () => { cleanup(); reject(new Error("network")); };
      s.src = self.cfg.url + (self.cfg.url.includes("?") ? "&" : "?") +
        "action=read&callback=" + cb + "&code=" + encodeURIComponent(self.cfg.code) + "&t=" + Date.now();
      document.head.appendChild(s);
    });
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
