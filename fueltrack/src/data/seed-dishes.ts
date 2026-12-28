import type { MealKind } from "@/lib/types";

/**
 * Блюда-шаблоны из пищевых предпочтений Эрика. Граммовки — это порции по умолчанию,
 * а не пищевые данные: КБЖУ считается из продуктов справочника. Их можно править.
 * Ключи продуктов — номера USDA SR28 из usda-seed.json.
 */
export interface SeedDish {
  key: string;
  name: string;
  kind: MealKind;
  items: [ndb: string, grams: number][];
}

export const SEED_DISHES: SeedDish[] = [
  { key: "chicken-rice", name: "Kurczak z ryżem, ogórkiem i pomidorami", kind: "lunch", items: [["05064", 150], ["20445", 250], ["11205", 150], ["11529", 100], ["04053", 10]] },
  { key: "overnight-oats", name: "Overnight oats z jogurtem greckim i borówkami", kind: "breakfast", items: [["08120", 80], ["01256", 200], ["01079", 100], ["09050", 100], ["12006", 10], ["19296", 10]] },
  { key: "eggs-bread", name: "Jajecznica z 3 jaj, chleb i warzywa", kind: "breakfast", items: [["01123", 150], ["01145", 5], ["18075", 80], ["11529", 150], ["11205", 100]] },
  { key: "turkey-buckwheat", name: "Indyk z kaszą gryczaną i brokułem", kind: "dinner", items: [["05220", 150], ["20010", 250], ["11090", 150], ["04053", 10]] },
  { key: "beef-bulgur", name: "Wołowina mielona z bulgurem i papryką", kind: "dinner", items: [["23565", 150], ["20013", 250], ["11821", 100], ["11282", 50], ["04053", 10]] },
  { key: "pasta-chicken", name: "Makaron z kurczakiem, pomidorami i parmezanem", kind: "lunch", items: [["20421", 250], ["05064", 130], ["11529", 150], ["01033", 15], ["04053", 10]] },
  { key: "thigh-sweetpotato", name: "Udko z kurczaka z batatami i fasolką", kind: "dinner", items: [["05098", 150], ["11508", 300], ["11052", 150]] },
  { key: "potato-chicken", name: "Ziemniaki z kurczakiem i surówką z marchwi", kind: "lunch", items: [["11367", 300], ["05064", 150], ["11124", 100], ["01056", 30]] },
  { key: "tuna-rice", name: "Tuńczyk z ryżem, kukurydzą i ogórkiem", kind: "lunch", items: [["15121", 120], ["20445", 200], ["11172", 80], ["11205", 100]] },
  { key: "salmon-rice", name: "Łosoś z ryżem i brokułem", kind: "dinner", items: [["15237", 150], ["20445", 200], ["11090", 150]] },
  { key: "chili-rice", name: "Chili z wołowiną, fasolą i ryżem", kind: "dinner", items: [["23565", 120], ["16145", 120], ["20445", 200], ["11529", 150], ["11282", 50]] },
  { key: "cottage-bread", name: "Serek wiejski z chlebem żytnim i warzywami", kind: "breakfast", items: [["01016", 200], ["18060", 60], ["11205", 100], ["11529", 100]] },
  { key: "pb-banana", name: "Kanapki z masłem orzechowym i bananem", kind: "snack", items: [["18075", 70], ["16398", 30], ["09040", 120]] },
  { key: "protein-shake", name: "Shake białkowy z mlekiem i bananem", kind: "snack", items: [["14066", 30], ["01079", 300], ["09040", 120]] },
  { key: "yogurt-fruit", name: "Jogurt grecki z malinami i orzechami", kind: "snack", items: [["01256", 200], ["09302", 100], ["12155", 20], ["19296", 10]] },
];
