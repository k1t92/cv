// Zadania do pisania i mówienia w formacie egzaminu C1 (treść oryginalna, nie są to zadania urzędowe).
// Pisanie: zdający wybiera JEDEN zestaw: zestaw 1 = dwa zadania (a ok. 120 słów, b ok. 280 słów), zestaw 2 lub 3 = jedno zadanie ok. 400 słów.
window.EGZ_PISANIE = [
  { id: "p1", zestawy: [
    { nr: 1, zadania: [
      { form: "List formalny (reklamacja)", slowa: 120, polecenie: "Kupił(a) Pan/Pani przez internet kurs językowy, który okazał się zupełnie inny niż w opisie (inny lektor, mniej godzin, brak materiałów). Proszę napisać list z reklamacją do organizatora i zażądać konkretnego rozwiązania." },
      { form: "Wypowiedź porównawcza", slowa: 280, polecenie: "Proszę porównać życie w dużym mieście i w małej miejscowości w Pana/Pani kraju. Proszę wziąć pod uwagę koszty, dostęp do usług i relacje międzyludzkie." }
    ]},
    { nr: 2, zadania: [{ form: "Rozprawka", slowa: 400, polecenie: "Czy rozwój sztucznej inteligencji jest dla ludzkości bardziej szansą, czy zagrożeniem? Proszę przedstawić argumenty i własne stanowisko." }] },
    { nr: 3, zadania: [{ form: "Opowiadanie", slowa: 400, polecenie: "Proszę napisać opowiadanie pod tytułem: „Ten jeden telefon zmienił wszystko”." }] }
  ]},
  { id: "p2", zestawy: [
    { nr: 1, zadania: [
      { form: "List formalny (prośba)", slowa: 120, polecenie: "Jest Pan/Pani mieszkańcem/mieszkanką osiedla, na którym brakuje placu zabaw i ławek. Proszę napisać list do burmistrza z prośbą o zagospodarowanie terenu zieleni." },
      { form: "Artykuł publicystyczny", slowa: 280, polecenie: "Proszę napisać artykuł do lokalnej gazety o tym, jak media społecznościowe zmieniły sposób, w jaki młodzi ludzie spędzają wolny czas." }
    ]},
    { nr: 2, zadania: [{ form: "Rozprawka", slowa: 400, polecenie: "„Praca daje człowiekowi przede wszystkim poczucie sensu, a nie pieniądze.” Proszę ustosunkować się do tego stwierdzenia." }] },
    { nr: 3, zadania: [{ form: "Recenzja", slowa: 400, polecenie: "Proszę napisać recenzję książki, filmu lub spektaklu, który skłonił Pana/Panią do refleksji nad współczesnym społeczeństwem." }] }
  ]},
  { id: "p3", zestawy: [
    { nr: 1, zadania: [
      { form: "List formalny (skarga)", slowa: 120, polecenie: "Od miesiąca autobus, którym dojeżdża Pan/Pani do pracy, regularnie się spóźnia lub nie przyjeżdża. Proszę napisać skargę do przedsiębiorstwa komunikacyjnego." },
      { form: "Wypowiedź argumentacyjna", slowa: 280, polecenie: "Czy szkoła powinna uczyć przede wszystkim praktycznych umiejętności, czy wiedzy ogólnej? Proszę uzasadnić swoje zdanie." }
    ]},
    { nr: 2, zadania: [{ form: "Esej", slowa: 400, polecenie: "Które wynalazki ostatnich stu lat najbardziej zmieniły codzienne życie ludzi? Proszę uzasadnić wybór." }] },
    { nr: 3, zadania: [{ form: "Tekst popularnonaukowy", slowa: 400, polecenie: "Proszę napisać tekst popularnonaukowy dla czytelników czasopisma o tym, dlaczego sen jest ważny dla zdrowia i nauki." }] }
  ]}
];

// Kryteria oceny pisania (C1): wykonanie zadania 0–10, bogactwo językowe 0–18, poprawność językowa 0–12 → 40 p.
window.KRYT_PISANIE = [
  { id: "wyk", nazwa: "Wykonanie zadania (treść, długość, forma, kompozycja)", max: 10, ru: "Раскрыта ли тема полностью, соблюдены объём, форма текста и композиция (вступление, развитие, вывод)." },
  { id: "bog", nazwa: "Bogactwo językowe", max: 18, ru: "Разнообразие лексики и грамматических конструкций, точность словоупотребления, отсутствие повторов." },
  { id: "pop", nazwa: "Poprawność językowa", max: 12, ru: "Грамматика, орфография и пунктуация. Ошибки, затрудняющие понимание, снижают оценку сильнее." }
];

// Mówienie: przygotowanie ok. 10 min, dwa zadania. Zadanie 1 — wypowiedź na podstawie materiału; zadanie 2 — A: streszczenie tekstu, B: opinia.
window.EGZ_MOWIENIE = [
  { id: "m1",
    z1: { tytul: "Wypowiedź na podstawie materiału", material: "Wyniki fikcyjnej ankiety „Jak pracujemy?” (1000 osób):\n• praca wyłącznie w biurze — 38%\n• praca hybrydowa — 41%\n• praca wyłącznie zdalna — 21%\nNa pytanie „Czy chciałbyś pracować tylko z domu?” TAK odpowiedziało 27%, NIE — 64%, nie wiem — 9%.", polecenie: "Proszę omówić dane, zinterpretować je i odnieść się do sytuacji w Pana/Pani kraju. Jak według Pana/Pani będzie wyglądać praca za dziesięć lat?" },
    z2: { tytul: "Streszczenie i opinia", tekst: "Coraz więcej miast wprowadza w centrum strefy ograniczonego ruchu samochodowego. Zwolennicy przekonują, że to jedyny sposób na czystsze powietrze i ciszę, a puste dotąd ulice szybko zapełniają się kawiarniami i pieszymi. Przeciwnicy podkreślają, że na zmianach tracą osoby starsze i mieszkańcy przedmieść, dla których samochód bywa jedynym wygodnym środkiem transportu, a drobni przedsiębiorcy obawiają się spadku liczby klientów.", polecenie: "A. Proszę streścić tekst. B. Proszę wyrazić i uzasadnić swoją opinię na temat poruszonego problemu." } },
  { id: "m2",
    z1: { tytul: "Wypowiedź na podstawie materiału", material: "Cytat: „Kto nie czyta, ten żyje tylko jedno życie.”", polecenie: "Proszę zinterpretować cytat. Jaką rolę odgrywa czytanie w życiu współczesnego człowieka? Czy inne formy kultury mogą je zastąpić?" },
    z2: { tytul: "Streszczenie i opinia", tekst: "W wielu szkołach rozważa się całkowity zakaz używania telefonów komórkowych na przerwach. Nauczyciele zauważają, że uczniowie, zamiast rozmawiać ze sobą, w milczeniu przeglądają media społecznościowe. Rodzice są podzieleni: część popiera zakaz, inni obawiają się, że stracą kontakt z dziećmi w razie nagłej sytuacji. Sami uczniowie twierdzą, że zakaz traktuje ich jak małe dzieci i nie uczy odpowiedzialnego korzystania z technologii.", polecenie: "A. Proszę streścić tekst. B. Proszę wyrazić i uzasadnić swoją opinię." } },
  { id: "m3",
    z1: { tytul: "Wypowiedź na podstawie materiału", material: "Opis zdjęcia: zatłoczona plaża nad morzem w sezonie; w tle wielkie hotele, na pierwszym planie śmieci przy koszu i tabliczka „Plaża zamknięta dla psów”.", polecenie: "Proszę opisać sytuację przedstawioną na zdjęciu i odnieść się do problemu turystyki masowej. Jakie rozwiązania mogłyby pogodzić interesy turystów i mieszkańców?" },
    z2: { tytul: "Streszczenie i opinia", tekst: "Psychologowie coraz częściej mówią o „zmęczeniu decyzjami”. Każdego dnia podejmujemy setki drobnych wyborów: od tego, co zjeść, po to, który z tysięcy filmów obejrzeć. Badacze twierdzą, że nadmiar opcji nie zwiększa satysfakcji, lecz ją obniża, bo stale obawiamy się, że przegapiliśmy coś lepszego. Niektórzy radzą, by świadomie ograniczać wybór, na przykład ubierając się podobnie każdego dnia.", polecenie: "A. Proszę streścić tekst. B. Proszę wyrazić i uzasadnić swoją opinię." } }
];

// Kryteria oceny mówienia (C1): wykonanie zadań 20 p. (z1 0–10, z2A 0–5, z2B 0–5) + poprawność 20 p.
window.KRYT_MOWIENIE = [
  { id: "z1", nazwa: "Zadanie 1 — wypowiedź na podstawie materiału", max: 10, ru: "Опираетесь ли вы на материал, интерпретируете его, приводите аргументы и примеры." },
  { id: "z2a", nazwa: "Zadanie 2A — streszczenie tekstu", max: 5, ru: "Передана ли главная мысль и аргументы обеих сторон своими словами, кратко." },
  { id: "z2b", nazwa: "Zadanie 2B — opinia", max: 5, ru: "Чётко ли выражена позиция и обоснована ли она." },
  { id: "gram", nazwa: "Poprawność gramatyczna", max: 8, ru: "Падежи, вид глагола, согласование; ошибки, мешающие пониманию, весят больше." },
  { id: "slow", nazwa: "Słownictwo i styl", max: 8, ru: "Разнообразие и точность лексики, уместный регистр, связки." },
  { id: "wym", nazwa: "Wymowa i intonacja", max: 4, ru: "Понятность произношения, ударение на предпоследний слог, интонация." }
];
