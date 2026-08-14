// ==UserScript==
// @id              iitc-hide-large-fields@kvistofta
// @name            IITC plugin: Hide large fields
// @category        Layer
// @version         0.1.0
// @namespace       https://github.com/kvistofta/iitc-hide-large-fields
// @description     Hides Ingress control fields whose area is larger than a size you define.
// @author          kvistofta
// @homepageURL     https://github.com/kvistofta/iitc-hide-large-fields
// @issueTracker    https://github.com/kvistofta/iitc-hide-large-fields/issues
// @downloadURL     https://raw.githubusercontent.com/kvistofta/iitc-hide-large-fields/main/hide-large-fields.user.js
// @updateURL       https://raw.githubusercontent.com/kvistofta/iitc-hide-large-fields/main/hide-large-fields.user.js
// @match           https://intel.ingress.com/*
// @grant           none
// ==/UserScript==

function wrapper(plugin_info) {
  // ensure the plugin framework exists (run order of userscripts isn't guaranteed)
  if (typeof window.plugin !== 'function') window.plugin = function () {};

  // identify the plugin to IITC's "About IITC" / update-check code
  plugin_info.buildName = 'hide-large-fields';
  plugin_info.dateTimeVersion = '20260814000000';
  plugin_info.pluginId = 'hide-large-fields';

  // PLUGIN START ////////////////////////////////////////////////////////

  window.plugin.hideLargeFields = window.plugin.hideLargeFields || {};
  var self = window.plugin.hideLargeFields;

  self.STORAGE_KEY = 'plugin-hide-large-fields';
  self.DEFAULT_THRESHOLD_KM2 = 100;
  self.LAYER_NAME = 'Show large fields';
  self.EARTH_RADIUS_M = 6371000; // matches IITC's own L.CRS.Earth.R

  // ---- settings persistence ------------------------------------------------

  self.loadSettings = function () {
    var stored = null;
    try {
      stored = JSON.parse(localStorage[self.STORAGE_KEY]);
    } catch (e) {
      stored = null;
    }
    self.settings = {
      thresholdKm2: (stored && isFinite(stored.thresholdKm2) && stored.thresholdKm2 > 0) ? stored.thresholdKm2 : self.DEFAULT_THRESHOLD_KM2,
    };
  };

  self.saveSettings = function () {
    localStorage[self.STORAGE_KEY] = JSON.stringify(self.settings);
  };

  // ---- spherical triangle area (field "size") -------------------------------
  // fields are always triangles between 3 portals, so we compute the exact
  // area of the geodesic (great-circle) triangle rather than a flat
  // approximation - important since fields can span very large distances.

  function toRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function latLngToVector(lat, lng) {
    var phi = toRad(lat);
    var lambda = toRad(lng);
    var cosPhi = Math.cos(phi);
    return [cosPhi * Math.cos(lambda), cosPhi * Math.sin(lambda), Math.sin(phi)];
  }

  function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  function vecLength(a) {
    return Math.sqrt(dot(a, a));
  }

  // great-circle angular distance between two unit vectors, in radians
  function centralAngle(a, b) {
    return Math.atan2(vecLength(cross(a, b)), dot(a, b));
  }

  // spherical excess of a triangle from its 3 side lengths (radians), via
  // L'Huilier's theorem. This is used instead of the more common
  // "law of cosines" / Girard's theorem approach because that one subtracts
  // cosines that are very close to 1 for small triangles, which loses almost
  // all precision to floating-point cancellation - exactly the field sizes
  // this plugin most needs to get right.
  function sphericalExcess(a, b, c) {
    var s = (a + b + c) / 2;
    var t = Math.tan(s / 2) * Math.tan((s - a) / 2) * Math.tan((s - b) / 2) * Math.tan((s - c) / 2);
    if (t < 0) t = 0; // guard against fp noise on near-degenerate triangles
    return 4 * Math.atan(Math.sqrt(t));
  }

  self.fieldAreaKm2 = function (field) {
    var points = field && field.options && field.options.data && field.options.data.points;
    if (!points || points.length !== 3) return 0;

    var v = points.map(function (p) {
      return latLngToVector(p.latE6 / 1e6, p.lngE6 / 1e6);
    });

    var sideA = centralAngle(v[1], v[2]);
    var sideB = centralAngle(v[0], v[2]);
    var sideC = centralAngle(v[0], v[1]);

    var excess = sphericalExcess(sideA, sideB, sideC);
    var areaM2 = excess * self.EARTH_RADIUS_M * self.EARTH_RADIUS_M;
    return areaM2 / 1e6;
  };

  // ---- filter registration ---------------------------------------------

  self.filterDesc = {
    field: true,
    pred: function (f) {
      return self.fieldAreaKm2(f) > self.settings.thresholdKm2;
    },
  };

  self.refresh = function () {
    if (window.IITC && IITC.filters && IITC.filters.filterEntities) {
      IITC.filters.filterEntities();
    }
  };

  // ---- settings dialog ---------------------------------------------------

  self.showSettingsDialog = function () {
    var html =
      '<div id="hide-large-fields-settings">' +
      '<p>Fields larger than this area are hidden from the map:</p>' +
      '<p><input type="number" id="hlf-threshold" min="0" step="any" value="' +
      self.settings.thresholdKm2 +
      '" style="width:100px"> km&sup2;</p>' +
      '<p>Uncheck the "' +
      self.LAYER_NAME +
      '" layer in the layer chooser to hide large fields, or check it to show them all again.</p>' +
      '</div>';

    window.dialog({
      html: html,
      id: 'hide-large-fields-settings-dialog',
      title: 'Hide large fields',
      width: 340,
      buttons: {
        Save: function () {
          var val = parseFloat($('#hlf-threshold').val());
          if (isFinite(val) && val > 0) {
            self.settings.thresholdKm2 = val;
            self.saveSettings();
            self.refresh();
          }
          $(this).dialog('close');
        },
        Cancel: function () {
          $(this).dialog('close');
        },
      },
    });
  };

  self.addToolboxLink = function () {
    var link = document.createElement('a');
    link.textContent = 'Hide large fields';
    link.title = 'Set the field-size threshold above which fields are hidden';
    link.style.cursor = 'pointer';
    link.addEventListener('click', function (e) {
      e.preventDefault();
      self.showSettingsDialog();
    });
    var toolbox = document.getElementById('toolbox');
    if (toolbox) toolbox.appendChild(link);
  };

  // ---- setup ---------------------------------------------------------------

  var setup = function () {
    self.loadSettings();

    if (!window.IITC || !IITC.filters || !IITC.filters.FilterLayer) {
      console.error('plugin.hideLargeFields: required IITC.filters API not found - plugin disabled');
      return;
    }

    // registering as a IITC.filters.FilterLayer both hides matching fields and
    // adds a checkbox to the layer chooser to quickly override the hiding
    self.layer = new IITC.filters.FilterLayer({
      name: self.LAYER_NAME,
      filter: self.filterDesc,
    });

    window.layerChooser.addOverlay(self.layer, self.LAYER_NAME, { default: false });

    self.addToolboxLink();
  };

  setup.info = plugin_info;
  if (!window.bootPlugins) window.bootPlugins = [];
  window.bootPlugins.push(setup);
  if (window.iitcLoaded && typeof setup === 'function') setup();

  // PLUGIN END //////////////////////////////////////////////////////////
}

// Create a script element to hold our content script, and append it to the
// document, so it executes in the page's context (needed for @grant none
// sandboxed userscript managers to still be able to reach window.plugin etc).
var script = document.createElement('script');
var info = {};

if (typeof GM_info !== 'undefined' && GM_info && GM_info.script) {
  info.script = {
    version: GM_info.script.version,
    name: GM_info.script.name,
    description: GM_info.script.description,
  };
}

var textContent = document.createTextNode('(' + wrapper + ')(' + JSON.stringify(info) + ')');
script.appendChild(textContent);
(document.body || document.head || document.documentElement).appendChild(script);
