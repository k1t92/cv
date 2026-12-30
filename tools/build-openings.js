// Собирает chess-openings.json для chess.html из базы дебютов Lichess (CC0):
// https://github.com/lichess-org/chess-openings — файлы a.tsv … e.tsv.
// Запуск (нужен chess.js: npm i chess.js@1.4.0): node tools/build-openings.js <папка с tsv> > chess-openings.json
'use strict';
const fs = require('fs');
const path = require('path');
const { Chess } = require('chess.js');

// Русские названия семейств дебютов; что не переведено — остаётся по-английски
const RU = {
  'Sicilian Defense': 'Сицилианская защита', 'Ruy Lopez': 'Испанская партия', 'French Defense': 'Французская защита',
  "Queen's Gambit Declined": 'Отказанный ферзевый гамбит', "Queen's Gambit Accepted": 'Принятый ферзевый гамбит', "Queen's Gambit": 'Ферзевый гамбит',
  'Italian Game': 'Итальянская партия', 'English Opening': 'Английское начало', "King's Gambit Accepted": 'Принятый королевский гамбит',
  "King's Gambit Declined": 'Отказанный королевский гамбит', "King's Gambit": 'Королевский гамбит', "King's Indian Defense": 'Староиндийская защита',
  "King's Indian Attack": 'Староиндийская атака', 'Caro-Kann Defense': 'Защита Каро — Канн', 'Nimzo-Indian Defense': 'Защита Нимцовича',
  "Queen's Pawn Game": 'Ферзевый дебют', 'Semi-Slav Defense': 'Полуславянская защита', 'Slav Defense': 'Славянская защита',
  'Dutch Defense': 'Голландская защита', 'Benoni Defense': 'Защита Бенони', 'Grünfeld Defense': 'Защита Грюнфельда',
  'Neo-Grünfeld Defense': 'Неогрюнфельд', "Queen's Indian Defense": 'Новоиндийская защита', 'Alekhine Defense': 'Защита Алехина',
  'Scotch Game': 'Шотландская партия', 'Indian Defense': 'Индийская защита', "Petrov's Defense": 'Русская партия',
  'Four Knights Game': 'Партия четырёх коней', 'Three Knights Opening': 'Партия трёх коней', 'Zukertort Opening': 'Дебют Цукерторта',
  'Scandinavian Defense': 'Скандинавская защита', 'Philidor Defense': 'Защита Филидора', 'Réti Opening': 'Дебют Рети',
  'Nimzowitsch Defense': 'Защита Нимцовича 1…Кc6', 'Vienna Game': 'Венская партия', 'Vienna Gambit': 'Венский гамбит',
  "Bishop's Opening": 'Дебют слона', 'Modern Defense': 'Современная защита', "King's Pawn Game": 'Дебют королевской пешки',
  'Van Geet Opening': 'Дебют Ван Геета', 'Catalan Opening': 'Каталонское начало', 'Pirc Defense': 'Защита Пирца — Уфимцева',
  'Bird Opening': 'Дебют Бёрда', 'Tarrasch Defense': 'Защита Тарраша', 'Polish Opening': 'Дебют Сокольского',
  'Blackmar-Diemer Gambit': 'Гамбит Блекмара — Димера', 'Blackmar-Diemer Gambit Accepted': 'Гамбит Блекмара — Димера',
  'Blackmar-Diemer Gambit Declined': 'Гамбит Блекмара — Димера', 'Bogo-Indian Defense': 'Защита Боголюбова',
  'Hungarian Opening': 'Венгерское начало', 'Grob Opening': 'Дебют Гроба', 'Nimzo-Larsen Attack': 'Дебют Нимцовича — Ларсена',
  'Center Game': 'Центральный дебют', 'Latvian Gambit': 'Латышский гамбит', 'Latvian Gambit Accepted': 'Латышский гамбит',
  'Ponziani Opening': 'Дебют Понциани', 'Old Indian Defense': 'Старая индийская защита', 'Trompowsky Attack': 'Атака Тромповского',
  'Benko Gambit': 'Волжский гамбит', 'Benko Gambit Accepted': 'Волжский гамбит', 'Benko Gambit Declined': 'Волжский гамбит',
  'Englund Gambit': 'Гамбит Энглунда', 'Englund Gambit Declined': 'Гамбит Энглунда', 'Englund Gambit Complex': 'Гамбит Энглунда',
  'Richter-Veresov Attack': 'Атака Рихтера — Вересова', 'Owen Defense': 'Защита Оуэна', 'English Defense': 'Английская защита',
  'Torre Attack': 'Атака Торре', 'London System': 'Лондонская система', 'Colle System': 'Система Колле',
  'Budapest Defense': 'Будапештский гамбит', 'Danish Gambit': 'Датский гамбит', 'Danish Gambit Accepted': 'Датский гамбит',
  'Elephant Gambit': 'Гамбит слона', 'Rat Defense': 'Защита «Крыса»', 'Pterodactyl Defense': 'Защита «Птеродактиль»',
  'Amar Opening': 'Дебют Амара', 'Ware Opening': 'Дебют Уэра', 'Kádas Opening': 'Дебют Кадаша', 'Rubinstein Opening': 'Дебют Рубинштейна',
  'Robatsch Defense': 'Защита Робача', 'Mieses Opening': 'Дебют Мизеса', 'Saragossa Opening': 'Сарагосское начало',
  'Clemenz Opening': 'Дебют Клеменца', 'Sodium Attack': 'Дебют Дюраса', 'Anderssen Opening': 'Дебют Андерсена',
  'Barnes Opening': 'Дебют Барнса', 'Borg Defense': 'Защита Борга', 'St. George Defense': 'Защита Святого Георгия',
  'Lion Defense': 'Защита «Лев»', 'Czech Defense': 'Чешская защита', 'Gunderam Defense': 'Защита Гундерама',
  'Portuguese Opening': 'Португальский дебют', 'Bongcloud Attack': 'Бонгклауд', 'Semi-Slav Defense Accepted': 'Полуславянская защита',
  "King's Pawn Opening": 'Дебют королевской пешки', "King's Knight Opening": 'Дебют королевского коня',
  "Van't Kruijs Opening": 'Дебют Ван-т-Крюйса', 'Rapport-Jobava System': 'Система Рапорта — Жобавы',
  'Blumenfeld Countergambit': 'Гамбит Блюменфельда', "Anderssen's Opening": 'Дебют Андерсена', 'English Orangutan': 'Дебют Сокольского',
  'Horwitz Defense': 'Защита Горвица', 'Kangaroo Defense': 'Защита «Кенгуру»', 'Polish Defense': 'Польская защита',
  'Zukertort Defense': 'Защита Цукерторта',
  'Tennison Gambit': 'Гамбит Теннисона', 'Elephant Gambit Accepted': 'Гамбит слона', 'Mikenas Defense': 'Защита Микенаса',
};
const key = fen => fen.split(' ').slice(0, 4).join(' ');
function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }

const dir = process.argv[2];
const names = [], nameIdx = new Map(), pos = {};
const untranslated = new Map();
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  for (const line of fs.readFileSync(path.join(dir, f + '.tsv'), 'utf8').split('\n').slice(1)) {
    if (!line.trim()) continue;
    const [eco, name, pgn] = line.split('\t');
    const family = name.split(':')[0].split(',')[0].trim();
    const ru = RU[family] || family;
    if (!RU[family]) untranslated.set(family, (untranslated.get(family) || 0) + 1);
    if (!nameIdx.has(ru)) { nameIdx.set(ru, names.length); names.push(ru); }
    const ch = new Chess();
    const sans = pgn.replace(/\d+\.\s*/g, '').trim().split(/\s+/);
    for (const san of sans) {
      ch.move(san);
      const k = hash(key(ch.fen()));
      if (!(k in pos)) pos[k] = -1;
    }
    pos[hash(key(ch.fen()))] = nameIdx.get(ru); // названа позиция, которой вариант заканчивается
  }
}
process.stdout.write(JSON.stringify({ names, p: pos }));
console.error('позиций:', Object.keys(pos).length, 'названий:', names.length, 'без перевода:', [...untranslated].sort((a, b) => b[1] - a[1]).slice(0, 15));
