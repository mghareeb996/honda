/* الهوندا — باك اند الشيت (Apps Script)
   بيتحط جوه الشيت نفسه: Extensions > Apps Script، وبعدين Deploy > New deployment > Web app
   Execute as: Me — Who has access: Anyone. النسخة اللي بتطلع بآخر /exec هي اللي تتحط في إعدادات التطبيق.

   بيقرأ من الشيت ويضيف سطور بس. مش بيمسح ومش بيعدل سطر قديم ومش بيلمس صيغة ولا لون.
*/

const TEST_COPY_ID = '1XB4N8MdCc3_RAybFo6X3fafQ6Ju-UXjHbcwNLay0sKg';
const SHEET_ID = TEST_COPY_ID; // TEST COPY — الشيت الحقيقي ممنوع يتحط هنا قبل ما REQUIRE_CODE ترجع true
const TABS = {
  petrol: { name: 'Petrol', date: 'A', amount: 'B', litres: 'C', fuel: 'D', odo: 'E', km: 'F', kmpl: 'G', l100: 'H', full: 'I', usage: 'J', firstEmpty: 'A' },
  oil:    { name: 'Oil and Filter', date: 'A', item: 'B', amount: 'C', odo: 'D', next: 'E' },
  maint:  { name: 'Maintenance', date: 'A', item: 'B', cat: 'C', amount: 'D', odo: 'E', notes: 'F' }
};
const PRICES = { '80': 20.75, '92': 22.25, '95': 24 };

/* ---------- helpers ---------- */
function ss_() { return SpreadsheetApp.openById(SHEET_ID); }
function sheet_(key) { return ss_().getSheetByName(TABS[key].name); }
function json_(obj, callback) {
  const body = JSON.stringify(obj);
  if (callback) {
    return ContentService.createTextOutput(callback + '(' + body + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}
function fail_(msg, callback) { return json_({ ok: false, error: msg }, callback); }

function code_() { return PropertiesService.getScriptProperties().getProperty('APP_CODE') || ''; }

/* ⚠️ مفتاح الكود: false = الشيت مفتوح من غير كود (وضع التجربة بس)
   لازم ترجع true قبل ما SHEET_ID يبقى الشيت الحقيقي */
const REQUIRE_CODE = false;

function checkCode_(given) {
  if (!REQUIRE_CODE && SHEET_ID === TEST_COPY_ID) return true;   // وضع التجربة بس
  const stored = code_();
  if (!stored) {                       // first run: whatever he types becomes the code
    if (!given || String(given).length < 4) return false;
    PropertiesService.getScriptProperties().setProperty('APP_CODE', String(given));
    return true;
  }
  return String(given) === stored;
}

/* يحول التاريخ لتاريخ حقيقي في الشيت بنفس فورمات العمود */
function realDate_(value) {
  if (!value) return null;
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

/* أول سطر فاضي في العمود (مش "بعد آخر سطر" — عشان صيغته معمولة تحت لسطر 70) */
function firstEmptyRow_(sheet, dateCol) {
  const last = sheet.getLastRow();
  const values = sheet.getRange(1, colToNum_(dateCol), Math.max(last, 2), 1).getValues();
  for (let i = 1; i < values.length; i++) {
    if (!values[i][0]) return i + 1;
  }
  return Math.max(last, 1) + 1;
}
function colToNum_(letter) { return letter.charCodeAt(0) - 64; }

/* فورمات التاريخ: بناخده من السطر اللي قبله لو كان تاريخ، وإلا بنحط فورمات الشيت */
function applyDateFormat_(sh, row) {
  const prevFmt = row > 2 ? sh.getRange(row - 1, 1).getNumberFormat()[0][0] : '';
  if (!/[dmy]/i.test(prevFmt)) sh.getRange(row, 1).setNumberFormat('dd-mm-yyyy -dddd');
}

/* ---------- read ---------- */
function readState_() {
  const petrol = sheet_('petrol'), oil = sheet_('oil'), maint = sheet_('maint'), sum = ss_().getSheetByName('ملخص');

  const pVals = petrol.getRange('A2:J' + Math.max(petrol.getLastRow(), 2)).getDisplayValues();
  const p = pVals.filter(r => r[0]).map(r => ({
    date: r[0], amount: n_(r[1]), litres: n_(r[2]), fuel: r[3], odo: n_(r[4]),
    km: n_(r[5]), kmpl: n_(r[6]), l100: n_(r[7]), full: r[8], usage: r[9]
  }));

  const oVals = oil.getRange('A2:E' + Math.max(oil.getLastRow(), 2)).getDisplayValues();
  const o = oVals.filter(r => r[0]).map(r => ({ date: r[0], item: r[1], amount: n_(r[2]), odo: n_(r[3]), next_km: n_(r[4]) }));

  const mVals = maint.getRange('A2:F' + Math.max(maint.getLastRow(), 2)).getDisplayValues();
  const m = mVals.filter(r => r[0]).map(r => ({ date: r[0], item: r[1], cat: r[2], amount: n_(r[3]), odo: n_(r[4]), notes: r[5] }));

  const sVals = sum.getRange('A2:B17').getValues();
  const S = {};
  sVals.forEach(r => { if (r[0]) S[String(r[0]).trim()] = n_(r[1]); });

  return {
    ok: true,
    server_time: new Date().toISOString(),
    summary: {
      fuel_spend: S['إجمالي مصاريف البنزين'], avg_kmpl: S['متوسط الاستهلاك (كم/لتر)'],
      avg_l100: S['متوسط الاستهلاك (لتر/100 كم)'], cost_per_km: S['تكلفة الكيلو بنزين (جنيه)'],
      maint_total: S['إجمالي الصيانة و الإصلاحات'], oil_total: S['الزيت و الفلتر'],
      grand_total: S['إجمالي كل المصاريف'], odo: S['العداد دلوقتي'],
      next_oil: S['تغيير الزيت الجاي عند'], km_left: S['باقي كام كيلو على الزيت']
    },
    petrol: p, oil: o, maintenance: m, prices: PRICES
  };
}
function n_(v) {
  if (v === '' || v == null) return null;
  var s = String(v).replace(/[\u0660-\u0669]/g, function(d){ return String(d.charCodeAt(0) - 1632); })
                   .replace(/[^0-9.\-]/g, '');
  if (!s || s === '-' || s === '.') return null;
  var x = Number(s);
  return isNaN(x) ? null : x;
}


/* ---------- push subscriptions (الإشعارات) ----------
   الاشتراك بيتحفظ في Script Properties — مش في الشيت، فمفيش تاب ولا عمود جديد.
   القراءة محتاجة مفتاح PUSH_KEY (سيرفر الإشعارات بس اللي معاه)، والكتابة مفتوحة للتطبيق. */
function props_() { return PropertiesService.getScriptProperties(); }
function pushKey_() { return props_().getProperty('PUSH_KEY') || ''; }
/* أول مرة: المفتاح اللي بيتبعت بيتحفظ — وبعد كده لازم يطابقه (زي APP_CODE) */
function checkPushKey_(given) {
  const g = String(given || '');
  let stored = pushKey_();
  if (!stored) {
    if (g.length < 16) return false;
    props_().setProperty('PUSH_KEY', g);
    return true;
  }
  return g === stored;
}
function subs_() {
  try { return JSON.parse(props_().getProperty('PUSH_SUBS') || '[]'); } catch (_) { return []; }
}
function saveSubs_(arr) { props_().setProperty('PUSH_SUBS', JSON.stringify(arr.slice(-10))); }
function pushState_() {
  try { return JSON.parse(props_().getProperty('PUSH_STATE') || '{}'); } catch (_) { return {}; }
}
function addPushSub_(d) {
  const s = d.sub || {};
  if (!s.endpoint) return { error: 'no_sub' };
  const list = subs_().filter(function (x) { return x.endpoint !== s.endpoint; });
  list.push({ endpoint: String(s.endpoint), keys: s.keys || null, added: new Date().toISOString(), ua: String(d.ua || '').slice(0, 140) });
  saveSubs_(list);
  return { count: list.length };
}
function dropPushSub_(endpoint) {
  const list = subs_().filter(function (x) { return x.endpoint !== endpoint; });
  saveSubs_(list);
  return { count: list.length };
}
function pushPayload_() {
  return { ok: true, server_time: new Date().toISOString(), subs: subs_(), state: pushState_(), data: readState_() };
}

/* ---------- write ---------- */
function appendPetrol_(d) {
  const sh = sheet_('petrol');
  const row = firstEmptyRow_(sh, 'A');
  // الفورمات من السطر اللي قبله، والصيغ (C, F, G, H) لوحدها — من غير ما ناخد قيمه
  if (row > 2) {
    sh.getRange(row - 1, 1, 1, 10).copyTo(sh.getRange(row, 1, 1, 10), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    sh.getRange(row - 1, 3).copyTo(sh.getRange(row, 3), SpreadsheetApp.CopyPasteType.PASTE_FORMULA, false);
    sh.getRange(row - 1, 6, 1, 3).copyTo(sh.getRange(row, 6, 1, 3), SpreadsheetApp.CopyPasteType.PASTE_FORMULA, false);
  }
  const date = realDate_(d.date);
  if (!date) throw new Error('bad date');
  sh.getRange(row, 1).setValue(date);
  applyDateFormat_(sh, row);
  sh.getRange(row, 2).setValue(Number(d.amount));
  sh.getRange(row, 4).setValue(String(d.fuel || '92'));
  sh.getRange(row, 5).setValue(Number(d.odo));
  sh.getRange(row, 9).setValue(d.full === 'لا' ? 'لا' : 'نعم');
  sh.getRange(row, 10).setValue(String(d.usage || 'بدون تكييف'));
  SpreadsheetApp.flush();
  const out = sh.getRange(row, 1, 1, 10).getDisplayValues()[0];
  return { row: row, values: out };
}

function appendOil_(d) {
  const sh = sheet_('oil');
  const row = firstEmptyRow_(sh, 'A');
  if (row > 2) {
    sh.getRange(row - 1, 1, 1, 5).copyTo(sh.getRange(row, 1, 1, 5), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    sh.getRange(row - 1, 5).copyTo(sh.getRange(row, 5), SpreadsheetApp.CopyPasteType.PASTE_FORMULA, false);  // =D+4000
  }
  const date = realDate_(d.date);
  if (!date) throw new Error('bad date');
  sh.getRange(row, 1).setValue(date);
  applyDateFormat_(sh, row);
  sh.getRange(row, 2).setValue(String(d.item || ''));
  sh.getRange(row, 3).setValue(Number(d.amount));
  sh.getRange(row, 4).setValue(Number(d.odo));
  SpreadsheetApp.flush();
  return { row: row, values: sh.getRange(row, 1, 1, 5).getDisplayValues()[0] };
}

function appendMaint_(d) {
  const sh = sheet_('maint');
  const row = firstEmptyRow_(sh, 'A');
  if (row > 2) sh.getRange(row - 1, 1, 1, 6).copyTo(sh.getRange(row, 1, 1, 6), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  const date = realDate_(d.date);
  if (!date) throw new Error('bad date');
  sh.getRange(row, 1).setValue(date);
  applyDateFormat_(sh, row);
  sh.getRange(row, 2).setValue(String(d.item || ''));
  sh.getRange(row, 3).setValue(String(d.cat || ''));
  sh.getRange(row, 4).setValue(Number(d.amount));
  if (d.odo) sh.getRange(row, 5).setValue(Number(d.odo));
  if (d.notes) sh.getRange(row, 6).setValue(String(d.notes));
  SpreadsheetApp.flush();
  return { row: row, values: sh.getRange(row, 1, 1, 6).getDisplayValues()[0] };
}

/* ---------- أعلى عداد مسجل (بنزين + زيت) — أي سطر أقل منه بيترفض ---------- */
function minOdo_() {
  const p = sheet_('petrol'), o = sheet_('oil');
  const pv = p.getRange(2, 5, Math.max(p.getLastRow() - 1, 1), 1).getValues();   // Petrol!E
  const ov = o.getRange(2, 4, Math.max(o.getLastRow() - 1, 1), 1).getValues();   // Oil and Filter!D
  let max = 0;
  pv.concat(ov).forEach(function (r) { const v = n_(r[0]); if (v && v > max) max = v; });
  return max;
}

/* ---------- تعديل آخر تفويلة (خلايا الإدخال بس — مفيش أي صيغة أو لون بيتلمس) ---------- */
function lastPetrolRow_(sh) {
  const last = sh.getLastRow();
  const vals = sh.getRange(2, 1, Math.max(last - 1, 1), 1).getValues();
  let row = 0;
  for (let i = 0; i < vals.length; i++) if (vals[i][0]) row = i + 2;
  return row;
}
function minOdoExcept_(skipRow) {
  const p = sheet_('petrol'), o = sheet_('oil');
  const pv = p.getRange(2, 5, Math.max(p.getLastRow() - 1, 1), 1).getValues();
  const ov = o.getRange(2, 4, Math.max(o.getLastRow() - 1, 1), 1).getValues();
  let max = 0;
  pv.forEach(function (r, i) { const v = n_(r[0]); if (v && (i + 2) !== skipRow && v > max) max = v; });
  ov.forEach(function (r) { const v = n_(r[0]); if (v && v > max) max = v; });
  return max;
}
function updatePetrol_(d) {
  const sh = sheet_('petrol');
  const row = lastPetrolRow_(sh);
  if (!row) return { ok: false, error: 'no_row' };
  if (d.row && Number(d.row) !== row) return { ok: false, error: 'not_last_row' };   // آخر سطر بس
  const odo = n_(d.odo);
  const min = minOdoExcept_(row);
  if (odo && min && odo < min) return { ok: false, error: 'odo_low', min: min };
  if (d.amount !== undefined && d.amount !== null && d.amount !== '') sh.getRange(row, 2).setValue(Number(d.amount));
  if (d.fuel) sh.getRange(row, 4).setValue(String(d.fuel));
  if (odo) sh.getRange(row, 5).setValue(Number(odo));
  if (d.full) sh.getRange(row, 9).setValue(d.full === 'لا' ? 'لا' : 'نعم');
  if (d.usage) sh.getRange(row, 10).setValue(String(d.usage));
  SpreadsheetApp.flush();
  return { row: row, values: sh.getRange(row, 1, 1, 10).getDisplayValues()[0] };
}

/* ---------- endpoints ---------- */
function doGet(e) {
  const p = e.parameter || {};
  const cb = p.callback || null;
  try {
    if (p.action === 'push') {
      if (!checkPushKey_(p.key)) return fail_('unauthorized', cb);
      return json_(pushPayload_(), cb);
    }
    if (!checkCode_(p.code)) return fail_('unauthorized', cb);
    if ((p.action || 'read') === 'read') return json_(readState_(), cb);
    return fail_('unknown action', cb);
  } catch (err) { return fail_(String(err), cb); }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    let d = {};
    try { d = JSON.parse(e.postData.contents); } catch (_) { d = e.parameter || {}; }
    /* عمليات سيرفر الإشعارات — بمفتاح PUSH_KEY بس */
    if (d.kind === 'push-gone' || d.kind === 'push-state') {
      if (!checkPushKey_(d.pushkey)) return json_({ ok: false, error: 'unauthorized' });
      if (d.kind === 'push-gone') return json_(Object.assign({ ok: true }, dropPushSub_(String(d.endpoint || ''))));
      props_().setProperty('PUSH_STATE', JSON.stringify(d.state || {}));
      return json_({ ok: true });
    }
    if (!checkCode_(d.code)) return json_({ ok: false, error: 'unauthorized' });
    /* العداد مينفعش يقل عن أعلى قراءة مسجلة — حتى لو حد بعت على طول للرابط */
    const odoIn = n_(d.odo);
    if (d.kind === 'petrol-edit') return json_(Object.assign({ ok: true }, updatePetrol_(d)));
    if ((d.kind === 'petrol' || d.kind === 'oil') && !odoIn) return json_({ ok: false, error: 'odo_required' });
    if (odoIn) {
      const min = minOdo_();
      if (min && odoIn < min) return json_({ ok: false, error: 'odo_low', min: min });
    }
    if (d.kind === 'petrol') return json_({ ok: true, ...appendPetrol_(d) });
    if (d.kind === 'oil') return json_({ ok: true, ...appendOil_(d) });
    if (d.kind === 'maint') return json_({ ok: true, ...appendMaint_(d) });
    if (d.kind === 'push-sub') {
      const r = addPushSub_(d);
      if (r.error) return json_({ ok: false, error: r.error });
      return json_({ ok: true, count: r.count });
    }
    return json_({ ok: false, error: 'unknown kind' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}
