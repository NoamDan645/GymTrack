'use strict';
/* תזונה: יעד יומי של קלוריות, חלבון ומים, תפריט אישי ורישום ארוחות.
   הערכים הם הערכה כללית לפי נוסחאות מקובלות, ולא תחליף לייעוץ של דיאטנית. */

const SLOTS = [['breakfast', 'בוקר'], ['lunch', 'צהריים'], ['dinner', 'ערב'], ['snack', 'נשנוש']];
const SLOT_NAME = Object.fromEntries(SLOTS);
// כמה מהקלוריות שנשארו כדאי לתת לכל ארוחה שעוד לא נרשמה
const SLOT_SHARE = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 };
const KOSHER = { meat: 'בשרי', dairy: 'חלבי', parve: 'פרווה' };
const ACTIVITY = [['low', 'מעט', 1.3], ['mid', '2–3 אימונים בשבוע', 1.45], ['high', 'הרבה', 1.6]];
const PACES = [[0, 'לשמור על המשקל'], [0.25, 'רבע ק"ג בשבוע'], [0.5, 'חצי ק"ג בשבוע'], [0.75, 'שלושת רבעי ק"ג בשבוע']];
const CUP_ML = 250;

/* תפריט התחלתי: מאכלים ישראליים נפוצים, כשרים, עם ערכים משוערים. אפשר לערוך הכול. */
const DEFAULT_MENU = [
  ['breakfast', 'חביתה מ-2 ביצים, 2 פרוסות לחם מלא וירקות', 400, 22, 'parve'],
  ['breakfast', 'קוטג׳ 5%, 2 פרוסות לחם מלא וירקות', 350, 26, 'dairy'],
  ['breakfast', 'יוגורט חלבון עם גרנולה ופרי', 320, 25, 'dairy'],
  ['breakfast', '2 ביצים קשות, טוסט מלא ואבוקדו', 420, 18, 'parve'],
  ['lunch', 'חזה עוף, אורז וסלט ירקות', 550, 45, 'meat'],
  ['lunch', 'טונה במים בפיתה מלאה עם סלט', 450, 35, 'parve'],
  ['lunch', 'שניצל עוף אפוי, בטטה וירקות', 600, 40, 'meat'],
  ['lunch', 'קציצות בקר ברוטב עגבניות עם אורז', 650, 35, 'meat'],
  ['dinner', 'שקשוקה מ-2 ביצים ופרוסת לחם', 380, 18, 'parve'],
  ['dinner', 'סלט טונה גדול עם ביצה', 400, 35, 'parve'],
  ['dinner', 'טוסט מלא עם גבינה צהובה 9% וסלט', 380, 25, 'dairy'],
  ['dinner', 'סלמון אפוי עם ירקות צלויים', 480, 35, 'parve'],
  ['snack', 'תפוח ו-10 שקדים', 170, 4, 'parve'],
  ['snack', 'מעדן חלבון', 150, 20, 'dairy'],
  ['snack', 'חטיף חלבון', 200, 20, 'dairy'],
  ['snack', '2 פריכיות עם חומוס', 150, 6, 'parve'],
];
const defaultMenu = () => DEFAULT_MENU.map(([slot, name, kcal, protein, kosher], i) => ({ id: 'm' + (i + 1), slot, name, kcal, protein, kosher }));

/* נקרא מתוך normalize באפליקציה */
function normalizeNutrition(d) {
  const nut = d.nutrition && typeof d.nutrition === 'object' ? d.nutrition : {};
  nut.profile = nut.profile && typeof nut.profile === 'object' ? nut.profile : null;
  if (!Array.isArray(nut.menu)) nut.menu = defaultMenu();
  nut.menu = nut.menu.filter((m) => m && m.name && SLOT_NAME[m.slot]);
  nut.days = nut.days && typeof nut.days === 'object' ? nut.days : {};
  for (const [k, v] of Object.entries(nut.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') { delete nut.days[k]; continue; }
    v.meals = Array.isArray(v.meals) ? v.meals.filter((m) => m && m.name) : [];
    for (const m of v.meals) { if (!SLOT_NAME[m.slot]) m.slot = 'snack'; m.kcal = +m.kcal || 0; m.protein = +m.protein || 0; }
    v.water = Math.max(0, Math.round(+v.water || 0));
  }
  d.nutrition = nut;
  return d;
}

/* ---------- חישובים ---------- */
const currentWeight = () => { const ws = weightsSorted(); return ws.length ? ws[ws.length - 1].kg : null; };
function nutritionTargets() {
  const p = db.nutrition.profile;
  const w = currentWeight();
  if (!p || !w) return null;
  const bmr = 10 * w + 6.25 * p.height - 5 * p.age + (p.sex === 'f' ? -161 : 5);
  const mult = (ACTIVITY.find((a) => a[0] === p.activity) || ACTIVITY[1])[2];
  const tdee = bmr * mult;
  const deficit = (p.pace ?? 0.5) * 7700 / 7;
  const min = p.sex === 'f' ? 1200 : 1500;
  return {
    kcal: Math.max(min, Math.round((tdee - deficit) / 10) * 10),
    protein: Math.round((w * 1.8) / 5) * 5,
    water: Math.max(8, Math.round((w * 35) / CUP_ML)),
    tdee: Math.round(tdee / 10) * 10,
    weight: w,
  };
}
const foodDate = () => ui.foodDate || todayISO();
const foodDay = (date) => db.nutrition.days[date] || { meals: [], water: 0 };
const ensureDay = (date) => db.nutrition.days[date] || (db.nutrition.days[date] = { meals: [], water: 0 });
const dayTotals = (day) => day.meals.reduce((a, m) => ({ kcal: a.kcal + (+m.kcal || 0), protein: a.protein + (+m.protein || 0) }), { kcal: 0, protein: 0 });
const fmtN = (x) => Math.round(x).toLocaleString('he-IL');

/* הצעות לארוחה: מהתפריט האישי, ממוינות לפי ההתאמה לחלק של הארוחה במה שנשאר */
function slotSuggestions(slot, day, t, all) {
  const items = db.nutrition.menu.filter((m) => m.slot === slot);
  if (!t) return { list: all ? items : items.slice(0, 3), target: null };
  const remaining = t.kcal - dayTotals(day).kcal;
  const logged = new Set(day.meals.map((m) => m.slot));
  const open = SLOTS.map(([s]) => s).filter((s) => !logged.has(s) || s === slot);
  const shareSum = open.reduce((a, s) => a + SLOT_SHARE[s], 0) || 1;
  const target = remaining > 0 ? (remaining * SLOT_SHARE[slot]) / shareSum : 0;
  const sorted = items.slice().sort((a, b) => Math.abs(a.kcal - target) - Math.abs(b.kcal - target));
  return { list: all ? sorted : sorted.slice(0, 3), target, remaining };
}

/* ---------- תצוגות ---------- */
function foodRing(tot, t) {
  const R = 36, C = 2 * Math.PI * R;
  const pct = Math.min(1, tot.kcal / t.kcal);
  const over = tot.kcal > t.kcal;
  const left = t.kcal - tot.kcal;
  return `<svg class="ring" viewBox="0 0 88 88" aria-hidden="true">
    <circle cx="44" cy="44" r="${R}" fill="none" stroke="var(--line)" stroke-width="9"/>
    <circle cx="44" cy="44" r="${R}" fill="none" stroke="${over ? 'var(--warn)' : 'var(--ok)'}" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}" transform="rotate(-90 44 44)"/>
    <text x="44" y="44" text-anchor="middle" class="ring-n">${fmtN(Math.abs(left))}</text>
    <text x="44" y="58" text-anchor="middle" class="ring-l">${over ? 'מעל היעד' : 'נשארו'}</text>
  </svg>`;
}
function mealRow(m) {
  return `<li class="meal"><span class="t"><b>${esc(m.name)}</b><span>${fmtN(m.kcal)} קק"ל · ${fmtN(m.protein)} ג' חלבון</span></span>
    <button type="button" class="icon-btn" data-act="foodDel" data-id="${esc(m.id)}" aria-label="מחק ${esc(m.name)}">${IC.trash}</button></li>`;
}
function optButton(m, slot, best) {
  return `<button type="button" class="fopt ${best ? 'best' : ''}" data-act="foodAdd" data-menu="${esc(m.id)}" data-slot="${esc(slot)}">
    <span class="t"><b>${esc(m.name)}</b>${best ? '<span class="fit">מתאים ליעד</span>' : ''}</span>
    <span class="kc">${fmtN(m.kcal)}<small>${fmtN(m.protein)} ג' חלבון</small></span>
    ${m.kosher && KOSHER[m.kosher] ? `<span class="ko ko-${m.kosher}">${KOSHER[m.kosher]}</span>` : ''}
  </button>`;
}
function weekStrip(date, t) {
  const d = parseISO(date);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  let h = '<div class="fweek">';
  for (let i = 0; i < 7; i++) {
    const day = iso(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    const fd = foodDay(day);
    const tot = dayTotals(fd);
    let cls = '', mark = '';
    if (fd.meals.length && t) {
      if (tot.kcal <= t.kcal * 1.05) { cls = 'ok'; mark = '✓'; } else { cls = 'over'; mark = '+'; }
    }
    const future = day > todayISO();
    h += `<button type="button" class="fday ${cls} ${day === date ? 'sel' : ''}" data-act="foodGo" data-date="${day}" ${future ? 'disabled' : ''}>
      <i>${mark}</i><span>${DAY_LETTERS[i]}</span><small>${fd.water === 1 ? 'כוס' : fd.water ? fd.water + ' כוסות' : ''}</small></button>`;
  }
  return h + '</div>';
}

function viewFood() {
  const p = db.nutrition.profile;
  if (!p) return viewFoodSetup(true);
  const t = nutritionTargets();
  const date = foodDate();
  const today = todayISO();
  const day = foodDay(date);
  const tot = dayTotals(day);
  const label = date === today ? 'היום' : rel(date);
  let h = `<header class="top"><div><p class="eyebrow">${dayName(date)}, ${fmtDate(date)}</p><h1>תזונה · ${label}</h1></div></header>
    <div class="row wnav">
      <button type="button" class="icon-btn" data-act="foodShift" data-d="-1" aria-label="יום קודם">${IC.back}</button>
      <span class="muted small" style="flex:1;text-align:center">${date === today ? 'רושמים את מה שאכלת היום' : 'רישום בדיעבד'}</span>
      <button type="button" class="icon-btn" data-act="foodShift" data-d="1" aria-label="יום הבא" ${date >= today ? 'disabled' : ''}>${IC.chev}</button>
    </div>`;
  if (!t) {
    h += '<section class="card"><p>כדי לחשב יעד צריך משקל. <button type="button" class="btn sm line" data-act="weighSheet">הוסף שקילה</button></p></section>';
  } else {
    const ppct = Math.min(100, Math.round((tot.protein / t.protein) * 100));
    h += `<section class="card fsum">${foodRing(tot, t)}
      <div class="fsum-t"><b>${fmtN(tot.kcal)} מתוך ${fmtN(t.kcal)} קק"ל</b>
        <span class="muted small">חלבון: ${fmtN(tot.protein)} מתוך ${fmtN(t.protein)} ג'</span>
        <div class="prog"><i style="width:${ppct}%;background:var(--A)"></i></div></div>
    </section>`;
    // מים
    const goal = t.water;
    const cups = Math.max(goal, day.water);
    let cupsH = '';
    for (let i = 0; i < cups; i++) cupsH += `<i class="cup ${i < day.water ? 'f' : ''}"></i>`;
    h += `<section class="card"><h3>מים<span class="muted small">${day.water} מתוך ${goal} כוסות</span></h3>
      <div class="cups">${cupsH}</div>
      <div class="row" style="margin-top:12px">
        <button type="button" class="btn primary" style="flex:1" data-act="water" data-d="1">+ כוס מים</button>
        <button type="button" class="btn line" style="flex:none;width:56px" data-act="water" data-d="-1" aria-label="הורד כוס" ${day.water ? '' : 'disabled'}>−</button>
      </div></section>`;
  }
  // ארוחות
  for (const [slot, name] of SLOTS) {
    const meals = day.meals.filter((m) => m.slot === slot);
    const kc = meals.reduce((a, m) => a + (+m.kcal || 0), 0);
    h += `<section class="card fslot"><h3>${name}<span class="muted small">${meals.length ? fmtN(kc) + ' קק"ל' : 'מה לאכול?'}</span></h3>`;
    if (meals.length) {
      h += `<ul class="meals">${meals.map(mealRow).join('')}</ul>
        <button type="button" class="btn sm ghost" style="width:100%" data-act="foodPick" data-slot="${slot}">${IC.plus} הוסף עוד</button>`;
    } else {
      const sg = slotSuggestions(slot, day, t, false);
      if (sg.list.length) h += sg.list.map((m, i) => optButton(m, slot, i === 0 && t && sg.remaining > 0)).join('');
      else h += '<p class="muted small">אין עדיין אפשרויות לארוחה הזאת בתפריט.</p>';
      h += `<div class="row" style="margin-top:8px"><button type="button" class="btn sm ghost" style="flex:1" data-act="foodPick" data-slot="${slot}">עוד אפשרויות</button><button type="button" class="btn sm ghost" style="flex:1" data-act="foodOther" data-slot="${slot}">אכלתי משהו אחר</button></div>`;
    }
    h += '</section>';
  }
  h += `<section class="card"><h3>השבוע</h3>${weekStrip(date, t)}<p class="muted small" style="margin-top:8px">✓ בתוך היעד · + מעל היעד</p></section>
    <div class="row" style="margin-top:14px"><a class="btn line" href="#/food/menu">התפריט שלי</a><a class="btn line" href="#/food/setup">היעד שלי</a></div>
    ${t ? `<p class="muted small" style="margin-top:14px">היעד: ${fmtN(t.kcal)} קק"ל ביום, לפי משקל ${n(t.weight)} ${KG} ושריפה משוערת של ${fmtN(t.tdee)} קק"ל. זו הערכה כללית לפי נוסחה מקובלת, ולא תחליף לדיאטנית.</p>` : ''}`;
  return h;
}

function viewFoodSetup(first) {
  const p = db.nutrition.profile || { sex: 'm', activity: 'mid', pace: 0.5 };
  const w = currentWeight();
  const radio = (name, val, label, cur) => `<label class="chip rad"><input type="radio" name="${name}" value="${val}" ${String(cur) === String(val) ? 'checked' : ''}>${label}</label>`;
  return `<header class="top"><div class="row">${first ? '' : `<a class="icon-btn" href="#/food" aria-label="חזרה">${IC.back}</a>`}<div><p class="eyebrow">תזונה</p><h1>${first ? 'קובעים יעד יומי' : 'היעד שלי'}</h1></div></div></header>
    ${first ? '<p class="muted" style="margin-bottom:6px">כמה פרטים, פעם אחת, כדי לחשב כמה קלוריות, חלבון ומים מתאימים לך ביום.</p>' : ''}
    <form id="food-setup" autocomplete="off">
      <section class="card">
        <div class="form-2">
          <label class="field" style="margin-top:0">גובה (ס"מ)<input name="height" inputmode="numeric" value="${p.height || ''}" placeholder="178"></label>
          <label class="field" style="margin-top:0">גיל<input name="age" inputmode="numeric" value="${p.age || ''}" placeholder="30"></label>
        </div>
        <div class="field">מין<div class="chips">${radio('sex', 'm', 'גבר', p.sex)}${radio('sex', 'f', 'אישה', p.sex)}</div></div>
        <label class="field">משקל (${KG})<input name="weight" inputmode="decimal" value="${w ? n(w) : ''}" placeholder="84" ${w ? 'readonly' : ''}>
          <span class="muted small">${w ? 'מהשקילה האחרונה. משקל חדש מזינים בכרטיס המשקל.' : 'יישמר גם כשקילה של היום.'}</span></label>
      </section>
      <section class="card"><h3>רמת פעילות</h3><div class="chips">${ACTIVITY.map(([v, l]) => radio('activity', v, l, p.activity)).join('')}</div></section>
      <section class="card"><h3>קצב</h3><div class="chips">${PACES.map(([v, l]) => radio('pace', v, l, p.pace ?? 0.5)).join('')}</div>
        <p class="muted small" style="margin-top:8px">קצב מתון (חצי ק"ג בשבוע) הוא בדרך כלל הכי קל להתמיד בו.</p></section>
      <div class="stack"><button type="submit" class="btn primary big">${first ? 'חשב את היעד שלי' : 'שמור'}</button></div>
      <p class="muted small" style="margin-top:12px">החישוב לפי נוסחת Mifflin-St Jeor. זו הערכה כללית, ולא תחליף לדיאטנית.</p>
    </form>`;
}
function saveFoodSetup(form) {
  const f = form.elements;
  const height = num(f.height.value), age = num(f.age.value);
  if (!height || height < 120 || height > 230) { toast('כדאי להזין גובה בסנטימטרים'); return; }
  if (!age || age < 14 || age > 100) { toast('כדאי להזין גיל תקין'); return; }
  if (!currentWeight()) {
    const w = num(f.weight.value);
    if (!w || w < 30 || w > 300) { toast('כדאי להזין משקל בקילוגרמים'); return; }
    db.weights.push({ id: 'w' + Date.now().toString(36), date: todayISO(), kg: round1(w) });
  }
  db.nutrition.profile = {
    height: Math.round(height), age: Math.round(age),
    sex: (form.querySelector('input[name="sex"]:checked') || {}).value === 'f' ? 'f' : 'm',
    activity: (form.querySelector('input[name="activity"]:checked') || {}).value || 'mid',
    pace: +((form.querySelector('input[name="pace"]:checked') || {}).value ?? 0.5),
  };
  save();
  const t = nutritionTargets();
  go('#/food');
  if (t) toast(`היעד היומי: ${fmtN(t.kcal)} קק"ל, ${fmtN(t.protein)} ג' חלבון, ${t.water} כוסות מים`);
}

function viewFoodMenu() {
  let h = `<header class="top"><div class="row"><a class="icon-btn" href="#/food" aria-label="חזרה">${IC.back}</a><div><p class="eyebrow">תזונה</p><h1>התפריט שלי</h1></div></div></header>
    <p class="muted small">אלה הארוחות שהאפליקציה מציעה לך. הערכים משוערים, ואפשר לשנות אותם לפי מה שאתה באמת אוכל.</p>`;
  for (const [slot, name] of SLOTS) {
    const items = db.nutrition.menu.filter((m) => m.slot === slot);
    h += `<p class="sect">${name}</p><div class="list" style="margin-top:8px">`;
    if (!items.length) h += '<div class="item"><span class="muted">אין ארוחות.</span></div>';
    for (const m of items) {
      h += `<div class="item"><button type="button" class="t" style="text-align:start" data-act="menuEdit" data-id="${esc(m.id)}"><b>${esc(m.name)}</b>
          <span>${fmtN(m.kcal)} קק"ל · ${fmtN(m.protein)} ג' חלבון${m.kosher && KOSHER[m.kosher] ? ' · ' + KOSHER[m.kosher] : ''}</span></button>
        <button type="button" class="icon-btn" data-act="menuDel" data-id="${esc(m.id)}" aria-label="מחק">${IC.trash}</button></div>`;
    }
    h += '</div>';
  }
  h += `<div class="stack"><button type="button" class="btn primary big" data-act="menuAdd">${IC.plus} הוסף ארוחה לתפריט</button>
    <button type="button" class="btn ghost" data-act="menuReset">החזר את התפריט ההתחלתי</button></div>`;
  return h;
}

/* חלון: ארוחה (עריכה בתפריט, או "אכלתי משהו אחר") */
function mealForm(mode, slot, item) {
  ui.mealForm = { mode, id: item ? item.id : null };
  const m = item || { name: '', kcal: '', protein: '', kosher: 'parve', slot: slot || 'breakfast' };
  const title = mode === 'log' ? `אכלתי משהו אחר · ${SLOT_NAME[m.slot]}` : item ? 'עריכת ארוחה' : 'ארוחה חדשה בתפריט';
  openSheet(`<div class="grab"></div>
    <div class="sheet-h"><h2>${title}</h2><button type="button" class="icon-btn" data-act="closeSheet" aria-label="סגור">${IC.x}</button></div>
    <form id="meal-form" autocomplete="off">
      <label class="field" style="margin-top:0">מה אכלת<input name="name" value="${esc(m.name)}" placeholder="לדוגמה: פסטה ברוטב עגבניות" required></label>
      <div class="form-2">
        <label class="field">קלוריות (משוער)<input name="kcal" inputmode="numeric" value="${m.kcal === '' ? '' : n(m.kcal)}" placeholder="500"></label>
        <label class="field">חלבון בגרם (משוער)<input name="protein" inputmode="numeric" value="${m.protein === '' ? '' : n(m.protein)}" placeholder="20"></label>
      </div>
      <div class="form-2">
        <label class="field">ארוחה<select name="slot">${SLOTS.map(([v, l]) => `<option value="${v}" ${m.slot === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field">כשרות<select name="kosher">${Object.entries(KOSHER).map(([v, l]) => `<option value="${v}" ${m.kosher === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      ${mode === 'log' ? '<label class="field" style="flex-direction:row;display:flex;gap:10px;align-items:center"><input type="checkbox" name="keep" style="width:22px;height:22px;min-height:0"> לשמור גם בתפריט שלי, להצעות בפעם הבאה</label>' : ''}
      <p class="muted small" style="margin-top:10px">לא בטוח בערכים? הערכה גסה מספיקה. העיקר להתמיד ברישום.</p>
      <div class="stack"><button type="submit" class="btn primary big">${mode === 'log' ? 'רשום ארוחה' : 'שמור'}</button></div>
    </form>`, 'pA');
}
function saveMealForm(form) {
  const f = form.elements;
  const st = ui.mealForm || {};
  const name = String(f.name.value || '').trim();
  const kcal = num(f.kcal.value);
  const protein = num(f.protein.value) || 0;
  if (!name) { toast('חסר שם לארוחה'); return; }
  if (kcal == null || kcal > 5000) { toast('כדאי להזין קלוריות משוערות'); return; }
  const slot = SLOT_NAME[f.slot.value] ? f.slot.value : 'snack';
  const kosher = KOSHER[f.kosher.value] ? f.kosher.value : 'parve';
  const item = { slot, name, kcal: Math.round(kcal), protein: Math.round(protein), kosher };
  let msg;
  if (st.mode === 'log') {
    let menuId = null;
    if (f.keep && f.keep.checked) { menuId = 'm' + Date.now().toString(36); db.nutrition.menu.push(Object.assign({ id: menuId }, item)); }
    ensureDay(foodDate()).meals.push({ id: 'f' + Date.now().toString(36), slot, name, kcal: item.kcal, protein: item.protein, menuId });
    msg = 'הארוחה נרשמה';
  } else if (st.id) {
    const m = db.nutrition.menu.find((x) => x.id === st.id);
    if (m) Object.assign(m, item);
    msg = 'הארוחה עודכנה';
  } else {
    db.nutrition.menu.push(Object.assign({ id: 'm' + Date.now().toString(36) }, item));
    msg = 'הארוחה נוספה לתפריט';
  }
  save();
  closeSheet(() => { refreshFood(); toast(msg); });
}

/* חלון: כל האפשרויות לארוחה */
function pickSheet(slot) {
  const date = foodDate();
  const t = nutritionTargets();
  const day = foodDay(date);
  const sg = slotSuggestions(slot, day, t, true);
  const left = t ? t.kcal - dayTotals(day).kcal : null;
  openSheet(`<div class="grab"></div>
    <div class="sheet-h"><div><h2>${SLOT_NAME[slot]}</h2>${left != null ? `<p class="muted small">${left > 0 ? `נשארו לך ${fmtN(left)} קק"ל היום` : 'עברת את היעד היום. אם בכל זאת רעב, עדיף משהו קל.'}</p>` : ''}</div>
      <button type="button" class="icon-btn" data-act="closeSheet" aria-label="סגור">${IC.x}</button></div>
    ${sg.list.map((m, i) => optButton(m, slot, i === 0 && left > 0)).join('') || '<p class="muted">אין אפשרויות בתפריט לארוחה הזאת.</p>'}
    <div class="stack"><button type="button" class="btn line" data-act="foodOther" data-slot="${slot}">אכלתי משהו אחר</button></div>`, 'pA');
}

/* עדכון המסך בלי אנימציה ובלי לקפוץ לראש הדף */
function refreshFood() {
  const r = route();
  if (r.name !== 'food') { render(); return; }
  const y = window.scrollY;
  $('#app').innerHTML = `<div class="pA">${r.a === 'menu' ? viewFoodMenu() : r.a === 'setup' ? viewFoodSetup(!db.nutrition.profile) : viewFood()}</div>`;
  window.scrollTo(0, y);
}

/* שורה במסך הבית */
function foodHomeLine() {
  if (db.settings.showNutrition === false) return '';
  if (!db.nutrition.profile) return '<a class="card fline" href="#/food"><b>תזונה</b><span class="muted small">קובעים יעד יומי של קלוריות ומים</span></a>';
  const t = nutritionTargets();
  if (!t) return '';
  const day = foodDay(todayISO());
  const tot = dayTotals(day);
  const left = t.kcal - tot.kcal;
  return `<a class="card fline" href="#/food" data-act="foodToday"><b>תזונה היום</b>
    <span class="muted small">${left >= 0 ? `נשארו ${fmtN(left)} קק"ל` : `${fmtN(-left)} קק"ל מעל היעד`} · ${day.water}/${t.water} כוסות מים</span></a>`;
}
function foodSettingsSection() {
  const on = db.settings.showNutrition !== false;
  return `<p class="sect">תזונה</p>
    <section class="card" style="margin-top:8px"><div class="row" style="justify-content:space-between"><span>הצג את לשונית התזונה</span>
      <div class="seg" style="width:170px"><button type="button" class="${on ? 'on' : ''}" data-act="showFood" data-v="1">פועל</button><button type="button" class="${on ? '' : 'on'}" data-act="showFood" data-v="0">כבוי</button></div></div></section>`;
}

const foodActions = {
  foodToday: () => { ui.foodDate = null; },
  foodShift: (el) => {
    const d = parseISO(foodDate());
    const nd = iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + +el.dataset.d));
    ui.foodDate = nd > todayISO() ? null : nd;
    refreshFood();
  },
  foodGo: (el) => { ui.foodDate = el.dataset.date === todayISO() ? null : el.dataset.date; refreshFood(); },
  water: (el) => {
    const day = ensureDay(foodDate());
    day.water = Math.max(0, day.water + +el.dataset.d);
    save();
    buzz(10);
    refreshFood();
  },
  foodAdd: (el) => {
    const m = db.nutrition.menu.find((x) => x.id === el.dataset.menu);
    if (!m) return;
    ensureDay(foodDate()).meals.push({ id: 'f' + Date.now().toString(36), slot: el.dataset.slot || m.slot, name: m.name, kcal: m.kcal, protein: m.protein, menuId: m.id });
    save();
    buzz(15);
    const done = () => { refreshFood(); toast(`נרשם: ${m.name}`); };
    if (sheetOpen) closeSheet(done); else done();
  },
  foodDel: (el) => {
    const day = ensureDay(foodDate());
    day.meals = day.meals.filter((m) => m.id !== el.dataset.id);
    save();
    refreshFood();
  },
  foodPick: (el) => pickSheet(el.dataset.slot),
  foodOther: (el) => {
    const slot = el.dataset.slot;
    if (sheetOpen) closeSheet(() => mealForm('log', slot)); else mealForm('log', slot);
  },
  menuAdd: () => mealForm('menu', 'breakfast'),
  menuEdit: (el) => { const m = db.nutrition.menu.find((x) => x.id === el.dataset.id); if (m) mealForm('menu', m.slot, m); },
  menuDel: (el) => {
    const m = db.nutrition.menu.find((x) => x.id === el.dataset.id);
    if (!m) return;
    confirmSheet({ title: `למחוק את "${m.name}" מהתפריט?`, text: 'ארוחות שכבר נרשמו לא יימחקו.', ok: 'מחק', danger: true,
      onOk: () => { db.nutrition.menu = db.nutrition.menu.filter((x) => x.id !== m.id); save(); refreshFood(); } });
  },
  menuReset: () => confirmSheet({ title: 'להחזיר את התפריט ההתחלתי?', text: 'השינויים שעשית בתפריט יימחקו. ארוחות שכבר נרשמו נשארות.', ok: 'החזר', danger: true,
    onOk: () => { db.nutrition.menu = defaultMenu(); save(); refreshFood(); } }),
  showFood: (el) => { db.settings.showNutrition = el.dataset.v === '1'; save(); render(); },
};
