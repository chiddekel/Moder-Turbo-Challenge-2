// Interface languages of Modern Turbo Challenge.
//
// The race state keeps its Polish event texts (`end`, `message`): the LAN
// host and the Rust port compare them bit for bit. They are translated only
// when shown, through `simText`.
//
// Order of choice: the player's pick in the title menu, the `lang` URL
// parameter (the desktop app passes the system language), the browser's
// languages, English.

export const LANGUAGES = [
  ['en', 'English'],
  ['pl', 'Polski'],
  ['de', 'Deutsch'],
  ['es', 'Español'],
  ['fr', 'Français'],
  ['pt', 'Português'],
  ['it', 'Italiano'],
  ['tr', 'Türkçe'],
  ['ru', 'Русский'],
  ['zh', '简体中文'],
  ['ja', '日本語'],
  ['ko', '한국어'],
]

// prettier-ignore
export const STRINGS = {
  series: { en: 'Series 08', pl: 'Seria 08', de: 'Serie 08', es: 'Serie 08', fr: 'Série 08', pt: 'Série 08', it: 'Serie 08', tr: 'Seri 08', ru: 'Серия 08', zh: '系列 08', ja: 'シリーズ 08', ko: '시리즈 08' },
  stage: { en: 'Stage', pl: 'Etap', de: 'Etappe', es: 'Etapa', fr: 'Étape', pt: 'Etapa', it: 'Tappa', tr: 'Etap', ru: 'Этап', zh: '赛段', ja: 'ステージ', ko: '스테이지' },
  startLine: { en: 'Starting line', pl: 'Linia startu', de: 'Startlinie', es: 'Línea de salida', fr: 'Ligne de départ', pt: 'Linha de largada', it: 'Linea di partenza', tr: 'Başlangıç çizgisi', ru: 'Линия старта', zh: '起跑线', ja: 'スタートライン', ko: '출발선' },
  controls: { en: 'Controls', pl: 'Sterowanie', de: 'Steuerung', es: 'Controles', fr: 'Commandes', pt: 'Controles', it: 'Comandi', tr: 'Kontroller', ru: 'Управление', zh: '操作', ja: '操作', ko: '조작' },
  keyGas: { en: 'Throttle', pl: 'Gaz', de: 'Gas', es: 'Acelerar', fr: 'Accélérer', pt: 'Acelerar', it: 'Gas', tr: 'Gaz', ru: 'Газ', zh: '油门', ja: 'アクセル', ko: '가속' },
  keySteer: { en: 'Steer', pl: 'Skręt', de: 'Lenken', es: 'Girar', fr: 'Tourner', pt: 'Virar', it: 'Sterzo', tr: 'Direksiyon', ru: 'Поворот', zh: '转向', ja: 'ハンドル', ko: '조향' },
  keyBrake: { en: 'Brake', pl: 'Hamulec', de: 'Bremse', es: 'Frenar', fr: 'Freiner', pt: 'Frear', it: 'Freno', tr: 'Fren', ru: 'Тормоз', zh: '刹车', ja: 'ブレーキ', ko: '브레이크' },
  loadingRoute: { en: 'Loading the route', pl: 'Ładowanie trasy', de: 'Strecke wird geladen', es: 'Cargando la ruta', fr: 'Chargement du parcours', pt: 'Carregando o percurso', it: 'Caricamento del percorso', tr: 'Rota yükleniyor', ru: 'Загрузка трассы', zh: '正在加载路线', ja: 'コースを読み込み中', ko: '코스 불러오는 중' },
  language: { en: 'Language', pl: 'Język', de: 'Sprache', es: 'Idioma', fr: 'Langue', pt: 'Idioma', it: 'Lingua', tr: 'Dil', ru: 'Язык', zh: '语言', ja: '言語', ko: '언어' },
  localPlayers: { en: 'Local players', pl: 'Lokalni gracze', de: 'Lokale Spieler', es: 'Jugadores locales', fr: 'Joueurs locaux', pt: 'Jogadores locais', it: 'Giocatori locali', tr: 'Yerel oyuncular', ru: 'Локальные игроки', zh: '本地玩家', ja: 'ローカルプレイヤー', ko: '로컬 플레이어' },
  oneDriver: { en: '1 driver', pl: '1 kierowca', de: '1 Fahrer', es: '1 piloto', fr: '1 pilote', pt: '1 piloto', it: '1 pilota', tr: '1 sürücü', ru: '1 гонщик', zh: '1 名车手', ja: 'ドライバー 1 人', ko: '드라이버 1명' },
  twoDrivers: { en: '2 drivers', pl: '2 kierowców', de: '2 Fahrer', es: '2 pilotos', fr: '2 pilotes', pt: '2 pilotos', it: '2 piloti', tr: '2 sürücü', ru: '2 гонщика', zh: '2 名车手', ja: 'ドライバー 2 人', ko: '드라이버 2명' },
  driverName: { en: 'Driver name', pl: 'Imię kierowcy', de: 'Fahrername', es: 'Nombre del piloto', fr: 'Nom du pilote', pt: 'Nome do piloto', it: 'Nome del pilota', tr: 'Sürücü adı', ru: 'Имя гонщика', zh: '车手名字', ja: 'ドライバー名', ko: '드라이버 이름' },
  name: { en: 'Name', pl: 'Imię', de: 'Name', es: 'Nombre', fr: 'Nom', pt: 'Nome', it: 'Nome', tr: 'Ad', ru: 'Имя', zh: '名字', ja: '名前', ko: '이름' },
  noResults: { en: 'No results yet', pl: 'Brak wyników', de: 'Noch keine Ergebnisse', es: 'Aún no hay resultados', fr: 'Aucun résultat pour le moment', pt: 'Ainda sem resultados', it: 'Ancora nessun risultato', tr: 'Henüz sonuç yok', ru: 'Пока нет результатов', zh: '暂无成绩', ja: 'まだ記録がありません', ko: '아직 기록이 없습니다' },
  stageCode: { en: 'Stage password', pl: 'Hasło etapu', de: 'Etappen-Passwort', es: 'Contraseña de etapa', fr: "Mot de passe d'étape", pt: 'Senha da etapa', it: 'Password della tappa', tr: 'Etap şifresi', ru: 'Пароль этапа', zh: '赛段密码', ja: 'ステージのパスワード', ko: '스테이지 비밀번호' },
  driver: { en: 'Driver {n}', pl: 'Kierowca {n}', de: 'Fahrer {n}', es: 'Piloto {n}', fr: 'Pilote {n}', pt: 'Piloto {n}', it: 'Pilota {n}', tr: 'Sürücü {n}', ru: 'Гонщик {n}', zh: '车手 {n}', ja: 'ドライバー {n}', ko: '드라이버 {n}' },
  arrowsSpace: { en: 'Arrows / space', pl: 'Strzałki / spacja', de: 'Pfeiltasten / Leertaste', es: 'Flechas / espacio', fr: 'Flèches / espace', pt: 'Setas / espaço', it: 'Frecce / spazio', tr: 'Oklar / boşluk', ru: 'Стрелки / пробел', zh: '方向键 / 空格', ja: '矢印キー / スペース', ko: '방향키 / 스페이스' },
  gearbox: { en: 'Gearbox', pl: 'Skrzynia', de: 'Getriebe', es: 'Caja de cambios', fr: 'Boîte de vitesses', pt: 'Câmbio', it: 'Cambio', tr: 'Şanzıman', ru: 'Коробка передач', zh: '变速箱', ja: 'トランスミッション', ko: '변속기' },
  automatic: { en: 'Automatic', pl: 'Automat', de: 'Automatik', es: 'Automática', fr: 'Automatique', pt: 'Automático', it: 'Automatico', tr: 'Otomatik', ru: 'Автомат', zh: '自动挡', ja: 'オートマ', ko: '자동' },
  manual: { en: 'Manual', pl: 'Manualna', de: 'Manuell', es: 'Manual', fr: 'Manuelle', pt: 'Manual', it: 'Manuale', tr: 'Manuel', ru: 'Механика', zh: '手动挡', ja: 'マニュアル', ko: '수동' },
  throttle: { en: 'Throttle', pl: 'Gaz', de: 'Gas', es: 'Acelerador', fr: 'Accélérateur', pt: 'Acelerador', it: 'Acceleratore', tr: 'Gaz', ru: 'Газ', zh: '油门', ja: 'アクセル', ko: '가속' },
  gasDirection: { en: 'Throttle on Up', pl: 'Gaz kierunkiem', de: 'Gas mit Pfeil hoch', es: 'Acelerar con arriba', fr: 'Accélérer avec Haut', pt: 'Acelerar com cima', it: 'Gas con Su', tr: 'Yukarı ile gaz', ru: 'Газ стрелкой вверх', zh: '上键加速', ja: '上キーでアクセル', ko: '위 방향키로 가속' },
  gasButton: { en: 'Throttle on button', pl: 'Gaz przyciskiem', de: 'Gas mit Taste', es: 'Acelerar con botón', fr: 'Accélérer avec bouton', pt: 'Acelerar com botão', it: 'Gas con pulsante', tr: 'Düğme ile gaz', ru: 'Газ кнопкой', zh: '按键加速', ja: 'ボタンでアクセル', ko: '버튼으로 가속' },
  help: {
    en: 'Pad or keyboard · Down brakes. Gears ↑ / ↓; with throttle on Up, also hold the button.',
    pl: 'Pad lub klawiatura · Dół hamuje. Biegi ↑ / ↓, przy gazie kierunkiem trzymaj też przycisk.',
    de: 'Gamepad oder Tastatur · Runter bremst. Gänge ↑ / ↓; bei Gas mit Pfeil hoch dazu die Taste halten.',
    es: 'Mando o teclado · Abajo frena. Marchas ↑ / ↓; con acelerar con arriba, mantén también el botón.',
    fr: 'Manette ou clavier · Bas freine. Rapports ↑ / ↓ ; avec accélérer avec Haut, maintenez aussi le bouton.',
    pt: 'Controle ou teclado · Baixo freia. Marchas ↑ / ↓; com acelerar com cima, segure também o botão.',
    it: 'Pad o tastiera · Giù frena. Marce ↑ / ↓; con gas con Su, tieni premuto anche il pulsante.',
    tr: 'Gamepad veya klavye · Aşağı fren yapar. Vitesler ↑ / ↓; yukarı ile gazda düğmeyi de basılı tutun.',
    ru: 'Геймпад или клавиатура · Вниз — тормоз. Передачи ↑ / ↓; при газе стрелкой вверх держите и кнопку.',
    zh: '手柄或键盘 · 下键刹车。换挡 ↑ / ↓；使用上键加速时，同时按住按键。',
    ja: 'ゲームパッドまたはキーボード · 下でブレーキ。シフト ↑ / ↓。上キーでアクセルの場合はボタンも押したままにします。',
    ko: '게임패드 또는 키보드 · 아래로 브레이크. 기어 ↑ / ↓, 위 방향키로 가속할 때는 버튼도 누르고 있으세요.',
  },
  monitor: { en: 'CRT monitor', pl: 'Monitor CRT', de: 'CRT-Monitor', es: 'Monitor CRT', fr: 'Moniteur CRT', pt: 'Monitor CRT', it: 'Monitor CRT', tr: 'CRT monitör', ru: 'ЭЛТ-монитор', zh: 'CRT 显示器', ja: 'CRT モニター', ko: 'CRT 모니터' },
  brightness: { en: 'Brightness', pl: 'Jasność', de: 'Helligkeit', es: 'Brillo', fr: 'Luminosité', pt: 'Brilho', it: 'Luminosità', tr: 'Parlaklık', ru: 'Яркость', zh: '亮度', ja: '明るさ', ko: '밝기' },
  crtModel: { en: 'Screen', pl: 'Ekran', de: 'Bildschirm', es: 'Pantalla', fr: 'Écran', pt: 'Tela', it: 'Schermo', tr: 'Ekran', ru: 'Экран', zh: '屏幕', ja: '画面', ko: '화면' },
  tvAge: { en: 'TV age', pl: 'Wiek telewizora', de: 'Alter des Fernsehers', es: 'Edad del televisor', fr: 'Âge du téléviseur', pt: 'Idade da TV', it: 'Età del televisore', tr: 'Televizyon yaşı', ru: 'Возраст телевизора', zh: '电视机龄', ja: 'テレビの年式', ko: 'TV 연식' },
  contrast: { en: 'Contrast', pl: 'Kontrast', de: 'Kontrast', es: 'Contraste', fr: 'Contraste', pt: 'Contraste', it: 'Contrasto', tr: 'Kontrast', ru: 'Контраст', zh: '对比度', ja: 'コントラスト', ko: '대비' },
  knobKeys: {
    en: 'Keys: V / B brightness −/+, N / M contrast −/+',
    pl: 'Klawisze: V / B jasność −/+, N / M kontrast −/+',
    de: 'Tasten: V / B Helligkeit −/+, N / M Kontrast −/+',
    es: 'Teclas: V / B brillo −/+, N / M contraste −/+',
    fr: 'Touches : V / B luminosité −/+, N / M contraste −/+',
    pt: 'Teclas: V / B brilho −/+, N / M contraste −/+',
    it: 'Tasti: V / B luminosità −/+, N / M contrasto −/+',
    tr: 'Tuşlar: V / B parlaklık −/+, N / M kontrast −/+',
    ru: 'Клавиши: V / B яркость −/+, N / M контраст −/+',
    zh: '按键：V / B 亮度 −/+，N / M 对比度 −/+',
    ja: 'キー：V / B 明るさ −/+、N / M コントラスト −/+',
    ko: '키: V / B 밝기 −/+, N / M 대비 −/+',
  },
  lanRoom: { en: 'LAN room (optional)', pl: 'Pokój LAN (opcjonalny)', de: 'LAN-Raum (optional)', es: 'Sala LAN (opcional)', fr: 'Salon LAN (facultatif)', pt: 'Sala LAN (opcional)', it: 'Stanza LAN (facoltativa)', tr: 'LAN odası (isteğe bağlı)', ru: 'LAN-комната (необязательно)', zh: '局域网房间（可选）', ja: 'LAN ルーム（任意）', ko: 'LAN 방 (선택)' },
  roomRule: {
    en: '4–32 characters: Latin letters, digits, _ or -',
    pl: '4–32 znaki, litery łacińskie, cyfry, _ lub -',
    de: '4–32 Zeichen: lateinische Buchstaben, Ziffern, _ oder -',
    es: '4–32 caracteres: letras latinas, dígitos, _ o -',
    fr: '4 à 32 caractères : lettres latines, chiffres, _ ou -',
    pt: '4–32 caracteres: letras latinas, dígitos, _ ou -',
    it: '4–32 caratteri: lettere latine, cifre, _ o -',
    tr: '4–32 karakter: Latin harfleri, rakamlar, _ veya -',
    ru: '4–32 символа: латинские буквы, цифры, _ или -',
    zh: '4–32 个字符：拉丁字母、数字、_ 或 -',
    ja: '4～32 文字：ラテン文字、数字、_ または -',
    ko: '4–32자: 라틴 문자, 숫자, _ 또는 -',
  },
  lanHost: { en: 'LAN host IP (empty = this PC)', pl: 'IP hosta LAN (puste = ten PC)', de: 'LAN-Host-IP (leer = dieser PC)', es: 'IP del host LAN (vacío = este PC)', fr: "IP de l'hôte LAN (vide = ce PC)", pt: 'IP do host LAN (vazio = este PC)', it: "IP dell'host LAN (vuoto = questo PC)", tr: 'LAN sunucu IP (boş = bu PC)', ru: 'IP хоста LAN (пусто = этот ПК)', zh: '局域网主机 IP（留空 = 本机）', ja: 'LAN ホスト IP（空欄 = この PC）', ko: 'LAN 호스트 IP (비우면 이 PC)' },
  start: { en: 'Start', pl: 'Start', de: 'Start', es: 'Empezar', fr: 'Démarrer', pt: 'Iniciar', it: 'Via', tr: 'Başla', ru: 'Старт', zh: '开始', ja: 'スタート', ko: '시작' },
  quitGame: { en: 'Quit game', pl: 'Wyjdź z gry', de: 'Spiel beenden', es: 'Salir del juego', fr: 'Quitter le jeu', pt: 'Sair do jogo', it: 'Esci dal gioco', tr: 'Oyundan çık', ru: 'Выйти из игры', zh: '退出游戏', ja: 'ゲームを終了', ko: '게임 종료' },
  fullscreen: { en: 'Full screen (F11)', pl: 'Pełny ekran (F11)', de: 'Vollbild (F11)', es: 'Pantalla completa (F11)', fr: 'Plein écran (F11)', pt: 'Tela cheia (F11)', it: 'Schermo intero (F11)', tr: 'Tam ekran (F11)', ru: 'Полный экран (F11)', zh: '全屏 (F11)', ja: 'フルスクリーン (F11)', ko: '전체 화면 (F11)' },
  proMode: {
    en: 'Pro: monitor resolution in full screen',
    pl: 'Pro: rozdzielczość monitora w pełnym ekranie',
    de: 'Pro: Monitorauflösung im Vollbild',
    es: 'Pro: resolución del monitor en pantalla completa',
    fr: "Pro : résolution de l'écran en plein écran",
    pt: 'Pro: resolução do monitor em tela cheia',
    it: 'Pro: risoluzione del monitor a schermo intero',
    tr: 'Pro: tam ekranda monitör çözünürlüğü',
    ru: 'Pro: разрешение монитора в полноэкранном режиме',
    zh: '专业：全屏时的显示器分辨率',
    ja: 'プロ：フルスクリーン時のモニター解像度',
    ko: '프로: 전체 화면일 때 모니터 해상도',
  },
  desktopResolution: { en: 'Desktop (unchanged)', pl: 'Pulpit (bez zmiany)', de: 'Desktop (unverändert)', es: 'Escritorio (sin cambios)', fr: 'Bureau (inchangé)', pt: 'Área de trabalho (sem mudança)', it: 'Desktop (invariato)', tr: 'Masaüstü (değişmez)', ru: 'Рабочий стол (без изменений)', zh: '桌面（不变）', ja: 'デスクトップ（変更なし）', ko: '바탕 화면 (변경 없음)' },
  version: { en: 'Version {v}', pl: 'Wersja {v}', de: 'Version {v}', es: 'Versión {v}', fr: 'Version {v}', pt: 'Versão {v}', it: 'Versione {v}', tr: 'Sürüm {v}', ru: 'Версия {v}', zh: '版本 {v}', ja: 'バージョン {v}', ko: '버전 {v}' },
  badCode: { en: 'Wrong password', pl: 'Niepoprawne hasło', de: 'Falsches Passwort', es: 'Contraseña incorrecta', fr: 'Mot de passe incorrect', pt: 'Senha incorreta', it: 'Password errata', tr: 'Yanlış şifre', ru: 'Неверный пароль', zh: '密码错误', ja: 'パスワードが違います', ko: '잘못된 비밀번호' },
  gateCount: { en: '{n} gates', pl: '{n} bramek', de: '{n} Tore', es: '{n} puertas', fr: '{n} portes', pt: '{n} portões', it: '{n} porte', tr: '{n} kapı', ru: 'ворот: {n}', zh: '{n} 个关卡门', ja: 'ゲート {n} か所', ko: '게이트 {n}개' },
  pause: { en: 'Paused', pl: 'Pauza', de: 'Pause', es: 'Pausa', fr: 'Pause', pt: 'Pausa', it: 'Pausa', tr: 'Duraklatıldı', ru: 'Пауза', zh: '暂停', ja: 'ポーズ', ko: '일시 정지' },
  menu: { en: 'Menu', pl: 'Menu', de: 'Menü', es: 'Menú', fr: 'Menu', pt: 'Menu', it: 'Menu', tr: 'Menü', ru: 'Меню', zh: '菜单', ja: 'メニュー', ko: '메뉴' },
  resume: { en: 'Resume', pl: 'Wznów', de: 'Weiter', es: 'Reanudar', fr: 'Reprendre', pt: 'Continuar', it: 'Riprendi', tr: 'Devam et', ru: 'Продолжить', zh: '继续', ja: '再開', ko: '계속' },
  back: { en: 'Back', pl: 'Wróć', de: 'Zurück', es: 'Volver', fr: 'Retour', pt: 'Voltar', it: 'Indietro', tr: 'Geri', ru: 'Назад', zh: '返回', ja: '戻る', ko: '돌아가기' },
  newAttempt: { en: 'Restart', pl: 'Nowa próba', de: 'Neustart', es: 'Reiniciar', fr: 'Recommencer', pt: 'Reiniciar', it: 'Ricomincia', tr: 'Yeniden başla', ru: 'Заново', zh: '重新开始', ja: 'やり直す', ko: '다시 시작' },
  mainMenu: { en: 'Main menu', pl: 'Menu główne', de: 'Hauptmenü', es: 'Menú principal', fr: 'Menu principal', pt: 'Menu principal', it: 'Menu principale', tr: 'Ana menü', ru: 'Главное меню', zh: '主菜单', ja: 'メインメニュー', ko: '메인 메뉴' },
  menuHint: {
    en: 'Esc · {back}　 ↑ ↓ · Select　 Enter · OK',
    pl: 'Esc · {back}　 ↑ ↓ · Wybór　 Enter · OK',
    de: 'Esc · {back}　 ↑ ↓ · Auswahl　 Enter · OK',
    es: 'Esc · {back}　 ↑ ↓ · Elegir　 Enter · OK',
    fr: 'Échap · {back}　 ↑ ↓ · Choisir　 Entrée · OK',
    pt: 'Esc · {back}　 ↑ ↓ · Escolher　 Enter · OK',
    it: 'Esc · {back}　 ↑ ↓ · Scegli　 Invio · OK',
    tr: 'Esc · {back}　 ↑ ↓ · Seç　 Enter · Tamam',
    ru: 'Esc · {back}　 ↑ ↓ · Выбор　 Enter · OK',
    zh: 'Esc · {back}　 ↑ ↓ · 选择　 Enter · 确定',
    ja: 'Esc · {back}　 ↑ ↓ · 選択　 Enter · 決定',
    ko: 'Esc · {back}　 ↑ ↓ · 선택　 Enter · 확인',
  },
  points: { en: 'pts', pl: 'pkt', de: 'Pkt.', es: 'pts', fr: 'pts', pt: 'pts', it: 'pt', tr: 'puan', ru: 'очк.', zh: '分', ja: '点', ko: '점' },
  record: { en: 'Best {n}', pl: 'Rekord {n}', de: 'Rekord {n}', es: 'Récord {n}', fr: 'Record {n}', pt: 'Recorde {n}', it: 'Record {n}', tr: 'Rekor {n}', ru: 'Рекорд {n}', zh: '最佳 {n}', ja: 'ベスト {n}', ko: '최고 {n}' },
  promoted: { en: 'Promoted', pl: 'Awans grupy', de: 'Aufstieg', es: 'Ascenso', fr: 'Qualifié', pt: 'Classificado', it: 'Promosso', tr: 'Üst tura çıktın', ru: 'Проход дальше', zh: '晋级', ja: '突破', ko: '진출' },
  seriesComplete: { en: 'Series complete', pl: 'Seria ukończona', de: 'Serie geschafft', es: 'Serie completada', fr: 'Série terminée', pt: 'Série concluída', it: 'Serie completata', tr: 'Seri tamamlandı', ru: 'Серия пройдена', zh: '系列完成', ja: 'シリーズ制覇', ko: '시리즈 완주' },
  notPromoted: { en: 'Not qualified', pl: 'Brak awansu', de: 'Kein Aufstieg', es: 'Sin ascenso', fr: 'Non qualifié', pt: 'Não classificado', it: 'Non promosso', tr: 'Elendin', ru: 'Не прошли', zh: '未晋级', ja: '突破ならず', ko: '진출 실패' },
  password: { en: 'Password', pl: 'Hasło', de: 'Passwort', es: 'Contraseña', fr: 'Mot de passe', pt: 'Senha', it: 'Password', tr: 'Şifre', ru: 'Пароль', zh: '密码', ja: 'パスワード', ko: '비밀번호' },
  next: { en: 'Next →', pl: 'Dalej →', de: 'Weiter →', es: 'Siguiente →', fr: 'Suivant →', pt: 'Próxima →', it: 'Avanti →', tr: 'Sonraki →', ru: 'Дальше →', zh: '下一步 →', ja: '次へ →', ko: '다음 →' },
  retry: { en: 'Retry', pl: 'Powtórz', de: 'Wiederholen', es: 'Repetir', fr: 'Rejouer', pt: 'Repetir', it: 'Riprova', tr: 'Tekrarla', ru: 'Повторить', zh: '重试', ja: 'リトライ', ko: '재도전' },
  loading: { en: 'Loading…', pl: 'Ładowanie…', de: 'Laden…', es: 'Cargando…', fr: 'Chargement…', pt: 'Carregando…', it: 'Caricamento…', tr: 'Yükleniyor…', ru: 'Загрузка…', zh: '加载中…', ja: '読み込み中…', ko: '불러오는 중…' },
  preparingTrack: { en: 'Preparing the track…', pl: 'Przygotowywanie toru…', de: 'Strecke wird vorbereitet…', es: 'Preparando la pista…', fr: 'Préparation du circuit…', pt: 'Preparando a pista…', it: 'Preparazione del tracciato…', tr: 'Pist hazırlanıyor…', ru: 'Подготовка трассы…', zh: '正在准备赛道…', ja: 'コースを準備中…', ko: '트랙 준비 중…' },
  loadingLandscape: { en: 'Loading the landscape · {p}%', pl: 'Wczytywanie krajobrazu · {p}%', de: 'Landschaft wird geladen · {p} %', es: 'Cargando el paisaje · {p} %', fr: 'Chargement du paysage · {p} %', pt: 'Carregando a paisagem · {p}%', it: 'Caricamento del paesaggio · {p}%', tr: 'Manzara yükleniyor · %{p}', ru: 'Загрузка ландшафта · {p}%', zh: '正在加载地形 · {p}%', ja: '景観を読み込み中 · {p}%', ko: '풍경 불러오는 중 · {p}%' },
  preparingPaint: { en: 'Preparing paint, lights and reflections…', pl: 'Przygotowywanie lakieru, świateł i odbić…', de: 'Lack, Licht und Spiegelungen werden vorbereitet…', es: 'Preparando pintura, luces y reflejos…', fr: 'Préparation de la peinture, des lumières et des reflets…', pt: 'Preparando pintura, luzes e reflexos…', it: 'Preparazione di vernice, luci e riflessi…', tr: 'Boya, ışıklar ve yansımalar hazırlanıyor…', ru: 'Подготовка краски, света и отражений…', zh: '正在准备车漆、灯光和反射…', ja: '塗装・ライト・反射を準備中…', ko: '도장, 조명, 반사 준비 중…' },
  loadError: { en: 'Loading failed', pl: 'Błąd ładowania', de: 'Fehler beim Laden', es: 'Error de carga', fr: 'Échec du chargement', pt: 'Falha ao carregar', it: 'Errore di caricamento', tr: 'Yükleme hatası', ru: 'Ошибка загрузки', zh: '加载失败', ja: '読み込みエラー', ko: '불러오기 실패' },
  tryAgain: { en: 'Try again', pl: 'Ponów', de: 'Erneut versuchen', es: 'Reintentar', fr: 'Réessayer', pt: 'Tentar de novo', it: 'Riprova', tr: 'Yeniden dene', ru: 'Повторить', zh: '重试', ja: '再試行', ko: '다시 시도' },
  lanRoomTitle: { en: 'LAN room', pl: 'Pokój LAN', de: 'LAN-Raum', es: 'Sala LAN', fr: 'Salon LAN', pt: 'Sala LAN', it: 'Stanza LAN', tr: 'LAN odası', ru: 'LAN-комната', zh: '局域网房间', ja: 'LAN ルーム', ko: 'LAN 방' },
  waitingStation: { en: 'Waiting for the second station…', pl: 'Oczekiwanie na drugie stanowisko…', de: 'Warte auf die zweite Station…', es: 'Esperando al segundo puesto…', fr: 'En attente du second poste…', pt: 'Aguardando a segunda estação…', it: 'In attesa della seconda postazione…', tr: 'İkinci istasyon bekleniyor…', ru: 'Ожидание второго места…', zh: '正在等待第二台设备…', ja: '2 台目を待っています…', ko: '두 번째 기기를 기다리는 중…' },
  cancel: { en: 'Cancel', pl: 'Anuluj', de: 'Abbrechen', es: 'Cancelar', fr: 'Annuler', pt: 'Cancelar', it: 'Annulla', tr: 'İptal', ru: 'Отмена', zh: '取消', ja: 'キャンセル', ko: '취소' },
  noConnection: { en: 'No connection', pl: 'Brak połączenia', de: 'Keine Verbindung', es: 'Sin conexión', fr: 'Pas de connexion', pt: 'Sem conexão', it: 'Nessuna connessione', tr: 'Bağlantı yok', ru: 'Нет соединения', zh: '无连接', ja: '接続なし', ko: '연결 없음' },
  checkServer: {
    en: 'Check the server and the room name. The session has ended.',
    pl: 'Sprawdź serwer i nazwę pokoju. Sesja została zamknięta.',
    de: 'Prüfe Server und Raumnamen. Die Sitzung wurde beendet.',
    es: 'Comprueba el servidor y el nombre de la sala. La sesión se ha cerrado.',
    fr: 'Vérifiez le serveur et le nom du salon. La session est terminée.',
    pt: 'Verifique o servidor e o nome da sala. A sessão foi encerrada.',
    it: 'Controlla il server e il nome della stanza. La sessione è terminata.',
    tr: 'Sunucuyu ve oda adını kontrol edin. Oturum kapatıldı.',
    ru: 'Проверьте сервер и название комнаты. Сеанс завершён.',
    zh: '请检查服务器和房间名称。会话已结束。',
    ja: 'サーバーとルーム名を確認してください。セッションは終了しました。',
    ko: '서버와 방 이름을 확인하세요. 세션이 종료되었습니다.',
  },
  gate: { en: 'Gate {n}/{m}', pl: 'Bramka {n}/{m}', de: 'Tor {n}/{m}', es: 'Puerta {n}/{m}', fr: 'Porte {n}/{m}', pt: 'Portão {n}/{m}', it: 'Porta {n}/{m}', tr: 'Kapı {n}/{m}', ru: 'Ворота {n}/{m}', zh: '关卡门 {n}/{m}', ja: 'ゲート {n}/{m}', ko: '게이트 {n}/{m}' },
  rpm: { en: 'rpm', pl: 'obr/min', de: 'U/min', es: 'rpm', fr: 'tr/min', pt: 'rpm', it: 'giri/min', tr: 'dev/dk', ru: 'об/мин', zh: '转/分', ja: 'rpm', ko: 'rpm' },
  stageCard: { en: 'STAGE', pl: 'ETAP', de: 'ETAPPE', es: 'ETAPA', fr: 'ÉTAPE', pt: 'ETAPA', it: 'TAPPA', tr: 'ETAP', ru: 'ЭТАП', zh: '赛段', ja: 'ステージ', ko: '스테이지' },
  // Event texts of the race state (see simText).
  finish: { en: 'Finish', pl: 'Meta', de: 'Ziel', es: 'Meta', fr: 'Arrivée', pt: 'Chegada', it: 'Traguardo', tr: 'Bitiş', ru: 'Финиш', zh: '终点', ja: 'ゴール', ko: '결승' },
  timeUp: { en: 'Time up', pl: 'Koniec czasu', de: 'Zeit abgelaufen', es: 'Tiempo agotado', fr: 'Temps écoulé', pt: 'Tempo esgotado', it: 'Tempo scaduto', tr: 'Süre doldu', ru: 'Время вышло', zh: '时间到', ja: 'タイムアップ', ko: '시간 종료' },
  gateBonus: { en: 'Gate +13 s', pl: 'Bramka +13 s', de: 'Tor +13 s', es: 'Puerta +13 s', fr: 'Porte +13 s', pt: 'Portão +13 s', it: 'Porta +13 s', tr: 'Kapı +13 sn', ru: 'Ворота +13 с', zh: '关卡门 +13 秒', ja: 'ゲート +13 秒', ko: '게이트 +13초' },
  crash: { en: 'Crash', pl: 'Uderzenie', de: 'Aufprall', es: 'Choque', fr: 'Choc', pt: 'Batida', it: 'Urto', tr: 'Çarpma', ru: 'Удар', zh: '撞击', ja: 'クラッシュ', ko: '충돌' },
  jump: { en: 'Jump', pl: 'Skok', de: 'Sprung', es: 'Salto', fr: 'Saut', pt: 'Salto', it: 'Salto', tr: 'Atlama', ru: 'Прыжок', zh: '飞跃', ja: 'ジャンプ', ko: '점프' },
  underTrailer: { en: 'Under the trailer +2500', pl: 'Pod naczepą +2500', de: 'Unter dem Auflieger +2500', es: 'Bajo el remolque +2500', fr: 'Sous la remorque +2500', pt: 'Sob o reboque +2500', it: 'Sotto il rimorchio +2500', tr: 'Dorsenin altından +2500', ru: 'Под прицепом +2500', zh: '穿越拖车 +2500', ja: 'トレーラーくぐり +2500', ko: '트레일러 아래로 +2500' },
  sand: { en: 'Sand', pl: 'Piasek', de: 'Sand', es: 'Arena', fr: 'Sable', pt: 'Areia', it: 'Sabbia', tr: 'Kum', ru: 'Песок', zh: '沙地', ja: '砂', ko: '모래' },
  skid: { en: 'Skid', pl: 'Poślizg', de: 'Rutschen', es: 'Derrape', fr: 'Dérapage', pt: 'Derrapagem', it: 'Sbandata', tr: 'Kayma', ru: 'Занос', zh: '打滑', ja: 'スリップ', ko: '미끄러짐' },
  timeBonus: { en: '+4 s', pl: '+4 s', de: '+4 s', es: '+4 s', fr: '+4 s', pt: '+4 s', it: '+4 s', tr: '+4 sn', ru: '+4 с', zh: '+4 秒', ja: '+4 秒', ko: '+4초' },
  seconds: { en: 's', pl: 's', de: 's', es: 's', fr: 's', pt: 's', it: 's', tr: 'sn', ru: 'с', zh: '秒', ja: '秒', ko: '초' },
}

// The race state's Polish event texts and their keys.
const SIM = {
  Meta: 'finish',
  'Koniec czasu': 'timeUp',
  'Bramka +13 s': 'gateBonus',
  Uderzenie: 'crash',
  Skok: 'jump',
  'Pod naczepą +2500': 'underTrailer',
  Piasek: 'sand',
  Poślizg: 'skid',
  '+4 s': 'timeBonus',
}

const STORE = 'turbo.lang'
const supported = (code) => {
  const base = String(code || '')
    .toLowerCase()
    .split(/[-_.]/)[0]
  return LANGUAGES.some(([c]) => c === base) ? base : null
}

// The language to use, by the order at the top of this file.
export function detect({ stored, param, browser = [] } = {}) {
  return (
    supported(stored) ||
    supported(param) ||
    browser.map(supported).find(Boolean) ||
    'en'
  )
}

let current = 'en'
function initial() {
  let stored = null
  try {
    stored = globalThis.localStorage?.getItem(STORE)
  } catch {}
  const param = globalThis.location
    ? new URLSearchParams(globalThis.location.search).get('lang')
    : null
  const nav = globalThis.navigator
  return detect({
    stored,
    param,
    browser: nav?.languages?.length ? nav.languages : [nav?.language],
  })
}
current = initial()

export const lang = () => current

// Pick a language and remember it.
export function setLang(code) {
  current = supported(code) || 'en'
  try {
    globalThis.localStorage?.setItem(STORE, current)
  } catch {}
  if (globalThis.document) document.documentElement.lang = current
  return current
}

// Translated text with {name} placeholders filled in.
export function t(key, vars = {}) {
  const row = STRINGS[key]
  if (!row) return key
  return (row[current] ?? row.en).replace(/\{(\w+)\}/g, (m, k) =>
    k in vars ? String(vars[k]) : m,
  )
}

// A race-state event text, translated for display.
export const simText = (text) => (SIM[text] ? t(SIM[text]) : text)

// Fill elements marked data-i18n (text) and data-i18n-aria (aria-label).
export function localize(root = globalThis.document) {
  if (!root) return
  if (root.documentElement) root.documentElement.lang = current
  for (const el of root.querySelectorAll('[data-i18n]'))
    el.textContent = t(el.dataset.i18n)
  for (const el of root.querySelectorAll('[data-i18n-aria]'))
    el.setAttribute('aria-label', t(el.dataset.i18nAria))
}
