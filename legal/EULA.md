# Modern Turbo Challenge — End User License Agreement (EULA)

**Draft version 0.1 — 2026-12-20. Not yet reviewed by a lawyer. Do not publish until every `[TO FILL: ...]` item is completed and the text has been reviewed (see `legal/OPEN-QUESTIONS.md`).**

---

## 1. Who this agreement is between

This End User License Agreement ("Agreement") is between:

- **[TO FILL: publisher's full legal name, legal form, registered address, company/tax registration number]** ("we", "us", "the Publisher"); and
- **you**, the person who installs, opens or plays the game.

It applies to the video game **Modern Turbo Challenge** in all editions we distribute: the desktop edition for Linux/SteamOS sold on Steam, the web edition played in a browser, and the offline single-file HTML edition, together with updates, patches and documentation we supply (together, "the Game").

By installing, opening or playing the Game, you accept this Agreement. If you do not accept it, do not use the Game. If you bought the Game on Steam, your refund rights under Steam's refund policy and under the law are not affected.

## 2. Steam

If you obtained the Game through Steam, the **Steam Subscriber Agreement** between you and Valve Corporation also applies. If this Agreement and the Steam Subscriber Agreement conflict about your use of Steam or of content obtained through Steam, the Steam Subscriber Agreement takes precedence. Valve is not a party to this Agreement and is not responsible for the Game.

## 3. Open-source licences come first

This is important, so we put it before everything else.

- **The Game's own source code and original assets are open source.** They are released under the **MIT License** (file `LICENSE`, shipped in `licenses/LICENSE.txt`), copyright "Leonxlnx and Strada contributors". According to the project documentation, this covers the code, the original 3D models, textures, in-game music and the Blender scenes and generators.
- **The Game also contains third-party open-source software**, including three.js, QR Code Generator, Rust libraries, and the Chromium Embedded Framework with Chromium and its components. Each is listed with its licence in `THIRD-PARTY-NOTICES.md` and the files in the `licenses/` folder.
- **Nothing in this Agreement limits, replaces or adds conditions to any right you have under the MIT License or any other open-source licence** that covers a part of the Game. If a provision of this Agreement conflicts with such a licence for the part it covers, the open-source licence wins for that part. In particular, the restrictions in section 5 do not apply to anything you are allowed to do under an open-source licence, including copying, modifying and redistributing MIT-licensed material, and modifying or reverse-engineering components covered by the GNU Lesser General Public License (for example, parts of Chromium) as that licence permits.
- What this Agreement does govern: your use of the Game **as a product we distribute and support**, including the Steam edition and its delivery, our online services (section 7), our names, logos and trademarks (section 4), and our relationship with you as a customer (warranty, liability, support, updates).

## 4. Licence we grant you

Subject to section 3, we grant you a **personal, non-exclusive, non-transferable, revocable licence** to install and play the Game on devices you own or control, for your **personal, non-commercial entertainment**, in line with this Agreement and, for the Steam edition, the Steam Subscriber Agreement.

**Names and trademarks.** The MIT License covers copyright, not trademarks. The names "Modern Turbo Challenge" and "Strada", our logos and wordmark, and the Steam store page are not licensed to you except to refer to the Game truthfully. You may not present a modified or redistributed version as an official release by us. `[TO FILL: list which names and logos are claimed as trademarks, and any registrations]`

## 5. What you must not do

Except as allowed by section 3 (open-source licences) or by law that cannot be excluded, you must not:

1. use the Game in a way that breaks the law or infringes the rights of others;
2. use our online services (section 7) to attack, overload, probe or disrupt them, or to get access you are not invited to (for example, using or sharing someone else's host pass or invitation without permission);
3. resell, rent or share your Steam account or Steam licence for the Game, except as Steam allows;
4. remove or hide the copyright and licence notices in the Game, including the `licenses/` folder and `THIRD-PARTY-NOTICES.md` (the open-source licences require these notices to stay);
5. use our names, logos or the Game's store materials to suggest that we endorse you or your product;
6. use the third-party trailer music (section 6) outside the terms of its own licence.

## 6. Third-party components and music

The Game includes software, libraries and engines from third parties under their own licences. They are listed in **`THIRD-PARTY-NOTICES.md`** together with their licences and copyright notices, and the licence texts are in the **`licenses/`** folder of the desktop edition. Those licences govern your use of those components.

**Music in the Game.** The two in-game music tracks, "Afterglow" and "Highline", are original works created for the Game and released with it under the MIT License. All other in-game sound is generated by the Game's code in real time. The Game contains no third-party music.

**Music in trailers and promotional videos.** Some trailers and promotional videos for the Game use music by other artists under Creative Commons licences (CC BY and CC BY-SA). That music is **not** part of the Game and is not licensed to you by this Agreement. It is credited in `THIRD-PARTY-NOTICES.md` and next to each published video, and you may use it only under its own Creative Commons licence.

**Fonts.** The Game does not include font files. It uses fonts already installed on your system.

## 7. Online and network features

**Offline play.** The solo game runs on your own device. It does not need an account, and the Game contains no advertising or analytics code.

**LAN play (desktop edition, and web edition with the local server).** Each running copy of the desktop edition acts as a race host on your local network: it listens on **TCP port 8787 on all network interfaces** and serves the game to itself on `127.0.0.1` port 47615. Other players on the same network connect by entering the host's IP address and a room name. **LAN connections are not encrypted and rooms have no password.** Use LAN play only on networks you trust, such as your home network, and not on public Wi-Fi. You can switch hosting off with the `--no-lan` launch option. The data exchanged is the race setup, the room name and players' control inputs and race state.

**Private drive (web edition only).** The online web edition offers an invitation-only drive for two people. It uses a relay we operate on Cloudflare (Cloudflare Workers and a D1 database) to exchange connection data, and a public STUN server (`stun.cloudflare.com`) to set up a direct WebRTC connection between the two players. See section 9 for the data involved. Keep your host pass and invitation codes private; anyone who has them can use them.

**No guarantee of availability.** Online and network features may be changed, limited, suspended or withdrawn at any time, for example for security or maintenance. They depend on your network and on third-party services (Steam, Cloudflare). To the extent permitted by law, we do not guarantee that they will be available, uninterrupted or error-free.

**Acceptable use.** When playing with others, be fair and respectful. Do not use the network features to harass anyone, to interfere with other players' devices or networks, or to send malformed or excessive data.

## 8. Your content (photo mode)

Photo mode lets you save pictures of the Game as PNG files on your device. These pictures are created by you and stay on your device; we do not receive them. You may use and share your pictures for any personal or non-commercial purpose, and for commercial purposes as far as the MIT License and the third-party licences allow. Your pictures show the Game's assets; please do not present them as official material from us. `[TO FILL: confirm whether the publisher wants to state an explicit policy for streaming, videos and monetised content — a permissive "let's play" policy is recommended]`

## 9. Privacy — what data the Game handles

This section describes only what the Game's code does. `[TO FILL: link to a full privacy notice if required by applicable law, e.g. the GDPR, for the web edition and private drive relay]`

- **Saves and settings** (records, ghost laps, language, display and CRT settings, LAN host address) are stored **only on your device**: in your browser's local storage (web and offline editions), or in the desktop edition's Chromium profile under `$XDG_DATA_HOME/ModernTurboChallenge/profile` (normally `~/.local/share/ModernTurboChallenge/profile`). The desktop edition may also save `display-mode-restore.json` in its data folder to restore your screen resolution after a crash. We do not receive this data. Deleting these files deletes your saves.
- **Language.** The desktop edition passes your system language to the Game to choose the interface language. It is not sent to us.
- **LAN play** sends data only to the host you choose on your local network (see section 7).
- **Private drive (web edition).** Our relay temporarily stores one session at a time: a room identifier, seat keys stored as SHA-256 hashes, an optional PIN, the chosen car and start settings, timestamps, the latest driving frames, and the WebRTC connection offer and answer (which can contain the IP addresses of the two players). There are no accounts, names or driving history. Invitations expire after 15 minutes and sessions after at most 2 hours. A session is deleted when it is closed, and an expired session is overwritten by the next one. Like any web service, Cloudflare processes your IP address to deliver the connection. The STUN server operated by Cloudflare sees your IP address when the WebRTC connection is set up.
- **Steam** processes data under Valve's own privacy policy.
- The Game contains no advertising, analytics or tracking code.

## 10. Updates

We may provide updates, fixes or new versions, for example through Steam's automatic updates. Updates may change or remove features. This Agreement applies to updates unless a new agreement comes with them. Where the law gives you a right to updates needed to keep the Game in conformity (for example in the EU), that right is not affected.

## 11. Termination

You may end this Agreement at any time by uninstalling and deleting the Game. We may end the licence in section 4 if you seriously breach this Agreement and, where the breach can be fixed, do not fix it within a reasonable time after we tell you. When it ends, you must stop using the Game edition we distributed to you. Termination does **not** affect any rights you have under the MIT License or other open-source licences (section 3), or rights you have under consumer law. Sections 3, 6, 12, 13, 14 and 15 survive termination.

## 12. Warranty disclaimer

The Game is provided **"as is" and "as available"**. To the fullest extent permitted by law, we make no warranties beyond those that the law requires, including no implied warranties of merchantability, fitness for a particular purpose or non-infringement, and no warranty that the Game will be error-free or run on every device. The open-source components also come with no warranty from their authors, as stated in their licences.

This section does not limit your statutory rights as a consumer (see section 14).

## 13. Limitation of liability

To the fullest extent permitted by law:

- we are not liable for indirect, incidental, special or consequential losses, or for loss of data, profits or goodwill, arising from your use of the Game; and
- our total liability to you for all claims relating to the Game is limited to the amount you paid for the Game.

**Nothing in this Agreement limits or excludes liability** for death or personal injury caused by negligence, for fraud or wilful misconduct, for gross negligence where the law does not allow it to be limited, or any other liability that cannot be limited or excluded by law.

## 14. Consumer rights

If you are a consumer, you have legal rights in relation to the Game that this Agreement cannot take away. In particular, if you live in the European Union or the United Kingdom, the mandatory rules of consumer law in your country of residence apply in addition to this Agreement, including your rights where digital content is faulty or does not conform to the contract, and, where applicable, your right of withdrawal (which may end once the download or play has started with your consent). If any part of this Agreement conflicts with those rules, those rules prevail.

## 15. Governing law, disputes and general terms

- **Governing law:** `[TO FILL: e.g. the law of Poland]`, without regard to its conflict-of-laws rules. If you are a consumer, this choice does not deprive you of the protection of the mandatory laws of your country of residence.
- **Courts:** `[TO FILL: competent courts]`. If you are a consumer, you may also bring proceedings in the courts of your country of residence. `[TO FILL: if relevant, information about online dispute resolution / consumer ADR]`
- **Severability:** if a provision is found invalid, the rest of the Agreement stays in force and the invalid provision is replaced by a valid one closest to its purpose.
- **Entire agreement:** this Agreement, the open-source licences referred to in section 3 and, for the Steam edition, the Steam Subscriber Agreement are the whole agreement about the Game.
- **Changes:** we may update this Agreement for future versions of the Game. Material changes will be announced in the Game, on its store page or with the update. Changes do not apply retroactively to versions you already have, unless you agree.
- **Language:** this Agreement is available in English and Polish. `[TO FILL: which language prevails in case of difference]`
- **No waiver:** if we do not enforce a provision, we do not give up our right to enforce it later.

## 16. Contact

**[TO FILL: publisher name, postal address, contact e-mail, website, support channel]**

---

*Version 0.1 (draft) — 2026-12-20. Applies to Modern Turbo Challenge 1.0.0 and later until replaced.*
