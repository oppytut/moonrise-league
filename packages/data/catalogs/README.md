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
