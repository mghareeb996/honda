/* تصدير نسخة احتياطية: Excel (.xlsx) و PDF — كله على الموبايل من غير سيرفر */
(function(){
  function crc32(buf){
    let c, crc = -1;
    if (!crc32.t){ crc32.t = []; for (let n = 0; n < 256; n++){ c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crc32.t[n] = c; } }
    for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ crc32.t[(crc ^ buf[i]) & 255];
    return (crc ^ -1) >>> 0;
  }
  const enc = new TextEncoder();
  function zip(files){
    const parts = [], central = []; let offset = 0;
    const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    files.forEach(f => {
      const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      const head = new Uint8Array([0x50,0x4b,3,4, 20,0, 0,8, 0,0, 0,0, 0,0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), 0,0]);
      parts.push(head, name, data);
      central.push(new Uint8Array([0x50,0x4b,1,2, 20,0, 20,0, 0,8, 0,0, 0,0, 0,0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), 0,0, 0,0, 0,0, 0,0, 0,0,0,0, ...u32(offset)]), name);
      offset += head.length + name.length + data.length;
    });
    let csize = 0; central.forEach(c => csize += c.length);
    const end = new Uint8Array([0x50,0x4b,5,6, 0,0, 0,0, ...u16(files.length), ...u16(files.length), ...u32(csize), ...u32(offset), 0,0]);
    return new Blob([...parts, ...central, end], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const col = i => String.fromCharCode(65 + i);
  function sheetXml(head, rows){
    const all = [head].concat(rows);
    const x = all.map((r, ri) => `<row r="${ri + 1}">` + r.map((v, ci) => {
      const ref = col(ci) + (ri + 1);
      if (typeof v === "number" && isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
      if (v === null || v === undefined || v === "") return "";
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    }).join("") + `</row>`).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><sheetData>${x}</sheetData></worksheet>`;
  }
  function tables(S){
    return [
      { name: "Petrol", head: ["التاريخ","المبلغ","لترات","النوع","العداد","كم","كم/لتر","لتر/100كم","فل","الاستخدام"],
        rows: (S.petrol || []).map(p => [p.date, p.amount, p.litres, p.fuel, p.odo, p.km, p.kmpl, p.l100, p.full, p.usage]) },
      { name: "Oil and Filter", head: ["التاريخ","البند","المبلغ","العداد","الجاي عند"],
        rows: (S.oil || []).map(o => [o.date, o.item, o.amount, o.odo, o.next_km]) },
      { name: "Maintenance", head: ["التاريخ","الصيانة","الفئة","المبلغ","العداد","ملاحظات"],
        rows: (S.maintenance || []).map(m => [m.date, m.item, m.cat, m.amount, m.odo, m.notes]) }
    ];
  }
  function buildXlsx(S){
    const t = tables(S);
    const files = [
      { name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${t.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
      { name: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: "xl/workbook.xml", data: `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${t.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>` },
      { name: "xl/_rels/workbook.xml.rels", data: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${t.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>` }
    ];
    t.forEach((s, i) => files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s.head, s.rows) }));
    return zip(files);
  }
  function printHtml(S){
    const t = tables(S);
    const label = { Petrol: "البنزين", "Oil and Filter": "الزيت والفلتر", Maintenance: "الصيانة" };
    return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>الهوندا</title><style>
      body{font-family:"SF Arabic","Geeza Pro",Tahoma,Arial,sans-serif;color:#111;margin:18px;font-size:11px}
      h1{font-size:18px;margin:0 0 4px}h2{font-size:14px;margin:18px 0 6px}
      table{border-collapse:collapse;width:100%;margin-bottom:6px}
      th,td{border:1px solid #bbb;padding:3px 5px;text-align:right}th{background:#eee}
      .d{color:#555;font-size:11px}
      @media print{h2{break-after:avoid}tr{break-inside:avoid}}</style></head><body>
      <h1>الهوندا — نسخة احتياطية</h1><div class="d">${new Date().toLocaleDateString("ar-EG")}</div>
      ${t.map(s => `<h2>${label[s.name]}</h2><table><thead><tr>${s.head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${s.rows.map(r => `<tr>${r.map(v => `<td>${v === null || v === undefined ? "" : (typeof v === "number" ? Math.round(v * 100) / 100 : esc(v))}</td>`).join("")}</tr>`).join("")}</tbody></table>`).join("")}
      </body></html>`;
  }
  async function deliver(blob, filename){
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: filename }); return "shared"; } catch (e) { if (e && e.name === "AbortError") return "cancelled"; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return "downloaded";
  }
  window.HONDA_EXPORT = {
    xlsx: async (S) => deliver(buildXlsx(S), "honda-" + new Date().toISOString().slice(0, 10) + ".xlsx"),
    pdf: (S) => {
      const w = window.open("", "_blank");
      if (!w) return "blocked";
      w.document.open(); w.document.write(printHtml(S)); w.document.close();
      setTimeout(() => { try { w.focus(); w.print(); } catch (_) {} }, 400);
      return "print";
    },
    _build: buildXlsx, _html: printHtml
  };
})();
