'use strict';
/* נתוני ברירת מחדל: תרגילים, תוכניות אימון והיסטוריה התחלתית.
   התמונות מתוך free-exercise-db (yuhonas/free-exercise-db, נחלת הכלל). */

// תמונות שנמצאות בתיקיית img (לכל אחת שתי תמונות: _0 התחלה, _1 סיום)
const LOCAL_IMAGES = [
  ['Machine_Bench_Press', 'לחיצת חזה במכונה'],
  ['Butterfly', 'פרפר במכונה'],
  ['Seated_Cable_Rows', 'חתירה בכבל'],
  ['Seated_Dumbbell_Press', 'לחיצת כתפיים, משקולות'],
  ['Machine_Shoulder_Military_Press', 'לחיצת כתפיים, מכונה'],
  ['Wide-Grip_Lat_Pulldown', 'פולי עליון'],
  ['Side_Lateral_Raise', 'הרחקה לצדדים'],
  ['Triceps_Pushdown', 'פשיטת מרפקים בכבל'],
  ['Dumbbell_Bicep_Curl', 'כפיפת מרפקים, משקולות'],
  ['Standing_Biceps_Cable_Curl', 'כפיפת מרפקים, כבל'],
  ['Crunches', 'כפיפות בטן'],
  ['Barbell_Squat', 'סקוואט'],
  ['Flat_Bench_Lying_Leg_Raise', 'הרמות רגליים'],
  ['Leg_Extensions', 'פשיטת ברכיים'],
  ['Hyperextensions_Back_Extensions', 'פשיטת גב'],
  ['Seated_Leg_Curl', 'כפיפת ברכיים'],
  ['Plank', 'פלאנק'],
  ['Barbell_Hip_Thrust', 'היפ ת\'ראסט'],
  ['Seated_Calf_Raise', 'תאומים בישיבה'],
];

const REMOTE_IMG_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
const REMOTE_INDEX_URL = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';

/* kind: weight = משקל וחזרות, body = חזרות בלבד, time = שניות */
const DEFAULT_EXERCISES = {
  chest_press: {
    id: 'chest_press', name: 'לחיצת חזה', sets: 3, reps: '8–10', repsDef: 10, kind: 'weight', step: 5,
    img: 'Machine_Bench_Press',
    muscles: { p: ['chest'], s: ['shoulders','triceps'] },
    tips: ['שכמות אחורה ולמטה, חזה פתוח', 'מרפקים מעט מתחת לגובה הכתפיים', 'דוחפים בנשיפה, חוזרים לאט ובשליטה'],
  },
  pec_fly: {
    id: 'pec_fly', name: 'פרפר במכונה', sets: 3, reps: '12', repsDef: 12, kind: 'weight', step: 5,
    img: 'Butterfly',
    muscles: { p: ['chest'], s: ['shoulders'] },
    tips: ['גב צמוד למשענת, ידיות בגובה החזה', 'מרפקים מעט כפופים וקבועים לאורך כל התנועה', 'מקרבים בכיווץ חזה, וחוזרים לאט עד מתיחה נוחה'],
  },
  cable_row: {
    id: 'cable_row', name: 'חתירה בכבל בישיבה', sets: 3, reps: '10', repsDef: 10, kind: 'weight', step: 5,
    img: 'Seated_Cable_Rows',
    muscles: { p: ['middle back'], s: ['lats','biceps','shoulders'] },
    tips: ['גב ישר, בלי להתנדנד קדימה ואחורה', 'מושכים את המרפקים אחורה, צמוד לגוף', 'מכווצים שכמות בסוף התנועה'],
  },
  shoulder_press: {
    id: 'shoulder_press', name: 'לחיצת כתפיים בישיבה', sets: 3, reps: '10', repsDef: 10, kind: 'weight', step: 1,
    img: 'Seated_Dumbbell_Press',
    muscles: { p: ['shoulders'], s: ['triceps'] },
    tips: ['גב צמוד למשענת, בטן אסופה', 'מרפקים מעט לפני קו הגוף', 'לא נועלים מרפקים למעלה'],
  },
  lat_pulldown: {
    id: 'lat_pulldown', name: 'פולי עליון', sets: 3, reps: '10', repsDef: 10, kind: 'weight', step: 5,
    img: 'Wide-Grip_Lat_Pulldown',
    muscles: { p: ['lats'], s: ['biceps','middle back','shoulders'] },
    tips: ['מושכים את המוט לחזה העליון', 'מרפקים יורדים למטה, לכיוון הכיסים', 'בלי להישען אחורה ובלי תנופה'],
  },
  lateral_raise: {
    id: 'lateral_raise', name: 'הרחקת כתפיים לצד', sets: 3, reps: '12', repsDef: 12, kind: 'weight', step: 1,
    img: 'Side_Lateral_Raise',
    muscles: { p: ['shoulders'], s: ['traps'] },
    tips: ['מרפקים מעט כפופים', 'מרימים עד גובה הכתפיים, לא יותר', 'מורידים לאט, בלי תנופה'],
  },
  triceps_pushdown: {
    id: 'triceps_pushdown', name: 'פשיטת מרפקים בכבל', sets: 3, reps: '12', repsDef: 12, kind: 'weight', step: 2.5,
    img: 'Triceps_Pushdown',
    muscles: { p: ['triceps'], s: [] },
    tips: ['מרפקים צמודים לגוף ולא זזים', 'יישור מלא למטה', 'חוזרים לאט עד 90 מעלות'],
  },
  biceps_curl: {
    id: 'biceps_curl', name: 'כפיפת מרפקים', sets: 3, reps: '12', repsDef: 12, kind: 'weight', step: 1,
    img: 'Dumbbell_Bicep_Curl',
    muscles: { p: ['biceps'], s: ['forearms'] },
    tips: ['מרפקים צמודים לצד הגוף', 'בלי להתנדנד עם הגב', 'מורידים לאט עד יישור כמעט מלא'],
  },
  crunch: {
    id: 'crunch', name: 'כפיפות בטן', sets: 3, reps: '15', repsDef: 15, kind: 'body',
    img: 'Crunches',
    muscles: { p: ['abdominals'], s: [] },
    tips: ['גב תחתון צמוד לרצפה', 'מבט לתקרה, סנטר רחוק מהחזה', 'נשיפה בעלייה, לא מושכים בצוואר'],
  },
  squat: {
    id: 'squat', name: 'סקוואט עם מוט', sets: 3, reps: '12', repsDef: 12, kind: 'weight', step: 2.5,
    perSide: true, goalW: 5, target: 'מוט ועוד 5 ק"ג בכל צד',
    img: 'Barbell_Squat',
    muscles: { p: ['quadriceps'], s: ['glutes','hamstrings','lower back','calves'] },
    tips: ['גב ישר וחזה פתוח', 'ברכיים בכיוון כפות הרגליים', 'יורדים עד שהירך מקבילה לרצפה, עקבים על הקרקע'],
  },
  leg_raise: {
    id: 'leg_raise', name: 'הרמות רגליים בשכיבה', sets: 3, reps: '15', repsDef: 15, kind: 'body',
    img: 'Flat_Bench_Lying_Leg_Raise',
    muscles: { p: ['abdominals'], s: [] },
    tips: ['גב תחתון נשאר צמוד למזרן', 'מורידים לאט, בלי לגעת ברצפה', 'רגליים כמעט ישרות'],
  },
  leg_ext: {
    id: 'leg_ext', name: 'פשיטת ברכיים במכונה', sets: 3, reps: '12', repsDef: 12, kind: 'weight', step: 5,
    goalW: 35, target: '35 ק"ג',
    img: 'Leg_Extensions',
    muscles: { p: ['quadriceps'], s: [] },
    tips: ['גב צמוד למשענת, ציר הברך מול ציר המכונה', 'יישור מלא ועצירה קצרה למעלה', 'יורדים לאט'],
  },
  back_ext: {
    id: 'back_ext', name: 'פשיטת גב (היפר-אקסטנשן)', sets: 3, reps: '10', repsDef: 10, kind: 'body',
    target: 'בלי משקל',
    img: 'Hyperextensions_Back_Extensions',
    muscles: { p: ['lower back'], s: ['glutes','hamstrings'] },
    tips: ['הכרית מתחת לאגן, לא על הבטן', 'עולים עד קו ישר עם הגוף, לא יותר', 'תנועה איטית, גב ישר'],
  },
  leg_curl: {
    id: 'leg_curl', name: 'כפיפת ברכיים בישיבה במכונה', sets: 3, reps: '12', repsDef: 12, kind: 'weight', step: 7,
    goalW: 42, target: '42 ק"ג',
    img: 'Seated_Leg_Curl',
    muscles: { p: ['hamstrings'], s: [] },
    tips: ['גב צמוד למשענת, הכרית מעל העקב', 'כפיפה מלאה ועצירה קצרה', 'חוזרים לאט, בלי לשחרר את המשקל'],
  },
  plank: {
    id: 'plank', name: 'פלאנק', sets: 3, reps: '35', repsDef: 35, kind: 'time',
    target: '35 שניות',
    img: 'Plank',
    muscles: { p: ['abdominals'], s: ['shoulders','glutes'] },
    tips: ['קו ישר מהראש עד העקבים', 'בטן וישבן מכווצים', 'מרפקים מתחת לכתפיים, נושמים רגיל'],
  },
  hip_thrust: {
    id: 'hip_thrust', name: 'היפ ת\'ראסט', sets: 3, reps: '10', repsDef: 10, kind: 'weight', step: 5,
    img: 'Barbell_Hip_Thrust',
    muscles: { p: ['glutes'], s: ['hamstrings'] },
    tips: ['שכמות על הספסל, סנטר לכיוון החזה', 'דוחפים דרך העקבים', 'נעילה למעלה עם כיווץ ישבן, בלי להקשית את הגב'],
  },
  calf_raise: {
    id: 'calf_raise', name: 'תאומים בישיבה', sets: 3, reps: '15', repsDef: 15, kind: 'weight', step: 5,
    goalW: 20, target: '20 ק"ג',
    img: 'Seated_Calf_Raise',
    muscles: { p: ['calves'], s: [] },
    tips: ['עולים הכי גבוה שאפשר ועוצרים שנייה', 'יורדים למתיחה מלאה', 'תנועה איטית, בלי קפיצות'],
  },
};

/* כל תרגיל עומד בפני עצמו (בלי זוגות). הרגליים בתחילת אימון A, כדי שינוחו לפני הריצה. */
const PLAN_LAYOUT = 2;
const DEFAULT_PLANS = {
  A: {
    id: 'A', name: 'אימון A', sub: 'רגליים, חזה ויד קדמית', runMin: 12, layout: PLAN_LAYOUT,
    list: ['squat', 'leg_ext', 'leg_curl', 'calf_raise', 'chest_press', 'pec_fly', 'biceps_curl', 'crunch'],
  },
  B: {
    id: 'B', name: 'אימון B', sub: 'גב, כתפיים ויד אחורית', runMin: 12, layout: PLAN_LAYOUT,
    list: ['lat_pulldown', 'cable_row', 'shoulder_press', 'lateral_raise', 'triceps_pushdown', 'back_ext', 'leg_raise', 'plank'],
  },
};

const rep3 = (w, r) => [1, 2, 3].map(() => (w === undefined ? { r } : { w, r }));

const SEED_SESSIONS = [
  {
    id: 's-2026-11-10', date: '2026-11-10', plan: 'A', ex: {},
    run: { sec: 630, km: 1.4, kcal: 91 }, feel: 'מצוין', note: '',
  },
  {
    id: 's-2026-11-14', date: '2026-11-14', plan: 'B',
    ex: {
      squat: { name: 'סקוואט עם מוט', sets: rep3(0, 12), note: '' },
      leg_raise: { name: 'הרמות רגליים בשכיבה', sets: rep3(undefined, 12), note: 'קל' },
      leg_ext: { name: 'פשיטת ברכיים במכונה', sets: rep3(35, 12), note: 'מאתגר בסוף' },
      back_ext: { name: 'פשיטת גב (היפר-אקסטנשן)', sets: [], note: 'בוצע' },
      leg_curl: { name: 'כפיפת ברכיים בישיבה במכונה', sets: rep3(42, 12), note: '' },
      plank: { name: 'פלאנק', sets: rep3(undefined, 30), note: '' },
      calf_raise: { name: 'תאומים בישיבה', sets: [{ w: 10, r: null }], note: 'קל' },
    },
    run: { sec: 600, km: 1.32, kcal: 96 }, feel: '', note: '',
  },
];
