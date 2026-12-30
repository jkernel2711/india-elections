<div align="center">

# India Elections

**Fifty years of Indian elections, seat by seat, on maps you can turn and replay.**

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black) ![WebGL](https://img.shields.io/badge/WebGL-990000?style=flat-square&logo=webgl&logoColor=white)

<img src="docs/screenshot.jpg" width="860" alt="India Elections">

</div>

Every Lok Sabha and state assembly election since 1975, seat by seat, on maps you can turn, replay and question. **51,200 seats from 317 elections**, and it works offline.

## Quick start
```bash
git clone https://github.com/jkernel2711/india-elections.git
cd india-elections
python3 -m http.server 8130
```
Open http://localhost:8130. Opening `index.html` directly also works.

On a Mac you can double-click **`OPEN.command`** instead. There is nothing to install.

## What you can do

- **Home:** nine national turning points, told as you scroll.
- **States:** the country from 1975 to 2026 on a slider, then a page for each of the 31 assemblies with its own story, vote chart, strongholds and every election.
- **An election:** Map, Equal seats (one disc each) or House. Height is the winning margin. Drag to turn, Shift-drag to move, pinch or Ctrl-scroll to zoom, click a seat for its full count.
- **Replay the count:** seats declare one by one, safest first and closest last.
- **What if?** Moves votes between two parties and repaints the map. Arithmetic, not a forecast.
- **Records:** the closest seats, the widest sweeps, and more.
- **Keys:** `/` search, left and right for years, `r` replay, `f` full screen, Esc to leave. The address bar links to the exact page.

## Files
`index.html`, `css/`, `js/`, `fonts/` are the site. `packs/` is the data. `js/scene.js` is the 3D stage; `js/content.js` holds the written text.

Elections before 1975 are still in `packs/` but are dropped as they load. To change the first year, edit `SINCE` in `js/core.js` and `tools/records.js`; earlier years also need their text in `js/content.js`.

## Checking and rebuilding
`python3 tools/test.py` checks the data, and `node tools/test-site.js` checks the site. After changing `packs/`, run `node tools/records.js` to refresh the records and the search index. `tools/build.py <folder>` rebuilds `packs/` from scratch. The folder must hold:
- `ae.db`, `ls.db`: from github.com/sameerumralkar/india-lok-sabha-results (`data/`, unzipped)
- `geo/pre_ac/`: pre-2008 assembly boundaries, Sukhtankar and Patnam. `geo/dm_ac/`: 2008 boundaries, DataMeet
- `geo/*.geojson`: Lok Sabha and J&K boundaries, from the releases of github.com/yashveeeeeeer/india-geodata
- `ms/`: `npm install mapshaper`

Corrections, credits and known gaps are on the site's Sources page.
