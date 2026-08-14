# IITC plugin: Hide large fields

An [IITC](https://iitc.app/) plugin that hides Ingress control fields whose
geographic area is larger than a size you define. Useful for clearing away
huge "mega fields" that blanket the map and obscure everything underneath.

Field size is calculated as the true geodesic (great-circle) area of the
portal triangle, in km², not a flat approximation — so it stays accurate
whether the field is a few blocks wide or spans a continent.

## Install

1. Install a userscript manager, e.g. [Tampermonkey](https://www.tampermonkey.net/).
2. Install [IITC](https://iitc.app/) (the IITC-Button / IITC-CE script) itself, if you haven't already.
3. Install this plugin by opening:
   https://raw.githubusercontent.com/kvistofta/iitc-hide-large-fields/main/hide-large-fields.user.js
   and confirming the install prompt from your userscript manager.

## Usage

- Fields larger than the configured threshold (default: 100 km²) are hidden
  automatically.
- Click **Hide large fields** in the IITC toolbox (sidebar) to open the
  settings dialog. It lets you change the size threshold, pick which
  faction(s) the hiding applies to (Resistance / Enlightened / Machina —
  all on by default), and lists the large fields IITC currently has
  loaded — click one to pan/zoom to it and flash its outline for a few
  seconds. The list only covers fields already loaded near your current
  view, since IITC doesn't hold data for the whole world at once; use
  **Refresh list** after panning/zooming.
- Toggle the **Show large fields** entry in the layer chooser to quickly
  show/hide all large fields again without changing the threshold.
- In the dialog, **OK** saves the threshold and closes; **Cancel** closes
  without saving.

## Development

The plugin is a single self-contained userscript file:
[`hide-large-fields.user.js`](hide-large-fields.user.js). It uses IITC's
[Filters API](https://github.com/IITC-CE/ingress-intel-total-conversion/blob/master/core/code/filters.js)
(`IITC.filters.FilterLayer`) to hide matching fields and hook into the
layer chooser, so it requires a reasonably current build of
[IITC-CE](https://github.com/IITC-CE/ingress-intel-total-conversion).

## License

MIT — see [LICENSE](LICENSE).
