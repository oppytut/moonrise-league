# Pesan permohonan data Liquipedia (siap salin)

Panduan singkat: buka https://liquipedia.net/api#api-site-contact di browser biasa, isi 6 kolom, pilih paket `Free (check FAQ first)`, lalu tempel Teks 1 ke kolom Message (batas 2.000 karakter; Teks 1 panjangnya 1.761 karakter).

| Kolom                   | Isi                      |
| ----------------------- | ------------------------ |
| Full name               | Namamu sendiri           |
| Email                   | Email yang kamu pantau   |
| Company name (optional) | Kosongkan                |
| Country                 | Indonesia                |
| Pricing plan            | `Free (check FAQ first)` |
| Message                 | Teks 1 di bawah          |

## Teks 1 - untuk kolom Message formulir

```text
Applying for the Free Plan (open-source, non-commercial public website).

What it is and who it is for: Moonrise League is a free fan-made browser game for Indonesian esports fans. Players draft five players, a substitute and a coach from past rosters, then play a simulated season. Code is fully open source under AGPL-3.0-or-later: https://github.com/oppytut/moonrise-league. It is a game, not a stats site or wiki browser, and replicates no Liquipedia pages or features.

Liquipedia data and how we use it: for ONE game (wiki=mobilelegends), historical squad memberships (/squadplayer) and player lane roles (/player) for specific Indonesian league seasons (plus basic season identifiers from /tournament if allowed), to build starter/substitute rosters in our game schema. We also need coach nicknames. No photos, logos, live scores or match feeds. Player ratings (60-95) and coach skills are our own invented game values, not Liquipedia facts.

Where published: on GitHub Pages (https://oppytut.github.io/moonrise-league/) as a static site. Your API is never called by users' browsers and our API key is never shipped or committed. Only a small local script fetches offline during occasional manual refreshes, caching responses on disk and staying within the plan rate limit. We specifically ask permission to store the result as ONE derived static JSON file committed to our public repo (game fields + a sourceUrl link to the relevant Liquipedia page per team, not raw API responses), under CC BY-SA 3.0 with visible attribution linking to Liquipedia and CC BY-SA 3.0 in our About screen.

How monetized: it is not monetized at all. No ads, no sponsorships, no in-app purchases, no paid features. No betting, gambling, predictions or wagering of any kind.
```

## Teks 2 - tindak lanjut setelah Liquipedia membalas (1.831 karakter)

```text
Thank you for your reply on Moonrise League (https://github.com/oppytut/moonrise-league, free plan, wiki=mobilelegends rosters). Before I start fetching, I would like to confirm three details in writing so I comply with your terms:

1. Derived static JSON in our public repo: Am I allowed to commit one derived static JSON file (only team names, player nicknames, position roles, coach nicknames, season membership and a sourceUrl per team - not raw API dumps) to packages/data/catalogs/ in our public GitHub repository, served as a static file from GitHub Pages under CC BY-SA 3.0?

2. Duration and snapshots: I understand free access is usually limited-time. May the derived static JSON snapshots I fetch and publish DURING the approved access period remain hosted permanently in that public repository and on GitHub Pages (under CC BY-SA 3.0 with attribution to Liquipedia and links to the source pages) even after my API token expires? Or is data retention/deletion required on expiry? If renewable or longer-term free access is possible for a community fan game linking back to Liquipedia, I am glad to apply for it.

3. Future mobile store apps (Google Play / Apple App Store): Later I plan to wrap the same open-source code with Capacitor as free, ad-free apps. Is bundling that CC BY-SA 3.0 derived JSON inside store apps allowed (considering store terms / technical protection measures under CC BY-SA)? Until you confirm in writing, any store app build will use ONLY our CC0 invented sample catalog and will never bundle Liquipedia-derived data or contain an API key.

For attribution, my About screen already links CC BY-SA 3.0 and Liquipedia plus a link to the JSON file where every team has its source page URL (https://liquipedia.net/...). Please let me know if you require different wording or a specific link format.
```

## Pembuka Discord - kanal `#api-help` di https://discord.gg/liquipedia (645 karakter)

```text
Hi! I submitted a Free Plan request via https://liquipedia.net/api for Moonrise League (an AGPL-3.0 open-source, non-commercial fan game for Indonesian esports fans: draft rosters + a simulated season, no ads, no betting, replicates no Liquipedia features). I need historical rosters (wiki=mobilelegends, /squadplayer + /player lane roles) converted into one derived static JSON file in our public GitHub repo (CC BY-SA 3.0, sourceUrl links, offline batch fetching only, never raw API dumps or keys). If it gets rejected or needs clarification, could I confirm here whether publishing that derived static JSON under CC BY-SA 3.0 is okay? Thanks!
```

Paket lengkap beserta alasan dan langkah setelah izin turun ada di `.omo/drafts/liquipedia-application.md` (tidak di-commit).
