# Modern Turbo Challenge — End User License Agreement (EULA)

**Draft version 0.3 — 2026-12-20. Drafted for a publisher who is a natural person based in Poland. Not yet reviewed by a lawyer. Do not publish until every `[TO FILL: ...]` item is completed and the text has been reviewed (see `legal/OPEN-QUESTIONS.md`).**

---

## 1. Who this agreement is between

This End User License Agreement ("Agreement") is between:

- **[TO FILL: publisher's full name (as the developer/publisher shown on Steam); contact e-mail address; address for correspondence (a correspondence address is enough, it need not be a home address); and only if the publisher has a registered business, its tax identification number (NIP) and CEIDG entry]** ("we", "us", "the Publisher"); and
- **you**, the person who installs, opens or plays the game.

It applies to the video game **Modern Turbo Challenge** in all editions we distribute: the desktop edition for Linux/SteamOS distributed on Steam, the web edition played in a browser, and the offline single-file HTML edition, together with updates, patches and documentation we supply (together, "the Game").

We make this Agreement available before purchase (on the Game's Steam store page) and in the Game, so that you can read, save and print it. By installing, opening or playing the Game, you accept this Agreement. If you do not accept it, do not use the Game; if you bought it, you can ask for a refund as described in section 2.

**Consumer.** In this Agreement, "consumer" means a natural person who uses the Game for purposes not directly related to their business or profession. Under Polish law, the protection given to consumers against unfair contract terms also applies to a natural person who runs a business but acquires the Game for purposes that are not of a professional character for that business.

## 2. Steam: purchase, payment and refunds

If you obtained the Game through Steam, you bought it **from Valve Corporation**, under the **Steam Subscriber Agreement**. Price, payment, delivery of the download, refunds and, where applicable, your statutory right of withdrawal are handled by Valve under its terms and under the law; this Agreement does not change them. If this Agreement and the Steam Subscriber Agreement conflict about your use of Steam or of content obtained through Steam, the Steam Subscriber Agreement takes precedence. Valve is not a party to this Agreement.

This Agreement governs the licence to use the Game that we, as the author and publisher, grant you, and our own obligations to you.

## 3. Open-source licences come first

This is important, so we put it before everything else.

- **The Game's own source code and original assets are open source.** They are released under the **MIT License** (file `LICENSE`, shipped in `licenses/LICENSE.txt`), copyright "Leonxlnx and Strada contributors". According to the project documentation, this covers the code, the original 3D models, textures, in-game music and the Blender scenes and generators.
- **The Game also contains third-party open-source software**, including three.js, QR Code Generator, Rust libraries, and the Chromium Embedded Framework with Chromium and its components. Each is listed with its licence in `THIRD-PARTY-NOTICES.md` and the files in the `licenses/` folder.
- **Nothing in this Agreement limits, replaces or adds conditions to any right you have under the MIT License or any other open-source licence** that covers a part of the Game. You do not need to accept this Agreement to exercise those rights. If a provision of this Agreement conflicts with such a licence for the part it covers, the open-source licence wins for that part. In particular, the restrictions in section 5 do not apply to anything you are allowed to do under an open-source licence, including copying, modifying and redistributing MIT-licensed material, and modifying or reverse-engineering components covered by the GNU Lesser General Public License (for example, parts of Chromium) as that licence permits.
- **Source code and mods.** You can get the complete source code of the Game on request, and mods are welcome; see section 17.
- What this Agreement does govern: your use of the Game **as a product we distribute and support**, our online services (section 7), our names and logos (section 4), and our relationship with you (conformity, liability, support, updates).

## 4. Licence we grant you

Subject to section 3, we grant you a **personal, non-exclusive, non-transferable licence**, for an indefinite period, to install and play the Game on devices you own or control, for your personal entertainment, in line with this Agreement and, for the Steam edition, the Steam Subscriber Agreement. We may end this licence only in the cases described in section 12.

**Names and logos.** The MIT License covers copyright, not trademarks. The names "Modern Turbo Challenge" and "Strada" and our logos are not licensed to you except to refer to the Game truthfully. You may not present a modified or redistributed version as an official release by us. `[TO FILL: list which names and logos are claimed as trademarks, and any registrations]`

## 5. What you must not do

Except as allowed by section 3 (open-source licences) or by law that cannot be excluded, you must not:

1. use the Game in a way that breaks the law or infringes the rights of others;
2. use our online services (section 7) to attack, overload, probe or disrupt them, or to get access you are not invited to (for example, using or sharing someone else's host pass or invitation without permission);
3. resell, rent or share your Steam account or Steam licence for the Game, except as Steam allows;
4. remove or hide the copyright and licence notices in the Game, including the `licenses/` folder and `THIRD-PARTY-NOTICES.md` (the open-source licences require these notices to stay);
5. use our names or logos to suggest that we endorse you or your product.

## 6. Third-party components and music

The Game includes software, libraries and engines from third parties under their own licences. They are listed in **`THIRD-PARTY-NOTICES.md`** together with their licences and copyright notices, and the licence texts are in the **`licenses/`** folder of the desktop edition. Those licences govern your use of those components.

**Music in the Game.** The two in-game music tracks, "Afterglow" and "Highline", are original works created for the Game and released with it under the MIT License. All other in-game sound is generated by the Game's code in real time. The Game contains no third-party music.

**Music in trailers and promotional videos.** Some trailers and promotional videos for the Game use music by other artists under Creative Commons licences. That music is **not** part of the Game and is not licensed to you by this Agreement. It is credited in `THIRD-PARTY-NOTICES.md` and next to each published video, and any use of it is governed only by its own licence.

**Fonts.** The Game does not include font files. It uses fonts already installed on your system.

## 7. Online and network features

**Offline play.** The solo game runs on your own device. It does not need an account, and the Game contains no advertising or analytics code.

**LAN play (desktop edition, and web edition with the local server).** Each running copy of the desktop edition acts as a race host on your local network: it listens on **TCP port 8787 on all network interfaces** and serves the game to itself on `127.0.0.1` port 47615. Other players on the same network connect by entering the host's IP address and a room name. **LAN connections are not encrypted and rooms have no password.** Use LAN play only on networks you trust, such as your home network, and not on public Wi-Fi. You can switch hosting off with the `--no-lan` launch option. The data exchanged is the race setup, the room name and players' control inputs and race state. A player who hosts or joins a LAN race is responsible for choosing whom to play with; we do not operate or monitor LAN races.

**Private drive (web edition only).** The online web edition offers an invitation-only drive for two people, free of charge. It uses a relay we operate on Cloudflare (Cloudflare Workers and a D1 database) to exchange connection data, and a public STUN server (`stun.cloudflare.com`) to set up a direct WebRTC connection between the two players. See section 9 for the data involved. Keep your host pass and invitation codes private; anyone who has them can use them.

**Availability.** The paid Steam edition does not depend on our online services: solo play and LAN play work without them. The free private drive may be changed, limited, suspended or withdrawn, for example for security, maintenance or legal reasons, or if we stop operating it; we will give notice in the web edition where we reasonably can. Network features depend on your network and on third-party services (Steam, Cloudflare).

**Acceptable use.** When playing with others, be fair and respectful. Do not use the network features to harass anyone, to interfere with other players' devices or networks, or to send malformed or excessive data.

## 8. Your content (photo mode)

Photo mode lets you save pictures of the Game as PNG files on your device. These pictures are created by you and stay on your device; we do not receive them. You may use and share your pictures, and record and share videos and streams of your play, including monetised ones, as far as the MIT License and the third-party licences allow. Please do not present them as official material from us.

## 9. Privacy — what data the Game handles

This section describes only what the Game's code does. It is also our information notice under Articles 13 and 14 of the EU General Data Protection Regulation (GDPR) for the private drive relay.

- **Saves and settings** (records, ghost laps, language, display and CRT settings, LAN host address) are stored **only on your device**: in your browser's local storage (web and offline editions), or in the desktop edition's Chromium profile under `$XDG_DATA_HOME/ModernTurboChallenge/profile` (normally `~/.local/share/ModernTurboChallenge/profile`). The desktop edition may also save `display-mode-restore.json` in its data folder to restore your screen resolution after a crash. We do not receive this data. Deleting these files deletes your saves.
- **Language.** The desktop edition passes your system language to the Game to choose the interface language. It is not sent to us.
- **LAN play** sends data only to the host you choose on your local network (see section 7). We do not receive it.
- **Steam** processes data under Valve's own privacy policy. The Game itself does not use Steam data.
- The Game contains no advertising, analytics or tracking code.

**Private drive relay (web edition only).**

- **Controller:** the Publisher (section 1). Contact: `[TO FILL: e-mail address for privacy requests]`.
- **Data:** a room identifier, seat keys stored as SHA-256 hashes, an optional four-digit PIN, the chosen car and start settings, timestamps, the latest driving frames, and the WebRTC connection offer and answer, which can contain the IP addresses of the two players. Cloudflare also processes your IP address to deliver the connection. There are no accounts, names or driving history.
- **Purpose and legal basis:** to provide the private drive you ask for (Article 6(1)(b) GDPR), and to keep the service secure and working (our legitimate interest, Article 6(1)(f) GDPR).
- **Retention:** invitations expire after 15 minutes and sessions after at most 2 hours. A session is deleted when it is closed, and an expired session is overwritten by the next one.
- **Recipients:** Cloudflare, Inc. as our hosting provider (processor), and the STUN server operated by Cloudflare, which sees your IP address when the connection is set up. The other player receives your connection data, including your IP address, because the connection is direct. Data may be processed outside the European Economic Area; `[TO FILL: transfer basis, e.g. Cloudflare's certification under the EU–US Data Privacy Framework and/or standard contractual clauses in its data processing addendum]`.
- **Your rights:** access, rectification, erasure, restriction, objection (for processing based on legitimate interest) and, where applicable, data portability. Because sessions last at most 2 hours and are not linked to your identity, we may be unable to identify your data after the session ends. You may lodge a complaint with the President of the Personal Data Protection Office (Prezes Urzędu Ochrony Danych Osobowych, ul. Stawki 2, 00-193 Warsaw, Poland) or the supervisory authority in your country.
- **Voluntary:** providing the data is voluntary, but the private drive cannot work without it. We do not make automated decisions about you.

## 10. Health warning

A small number of people may experience seizures or loss of awareness when exposed to flashing lights or patterns, including in video games, even with no history of epilepsy. The Game contains flashes (for example crash effects) and moving patterns. If you or anyone in your family has had such a condition, consult a doctor before playing. Stop playing immediately and consult a doctor if you experience dizziness, altered vision, eye or muscle twitching, disorientation, involuntary movements or convulsions. Take regular breaks.

## 11. Updates

We may provide updates, fixes or new versions, for example through Steam's automatic updates. Where the law requires us or the seller to supply updates needed to keep the Game in conformity with the contract (including security updates) for the period you can reasonably expect, that obligation is not affected. Other updates may change features for valid reasons such as security, compatibility, legal requirements or fixing errors; if an update would substantially and negatively affect your access to or use of the Game, you have the rights the law gives you in that case.

## 12. Termination

You may end this Agreement at any time by uninstalling and deleting the Game. We may end the licence in section 4 only if you seriously breach section 5 and, where the breach can be fixed, do not fix it within at least 14 days after we tell you in writing or by e-mail. When it ends, you must stop using the Game edition we distributed to you. Termination does **not** affect any rights you have under the MIT License or other open-source licences (section 3), or rights you have under consumer law. Sections 3, 6, 13, 14, 16 and 17 survive termination.

## 13. Conformity and warranty

**If you are a consumer**, you have the statutory rights that apply when digital content is not in conformity with the contract (in Poland, under Chapter 5b of the Consumer Rights Act of 30 May 2014). For the Steam edition these rights apply in relation to the seller (Valve) as well as to us where the law provides. This Agreement does not limit or exclude those rights.

**If you are not a consumer**, the Game is provided "as is", and to the fullest extent permitted by law, statutory warranty for defects (rękojmia) and any implied warranties are excluded.

The open-source components come with no warranty from their authors, as stated in their licences; this does not reduce our own obligations described above.

## 14. Liability

**If you are a consumer**, we are liable under the applicable law, and nothing in this Agreement excludes or limits that liability.

**If you are not a consumer**, to the fullest extent permitted by law: (a) we are not liable for lost profits, loss of data (except where caused by a defect in the Game's save function that we failed to fix) or indirect losses; and (b) our total liability for all claims relating to the Game is limited to the amount you paid for the Game, or 100 PLN if you paid nothing.

**In every case**, nothing in this Agreement limits or excludes liability for damage caused intentionally (wilful misconduct), for death or personal injury, for fraud, or any other liability that cannot be limited or excluded by law.

## 15. Consumer rights

If you are a consumer, you keep all rights that the law of your country of residence gives you and that cannot be excluded by contract. If any part of this Agreement conflicts with those rules, those rules prevail. Terms of this Agreement that are unclear are interpreted in your favour.

If you are a consumer in Poland, you may use out-of-court complaint and redress procedures, for example help from a municipal or district consumer ombudsman (rzecznik konsumentów) or a consumer organisation, or proceedings before a permanent consumer arbitration court at the Trade Inspection (Inspekcja Handlowa). Information is available at `https://prawakonsumenta.uokik.gov.pl`. Using these procedures is voluntary for both sides.

## 16. Governing law, disputes and general terms

- **Governing law:** Polish law. If you are a consumer living in another country, this choice does not deprive you of the protection given to you by the mandatory provisions of the law of your country of residence.
- **Courts:** disputes are resolved by the common courts competent under the applicable rules. If you are a consumer, you may always bring proceedings in the courts of your place of residence, and we may bring proceedings against you only there.
- **Severability:** if a provision is found invalid or not binding, the rest of the Agreement stays in force. For contracts with consumers, an unfair term does not bind you, and the rest of the Agreement stays binding.
- **Entire agreement:** this Agreement, the open-source licences referred to in section 3 and, for the Steam edition, the Steam Subscriber Agreement are the whole agreement about the Game between you and us.
- **Changes:** we may change this Agreement for future versions of the Game only for valid reasons: a change in the law, a decision of an authority or court, a change in the Game's features or online services, or improving the protection of players or of data. We will announce changes at least 14 days before they take effect, in the Game, on its store page or with the update. A change does not apply to the version you already have unless you agree. If you do not accept a change, you may stop using the updated version and end this Agreement; your rights under section 3 and under consumer law are not affected.
- **Language:** this Agreement is available in English and Polish. Both versions are equally binding. If they differ, the meaning more favourable to the consumer applies.
- **No waiver:** if we do not enforce a provision, we do not give up our right to enforce it later.

## 17. Source code, authorship and mods

**Written offer of source code.** The Game is built from open-source code. On request, we will give anyone who received the Game from us (including every Steam buyer) the complete corresponding source code of the Game edition they received:

- the Game's own source code and original assets (MIT License), including the build and packaging scripts used to make the Steam edition; and
- for the third-party open-source components, the exact versions used with their source code or a link to it, and, for components under the GNU Lesser General Public License (for example FFmpeg inside the Chromium Embedded Framework), the complete corresponding source code of those components as that licence requires.

Send your request to the e-mail address in section 18 and say which version of the Game you have. We supply the source code free of charge as a download link; if you ask for a physical medium, we charge no more than our cost of physically making and sending it. This offer is valid for at least three years after we last distribute the version concerned. `[TO FILL: optionally, the URL of a public source repository; where the exact source is published there, a link satisfies this offer]`

**Authorship and attribution.** We respect the authors of every part of the Game. All copyright notices, author credits and licence texts are kept in the Game, in its source code and in `THIRD-PARTY-NOTICES.md`, as each licence requires. Anyone who copies, modifies or redistributes the Game or a part of it must keep them too, in particular:

- **MIT** (the Game, three.js, QR Code Generator, many Rust libraries): include the copyright notice and the licence text in all copies or substantial portions;
- **BSD** (for example the Chromium Embedded Framework and parts of Chromium): keep the copyright notice, the list of conditions and the disclaimer, and do not use the authors' names to endorse a derived product without permission;
- **Apache License 2.0** (some Rust libraries): include the licence, keep copyright, patent, trademark and attribution notices and any `NOTICE` file, and mark modified files as changed;
- **GNU LGPL** (components inside Chromium): keep the notices and provide or offer the corresponding source as that licence requires;
- **Creative Commons BY / BY-SA** (trailer music, not part of the Game): credit the author, name the licence with a link, indicate changes, and for BY-SA share adaptations under the same licence.

**Mods are welcome.** We encourage you to make and share modifications ("mods"): new cars, tracks, music, rules, translations or tools. Under the MIT License you may use, copy, modify, merge, publish, distribute, sublicense and sell copies of the Game's code and original assets, as long as the MIT copyright and licence notice is included. Beyond what the law and the open-source licences already require, we only ask that you:

1. keep the authorship and licence notices described above, and credit the original authors of the Game ("Leonxlnx and Strada contributors") in your mod;
2. make clear that your mod is unofficial, for example "a mod for Modern Turbo Challenge"; you may name the Game truthfully, but do not use our logos as your mod's logo or suggest that we endorse it (section 4);
3. include only third-party material (music, models, fonts, code) that you have the right to use, and credit it as its licence requires;
4. do not make mods that harm players, for example by containing malware, collecting data without consent, or attacking LAN hosts or our online services (section 5).

**Mods are the responsibility of their authors.** We do not check, support or guarantee mods, and updates to the Game may stop a mod from working. Install mods only from sources you trust and back up your saves first. Players using different versions or mods may not be able to race together over LAN. This does not limit our liability for the Game itself towards consumers (sections 13 and 14).

## 18. Contact

**[TO FILL: publisher's name, address for correspondence, contact e-mail, website, support channel]**

Complaints about the Game (including non-conformity) can be sent to the e-mail address above. We will reply within 14 days. For the Steam edition, refund and payment matters are handled by Steam Support.

---

*Version 0.3 (draft) — 2026-12-20. Applies to Modern Turbo Challenge 1.0.0 and later until replaced.*
