// Генерирует src/data/usda-seed.json из USDA National Nutrient Database for Standard Reference, Release 28
// (пакет fda-nutrient-database, файл ABBREV.txt). Запуск: node scripts/build-usda-seed.mjs
//
// Значения НЕ редактируются вручную. Единственное преобразование: углеводы приводятся к
// европейской конвенции (как на польских этикетках) — «węglowodany» без клетчатки:
// carbs = Carbohydrt (by difference) − Fiber_TD. Калории — как в USDA.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve("fda-nutrient-database/package.json"));
const abbrev = readFileSync(join(pkgDir, "data", "ABBREV.txt"), "latin1");

const rows = new Map();
for (const line of abbrev.split(/\r?\n/)) {
  if (!line) continue;
  const f = line.split("^").map((s) => s.replace(/^~|~$/g, ""));
  rows.set(f[0], f);
}

// [NDB, nazwa PL, kategoria, stan, opis USDA (do sprawdzenia)]
const MAP = [
  // zboża
  ["20444", "Ryż biały długoziarnisty, suchy", "zbozowe", "dry", "Rice, white, long-grain, regular, raw, unenriched"],
  ["20445", "Ryż biały długoziarnisty, ugotowany", "zbozowe", "cooked", "Rice, white, long-grain, regular, unenriched, cooked without salt"],
  ["20036", "Ryż brązowy, suchy", "zbozowe", "dry", "Rice, brown, long-grain, raw"],
  ["20037", "Ryż brązowy, ugotowany", "zbozowe", "cooked", "Rice, brown, long-grain, cooked"],
  ["08120", "Płatki owsiane, suche", "zbozowe", "dry", "Cereals, oats, regular and quick, not fortified, dry"],
  ["20009", "Kasza gryczana prażona, sucha", "zbozowe", "dry", "Buckwheat groats, roasted, dry"],
  ["20010", "Kasza gryczana, ugotowana", "zbozowe", "cooked", "Buckwheat groats, roasted, cooked"],
  ["20012", "Bulgur, suchy", "zbozowe", "dry", "Bulgur, dry"],
  ["20013", "Bulgur, ugotowany", "zbozowe", "cooked", "Bulgur, cooked"],
  ["20420", "Makaron pszenny, suchy", "zbozowe", "dry", "Pasta, dry, unenriched"],
  ["20421", "Makaron pszenny, ugotowany", "zbozowe", "cooked", "Pasta, cooked, unenriched, without added salt"],
  ["18075", "Chleb pełnoziarnisty", "zbozowe", "as_sold", "Bread, whole-wheat, commercially prepared"],
  ["18060", "Chleb żytni", "zbozowe", "as_sold", "Bread, rye"],
  ["18069", "Chleb pszenny biały", "zbozowe", "as_sold", "Bread, white, commercially prepared"],
  ["18364", "Tortilla pszenna", "zbozowe", "as_sold", "Tortillas, ready-to-bake or -fry, flour"],
  // warzywa skrobiowe
  ["11352", "Ziemniaki, surowe", "warzywa", "raw", "Potatoes, flesh and skin, raw"],
  ["11367", "Ziemniaki gotowane, bez skórki", "warzywa", "cooked", "Potatoes, boiled, cooked without skin, flesh, without salt"],
  ["11507", "Bataty, surowe", "warzywa", "raw", "Sweet potato, raw, unprepared"],
  ["11508", "Bataty pieczone", "warzywa", "cooked", "Sweet potato, cooked, baked in skin, flesh, without salt"],
  // mięso
  ["05062", "Pierś z kurczaka, surowa", "mieso", "raw", "Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw"],
  ["05064", "Pierś z kurczaka, pieczona", "mieso", "cooked", "Chicken, broilers or fryers, breast, meat only, cooked, roasted"],
  ["05096", "Udko z kurczaka bez skóry, surowe", "mieso", "raw", "Chicken, broilers or fryers, dark meat, thigh, meat only, raw"],
  ["05098", "Udko z kurczaka bez skóry, pieczone", "mieso", "cooked", "Chicken, broilers or fryers, thigh, meat only, cooked, roasted"],
  ["05219", "Pierś z indyka, surowa", "mieso", "raw", "Turkey, breast, from whole bird, meat only, raw"],
  ["05220", "Pierś z indyka, pieczona", "mieso", "cooked", "Turkey, breast, from whole bird, meat only, roasted"],
  ["23562", "Wołowina mielona 10% tł., surowa", "mieso", "raw", "Beef, ground, 90% lean meat / 10% fat, raw"],
  ["23565", "Wołowina mielona 10% tł., smażona", "mieso", "cooked", "Beef, ground, 90% lean meat / 10% fat, crumbles, cooked, pan-browned"],
  // ryby
  ["15236", "Łosoś atlantycki hodowlany, surowy", "ryby", "raw", "Fish, salmon, Atlantic, farmed, raw"],
  ["15237", "Łosoś atlantycki hodowlany, pieczony", "ryby", "cooked", "Fish, salmon, Atlantic, farmed, cooked, dry heat"],
  ["15015", "Dorsz atlantycki, surowy", "ryby", "raw", "Fish, cod, Atlantic, raw"],
  ["15016", "Dorsz atlantycki, pieczony", "ryby", "cooked", "Fish, cod, Atlantic, cooked, dry heat"],
  ["15121", "Tuńczyk w sosie własnym, odsączony", "ryby", "as_sold", "Fish, tuna, light, canned in water, drained solids"],
  ["15046", "Makrela atlantycka, surowa", "ryby", "raw", "Fish, mackerel, Atlantic, raw"],
  // nabiał i jajka
  ["01123", "Jajko całe, surowe", "nabial", "raw", "Egg, whole, raw, fresh"],
  ["01129", "Jajko gotowane na twardo", "nabial", "cooked", "Egg, whole, cooked, hard-boiled"],
  ["01124", "Białko jaja, surowe", "nabial", "raw", "Egg, white, raw, fresh"],
  ["01125", "Żółtko jaja, surowe", "nabial", "raw", "Egg, yolk, raw, fresh"],
  ["01016", "Serek wiejski 1% tł. (cottage)", "nabial", "as_sold", "Cheese, cottage, lowfat, 1% milkfat"],
  ["01012", "Serek wiejski (cottage), pełnotłusty", "nabial", "as_sold", "Cheese, cottage, creamed, large or small curd"],
  ["01256", "Jogurt grecki naturalny 0%", "nabial", "as_sold", "Yogurt, Greek, plain, nonfat"],
  ["01116", "Jogurt naturalny pełnotłusty", "nabial", "as_sold", "Yogurt, plain, whole milk"],
  ["01079", "Mleko 2%", "nabial", "as_sold", "Milk, reduced fat, fluid, 2% milkfat"],
  ["01082", "Mleko 1%", "nabial", "as_sold", "Milk, lowfat, fluid, 1% milkfat"],
  ["01022", "Ser gouda", "nabial", "as_sold", "Cheese, gouda"],
  ["01028", "Mozzarella półtłusta", "nabial", "as_sold", "Cheese, mozzarella, part skim milk"],
  ["01033", "Parmezan", "nabial", "as_sold", "Cheese, parmesan, hard"],
  ["01019", "Ser feta", "nabial", "as_sold", "Cheese, feta"],
  ["01037", "Ricotta półtłusta", "nabial", "as_sold", "Cheese, ricotta, part skim milk"],
  ["01056", "Śmietana kwaśna", "nabial", "as_sold", "Cream, sour, cultured"],
  ["14066", "Odżywka białkowa (serwatkowa)", "inne", "as_sold", "Beverages, Protein powder whey based"],
  // strączkowe
  ["16069", "Soczewica, sucha", "inne", "dry", "Lentils, raw"],
  ["16070", "Soczewica, ugotowana", "inne", "cooked", "Lentils, mature seeds, cooked, boiled, without salt"],
  ["16145", "Fasola czerwona z puszki, odsączona", "inne", "as_sold", "Beans, kidney, red, mature seeds, canned, drained solids"],
  ["16056", "Ciecierzyca, sucha", "inne", "dry", "Chickpeas (garbanzo beans, bengal gram), mature seeds, raw"],
  ["16057", "Ciecierzyca, ugotowana", "inne", "cooked", "Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt"],
  // warzywa
  ["11205", "Ogórek ze skórką", "warzywa", "as_sold", "Cucumber, with peel, raw"],
  ["11529", "Pomidor (także koktajlowy)", "warzywa", "as_sold", "Tomatoes, red, ripe, raw, year round average"],
  ["11090", "Brokuł, surowy", "warzywa", "as_sold", "Broccoli, raw"],
  ["11821", "Papryka czerwona", "warzywa", "as_sold", "Peppers, sweet, red, raw"],
  ["11124", "Marchew", "warzywa", "as_sold", "Carrots, raw"],
  ["11282", "Cebula", "warzywa", "as_sold", "Onions, raw"],
  ["11215", "Czosnek", "warzywa", "as_sold", "Garlic, raw"],
  ["11477", "Cukinia", "warzywa", "as_sold", "Squash, summer, zucchini, includes skin, raw"],
  ["11457", "Szpinak", "warzywa", "as_sold", "Spinach, raw"],
  ["11252", "Sałata lodowa", "warzywa", "as_sold", "Lettuce, iceberg (includes crisphead types), raw"],
  ["11260", "Pieczarki", "warzywa", "as_sold", "Mushrooms, white, raw"],
  ["11135", "Kalafior", "warzywa", "as_sold", "Cauliflower, raw"],
  ["11052", "Fasolka szparagowa", "warzywa", "as_sold", "Beans, snap, green, raw"],
  ["11312", "Groszek zielony mrożony", "warzywa", "as_sold", "Peas, green, frozen, unprepared"],
  ["11172", "Kukurydza z puszki, odsączona", "warzywa", "as_sold", "Corn, sweet, yellow, canned, whole kernel, drained solids"],
  // owoce
  ["09040", "Banan", "owoce", "as_sold", "Bananas, raw"],
  ["09003", "Jabłko ze skórką", "owoce", "as_sold", "Apples, raw, with skin"],
  ["09050", "Borówki amerykańskie", "owoce", "as_sold", "Blueberries, raw"],
  ["09316", "Truskawki", "owoce", "as_sold", "Strawberries, raw"],
  ["09302", "Maliny", "owoce", "as_sold", "Raspberries, raw"],
  ["09200", "Pomarańcza", "owoce", "as_sold", "Oranges, raw, all commercial varieties"],
  ["09148", "Kiwi", "owoce", "as_sold", "Kiwifruit, green, raw"],
  ["09252", "Gruszka", "owoce", "as_sold", "Pears, raw"],
  ["09132", "Winogrona", "owoce", "as_sold", "Grapes, red or green (European type"],
  // tłuszcze, orzechy
  ["04053", "Oliwa z oliwek", "tluszcze", "as_sold", "Oil, olive, salad or cooking"],
  ["01145", "Masło niesolone", "tluszcze", "as_sold", "Butter, without salt"],
  ["09037", "Awokado", "tluszcze", "as_sold", "Avocados, raw, all commercial varieties"],
  ["12061", "Migdały", "tluszcze", "as_sold", "Nuts, almonds"],
  ["12155", "Orzechy włoskie", "tluszcze", "as_sold", "Nuts, walnuts, english"],
  ["12087", "Orzechy nerkowca", "tluszcze", "as_sold", "Nuts, cashew nuts, raw"],
  ["16398", "Masło orzechowe bez soli", "tluszcze", "as_sold", "Peanut butter, smooth style, without salt"],
  ["12006", "Nasiona chia", "tluszcze", "as_sold", "Seeds, chia seeds, dried"],
  ["12220", "Siemię lniane", "tluszcze", "as_sold", "Seeds, flaxseed"],
  // inne
  ["19296", "Miód", "inne", "as_sold", "Honey"],
];

const des = readFileSync(join(pkgDir, "data", "FOOD_DES.txt"), "latin1");
const longDesc = new Map(des.split(/\r?\n/).filter(Boolean).map((l) => {
  const f = l.split("^").map((s) => s.replace(/^~|~$/g, ""));
  return [f[0], f[2]];
}));

const num = (s) => (s === "" || s == null ? null : Number(s));
const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const out = [];
const errors = [];
for (const [ndb, name, category, basis, expect] of MAP) {
  const f = rows.get(ndb);
  const ld = longDesc.get(ndb);
  if (!f || !ld) { errors.push(`${ndb}: нет в SR28`); continue; }
  if (!ld.startsWith(expect)) errors.push(`${ndb}: ожидалось «${expect}», в USDA «${ld}»`);
  const kcal = num(f[3]), protein = num(f[4]), fat = num(f[5]), carbDiff = num(f[7]), fiber = num(f[8]), sugars = num(f[9]);
  const carbs = carbDiff == null ? null : Math.max(0, carbDiff - (fiber ?? 0));
  out.push({
    seed_key: `usda-sr28:${ndb}`,
    name_pl: name,
    category,
    nutrition_basis: basis,
    kcal: r1(kcal), protein: r1(protein), fat: r1(fat), carbs: r1(carbs), sugars: r1(sugars), fiber: r1(fiber),
    source_note: `USDA SR28 #${ndb}: ${ld}`.slice(0, 200),
  });
}
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
const seen = new Set();
for (const p of out) { if (seen.has(p.name_pl)) { console.error("дубль", p.name_pl); process.exit(1); } seen.add(p.name_pl); }
writeFileSync(new URL("../src/data/usda-seed.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(`OK: ${out.length} продуктов`);
