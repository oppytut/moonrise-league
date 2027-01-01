# Catalogs

A catalog is one JSON file with every league, season, team, player and coach of the game.

## License

`sample.json` is [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/): copy, change and share it freely, no credit needed. The code of this package, including the generator that wrote the first version of the file, is AGPL-3.0-or-later like the rest of the repository. The web app loads the catalog as a separate file, so data and code stay separate works.

## Everything in the sample is invented

No player, coach or club in `sample.json` is meant to be a real one. If a name turns out to belong to somebody, please open an issue and it will be changed.

| Club                | Character                                                 |
| ------------------- | --------------------------------------------------------- |
| Badai Selatan (BSL) | Storm chasers, nicknamed after wind, rain and thunder     |
| Gerbong Utara (GRU) | A railway family with an old-school coach                 |
| Bengkel Juara (BKJ) | Mechanics who met in a motorcycle workshop                |
| Arus Kapuas (AKS)   | River people who take their time                          |
| Regu Subuh (RSB)    | The night watch, awake until dawn with fried snacks       |
| Layar Samudra (LYS) | Sailors with a calm captain on the bench                  |
| Rimba Tujuh (RTJ)   | Forest animals and hard wood                              |
| Pasar Malam (PSR)   | The night fair: loud, bright and hard to predict          |
| Kelas Sore (KLS)    | A school club that joined when the league grew to 9 teams |

The invited clubs come from other countries and only play the international event.

## Editing

`sample.json` is the source of truth: edit it by hand. Nothing regenerates it.

```sh
pnpm --filter @moonrise/data validate catalogs/sample.json
```

The path is relative to `packages/data`. Each problem is printed as `file:line path: rule`, and `pnpm test` checks every catalog in this folder too.

- `rating` is an integer from 60 to 95. A team has 5 starters, one per role, and 1 to 5 reserves.
- `personId` says who somebody is. Keep it the same when a player or coach appears in another season or club.
- List a new team in `teamIds` or `inviteeIds` of its season, otherwise it never plays.

`pnpm --filter @moonrise/data generate <file>` writes the original generated sample to a file; without a file it prints it. Do not point it at `sample.json` unless you want to lose the edits made there.

## Real data: the gate

The code accepts a catalog with `"kind": "real"`, but this folder holds none. This section says when one may be added. It is our reading of the terms on 29 December 2026, not legal advice.

### What the source allows

- Liquipedia text is CC BY-SA 3.0 and needs attribution.
- Its [API terms of use](https://liquipedia.net/api-terms-of-use) say that the MediaWiki API is for editing Liquipedia: "Use of the API for non-editing purposes is not supported". Scraping HTML pages is "completely disallowed". An archived copy from 5 October 2026 was more permissive; the current text applies.
- Other uses go through the [LiquipediaDB API](https://liquipedia.net/api). Its free plan covers open-source, non-commercial public websites, needs approval, and is usually limited in time.
- We found no clause about publishing the result as a static file. An application must therefore ask for exactly that, and must mention the planned phone apps.

Re-checked on 31 December 2026 against the live [API terms](https://liquipedia.net/api-terms-of-use) and [Liquipedia:Copyrights](https://liquipedia.net/commons/Liquipedia:Copyrights):

- Caching is explicitly encouraged: "Re-use / cache your API results for as long as possible - do not issue repeated requests which return the same data."
- The rate limit now follows the plan: "Keep all your requests within the rate limit your plan provides" (the older fixed 60/hour line is gone).
- Attribution must say the content is from Liquipedia and link to Liquipedia or the article itself. Never commit an API key ("Do not share your API Keys with third parties").
- Applications go through the short contact form at the bottom of `https://liquipedia.net/api` (plan option `Free (check FAQ first)`, message capped at 2,000 characters). Because the message is that short, confirm the static-file, snapshot-after-expiry and app-store permissions in the written reply before committing data. `#api-help` on the official Discord is the follow-up channel if a form request is rejected or unclear.

### When real data may be committed

A real catalog in this folder must be named `real.json`. Any other file with `"kind": "real"` fails `pnpm test`. The repository name scan (third-party brand words allowed only in the disclaimer lines) exempts only `packages/data/catalogs/real.json` and `packages/data/PERMISSION.md`; every other file, including the UI copy and the other catalogs here, stays free of those words. Names of real leagues, teams and players come from the data at run time, not from the interface text. Approved by the owner on 1 January 2027.

One of these two must be true:

1. The owner of this repository has written approval that names a static JSON file in a public repository, saved as `packages/data/PERMISSION.md`. That file does not exist today.
2. Contributors typed the entries by hand, and each team has its `sourceUrl`.

`PERMISSION.md` must hold the approval itself, not our summary of it: the exact quotes from the reply, who wrote it and on what date, the link or export of the thread, and which permission each quote grants (static JSON in a public repo, CC BY-SA 3.0 attribution, how long snapshots may stay up, and phone apps). An API key is never written into `PERMISSION.md` or any committed file; `.env` files are git-ignored.

Today you may:

- edit the invented teams and players in `sample.json`;
- type real entries by hand into a separate catalog of kind `real`, and name the page you read as the `sourceUrl` of the team.

Today you may not:

- add data that a script, a scraper or an API call collected;
- add a real team without its `sourceUrl`, or put real names in `sample.json`;
- add photos or logos, from any source: they have separate rights.

### What a real entry looks like

The top of the file names the license and the credit, which the app shows under "Tentang". Bare web addresses in `attribution` are shown as clickable links, the license name links to its text, and the page links to the catalog JSON where each team's `sourceUrl` is listed. Player ratings and coach skills are our own game numbers, not facts from the source, so the credit says so:

```json
"kind": "real",
"license": "CC-BY-SA-3.0",
"attribution": "Nama tim, pemain, dan musim dari Liquipedia (https://liquipedia.net), dilisensikan CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). Rating dan keahlian pelatih adalah angka game buatan kontributor, bukan penilaian Liquipedia. Data telah diubah formatnya menjadi JSON.",
```

Each entry in `teams` has the same fields as in the sample, plus `sourceUrl`, the page the entry was typed from. The names and the address here are invented, and the list is cut to one player; a full entry needs 5 starters and 1 to 5 reserves:

```json
{
  "id": "s1-contoh-timur",
  "orgId": "contoh-timur",
  "seasonId": "s1",
  "name": "Contoh Timur",
  "short": "CTM",
  "region": "Indonesia",
  "sourceUrl": "https://example.org/contoh-timur",
  "record": { "w": 8, "l": 6 },
  "players": [
    {
      "id": "s1-ctm-satu",
      "personId": "satu",
      "name": "Satu",
      "teamId": "s1-contoh-timur",
      "role": "EXP",
      "alt": [],
      "rating": 80,
      "starter": true
    }
  ],
  "coach": { "id": "s1-ctm-coach", "personId": "tujuh", "name": "Tujuh", "teamId": "s1-contoh-timur", "skill": null }
}
```

`validate` rejects a real catalog without `attribution`, with another `license`, or with a team that has no `sourceUrl`. It cannot tell how the data was collected, so a reviewer has to ask. `buildRealCatalog` in `packages/data/src/real/convert.ts` turns a season of source rows into such a catalog and checks it with the same validator; it never touches the network and is tested with invented names only. Player ratings default to its deterministic value per person page unless `ratings` overrides are supplied (owner decision, 1 January 2027).

### License of real data, and the apps

- Real data keeps CC BY-SA 3.0 in its own file. It cannot be relicensed under the AGPL, and it must not be mixed into the CC0 sample.
- CC BY-SA also forbids technical measures that restrict the data. The app store permission in `LICENSE-EXCEPTIONS.md` covers our code only and cannot lift that. Store apps therefore keep the invented catalog until this question is cleared.
- Adding a real file does not change the game: the web app loads the file named in `apps/web/src/catalog.ts`, which is `sample.json`. Changing that is a separate decision of the owner.
