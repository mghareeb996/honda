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

  /* PDF حقيقي من غير مكتبات: بنرسم الجداول على canvas (المتصفح بيشكّل العربي صح) وبنحط الصفحات JPEG جوه ملف PDF */
  function renderPages(S){
    const W = 1240, H = 1754, M = 70, RH = 38;
    const t = tables(S);
    const label = { Petrol: "البنزين", "Oil and Filter": "الزيت والفلتر", Maintenance: "الصيانة" };
    const FONT = '"SF Arabic","Geeza Pro","Segoe UI",Tahoma,Arial,sans-serif';
    const pages = []; let cv, cx, y;
    const newPage = () => {
      cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H);
      cx.direction = "rtl"; cx.textAlign = "right"; cx.textBaseline = "middle"; y = M; pages.push(cv);
    };
    const val = v => v === null || v === undefined ? "" : (typeof v === "number" ? String(Math.round(v * 100) / 100) : String(v).replace(/\s*-\s*[^\d\s-]+$/, ""));
    newPage();
    cx.fillStyle = "#111"; cx.font = "bold 44px " + FONT; cx.fillText("الهوندا — نسخة احتياطية", W - M, y + 20);
    cx.font = "24px " + FONT; cx.fillStyle = "#555"; cx.fillText(new Date().toLocaleDateString("ar-EG"), W - M, y + 68); y += 120;
    t.forEach(s => {
      const cols = s.head.length, unit = (W - 2 * M) / (cols + 0.9), cw = unit;
      const colX = i => W - M - (i === 0 ? 0 : (i + 0.9) * unit - unit) ; const colW = i => i === 0 ? unit * 1.9 : unit;
      const drawHead = () => {
        cx.fillStyle = "#e8edf5"; cx.fillRect(M, y, W - 2 * M, RH);
        cx.fillStyle = "#111"; cx.font = "bold 22px " + FONT;
        s.head.forEach((h, i) => cx.fillText(h, W - M - (i === 0 ? 0 : i + 0.9) * unit - 10 + (i === 0 ? 0 : 0), y + RH / 2));
        cx.strokeStyle = "#bbb"; cx.strokeRect(M, y, W - 2 * M, RH); y += RH;
      };
      if (y + 3 * RH + 60 > H - M) newPage();
      cx.fillStyle = "#1e3a8a"; cx.font = "bold 32px " + FONT; cx.fillText(label[s.name] || s.name, W - M, y + 20); y += 50;
      drawHead();
      s.rows.forEach(r => {
        if (y + RH > H - M) { newPage(); drawHead(); }
        cx.fillStyle = "#111";
        r.forEach((v, i) => {
          let tx = val(v); cx.font = "21px " + FONT;
          const max = colW(i) - 16;
          let fs = 21; while (fs > 14 && cx.measureText(tx).width > max) { fs--; cx.font = fs + "px " + FONT; }
          while (tx.length > 1 && cx.measureText(tx).width > max) tx = tx.slice(0, -1);
          cx.fillText(tx, W - M - (i === 0 ? 0 : i + 0.9) * unit - 10, y + RH / 2);
        });
        cx.strokeStyle = "#ddd"; cx.beginPath(); cx.moveTo(M, y + RH); cx.lineTo(W - M, y + RH); cx.stroke();
        y += RH;
      });
      y += 40;
    });
    return pages;
  }
  function pagesToPdf(pages){
    const enc = new TextEncoder(); const chunks = []; const offs = []; let len = 0;
    const push = b => { const u = typeof b === "string" ? enc.encode(b) : b; chunks.push(u); len += u.length; };
    const objs = [];
    const jpgs = pages.map(c => { const d = c.toDataURL("image/jpeg", 0.82).split(",")[1]; const bin = atob(d); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; });
    const n = pages.length;
    push("%PDF-1.4\n");
    const add = (num, body) => { offs[num] = len; push(num + " 0 obj\n"); body.forEach(push); push("\nendobj\n"); };
    add(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
    add(2, ["<< /Type /Pages /Count " + n + " /Kids [" + pages.map((_, i) => (3 + i * 3) + " 0 R").join(" ") + "] >>"]);
    pages.forEach((c, i) => {
      const p = 3 + i * 3, im = p + 1, ct = p + 2;
      add(p, ["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 " + im + " 0 R >> >> /Contents " + ct + " 0 R >>"]);
      add(im, ["<< /Type /XObject /Subtype /Image /Width " + c.width + " /Height " + c.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpgs[i].length + " >>\nstream\n", jpgs[i], "\nendstream"]);
      const cs = "q 595.28 0 0 841.89 0 0 cm /Im0 Do Q";
      add(ct, ["<< /Length " + cs.length + " >>\nstream\n" + cs + "\nendstream"]);
    });
    const total = 3 + n * 3, xref = len;
    push("xref\n0 " + total + "\n0000000000 65535 f \n");
    for (let i = 1; i < total; i++) push(String(offs[i]).padStart(10, "0") + " 00000 n \n");
    push("trailer\n<< /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
    return new Blob(chunks, { type: "application/pdf" });
  }
  function buildPdfUi(S){
    const name = "honda-" + new Date().toISOString().slice(0, 10) + ".pdf";
    const blob = pagesToPdf(renderPages(S));
    const url = URL.createObjectURL(blob);
    const ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:20px";
    ov.innerHTML = '<div style="background:var(--card,#16233a);color:var(--text,#fff);border:1px solid var(--line,#2b4a86);border-radius:18px;padding:20px;width:100%;max-width:380px;text-align:center;direction:rtl">' +
      '<h2 style="margin:0 0 6px;font-size:17px">ملف PDF جاهز ✅</h2><p style="margin:0 0 14px;font-size:13px;opacity:.8">' + Math.round(blob.size / 1024) + ' كيلوبايت</p>' +
      '<button class="btn" id="pdf-share" style="margin-bottom:10px">حفظ / مشاركة</button>' +
      '<a class="btn ghost" id="pdf-open" style="display:block;margin-bottom:10px;text-decoration:none;box-sizing:border-box" href="' + url + '" target="_blank">فتح الملف</a>' +
      '<button class="btn ghost" id="pdf-close">رجوع</button></div>';
    document.body.appendChild(ov);
    const close = () => { ov.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
    ov.querySelector("#pdf-close").onclick = close;
    ov.addEventListener("click", e => { if (e.target === ov) close(); });
    ov.querySelector("#pdf-share").onclick = async () => {
      const file = new File([blob], name, { type: "application/pdf" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === "AbortError") return; }
      }
      const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    };
    window.__lastPdf = blob;
    return "ready";
  }
  window.HONDA_EXPORT = {
    xlsx: async (S) => deliver(buildXlsx(S), "honda-" + new Date().toISOString().slice(0, 10) + ".xlsx"),
    pdf: (S) => buildPdfUi(S),
    _build: buildXlsx, _html: printHtml
  };
})();
