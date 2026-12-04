/**
 * Упражнения, для которых есть фото техники (2 кадра) в public/exercises/<id>-{0,1}.jpg.
 * Источник: free-exercise-db, public domain (github.com/yuhonas/free-exercise-db).
 * Пары проверены вручную; обновлять вместе с scripts/fetch_photos.py.
 */
export const PHOTO_IDS = new Set([
  "bench-press", "smith-bench", "incline-db-press", "machine-chest-press", "incline-smith-press", "pec-deck",
  "cable-crossover", "lat-pulldown", "db-row", "machine-row", "seated-cable-row", "db-lateral-raise",
  "db-shoulder-press", "ez-curl", "db-hammer-curl", "triceps-pushdown", "overhead-ext", "back-squat",
  "smith-squat", "leg-press", "rdl", "leg-extension", "seated-leg-curl", "lying-leg-curl", "reverse-lunge",
  "hip-thrust", "back-extension", "standing-calf-raise", "seated-calf-raise",
  "db-curl", "barbell-curl", "db-overhead-ext", "db-shrug", "hip-adduction",
  "goblet-squat", "db-rdl", "hip-abduction", "cable-kickback", "machine-crunch",
]);

export const photoUrl = (id: string, frame: 0 | 1) => `exercises/${id}-${frame}.jpg`;
export const PHOTO_CREDIT = "Фото: free-exercise-db (public domain)";
