/* مرسل الإشعارات — بيشتغل من GitHub Actions كل نص ساعة.
   بيقرأ الشيت عن طريق الباك اند، يشوف لو فيه تنبيه مستحق، ويبعت Web Push.
   المفاتيح كلها من GitHub Secrets — مفيش أي مفتاح في الكود. */
import webpush from "web-push";

const BRIDGE = process.env.BRIDGE_URL;
const KEY = process.env.PUSH_KEY;
const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY;
const SUBJECT = process.env.VAPID_SUBJECT || "mailto:noreply@honda-app.local";
const REMIND_DAYS = Number(process.env.REMIND_DAYS || 7);
const OIL_KM = Number(process.env.OIL_KM || 1000);
/* بيانات الشيت لسه تجريبية: كل تنبيه بيتعلّم "تجريبي". حط TEST_DATA=0 في الـ workflow لما الشيت الحقيقي يتوصل. */
const TEST_DATA = process.env.TEST_DATA !== "0";
const COOLDOWN_H = Number(process.env.COOLDOWN_H || 72);

for (const [k, v] of Object.entries({ BRIDGE, KEY, VAPID_PUBLIC, VAPID_PRIVATE })) {
  if (!v) { console.error("missing env", k); process.exit(1); }
}
webpush.setVapidDetails(SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

const n = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));
const fmt = (v) => new Intl.NumberFormat("en-US").format(Math.round(v));

/* "28-11-2026 -Saturday" ← تاريخ الشيت */
function parseSheetDate(s) {
  const m = String(s || "").match(/(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
}
function cairoToday() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date());
  const [y, mo, d] = p.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d));
}
function daysSince(d) { return d ? Math.round((cairoToday() - d) / 86400000) : null; }

/* أسعار وزارة البترول: الصفحة HTML عادي (مش JS)، فبنقرا الجدول بالـ regex. أي حاجة مش مفهومة = نتجاهل ونسيب الأسعار زي ما هي. */
const BASE_PRICES = { "80": 20.75, "92": 22.25, "95": 24 };
async function fetchMinistryPrices() {
  try {
    const r = await fetch("https://www.petroleum.gov.eg/en/Pages/HomePage.aspx", { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(25000) });
    if (!r.ok) return null;
    const html = await r.text();
    const out = {};
    for (const m of html.matchAll(/Gasoline\s*(80|92|95)\s*<\/td>\s*<td>\s*([\d.]+)\s*<\/td>\s*<td>\s*([^<]*)</gi)) {
      let v = Number(m[2]);
      if (/piaster/i.test(m[3]) && v >= 100) v = v / 100;   // لو الوحدة قروش فعلًا
      if (v > 5 && v < 150) out[m[1]] = Math.round(v * 100) / 100;
    }
    return ["80", "92", "95"].every((k) => out[k]) ? out : null;
  } catch (e) { console.log("ministry fetch failed", e.message); return null; }
}

function buildAlerts(data, state, ministry) {
  const out = [];
  if (ministry) {
    const base = state._prices || BASE_PRICES;
    const diff = ["80", "92", "95"].filter((k) => Math.abs((base[k] || 0) - ministry[k]) > 0.001);
    if (diff.length) {
      out.push({
        key: "price-" + ["80", "92", "95"].map((k) => ministry[k]).join("-"),
        title: "سعر البنزين اتغيّر",
        body: diff.map((k) => "بنزين " + k + ": " + base[k] + " ← " + ministry[k]).join(" · ") + ". افتح التطبيق وأكّد.",
        tag: "price",
        url: "./?np=" + ["80", "92", "95"].map((k) => k + ":" + ministry[k]).join(",") + "#status",
        _prices: ministry
      });
    }
  }
  const s = data.summary || {};
  const petrol = (data.petrol || []).filter((p) => p.date);
  const last = petrol[petrol.length - 1] || null;
  const now = Date.now();

  const kmLeft = n(s.km_left);
  if (kmLeft !== null && kmLeft <= OIL_KM) {
    const due = n(s.next_oil);
    out.push({
      key: "oil-" + (due === null ? "now" : due),
      title: "الزيت قرّب يخلص",
      body: (kmLeft <= 0 ? "الزيت خلص مسافته — اعمل تغيير." : "باقي " + fmt(kmLeft) + " كم على تغيير الزيت.") +
        (due !== null ? " (عند " + fmt(due) + " كم)" : ""),
      tag: "oil"
    });
  }

  if (last) {
    const d = parseSheetDate(last.date);
    const days = daysSince(d);
    if (days !== null && days >= REMIND_DAYS) {
      out.push({
        key: "fillup-" + last.date,
        title: "تفويلة مستنية",
        body: "بقالك " + days + " يوم من غير تفويلة. آخر تفويلة " + last.date.split(" ")[0] + " بمبلغ " + fmt(n(last.amount) || 0) + " ج.",
        tag: "fillup"
      });
    }
    const kmpl = n(last.kmpl), avg = n(s.avg_kmpl);
    if (kmpl && avg && kmpl < avg * 0.8) {
      out.push({
        key: "cons-" + last.date,
        title: "الاستهلاك قل",
        body: "آخر تفويلة " + kmpl.toFixed(1) + " كم/لتر، والمتوسط " + avg.toFixed(1) + ". يمكن محتاج تشوف الكاوتش أو التكييف.",
        tag: "cons"
      });
    }
  }
  return out.filter((a) => {
    const sent = state[a.key] ? Date.parse(state[a.key]) : 0;
    return !sent || now - sent > COOLDOWN_H * 3600 * 1000;
  });
}

const res = await fetch(BRIDGE + "?action=push&key=" + encodeURIComponent(KEY), { redirect: "follow" });
if (!res.ok) { console.error("bridge http", res.status); process.exit(1); }
const payload = await res.json();
if (!payload.ok) { console.error("bridge error", payload.error); process.exit(1); }

const subs = payload.subs || [];
const state = payload.state || {};
const ministry = await fetchMinistryPrices();
console.log("ministry", ministry ? JSON.stringify(ministry) : "unavailable");
const alerts = buildAlerts(payload.data || {}, state, ministry);
console.log("subs", subs.length, "alerts", alerts.map((a) => a.key).join(",") || "none");
if (!subs.length || !alerts.length) process.exit(0);

const gone = [];
let sent = 0;
for (const sub of subs) {
  for (const a of alerts) {
    try {
      const { _prices, ...wire } = a;
      if (TEST_DATA) wire.title = "تجريبي · " + wire.title;
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, JSON.stringify(wire), { TTL: 3600 });
      sent++;
      state[a.key] = new Date().toISOString();
      if (_prices) state._prices = _prices;
    } catch (e) {
      const code = e && e.statusCode;
      console.log("push fail", code, (e && e.body || "").slice(0, 120));
      if (code === 404 || code === 410) { gone.push(sub.endpoint); break; }
    }
  }
}
console.log("sent", sent, "gone", gone.length);

await fetch(BRIDGE, {
  method: "POST",
  headers: { "Content-Type": "text/plain;charset=utf-8" },
  body: JSON.stringify({ kind: "push-state", pushkey: KEY, state }),
  redirect: "follow"
}).catch((e) => console.error("state save failed", e.message));

for (const endpoint of gone) {
  await fetch(BRIDGE, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ kind: "push-gone", pushkey: KEY, endpoint }),
    redirect: "follow"
  }).catch(() => {});
}
