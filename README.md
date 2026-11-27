# الهوندا — تطبيق متابعة العربية مع شيت جوجل

تطبيق ويب عربي (RTL) بيفتح من متصفح الموبايل وبيتثبت كأيقونة على الشاشة، وبيقرأ ويكتب
في شيت جوجل بتاعك: بنزين، زيت وفلتر، صيانة. الشيت هو مكان البيانات، والتطبيق واجهة سريعة له.

---

## التطبيق بيعمل إيه؟

- **إضافة تفويلة**: المبلغ، نوع البنزين، العداد، فل تانك ولا لأ، والاستخدام (بدون تكييف / ميكس / تكييف / سفر).
  قبل الحفظ بيوريك الحساب: اللترات، مشوار التفويلة، كم/لتر، لتر/100 كم، وتكلفة الكيلو.
- **زيت وفلتر**: الزيت والفلتر كسطرين منفصلين، كل واحد بمبلغه، والعداد اللي غيرته عنده.
- **صيانة**: البند، النوع، المبلغ، العداد، ملاحظات.
- **الحالة**: العداد الحالي، باقي كام كيلو على تغيير الزيت، مصروف البنزين الشهر ده، متوسط الاستهلاك.
- **السجل**: آخر التفويلات والزيت والصيانة زي ما هي في الشيت.
- **الاتجاهين**: اللي بتكتبه في التطبيق بيتكتب في الشيت على طول، واللي بتعدله في الشيت بيظهر في
  التطبيق لما تضغط تحديث.

## هيضيفلك إيه؟

- بياناتك في شيت جوجل بتاعك، ملكك، وتقدر تفتحه وتعدله من الكمبيوتر زي أي شيت.
- مفيش حساب جديد ولا اشتراك ولا سيرفر في النص: التطبيق ملفات ستاتيك + سكريبت جوجل جوه حسابك.
- تسجيل التفويلة بياخد ثواني من الموبايل بدل ما تفتح الشيت وتدور على السطر الفاضي.
- الحسابات (اللترات، كم/لتر، الاستهلاك) بتتحسب لوحدها.

## محتاج أعمل الشيت بنفسي؟

**أيوه — الشيت بتاعك إنت، والتطبيق مش بيعمل شيت لوحده.** عندك طريقين:

1. **الأسهل**: خد كوبي من القالب الجاهز (File > Make a copy). لينك القالب هيتحط هنا أول ما يجهز.
2. **أو اعمله بنفسك في ٥ دقايق**: شيت جوجل جديد بالتابات والأعمدة اللي تحت.

### شكل الشيت المطلوب

| التاب | الأعمدة |
|---|---|
| `Petrol` | A التاريخ · B المبلغ · C اللترات (صيغة) · D نوع البنزين · E العداد · F مشوار التفويلة (صيغة) · G كم/لتر (صيغة) · H لتر/100 كم (صيغة) · I فل تانك؟ · J الاستخدام |
| `Oil and Filter` | A التاريخ · B الصيانة · C المبلغ · D العداد · E نغيّر الزيت عند الكيلو (صيغة) |
| `Maintenance` | A التاريخ · B البند · C النوع · D المبلغ · E العداد · F ملاحظات |
| `ملخص` | أرقام مجمعة (اختياري — التطبيق بيحسب اللي محتاجه لوحده) |

الصيغ بالكلام (حطها في أول سطر وانسخها لتحت):

- اللترات = المبلغ ÷ سعر اللتر
- مشوار التفويلة = العداد − العداد اللي قبله
- كم/لتر = المشوار ÷ اللترات
- لتر/100 كم = اللترات ÷ المشوار × 100
- نغيّر الزيت عند = العداد + 4000

> مهم: عمود التاريخ لازم يكون **تاريخ حقيقي** (مش نص) عشان الصيغ والمجاميع تشتغل.

## التشغيل في ٦ خطوات

1. **الشيت**: زي اللي فوق (قالب جاهز أو شيت جديد).
2. **سكريبت جوجل**: من داخل الشيت: Extensions > Apps Script. امسح الكود اللي موجود،
   الصق `backend/Code.gs`، وحط `SHEET_ID` (الجزء اللي بين `/d/` و`/edit` في رابط الشيت).
3. **النشر**: Deploy > New deployment > Web app — Execute as: **Me**، Who has access: **Anyone**.
   وافق على الأذونات، وانسخ رابط الـ `/exec`.
4. **ربط التطبيق**: في `api.js` حط الرابط في `API_URL`.
5. **الاستضافة**: ارفع الملفات على GitHub Pages أو أي هوست ستاتيك (مفيش باك اند غير السكريبت).
6. **على الموبايل**: افتح اللينك، وبعدين
   - آيفون (Safari): مشاركة > إضافة إلى الشاشة الرئيسية
   - أندرويد (Chrome): القائمة > تثبيت التطبيق

## كود التطبيق

أول قراءة أو إدخال بتثبّت الكود اللي بتكتبه في Script Properties باسم `APP_CODE`،
وبيتخزن على الموبايل بس (`localStorage`) — مش في الكود المصدري ولا في الريبو.

- لو نسيت الكود: Apps Script > Project Settings > Script Properties > امسح `APP_CODE` وابدأ من جديد.
- لو غيّرت الكود، امسحه من الموبايل كمان (امسح بيانات الموقع أو أعد تثبيت الأيقونة).

## الملفات

| ملف | وظيفته |
|---|---|
| `index.html` · `style.css` | الواجهة (RTL) |
| `app.js` | الشاشات والحسابات |
| `api.js` | الاتصال بالسكريبت: قراءة JSONP وكتابة POST، وفيه `API_URL` |
| `data.js` | بيانات نموذج وهمية — بتظهر لو `API_URL` فاضي |
| `backend/Code.gs` | كود Apps Script: بيقرأ من الشيت ويضيف سطور |
| `manifest.webmanifest` + الأيقونات | عشان يتثبت كتطبيق |
| `sw.js` | كاش بسيط للواجهة |

## تشغيل محلي

```bash
cd honda-app && python3 -m http.server 8123
# افتح http://localhost:8123
```

## قواعد متعمدة في التصميم

- التطبيق **بيضيف سطور بس**: مش بيمسح، مش بيعدل سطر قديم، ومش بيلمس صيغة ولا لون ولا فورمات.
- بيكتب في **أول سطر فاضي** (مش آخر الشيت) وينقل الصيغة والفورمات من السطر اللي قبله.
- بيكتب التاريخ **تاريخ حقيقي** بالصيغة `dd-mm-yyyy -dddd`.
- أسعار اللتر في `PRICES` جوه `backend/Code.gs` — عدّلها لما الأسعار تتغير.

## الخصوصية

- الريبو ده مفيهوش بيانات حقيقية ولا لينك أي شيت ولا أي كود. `data.js` بيانات وهمية للعرض.
- رابط `/exec` في `api.js` عام بطبيعته (لازم يكون كده عشان المتصفح يوصله)، والحماية بكود التطبيق.

---

# Honda — car log app + Google Sheet

An Arabic (RTL) mobile web app you open in the phone browser and install to the home screen.
It reads and writes **your own Google Sheet**: fuel fill-ups, oil and filter, maintenance.
The sheet holds the data; the app is the fast way in.

## What it does

- **Add a fill-up**: amount, fuel type, odometer, full tank or not, driving use.
  Before saving it shows the math: litres, trip km, km/L, L/100 km, cost per km.
- **Oil and filter**: logged as two separate rows, each with its own amount and odometer.
- **Maintenance**: item, category, amount, odometer, notes.
- **Status**: current odometer, km left until the next oil change, this month's fuel spend, average consumption.
- **Log**: recent fill-ups, oil, maintenance, as they are in the sheet.
- **Two-way**: what you enter in the app lands in the sheet immediately; what you edit in the
  sheet shows in the app on refresh.

## What it gives you

- Your data stays in your own Google Sheet. No new account, no subscription, no server in between:
  static files plus a Google Apps Script inside your own account.
- Logging a fill-up takes seconds from the phone instead of hunting for the next empty row.
- The math (litres, km/L, consumption) is computed for you.

## Do I need to build the sheet myself?

**Yes — it is your sheet, and the app does not create one.** Two ways:

1. **Easiest**: make a copy of the ready template (File > Make a copy). Template link goes here once it exists.
2. **Or build it yourself in 5 minutes**: a new Google Sheet with the tabs and columns below.

### Sheet layout

| Tab | Columns |
|---|---|
| `Petrol` | A date · B amount · C litres (formula) · D fuel type · E odometer · F trip km (formula) · G km/L (formula) · H L/100 km (formula) · I full tank? · J driving use |
| `Oil and Filter` | A date · B item · C amount · D odometer · E change-oil-at km (formula) |
| `Maintenance` | A date · B item · C category · D amount · E odometer · F notes |
| `ملخص` | summary figures (optional — the app computes what it needs) |

Formulas in words (put them in the first data row, then copy down):

- litres = amount ÷ price per litre
- trip km = odometer − previous odometer
- km/L = trip km ÷ litres
- L/100 km = litres ÷ trip km × 100
- change-oil-at km = odometer + 4000

> The date column must hold a **real date**, not text, or the formulas and totals break.

## Setup in 6 steps

1. **Sheet**: as above (template or your own).
2. **Apps Script**: from the sheet: Extensions > Apps Script. Replace the default code with
   `backend/Code.gs`, and set `SHEET_ID` (the part between `/d/` and `/edit` in the sheet URL).
3. **Deploy**: Deploy > New deployment > Web app — Execute as: **Me**, Who has access: **Anyone**.
   Approve the permissions, copy the `/exec` URL.
4. **Connect the app**: put that URL in `API_URL` in `api.js`.
5. **Host it**: GitHub Pages or any static host (the Apps Script is the only backend).
6. **On the phone**: open the link, then
   - iPhone (Safari): Share > Add to Home Screen
   - Android (Chrome): menu > Install app

## App code

The first read or write stores the code you type in Script Properties as `APP_CODE`, and keeps it
on the phone only (`localStorage`). It is not in the source and not in this repo.

- Forgot it: Apps Script > Project Settings > Script Properties > delete `APP_CODE` and start again.
- If you change it, clear it on the phone too (clear site data or reinstall the home-screen icon).

## Files

| File | Purpose |
|---|---|
| `index.html` · `style.css` | UI (RTL) |
| `app.js` | Screens and math |
| `api.js` | Talks to the script (JSONP read, POST write); holds `API_URL` |
| `data.js` | Fake sample data — used when `API_URL` is empty |
| `backend/Code.gs` | Apps Script backend: reads the sheet, appends rows |
| `manifest.webmanifest` + icons | Makes it installable |
| `sw.js` | Simple shell cache |

## Run locally

```bash
cd honda-app && python3 -m http.server 8123
# open http://localhost:8123
```

## Deliberate rules

- The app **only appends**: it never deletes, never edits an old row, never touches formulas,
  colors or formatting.
- It writes to the **first empty row** (not the last row of the sheet) and copies formulas and
  formatting from the row above.
- Dates are written as **real dates** formatted `dd-mm-yyyy -dddd`.
- Fuel prices live in `PRICES` inside `backend/Code.gs` — update them when prices change.

## Privacy

- This repo contains no real data, no sheet link and no code. `data.js` is fake sample data.
- The `/exec` URL in `api.js` is public by nature (the browser must reach it); the app code is the gate.
