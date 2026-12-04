"""Скачивает фото техники (2 кадра) из free-exercise-db (public domain, github.com/yuhonas/free-exercise-db)
в public/exercises/<id>-0.jpg и -1.jpg, уменьшает до 600 px. Запуск: python3 scripts/fetch_photos.py
Соответствия проверены вручную по контактному листу; не добавляй сюда пары, не посмотрев на них."""
import io, os, urllib.request
from PIL import Image

SRC = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/{}/{}.jpg"
MAP = {
    "bench-press": "Barbell_Bench_Press_-_Medium_Grip", "smith-bench": "Smith_Machine_Bench_Press",
    "incline-db-press": "Incline_Dumbbell_Press", "machine-chest-press": "Leverage_Chest_Press",
    "incline-smith-press": "Smith_Machine_Incline_Bench_Press", "pec-deck": "Butterfly",
    "cable-crossover": "Cable_Crossover", "lat-pulldown": "Wide-Grip_Lat_Pulldown",
    "db-row": "One-Arm_Dumbbell_Row", "machine-row": "Leverage_Iso_Row", "seated-cable-row": "Seated_Cable_Rows",
    "db-lateral-raise": "Side_Lateral_Raise", "db-shoulder-press": "Seated_Dumbbell_Press",
    "ez-curl": "EZ-Bar_Curl", "db-hammer-curl": "Hammer_Curls",
    "triceps-pushdown": "Triceps_Pushdown_-_Rope_Attachment", "overhead-ext": "Cable_Rope_Overhead_Triceps_Extension",
    "back-squat": "Barbell_Squat", "smith-squat": "Smith_Machine_Squat", "leg-press": "Leg_Press",
    "rdl": "Romanian_Deadlift", "leg-extension": "Leg_Extensions", "seated-leg-curl": "Seated_Leg_Curl",
    "lying-leg-curl": "Lying_Leg_Curls", "reverse-lunge": "Dumbbell_Rear_Lunge", "hip-thrust": "Barbell_Hip_Thrust",
    "back-extension": "Hyperextensions_Back_Extensions", "standing-calf-raise": "Standing_Calf_Raises",
    "seated-calf-raise": "Seated_Calf_Raise",
    "db-curl": "Dumbbell_Bicep_Curl", "barbell-curl": "Barbell_Curl", "db-overhead-ext": "Seated_Triceps_Press",
    "db-shrug": "Dumbbell_Shrug", "hip-adduction": "Thigh_Adductor",
    "goblet-squat": "Goblet_Squat", "db-rdl": "Stiff-Legged_Dumbbell_Deadlift", "hip-abduction": "Thigh_Abductor",
    "cable-kickback": "One-Legged_Cable_Kickback", "machine-crunch": "Ab_Crunch_Machine",
}

out = os.path.join(os.path.dirname(__file__), "..", "public", "exercises")
os.makedirs(out, exist_ok=True)
for ex, folder in MAP.items():
    for i in (0, 1):
        dst = os.path.join(out, f"{ex}-{i}.jpg")
        if os.path.exists(dst):
            continue
        raw = urllib.request.urlopen(SRC.format(folder, i), timeout=30).read()
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        im = im.resize((600, round(im.height * 600 / im.width)), Image.LANCZOS)
        im.save(dst, "JPEG", quality=74, optimize=True, progressive=True)
print("ids:", ",".join(f'"{k}"' for k in MAP))
