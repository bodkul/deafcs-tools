# Firefox Add-ons (AMO) listing

Texts to paste into the AMO developer hub. Default locale: English (en-US); add Russian (ru) as a translation.
Upload: `.output/deafcs-tools-<version>-firefox.zip`; when asked for sources: `.output/deafcs-tools-<version>-sources.zip`
(both from `pnpm zip:firefox`).

## Basic fields

| Field | Value |
|---|---|
| Name | DeafCS Tools |
| URL slug | `deafcs-tools` |
| Categories | Games & Entertainment |
| Tags | `games`, `counter-strike`, `cs2` |
| Homepage | https://csdeaf.com/tools |
| Support site | https://github.com/bodkul/deafcs-tools/issues |
| License | MIT |
| Privacy policy | English part of [PRIVACY.md](../PRIVACY.md) (Russian part in the ru translation) |
| Requires payment, account or other software | No (a deafcs.net account and CS2 are needed to play, not for the add-on) |
| Experimental | No |

## Summary (250 characters max)

**en-US** (173):

> Helper for DeafCS players: accepts matches for you, shows player and map stats during the match,
> copies the server IP, joins the server and shows the queue on the Play page.

**ru** (182):

> Помощник для игроков DeafCS: сам принимает матч, показывает статистику игроков и карт во время матча, копирует IP
> сервера, подключает к серверу и показывает очередь на странице Play.

## Description

**en-US:**

```
DeafCS Tools makes playing on deafcs.net easier. Every feature can be turned on or off in the toolbar popup.

**Match**
• Auto-Ready: presses READY when a match is found, after a delay you choose (1–10 seconds).
• Player & Map Stats: from the captain pick on, and still after the match is over, shows K/D, ADR, win rate and headshot rate of each player over their last 30 matches in the queue (on the player cards, then in the scoreboard); on the map veto, shows each team's win rate on every map.
• Copy Server IP: when the match server is ready, copies the connect command to your clipboard.
• Auto Join Server: presses the site's Join Server button for you once the server is ready (off by default).

**Site**
• Queue Dots: on the Play page, the seat dots of each game mode light up for the players in queue.
• Queues in the Menu: badges on Play in the site menu, one per game mode in its color, with how many players are in queue, on every page.
• Stats Timer in the Header: after the match, the "Stats ready in" countdown moves into the match header, so the scoreboard gets the space.
• Hide Cancelled Matches: removes cancelled matches from the match history on player pages.

Available in English, Russian, Ukrainian, Spanish and Portuguese.

The add-on works only on deafcs.net. Player & Map Stats sends the Steam IDs of the players in your match to api.csdeaf.com to calculate their stats; you can turn it off. If you turn on "Report breakages" (off by default), it also tells api.csdeaf.com when a feature breaks on deafcs.net, with nothing about you. Nothing else leaves your browser. See the privacy policy for details.

Source code: https://github.com/bodkul/deafcs-tools
```

**ru:**

```
DeafCS Tools упрощает игру на deafcs.net. Каждую функцию можно включить или выключить в попапе на панели инструментов.

**Матч**
• Авто-принятие матча: сам нажимает READY, когда матч найден, через выбранную задержку (1–10 секунд).
• Статистика игроков и карт: от пика капитанов до конца матча показывает K/D, ADR, винрейт и процент хедшотов каждого игрока за его последние 30 матчей в очереди (на карточках игроков, потом в таблице результатов); в вето карт — винрейт каждой команды на каждой карте.
• Копировать IP сервера: когда сервер матча готов, копирует команду connect в буфер обмена.
• Автоподключение: сам нажимает кнопку сайта Join Server, когда сервер готов (по умолчанию выключено).

**Сайт**
• Точки очереди: на странице Play точки мест у каждого режима загораются по числу игроков в поиске.
• Скрыть отменённые матчи: убирает отменённые матчи из истории на странице игрока.

Доступно на русском, украинском, английском, испанском и португальском.

Расширение работает только на deafcs.net. «Статистика игроков и карт» отправляет Steam ID игроков вашего матча на api.csdeaf.com, чтобы посчитать их статистику; её можно выключить. Если включить «Сообщать о поломках» (по умолчанию выключено), расширение ещё сообщает api.csdeaf.com, когда функция ломается на deafcs.net, — без данных о вас. Больше ничего из браузера не уходит. Подробности — в политике конфиденциальности.

Исходный код: https://github.com/bodkul/deafcs-tools
```

## Screenshots

1280x800 PNGs in [screenshots/](screenshots/), made from the real popup build. Upload in this order, with these captions:

| File | Caption (en-US) | Caption (ru) |
|---|---|---|
| `1-popup-en.png` | Every feature in one popup: turn each on or off | Все функции в одном попапе |
| `2-popup-ru.png` | Available in English, Russian, Ukrainian, Spanish and Portuguese | Доступно на русском, украинском, английском, испанском и португальском |
| `3-toasts-en.png` | Notifications on deafcs.net when the IP is copied and the server is joining | Уведомления на deafcs.net: IP скопирован, подключение к серверу |

Stats on the captain pick and map veto can only be captured during a live match.

## Release notes

One file per version: [release-notes/](release-notes/)`<version>.txt`, English plain text. The Submit
workflow sends it to AMO as the version notes and fails without it. 1.3.0 was the first release on AMO, built from
commit 68460d7.

## Notes to reviewer

```
Build from the attached sources zip (also in README.md, "Build from source"):
- Any OS that runs Node.js: Windows, macOS or Linux (built on Windows 11 x64)
- Node.js 26 (built with 26.7.0), pnpm 12.21.0 (npm install -g pnpm@12.21.0)
- pnpm install
- pnpm zip:firefox
Output: .output/deafcs-tools-<version>-firefox.zip (unpacked in .output/firefox-mv2/). Built with WXT, React and Tailwind CSS; no environment variables or .env files.

Network requests:
- https://api.csdeaf.com/api/tools/deafcs-tools/reports (my own server): only with "Report breakages" on (off by default, popup): when a feature's element is missing on a deafcs.net page or its check throws, the feature's name, the missing selector's name or the error message (long numbers removed), the page kind (match/player/other), the extension version, the browser and the site's language; at most once a day per report. Declared as optional technicalAndInteraction in data_collection_permissions and requested (permissions.request) when the switch is turned on; the background turns the switch off if the permission is revoked. The server counts reports per day and keeps the counts 90 days; no IP or ids.
- https://api.csdeaf.com/api/deafcs/stats (my own server): Player & Map Stats sends the Steam IDs shown on a deafcs.net match page (max 10 per request) and the queue type, and gets back each player's recent stats. Declared as websiteContent in data_collection_permissions. The server doesn't log or store them; results are cached in memory for 5 minutes.
- https://raw.githubusercontent.com/bodkul/deafcs-tools/main/package.json: update check for manual installs only. Skipped when management.getSelf().installType isn't "development", so AMO installs never make it.

copy-hook.js (entrypoints/copy-hook.ts) is injected into the deafcs.net page's main world. deafcs.net hides the match server address; Copy Server IP clicks the site's own "Copy connect command" button and needs the copied text. The hook wraps Clipboard.prototype.writeText and document.execCommand("copy") on deafcs.net only, and only between the extension's capture-start and capture-end events, so it captures that one copy; all other copies pass through unchanged.

queue-hook.js (entrypoints/queue-hook.ts) is injected into the deafcs.net page's main world too, for Queues in the Menu. While that feature is on, it reads the queue sizes the site already keeps in its own Pinia store (regionStats, filled by the site's websocket), on the store's own change notifications ($subscribe) and every 3 seconds as a fallback, and passes the per-mode totals to the content script in a "deafcs:queue-stats" event. It only reads; it patches nothing and makes no requests.

The two "Unsafe assignment to innerHTML" lint warnings are in the popup bundle and come from React (react-dom): its handling of dangerouslySetInnerHTML, which the add-on never uses. The content script builds its DOM without innerHTML.

Testing: most features act only during a live deafcs.net match (Match Found dialog, captain pick, map veto, server bar), which needs a deafcs.net account and other players, so no test account can show them. Queue Dots works on https://deafcs.net/play; Queues in the Menu shows on Play in the menu of any deafcs.net page while someone is in queue. The popup works anywhere.
```
