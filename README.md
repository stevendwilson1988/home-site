# home-site

The home page served from `/var/www/html`, the Snake page, and the look every page on scratchbuild.net shares.

The site is Steve's old server lab, seen remotely. The home page is the room; every other page is the machine you connected to. Bright blue, green and pink are only for things that are running, pink is only for attackers, and nothing is ever made up: a feed that fails shows `—`, "down" and dark lights.

Everything under `site/` is published. Everything else in the repo is never deployed.

- `site/index.html`: the home page: the KVM list, the room, and a line on each machine
- `site/assets/lab.css`: the shared look: colors, fonts, the header strip, panels, readouts and footer. Also loaded by whos-hacking-me, attack-globe, the-ai-cve-patch-apocalypse and family-photos, so a change here changes every page
- `site/assets/lab.js`: the live state of the lab, read from each project's public feeds: status, numbers, who's on, the notice
- `site/assets/pixels.js`: the pixel drawing: racks, cables, blankets, floor
- `site/assets/room.js`, `room.css`: the home page only
- `site/assets/strip.js`: the wall and KVM strip across the top of every other page
- `site/assets/globe.png`: a still of the attack globe, for the Attacks page
- `site/assets/workbench.css`: the old blueprint design. Nothing uses it once every page has switched, and then it can go
- `site/snake/index.html`: the Snake page, at `/snake/`

Pages name these files with a date (`lab.css?v=20261223`) because Cloudflare keeps copies. After changing one, change that date everywhere it appears, including the imports inside `room.js`, `strip.js` and whos-hacking-me's `charts.js`.

- `site/snake/snake.js`: the Snake game, built on [LittleJS](https://github.com/KilledByAPixel/LittleJS) (MIT, see `site/snake/LITTLEJS-LICENSE.txt`)
- `site/snake/littlejs.min.js`: the LittleJS engine
- `server/`: the Snake top-5 leaderboard backend (not part of `site/`, so `deploy.sh` never publishes it)
- `site/favicon.*`, `site/apple-touch-icon.png`: icons.

- `server/nginx-security-headers.conf`: the security headers for the home, Snake and photo pages, installed by hand as `/etc/nginx/snippets/scratchbuild-security-headers.conf`. Its policy allows no inline scripts, and scripts only from this site and Cloudflare Web Analytics

## Notices on the KVM

`/var/www/html/notices.txt` holds the notices, one per line, newest first: `2026-12-23 What you want to say.` The home page shows the top one with its date, signed "— Steve". To write one:

    sudo nano /var/www/html/notices.txt

It takes effect on the next page load. An empty file means no notice. The file isn't in this repo, so a deploy never overwrites it; `server/notices.example.txt` is the starting copy.

## Deploy

Commit your changes on `main`, then:

    ./deploy.sh -n   # dry run: list what would change (also --dry-run)
    ./deploy.sh      # deploy to /var/www/html

How it works:

- It deploys `site/` exactly as committed in `HEAD`, not your working copy.
- A real deploy refuses to run with uncommitted changes to tracked files, or when a branch other than `main` is checked out. A dry run still works in both cases and tells you what it leaves out.
- Only files that differ from the live copy are replaced. Files deployed before but since deleted or renamed in `site/` are removed. Nothing else in `/var/www/html` is touched. The list of deployed files is kept in `/var/backups/home-site/manifest`.
- Every live file it replaces or removes is first backed up to `/var/backups/home-site/<YYYYMMDD-HHMMSS>/`, outside the web root.
- Each file is written to a temp name and renamed into place. If any step fails, the files already changed are restored from the backup, so the site is never left half-deployed.

## Leaderboard backend

The top 5 beside the Snake board (and the home page's "high score to beat") is shared by every visitor. Players enter 3-letter initials when a score makes the board, and each set of initials keeps only its best score.

- `server/app.py`: a small Flask app (`snake-scores` systemd service on 127.0.0.1:5003). It runs as its own `snake-scores` user, which can only write to `/opt/snake-scores/data`, where `scores.db` is.
- nginx proxies `/snake/api/` to it with a per-visitor rate limit (`server/nginx-snake-scores*.conf`).
- The game asks for a signed token when each game starts and submits its score with it. The server checks that the initials are 3 letters and the score fits the board. It also rejects a score that came in faster than the game can play, and a token used twice. Even so, the game runs in the browser, so this is an honor system, not real anti-cheat.
- If the service is down, the board hides itself and the game plays as usual.

Install or update it on the server (needs sudo; runs the tests first, backs up anything it replaces, and reloads nginx only if `nginx -t` passes):

    server/install.sh

Run the tests alone:

    cd server && python3 -m unittest -v test_app

Remove a score:

    sudo -u snake-scores python3 -c "import sqlite3; c = sqlite3.connect('/opt/snake-scores/data/scores.db'); c.execute(\"DELETE FROM scores WHERE name='ABC'\"); c.commit()"
