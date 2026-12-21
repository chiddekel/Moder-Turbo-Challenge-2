# Modern Turbo Challenge

Autorska kampania zręcznościowa w Three.js. Ma własną symulację, modele i scenerię. Poprzedni tryb Passo Sera otwiera się z menu lub przez `?strada`. Projekt zachowuje licencję MIT oraz osobne informacje licencyjne zależności.

## Uruchomienie

Po `npm ci` uruchom `npm run portable` i otwórz **play/ModernTurboChallenge.html** w przeglądarce z WebGL 2. Wersja przenośna obsługuje jeden komputer. Do pracy ze źródłami służy `npm run dev`.

W zaufanej sieci lokalnej po `npm run build` uruchom na pierwszym komputerze w osobnych terminalach `node server/turbo.mjs` i `python3 -m http.server 8080 --directory dist`. Na obu komputerach otwórz przez HTTP adres IPv4 pierwszego na porcie 8080. Ustaw po jednym lub dwóch graczy i podaj tę samą nazwę pokoju (4–32 litery ASCII, cyfry, myślnik lub podkreślenie). Pierwsze stanowisko wybiera etap. Start następuje po dołączeniu drugiego. Serwer WS na porcie 8787 oblicza wyścig. Połączenia są nieszyfrowane, pokój nie ma uwierzytelniania. Po grze zatrzymaj oba procesy przez Ctrl+C.

## Obraz

Gra renderuje obraz 512×384 (przy dwóch graczach 512×192 na widok) i powiększa go bez wygładzania. Kampania używa profilu Low ze Strady (krótszy zasięg lasu i drogi, mniejsze mapy), którego różnic nie widać w tej rozdzielczości. Każdy piksel to pojedyncza próbka bez wygładzania krawędzi (bez TAA, FXAA, ditheringu i szumu), a kolor jest 15-bitowy bez ditheringu, żeby wiązka i luminofor CRT oraz CRT2 same wydobywały obraz. Zasięg widzenia kończy płaska mgła w kolorze etapu. Modele, oświetlenie i trasa pochodzą bez zmian ze Strady. Tryb `?strada` (Passo Sera) zachowuje pełną rozdzielczość.

Kamera arcade (`chase` w `src/turbo/view.js`) wisi 15 m za autem na wysokości 2,45 m z wąskim kątem widzenia (30°), więc nadwozie wygląda zwarto. Prowadzi ją droga, a obrót auta przejmuje w 65%, dlatego w poślizgu widać tylko fragment boku. Auto stoi przy dolnej krawędzi, horyzont leży około 65% wysokości. Zmiana pasa przesuwa auto w kadrze.

## Kineskop

`src/turbo/crt.js` to kineskop wzorowany na monitorze PVM zasilanym sygnałem RGB przez skaler w trybie „PVM + soft filter”. Ma 384 linie z ciemnymi przerwami, plamkę wiązki rozszerzającą się z jasnością, miękkość wzdłuż linii i drobną maskę z pionowych pasków RGB. Całość liczy GPU w trzech przebiegach. CPU zajmuje to ok. 0,05 ms na klatkę.

1. Działo elektronowe, w rozdzielczości sygnału 512×384: zamienia sygnał na prąd wiązki w świetle liniowym, osobno dla R, G i B. Tu działają pokrętła i krótki filtr Gaussa wzdłuż linii.
2. Luminofor, też 512×384: P22 gaśnie w mikrosekundach, ale 6% światła świeci jeszcze ok. 60 ms. Tę poświatę trzyma mały bufor odświeżany raz na klatkę.
3. Ekran, w pikselach urządzenia: każdy piksel bierze dwie najbliższe linie. W poprzek linii plamka ma profil Gaussa o szerokości od 0,17 do 0,36 odstępu linii, zależnie od prądu: jasne linie rozlewają się w przerwę, ciemne zostają cienkie. Profil jest całkowany po wysokości piksela, więc przerwy są ostre bez aliasingu przy każdej wysokości ekranu. Na końcu dochodzi maska z pasków RGB w pikselach urządzenia (bez moiré) i lekkie przyciemnienie rogów.

Przed wyścigiem (ekran ładowania, menu) kineskop ma własne płótno zasilane obrazami statycznymi i rysuje tylko po zmianie. W wyścigu działa w kontekście WebGL gry. Ostatni przebieg Strady (film) zapisuje każdy widok do jego wierszy tekstury 512×384 zamiast na ekran, a kineskop rysuje ją od razu na ekran. Klatki nie są więc nigdy odczytywane z GPU. Odczyt przez PBO kosztował w Firefoksie kilkanaście zgubionych klatek na 10 s, a nakładka z maską mieszana przez kompozytor jeszcze więcej. Menu i HUD leżą nad kineskopem bez maski. Klawisz C przełącza na ostry obraz. Wersja przenośna uruchamia kineskop małym skryptem przed rozpakowaniem gry.

Monitor ma pokrętła jasności i kontrastu w skali 0–100. Ustawienie 50/50 to obraz bez zmian. Kontrast to wzmocnienie sygnału wideo (od ×0,25 do ×4), a jasność to poziom czerni (±0,12 światła liniowego). Oba działają przed działami elektronowymi, więc luminofor i plamka reagują na nie jak w prawdziwym kineskopie. Ustawia się je na ekranie tytułowym suwakami lub przyciskami − / + (krok 5) albo klawiszami V / B (jasność −/+) i N / M (kontrast −/+), także w menu; działają też − / = i [ / ], z napisem ekranowym nad kineskopem. Wartości są zapamiętywane.

Obraz liczą równolegle poziome pasy, każdy w osobnym wątku (do 4), i każdy rysuje się na własnym płótnie (OffscreenCanvas). Jeden dodatkowy wątek-chwytak dzieli klatkę gry między pasy. Klatkę z WebGL strona odczytuje asynchronicznie (`readPixels` do bufora PBO i `fenceSync`), więc nigdy nie czeka na GPU. Zegar wiązki prowadzi strona: następny okres zleca od razu, gdy wszystkie pasy oddadzą poprzedni, więc pasy się nie rozjeżdżają.

## Wydajność

Kampania używa profilu Low ze Strady, z zasięgiem drogi i lasu ograniczonym do zasięgu odbić (267 m), bo dalej i tak wszystko zakrywa mgła etapu. Przy dwóch graczach jedna sonda otoczenia obsługuje oba auta. Każdy widok ma własny cień słońca, własny komplet roślinności i własne odbicie drogi. Odbicia obu widoków odświeżają się na zmianę, tak jak w adaptacyjnym trybie Strady. Gdy auta są ponad 60 m od siebie albo gdy GPU nie mieści obu widoków w jednej klatce (dwie klatki z rzędu dłuższe niż 17,5 ms), widoki rysują się na zmianę po 30 Hz, a ekran i kineskop zostają przy 60 Hz. Co 20 sekund gra na chwilę znów próbuje rysować oba widoki w każdej klatce. Fragmenty trasy i pasy drogi obu graczy zostają w pamięci. HUD przebudowuje się 30 razy na sekundę i tylko po zmianie tekstu.

Pomiar: `npm run build`, potem `node tools/turbo-fps.mjs [chromium] [split [both]] [full] [Etap]`.

## Skok przez kłodę

Kłoda leży w poprzek pasa i ma promień 0,175 m, więc jej wierzch sięga piast. Auto jest bryłą na dwóch osiach, z pozycjami piast i rozkładem masy ze Strady. Każda oś to ćwiartka pojazdu: koło z własną masą na oponie, a nad nim sprężyna, tłumik i gumowy odbój. Opona obejmuje kłodę na długości śladu styku. Najpierw kłodę najeżdża przednie koło i podrzuca nos. Potem wjeżdża tylne, podbija tył i auto wylatuje w powietrze. Przy 90 km/h lot trwa około 0,9 s na wysokość ~1,4 m, a pochylenie dochodzi do ±12°. W locie nos opada, a lądowanie dobija zawieszenie, które jeszcze przez chwilę faluje.

Koła ustawiają wysokość i pochylenie całego auta, a nadwozie kiwa się nad nimi na sprężynach, więc widać pracę obu osi. To samo dzieje się z autem rywala. Bez kontaktu kół nie da się skręcać i nie działają przeszkody. Wynik liczy `race.js`, więc serwer LAN i oba stanowiska dostają ten sam ruch.

## Jazda

Kierowca 1 używa strzałek i spacji, kierowca 2 klawiszy WASD i F. Pad używa krzyżaka lub lewej gałki i pierwszego przycisku. Przeglądarka może ograniczyć pady do bezpiecznego kontekstu. Dół hamuje. Przy gazie kierunkiem trzymaj przycisk i naciśnij górę lub dół, żeby zmienić bieg. Przy gazie przyciskiem zmieniaj biegi samym kierunkiem. F10 lub P zatrzymuje grę, Esc rozpoczyna próbę od nowa.

| Etap | Hasło | Bramki | Zagrożenie lub korzyść |
|---|---|---:|---|
| Forest | puste | 5 | Skok przez kłodę (fizyka osi), kałuże |
| Night | LANTERN | 7 | Tunele i krótki widok |
| Fog | GREY VEIL | 8 | Mgła i ciasne zakręty |
| Snow | FIRN LINE | 6 | Lód, krzewy i śnieg |
| Desert | SAND DUNE | 10 | Piasek przy krawędzi i zaspy |
| Motorway | FAST LANE | 8 | Ruch z przeciwka, przejazd pod naczepą |
| Marsh | REED BED | 10 | Olej, woda i zielone kostki czasu |
| Storm | THUNDER | 6 | Deszcz, błyskawice i czerwone kostki turbo |

Na etapach nieparzystych Riva Spider osiąga 259 km/h i ma lepszą przyczepność. Na parzystych Veloce GT osiąga 295 km/h. Gracze przenikają się, ruch drogowy powoduje kolizje.

## Decyzje D-01–D-05 przyjęte w tej wersji

- D-01. Na linii wymagany jest dodatni czas. Symulacja uwzględnia moment przecięcia linii w kroku, bez dojazdu po czasie.
- D-02. Limit wynosi 23 s na pierwszej trasie i maleje o 0,5 s na kolejnych. Co 600 m bramka dodaje 13 s, za ostatnią bramką jest jeszcze 600 m do mety. Zielona kostka dodaje 4 s, turbo działa 2 s. Metr daje 10 pkt, przejazd pod naczepą 2500 pkt. Zderzenie zostawia 42% prędkości. Piasek na przeszkodzie zostawia 62%, śliska plama 91%.
- D-03. Identyczny czas mety daje tę samą pozycję. Wszyscy kończą własną próbę. Jedna meta wystarcza do awansu całej grupy.
- D-04. Oba stanowiska mogą wstrzymać, wznowić, zrestartować i kontynuować grę. Rozłączenie zamyka pokój.
- D-05. Hasło i restart zerują wynik. Punkty przechodzą na następny etap. Rekord po zakończeniu etapu jest lokalny dla numeru gracza i etapu startowego, do usunięcia danych przeglądarki, jeśli zapis jest dostępny.

## Weryfikacja

`npm test` obejmuje testy symulacji i połączeń na localhost. Po kompilacji `node smoke.mjs` sprawdza start solo, a `node smoke.mjs split offline` sprawdza plik przenośny w Chromium z Playwright.

| Scenariusz | Wymagania | Wynik i granice |
|---|---|---|
| AT-01 | BR-01–04, BR-12 | Start, HUD, przyspieszenie i automat potwierdzone w Chromium. Hamowanie i ręczne biegi w symulacji. Wirtualny pad działa w Chromium. Fizycznego pada nie sprawdzono. |
| AT-02, AT-06 | BR-05, BR-16 | Dwa zapasy czasu, pojedyncza premia i zamrożenie stanu przeszły. Pauza także w Chromium. |
| AT-03 | BR-06, BR-15 | Symulacja potwierdza punkty bez awansu. Chromium potwierdza wynik i zapis rekordu. |
| AT-04 | BR-02, BR-09, BR-13 | Kolizja i odzyskanie prędkości przeszły. Chromium potwierdza zależność częstotliwości od obrotów, impuls 65 Hz po kolizji oraz 280 Hz po poślizgu. Nie oceniano odsłuchu na głośnikach. |
| AT-05 | BR-08, BR-10–11, BR-14 | Hasła, różnica sterowności i pobocze przeszły. Kierowca testowy ukończył każdy etap. Balans i czytelność pogody wymagają oceny gracza. |
| AT-07 | BR-17–19 | Awans po częściowym sukcesie przeszedł w symulacji. Chromium potwierdza dwa widoki, pozycje, wynik indywidualny i wspólny powrót do jazdy. |
| AT-08 | BR-18–20 | Dwa niezależne procesy Chromium przez HTTP i WS na localhost pokazały właściwe widoki i identyczną porażkę w 1+1, 1+2 i 2+2. Pozostaje test dwóch fizycznych komputerów. |
| AT-09 | BR-07, BR-15 | Symulacja zatrzymuje serię po ostatniej mecie. Chromium potwierdza ekran końcowy po pełnej kampanii obydwu graczy oraz opcję powtórki w osobnym teście granicznym. |

### Dowody z testów automatycznych

- `npm test` — 415 zaliczonych, 0 pominiętych. Testy w `tests/turbo.test.js` obejmują również remis, porównanie maksymalnych prędkości i hamowania obu modeli, powrót z pobocza, poślizg, skok, premię pod ciężarówką oraz graniczne momenty wyczerpania czasu.
- `node tools/turbo-ui.mjs` — test Chromium w kompilacji testowej w pamięci. Zestaw ustawia wybrane pozycje i czas, korzysta z rzeczywistej symulacji i interfejsu. Sprawdza również odrzucenie hasła, reset, pojawienie się komunikatu bramki i przejście Marsh → Storm. Symulowane wejście pada i kontrola parametrów Web Audio nie zastępują oceny sprzętu.
- `npm run portable` i `node smoke.mjs split offline` — plik przenośny uruchamia się bez serwera z dwoma widokami i pauzą.
- `node tools/turbo-browser.mjs` po kompilacji — AT-08 przeszedł w układach 1+1, 1+2 i 2+2. Skrypt uruchamia lokalny podgląd Vite oraz WebSocket na 127.0.0.1:8787 i zamyka je po teście. Dla 1+1 sprawdza również pauzę z pierwszego stanowiska i wznowienie z drugiego.

### Rozszerzony odbiór kampanii

| Zakres | Metoda | Co potwierdzono |
|---|---|---|
| BR-01–03, BR-07, BR-10–12, BR-17–19 | `node tools/turbo-ui.mjs`, drugi przebieg | Dwa zestawy zdarzeń klawiatury od startu w Forest przez siedem ekranów awansu do finału Storm. Kierowca 1 wybrał manual i gaz przyciskiem, kierowca 2 automat i gaz kierunkiem. Obaj osiągnęli 8/8 met. |
| BR-13 | `OfflineAudioContext` w Chromium, 48 kHz | Dla 3800 i 5700 obr/min zmierzono tony silnika 100 i 150 Hz. Amplituda składowej 750 Hz podczas poślizgu wyniosła 0,0365 wobec mniej niż 0,0001 przy jeździe bazowej. Dla 65 Hz podczas zderzenia wyniosła 0,0674 wobec 0,0012. |
| BR-16–20, D-04 | `tests/turbo-lan.test.js`, drugi scenariusz | Jedno stanowisko prowadzi auto na manualu, drugie wystawia dwóch nieruchomych graczy. Po mecie pierwszego obie strony widzą dwa nieukończenia, awans i ponowny start trzech osób. Test obejmuje również restart i zamknięcie drugiego połączenia po odłączeniu pierwszego. |

W przebiegu całej kampanii test steruje zegarem przeglądarki w krokach 1/60 s i próbkuje renderowanie WebGL co 600 klatek. Nie ustawia dystansu, bramek, zapasu czasu ani wyniku. Kierowca testowy z `tools/turbo-driver.js` odczytuje położenie pojazdów w symulacji. Ten test potwierdza przejezdność i ciągłość kampanii, nie mierzy płynności ani trudności dla człowieka.

W dodatkowej symulacji obu kierowców zmiana sterowania co 100 ms wystarczyła do ukończenia ośmiu etapów przez obie osoby. Przy decyzjach co 150 lub 200 ms kierowca na manualu nie ukończył Desert, drugi ukończył etap i obaj awansowali. W wariancie 150 ms przed wyczerpaniem czasu wystąpiło zderzenie, a następnie trzy wjazdy w piasek. Limity pozostawiono bez zmian.

### Próba na docelowym sprzęcie

Na jednym hoście sprawdzono dwa niezależne procesy przeglądarki. Nie przeprowadzono próby przez fizyczną sieć między dwoma komputerami. Podczas kontroli hosta system udostępniał dwa urządzenia wyjściowe PCM, ale nie wykrywał kontrolera klasy joystick w udev ani urządzenia js w systemie wejścia. Pomiar BR-13 dotyczy sygnału cyfrowego przed wyjściem na głośniki. Do zapisu wyniku na sprzęcie służy poniższa lista.

1. Na dwóch komputerach w tej samej sieci uruchomić konfiguracje 1+1, 1+2 i 2+2 zgodnie z instrukcją LAN. Sprawdzić liczbę widoków, pauzę z każdej strony, czasy, kolejność i identyczną kwalifikację po upływie czasu. Rekordy są lokalne i mogą się różnić.
2. Na fizycznym padzie sprawdzić oba warianty przyspieszania oraz zmianę biegów w górę i w dół. Skontrolować dźwięk na wyjściu urządzenia po ruszeniu, poślizgu i kolizji.
3. Ocenić widoczność przeszkód w Fog, reakcję auta w Snow oraz czas na korektę po kontakcie z piaskiem w Desert. Zanotować etap, samochód, rodzaj wejścia, pozostały czas i wynik.
