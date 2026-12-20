# Open questions and next steps for the legal drafts

Status: drafts version 0.1, 2026-12-20. Files: `legal/EULA.md`, `legal/EULA.pl.md`, `legal/THIRD-PARTY-NOTICES.md`.

**All three drafts must be reviewed by a qualified lawyer (ideally one familiar with consumer law in the EU/Poland, open-source licensing and Steam publishing) before they are published or shown to players.** The drafts were prepared from the repository contents only. Nothing below is legal advice.

Priority: **P1** = blocks publication or a likely licence breach today · **P2** = must be settled before release · **P3** = recommended.

---

## A. Parties and ownership

1. **P1 — Publisher identity.** The publisher's legal name, legal form, address, registration number and contact details are not in the repository. Fill sections 1 and 16 of both EULAs.
2. **P1 — Chain of title.** `LICENSE` names the copyright holder as "Leonxlnx and Strada contributors". It is unclear who "Leonxlnx" is in legal terms, whether there are other contributors, and whether the entity selling on Steam owns or is licensed all rights in the code and assets. Recommendation: list all contributors from `git log`, and obtain written assignments or licences (or confirm sole authorship) before selling.
3. **P2 — Product name.** The repository uses both "Strada · Passo Sera" and "Modern Turbo Challenge" (package name `strada-passosera`). Decide the official name(s), and check trademark availability for "Modern Turbo Challenge" (the word "Turbo" is widely used in video game names). Fill the trademark list in EULA section 4.

## B. MIT licence versus a paid Steam product

4. **P1 — Business decision about the licence.** The whole codebase *and*, according to `README.md`, all original assets (models, textures, in-game music, Blender scenes) are MIT-licensed. Anyone who obtains a copy (including a Steam buyer) may lawfully copy, modify, redistribute and even sell it under MIT. The EULA has been drafted to respect this (section 3: open-source licences prevail), so in practice it protects only the Steam relationship, the online services, trademarks and liability terms. If the owner wants to restrict copying of the paid product, the options are, e.g.: (a) keep MIT and rely on trademarks and convenience; (b) relicense **future** versions of the assets (and/or code) under a proprietary or non-commercial licence, keeping the code MIT. Versions already published under MIT stay MIT forever. This needs a decision by the owner and a lawyer's review.
5. **P2 — Is the source public?** If the repository is published (the README links a public web edition and mentions a source kit), confirm which exact license applies to which release.

## C. Licence compliance gaps found (fix before shipping)

6. **P1 — CEF licence file is missing from the Steam build.** `desktop/steam/stage.sh` (line 29) copies `$CEF_DIR/LICENSE.txt` only if it exists. The local CEF directory `~/.local/share/cef` (minimal archive `cef_binary_151.3.12+gd9cea67+chromium-151.0.7922.47_linux64_minimal`) has no `LICENSE.txt`, and the staged builds `desktop/out/dev/licenses/` and `desktop/out/qa/licenses/` contain no `CEF-LICENSE.txt`. The BSD-3-Clause licence requires the notice in binary distributions. Fix: add the CEF licence text to the repository (e.g. `licenses/CEF-LICENSE.txt`) and make `stage.sh` fail if it is missing. Do not edit until approved.
7. **P1 — Rust crate notices are not shipped.** About 103 Rust crates are compiled into the desktop binary under MIT, Apache-2.0, Unicode-3.0 and similar licences. These licences require the copyright notice and licence text to accompany binary distributions. `stage.sh` ships none of them. Fix: generate a notices file (e.g. with `cargo about generate` or `cargo-bundle-licenses`) and copy it to `licenses/`. Also check for any `NOTICE` files of Apache-2.0 crates (none were found in the registry copies, but re-check when generating).
8. **P1 — Notices missing from the web build.** The offline HTML embeds the three.js and QR Code Generator licences (`tools/portable.mjs`), but `dist/` (web edition, and `game/` in the desktop edition) contains neither (the minified bundle has no licence comments). The desktop edition is covered by `licenses/`, but the hosted web edition is not. `README.md` says "The offline HTML and hosted edition include both notices" — this is not true for the current `dist/`. Fix: copy `THREE-LICENSE.txt`, `QR-LICENSE.txt` and `THIRD-PARTY-NOTICES.md` into `dist/` (e.g. via `public/`) or add a "Licences" screen in the game.
9. **P2 — Ship this notices file.** Add `legal/THIRD-PARTY-NOTICES.md` and the EULA to the Steam depot (`stage.sh` → `licenses/`) and to the web edition once finalised.

## D. Chromium / CEF

10. **P2 — LGPL components in `libcef.so`.** Chromium's `CREDITS.html` lists FFmpeg and other components under LGPL-2.1 (265 occurrences of "Lesser General Public" in the file), plus some MPL and GPL texts (the latter typically for dual-licensed or tooling components). LGPL-2.1 section 6 requires, among other things, that the terms allow modification for the user's own use and reverse engineering for debugging such modifications, and that the source of the LGPL parts be available. The EULA carve-out (section 3) preserves these rights. Counsel should confirm whether pointing to the Chromium/CEF source is enough or a written source offer must be included.
11. **P2 — Proprietary codecs.** It is not established whether this CEF build was compiled with proprietary codecs (H.264/AAC). The Game itself only needs MP3 (patents expired) and WebGL. Confirm with the CEF build's `args`/README and avoid claiming codec support. No Widevine module is shipped.
12. **P3 — GPL entries in CREDITS.html.** Check that no GPL-only component is actually compiled into `libcef.so` (normally none; GPL texts in Chromium credits usually belong to dual-licensed code).

## E. Music

13. **P2 — In-game music confirmed original; confirm in writing.** The only audio files shipped are `public/sound/Afterglow.mp3` and `Highline.mp3` (MP3 tags: artist "Strada"). They are synthesised by `art/score.py` ("STRADA original music") with no external samples. Owner should confirm that no third-party melodies, samples or presets were used and who authored the script (chain of title, item 2).
14. **P1 for trailers — CC BY-SA tracks.** `../promo/music/CREDITS.txt` lists two **CC BY-SA 3.0** tracks used for Steam trailer spots: "Now" by Outsider (Jamendo 125674) and "Triskelion" by Vulturius (Jamendo 513475). Creative Commons treats synchronising music with moving images as an adaptation; the share-alike condition could then require the whole trailer to be released under CC BY-SA. Recommendation: replace them with CC BY or commercially licensed music, or get legal confirmation before publishing.
15. **P2 — Verify Jamendo licences.** Jamendo licence metadata can change and some tracks are also offered under paid "Jamendo Licensing". Keep a dated record (screenshot/archive) of each track's licence page at download time. Confirm that CC BY 3.0 attribution is placed next to each published video (Steam store videos have limited description space: put credits on the store page "About" section and in the press kit `MUSIC-CREDITS.txt`).
16. **P2 — Which videos are published.** It is unknown which of the trailers (FILMS.md films with Nihilore / Scott Buckley; `make-trailer.sh` spots with Jamendo tracks) are published and where. For each published video, add its credit lines (templates in `THIRD-PARTY-NOTICES.md` section 5.2). Scott Buckley and Nihilore publish their own attribution requirements; check the artist pages before publishing.
17. **P3 — Trailers outside the Game.** Trailer music never ships in the Game (confirmed: no other audio files in `public/`, `dist/`, `src/`; the downloaded Jamendo files are in `../promo/music/`, outside the repository; `FILMS.md` expects the film tracks in `temp/music/`, which does not exist locally). Keep it that way: do not put trailer music in `public/`.

## F. Fonts

18. **P3 — URW Nimbus Sans Narrow in marketing images.** `tools/promo-lib.sh` uses `NimbusSansNarrow-BoldOblique.otf` (AGPL-3.0 with a PostScript/PDF embedding exception; RPM also lists GPL-2.0-or-later). The exception does not mention raster images or video. Rendered text in images is generally not considered a copy of the font software, so risk is low, but a lawyer could confirm, or the scripts could switch to an OFL font (e.g. Liberation Sans Narrow, Archivo Narrow, Barlow Condensed). Liberation Sans/Mono (OFL 1.1) are fine for this use.
19. **P3 — System fonts in the game.** The game requests "Bahnschrift", "Segoe UI" and "Arial" (Microsoft fonts) but does not ship them; on Linux/SteamOS fallbacks are used. No licence issue, but the look differs per system. If a specific font is wanted, ship an OFL font and add it to the notices.

## G. Assets

20. **P2 — Gallery pictures `public/plates/1–9.webp`.** README calls them "the owner's nine Photo mode pictures" and "nine in-game photographs". Confirm whether they are in-game renders or real photographs, who made them, and (if real photos) that they show no identifiable people, private property, artworks or brands needing releases.
21. **P2 — Car designs.** The "Verona" cars are procedurally modelled (`art/coachwork.py`). Confirm they do not reproduce the design, badges or trade dress of real vehicles (car makers enforce design rights and trademarks in games).
22. **P3 — Real place names and landmarks.** Scenery uses Italian place-like names (Lago di Sera, Punta Stella, Forte, Porto…). Confirm they are fictional or that no protected building or trademark is reproduced.
23. **P3 — Brand and icon files.** `brand/*.svg`, `desktop/steam/icon.svg`/`icon.png`: no provenance note. Confirm authorship.
24. **P3 — Blender files.** `art/*.blend` are said to be generated by the scripts in `art/`. Confirm no third-party add-on assets, HDRIs or textures were packed into them (the scripts load none, but the `.blend` files were not inspected).

## H. Online services and privacy

25. **P2 — Privacy notice for the web edition.** The private-drive relay (Cloudflare Worker + D1, `server/index.js`) and the STUN server process IP addresses; WebRTC offers/answers stored temporarily contain IP candidates. Under the GDPR this is personal data. A short privacy notice (controller identity, purpose, legal basis, retention ≤ 2 h, processor Cloudflare, rights) is likely required for the hosted web edition. The desktop edition sends nothing to the publisher.
26. **P2 — LAN host on all interfaces.** The desktop edition listens on `0.0.0.0:8787` without encryption or authentication by default (`desktop/app/src/lan.rs`). The EULA discloses this, but consider product changes: opt-in hosting, or a visible notice on first start. Linux firewalls on SteamOS may prompt or block. (Security review is running separately.)
27. **P3 — Steam features.** No Steamworks SDK is linked (no Steam crate), so no achievements, cloud saves or Steam data use by the Game. Update the EULA if Steamworks is added later.

## I. EULA contents (version 0.2)

Decided by the owner on 2026-12-20: the publisher is a natural person in Poland; the EULA describes the actual licence state (code and original assets stay MIT; the EULA does not narrow MIT rights).

Resolved in EULA 0.2 (both languages):
28. **Governing law and courts:** Polish law; consumers keep the mandatory law and courts of their country of residence (sections 15–16).
29. **Prevailing language:** both versions equally binding; where they differ, the meaning more favourable to the consumer applies (section 16).
30. **Right of withdrawal and refunds:** left to the seller. On Steam, Valve sells the Game, so the EULA states that price, payment, refunds and withdrawal are handled by Valve (section 2). Counsel to confirm.
31. **Content-creator policy:** streaming and monetised videos allowed within MIT and third-party licences (section 8).
32. **Health warning:** photosensitivity warning added (section 10). Age rating (Steam/IARC questionnaire) still to check.
33. **Consumer-unsafe terms removed:** the licence is no longer "revocable" at will (termination only for serious breach after at least 14 days' notice, section 12); "as is" and the liability cap now apply only to non-consumers (sections 13–14); liability for intentional damage is never excluded (art. 473 §2 KC); unilateral changes are limited to listed valid reasons with 14 days' notice and a right to stop using the update (section 16); complaints answered within 14 days (cf. art. 7a of the Consumer Rights Act).
34. **GDPR notice:** an Article 13/14 notice for the private drive relay is now in section 9 (closes item 25 once the placeholders are filled).

Still open:
35. **P1 — Publisher data (Steam Direct, individual account).** Decided 2026-12-20: the owner sells as an individual through a Steam Direct (Steamworks) account. Under the Steam Distribution Agreement, Valve sells the Game to players and collects and remits sales tax/VAT on those sales; the publisher licenses the Game to Valve and receives revenue share. Consequences for the EULA: the consumer sale is with Valve (EULA section 2), and the publisher is the licensor and, for the web relay, the GDPR controller, so name, e-mail and a correspondence address are enough in section 1; NIP/CEIDG only if a business is registered. Still to settle with an accountant (not legal advice here): how the Valve revenue is taxed in Poland (PIT, whether it is business activity, registered or "działalność nierejestrowana"), the Steamworks tax interview (W-8BEN for a non-US individual and the US–Poland treaty claim to reduce US withholding), and whether Polish VAT registration is needed for supplies to Valve.
36. **P1 — Show the EULA in Steamworks.** Configure the EULA in Steamworks (custom EULA shown before first launch) and link it on the store page, so that it is provided before the contract as section 1 says. Ship `legal/EULA*.md` in the depot (`licenses/`).
37. **P2 — Data transfer basis.** Confirm Cloudflare's transfer mechanism (EU–US Data Privacy Framework and/or SCCs in its DPA) and accept Cloudflare's DPA for the account that runs the relay; fill section 9.
38. **P2 — Privacy in the web edition.** Make the section 9 notice reachable from the hosted web edition before the private drive is used (e.g. a "Privacy" link next to the private-drive start).
39. **P3 — No EU ODR link.** The EU online dispute resolution platform was closed in 2025 (Regulation (EU) 2024/3228), so the EULA no longer refers to it; section 15 points to Polish out-of-court options instead. Counsel to confirm the current UOKiK wording.

40. **P1 — Be able to honour the source offer (EULA section 17).** For each released version, archive for at least three years: the exact Git commit of the Game, the build scripts, and the exact CEF/Chromium version used (CEF `151.3.12+gd9cea67`, Chromium `151.0.7922.47`) with its source archive or a stable link, so that LGPL corresponding source can be supplied. Tag each release in Git. If the repository is published, fill the URL in section 17. Also partly answers item 10.
41. **P2 — Authorship notices in mods and copies.** EULA section 17 asks mod authors to keep all notices and to credit "Leonxlnx and Strada contributors". Make this easy: ship `licenses/` and `THIRD-PARTY-NOTICES.md` next to the game files (items 6–9), and keep the copyright line in `LICENSE` accurate (item 2).

---

## Recommended next steps (in order)

1. Owner decides items 1–4 (identity, chain of title, name/trademark, licence strategy).
2. Fix compliance gaps 6–8 (CEF licence file, Rust crate notices, notices in `dist/`) and add `legal/` files to the depot (item 9). These are code changes, not done in this draft.
3. Replace or clear the CC BY-SA trailer tracks (item 14); record licences of all trailer music (item 15).
4. Confirm asset provenance (items 13, 20–24).
5. Fill and publish the privacy notice in EULA section 9 (items 34, 37, 38).
6. Fill all `[TO FILL]` / `[DO UZUPEŁNIENIA]` placeholders.
7. **Have a qualified lawyer review the EULA (EN and PL), the notices and the privacy notice before publication.**

## J. Steam edition only (decided 2026-12-20)

42. **Scope.** Only the Rust desktop edition is released on Steam. EULA 0.4 covers only that edition. The desktop edition sends no data to the publisher: its private-drive mode finds no `/api/drive` on the local server and shows "unavailable" (`src/duo.js`, `desktop/app/src/server.rs`). The GDPR notice for the web relay moved to `legal/PRIVACY-WEB.md` (items 34, 37, 38 now apply to that file, only if the web version stays online). EULA section 9 now covers only e-mail contact with the publisher.
43. **P3 — Hide private drive in the desktop build.** The desktop menu still offers the private drive, which can only fail there. Hiding it when `?desktop` is set would match the EULA ("not available in the Game") and avoid confusing players.

## K. Steam-only clean-up (2026-12-20)

44. Done: web, portable and Strada free-roam parts removed; in-game sound is fully synthesized (MP3 tracks removed); QR Code Generator removed. Items 8, 13, 20, 25, 34, 37, 38 and 43 no longer apply to the shipped product.
45. Done: items 6, 7 and 9 — `stage.sh` ships CEF licence, Chromium credits, `RUST-CRATES-LICENSES.txt`, `THIRD-PARTY-NOTICES.md` and the EULA, and fails if any is missing.
46. Open: `THIRD-PARTY-NOTICES.md` sections about the web edition, music and plates still describe the old layout in places; trim them in the lawyer review.
