// Разбор текста «что я съел» прямо в браузере, без ИИ и без платных ключей.
// Текст → позиции → количество (граммы, штуки, ложки, тарелки…) → поиск продукта или блюда
// в базе пользователя по названию (русские слова переводятся в польские через словарь).
// КБЖУ дальше считается из базы. Всё, что не распознано, показывается как «нет в базе».

import type { Category, NutritionBasis } from "./types";

export interface LPProduct {
  id: string;
  name_pl: string;
  brand: string | null;
  category: Category;
  nutrition_basis: NutritionBasis;
}
export interface LPDish {
  id: string;
  name: string;
  dish_items: { product_id: string; grams: number }[];
}

export type ParsedItem =
  | { type: "product"; fragment: string; product_id: string; grams: number; state: "basis" | "cooked"; guessed: boolean; dish?: string }
  | { type: "missing"; fragment: string; search: string };

/** нижний регистр, ё→е, без польских диакритик */
export function norm(s: string): string {
  return s.toLowerCase().replace(/ё/g, "е").replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

// ───────────── словарь: начало русского слова → польские основы, которые ищем в названиях
// Каждый вариант — набор основ через пробел, которые все должны быть в названии; варианты — «или».
// Порядок важен: более длинные и конкретные основы раньше.
const RU_PL: [string, string[]][] = [
  ["бедр", ["udko"]], ["окорочк", ["udko"]], ["голен", ["udko"]],
  ["грудк", ["piers"]], ["филе", ["piers"]],
  ["курин", ["kurcz"]], ["куриц", ["kurcz"]], ["курочк", ["kurcz"]], ["курятин", ["kurcz"]], ["кура", ["kurcz"]], ["куры", ["kurcz"]], ["курой", ["kurcz"]], ["куру", ["kurcz"]],
  ["индейк", ["indyk"]], ["индюш", ["indyk"]], ["индюк", ["indyk"]],
  ["говяж", ["wolow"]], ["говяд", ["wolow"]], ["фарш", ["mielon"]],
  ["лосос", ["losos"]], ["семг", ["losos"]], ["форел", ["losos"]],
  ["треск", ["dorsz"]], ["тунец", ["tunczyk"]], ["тунц", ["tunczyk"]], ["скумбри", ["makrel"]],
  ["яичниц", ["jajk"]], ["омлет", ["jajk"]], ["яйц", ["jajk"]], ["яиц", ["jajk"]], ["яйко", ["jajk"]],
  ["белк", ["bialko"]], ["белок", ["bialko"]], ["желтк", ["zoltko"]], ["желток", ["zoltko"]],
  ["творож", ["serek wiejsk"]], ["творог", ["serek wiejsk"]], ["зернен", ["serek wiejsk"]], ["коттедж", ["cottage"]],
  ["греческ", ["grecki"]], ["йогурт", ["jogurt"]],
  ["молок", ["mleko"]], ["молоч", ["mleko"]],
  ["моцарел", ["mozzarell"]], ["пармезан", ["parmezan"]], ["фет", ["feta"]], ["рикотт", ["ricott"]], ["гауд", ["gouda"]],
  ["сыр", ["ser"]], ["сметан", ["smietan"]],
  ["протеин", ["odzywk"]], ["сывороточ", ["serwatk"]], ["изолят", ["odzywk"]],
  ["чечевиц", ["soczewic"]], ["стручков", ["fasolka szparag"]], ["фасол", ["fasol"]], ["нут", ["ciecierzyc"]],
  ["огур", ["ogor"]], ["помидор", ["pomidor"]], ["томат", ["pomidor"]], ["черри", ["pomidor"]],
  ["брок", ["brokul"]], ["перец", ["papryk"]], ["перц", ["papryk"]], ["паприк", ["papryk"]],
  ["морков", ["marchew", "marchw"]], ["лук", ["cebul"]], ["чеснок", ["czosnek"]], ["кабач", ["cukini"]], ["цукин", ["cukini"]],
  ["шпинат", ["szpinak"]], ["салат", ["salat"]], ["шампин", ["pieczark"]], ["гриб", ["pieczark"]],
  ["цветн", ["kalafior"]], ["капуст", ["kalafior"]], ["горош", ["groszek"]], ["кукуруз", ["kukurydz"]],
  ["банан", ["banan"]], ["яблок", ["jablk"]], ["яблоч", ["jablk"]], ["черник", ["borowk"]], ["голубик", ["borowk"]],
  ["клубник", ["truskawk"]], ["малин", ["malin"]], ["апельсин", ["pomarancz"]], ["киви", ["kiwi"]], ["груш", ["gruszk"]], ["виноград", ["winogron"]],
  ["оливков", ["oliwa"]], ["авокадо", ["awokado"]],
  ["миндал", ["migdal"]], ["грецк", ["wloski"]], ["кешью", ["nerkowc"]], ["орех", ["orzech"]], ["арахис", ["orzechow"]],
  ["чиа", ["chia"]], ["льн", ["lnian"]], ["мед", ["miod"]], ["меда", ["miod"]],
  ["бур", ["brazow"]], ["рис", ["ryz"]],
  ["овсян", ["owsian"]], ["геркулес", ["owsian"]], ["овес", ["owsian"]],
  ["греч", ["gryczan"]], ["булгур", ["bulgur"]],
  ["макарон", ["makaron"]], ["спагетт", ["makaron"]], ["паст", ["makaron", "masl orzech"]], ["лапш", ["makaron"]],
  ["ржан", ["zytni"]], ["цельнозерн", ["pelnoziarn"]], ["хлеб", ["chleb"]], ["батон", ["chleb pszenny"]], ["тост", ["chleb"]],
  ["тортиль", ["tortill"]], ["лаваш", ["tortill"]],
  ["картош", ["ziemniak"]], ["картоф", ["ziemniak"]], ["пюре", ["ziemniak"]],
  ["батат", ["batat"]],
  ["сливочн", ["masl"]], ["масл", ["masl", "oliwa"]],
];

/** слова о готовности, количестве и связки — в названии продукта не участвуют */
const COOKED = /^(варен|варён|отварн|готов|жарен|запечен|запечён|печен|тушен|гриль|ugotow|gotow|piecz|smaz|duszon)/;
const RAW = /^(сыр(ой|ая|ое|ых|ого|ую)$|сух|surow|such)/;
const STOP = new Set(
  "и с со на в из по для без или а также еще ещё немного чуть пару пара около примерно грамм граммов грамма гр г кг мл л штук штуки штука шт порция порции порцию тарелка тарелки тарелку миска миски миску стакан стакана кружка кружки ложка ложки ложку столовая столовые столовой чайная чайные чайной горсть горсти кусок куска кусочек кусочка кусочков ломтик ломтика ломтиков упаковка упаковки банка банки съел съела поел поела ел ела выпил выпила на_завтрак завтрак обед ужин перекус i z ze w na oraz g gr kg ml szt sztuki sztuk porcja garsc lyzka lyzki szklanka kromka kromki".split(" "),
);

const WORD_NUM: Record<string, number> = {
  один: 1, одна: 1, одно: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10,
  пол: 0.5, половина: 0.5, половину: 0.5, полтора: 1.5, полторы: 1.5, пара: 2, пару: 2, jeden: 1, jedna: 1, dwa: 2, dwie: 2, trzy: 3,
};

// вес одной штуки (г, съедобная часть) по основе польского названия
const PIECE: [string, number][] = [
  ["bialko", 33], ["zoltko", 17], ["jajk", 50], ["banan", 120], ["jablk", 180], ["pomarancz", 150], ["kiwi", 75], ["gruszk", 170],
  ["pomidor", 120], ["ogor", 150], ["papryk", 150], ["marchew", 70], ["cebul", 100], ["czosnek", 5], ["awokado", 150],
  ["ziemniak", 150], ["batat", 250], ["tortill", 60], ["chleb", 35], ["piers", 200], ["udko", 100], ["cukini", 250],
];

// контейнеры: «тарелка», «стакан», «ложка» → граммы
function containerGrams(tokens: string[], p: LPProduct): number | null {
  const has = (re: RegExp) => tokens.some((t) => re.test(t));
  if (has(/^(чайн|lyzeczk)/)) return 5;
  if (has(/^(ложк|lyzk)/)) return /^(maslo|oliwa|miod)/.test(norm(p.name_pl)) ? 10 : 15;
  if (has(/^(стакан|кружк|szklank|kubek)/)) return 250;
  if (has(/^(горст|garsc)/)) return 30;
  if (has(/^(тарелк|миск|talerz|misk)/)) return p.nutrition_basis === "dry" || p.nutrition_basis === "raw" ? null : 300;
  if (has(/^(ломтик|кусоч|кусок|kromk|plaster)/)) return p.category === "nabial" ? 20 : 35;
  if (has(/^(скуп|мерн|scoop)/)) return 30;
  return null;
}

// обычная порция, если вес не указан
function defaultPortion(p: LPProduct, cooked: boolean): number {
  const n = norm(p.name_pl);
  if (/odzywk/.test(n)) return 30;
  if (/^(oliwa|maslo niesol|maslo$)/.test(n) || /olej/.test(n)) return 10;
  if (/miod|maslo orzech/.test(n)) return 20;
  if (/mleko/.test(n)) return 250;
  if (/serek|jogurt|skyr/.test(n)) return 200;
  if (/^ser |mozzarell|parmezan|feta|gouda|ricott/.test(n)) return 30;
  if (/smietan/.test(n)) return 30;
  if (/chia|lnian/.test(n)) return 10;
  switch (p.category) {
    case "zbozowe": return p.nutrition_basis === "dry" ? (cooked ? 250 : 80) : p.nutrition_basis === "cooked" ? 250 : 80;
    case "mieso": case "ryby": return 150;
    case "warzywa": return 150;
    case "owoce": return 150;
    case "tluszcze": return 10;
    case "przekaski": return 30;
    default: return 100;
  }
}

interface Qty { grams: number | null; count: number | null }

/** Вытащить количество из фрагмента и вернуть оставшиеся слова. */
export function extractQty(fragment: string): { qty: Qty; words: string[]; cooked: boolean; raw: boolean } {
  const t = norm(fragment);
  let grams: number | null = null, count: number | null = null;
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(кг|kg|килограмм[а-я]*|грамм[а-я]*|гр?(?![а-я])|gram[a-z]*|gr?(?![a-z])|мл|ml|литр[а-я]*|л(?![а-я])|l(?![a-z])|шт[а-я]*|szt[a-z]*|x(?![a-z])|х(?![а-я]))?/);
  if (m) {
    const n = Number(m[1].replace(",", "."));
    const u = m[2] ?? "";
    if (/^(кг|kg|кило)/.test(u)) grams = n * 1000;
    else if (/^(л|l|литр)$|^литр/.test(u)) grams = n * 1000;
    else if (/^(г|g|гр|gr|грамм|gram|мл|ml)/.test(u)) grams = n;
    else if (/^(шт|штук|szt|x|х)/.test(u)) count = n;
    else if (n > 20) grams = n; // «200 курицы» — граммы
    else count = n; // «2 яйца» — штуки
  }
  const raw = t.replace(/(\d+(?:[.,]\d+)?)/g, " ").split(/[^a-zа-я]+/).filter(Boolean);
  if (count == null && grams == null) for (const w of raw) if (WORD_NUM[w] != null) { count = WORD_NUM[w]; break; }
  // «тарелка гречки» — это готовая гречка
  const cooked = raw.some((w) => COOKED.test(w) || /^(тарелк|миск|talerz)/.test(w));
  const isRaw = raw.some((w) => RAW.test(w));
  const words = raw.filter((w) => w.length > 1 && !STOP.has(w) && WORD_NUM[w] == null && !COOKED.test(w) && !RAW.test(w));
  return { qty: { grams, count }, words, cooked, raw: isRaw };
}

/** Варианты основы для слова: польское слово как есть + перевод из словаря. */
function stems(w: string): string[][] {
  const out: string[][] = [];
  for (const [ru, pl] of RU_PL) if (w.startsWith(ru)) { for (const alt of pl) out.push(alt.split(" ")); break; }
  if (/^[a-z]+$/.test(w)) out.push([w.length > 5 ? w.slice(0, Math.max(4, w.length - 2)) : w]);
  return out;
}

const tokenize = (s: string) => norm(s).split(/[^a-z0-9а-я%]+/).filter((x) => x.length > 1);
const tokMatch = (nameToks: string[], stem: string) => nameToks.some((t) => t.startsWith(stem) || (stem.length >= 5 && stem.startsWith(t) && t.length >= 4));

/** Насколько название подходит под слова запроса: доля распознанных слов, 0…1. */
function score(name: string, words: string[]): number {
  const nt = tokenize(name);
  if (!words.length) return 0;
  let hit = 0, known = 0;
  for (const w of words) {
    const variants = stems(w);
    if (!variants.length) continue;
    known++;
    if (variants.some((v) => v.every((s) => tokMatch(nt, s)))) hit++;
  }
  if (!known || !hit) return 0;
  // все распознанные слова совпали — хорошо; неизвестные слова чуть снижают уверенность
  // при равенстве побеждает продукт, который раньше в списке (список отсортирован по названию)
  return hit / known - (words.length - known) * 0.05;
}

const isCookedName = (n: string) => /ugotow|gotowan|piecz|smaz|duszon/.test(norm(n));
const isRawName = (n: string) => /surow|such/.test(norm(n));

function bestProduct(words: string[], products: LPProduct[], cooked: boolean, raw: boolean, min = 0.6) {
  let best: LPProduct | null = null, bestS = 0;
  for (const p of products) {
    let s = score(`${p.name_pl} ${p.brand ?? ""}`, words);
    if (s <= 0) continue;
    if (cooked) s += isCookedName(p.name_pl) ? 0.1 : 0;
    else if (raw) s += isRawName(p.name_pl) ? 0.1 : 0;
    else s += isCookedName(p.name_pl) ? 0 : 0.05; // без уточнения — вариант «как на упаковке» (сухой/сырой)
    if (s > bestS) { best = p; bestS = s; }
  }
  return bestS >= min ? best : null;
}

function bestDish(words: string[], dishes: LPDish[]) {
  let best: LPDish | null = null, bestS = 0;
  for (const d of dishes) {
    const s = score(d.name, words);
    // блюдо — только если совпало хотя бы 2 слова (иначе «курица» превращалась бы в «курицу с рисом»)
    // и только если названы почти все части блюда: «йогурт с малиной» не превращается в блюдо с орехами и мёдом
    const dt = tokenize(d.name).filter((t) => t.length > 2 && !/^\d/.test(t));
    const hits = words.filter((w) => stems(w).some((v) => v.every((st) => tokMatch(dt, st)))).length;
    const covered = dt.filter((t) => words.some((w) => stems(w).some((v) => v.some((st) => t.startsWith(st))))).length / dt.length;
    if (hits >= 2 && covered >= 0.8 && s > bestS) { best = d; bestS = s; }
  }
  return bestS >= 0.75 ? best : null;
}

function pieceGrams(p: LPProduct): number | null {
  const n = norm(p.name_pl);
  for (const [stem, g] of PIECE) if (n.includes(stem)) return g;
  return null;
}

const round1 = (g: number) => Math.min(5000, Math.max(1, Math.round(g * 10) / 10));

/** Разбить текст на позиции: запятые, переносы, «и», «плюс». */
export function splitText(text: string): string[] {
  return text
    .split(/[\n,;+]|\s(?:а также|плюс|oraz)\s/i)
    .map((s) => s.trim())
    .filter((s) => /[a-zA-Zа-яА-ЯёЁąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/.test(s));
}

export function parseLocal(text: string, products: LPProduct[], dishes: LPDish[]): ParsedItem[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const usableDishes = dishes
    .map((d) => ({ ...d, dish_items: d.dish_items.map((i) => ({ product_id: i.product_id, grams: Number(i.grams) })) }))
    .filter((d) => d.dish_items.length && d.dish_items.every((i) => byId.has(i.product_id) && i.grams > 0));
  const out: ParsedItem[] = [];

  const handle = (fragment: string, allowSplit: boolean, fromSplit = false) => {
    const { qty, words, cooked, raw } = extractQty(fragment);
    if (!words.length) return;
    // 1. целое блюдо из базы
    const d = bestDish(words, usableDishes);
    if (d) {
      const def = d.dish_items.reduce((s, i) => s + i.grams, 0);
      const factor = qty.grams ? qty.grams / def : qty.count ?? 1;
      for (const i of d.dish_items) out.push({ type: "product", fragment, product_id: i.product_id, grams: round1(i.grams * factor), state: "basis", guessed: !qty.grams, dish: d.name });
      return;
    }
    // 2. весь фрагмент — один продукт («pierś z kurczaka pieczona»)
    const whole = bestProduct(words, products, cooked, raw, 0.99);
    // 3. «курица с рисом и огурцом» без блюда в базе — делим на части
    const SPLIT = /\s(?:с|со|и|i)\s/i;
    if (!whole && allowSplit && SPLIT.test(fragment)) {
      // вес, написанный один раз на всё («йогурт с малиной 250 г»), относится непонятно к чему — помечаем как угаданный
      fragment.split(SPLIT).forEach((p) => handle(p, false, qty.grams != null));
      return;
    }
    const p = whole ?? bestProduct(words, products, cooked, raw);
    if (!p) {
      out.push({ type: "missing", fragment, search: words.join(" ") });
      return;
    }
    const cookable = p.nutrition_basis === "dry" || p.nutrition_basis === "raw";
    const state: "basis" | "cooked" = cooked && cookable && !isCookedName(p.name_pl) ? "cooked" : "basis";
    let grams = qty.grams, guessed = false;
    if (grams == null && qty.count != null) {
      const per = containerGrams(words.length ? tokenize(fragment) : [], p) ?? pieceGrams(p) ?? defaultPortion(p, state === "cooked");
      grams = per * qty.count;
      guessed = true;
    }
    if (grams == null) {
      grams = containerGrams(tokenize(fragment), p) ?? pieceGrams(p) ?? defaultPortion(p, state === "cooked");
      guessed = true;
    }
    out.push({ type: "product", fragment, product_id: p.id, grams: round1(grams), state, guessed: guessed || fromSplit });
  };

  for (const f of splitText(text).slice(0, 40)) handle(f, true);
  return out;
}
