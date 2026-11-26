/* Redline Ink: ready-made dashboards to start from (the Templates button).
   Each one is a plain design: the editor fills in every field left out and gives the parts their ids, as it does for
   an imported file. Shared by the editor page (window.RedlineTemplates) and the Node test harness. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./generator.js'));
  else root.RedlineTemplates = factory(root.RedlineGen);
})(typeof self !== 'undefined' ? self : this, function (G) {
  'use strict';

  const DEG = Math.PI / 180;

  // ---------------------------------------------------------------- helpers
  function design(o) {
    return Object.assign({
      version: 1, module: '', width: 640, height: 320, anchor: 'BottomCenter', offsetX: 0, offsetY: -30, scale: 1.6,
      hook: 'carTuning', hideStock: true, darkWithoutPower: true, powerOff: 'unlit', unlitOpacity: 0.25, offLights: 'unlit',
      offColor: '#4d545c', units: 'mph', speedMax: 280, speedFromCar: true, rpmMax: 8000, rpmFromCar: true, rpmRedline: 'car', gearMap: 'stock',
      selectMark: '> ',
    }, o);
  }
  const palette = (main, accent, warning, dim) => [{ id: 'main', name: 'Main', color: main },
    { id: 'accent', name: 'Accent', color: accent }, { id: 'warning', name: 'Warning', color: warning }, { id: 'dim', name: 'Dim', color: dim }];

  function text(name, x, y, w, h, o) {
    return Object.assign({ type: 'text', name: name, x: x, y: y, w: w, h: h, content: 'static', text: name.toUpperCase(),
      style: 'Regular', size: 14, align: 'center', color: '@main' }, o);
  }
  const rect = (name, x, y, w, h, o) => Object.assign({ type: 'rect', name: name, x: x, y: y, w: w, h: h, color: '#0b1115', opacity: 1 }, o);
  const line = (name, x1, y1, x2, y2, o) => Object.assign({ type: 'line', name: name, x1: x1, y1: y1, x2: x2, y2: y2, thickness: 2,
    color: '@dim', opacity: 1 }, o);
  // A box drawn as four lines.
  function frame(name, x, y, w, h, o) {
    return [line(name + ' top', x, y, x + w, y, o), line(name + ' bottom', x, y + h, x + w, y + h, o),
      line(name + ' left', x, y, x, y + h, o), line(name + ' right', x + w, y, x + w, y + h, o)];
  }
  // Corner brackets: an L at each corner of a box, `len` long.
  function brackets(name, x, y, w, h, len, o) {
    const r = x + w, b = y + h;
    return [line(name + ' TL h', x, y, x + len, y, o), line(name + ' TL v', x, y, x, y + len, o),
      line(name + ' TR h', r - len, y, r, y, o), line(name + ' TR v', r, y, r, y + len, o),
      line(name + ' BL h', x, b, x + len, b, o), line(name + ' BL v', x, b - len, x, b, o),
      line(name + ' BR h', r - len, b, r, b, o), line(name + ' BR v', r, b - len, r, b, o)];
  }
  function arc(name, cx, cy, r, start, sweep, o) {
    return Object.assign({ type: 'arc', name: name, cx: cx, cy: cy, r: r, start: start, sweep: sweep, segments: 40, thickness: 10,
      gap: 2, colorOn: '@main', colorOff: '#1a2228', colorRedOn: '@warning', colorRedOff: '#3a1414', redFrom: 1, source: 'static',
      staticFraction: 1, rangeFrom: 0, rangeTo: 1, opacity: 1 }, o);
  }
  // `count` tick marks `len` long and `width` wide, the first on `start` and the last on `start + sweep`
  // (an arc's segments sit in the middle of their share, so the arc reaches half a share past each end).
  function ticks(name, cx, cy, r, start, sweep, count, len, width, o) {
    const step = sweep / (count - 1);
    return arc(name, cx, cy, r, start - step / 2, sweep + step, Object.assign({ segments: count, thickness: len,
      gap: Math.max(0, Math.abs(step) * DEG * r - width) }, o));
  }
  // A ring drawn as many touching segments (looks like one line).
  const ring = (name, cx, cy, r, start, sweep, thick, o) => arc(name, cx, cy, r, start, sweep,
    Object.assign({ segments: Math.max(12, Math.round(Math.abs(sweep) / 3)), thickness: thick, gap: 0 }, o));
  const needle = (name, cx, cy, length, start, sweep, source, o) => Object.assign({ type: 'needle', name: name, cx: cx, cy: cy,
    length: length, thickness: 3, start: start, sweep: sweep, color: '@accent', source: source, staticFraction: 0, opacity: 1 }, o);
  const numbers = (name, cx, cy, r, start, sweep, source, o) => Object.assign({ type: 'numbers', name: name, cx: cx, cy: cy, r: r,
    start: start, sweep: sweep, source: source, step: source === 'rpm' ? 1 : 40, labels: 'E, 1/2, F', turn: 'upright',
    style: 'Regular', size: 15, color: '@main', colorRed: '@warning', redFrom: 1, opacity: 1 }, o);
  const bar = (name, x, y, w, h, source, o) => Object.assign({ type: 'bar', name: name, x: x, y: y, w: w, h: h, segments: 12, gap: 3,
    direction: 'right', colorOn: '@main', colorOff: '#1a2228', colorRedOn: '@warning', colorRedOff: '#3a1414', redFrom: 1,
    source: source, staticFraction: 1, rangeFrom: 0, rangeTo: 1, opacity: 1 }, o);

  // A D.O.P.E. icon lit by one of its lamps, in the icon's own colour.
  function icon(key, lamp, x, y, size, o) {
    const ic = G.CT_ICONS.find((i) => i.key === key);
    const light = Object.assign({ when: 'ct', lamp: lamp, effect: 'show', threshold: 0.9, onColor: '#ff2a2a', period: 0.6, rate: 4 },
      (o && o.light) || {});
    return Object.assign({ type: 'image', name: ic.label, x: x, y: y, w: size, h: size, rotation: 0, atlas: ic.atlas, part: ic.part,
      color: ic.color, opacity: 1, preview: '' },
    lamp === 'tyrePressure' ? { colorWarn: G.TYRE_WARN_COLOR, colorAlarm: G.TYRE_ALARM_COLOR } : {}, o, { light: light });
  }
  // The doors: the car body grey until a door opens, each door drawn over it while open.
  function doors(x, y, size) {
    return [icon('doorsBody', 'doorsOpen', x, y, size),
      icon('doorDriverOpen', 'doorDriver', x, y, size, { light: { offLook: 'hidden' } }),
      icon('doorPassengerOpen', 'doorPassenger', x, y, size, { light: { offLook: 'hidden' } })];
  }
  // The usual warning lights in a row from (x, y), `gap` apart, in this order.
  const ROW = [['headlightLow', 'headlights'], ['headlightHigh', 'highBeam'], ['fogLights', 'fogLights'], ['traction', 'traction'],
    ['hold', 'hillHold'], ['gasPump', 'fuelLow'], ['tirePressureLow', 'tyrePressure'], ['batteryWarning', 'battery'],
    ['doors'], ['hoodOpen', 'hood'], ['trunkOpen', 'trunk'], ['parkingBrake', 'parkingBrake'], ['engineEmissions', 'checkEngine']];
  function lightRow(keys, x, y, size, gap, vertical) {
    const out = [];
    keys.forEach((k, i) => {
      const pair = ROW.find((r) => r[0] === k);
      const px = vertical ? x : x + i * gap, py = vertical ? y + i * gap : y;
      if (k === 'doors') out.push(...doors(px, py, size));
      else out.push(icon(pair[0], pair[1], px, py, size));
    });
    return out;
  }

  // The info screen, as on the user's Info Cluster: the clock and date always (page 0), then pages the dashboard keys
  // flip through: 1 the radio, 2 the tires, 3 the launch rpm, 4 the switches.
  function infoScreen(x, y, w, h, o) {
    const f = o.font, s = o.size || 12, st = o.style || 'Regular', bold = o.bold || st;
    const T = (name, bx, by, bw, bh, more) => text(name, bx, by, bw, bh, Object.assign({ font: f, style: st, size: s }, more));
    const half = w / 2, pad = 6, top = y + s + 8, body = h - (s + 8);
    const rowH = Math.max(s + 6, Math.floor(body / 4));
    const compact = body < 70; // a short screen: the tires beside their unit, no hints
    const out = [
      T('Clock', x + pad, y + 3, half - pad, s + 4, { content: 'clock', align: 'left', color: '@dim', page: 0 }),
      T('Date', x + half, y + 3, half - pad, s + 4, { content: 'date', dateFormat: w >= 140 ? 'us' : 'monthDay', align: 'right', color: '@dim', page: 0 }),
      // 1: the radio
      T('Radio station', x + pad, top + 4, w - pad * 2, s + 6, { content: 'radioStation', style: bold, size: s + 1, color: '@accent',
        overflow: 'scroll', page: 1 }),
      T('Radio artist', x + pad, top + 8 + s + 6, w - pad * 2, s + 4, { content: 'radioArtist', overflow: 'scroll', page: 1 }),
      T('Radio song', x + pad, top + 10 + (s + 6) * 2, w - pad * 2, s + 4, { content: 'radioTitle', color: '@dim', overflow: 'scroll', page: 1 }),
      // 2: the tires
      ...(compact ? [] : [T('Tires label', x + pad, top + 2, w - pad * 2, s + 2, { text: 'TIRES', color: '@dim', size: s - 1, page: 2 })]),
      { type: 'tyres', name: 'Tire group', x: x + pad, y: compact ? top + 2 : top + s + 6, w: (w - pad * 2) * (compact ? 0.7 : 1),
        h: compact ? body - 6 : body - s * 2 - 18, font: f, style: st, size: s + 2, align: 'center', color: '@main',
        colorWarn: G.TYRE_WARN_COLOR, colorAlarm: G.TYRE_ALARM_COLOR, opacity: 1, page: 2 },
      compact
        ? T('Tire unit', x + pad + (w - pad * 2) * 0.7, top + body / 2 - s / 2 - 4, (w - pad * 2) * 0.3, s + 4,
          { content: 'tyreUnit', action: 'tyreUnit', color: '@dim', page: 2 })
        : T('Tire unit', x + pad, y + h - s - 8, w - pad * 2, s + 4, { content: 'tyreUnit', action: 'tyreUnit', color: '@dim', page: 2 }),
      // 3: the launch rpm
      T('Launch label', x + pad, top + 6, w - pad * 2, s + 4, { text: 'LAUNCH RPM', color: '@dim', page: 3 }),
      T('Launch rpm', x + pad, top + s + 14, w - pad * 2, s * 2 + 8, { content: 'launchRpm', action: 'launchRpm', style: bold,
        size: Math.round(s * 1.9), wordMax: 'MAX', page: 3 }),
    ];
    if (!compact) out.push(T('Launch hint', x + pad, y + h - s - 8, w - pad * 2, s + 4, { text: 'ENTER TO SET', size: s - 2, color: '@dim', page: 3 }));
    // 4: the switches, a name the keys select (and switch) and its state
    [['traction', 'TRACTION', 'tractionState'], ['launch', 'LAUNCH', 'launchState'], ['hillHold', 'HILL HOLD', 'hillHoldState']]
      .forEach(([act, label, state], i) => {
        const ry = top + 4 + i * rowH;
        out.push(T(label + ' switch', x + pad, ry, w * 0.64 - pad, rowH - 2, { text: label, action: act, align: 'left', page: 4 }));
        out.push(T(label + ' state', x + w * 0.64, ry, w * 0.36 - pad, rowH - 2, { content: state, align: 'right', style: bold,
          color: '@accent', page: 4 }));
      });
    return out;
  }

  // ------------------------------------------------------------- templates
  // Neon Twin: two rings that light up with the revs and the speed, no needles; the gear in the tach.
  function neonTwin() {
    const L = { cx: 145, cy: 165 }, R = { cx: 495, cy: 165 }, S = 135, W = 270, f = 'orbitron';
    return design({
      name: 'Neon Twin', className: 'NeonTwin', selectColor: '#19e3ff',
      palette: palette('#dff9ff', '#19e3ff', '#ff2e88', '#5c7c88'),
      elements: [
        rect('Screen glass', 268, 62, 104, 196, { color: '#04161c', opacity: 0.75 }),
        line('Screen top', 268, 62, 372, 62, { color: '@accent' }), line('Screen bottom', 268, 258, 372, 258, { color: '@accent' }),
        // tach
        ring('Tach track', L.cx, L.cy, 98, S, W, 2, { colorOn: '#1d4a57' }),
        arc('Tach ring', L.cx, L.cy, 112, S, W, { segments: 54, thickness: 12, gap: 1.6, source: 'rpm', redFrom: 0.85,
          colorOn: '@accent', colorOff: '#0d2730', colorRedOff: '#3a0f22' }),
        numbers('Tach numbers', L.cx, L.cy, 82, S, W, 'rpm', { font: f, style: 'Medium', size: 12, redFrom: 0.85 }),
        text('Gear', L.cx - 36, L.cy - 32, 72, 52, { content: 'gear', font: f, style: 'Black', size: 42 }),
        text('Drive mode', L.cx - 40, L.cy + 20, 80, 16, { content: 'driveMode', font: f, style: 'Bold', size: 11,
          modeComfort: 'COMFORT', modeComfortColor: '#7fd38a', modeSport: 'SPORT', modeSportColor: '#19e3ff', modeTrack: 'TRACK',
          modeTrackColor: '#ff2e88' }),
        text('RPM label', L.cx - 40, L.cy + 44, 80, 14, { text: 'x1000 RPM', font: f, size: 8, color: '@dim' }),
        // speedo
        ring('Speed track', R.cx, R.cy, 98, S, W, 2, { colorOn: '#1d4a57' }),
        arc('Speed ring', R.cx, R.cy, 112, S, W, { segments: 54, thickness: 12, gap: 1.6, source: 'speed', colorOn: '@accent',
          colorOff: '#0d2730' }),
        numbers('Speed numbers', R.cx, R.cy, 82, S, W, 'speed', { font: f, style: 'Medium', size: 10 }),
        text('Speed', R.cx - 46, R.cy - 28, 92, 42, { content: 'speed', font: f, style: 'Bold', size: 32 }),
        text('Speed units', R.cx - 40, R.cy + 16, 80, 16, { content: 'units', font: f, size: 11, color: '@dim' }),
        text('Odometer', R.cx - 46, R.cy + 44, 92, 14, { content: 'odometer', font: f, size: 9, color: '@dim' }),
        // center
        ...infoScreen(268, 64, 104, 166, { font: f, size: 10, bold: 'Bold' }),
        bar('Fuel', 276, 240, 88, 6, 'fuel', { segments: 12, gap: 2, colorOn: '@accent', colorOff: '#0d2730', redFrom: 1 }),
        // lights
        rect('Shift light', 250, 30, 140, 4, { color: '#12262c',
          light: { when: 'rpmAbove', threshold: 0.92, effect: 'color', onColor: '@warning', period: 0.6 } }),
        ...lightRow(['headlightLow', 'headlightHigh', 'fogLights', 'traction', 'hold', 'gasPump', 'tirePressureLow', 'batteryWarning',
          'doors', 'hoodOpen', 'trunkOpen', 'parkingBrake', 'engineEmissions'], 125, 290, 18, 30),
      ],
    });
  }

  // Night City OS: a long banana tach over the top in the game's own menu font, the speed big in the middle,
  // corner brackets, the info screen on the right.
  function nightCity() {
    const f = 'blender', C = { cx: 320, cy: 560, r: 500 }, S = 244, W = 52;
    return design({
      name: 'Night City OS', className: 'NightCityOs', selectColor: '#5ef6ff', selectMark: '// ',
      palette: palette('#ff6a5c', '#5ef6ff', '#f3e600', '#7a3a36'),
      elements: [
        // tach band
        arc('Tach band', C.cx, C.cy, C.r, S, W, { segments: 46, thickness: 24, gap: 3, source: 'rpm', redFrom: 0.85,
          colorOn: '@main', colorOff: '#2a1312', colorRedOn: '@warning', colorRedOff: '#3a3606' }),
        ring('Tach edge', C.cx, C.cy, C.r - 20, S, W, 2, { colorOn: '@dim', segments: 90 }),
        numbers('Tach numbers', C.cx, C.cy, C.r - 34, S, W, 'rpm', { font: f, style: 'Bold', size: 14, turn: 'along', redFrom: 0.85 }),
        text('RPM label', 460, 52, 110, 16, { text: 'RPM x1000', font: f, style: 'Book Italic', size: 12, color: '@dim', align: 'right' }),
        // speed
        text('Speed', 220, 136, 200, 76, { content: 'speed', font: f, style: 'Bold', size: 76 }),
        text('Speed units', 260, 208, 120, 18, { content: 'units', font: f, style: 'Book Italic', size: 15, color: '@accent' }),
        line('Speed rule', 240, 232, 400, 232, { color: '@dim' }),
        text('Odometer', 240, 238, 100, 16, { content: 'odometer', font: f, style: 'Book', size: 13, color: '@dim', align: 'left' }),
        text('Trip', 340, 238, 60, 16, { content: 'trip', font: f, style: 'Book', size: 13, color: '@dim', align: 'right' }),
        // gear
        ...brackets('Gear box', 74, 160, 92, 92, 14, { color: '@accent' }),
        text('Gear label', 74, 164, 92, 16, { text: 'GEAR', font: f, style: 'Book', size: 12, color: '@dim' }),
        text('Gear', 74, 178, 92, 58, { content: 'gear', font: f, style: 'Bold', size: 54, color: '@accent' }),
        text('Drive mode', 74, 232, 92, 16, { content: 'driveMode', font: f, style: 'Bold Italic', size: 12,
          modeComfort: 'COMFORT', modeComfortColor: '#5ef6ff', modeSport: 'SPORT', modeSportColor: '#ff6a5c', modeTrack: 'TRACK',
          modeTrackColor: '#f3e600' }),
        // info screen
        rect('Screen', 464, 150, 112, 120, { color: '#140708', opacity: 0.8 }),
        ...brackets('Screen box', 464, 150, 112, 120, 12, { color: '@main' }),
        ...infoScreen(464, 152, 112, 116, { font: f, style: 'Book', bold: 'Bold', size: 12 }),
        // fuel
        text('Fuel label', 74, 266, 40, 14, { text: 'FUEL', font: f, style: 'Bold', size: 12, color: '@dim', align: 'left' }),
        bar('Fuel', 114, 268, 132, 10, 'fuel', { segments: 16, gap: 2, colorOn: '@accent', colorOff: '#102a2c' }),
        // lights: left column under the gear, right row under the screen
        ...lightRow(['headlightLow', 'headlightHigh', 'fogLights', 'engineEmissions'], 40, 166, 20, 30, true),
        ...lightRow(['traction', 'hold', 'gasPump', 'tirePressureLow', 'batteryWarning', 'doors', 'hoodOpen', 'trunkOpen'],
          256, 290, 18, 28),
        text('Brake', 500, 280, 60, 18, { text: 'BRAKE', font: f, style: 'Bold', size: 14, color: '@warning',
          light: { when: 'ct', lamp: 'parkingBrake', effect: 'show', threshold: 0.9, onColor: '#ff2a2a', period: 0.6, rate: 4 } }),
        rect('Shift light', 220, 34, 200, 4, { color: '#2a1312',
          light: { when: 'rpmAbove', threshold: 0.92, effect: 'blinkSteady', onColor: '@warning', period: 0.6, rate: 6 } }),
      ],
    });
  }

  // Muscle: a big speedo in the middle with the info screen in its open bottom, a tach and a fuel dial either side.
  function muscle() {
    const f = 'industry', M = { cx: 320, cy: 172 }, L = { cx: 96, cy: 196 }, R = { cx: 544, cy: 196 };
    const dark = '#2e2a24';
    return design({
      name: 'Muscle', className: 'MuscleDash', selectColor: '#ff8a1f',
      palette: palette('#f4ead5', '#ff8a1f', '#ff3b2f', '#8c8270'),
      elements: [
        // speedo
        ring('Speedo bezel', M.cx, M.cy, 130, 140, 260, 3, { colorOn: dark }),
        ticks('Speedo minor', M.cx, M.cy, 116, 150, 240, 29, 8, 1.6, { colorOn: '@dim', speedMarks: 4 }),
        ticks('Speedo major', M.cx, M.cy, 112, 150, 240, 8, 16, 3.5, { speedMarks: 1 }),
        numbers('Speed numbers', M.cx, M.cy, 90, 150, 240, 'speed', { font: f, style: 'Demi', size: 16 }),
        text('Speed units', M.cx - 30, M.cy + 14, 60, 16, { content: 'units', font: f, style: 'Demi', size: 12, color: '@dim' }),
        needle('Speed needle', M.cx, M.cy, 106, 150, 240, 'speed', { thickness: 4 }),
        rect('Speedo hub', M.cx - 9, M.cy - 9, 18, 18, { color: '#1a1714' }),
        rect('Screen', 270, 206, 100, 82, { color: '#0d0c0a', opacity: 0.85 }),
        ...frame('Screen frame', 270, 206, 100, 82, { color: dark }),
        ...infoScreen(270, 208, 100, 78, { font: f, style: 'Demi', size: 10 }),
        // tach
        ring('Tach bezel', L.cx, L.cy, 84, 130, 280, 3, { colorOn: dark }),
        arc('Tach ticks', L.cx, L.cy, 72, 150, 240, { segments: 32, thickness: 8, gap: 6.5, source: 'rpm', redFrom: 0.85,
          colorOn: '@dim', colorOff: '@dim', colorRedOn: '@warning', colorRedOff: '@warning' }),
        numbers('Tach numbers', L.cx, L.cy, 54, 150, 240, 'rpm', { font: f, style: 'Demi', size: 13, redFrom: 0.85 }),
        needle('Tach needle', L.cx, L.cy, 68, 150, 240, 'rpm', { thickness: 3 }),
        text('Gear', L.cx - 20, L.cy + 30, 40, 34, { content: 'gear', font: f, style: 'Demi', size: 26, color: '@accent' }),
        text('RPM label', L.cx - 30, L.cy + 14, 60, 14, { text: 'RPM x1000', font: f, style: 'Demi', size: 9, color: '@dim' }),
        // fuel dial
        ring('Fuel bezel', R.cx, R.cy, 84, 130, 280, 3, { colorOn: dark }),
        ticks('Fuel ticks', R.cx, R.cy, 72, 200, 140, 5, 10, 3, { colorOn: '@dim' }),
        numbers('Fuel labels', R.cx, R.cy, 52, 200, 140, 'labels', { labels: 'E, 1/2, F', font: f, style: 'Demi', size: 13 }),
        needle('Fuel needle', R.cx, R.cy, 66, 200, 140, 'fuel', { thickness: 3 }),
        icon('gasPump', 'fuelLow', R.cx - 10, R.cy + 22, 20),
        text('Odometer', R.cx - 40, R.cy + 50, 80, 14, { content: 'odometer', font: f, style: 'Demi', size: 11, color: '@dim' }),
        // lights over the dials
        ...lightRow(['headlightLow', 'headlightHigh', 'fogLights', 'traction', 'hold', 'engineEmissions'], 186, 6, 18, 26),
        ...lightRow(['tirePressureLow', 'batteryWarning', 'doors', 'hoodOpen', 'trunkOpen'], 342, 6, 18, 26),
        text('Brake', 290, 290, 60, 18, { text: 'BRAKE', font: f, style: 'Demi', size: 13, color: '@warning',
          light: { when: 'ct', lamp: 'parkingBrake', effect: 'show', threshold: 0.9, onColor: '#ff2a2a', period: 0.6, rate: 4 } }),
      ],
    });
  }

  // Utility: framed panels and segmented bars for trucks and vans: a rev bar over the top, the speed and the gear
  // either side of the info screen.
  function utility() {
    const f = 'arame';
    return design({
      name: 'Utility', className: 'UtilityDash', selectColor: '#ffb000', speedMax: 200,
      palette: palette('#c8f7a0', '#ffb000', '#ff4530', '#4e6b3c'),
      elements: [
        rect('Back plate', 30, 40, 580, 260, { color: '#070b06', opacity: 0.7 }),
        ...frame('Rev frame', 30, 40, 580, 50),
        text('RPM label', 40, 46, 60, 14, { text: 'RPM', font: f, style: 'Bold', size: 11, color: '@dim', align: 'left' }),
        text('RPM', 500, 44, 100, 18, { content: 'rpm', font: f, style: 'Bold', size: 15, align: 'right' }),
        bar('Rev bar', 40, 64, 560, 18, 'rpm', { segments: 40, gap: 3, redFrom: 0.85, colorOff: '#142010', colorRedOff: '#2c0e08' }),
        // speed panel
        ...frame('Speed frame', 30, 100, 200, 130),
        text('Speed', 40, 112, 180, 80, { content: 'speed', font: f, style: 'Bold', size: 72 }),
        text('Speed units', 40, 192, 180, 18, { content: 'units', font: f, size: 14, color: '@dim' }),
        bar('Speed bar', 40, 214, 180, 8, 'speed', { segments: 18, gap: 2, colorOn: '@dim', colorOff: '#142010' }),
        // info screen
        ...frame('Screen frame', 240, 100, 160, 190, { color: '@accent' }),
        ...infoScreen(240, 102, 160, 186, { font: f, size: 12, bold: 'Bold' }),
        // gear panel
        ...frame('Gear frame', 410, 100, 200, 130),
        text('Gear label', 420, 106, 80, 14, { text: 'GEAR', font: f, size: 11, color: '@dim', align: 'left' }),
        text('Gear', 420, 116, 180, 86, { content: 'gear', font: f, style: 'Bold', size: 78, color: '@accent' }),
        text('Drive mode', 420, 204, 180, 18, { content: 'driveMode', font: f, style: 'Bold', size: 13,
          modeComfort: 'COMFORT', modeComfortColor: '#c8f7a0', modeSport: 'SPORT', modeSportColor: '#ffb000', modeTrack: 'TRACK',
          modeTrackColor: '#ff4530' }),
        // fuel and distance
        ...frame('Fuel frame', 30, 240, 200, 50),
        text('Fuel label', 40, 246, 60, 14, { text: 'FUEL', font: f, style: 'Bold', size: 11, color: '@dim', align: 'left' }),
        icon('gasPump', 'fuelLow', 200, 244, 18),
        bar('Fuel', 40, 266, 180, 14, 'fuel', { segments: 10, gap: 4, redFrom: 1, colorOn: '@accent', colorOff: '#201606' }),
        ...frame('Distance frame', 410, 240, 200, 50),
        text('Odometer', 420, 246, 180, 18, { content: 'odometer', font: f, style: 'Bold', size: 15, align: 'right' }),
        text('Trip label', 420, 268, 60, 16, { text: 'TRIP', font: f, size: 11, color: '@dim', align: 'left' }),
        text('Trip', 480, 268, 120, 16, { content: 'trip', font: f, size: 13, align: 'right' }),
        // lights along the bottom edge
        ...lightRow(['headlightLow', 'headlightHigh', 'fogLights', 'traction', 'hold', 'tirePressureLow', 'batteryWarning', 'doors',
          'hoodOpen', 'trunkOpen', 'parkingBrake', 'engineEmissions'], 158, 304, 14, 30),
        rect('Shift light', 30, 32, 580, 4, { color: '#142010',
          light: { when: 'rpmAbove', threshold: 0.92, effect: 'color', onColor: '@warning', period: 0.6 } }),
      ],
    });
  }

  // Digital Sweep: one wide half-circle tach, the speed in big digits under it, a strip screen along the bottom.
  function digitalSweep() {
    const f = 'digital', C = { cx: 320, cy: 236 }, S = 180, W = 180;
    return design({
      name: 'Digital Sweep', className: 'DigitalSweep', selectColor: '#ff2a2a', speedMax: 280,
      palette: palette('#ffffff', '#ff2a2a', '#ffcc00', '#6a6a6a'),
      elements: [
        arc('Tach sweep', C.cx, C.cy, 206, S, W, { segments: 60, thickness: 30, gap: 2.4, source: 'rpm', redFrom: 0.85,
          colorOn: '@main', colorOff: '#1c1c1c', colorRedOn: '@accent', colorRedOff: '#3a0c0c' }),
        ticks('Tach thousands', C.cx, C.cy, 182, S, W, 9, 6, 2, { colorOn: '@dim' }),
        numbers('Tach numbers', C.cx, C.cy, 164, S, W, 'rpm', { font: f, size: 16, redFrom: 0.85, colorRed: '@accent' }),
        text('Speed', 230, 112, 180, 90, { content: 'speed', font: f, size: 88 }),
        text('Speed units', 270, 196, 100, 18, { content: 'units', font: f, size: 16, color: '@dim' }),
        ...frame('Gear box', 410, 140, 40, 50, { color: '@accent' }),
        text('Gear', 410, 140, 40, 50, { content: 'gear', font: f, size: 36, color: '@accent' }),
        text('Drive mode', 390, 194, 80, 16, { content: 'driveMode', font: f, size: 13,
          modeComfort: 'COMFORT', modeComfortColor: '#7fd38a', modeSport: 'SPORT', modeSportColor: '#ffcc00', modeTrack: 'TRACK',
          modeTrackColor: '#ff2a2a' }),
        // strip screen
        rect('Screen', 200, 232, 240, 80, { color: '#0a0a0a', opacity: 0.8 }),
        line('Screen top', 200, 232, 440, 232, { color: '@accent' }),
        ...infoScreen(200, 234, 240, 76, { font: f, size: 12 }),
        // the sides: fuel and distance left, lights right
        text('Fuel label', 40, 250, 60, 14, { text: 'FUEL', font: f, size: 12, color: '@dim', align: 'left' }),
        bar('Fuel', 40, 268, 130, 10, 'fuel', { segments: 10, gap: 3, colorOn: '@main', colorOff: '#1c1c1c' }),
        icon('gasPump', 'fuelLow', 150, 246, 18),
        icon('engineEmissions', 'checkEngine', 124, 246, 18),
        text('Odometer', 40, 288, 130, 16, { content: 'odometer', font: f, size: 14, color: '@dim', align: 'left' }),
        ...lightRow(['headlightLow', 'headlightHigh', 'fogLights', 'traction'], 470, 246, 18, 32),
        ...lightRow(['hold', 'tirePressureLow', 'batteryWarning', 'doors'], 470, 276, 18, 32),
        text('Brake', 560, 300, 60, 16, { text: 'BRAKE', font: f, size: 13, color: '@accent',
          light: { when: 'ct', lamp: 'parkingBrake', effect: 'show', threshold: 0.9, onColor: '#ff2a2a', period: 0.6, rate: 4 } }),
        ...lightRow(['hoodOpen', 'trunkOpen'], 598, 246, 18, 30, true),
      ],
    });
  }

  // Clean Analog: classic twin dials with fine ticks and thin needles, blue light, the info screen between them.
  function cleanAnalog() {
    const f = 'arial', L = { cx: 150, cy: 168 }, R = { cx: 490, cy: 168 }, S = 140, W = 260;
    return design({
      name: 'Clean Analog', className: 'CleanAnalog', selectColor: '#4da3ff',
      palette: palette('#e6f0ff', '#4da3ff', '#ff4d4d', '#6b7a90'),
      elements: [
        // tach
        ring('Tach ring', L.cx, L.cy, 128, S, W, 2, { colorOn: '@accent', opacity: 0.7 }),
        arc('Tach ticks', L.cx, L.cy, 118, S, W, { segments: 40, thickness: 7, gap: 10, source: 'rpm', redFrom: 0.85,
          colorOn: '@main', colorOff: '@main', colorRedOn: '@warning', colorRedOff: '@warning' }),
        numbers('Tach numbers', L.cx, L.cy, 96, S, W, 'rpm', { font: f, size: 16, redFrom: 0.85 }),
        needle('Tach needle', L.cx, L.cy, 114, S, W, 'rpm', { thickness: 2.5, color: '@warning' }),
        rect('Tach hub', L.cx - 6, L.cy - 6, 12, 12, { color: '#202833' }),
        text('RPM label', L.cx - 40, L.cy + 26, 80, 14, { text: 'x1000 r/min', font: f, size: 10, color: '@dim' }),
        text('Gear', L.cx - 24, L.cy + 46, 48, 34, { content: 'gear', font: f, style: 'Bold', size: 26, color: '@accent' }),
        // speedo
        ring('Speed ring', R.cx, R.cy, 128, S, W, 2, { colorOn: '@accent', opacity: 0.7 }),
        ticks('Speed minor', R.cx, R.cy, 118, S, W, 29, 5, 1.3, { colorOn: '@dim', speedMarks: 4 }),
        ticks('Speed major', R.cx, R.cy, 116, S, W, 8, 10, 2.6, { speedMarks: 1 }),
        numbers('Speed numbers', R.cx, R.cy, 96, S, W, 'speed', { font: f, size: 15 }),
        needle('Speed needle', R.cx, R.cy, 114, S, W, 'speed', { thickness: 2.5, color: '@warning' }),
        rect('Speed hub', R.cx - 6, R.cy - 6, 12, 12, { color: '#202833' }),
        text('Speed units', R.cx - 30, R.cy + 26, 60, 14, { content: 'units', font: f, size: 11, color: '@dim' }),
        text('Speed', R.cx - 40, R.cy + 46, 80, 30, { content: 'speed', font: f, style: 'Bold', size: 22 }),
        // center
        rect('Screen', 282, 70, 76, 180, { color: '#0b1018', opacity: 0.85 }),
        ...frame('Screen frame', 282, 70, 76, 180, { color: '#202833', thickness: 1 }),
        ...infoScreen(282, 72, 76, 150, { font: f, size: 9, bold: 'Bold' }),
        text('Fuel label', 290, 226, 30, 12, { text: 'FUEL', font: f, size: 9, color: '@dim', align: 'left' }),
        bar('Fuel', 290, 240, 60, 4, 'fuel', { segments: 8, gap: 1.5, colorOn: '@accent', colorOff: '#1a2230' }),
        text('Odometer', 282, 254, 76, 14, { content: 'odometer', font: f, size: 10, color: '@dim' }),
        // lights
        ...lightRow(['headlightLow', 'headlightHigh', 'fogLights'], 266, 34, 18, 22),
        icon('traction', 'traction', 336, 34, 18), icon('hold', 'hillHold', 358, 34, 18),
        ...lightRow(['gasPump', 'tirePressureLow', 'batteryWarning', 'engineEmissions'], 120, 290, 18, 30),
        ...lightRow(['doors', 'hoodOpen', 'trunkOpen'], 450, 290, 18, 30),
        text('Brake', 290, 286, 60, 18, { text: 'BRAKE', font: f, style: 'Bold', size: 12, color: '@warning',
          light: { when: 'ct', lamp: 'parkingBrake', effect: 'show', threshold: 0.9, onColor: '#ff2a2a', period: 0.6, rate: 4 } }),
      ],
    });
  }

  // D.O.P.E. 0.5.136: MT or AT beside the gear, in the gear's font, style and colour (grayed out without a manual gearbox mod).
  // Added last, so the other parts keep their places in the list.
  function withGearbox(build, x, y, w, h, size) {
    return () => {
      const d = build();
      const gear = d.elements.find((e) => e.type === 'text' && e.content === 'gear');
      d.elements.push(text('Gearbox', x, y, w, h, { content: 'transmission', font: gear.font, style: gear.style || 'Regular',
        size: size, color: gear.color || '@main' }));
      return d;
    };
  }

  const LIST = [
    { key: 'neonTwin', name: 'Neon Twin', font: 'Orbitron', blurb: 'Two rings that light up with the revs and the speed, no needles. Gear inside the tach.', build: withGearbox(neonTwin, 181, 145, 30, 18, 13) },
    { key: 'nightCity', name: 'Night City OS', font: 'Blender', blurb: 'A long tach band over the top in the game\'s own menu font, big speed, corner brackets.', build: withGearbox(nightCity, 166, 196, 44, 22, 18) },
    { key: 'muscle', name: 'Muscle', font: 'Industry', blurb: 'Big center speedo with the screen in its open bottom, a tach and a fuel dial either side.', build: withGearbox(muscle, 116, 234, 28, 16, 12) },
    { key: 'utility', name: 'Utility', font: 'Arame', blurb: 'Framed panels and segment bars for trucks and vans: rev bar, speed, gear, fuel.', build: withGearbox(utility, 536, 168, 40, 22, 16) },
    { key: 'digitalSweep', name: 'Digital Sweep', font: 'Digital readout', blurb: 'One wide half-circle tach, the speed in big digits, a strip screen along the bottom.', build: withGearbox(digitalSweep, 378, 160, 30, 18, 14) },
    { key: 'cleanAnalog', name: 'Clean Analog', font: 'Arial', blurb: 'Classic twin dials with fine ticks, thin red needles and blue light.', build: withGearbox(cleanAnalog, 174, 222, 28, 18, 12) },
  ];
  return { LIST: LIST };
});
