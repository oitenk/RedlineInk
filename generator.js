/* Redline Ink: turns a dashboard design into redscript.
   Shared by the editor page (as window.RedlineGen) and the Node test harness.
   The geometry functions here are used for both the preview and the export, so what
   the editor draws is computed exactly as the generated script will place it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RedlineGen = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEG = Math.PI / 180;
  const MPS_TO_KMH = 3.6;
  const MPS_TO_MPH = 2.2369363;

  // The game's own fonts (the .inkfontfamily files in basegame_1_engine.archive, with the style names they hold).
  // Keep in step with D.O.P.E.'s DopeLabDashFontPath / DopeLabDashFontStyle (Dashboards.reds). `web` is the stand-in
  // the editor draws with (the game's font files are not ours to ship), `weights` gives each style's weight and slant.
  // A style a font does not have falls back to its first style.
  const FONTS = {
    raj: { label: 'Rajdhani', path: 'base\\gameplay\\gui\\fonts\\raj\\raj.inkfontfamily',
      styles: ['Regular', 'Medium', 'Semi-Bold', 'Bold'],
      web: 'Rajdhani, "Barlow Condensed", sans-serif' },
    digital: { label: 'Digital readout',
      path: 'base\\gameplay\\gui\\fonts\\digital_readout\\digitalreadout.inkfontfamily',
      styles: ['Regular'], web: '"Share Tech Mono", Consolas, monospace' },
    orbitron: { label: 'Orbitron', path: 'base\\gameplay\\gui\\fonts\\orbitron\\orbitron.inkfontfamily',
      styles: ['Regular', 'Medium', 'Bold', 'Black'], web: 'Orbitron, sans-serif' },
    blender: { label: 'Blender (the game\'s menus)', path: 'base\\gameplay\\gui\\fonts\\blender\\blender.inkfontfamily',
      styles: ['Book', 'Book Italic', 'Bold', 'Bold Italic'], web: '"Barlow Semi Condensed", "Barlow Condensed", sans-serif' },
    industry: { label: 'Industry', path: 'base\\gameplay\\gui\\fonts\\industry\\industry.inkfontfamily',
      styles: ['Demi'], web: 'Saira, sans-serif' },
    arame: { label: 'Arame', path: 'base\\gameplay\\gui\\fonts\\arame\\arame.inkfontfamily',
      styles: ['Regular', 'Bold'], web: 'Oxanium, sans-serif' },
    arial: { label: 'Arial', path: 'base\\gameplay\\gui\\fonts\\arial\\arial.inkfontfamily',
      styles: ['Regular', 'Bold'], web: 'Arial, Helvetica, sans-serif' },
  };
  const FONT_WEIGHTS = { Regular: [400], Book: [400], 'Book Italic': [400, true], Medium: [500], 'Semi-Bold': [600], Demi: [600],
    Bold: [700], 'Bold Italic': [700, true], Black: [900] };
  function fontKeyOf(el) { return FONTS[el && el.font] ? el.font : 'raj'; }
  function fontStyleOf(el) {
    const f = FONTS[fontKeyOf(el)];
    return f.styles.includes(el && el.style) ? el.style : f.styles[0];
  }

  const ANCHORS = {
    TopLeft: [0, 0], TopCenter: [0.5, 0], TopRight: [1, 0],
    Centered: [0.5, 0.5],
    BottomLeft: [0, 1], BottomCenter: [0.5, 1], BottomRight: [1, 1],
  };

  // Put before each part of an export that reaches D.O.P.E. or Codeware: without either, that part is left out when
  // the scripts compile, so a dashboard left behind does nothing instead of stopping every script mod from loading.
  const CT_GUARD = '@if(ModuleExists("CarTuning") && ModuleExists("Codeware"))';

  // D.O.P.E.'s dashboard feed: the lamps it reports: 0 off, 1 lit, 2 flashing four times a second; -1 for one the car
  // does not have at all (optional: those lights are hidden then). Keep in step with the mod: D.O.P.E.'s
  // DopeLabDash.Lamp (DashboardsHook.reds) since 0.1.9; notYet marks the lamps it does not send yet (the earlier
  // Car Tuning build sent them all).
  const CT_LAMPS = [
    { key: 'traction', label: 'Traction control', flashes: true, optional: true,
      help: 'Lit while traction control is switched off; flashes while it acts. Hidden with D.O.P.E.\'s tire model off.' },
    { key: 'hillHold', label: 'Hill hold armed', optional: true,
      help: 'Lit while hill hold is armed or holding (H arms and disarms it).' },
    { key: 'hillHoldOff', label: 'Hill hold off', optional: true,
      help: 'Lit while hill hold is not armed.' },
    { key: 'launch', label: 'Launch control', flashes: true, optional: true,
      help: 'Lit while launch control is armed (O switches it); flashes while the car launches. Hidden with D.O.P.E.\'s tire model off.' },
    // 0.1.26: cruise control, the speed limiter and the four drive modes (D.O.P.E. 0.5.323 to 0.5.327)
    { key: 'cruise', label: 'Cruise control', flashes: true,
      help: 'Lit while cruise control holds a set speed; flashes while your own throttle overrides it. D.O.P.E. 0.5.323 or later.' },
    { key: 'limiter', label: 'Speed limiter', help: 'Lit while the speed limiter is set. D.O.P.E. 0.5.323 or later.' },
    { key: 'ecoMode', label: 'Eco mode', help: 'Lit in the Eco drive mode. D.O.P.E. 0.5.326 or later.' },
    { key: 'comfortMode', label: 'Comfort mode', help: 'Lit in the Comfort drive mode. D.O.P.E. 0.5.326 or later.' },
    { key: 'streetMode', label: 'Street mode', help: 'Lit in the Street drive mode, where every drive starts. D.O.P.E. 0.5.326 or later.' },
    { key: 'trackMode', label: 'Track mode', help: 'Lit in the Track drive mode. D.O.P.E. 0.5.326 or later.' },
    { key: 'headlights', label: 'Headlights on', help: 'Lit while the headlights are on, low or high beams.' },
    { key: 'highBeam', label: 'High beams', help: 'Lit while the high beams are on.' },
    { key: 'fuelLow', label: 'Low fuel', flashes: true, optional: true,
      help: 'Lit under 12% of the tank (D.O.P.E.\'s own fuel) or at a fuel mod\'s own low warning (CHOOH2); flashes when dry. D.O.P.E. 0.5.151 or later.' },
    { key: 'battery', label: 'Battery', help: 'Lit with the power on and the engine off, as a real car\'s battery light.' },
    { key: 'power', label: 'Power on', help: 'Lit while the car has power.' },
    { key: 'engine', label: 'Engine running', help: 'Lit while the engine runs.' },
    { key: 'doorDriver', label: 'Driver door open', optional: true, help: 'Lit while the driver\'s door (front left) is open. Hidden on bikes.' },
    { key: 'doorPassenger', label: 'Passenger door open', optional: true, help: 'Lit while the front passenger\'s door (front right) is open. Hidden on bikes.' },
    { key: 'doorsOpen', label: 'Any door open', optional: true, help: 'Lit while any of the car\'s doors is open. Hidden on bikes.' },
    { key: 'hood', label: 'Hood open', optional: true, help: 'Lit while the hood is open. Hidden on bikes.' },
    { key: 'trunk', label: 'Trunk open', optional: true, help: 'Lit while the trunk is open. Hidden on bikes.' },
    { key: 'parkingBrake', label: 'Parking brake', help: 'Lit while D.O.P.E.\'s parking brake is set (its key, at a stop).' },
    { key: 'tyrePressure', label: 'Tire pressure low', optional: true,
      help: 'Lit while any tire has lost 10% or more of the pressure set for it, a burst tire too. Hidden on bikes. D.O.P.E. 0.5.25 or later (10% from 0.5.28).' },
    { key: 'fogLights', label: 'Fog / utility lights', optional: true,
      help: 'Lit while the car\'s utility lights are on (D.O.P.E.\'s utility lights key). Hidden on cars without them.' },
    { key: 'knock', label: 'Knock (fuel grade too low)', optional: true,
      help: 'Lit while the engine knocks on too low a fuel grade and so has less power (a heavy vehicle: on anything but gasoline). Hidden with a fuel mod installed. D.O.P.E. 0.5.176 or later.' },
    { key: 'checkEngine', label: 'Check engine', flashes: true, optional: true,
      help: 'Lit while a car has gasoline in its tank and runs rough; flashes once the engine has seized (call the car in to repair it). Hidden with a fuel mod installed. D.O.P.E. 0.5.176 or later.' },
  ];
  const ctLamp = (key) => CT_LAMPS.find((l) => l.key === key) || null;

  // D.O.P.E.'s own icons, in its DopeLab.archive (one sheet per icon, oitenk/car_tuning/<name>.inkatlas, the part
  // named as the sheet): since 2026-10-24 the set drawn by fauxboxart.co.official, plus the hill hold light. Each has
  // the colour it is drawn for, its preview picture (icons/<name>.png, a white glyph the editor tints as the game
  // does) and, where D.O.P.E. reports one, the lamp it stands for. Keep in step with the mod's art/icons.py.
  const CT_ICONS = [
    { key: 'traction', label: 'Traction control', atlas: 'oitenk\\car_tuning\\tc_light.inkatlas', part: 'tc_light', color: '#ff9e14', preview: 'icons/tc_light.png', lamp: 'traction' },
    { key: 'hold', label: 'Hill hold', atlas: 'oitenk\\car_tuning\\hold_light.inkatlas', part: 'hold_light', color: '#45ff6e', preview: 'icons/hold_light.png', lamp: 'hillHold' },
    { key: 'headlightLow', label: 'Low beam', atlas: 'oitenk\\car_tuning\\headlight_low.inkatlas', part: 'headlight_low', color: '#45ff6e', preview: 'icons/headlight_low.png', lamp: 'headlights' },
    { key: 'headlightHigh', label: 'High beam', atlas: 'oitenk\\car_tuning\\headlight_high.inkatlas', part: 'headlight_high', color: '#5e9eff', preview: 'icons/headlight_high.png', lamp: 'highBeam' },
    { key: 'gasPump', label: 'Low fuel', atlas: 'oitenk\\car_tuning\\gas_pump.inkatlas', part: 'gas_pump', color: '#ff9e14', preview: 'icons/gas_pump.png', lamp: 'fuelLow' },
    { key: 'absWarning', label: 'ABS warning', atlas: 'oitenk\\car_tuning\\abs_warning.inkatlas', part: 'abs_warning', color: '#ff9e14', preview: 'icons/abs_warning.png' },
    { key: 'batteryWarning', label: 'Battery', atlas: 'oitenk\\car_tuning\\battery_warning.inkatlas', part: 'battery_warning', color: '#ff3d3d', preview: 'icons/battery_warning.png', lamp: 'battery' },
    { key: 'brakeWarning', label: 'Brake warning', atlas: 'oitenk\\car_tuning\\brake_warning.inkatlas', part: 'brake_warning', color: '#ff3d3d', preview: 'icons/brake_warning.png' },
    { key: 'cruiseControl', label: 'Cruise control', atlas: 'oitenk\\car_tuning\\cruise_control.inkatlas', part: 'cruise_control', color: '#45ff6e', preview: 'icons/cruise_control.png', lamp: 'cruise' },
    { key: 'directionIndicator', label: 'Direction indicators', atlas: 'oitenk\\car_tuning\\direction_indicator.inkatlas', part: 'direction_indicator', color: '#45ff6e', preview: 'icons/direction_indicator.png' },
    { key: 'doorsOpen', label: 'Doors open', atlas: 'oitenk\\car_tuning\\doors_open.inkatlas', part: 'doors_open', color: '#ff3d3d', preview: 'icons/doors_open.png', lamp: 'doorsOpen' },
    // three layers of one picture, drawn on the same canvas: put them at the same place and size, and the body lights with any
    // door, each door with its own
    { key: 'doorsBody', label: 'Doors: car body (layer)', atlas: 'oitenk\\car_tuning\\doors_body.inkatlas', part: 'doors_body', color: '#ff3d3d', preview: 'icons/doors_body.png', lamp: 'doorsOpen' },
    { key: 'doorDriverOpen', label: 'Doors: driver door (layer)', atlas: 'oitenk\\car_tuning\\door_driver_open.inkatlas', part: 'door_driver_open', color: '#ff3d3d', preview: 'icons/door_driver_open.png', lamp: 'doorDriver' },
    { key: 'doorPassengerOpen', label: 'Doors: passenger door (layer)', atlas: 'oitenk\\car_tuning\\door_passenger_open.inkatlas', part: 'door_passenger_open', color: '#ff3d3d', preview: 'icons/door_passenger_open.png', lamp: 'doorPassenger' },
    { key: 'eco', label: 'ECO', atlas: 'oitenk\\car_tuning\\eco.inkatlas', part: 'eco', color: '#45ff6e', preview: 'icons/eco.png' },
    { key: 'fogLights', label: 'Fog lights', atlas: 'oitenk\\car_tuning\\fog_lights.inkatlas', part: 'fog_lights', color: '#45ff6e', preview: 'icons/fog_lights.png', lamp: 'fogLights' },
    { key: 'engineEmissions', label: 'Check engine', atlas: 'oitenk\\car_tuning\\engine_emissions.inkatlas', part: 'engine_emissions', color: '#ff9e14', preview: 'icons/engine_emissions.png', lamp: 'checkEngine' },
    { key: 'hillDescentControl', label: 'Hill descent control', atlas: 'oitenk\\car_tuning\\hill_descent_control.inkatlas', part: 'hill_descent_control', color: '#45ff6e', preview: 'icons/hill_descent_control.png' },
    { key: 'hoodOpen', label: 'Hood open', atlas: 'oitenk\\car_tuning\\hood_open.inkatlas', part: 'hood_open', color: '#ff3d3d', preview: 'icons/hood_open.png', lamp: 'hood' },
    { key: 'information', label: 'Information', atlas: 'oitenk\\car_tuning\\information.inkatlas', part: 'information', color: '#5e9eff', preview: 'icons/information.png' },
    { key: 'keyNotInVehicle', label: 'Key not in vehicle', atlas: 'oitenk\\car_tuning\\key_not_in_vehicle.inkatlas', part: 'key_not_in_vehicle', color: '#ff9e14', preview: 'icons/key_not_in_vehicle.png' },
    { key: 'oilPressureLow', label: 'Oil pressure low', atlas: 'oitenk\\car_tuning\\oil_pressure_low.inkatlas', part: 'oil_pressure_low', color: '#ff3d3d', preview: 'icons/oil_pressure_low.png' },
    { key: 'parkingAssist', label: 'Parking assist', atlas: 'oitenk\\car_tuning\\parking_assist.inkatlas', part: 'parking_assist', color: '#ff9e14', preview: 'icons/parking_assist.png' },
    { key: 'parkingBrake', label: 'Parking brake', atlas: 'oitenk\\car_tuning\\parking_brake.inkatlas', part: 'parking_brake', color: '#ff3d3d', preview: 'icons/parking_brake.png', lamp: 'parkingBrake' },
    { key: 'rearWindowDefrost', label: 'Rear window defrost', atlas: 'oitenk\\car_tuning\\rear_window_defrost.inkatlas', part: 'rear_window_defrost', color: '#ff9e14', preview: 'icons/rear_window_defrost.png' },
    { key: 'seatbelt', label: 'Seatbelt', atlas: 'oitenk\\car_tuning\\seatbelt.inkatlas', part: 'seatbelt', color: '#ff3d3d', preview: 'icons/seatbelt.png' },
    { key: 'serviceReminder', label: 'Service reminder', atlas: 'oitenk\\car_tuning\\service_reminder.inkatlas', part: 'service_reminder', color: '#ff9e14', preview: 'icons/service_reminder.png' },
    { key: 'serviceRequired', label: 'Service required', atlas: 'oitenk\\car_tuning\\service_required.inkatlas', part: 'service_required', color: '#ff9e14', preview: 'icons/service_required.png' },
    { key: 'speedLimiter', label: 'Speed limiter', atlas: 'oitenk\\car_tuning\\speed_limiter.inkatlas', part: 'speed_limiter', color: '#45ff6e', preview: 'icons/speed_limiter.png' },
    { key: 'tempWarning', label: 'Temperature warning', atlas: 'oitenk\\car_tuning\\temp_warning.inkatlas', part: 'temp_warning', color: '#ff3d3d', preview: 'icons/temp_warning.png' },
    { key: 'tirePressureLow', label: 'Tire pressure low', atlas: 'oitenk\\car_tuning\\tire_pressure_low.inkatlas', part: 'tire_pressure_low', color: '#ff9e14', preview: 'icons/tire_pressure_low.png', lamp: 'tyrePressure' },
    { key: 'trunkOpen', label: 'Trunk open', atlas: 'oitenk\\car_tuning\\trunk_open.inkatlas', part: 'trunk_open', color: '#ff3d3d', preview: 'icons/trunk_open.png', lamp: 'trunk' },
    { key: 'washerFluidLow', label: 'Washer fluid low', atlas: 'oitenk\\car_tuning\\washer_fluid_low.inkatlas', part: 'washer_fluid_low', color: '#ff9e14', preview: 'icons/washer_fluid_low.png' },
  ];
  const atlasKey = (a) => String(a || '').trim().replace(/\//g, '\\').replace(/\\+/g, '\\').toLowerCase();
  const ctIconFor = (atlas) => CT_ICONS.find((i) => atlasKey(i.atlas) === atlasKey(atlas)) || null;

  // ---------------------------------------------------------------- geometry

  // Each segment of an arc is a short rectangle centred on the circle and turned to lie along it.
  // Angles are degrees clockwise from 3 o'clock, because screen Y points down.
  function arcSegments(el) {
    const n = Math.max(1, Math.round(num(el.segments, 1)));
    const step = num(el.sweep, 270) / n;
    const r = num(el.r, 100);
    const len = Math.max(0.5, Math.abs(step) * DEG * r - num(el.gap, 0));
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = num(el.start, 135) + step * (i + 0.5);
      out.push({ cx: num(el.cx) + r * Math.cos(a * DEG), cy: num(el.cy) + r * Math.sin(a * DEG),
        w: len, h: num(el.thickness, 8), deg: a + 90 });
    }
    return out;
  }

  // A bar is a row of segments filling its box, lit from the start edge.
  function barSegments(el) {
    const n = Math.max(1, Math.round(num(el.segments, 1)));
    const gap = Math.max(0, num(el.gap, 0));
    const x = num(el.x), y = num(el.y), w = Math.max(1, num(el.w, 100)), h = Math.max(1, num(el.h, 10));
    const out = [];
    const horizontal = el.direction === 'right' || el.direction === 'left' || !el.direction;
    if (horizontal) {
      const sw = Math.max(0.5, (w - gap * (n - 1)) / n);
      for (let i = 0; i < n; i++) {
        const k = el.direction === 'left' ? n - 1 - i : i;
        out.push({ cx: x + sw / 2 + k * (sw + gap), cy: y + h / 2, w: sw, h: h, deg: 0 });
      }
    } else {
      const sh = Math.max(0.5, (h - gap * (n - 1)) / n);
      for (let i = 0; i < n; i++) {
        const k = el.direction === 'down' ? i : n - 1 - i;
        out.push({ cx: x + w / 2, cy: y + sh / 2 + k * (sh + gap), w: w, h: sh, deg: 0 });
      }
    }
    return out;
  }

  // A line is a thin rectangle centred between its ends and turned to the angle between them.
  function lineRect(el) {
    const dx = num(el.x2) - num(el.x1), dy = num(el.y2) - num(el.y1);
    return { cx: (num(el.x1) + num(el.x2)) / 2, cy: (num(el.y1) + num(el.y2)) / 2,
      w: Math.max(0.5, Math.hypot(dx, dy)), h: Math.max(0.5, num(el.thickness, 2)),
      deg: Math.atan2(dy, dx) / DEG };
  }

  function boxRect(el) {
    const w = Math.max(1, num(el.w, 10)), h = Math.max(1, num(el.h, 10));
    return { cx: num(el.x) + w / 2, cy: num(el.y) + h / 2, w: w, h: h, deg: num(el.rotation, 0) };
  }

  function segmentsFor(el) {
    return el.type === 'arc' ? arcSegments(el) : barSegments(el);
  }

  // Numbers around a dial, each at its share of full scale on the circle: speed from 0 to the design's full-scale
  // speed, RPM in thousands up to the full-scale RPM, or the design's own labels spread evenly. Upright, or turned along
  // the circle and flipped on its lower half so none reads upside down. The export lays them out the same way in the
  // game (the Numbers class), RPM numbers again for each car's own full-scale RPM.
  const DIAL_MAX = 100;
  function dialLabels(el) {
    return String(el.labels || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, DIAL_MAX);
  }
  function dialStep(el) {
    return el.source === 'rpm' ? Math.max(1, Math.round(num(el.step, 1))) : Math.max(0.1, num(el.step, 20));
  }
  // How many numbers the design asks for (only the first DIAL_MAX are drawn).
  function dialCount(design, el) {
    if (el.source === 'labels') return dialLabels(el).length;
    const max = el.source === 'rpm' ? Math.max(500, num(design.rpmMax, 8000)) / 1000 : Math.max(1, num(design.speedMax, 260));
    return Math.floor(max / dialStep(el) + 1e-6) + 1;
  }
  function dialValues(design, el, state) {
    const out = [];
    if (el.source === 'labels') {
      const labels = dialLabels(el);
      labels.forEach((t, i) => out.push({ text: t, fraction: labels.length > 1 ? i / (labels.length - 1) : 0 }));
    } else if (el.source === 'rpm') {
      const max = rpmMax(design, state || {});
      const step = dialStep(el);
      for (let k = 0; k * 1000 <= max + 0.5 && out.length < DIAL_MAX; k += step) out.push({ text: String(k), fraction: k * 1000 / max });
    } else {
      const max = Math.max(1, num(design.speedMax, 260));
      const step = dialStep(el);
      for (let i = 0; i * step <= max + 0.001 && out.length < DIAL_MAX; i++) {
        out.push({ text: String(Math.round(i * step * 10) / 10), fraction: i * step / max });
      }
    }
    return out;
  }
  function dialTurn(deg) {
    let t = deg + 90;
    while (t >= 180) t -= 360;
    while (t < -180) t += 360;
    if (Math.abs(t) > 90) t += 180;
    return t;
  }
  function dialPlace(el, fraction) {
    const deg = num(el.start, 150) + num(el.sweep, 240) * fraction;
    const r = num(el.r, 90);
    return { cx: num(el.cx) + r * Math.cos(deg * DEG), cy: num(el.cy) + r * Math.sin(deg * DEG),
      deg: el.turn === 'along' ? dialTurn(deg) : 0 };
  }
  // The share of full scale where the red numbers start; 2 (never) with the red zone off.
  function dialRedFrom(el) {
    const r = clamp01(num(el.redFrom, 1));
    return r < 1 ? r : 2;
  }
  function dialBox(el) {
    const s = Math.max(4, num(el.size, 16));
    return { w: s * 3, h: s * 1.4 };
  }
  function dialNumbers(design, el, state) {
    const red = dialRedFrom(el);
    return dialValues(design, el, state).map((v) => Object.assign(v, dialPlace(el, v.fraction), { red: v.fraction >= red - 0.0001 }));
  }

  // ------------------------------------------------------- live values (preview)

  function displaySpeed(design, state) {
    const mps = Math.abs(num(state.speedMps));
    return (state.metric ?? design.units !== 'mph') ? mps * MPS_TO_KMH : mps * MPS_TO_MPH;
  }

  function rpmMax(design, state) {
    const v = num(state.rpmMax, num(design.rpmMax, 8000));
    return v > 0 ? v : 8000;
  }

  // An arc's or a bar's own range of its source: it starts lighting at rangeFrom and is full at rangeTo.
  function hasRange(el) {
    return (el.type === 'arc' || el.type === 'bar') && !!el.source && el.source !== 'static'
      && (clamp01(num(el.rangeFrom, 0)) > 0 || clamp01(num(el.rangeTo, 1)) < 1);
  }
  function inRange(el, fraction) {
    if (!hasRange(el)) return fraction;
    const from = clamp01(num(el.rangeFrom, 0)), to = clamp01(num(el.rangeTo, 1));
    return clamp01((fraction - from) / Math.max(0.001, to - from));
  }

  function sourceFraction(design, el, state) {
    switch (el.source) {
      case 'speed': return inRange(el, clamp01(displaySpeed(design, state) / Math.max(1, num(design.speedMax, 260))));
      case 'rpm': return inRange(el, clamp01(num(state.rpm) / rpmMax(design, state)));
      case 'fuel': return inRange(el, clamp01(num(state.fuel, 1)));
      case 'value': return inRange(el, clamp01(num((state.values || {})[el.valueName], 0)));
      default: return clamp01(num(el.staticFraction, 1));
    }
  }

  function gearText(design, gear) {
    gear = Math.round(num(gear));
    if (design.gearMap === 'plain') {
      if (gear < 0) return 'R';
      if (gear === 0) return 'N';
      return String(gear);
    }
    if (gear === 0) return 'R';
    if (gear === -1) return 'N';
    return String(gear);
  }

  // ---- the info screen (D.O.P.E. 0.5.18): parts on pages (0 always shown), toggles that a key switches, on/off readouts
  // D.O.P.E. 0.5.22: launchRpm is not switched; Enter opens it, the select keys raise and lower it, Enter closes it
  const TOGGLE_ACTIONS = [['traction', 'Traction control'], ['hillHold', 'Hill hold'], ['launch', 'Launch control'],
    ['launchRpm', 'Launch rpm (set with up and down)'], ['tyreUnit', 'Tire pressure unit'], ['driveMode', 'Drive mode (the next one)'],
    // 0.1.28: traction control level (D.O.P.E. 0.5.349): opened and set like the launch rpm (0.1.27 stepped it down a press)
    ['tcLevel', 'Traction control level (set with up and down)']];
  const SWITCH_ACTIONS = TOGGLE_ACTIONS.filter(([k]) => k !== 'launchRpm' && k !== 'tyreUnit' && k !== 'driveMode' && k !== 'tcLevel');
  // D.O.P.E. 0.5.25: tyre pressures (psi in the preview state), shown in the dashboard's unit
  // D.O.P.E. 0.5.89: a six-wheeler's middle pair as 4 (left) and 5 (right); a four-wheeler has none, so they show --
  const TYRE_CONTENTS = { tyreFL: 0, tyreFR: 1, tyreRL: 2, tyreRR: 3, tyreML: 4, tyreMR: 5 };
  const TYRE_UNITS = ['auto', 'psi', 'bar', 'kPa'];
  function tyreUnitShown(state, metric) {
    const u = Math.max(0, Math.min(3, Math.round(num(state.tyreUnit, 0))));
    return u === 0 ? (metric ? 2 : 1) : u;
  }
  // The tyres the car has: the four, and the middle pair on a six-wheeler.
  function tyreFitted(state, i) {
    return i < 4 || !!state.sixWheeler;
  }
  function tyreIndexes(state) {
    return state.sixWheeler ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3];
  }
  const TYRE_WARN_LOSS = 0.10, TYRE_ALARM_LOSS = 0.35, TYRE_WARN_COLOR = '#ffcc00', TYRE_ALARM_COLOR = '#ff2a2a';
  function tyreLevel(state, i) {
    if (!tyreFitted(state, i)) return 0;
    const loss = num((state.tyreLoss || [])[i], 0);
    return loss >= TYRE_ALARM_LOSS - 1e-4 ? 2 : (loss >= TYRE_WARN_LOSS - 1e-4 ? 1 : 0);
  }
  // ---- the tire group (D.O.P.E. 0.5.89): one box that lays itself out for the car's tyres. Its box is split into two
  // equal columns (left tyres, right tyres) and a row for each axle: fronts, the middle pair on a six-wheeler, rears.
  // Each cell is drawn as a tyre pressure text of that box would be (the group's align, centred up and down), so this
  // gives the cells as those texts, as the game lays them out.
  const TYRE_GROUP_ROWS = [['tyreFL', 'tyreFR'], ['tyreML', 'tyreMR'], ['tyreRL', 'tyreRR']];
  function tyreCells(el, state) {
    const rows = state.sixWheeler ? TYRE_GROUP_ROWS : [TYRE_GROUP_ROWS[0], TYRE_GROUP_ROWS[2]];
    const x = num(el.x), y = num(el.y), cw = num(el.w, 80) / 2, ch = num(el.h, 40) / rows.length;
    const cells = [];
    rows.forEach((pair, row) => pair.forEach((content, col) => {
      const cell = Object.assign({}, el, { type: 'text', content: content, x: x + col * cw, y: y + row * ch, w: cw, h: ch });
      delete cell.action; delete cell.light; delete cell.overflow; // a group is not a toggle, a light or a scrolling text
      cells.push(cell);
    }));
    return cells;
  }
  function tyreText(psi, unit) {
    if (psi === null || psi === undefined || psi < 0) return '--';
    if (unit === 2) return (Math.round(psi * 0.689476) / 10).toFixed(1);
    if (unit === 3) return String(Math.round(psi * 6.89476));
    return String(Math.round(psi));
  }
  const STATE_CONTENTS = { tractionState: 'traction', hillHoldState: 'hillHold', launchState: 'launch' };
  function pageCount(design) {
    return (design.elements || []).reduce((m, e) => Math.max(m, Math.max(0, Math.round(num(e.page, 0)))), 0);
  }
  function shownPage(design, state) {
    const count = pageCount(design);
    return count ? Math.max(1, Math.min(count, Math.round(num(state.page, 1)))) : 0;
  }
  function onShownPage(design, el, state) {
    const page = Math.max(0, Math.round(num(el.page, 0)));
    return page === 0 || page === shownPage(design, state);
  }
  // The toggles shown now (those on page 0 and on the shown page, in the design's order) and the selected one.
  function shownToggles(design, state) {
    return (design.elements || []).filter((e) => e.type === 'text' && e.action && onShownPage(design, e, state));
  }
  function isSelected(design, el, state) {
    if (!el.action) return false;
    const list = shownToggles(design, state);
    if (!list.length) return false;
    const pick = list[Math.max(0, Math.min(list.length - 1, Math.round(num(state.selected, 0))))];
    return pick === el || (pick.id !== undefined && pick.id === el.id);
  }
  function onOffWord(el, on) {
    if (on === null || on === undefined) return '--';
    return on ? (el.wordOn ?? 'ON') : (el.wordOff ?? 'OFF');
  }
  // The game names a song "Artist - Title"; without the dash it is all title.
  function songPart(song, title) {
    const at = song.indexOf(' - ');
    if (at < 0) return title ? song : '';
    return title ? song.slice(at + 3) : song.slice(0, at);
  }
  // A scrolling text as the preview shows it: the characters that fit in its box, from the start (in the game they slide along).
  // A character is guessed at half the font size, as D.O.P.E. guesses before it has measured the font.
  function scrollWindow(el, value) {
    if (el.overflow !== 'scroll') return value;
    const fit = Math.max(1, Math.floor(num(el.w, 100) / (num(el.size, 16) * 0.5)));
    return value.length > fit ? value.slice(0, fit) : value;
  }
  // D.O.P.E. 0.5.30: the in-game date from DigitalVixen's Calendar, in the readout's format (as D.O.P.E.'s CalendarDate.reds)
  const DATE_FORMATS = [['long', 'Saturday, April 10, 2077'], ['short', 'Sat, 10 Apr 2077'], ['iso', '2077-04-10'], ['us', '04/10/2077'],
    ['eu', '10.04.2077'], ['dayMonth', '10 Apr'], ['monthDay', 'Apr 10'], ['weekday', 'Saturday'], ['weekdayShort', 'Sat']];
  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function dateText(el, state) {
    const d = state.date;
    if (!d) return '--';
    const two = (n) => (n < 10 ? '0' : '') + n;
    const wd = WEEKDAYS[d.weekday] || '', mo = MONTHS[d.month - 1] || '';
    switch (el.dateFormat || 'short') {
      case 'long': return wd + ', ' + mo + ' ' + d.day + ', ' + d.year;
      case 'iso': return d.year + '-' + two(d.month) + '-' + two(d.day);
      case 'us': return two(d.month) + '/' + two(d.day) + '/' + d.year;
      case 'eu': return two(d.day) + '.' + two(d.month) + '.' + d.year;
      case 'dayMonth': return d.day + ' ' + mo.slice(0, 3);
      case 'monthDay': return mo.slice(0, 3) + ' ' + d.day;
      case 'weekday': return wd;
      case 'weekdayShort': return wd.slice(0, 3);
      default: return wd.slice(0, 3) + ', ' + d.day + ' ' + mo.slice(0, 3) + ' ' + d.year;
    }
  }
  function clockText(el, state) {
    const minutes = Math.max(0, Math.round(num(state.clockMinutes, 19 * 60 + 5))) % (24 * 60);
    const h = Math.floor(minutes / 60), m = minutes % 60;
    const mm = (m < 10 ? '0' : '') + m;
    if (el.clock === '24h') return (h < 10 ? '0' : '') + h + ':' + mm;
    return ((h % 12) || 12) + ':' + mm + (h < 12 ? ' AM' : ' PM');
  }

  // Launch control's launch rpm (D.O.P.E. 0.5.22): grouped, the part's word at the limiter, -- without launch control.
  function launchRpmText(design, el, state) {
    const rpm = state.launchRpm;
    if (rpm === null || rpm === undefined || (state.toggles || {}).launch === null) return '--';
    if (rpm >= rpmMax(design, state) - 1) return el.wordMax ?? 'MAX';
    return Math.round(rpm).toLocaleString('en-US');
  }

  function textValue(design, el, state) {
    let value = plainTextValue(design, el, state);
    const selected = isSelected(design, el, state);
    if (selected && state.editing && (el.action === 'launchRpm' || el.action === 'tcLevel')) value = '< ' + value + ' >';
    return selected ? (design.selectMark ?? '> ') + value : value;
  }

  function plainTextValue(design, el, state) {
    const metric = state.metric ?? design.units !== 'mph';
    if (STATE_CONTENTS[el.content]) return onOffWord(el, (state.toggles || {})[STATE_CONTENTS[el.content]]);
    if (el.content === 'launchRpm') return launchRpmText(design, el, state);
    if (el.content in TYRE_CONTENTS) {
      const i = TYRE_CONTENTS[el.content];
      return tyreText(tyreFitted(state, i) ? (state.tyres || [])[i] : null, tyreUnitShown(state, metric));
    }
    if (el.content === 'tyreUnit') {
      const name = TYRE_UNITS[tyreUnitShown(state, metric)];
      return Math.round(num(state.tyreUnit, 0)) === 0 && isSelected(design, el, state) ? name + ' auto' : name;
    }
    switch (el.content) {
      case 'radioStation': return state.radioOn === false ? '' : (state.radioStation || '');
      case 'radioSong': return state.radioOn === false ? '' : (state.radioSong || '');
      case 'radioArtist': return state.radioOn === false ? '' : songPart(state.radioSong || '', false);
      case 'radioTitle': return state.radioOn === false ? '' : songPart(state.radioSong || '', true);
      case 'clock': return clockText(el, state);
      case 'date': return dateText(el, state);
      case 'speed': return String(Math.round(displaySpeed(design, state)));
      case 'rpm': return String(Math.round(num(state.rpm)));
      case 'rpm1000': return (num(state.rpm) / 1000).toFixed(1);
      case 'gear': return gearText(design, state.gear);
      case 'fuelPct': return Math.round(clamp01(num(state.fuel, 1)) * 100) + '%';
      // D.O.P.E. 0.5.165: its own fuel's readouts (the preview: a 55 L tank, 12 L/100 km on average, more with the revs)
      case 'fuelLeft': { const l = clamp01(num(state.fuel, 1)) * 55; return (metric ? l : l / 3.78541).toFixed(1); }
      case 'fuelUnit': return metric ? 'L' : 'gal';
      case 'fuelRange': { const km = clamp01(num(state.fuel, 1)) * 55 / 12 * 100; return String(Math.floor(metric ? km : km / 1.609344)); }
      case 'fuelEconomy': {
        if (Math.abs(num(state.speedMps)) < 2) return '--';
        const e = 7 + num(state.rpm) / 500;
        return metric ? e.toFixed(1) : String(Math.round(235.215 / e));
      }
      case 'fuelEconomyUnit': return metric ? 'L/100km' : 'mpg';
      // D.O.P.E. 0.5.279: 0-60 mph (0-100 km/h in km/h), the run under way or the last one, and the car's best (the preview: made-up times)
      case 'launchTime': return metric ? '4.35' : '4.12';
      case 'launchBest': return 'BEST ' + (metric ? '4.20' : '3.98') + ' LC';
      case 'units': return metric ? (el.textMetric || 'km/h') : (el.textImperial || 'mph');
      case 'odometer': return distanceText(state.odometerKm, metric, false);
      case 'trip': return distanceText(state.tripKm, metric, true);
      case 'distUnits': return metric ? 'km' : 'mi';
      case 'driveMode': return modeWord(el, state.driveMode);
      // 0.1.27: traction control level, 10 the most control ... 1 the least (D.O.P.E. 0.5.348; the preview starts at 9)
      case 'tcLevel': return String(Math.max(1, Math.min(10, Math.round(num(state.tcLevel, 9)))));
      // 0.1.26: cruise control's and the limiter's set speeds, -- while off (the preview: cruise at 60, the limiter off)
      case 'cruiseSpeed': return state.lamps && state.lamps.cruise >= 1 ? (metric ? '100' : '60') : '--';
      case 'limiterSpeed': return state.lamps && state.lamps.limiter >= 1 ? (metric ? '80' : '50') : '--';
      // D.O.P.E. 0.5.136: MT with a manual gearbox mod's manual driving, AT otherwise; 0.5.150: SQ, SQC or H for the shift mode
      // a mod sends through D.O.P.E.'s API
      case 'transmission': return ['AT', 'AT', 'MT', 'SQ', 'SQC', 'H'][Math.round(num(state.transmission, 1))] || 'AT';
      case 'carName': return 'Quadra Type-66';
      case 'carRecord': return 'Vehicle.v_sport2_quadra_type66_player';
      default: return el.text || '';
    }
  }

  // The drive mode readout: D.O.P.E.'s drive mode, 0 Eco, 1 Comfort, 2 Street, 3 Track (0.1.26, D.O.P.E. 0.5.327), in the
  // design's words for each (an empty one shows nothing in that mode). A design from before keeps its Sport word for Street.
  const MODE_WORDS = [['modeEco', 'ECO'], ['modeComfort', 'COMFORT'], ['modeStreet', 'STREET'], ['modeTrack', 'TRACK']];
  const MODE_COUNT = 4;
  function modeWordOf(el, mode) {
    const [key, word] = MODE_WORDS[mode];
    if (el[key] !== undefined && el[key] !== null) return String(el[key]);
    if (key === 'modeStreet' && el.modeSport !== undefined && el.modeSport !== null) return String(el.modeSport);
    return word;
  }
  function modeIndex(mode) {
    return Math.max(0, Math.min(MODE_COUNT - 1, Math.round(num(mode, 2))));
  }
  function modeWord(el, mode) {
    return modeWordOf(el, modeIndex(mode));
  }

  // And its colour in each mode (the text's own colour where one is not set). A light on the readout lights in the
  // mode's colour.
  const MODE_COLORS = ['modeEcoColor', 'modeComfortColor', 'modeStreetColor', 'modeTrackColor'];
  function modeColorOf(el, mode) {
    const key = MODE_COLORS[mode];
    if (el[key]) return el[key];
    if (key === 'modeEcoColor' && el.modeComfortColor) return el.modeComfortColor;
    if (key === 'modeStreetColor' && el.modeSportColor) return el.modeSportColor;
    return el.color;
  }
  // The colour a part is drawn in before its light does anything: a drive mode readout's is its mode's.
  function baseColorOf(el, state, design) {
    if (design && isSelected(design, el, state)) return design.selectColor || '#ff9e14';
    if (el.type === 'text' && el.content === 'driveMode') {
      return modeColorOf(el, modeIndex(state.driveMode));
    }
    // D.O.P.E. 0.5.136: MT / AT grayed out in the design's unlit colour without a manual gearbox mod
    if (el.type === 'text' && el.content === 'transmission' && Math.round(num(state.transmission, 1)) === 0) {
      return (design && design.offColor) || '#4d545c';
    }
    // D.O.P.E. 0.5.29: a part lit by the tyre pressure light takes the worst tyre's warning or alarm colour
    if (el.light && el.light.when === 'ct' && el.light.lamp === 'tyrePressure') {
      const worst = Math.max(0, ...tyreIndexes(state).map((i) => tyreLevel(state, i)));
      if (worst === 2) return el.colorAlarm || TYRE_ALARM_COLOR;
      if (worst === 1) return el.colorWarn || TYRE_WARN_COLOR;
    }
    // D.O.P.E. 0.5.28: a tyre pressure readout yellow at 10% of its set pressure lost, red at 35% (or flat)
    if (el.type === 'text' && el.content in TYRE_CONTENTS) {
      const level = tyreLevel(state, TYRE_CONTENTS[el.content]);
      if (level === 2) return el.colorAlarm || TYRE_ALARM_COLOR;
      if (level === 1) return el.colorWarn || TYRE_WARN_COLOR;
    }
    return el.color;
  }

  // A distance in km as a dashboard shows it, in km or miles as the speed: whole units grouped (48,213), or a trip
  // to a tenth; --- before there is one (below 0).
  const KM_PER_MILE = 1.609344;
  function groupedInt(n) {
    return String(Math.max(0, Math.floor(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function distanceText(km, metric, tenths) {
    const v = num(km, -1);
    if (!(v >= 0)) return '---';
    const d = metric ? v : v / KM_PER_MILE;
    if (tenths) {
      const t = Math.floor(d * 10);
      return groupedInt(Math.floor(t / 10)) + '.' + (t % 10);
    }
    return groupedInt(d);
  }

  // How a light looks while it is off: 'unlit', in the design's unlit colour (dark grey) as a real dashboard's lamps, or
  // 'hidden'. Only lights that show, blink or fade a panel, a line, a text or an icon can be unlit; the light's own
  // "When off" goes before the design's "Lights that are off".
  function lightOffLook(design, el) {
    const l = el.light;
    if (!l || !l.when) return 'hidden';
    if (el.type !== 'rect' && el.type !== 'line' && el.type !== 'text' && el.type !== 'image') return 'hidden';
    const eff = l.effect || 'show';
    if (eff !== 'show' && eff !== 'blink' && eff !== 'flash') return 'hidden';
    if (l.offLook === 'unlit' || l.offLook === 'hidden') return l.offLook;
    return design.offLights === 'hidden' ? 'hidden' : 'unlit';
  }
  function unlitColorOf(design) {
    const v = String(design.offColor || '');
    return /^#[0-9a-f]{6}$/i.test(v) || isRole(v) ? v : '#4d545c';
  }

  // ---- colour roles (2026-10-24): the design's palette, named colours that parts share. Wherever a colour goes, a
  // part can hold "@<id>" instead of a hex, and draws in that role's colour. In the game the export keeps the palette in
  // the dashboard (Col(i)) and, with the Mod Settings mod, the player changes each colour, turns all the hues and sets
  // the brightness on the dashboard's own page of that menu; the dashboard is built again with the new colours. A role
  // that is gone reads white (the design check says so).
  const MAX_ROLES = 12;
  const COLOR_KEYS = ['color', 'colorOn', 'colorOff', 'colorRedOn', 'colorRedOff', 'colorRed', 'modeComfortColor', 'modeSportColor',
    'modeTrackColor', 'colorWarn', 'colorAlarm', 'minorColor'];
  const isRole = (v) => /^@[a-z0-9]+$/i.test(String(v || ''));
  const paletteOf = (design) => (Array.isArray(design && design.palette) ? design.palette : []).slice(0, MAX_ROLES);
  const roleOf = (design, v) => (isRole(v) ? paletteOf(design).find((r) => '@' + r.id === v) : null) || null;
  function resolveColor(design, v) {
    if (!isRole(v)) return v;
    const r = roleOf(design, v);
    return r && /^#[0-9a-f]{6}$/i.test(String(r.color || '')) ? r.color : '#ffffff';
  }
  // a copy of the part with every role resolved to its colour, for drawing
  function resolveEl(design, el) {
    const out = Object.assign({}, el);
    COLOR_KEYS.forEach((k) => { if (isRole(out[k])) out[k] = resolveColor(design, out[k]); });
    if (out.light && isRole(out.light.onColor)) {
      out.light = Object.assign({}, out.light, { onColor: resolveColor(design, out.light.onColor) });
    }
    return out;
  }
  // a role's id from its name: letters and digits, unique among taken
  function roleId(name, taken) {
    let base = String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '') || 'colour';
    let id = base, n = 2;
    while (taken.includes(id)) id = base + n++;
    return id;
  }

  // ---- the dashboard's cars (2026-10-24): every car, or only the cars its rule names: by class (the record name's
  // v_sport / v_standard / v_utility, bikes by the record's type), by maker (the record's manufacturer) or by record
  // name. In the game each dashboard tells D.O.P.E.'s referee how much the car is its own (RuleFor: 1 every car, 2 a
  // class or maker, 3 a name) and the most specific one shows. The vanilla cars V can own, for the editor's picker.
  const CAR_CLASSES = [['carsSport', 'Sports cars', 'v_sport'], ['carsStandard', 'Standard cars', 'v_standard'],
    ['carsUtility', 'Utility vehicles', 'v_utility'], ['carsBike', 'Bikes', '']];
  const VANILLA_CARS = [
    { id: 'Vehicle.v_sport1_herrera_outlaw_player', kind: 'Car', label: 'Herrera Outlaw', twins: ['Vehicle.v_sport1_herrera_outlaw_heist_player'] },
    { id: 'Vehicle.v_sport1_herrera_riptide_player', kind: 'Car', label: 'Herrera Riptide', twins: [] },
    { id: 'Vehicle.v_sport1_quadra_sport_r7_mrhands', kind: 'Car', label: 'Quadra Sport R7 Mrhands', twins: [] },
    { id: 'Vehicle.v_sport1_quadra_sport_r7_netrunner', kind: 'Car', label: 'Quadra Sport R7 Netrunner', twins: [] },
    { id: 'Vehicle.v_sport1_quadra_sport_r7_player', kind: 'Car', label: 'Quadra Sport R7', twins: ['Vehicle.v_sport1_quadra_sport_r7_player_02'] },
    { id: 'Vehicle.v_sport1_quadra_turbo_player', kind: 'Car', label: 'Quadra Turbo', twins: [] },
    { id: 'Vehicle.v_sport1_quadra_turbo_r_player', kind: 'Car', label: 'Quadra Turbo R', twins: [] },
    { id: 'Vehicle.v_sport1_rayfield_aerondight_player', kind: 'Car', label: 'Rayfield Aerondight', twins: [] },
    { id: 'Vehicle.v_sport1_rayfield_caliburn_player', kind: 'Car', label: 'Rayfield Caliburn', twins: ['Vehicle.v_sport1_rayfield_caliburn_02_player', 'Vehicle.v_sport1_rayfield_caliburn_mordred_player'] },
    { id: 'Vehicle.v_sport1_yaiba_semimaru_player', kind: 'Car', label: 'Yaiba Semimaru', twins: [] },
    { id: 'Vehicle.v_sport2_mizutani_shion_base_player', kind: 'Car', label: 'Mizutani Shion Base', twins: [] },
    { id: 'Vehicle.v_sport2_mizutani_shion_nomad_02_player', kind: 'Car', label: 'Mizutani Shion Nomad 02', twins: ['Vehicle.v_sport2_mizutani_shion_nomad_player_missiles'] },
    { id: 'Vehicle.v_sport2_mizutani_shion_nomad_player', kind: 'Car', label: 'Mizutani Shion Nomad', twins: [] },
    { id: 'Vehicle.v_sport2_mizutani_shion_player', kind: 'Car', label: 'Mizutani Shion', twins: [] },
    { id: 'Vehicle.v_sport2_mizutani_shion_targa_player', kind: 'Car', label: 'Mizutani Shion Targa', twins: [] },
    { id: 'Vehicle.v_sport2_porsche_911turbo_cabrio_player', kind: 'Car', label: 'Porsche 911turbo Cabrio', twins: [] },
    { id: 'Vehicle.v_sport2_porsche_911turbo_player', kind: 'Car', label: 'Porsche 911turbo', twins: [] },
    { id: 'Vehicle.v_sport2_quadra_type66_02_player', kind: 'Car', label: 'Quadra Type66 02', twins: [] },
    { id: 'Vehicle.v_sport2_quadra_type66_avenger_player', kind: 'Car', label: 'Quadra Type66 Avenger', twins: [] },
    { id: 'Vehicle.v_sport2_quadra_type66_base_player', kind: 'Car', label: 'Quadra Type66 Base', twins: [] },
    { id: 'Vehicle.v_sport2_quadra_type66_gt_player', kind: 'Car', label: 'Quadra Type66 Gt', twins: [] },
    { id: 'Vehicle.v_sport2_quadra_type66_nomad_ncu_player', kind: 'Car', label: 'Quadra Type66 Nomad Ncu', twins: [] },
    { id: 'Vehicle.v_sport2_quadra_type66_nomad_player', kind: 'Car', label: 'Quadra Type66 Nomad', twins: ['Vehicle.v_sport2_quadra_type66_nomad_player_03'] },
    { id: 'Vehicle.v_sport2_quadra_type66_nomad_tribute', kind: 'Car', label: 'Quadra Type66 Nomad Tribute', twins: [] },
    { id: 'Vehicle.v_sport2_quadra_type66_player', kind: 'Car', label: 'Quadra Type66', twins: [] },
    { id: 'Vehicle.v_sport2_villefort_alvarado_hearse_player', kind: 'Car', label: 'Villefort Alvarado Hearse', twins: [] },
    { id: 'Vehicle.v_sport2_villefort_alvarado_player', kind: 'Car', label: 'Villefort Alvarado', twins: ['Vehicle.v_sport2_villefort_alvarado_valentinos_player'] },
    { id: 'Vehicle.v_sport2_villefort_deleon_player', kind: 'Car', label: 'Villefort Deleon', twins: [] },
    { id: 'Vehicle.v_sport2_villefort_deleon_sport_player', kind: 'Car', label: 'Villefort Deleon Sport', twins: [] },
    { id: 'Vehicle.v_standard25_mahir_supron_gt_player', kind: 'Car', label: 'Mahir Supron Gt', twins: [] },
    { id: 'Vehicle.v_standard25_mahir_supron_player', kind: 'Car', label: 'Mahir Supron', twins: [] },
    { id: 'Vehicle.v_standard25_thorton_colby_nomad_player', kind: 'Car', label: 'Thorton Colby Nomad', twins: ['Vehicle.v_standard25_thorton_colby_nomad_player_missiles'] },
    { id: 'Vehicle.v_standard25_thorton_colby_pickup_kurtz_player', kind: 'Car', label: 'Thorton Colby Pickup Kurtz', twins: [] },
    { id: 'Vehicle.v_standard25_thorton_colby_pickup_player', kind: 'Car', label: 'Thorton Colby Pickup', twins: ['Vehicle.v_standard25_thorton_colby_pickup_02_player'] },
    { id: 'Vehicle.v_standard25_thorton_merrimac_player', kind: 'Car', label: 'Thorton Merrimac', twins: [] },
    { id: 'Vehicle.v_standard25_villefort_columbus_player', kind: 'Car', label: 'Villefort Columbus', twins: [] },
    { id: 'Vehicle.v_standard2_archer_bandit_player', kind: 'Car', label: 'Archer Bandit', twins: [] },
    { id: 'Vehicle.v_standard2_archer_hella_player', kind: 'Car', label: 'Archer Hella', twins: [] },
    { id: 'Vehicle.v_standard2_archer_quartz_base_player', kind: 'Car', label: 'Archer Quartz Base', twins: [] },
    { id: 'Vehicle.v_standard2_archer_quartz_nomad_player', kind: 'Car', label: 'Archer Quartz Nomad', twins: ['Vehicle.v_standard2_archer_quartz_nomad_player_02'] },
    { id: 'Vehicle.v_standard2_archer_quartz_player', kind: 'Car', label: 'Archer Quartz', twins: [] },
    { id: 'Vehicle.v_standard2_chevalier_thrax_player', kind: 'Car', label: 'Chevalier Thrax', twins: [] },
    { id: 'Vehicle.v_standard2_makigai_maimai_player', kind: 'Car', label: 'Makigai Maimai', twins: [] },
    { id: 'Vehicle.v_standard2_mizutani_hozuki_gt_player', kind: 'Car', label: 'Mizutani Hozuki Gt', twins: [] },
    { id: 'Vehicle.v_standard2_mizutani_hozuki_player', kind: 'Car', label: 'Mizutani Hozuki', twins: [] },
    { id: 'Vehicle.v_standard2_thorton_colby_gt_player', kind: 'Car', label: 'Thorton Colby Gt', twins: [] },
    { id: 'Vehicle.v_standard2_thorton_colby_player', kind: 'Car', label: 'Thorton Colby', twins: [] },
    { id: 'Vehicle.v_standard2_thorton_galena_bobas_player', kind: 'Car', label: 'Thorton Galena Bobas', twins: [] },
    { id: 'Vehicle.v_standard2_thorton_galena_gt_player', kind: 'Car', label: 'Thorton Galena Gt', twins: [] },
    { id: 'Vehicle.v_standard2_thorton_galena_nomad_player', kind: 'Car', label: 'Thorton Galena Nomad', twins: ['Vehicle.v_standard2_thorton_galena_nomad_player_missiles'] },
    { id: 'Vehicle.v_standard2_thorton_galena_player', kind: 'Car', label: 'Thorton Galena', twins: [] },
    { id: 'Vehicle.v_standard2_villefort_cortes_player', kind: 'Car', label: 'Villefort Cortes', twins: ['Vehicle.v_standard2_villefort_cortes_delamain_player', 'Vehicle.v_delamain_taxi'] },
    { id: 'Vehicle.v_standard3_chevalier_emperor_player', kind: 'Car', label: 'Chevalier Emperor', twins: [] },
    { id: 'Vehicle.v_standard3_mahir_supron_kurtz_player', kind: 'Car', label: 'Mahir Supron Kurtz', twins: [] },
    { id: 'Vehicle.v_standard3_makigai_tanishi_player', kind: 'Car', label: 'Makigai Tanishi', twins: [] },
    { id: 'Vehicle.v_standard3_makigai_tanishi_player_mr_hands', kind: 'Car', label: 'Makigai Tanishi Player Mr Hands', twins: [] },
    { id: 'Vehicle.v_standard3_militech_hellhound_player', kind: 'Car', label: 'Militech Hellhound', twins: [] },
    { id: 'Vehicle.v_standard3_thorton_mackinaw_02_player', kind: 'Car', label: 'Thorton Mackinaw 02', twins: ['Vehicle.v_standard3_thorton_mackinaw_ncu_player'] },
    { id: 'Vehicle.v_standard3_thorton_mackinaw_player', kind: 'Car', label: 'Thorton Mackinaw', twins: [] },
    { id: 'Vehicle.v_utility4_chevalier_legatus_player', kind: 'Car', label: 'Chevalier Legatus', twins: [] },
    { id: 'Vehicle.v_utility4_thorton_mackinaw_bmf_player', kind: 'Car', label: 'Thorton Mackinaw Bmf', twins: [] },
    { id: 'Vehicle.v_sportbike1_yaiba_kusanagi_player', kind: 'Bike', label: 'Sportbike1 Yaiba Kusanagi', twins: ['Vehicle.v_sportbike1_yaiba_muramasa_naked', 'Vehicle.v_sportbike1_yaiba_muramasa_regular', 'Vehicle.v_sportbike1_yaiba_muramasa_naked_as', 'Vehicle.v_sportbike1_yaiba_muramasa_naked_nr', 'Vehicle.v_sportbike1_yaiba_muramasa_naked_ns', 'Vehicle.v_sportbike1_yaiba_muramasa_regular_as', 'Vehicle.v_sportbike1_yaiba_muramasa_regular_nr', 'Vehicle.v_sportbike1_yaiba_muramasa_regular_ns', 'Vehicle.v_sportbike1_yaiba_muramasa_naked_as_nr', 'Vehicle.v_sportbike1_yaiba_muramasa_naked_as_ns', 'Vehicle.v_sportbike1_yaiba_muramasa_naked_ns_nr', 'Vehicle.v_sportbike1_yaiba_muramasa_regular_as_nr', 'Vehicle.v_sportbike1_yaiba_muramasa_regular_as_ns', 'Vehicle.v_sportbike1_yaiba_muramasa_regular_ns_nr', 'Vehicle.v_sportbike1_yaiba_muramasa_naked_as_ns_nr', 'Vehicle.v_sportbike1_yaiba_muramasa_regular_as_ns_nr'] },
    { id: 'Vehicle.v_sportbike1_yaiba_kusanagi_player_02', kind: 'Bike', label: 'Sportbike1 Yaiba Kusanagi 02', twins: [] },
    { id: 'Vehicle.v_sportbike1_yaiba_kusanagi_tyger_player', kind: 'Bike', label: 'Sportbike1 Yaiba Kusanagi Tyger', twins: ['Vehicle.v_sportbike1_yaiba_kusanagi_player_03'] },
    { id: 'Vehicle.v_sportbike2_arch_jackie_tuned_player', kind: 'Bike', label: 'Sportbike2 Arch Jackie Tuned', twins: [] },
    { id: 'Vehicle.v_sportbike2_arch_player', kind: 'Bike', label: 'Sportbike2 Arch', twins: ['Vehicle.v_sportbike2_arch_linas_player', 'Vehicle.v_sportbike2_arch_tyger_player', 'Vehicle.v_sportbike2_arch_jackie_player', 'Vehicle.v_sportbike2_arch_player_03'] },
    { id: 'Vehicle.v_sportbike2_arch_player_02', kind: 'Bike', label: 'Sportbike2 Arch 02', twins: [] },
    { id: 'Vehicle.v_sportbike3_brennan_apollo_player', kind: 'Bike', label: 'Sportbike3 Brennan Apollo', twins: ['Vehicle.v_sportbike3_brennan_apollo_nomad_player'] },
    { id: 'Vehicle.v_sportbike3_brennan_apollo_player_02', kind: 'Bike', label: 'Sportbike3 Brennan Apollo 02', twins: [] }
  ];
  const carList = (design) => String(design.carList || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  const carMakers = (design) => String(design.carMakers || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  const carsOnly = (design) => design.cars === 'only';

  // A D.O.P.E. lamp in the preview: 0 off, 1 lit, 2 flashing.
  // -1 for a lamp the car does not have (optional lamps only).
  function lampOf(state, key) {
    const v = Math.max(-1, Math.min(2, Math.round(num((state.lamps || {})[key], 0))));
    return v < 0 && !(ctLamp(key) || {}).optional ? 0 : v;
  }

  // True while a lit light also blinks: the blink effect, or a flashing D.O.P.E. lamp shown as D.O.P.E. gives it.
  function lightBlinks(design, el, state) {
    const l = el.light;
    if (!l || !l.when || !lightOn(design, el, state)) return false;
    if (l.effect === 'blink' || l.effect === 'blinkSteady') return true;
    return l.when === 'ct' && lampOf(state, l.lamp) === 2 && (l.effect === 'show' || l.effect === 'color' || !l.effect);
  }

  function lightOn(design, el, state) {
    const l = el.light;
    if (!l || !l.when) return null;
    switch (l.when) {
      case 'ct': return lampOf(state, l.lamp) >= 1;
      case 'flag': return !!(state.flags || {})[l.flag];
      case 'rpmAbove': return num(state.rpm) >= rpmMax(design, state) * num(l.threshold, 0.9);
      case 'speedAbove': return displaySpeed(design, state) >= num(l.threshold, 100);
      case 'fuelBelow': return num(state.fuel, 1) <= num(l.threshold, 0.15);
      default: return null;
    }
  }

  function litCount(el, fraction) {
    const n = Math.max(1, Math.round(num(el.segments, 1)));
    return Math.max(0, Math.min(n, Math.round(clamp01(fraction) * n)));
  }

  function redFromIndex(el) {
    const n = Math.max(1, Math.round(num(el.segments, 1)));
    return Math.round(n * clamp01(num(el.redFrom, 1)));
  }

  // ------------------------------------------------------------- formatting

  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
  }
  function clamp01(v) { return Math.max(0, Math.min(1, num(v))); }

  function f(v) {
    let n = Math.round(num(v) * 1000) / 1000;
    if (Object.is(n, -0)) n = 0;
    const s = String(n);
    return /[.e]/.test(s) ? s : s + '.0';
  }

  function int(v) { return String(Math.round(num(v))); }

  function str(s) {
    return '"' + String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')
      .replace(/\r?\n/g, '\\n') + '"';
  }

  function cname(s) {
    return 'n' + str(s);
  }

  function resref(path) {
    const p = String(path || '').trim().replace(/\//g, '\\').replace(/\\+/g, '\\');
    return 'r"' + p.replace(/\\/g, '\\\\').replace(/"/g, '') + '"';
  }

  function rgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    const v = m ? parseInt(m[1], 16) : 0xffffff;
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }

  function color(hex) {
    const [r, g, b] = rgb(hex);
    return 'new HDRColor(' + f(r / 255) + ', ' + f(g / 255) + ', ' + f(b / 255) + ', 1.0)';
  }

  function ident(s, fallback) {
    let out = String(s || '').replace(/[^A-Za-z0-9_]+/g, ' ').trim()
      .split(/\s+/).filter(Boolean)
      .map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join('');
    if (!out) out = fallback || 'Dash';
    if (/^[0-9]/.test(out)) out = '_' + out;
    return out;
  }

  function pascal(s, fallback) {
    const id = ident(s, fallback);
    return id[0] === '_' ? id : id[0].toUpperCase() + id.slice(1);
  }

  // ---------------------------------------------------------------- checks

  // ---- the speedometer from the car (D.O.P.E. 0.5.102): with speedFromCar the full-scale speed is the car's top speed as the
  // speedometer shows it, a tenth over, rounded up to a whole step, with no more number steps than the design has. Arcs with
  // speedMarks follow the speed numbers: that many marks to each number's share, on the numbers or between them. The game does the
  // same in Dashboards.reds (SpeedScale, BuildSegments); here the test drive's car top speed stands in for the car.
  const SPEED_STEPS = [10, 20, 30, 40, 50, 60, 80, 100, 150, 200];
  function designIntervals(design) {
    const max = Math.max(1, num(design.speedMax, 260));
    const nums = (design.elements || []).find((e) => e.type === 'numbers' && e.source === 'speed');
    return nums ? Math.max(1, Math.round(max / Math.max(0.1, num(nums.step, 20)))) : 8;
  }
  function carSpeedScale(design, topShown) {
    const shown = num(topShown) * 1.1;
    if (!(shown > 0)) return null;
    const most = designIntervals(design);
    let step = SPEED_STEPS[SPEED_STEPS.length - 1];
    for (const s of SPEED_STEPS) {
      if (Math.max(1, Math.ceil(shown / s - 0.0001)) <= most) { step = s; break; }
    }
    const intervals = Math.max(2, Math.ceil(shown / step - 0.0001));
    return { max: step * intervals, step: step, intervals: intervals };
  }
  function speedMarksArc(el, intervals) {
    const n0 = Math.max(1, Math.round(num(el.segments, 1)));
    const r = num(el.r, 100), start = num(el.start, 135), sweep = num(el.sweep, 270);
    const pitch0 = sweep / n0;
    const width = Math.max(0.5, Math.abs(pitch0) * DEG * r - num(el.gap, 0));
    const between = el.speedMarksAt === 'between';
    const dialStart = between ? start : start + pitch0 / 2, dialSweep = between ? sweep : sweep - pitch0;
    const shares = Math.max(1, intervals * Math.round(num(el.speedMarks, 0)));
    const pitch = dialSweep / shares;
    const n = between ? shares : shares + 1;
    return Object.assign({}, el, { segments: n, start: between ? dialStart : dialStart - pitch / 2, sweep: pitch * n,
      gap: Math.max(0, Math.abs(pitch) * DEG * r - width), minorEvery: between ? 0 : Math.round(num(el.speedMarks, 0)) });
  }
  // 0.1.23: rpmMarks follow the rpm numbers: a mark every 1000 / rpmMarks rpm on the arc's own dial (0 at its start, full scale at
  // start + sweep, as the rpm numbers are laid), each as wide as designed; between the numbers, halfway between those. D.O.P.E. does
  // the same in Dashboards.reds (BuildSegments, 0.5.309) and lays them again when the car's rev range changes.
  function rpmMarksArc(el, max) {
    const marks = Math.round(num(el.rpmMarks, 0));
    if (!(marks > 0) || !(max > 0)) return el;
    const n0 = Math.max(1, Math.round(num(el.segments, 1)));
    const r = num(el.r, 100), start = num(el.start, 135), sweep = num(el.sweep, 270);
    const width = Math.max(0.5, Math.abs(sweep / n0) * DEG * r - num(el.gap, 0));
    const unit = 1000 / marks;
    const count = Math.max(1, Math.floor(max / unit + 0.0001));
    const between = el.speedMarksAt === 'between';
    const pitch = sweep * unit / max;
    const n = between ? count : count + 1;
    return Object.assign({}, el, { segments: n, start: between ? start : start - pitch / 2, sweep: pitch * n,
      gap: Math.max(0, Math.abs(pitch) * DEG * r - width), minorEvery: between ? 0 : marks });
  }
  // 0.1.25: the ticks between the numbers (marks not on a number, on an arc whose marks follow the numbers): their own colour, length
  // and width (0: as the main marks). D.O.P.E. 0.5.310 draws them the same.
  function isMinorMark(el, i) {
    const every = Math.round(num(el.minorEvery, 0));
    return every > 1 && i % every !== 0;
  }
  // The design as the game draws it: speed marks for the car's top speed (speedView) and rpm marks for its rev range.
  function dialView(design, topShown, rpmMaxNow) {
    let v = speedView(design, topShown);
    if (v === design) {
      // as designed: an arc with speed marks keeps its own segments, every speedMarks-th on a number
      v = Object.assign({}, design, { elements: (design.elements || []).map((e) => (e.type === 'arc' && num(e.speedMarks, 0) > 0
        ? Object.assign({}, e, { minorEvery: e.speedMarksAt === 'between' ? 0 : Math.round(num(e.speedMarks, 0)) }) : e)) });
    }
    const max = num(rpmMaxNow, num(design.rpmMax, 8000));
    if (!(v.elements || []).some((e) => e.type === 'arc' && num(e.rpmMarks, 0) > 0 && !(num(e.speedMarks, 0) > 0))) return v;
    return Object.assign({}, v, { elements: v.elements.map((e) => (e.type === 'arc' && num(e.rpmMarks, 0) > 0 && !(num(e.speedMarks, 0) > 0)
      ? rpmMarksArc(e, max) : e)) });
  }
  // The design as the game draws it for a car whose top speed shows as topShown (none: as designed).
  function speedView(design, topShown) {
    if (!design.speedFromCar) return design;
    const scale = carSpeedScale(design, topShown);
    if (!scale) return design;
    return Object.assign({}, design, { speedMax: scale.max, elements: (design.elements || []).map((e) => {
      if (e.type === 'numbers' && e.source === 'speed') return Object.assign({}, e, { step: scale.step });
      if (e.type === 'arc' && num(e.speedMarks, 0) > 0) return speedMarksArc(e, scale.intervals);
      return e;
    }) });
  }

  function check(design) {
    const problems = [];
    const els = design.elements || [];
    if (els.some((e) => e.type === 'arc' && num(e.rpmMarks, 0) > 0)) {
      problems.push('Marks that follow the rpm numbers work with "Save to D.O.P.E." and D.O.P.E. 0.5.309 or later. The redscript export keeps the marks as designed.');
    }
    if (design.speedFromCar || els.some((e) => e.type === 'arc' && num(e.speedMarks, 0) > 0)) {
      problems.push('The speed scale from each car and marks that follow the speed numbers work with "Save to D.O.P.E." and D.O.P.E. 0.5.102 or later. The redscript export keeps the full-scale speed and the marks as designed.');
    }
    const roles = paletteOf(design);
    const roleNames = roles.map((r) => String(r.name || '').trim());
    roles.forEach((r, i) => {
      if (!roleNames[i]) problems.push('Colour ' + (i + 1) + ' of the palette has no name; the Mod Settings menu shows it by its name.');
      else if (roleNames.indexOf(roleNames[i]) !== i) problems.push('Two colours of the palette are called "' + roleNames[i] + '".');
    });
    if (carsOnly(design) && !carList(design).length && !carMakers(design).length && !CAR_CLASSES.some(([k]) => design[k])) {
      problems.push('The dashboard is for "only these cars" but none is chosen, so it shows on no car.');
    }
    carList(design).forEach((id) => {
      if (!/^Vehicle\.[A-Za-z0-9_]+$/.test(id)) problems.push('"' + id + '" is not a vehicle record name (Vehicle.v_...).');
    });
    const gone = (v) => isRole(v) && !roleOf(design, v);
    if (gone(design.offColor)) problems.push('The unlit colour is a colour no longer in the palette, so it is white.');
    els.forEach((el) => {
      const label = '"' + (el.name || el.type) + '"';
      if (COLOR_KEYS.some((k) => gone(el[k])) || (el.light && gone(el.light.onColor))) {
        problems.push(label + ' uses a colour no longer in the palette, so that colour is white.');
      }
    });
    els.forEach((el) => {
      const label = '"' + (el.name || el.type) + '"';
      if (el.type === 'image' && !String(el.atlas || '').trim()) {
        problems.push(label + ' has no atlas path, so it exports as a plain box.');
      }
      if (el.type === 'image' && String(el.atlas || '').trim() && !String(el.part || '').trim()) {
        problems.push(label + ' has an atlas but no part name.');
      }
      if ((el.type === 'arc' || el.type === 'bar' || el.type === 'needle')
        && el.source === 'value' && !String(el.valueName || '').trim()) {
        problems.push(label + ' follows a custom value but the value has no name.');
      }
      if (el.light && el.light.when === 'flag' && !String(el.light.flag || '').trim()) {
        problems.push(label + ' lights up on a flag but the flag has no name.');
      }
      if (el.light && el.light.when === 'flag' && String(el.light.flag || '').trim()
        && !/^[A-Za-z0-9_]+$/.test(String(el.light.flag).trim())) {
        problems.push(label + '\'s flag name has spaces or symbols. A flag is a short name such as lowBeam, not code.');
      }
      if (hasRange(el) && clamp01(num(el.rangeTo, 1)) <= clamp01(num(el.rangeFrom, 0))) {
        problems.push(label + ' is full before it starts lighting. Set "Full at" above "Starts at".');
      }
      if (el.light && el.light.when === 'ct' && !ctLamp(el.light.lamp)) {
        problems.push(label + ' lights up on a D.O.P.E. light, but none is picked.');
      }
      if (el.light && el.light.when === 'ct' && design.hook !== 'carTuning') {
        problems.push(label + ' follows a D.O.P.E. light, but the dashboard is not fed from D.O.P.E., so it never lights.');
      }
      if (el.type === 'image' && ctIconFor(el.atlas) && String(el.part || '').trim() !== ctIconFor(el.atlas).part) {
        problems.push(label + ' uses D.O.P.E.\'s ' + ctIconFor(el.atlas).label.toLowerCase() + ' icon; its part is '
          + ctIconFor(el.atlas).part + '.');
      }
      if (el.type === 'numbers' && el.source === 'labels' && !dialLabels(el).length) {
        problems.push(label + ' has no labels. List them with commas, such as E, 1/2, F.');
      }
      if (el.type === 'numbers' && dialCount(design, el) > DIAL_MAX) {
        problems.push(label + ' would show ' + dialCount(design, el) + ' numbers; only the first ' + DIAL_MAX
          + ' are drawn. Raise "Every".');
      }
      if (el.type === 'text' && (el.content === 'odometer' || el.content === 'trip') && design.hook !== 'carTuning'
        && design.hook !== 'none') {
        problems.push(label + ' shows a distance, but only D.O.P.E. (or your own code, with SetDistance) sends one, so it shows ---.');
      }
      if (el.type === 'text' && el.content === 'driveMode' && design.hook !== 'carTuning' && design.hook !== 'none') {
        problems.push(label + ' shows the drive mode, but only D.O.P.E. (or your own code, with SetDriveMode) sends one, so it stays on its Comfort words.');
      }
      if (el.type === 'tyres') {
        problems.push(label + ' is a tire group, which only D.O.P.E.\'s dashboard files draw ("Save to D.O.P.E.", D.O.P.E. 0.5.89 or later). The redscript export leaves it out.');
      }
      if (el.type === 'text' && el.locKey && !/^[A-Za-z0-9_.\-]+$/.test(el.locKey)) {
        problems.push(label + ' has a localization key with spaces or symbols.');
      }
    });
    const infoContents = ['transmission', 'radioStation', 'radioSong', 'radioArtist', 'radioTitle', 'clock', 'tractionState', 'hillHoldState', 'launchState', 'launchRpm', 'tyreFL', 'tyreFR', 'tyreRL', 'tyreRR', 'tyreML', 'tyreMR', 'tyreUnit', 'date', 'fuelLeft', 'fuelUnit', 'fuelRange', 'fuelEconomy', 'fuelEconomyUnit', 'launchTime', 'launchBest', 'cruiseSpeed', 'limiterSpeed', 'tcLevel'];
    if (els.some((e) => num(e.page, 0) > 0 || e.action || (e.type === 'text' && infoContents.includes(e.content)))) {
      problems.push('The info screen (pages, toggles, the radio, the clock, MT / AT and the on / off readouts) works with "Save to D.O.P.E." and D.O.P.E. 0.5.18 or later. '
        + 'The redscript export shows every page at once, the toggles do nothing and those readouts stay empty.');
    }
    if (design.hook === 'carTuning' && ident(design.module || '', '') === 'CarTuning') {
      problems.push('The module is CarTuning, which is D.O.P.E.\'s own. Give the dashboard a module of its own, or none.');
    }
    return problems;
  }

  // ---------------------------------------------------------------- export

  function generate(design, opts) {
    opts = opts || {};
    const C = pascal(design.className || design.name, 'Dash');
    const mod = design.module ? ident(design.module, '') : '';
    const sysName = (mod ? mod + '.' : '') + C + 'System';
    const W = Math.max(1, num(design.width, 640)), H = Math.max(1, num(design.height, 320));
    // the tire group is drawn by D.O.P.E.'s dashboard files only (0.5.89 or later); this script leaves it out
    const els = (design.elements || []).filter((e) => e && e.type && e.type !== 'tyres');
    const anchor = ANCHORS[design.anchor] ? design.anchor : 'BottomCenter';
    const [ax, ay] = ANCHORS[anchor];
    const metricDefault = design.units !== 'mph';
    const speedMax = Math.max(1, num(design.speedMax, 260));
    const rpmDefault = Math.max(500, num(design.rpmMax, 8000));
    const hookMode = design.hook === 'none' ? 'none' : (design.hook === 'carTuning' ? 'carTuning' : 'stock');
    const hook = hookMode !== 'none';
    const ct = hookMode === 'carTuning';
    const dark = ct && design.darkWithoutPower !== false;
    // without power: unlit (dimmed, every light off) unless the design hides it
    const unlit = dark && design.powerOff !== 'hidden';
    const unlitOpacity = Math.max(0.05, Math.min(1, num(design.unlitOpacity, 0.25)));
    const lampsUsed = [...new Set(els.filter((e) => e.light && e.light.when === 'ct'
      && ctLamp(e.light.lamp)).map((e) => e.light.lamp))];
    const usesLoc = els.some((e) => e.type === 'text' && (e.locKey || e.locKeyMetric || e.locKeyImperial));

    // Field names for the elements the script has to reach again after building.
    const used = new Set();
    const field = (el, suffix) => {
      const base = 'm_' + ident(el.name, el.type + el.id);
      let nameOut = base + (suffix || '');
      let i = 2;
      while (used.has(nameOut)) { nameOut = base + i + (suffix || ''); i++; }
      used.add(nameOut);
      return nameOut;
    };

    const live = [];   // { el, field, kind, flashField }
    els.forEach((el) => {
      const isGauge = el.type === 'arc' || el.type === 'bar';
      const boundGauge = isGauge && el.source && el.source !== 'static';
      const boundNeedle = el.type === 'needle';
      const boundText = el.type === 'text' && el.content && el.content !== 'static';
      const boundNumbers = el.type === 'numbers';
      const lit = el.light && el.light.when;
      if (boundGauge || boundNeedle || boundText || boundNumbers || lit) {
        const entry = { el: el, field: field(el) };
        if (lit && el.light.effect === 'flash') entry.flashField = field(el, 'Flash');
        live.push(entry);
      }
    });
    const liveOf = (el) => live.find((l) => l.el === el);
    // a part's colour before its light: a drive mode readout's follows the mode
    const isModeText = (el) => el.type === 'text' && el.content === 'driveMode';
    // a colour in the script: a literal, or the dashboard's palette entry for a role (changeable in the game)
    const roles = paletteOf(design);
    const roleIndex = (v) => roles.findIndex((r) => '@' + r.id === v);
    // the red zones and RPM lights follow the car's redline, the dial rounded up to a thousand
    const carRedline = design.rpmRedline === 'car';
    const carTexts = els.some((e) => e.type === 'text' && (e.content === 'carName' || e.content === 'carRecord'));
    const col = (v) => (isRole(v) ? (roleIndex(v) >= 0 ? 'this.Col(' + roleIndex(v) + ')' : color('#ffffff')) : color(v));
    const baseColor = (el) => isModeText(el)
      ? '(this.m_driveMode == 3 ? ' + col(modeColorOf(el, 3)) + ' : (this.m_driveMode == 2 ? ' + col(modeColorOf(el, 2))
        + ' : (this.m_driveMode == 0 ? ' + col(modeColorOf(el, 0)) + ' : ' + col(modeColorOf(el, 1)) + ')))'
      : col(el.color);
    // whether a light tints the part (its unlit look, or "Change colour"), so the light sets its colour
    const lightTints = (el) => !!(el.light && el.light.when) && (lightOffLook(design, el) === 'unlit' || el.light.effect === 'color');

    const L = [];
    const out = (s) => L.push(s);

    const stamp = opts.date || new Date().toISOString().slice(0, 10);
    out('// ' + C + '.reds: generated by Redline Ink on ' + stamp + ' from the design ' + str(design.name || C) + '.');
    out('// Drawn at ' + int(W) + ' x ' + int(H) + '. Change the design and export again rather than editing this file.');
    out('//');
    out('// Needs ' + (ct ? 'D.O.P.E. and Codeware' : 'nothing beyond redscript') + (usesLoc
      ? '. Localization keys resolve through your mod\'s Codeware localization when it is installed;' : '.'));
    if (usesLoc) out('// without it the English text from the design is shown.');
    out('//');
    out('// Reach the dashboard from your own scripts:');
    out('//   let dash: ref<' + C + '> = ' + C + 'System.Get(GetGameInstance()).Dash();');
    out('//   dash.SetFuel(0.42);                // 0..1');
    out('//   dash.SetFlag(n"traction", true);   // lights tied to a flag');
    out('//   dash.SetValue(n"boost", 0.6);      // gauges tied to a custom value');
    if (ct) {
      out('// Fed by D.O.P.E. (needs D.O.P.E. and Codeware): speed, RPM and gear from the car, fuel and lights from');
      out('// D.O.P.E.\'s dashboard feed, on every update while V drives (see the hook-up at the end). It shows in a');
      out('// window of its own on the game\'s HUD layer and goes as V gets out. Without D.O.P.E. or Codeware the');
      out('// hook-up is left out when the scripts compile, so a dashboard left behind does nothing and breaks nothing.');
    } else if (hook) {
      out('// Speed, RPM and gear come from the stock car HUD automatically (see the hook-up at the end).');
    } else {
      out('// Attach it with dash.Attach(parentWidget) and feed it with SetSpeed, SetRpm and SetGear.');
    }
    if (mod) { out(''); out('module ' + mod); }
    if (ct && mod !== 'CarTuning') { out(''); out(CT_GUARD); out('import CarTuning.*'); }

    // ---- segments class
    out('');
    out('// Lights a run of segments (an arc or a bar) up to a fraction of full scale.');
    out('public class ' + C + 'Segments extends IScriptable {');
    out('  public let m_parts: array<wref<inkRectangle>>;');
    out('  public let m_on: HDRColor;');
    out('  public let m_off: HDRColor;');
    out('  public let m_redOn: HDRColor;');
    out('  public let m_redOff: HDRColor;');
    out('  public let m_redFrom: Int32;');
    out('  // the container the segments are drawn in, which a light shows, hides, blinks or fades');
    out('  public let m_group: wref<inkCanvas>;');
    out('  private let m_lit: Int32;');
    out('  private let m_painted: Bool;');
    out('  private let m_fraction: Float;');
    out('  private let m_lightOn: Bool;');
    out('');
    out('  // The first red segment, moved on the road to the car\'s redline; painted again on the next refresh.');
    out('  public func SetRedFrom(index: Int32) -> Void {');
    out('    if index != this.m_redFrom {');
    out('      this.m_redFrom = index;');
    out('      this.m_painted = false;');
    out('    };');
    out('  }');
    out('  private let m_lightColor: HDRColor;');
    out('');
    out('  public func Add(part: ref<inkRectangle>) -> Void {');
    out('    ArrayPush(this.m_parts, part);');
    out('  }');
    out('');
    out('  // Only segments whose state changes are recoloured.');
    out('  public func SetFraction(fraction: Float) -> Void {');
    out('    this.m_fraction = fraction;');
    out('    let count: Int32 = ArraySize(this.m_parts);');
    out('    let lit: Int32 = Clamp(RoundF(ClampF(fraction, 0.0, 1.0) * Cast<Float>(count)), 0, count);');
    out('    if this.m_painted && lit == this.m_lit {');
    out('      return;');
    out('    };');
    out('    let from: Int32 = this.m_painted ? Min(lit, this.m_lit) : 0;');
    out('    let to: Int32 = this.m_painted ? Max(lit, this.m_lit) : count;');
    out('    let i: Int32 = from;');
    out('    while i < to {');
    out('      if i < lit && this.m_lightOn {');
    out('        this.m_parts[i].SetTintColor(this.m_lightColor);');
    out('      } else if i >= this.m_redFrom {');
    out('        this.m_parts[i].SetTintColor(i < lit ? this.m_redOn : this.m_redOff);');
    out('      } else {');
    out('        this.m_parts[i].SetTintColor(i < lit ? this.m_on : this.m_off);');
    out('      };');
    out('      i += 1;');
    out('    };');
    out('    this.m_lit = lit;');
    out('    this.m_painted = true;');
    out('  }');
    out('');
    out('  // A light changing the colour of the lit segments.');
    out('  public func SetLight(on: Bool, color: HDRColor) -> Void {');
    out('    if Equals(on, this.m_lightOn) {');
    out('      return;');
    out('    };');
    out('    this.m_lightOn = on;');
    out('    this.m_lightColor = color;');
    out('    this.m_painted = false;');
    out('    this.SetFraction(this.m_fraction);');
    out('  }');
    out('}');

    // ---- numbers class
    if (els.some((e) => e.type === 'numbers')) {
      out('');
      out('// Numbers around a dial, each at its share of full scale on the circle: upright, or turned along it and');
      out('// flipped on its lower half so none reads upside down.');
      out('public class ' + C + 'Numbers extends IScriptable {');
      out('  // the container the numbers are drawn in, which a light shows, hides, blinks or fades');
      out('  public let m_group: wref<inkCanvas>;');
      out('  public let m_cx: Float;');
      out('  public let m_cy: Float;');
      out('  public let m_r: Float;');
      out('  public let m_start: Float;');
      out('  public let m_sweep: Float;');
      out('  public let m_along: Bool;');
      out('  public let m_font: String;');
      out('  public let m_style: CName;');
      out('  public let m_size: Int32;');
      out('  public let m_w: Float;');
      out('  public let m_h: Float;');
      out('  public let m_color: HDRColor;');
      out('  public let m_redColor: HDRColor;');
      out('  public let m_redFrom: Float;');
      out('  public let m_opacity: Float;');
      out('  // the full-scale RPM the numbers were last laid out for (RPM numbers only)');
      out('  public let m_laidFor: Float;');
      out('  private let m_labels: array<wref<inkText>>;');
      out('  private let m_fractions: array<Float>;');
      out('  private let m_lightOn: Bool;');
      out('  private let m_lightColor: HDRColor;');
      out('');
      out('  // Removes every number, to lay them out again.');
      out('  public func Clear() -> Void {');
      out('    if IsDefined(this.m_group) {');
      out('      this.m_group.RemoveAllChildren();');
      out('    };');
      out('    ArrayClear(this.m_labels);');
      out('    ArrayClear(this.m_fractions);');
      out('  }');
      out('');
      out('  // A number at a share of full scale, 0..1.');
      out('  public func Add(value: String, fraction: Float) -> Void {');
      out('    if !IsDefined(this.m_group) {');
      out('      return;');
      out('    };');
      out('    let deg: Float = this.m_start + this.m_sweep * fraction;');
      out('    let label: ref<inkText> = new inkText();');
      out('    label.SetFontFamily(this.m_font);');
      out('    label.SetFontStyle(this.m_style);');
      out('    label.SetFontSize(this.m_size);');
      out('    label.SetLetterCase(textLetterCase.OriginalCase);');
      out('    label.SetAnchor(inkEAnchor.TopLeft);');
      out('    label.SetAnchorPoint(new Vector2(0.5, 0.5));');
      out('    label.SetMargin(new inkMargin(this.m_cx + this.m_r * CosF(Deg2Rad(deg)), this.m_cy + this.m_r * SinF(Deg2Rad(deg)), 0.0, 0.0));');
      out('    label.SetSize(new Vector2(this.m_w, this.m_h));');
      out('    label.SetFitToContent(false);');
      out('    label.SetHorizontalAlignment(textHorizontalAlignment.Center);');
      out('    label.SetVerticalAlignment(textVerticalAlignment.Center);');
      out('    if this.m_along {');
      out('      let turn: Float = deg + 90.0;');
      out('      while turn >= 180.0 {');
      out('        turn -= 360.0;');
      out('      };');
      out('      while turn < -180.0 {');
      out('        turn += 360.0;');
      out('      };');
      out('      if AbsF(turn) > 90.0 {');
      out('        turn += 180.0;');
      out('      };');
      out('      label.SetRotation(turn);');
      out('    };');
      out('    label.SetOpacity(this.m_opacity);');
      out('    label.SetText(value);');
      out('    label.SetInteractive(false);');
      out('    label.Reparent(this.m_group);');
      out('    ArrayPush(this.m_labels, label);');
      out('    ArrayPush(this.m_fractions, fraction);');
      out('    this.Paint(ArraySize(this.m_labels) - 1);');
      out('  }');
      out('');
      out('  // A light changing the colour of the numbers; the red ones stay red.');
      out('  public func SetLight(on: Bool, color: HDRColor) -> Void {');
      out('    if Equals(on, this.m_lightOn) {');
      out('      return;');
      out('    };');
      out('    this.m_lightOn = on;');
      out('    this.m_lightColor = color;');
      out('    let i: Int32 = 0;');
      out('    let count: Int32 = ArraySize(this.m_labels);');
      out('    while i < count {');
      out('      this.Paint(i);');
      out('      i += 1;');
      out('    };');
      out('  }');
      out('');
      out('  private func Paint(i: Int32) -> Void {');
      out('    if this.m_fractions[i] >= this.m_redFrom - 0.0001 {');
      out('      this.m_labels[i].SetTintColor(this.m_redColor);');
      out('    } else {');
      out('      this.m_labels[i].SetTintColor(this.m_lightOn ? this.m_lightColor : this.m_color);');
      out('    };');
      out('  }');
      out('}');
    }

    // ---- dashboard class
    out('');
    out('public class ' + C + ' extends IScriptable {');
    out('  private let m_root: wref<inkCanvas>;');
    out('  private let m_parent: wref<inkCompoundWidget>;');
    out('  private let m_vehicle: wref<VehicleObject>;');
    out('  private let m_ready: Bool;');
    out('  private let m_speed: Float;');
    out('  private let m_rpm: Float;');
    out('  private let m_rpmMax: Float;');
    out('  private let m_redline: Float;');
    out('  private let m_carName: String;');
    out('  private let m_carRecord: String;');
    out('  private let m_gear: Int32;');
    out('  private let m_fuel: Float;');
    out('  private let m_odometer: Float;');
    out('  private let m_trip: Float;');
    out('  private let m_driveMode: Int32;');
    out('  private let m_metric: Bool;');
    out('  private let m_flags: array<CName>;');
    out('  private let m_valueNames: array<CName>;');
    out('  private let m_values: array<Float>;');
    out('  private let m_lampNames: array<CName>;');
    out('  private let m_lampStates: array<Int32>;');
    out('  private let m_sizeFactor: Float;');
    out('  private let m_powered: Bool;');
    if (roles.length) {
      out('  private let m_designed: array<HDRColor>;');
      out('  private let m_palette: array<HDRColor>;');
    }
    live.forEach((l) => {
      const el = l.el;
      let type = 'wref<inkRectangle>';
      if (el.type === 'arc' || el.type === 'bar') type = 'ref<' + C + 'Segments>';
      else if (el.type === 'numbers') type = 'ref<' + C + 'Numbers>';
      else if (el.type === 'text') type = 'wref<inkText>';
      else if (el.type === 'image') type = String(el.atlas || '').trim() ? 'wref<inkImage>' : 'wref<inkRectangle>';
      out('  private let ' + l.field + ': ' + type + ';' + '  // ' + (el.name || el.type));
      if (l.flashField) out('  private let ' + l.flashField + ': ref<inkAnimProxy>;');
    });

    // defaults
    out('');
    out('  private func Defaults() -> Void {');
    out('    if this.m_ready {');
    out('      return;');
    out('    };');
    out('    this.m_ready = true;');
    out('    this.m_rpmMax = ' + f(rpmDefault) + ';');
    out('    this.m_fuel = 1.0;');
    out('    this.m_odometer = -1.0;');
    out('    this.m_trip = -1.0;');
    out('    this.m_gear = 1;');
    out('    this.m_metric = ' + (metricDefault ? 'true' : 'false') + ';');
    out('    this.m_powered = true;');
    roles.forEach((r) => out('    ArrayPush(this.m_designed, ' + color(resolveColor(design, '@' + r.id)) + ');'));
    if (roles.length) out('    this.m_palette = this.m_designed;');
    out('  }');

    // attach / detach
    out('');
    out('  public func IsAttachedTo(parent: ref<inkCompoundWidget>) -> Bool {');
    out('    return IsDefined(this.m_root) && IsDefined(this.m_parent) && this.m_parent == parent;');
    out('  }');
    out('');
    out('  // Builds the dashboard inside parent. Does nothing if it is already there.');
    out('  public func Attach(parent: ref<inkCompoundWidget>) -> Void {');
    out('    if !IsDefined(parent) || this.IsAttachedTo(parent) {');
    out('      return;');
    out('    };');
    out('    this.Defaults();');
    out('    this.Detach();');
    out('    let root: ref<inkCanvas> = new inkCanvas();');
    out('    root.SetName(' + cname(C) + ');');
    out('    root.SetAnchor(inkEAnchor.' + anchor + ');');
    out('    root.SetAnchorPoint(new Vector2(' + f(ax) + ', ' + f(ay) + '));');
    out('    root.SetSize(new Vector2(' + f(W) + ', ' + f(H) + '));');
    out('    root.SetTranslation(new Vector2(' + f(design.offsetX) + ', ' + f(design.offsetY) + '));');
    const sc = num(design.scale, 1) || 1;
    out('    // scaled from the anchored corner, so a larger dashboard grows away from the screen\'s edge');
    out('    root.SetRenderTransformPivot(new Vector2(' + f(ax) + ', ' + f(ay) + '));');
    out('    let size: Float = ' + f(sc) + ' * (this.m_sizeFactor > 0.0 ? this.m_sizeFactor : 1.0);');
    out('    root.SetScale(new Vector2(size, size));');
    out('    root.SetInteractive(false);');
    out('    root.Reparent(parent);');
    out('    this.m_root = root;');
    out('    this.m_parent = parent;');
    out('    this.Build(root);');
    out('    this.RefreshAll();');
    out('    this.ShowPower();');
    out('  }');
    out('');
    out('  public func Detach() -> Void {');
    out('    if IsDefined(this.m_root) && IsDefined(this.m_parent) {');
    out('      this.m_parent.RemoveChild(this.m_root);');
    out('    };');
    out('    this.m_root = null;');
    out('    this.m_parent = null;');
    out('  }');
    out('');
    out('  public func DetachFrom(parent: ref<inkCompoundWidget>) -> Void {');
    out('    if this.IsAttachedTo(parent) {');
    out('      this.Detach();');
    out('    };');
    out('  }');
    if (roles.length) {
      out('');
      out('  // ---- the palette: the design\'s named colours (' + roles.map((r) => r.name || r.id).join(', ') + '), which the parts');
      out('  // are built with (Col). SetPalette changes them and builds the dashboard again if it is on screen.');
      out('  public func PaletteSize() -> Int32 {');
      out('    return ' + roles.length + ';');
      out('  }');
      out('');
      out('  public func Col(i: Int32) -> HDRColor {');
      out('    this.Defaults();');
      out('    if i >= 0 && i < ArraySize(this.m_palette) {');
      out('      return this.m_palette[i];');
      out('    };');
      out('    return new HDRColor(1.0, 1.0, 1.0, 1.0);');
      out('  }');
      out('');
      out('  public func DesignedColour(i: Int32) -> HDRColor {');
      out('    this.Defaults();');
      out('    if i >= 0 && i < ArraySize(this.m_designed) {');
      out('      return this.m_designed[i];');
      out('    };');
      out('    return new HDRColor(1.0, 1.0, 1.0, 1.0);');
      out('  }');
      out('');
      out('  public func SetPaletteColour(i: Int32, colour: HDRColor) -> Void {');
      out('    this.Defaults();');
      out('    if i < 0 || i >= ArraySize(this.m_palette) {');
      out('      return;');
      out('    };');
      out('    this.m_palette[i] = colour;');
      out('    this.Repaint();');
      out('  }');
      out('');
      out('  public func SetPalette(colours: array<HDRColor>) -> Void {');
      out('    this.Defaults();');
      out('    let i: Int32 = 0;');
      out('    while i < ArraySize(this.m_palette) && i < ArraySize(colours) {');
      out('      this.m_palette[i] = colours[i];');
      out('      i += 1;');
      out('    };');
      out('    this.Repaint();');
      out('  }');
      out('');
      out('  // Builds the dashboard again where it is, with the palette as it is now.');
      out('  public func Repaint() -> Void {');
      out('    if !IsDefined(this.m_root) || !IsDefined(this.m_parent) {');
      out('      return;');
      out('    };');
      out('    let parent: ref<inkCompoundWidget> = this.m_parent;');
      out('    this.Detach();');
      out('    this.Attach(parent);');
      out('  }');
    }

    // setters
    out('');
    out('  // Speed as the game reports it, in metres per second; shown in km/h or mph.');
    out('  public func SetSpeed(metersPerSecond: Float) -> Void {');
    out('    this.Defaults();');
    out('    this.m_speed = AbsF(metersPerSecond);');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshSpeed();');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');
    out('');
    out('  public func SetRpm(rpm: Float) -> Void {');
    out('    this.Defaults();');
    out('    this.m_rpm = MaxF(0.0, rpm);');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshRpm();');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');
    out('');
    out('  // The RPM at full scale on RPM gauges.');
    out('  public func SetRpmMax(rpm: Float) -> Void {');
    out('    this.Defaults();');
    out('    if rpm <= 0.0 || rpm == this.m_redline {');
    out('      return;');
    out('    };');
    out('    this.m_redline = rpm;');
    if (carRedline) {
      out('    // the dial up to the next whole thousand, the red zones from the car\'s own redline');
      out('    this.m_rpmMax = Cast<Float>(CeilF(rpm / 1000.0 - 0.0001)) * 1000.0;');
      live.filter((l) => (l.el.type === 'arc' || l.el.type === 'bar') && l.el.source === 'rpm' && clamp01(num(l.el.redFrom, 1)) < 1)
        .forEach((l) => {
          const n = Math.max(1, Math.round(num(l.el.segments, 1)));
          out('    if IsDefined(this.' + l.field + ') {');
          out('      this.' + l.field + '.SetRedFrom(Cast<Int32>(FloorF(' + f(n) + ' * this.m_redline / this.m_rpmMax + 0.5)));');
          out('    };');
        });
      live.filter((l) => l.el.type === 'numbers' && l.el.source === 'rpm' && clamp01(num(l.el.redFrom, 1)) < 1).forEach((l) => {
        out('    if IsDefined(this.' + l.field + ') {');
        out('      this.' + l.field + '.m_redFrom = this.m_redline / this.m_rpmMax;');
        out('      this.' + l.field + '.m_laidFor = -1.0;');
        out('    };');
      });
    } else {
      out('    this.m_rpmMax = rpm;');
    }
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshRpm();');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');
    out('');
    out('  public func SetGear(gear: Int32) -> Void {');
    out('    this.Defaults();');
    out('    this.m_gear = gear;');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshGear();');
    out('    };');
    out('  }');
    out('');
    out('  // Fuel left, 0..1.');
    out('  public func SetFuel(fraction: Float) -> Void {');
    out('    this.Defaults();');
    out('    this.m_fuel = ClampF(fraction, 0.0, 1.0);');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshFuel();');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');
    out('');
    out('  // The distance on the car and its trip, in km (below 0: none yet). Shown in km or miles, as the speed.');
    out('  public func SetDistance(odometerKm: Float, tripKm: Float) -> Void {');
    out('    this.Defaults();');
    out('    this.m_odometer = odometerKm;');
    out('    this.m_trip = tripKm;');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshDistance();');
    out('    };');
    out('  }');
    out('');
    out('  // The drive mode: 0 Comfort, 1 Sport, 2 Track.');
    out('  public func SetDriveMode(mode: Int32) -> Void {');
    out('    this.Defaults();');
    out('    this.m_driveMode = mode;');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshMode();');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');
    out('');
    out('  // true shows km/h, false shows mph.');
    out('  public func SetMetric(metric: Bool) -> Void {');
    out('    this.Defaults();');
    out('    this.m_metric = metric;');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshSpeed();');
    out('      this.RefreshUnits();');
    out('      this.RefreshDistance();');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');
    out('');
    out('  // A custom value for gauges and needles set to follow it, 0..1.');
    out('  public func SetValue(name: CName, fraction: Float) -> Void {');
    out('    this.Defaults();');
    out('    let i: Int32 = 0;');
    out('    let count: Int32 = ArraySize(this.m_valueNames);');
    out('    while i < count {');
    out('      if Equals(this.m_valueNames[i], name) {');
    out('        this.m_values[i] = ClampF(fraction, 0.0, 1.0);');
    out('        this.RefreshIfShown();');
    out('        return;');
    out('      };');
    out('      i += 1;');
    out('    };');
    out('    ArrayPush(this.m_valueNames, name);');
    out('    ArrayPush(this.m_values, ClampF(fraction, 0.0, 1.0));');
    out('    this.RefreshIfShown();');
    out('  }');
    out('');
    out('  // A D.O.P.E. lamp for the lights that follow it: 0 off, 1 lit, 2 flashing. Call Tick() after setting them.');
    out('  public func SetLamp(name: CName, state: Int32) -> Void {');
    out('    let i: Int32 = 0;');
    out('    let count: Int32 = ArraySize(this.m_lampNames);');
    out('    while i < count {');
    out('      if Equals(this.m_lampNames[i], name) {');
    out('        this.m_lampStates[i] = state;');
    out('        return;');
    out('      };');
    out('      i += 1;');
    out('    };');
    out('    ArrayPush(this.m_lampNames, name);');
    out('    ArrayPush(this.m_lampStates, state);');
    out('  }');
    out('');
    out('  // Brings the lights up to date; call it on every update so blinking lights blink.');
    out('  public func Tick() -> Void {');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');
    out('');
    out('  // The player\'s size on top of the designed scale (D.O.P.E.\'s "Dashboard size"): 1 is as designed.');
    out('  public func SetSizeFactor(factor: Float) -> Void {');
    out('    if factor <= 0.0 || factor == this.m_sizeFactor {');
    out('      return;');
    out('    };');
    out('    this.m_sizeFactor = factor;');
    out('    if IsDefined(this.m_root) {');
    out('      let size: Float = ' + f(num(design.scale, 1) || 1) + ' * factor;');
    out('      this.m_root.SetScale(new Vector2(size, size));');
    out('    };');
    out('  }');
    out('');
    out(unlit ? '  // The whole dashboard lit, or unlit without the car\'s power: dimmed, with every light off.'
      : '  // The whole dashboard shown, or hidden without the car\'s power.');
    out('  public func SetPowered(on: Bool) -> Void {');
    out('    this.Defaults();');
    out('    let changed: Bool = NotEquals(on, this.m_powered);');
    out('    this.m_powered = on;');
    out('    this.ShowPower();');
    out('    if changed && IsDefined(this.m_root) {');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');
    out('');
    out('  private func ShowPower() -> Void {');
    out('    if !IsDefined(this.m_root) {');
    out('      return;');
    out('    };');
    if (unlit) {
      out('    let opacity: Float = this.m_powered ? 1.0 : ' + f(unlitOpacity) + ';');
      out('    if this.m_root.GetOpacity() != opacity {');
      out('      this.m_root.SetOpacity(opacity);');
      out('    };');
    } else {
      out('    if NotEquals(this.m_root.IsVisible(), this.m_powered) {');
      out('      this.m_root.SetVisible(this.m_powered);');
      out('    };');
    }
    out('  }');
    out('');
    out('  // Turns a named flag on or off for the lights that follow it.');
    out('  public func SetFlag(name: CName, on: Bool) -> Void {');
    out('    this.Defaults();');
    out('    let has: Bool = ArrayContains(this.m_flags, name);');
    out('    if on && !has {');
    out('      ArrayPush(this.m_flags, name);');
    out('    };');
    out('    if !on && has {');
    out('      ArrayRemove(this.m_flags, name);');
    out('    };');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');

    // stock HUD helpers
    out('');
    out('  // Reads the full-scale RPM from the car\'s engine data when the car changes.');
    out('  public func UseVehicle(vehicle: ref<VehicleObject>) -> Void {');
    out('    if !IsDefined(vehicle) || this.m_vehicle == vehicle {');
    out('      return;');
    out('    };');
    out('    this.m_vehicle = vehicle;');
    if (carTexts) {
      out('    this.m_carRecord = TDBID.ToStringDEBUG(vehicle.GetRecordID());');
      out('    let rec: ref<Vehicle_Record> = vehicle.GetRecord();');
      out('    this.m_carName = IsDefined(rec) ? LocKeyToString(rec.DisplayName()) : "";');
      out('    if IsDefined(this.m_root) {');
      out('      this.RefreshCar();');
      out('    };');
    }
    if (design.rpmFromCar !== false) {
      out('    let record = vehicle.GetRecord();');
      out('    if IsDefined(record) && IsDefined(record.VehEngineData()) {');
      out('      let maxRpm: Float = record.VehEngineData().MaxRPM();');
      out('      if maxRpm > 500.0 && maxRpm < 30000.0 {');
      out('        this.SetRpmMax(maxRpm);');
      out('      };');
      out('    };');
    }
    out('  }');
    out('');
    if (carRedline) {
      out('');
      out('  private func RedlineOrMax() -> Float {');
      out('    return this.m_redline > 0.0 ? this.m_redline : this.m_rpmMax;');
      out('  }');
    }
    out('');
    out('  // How much the car is this dashboard\'s: 0 not at all, 1 as the dashboard for every car, 2 by its class or');
    out('  // maker, 3 by name (D.O.P.E.\'s referee shows the highest).');
    out('  public func RuleFor(vehicle: ref<VehicleObject>) -> Int32 {');
    out('    if !IsDefined(vehicle) {');
    out('      return 0;');
    out('    };');
    if (!carsOnly(design)) {
      out('    return 1;');
    } else {
      const names = carList(design), makers = carMakers(design);
      const classes = CAR_CLASSES.filter(([k]) => design[k]);
      if (names.length) {
        out('    let name: String = TDBID.ToStringDEBUG(vehicle.GetRecordID());');
        out('    if ' + names.map((id) => 'Equals(name, ' + str(id) + ')').join(' || ') + ' {');
        out('      return 3;');
        out('    };');
      }
      if (makers.length || classes.length) {
        out('    let record: ref<Vehicle_Record> = vehicle.GetRecord();');
        out('    if !IsDefined(record) {');
        out('      return 0;');
        out('    };');
      }
      if (makers.length) {
        out('    let maker: String = IsDefined(record.Manufacturer()) ? record.Manufacturer().EnumName() : "";');
        out('    if ' + makers.map((m) => 'Equals(maker, ' + str(m) + ')').join(' || ') + ' {');
        out('      return 2;');
        out('    };');
      }
      if (classes.length) {
        out('    let bike: Bool = IsDefined(record.Type()) && Equals(record.Type().Type(), gamedataVehicleType.Bike);');
        const byName = classes.filter(([, , prefix]) => prefix);
        if (byName.length) {
          if (!names.length) out('    let name: String = TDBID.ToStringDEBUG(vehicle.GetRecordID());');
          out('    if !bike && (' + byName.map(([, , prefix]) => 'StrContains(name, ' + str(prefix) + ')').join(' || ') + ') {');
          out('      return 2;');
          out('    };');
        }
        if (classes.some(([k]) => k === 'carsBike')) {
          out('    if bike {');
          out('      return 2;');
          out('    };');
        }
      }
      out('    return 0;');
    }
    out('  }');
    out('');
    out('  // Hides everything else in the parent widget (the stock gauges), keeping only this dashboard.');
    out('  public func HideOthers() -> Void {');
    out('    if !IsDefined(this.m_parent) {');
    out('      return;');
    out('    };');
    out('    let count: Int32 = this.m_parent.GetNumChildren();');
    out('    let i: Int32 = 0;');
    out('    while i < count {');
    out('      let child: ref<inkWidget> = this.m_parent.GetWidgetByIndex(i);');
    out('      if IsDefined(child) && !Equals(child.GetName(), ' + cname(C) + ') && child.GetOpacity() != 0.0 {');
    out('        child.SetOpacity(0.0);');
    out('      };');
    out('      i += 1;');
    out('    };');
    out('  }');

    // value helpers
    out('');
    out('  private func DisplaySpeed() -> Float {');
    out('    return this.m_metric ? this.m_speed * ' + f(MPS_TO_KMH) + ' : this.m_speed * ' + f(MPS_TO_MPH) + ';');
    out('  }');
    out('');
    out('  // A distance in km as the dash shows it, in km or miles as the speed: whole units grouped (48,213), or a trip');
    out('  // to a tenth; --- before there is one.');
    out('  private func DistanceText(km: Float, tenths: Bool) -> String {');
    out('    if km < 0.0 {');
    out('      return "---";');
    out('    };');
    out('    let distance: Float = this.m_metric ? km : km / ' + f(KM_PER_MILE) + ';');
    out('    if tenths {');
    out('      let t: Int32 = FloorF(distance * 10.0);');
    out('      return this.Grouped(t / 10) + "." + IntToString(t % 10);');
    out('    };');
    out('    return this.Grouped(FloorF(distance));');
    out('  }');
    out('');
    out('  private func Grouped(n: Int32) -> String {');
    out('    let rest: Int32 = Max(n, 0);');
    out('    let text: String = "";');
    out('    while rest >= 1000 {');
    out('      let group: Int32 = rest % 1000;');
    out('      let pad: String = group < 10 ? "00" : (group < 100 ? "0" : "");');
    out('      text = "," + pad + IntToString(group) + text;');
    out('      rest = rest / 1000;');
    out('    };');
    out('    return IntToString(rest) + text;');
    out('  }');
    out('');
    out('  private func GetValue(name: CName) -> Float {');
    out('    let i: Int32 = 0;');
    out('    let count: Int32 = ArraySize(this.m_valueNames);');
    out('    while i < count {');
    out('      if Equals(this.m_valueNames[i], name) {');
    out('        return this.m_values[i];');
    out('      };');
    out('      i += 1;');
    out('    };');
    out('    return 0.0;');
    out('  }');
    out('');
    out('  private func HasFlag(name: CName) -> Bool {');
    out('    return ArrayContains(this.m_flags, name);');
    out('  }');
    out('');
    out('  private func Lamp(name: CName) -> Int32 {');
    out('    let i: Int32 = 0;');
    out('    let count: Int32 = ArraySize(this.m_lampNames);');
    out('    while i < count {');
    out('      if Equals(this.m_lampNames[i], name) {');
    out('        return this.m_lampStates[i];');
    out('      };');
    out('      i += 1;');
    out('    };');
    out('    return 0;');
    out('  }');
    out('');
    if (els.some((e) => e.type === 'numbers' && e.source === 'rpm')) {
      out('  // RPM numbers in thousands up to the full-scale RPM, laid out again when it changes (each car has its own).');
      out('  private func RpmNumbers(numbers: ref<' + C + 'Numbers>, step: Int32) -> Void {');
      out('    if !IsDefined(numbers) || numbers.m_laidFor == this.m_rpmMax {');
      out('      return;');
      out('    };');
      out('    numbers.Clear();');
      out('    numbers.m_laidFor = this.m_rpmMax;');
      out('    let k: Int32 = 0;');
      out('    let n: Int32 = 0;');
      out('    while Cast<Float>(k) * 1000.0 <= this.m_rpmMax + 0.5 && n < ' + DIAL_MAX + ' {');
      out('      numbers.Add(IntToString(k), Cast<Float>(k) * 1000.0 / this.m_rpmMax);');
      out('      k += step;');
      out('      n += 1;');
      out('    };');
      out('  }');
      out('');
    }
    out('  // A gauge\'s own range of its source: from starts it lighting, to has it full.');
    out('  private func InRange(fraction: Float, from: Float, to: Float) -> Float {');
    out('    return ClampF((fraction - from) / MaxF(to - from, 0.001), 0.0, 1.0);');
    out('  }');
    out('');
    out('  // A lamp as D.O.P.E. gives it: steady while lit, four flashes a second while flashing.');
    out('  private func LampOn(name: CName) -> Bool {');
    out('    let state: Int32 = this.Lamp(name);');
    out('    return state == 1 || (state == 2 && this.Blink(4.0));');
    out('  }');
    out('');
    out('  // On for the first half of each of rate blinks a second, by the game\'s clock.');
    out('  private func Blink(rate: Float) -> Bool {');
    out('    let now: Float = EngineTime.ToFloat(GameInstance.GetTimeSystem(GetGameInstance()).GetSimTime());');
    out('    return FloorF(now * rate * 2.0) % 2 == 0;');
    out('  }');
    out('');
    if (design.gearMap === 'plain') {
      out('  // -1 is reverse and 0 is neutral.');
      out('  private func GearText(gear: Int32) -> String {');
      out('    if gear < 0 {');
      out('      return "R";');
      out('    };');
      out('    if gear == 0 {');
      out('      return "N";');
      out('    };');
      out('    return IntToString(gear);');
      out('  }');
    } else {
      out('  // As the stock HUD reports gears: 0 is reverse and -1 is neutral.');
      out('  private func GearText(gear: Int32) -> String {');
      out('    if gear == 0 {');
      out('      return "R";');
      out('    };');
      out('    if gear == -1 {');
      out('      return "N";');
      out('    };');
      out('    return IntToString(gear);');
      out('  }');
    }
    out('');
    out('  // Text from your mod\'s localization; the design\'s English text when the key is missing.');
    out('  private func Loc(key: CName, fallback: String) -> String {');
    out('    let text: String = GetLocalizedTextByKey(key);');
    out('    if Equals(text, "") || Equals(text, NameToString(key)) {');
    out('      return fallback;');
    out('    };');
    out('    return text;');
    out('  }');
    out('');
    out('  private func SetLabel(label: wref<inkText>, value: String) -> Void {');
    out('    if IsDefined(label) && NotEquals(label.GetText(), value) {');
    out('      label.SetText(value);');
    out('    };');
    out('  }');

    // widget factories
    out('');
    out('  private func Rect(parent: ref<inkCompoundWidget>, cx: Float, cy: Float, w: Float, h: Float,');
    out('    deg: Float, color: HDRColor, opacity: Float) -> ref<inkRectangle> {');
    out('    let rect: ref<inkRectangle> = new inkRectangle();');
    out('    rect.SetAnchor(inkEAnchor.TopLeft);');
    out('    rect.SetAnchorPoint(new Vector2(0.5, 0.5));');
    out('    rect.SetMargin(new inkMargin(cx, cy, 0.0, 0.0));');
    out('    rect.SetSize(new Vector2(w, h));');
    out('    rect.SetRotation(deg);');
    out('    rect.SetTintColor(color);');
    out('    rect.SetOpacity(opacity);');
    out('    rect.SetInteractive(false);');
    out('    rect.Reparent(parent);');
    out('    return rect;');
    out('  }');
    out('');
    out('  private func Image(parent: ref<inkCompoundWidget>, cx: Float, cy: Float, w: Float, h: Float,');
    out('    deg: Float, color: HDRColor, opacity: Float) -> ref<inkImage> {');
    out('    let image: ref<inkImage> = new inkImage();');
    out('    image.SetAnchor(inkEAnchor.TopLeft);');
    out('    image.SetAnchorPoint(new Vector2(0.5, 0.5));');
    out('    image.SetMargin(new inkMargin(cx, cy, 0.0, 0.0));');
    out('    image.SetSize(new Vector2(w, h));');
    out('    image.SetRotation(deg);');
    out('    image.SetTintColor(color);');
    out('    image.SetOpacity(opacity);');
    out('    image.SetInteractive(false);');
    out('    image.Reparent(parent);');
    out('    return image;');
    out('  }');
    out('');
    out('  // A container the size of the dashboard, for the segments of one arc or bar.');
    out('  private func Group(parent: ref<inkCompoundWidget>) -> ref<inkCanvas> {');
    out('    let group: ref<inkCanvas> = new inkCanvas();');
    out('    group.SetAnchor(inkEAnchor.TopLeft);');
    out('    group.SetSize(new Vector2(' + f(W) + ', ' + f(H) + '));');
    out('    group.SetInteractive(false);');
    out('    group.Reparent(parent);');
    out('    return group;');
    out('  }');
    out('');
    out('  // The needle\'s base is both where it is placed and what it turns around.');
    out('  private func Needle(parent: ref<inkCompoundWidget>, cx: Float, cy: Float, length: Float,');
    out('    thickness: Float, color: HDRColor, opacity: Float) -> ref<inkRectangle> {');
    out('    let needle: ref<inkRectangle> = new inkRectangle();');
    out('    needle.SetAnchor(inkEAnchor.TopLeft);');
    out('    needle.SetAnchorPoint(new Vector2(0.0, 0.5));');
    out('    needle.SetRenderTransformPivot(new Vector2(0.0, 0.5));');
    out('    needle.SetMargin(new inkMargin(cx, cy, 0.0, 0.0));');
    out('    needle.SetSize(new Vector2(length, thickness));');
    out('    needle.SetTintColor(color);');
    out('    needle.SetOpacity(opacity);');
    out('    needle.SetInteractive(false);');
    out('    needle.Reparent(parent);');
    out('    return needle;');
    out('  }');
    out('');
    out('  private func Text(parent: ref<inkCompoundWidget>, x: Float, y: Float, w: Float, h: Float,');
    out('    value: String, font: String, style: CName, size: Int32, align: Int32, color: HDRColor,');
    out('    opacity: Float) -> ref<inkText> {');
    out('    let text: ref<inkText> = new inkText();');
    out('    text.SetFontFamily(font);');
    out('    text.SetFontStyle(style);');
    out('    text.SetFontSize(size);');
    out('    text.SetLetterCase(textLetterCase.OriginalCase);');
    out('    text.SetAnchor(inkEAnchor.TopLeft);');
    out('    text.SetMargin(new inkMargin(x, y, 0.0, 0.0));');
    out('    text.SetSize(new Vector2(w, h));');
    out('    text.SetFitToContent(false);');
    out('    if align == 0 {');
    out('      text.SetHorizontalAlignment(textHorizontalAlignment.Left);');
    out('    } else {');
    out('      if align == 2 {');
    out('        text.SetHorizontalAlignment(textHorizontalAlignment.Right);');
    out('      } else {');
    out('        text.SetHorizontalAlignment(textHorizontalAlignment.Center);');
    out('      };');
    out('    };');
    out('    text.SetVerticalAlignment(textVerticalAlignment.Center);');
    out('    text.SetTintColor(color);');
    out('    text.SetOpacity(opacity);');
    out('    text.SetText(value);');
    out('    text.SetInteractive(false);');
    out('    text.Reparent(parent);');
    out('    return text;');
    out('  }');
    out('');
    out('  // Fades the widget in and out while on; hides it while off.');
    out('  private func Flash(widget: ref<inkWidget>, on: Bool, period: Float, opacity: Float,');
    out('    proxy: ref<inkAnimProxy>) -> ref<inkAnimProxy> {');
    out('    if !IsDefined(widget) {');
    out('      return null;');
    out('    };');
    out('    if on {');
    out('      widget.SetVisible(true);');
    out('      if IsDefined(proxy) && proxy.IsPlaying() {');
    out('        return proxy;');
    out('      };');
    out('      let fade: ref<inkAnimTransparency> = new inkAnimTransparency();');
    out('      fade.SetStartTransparency(opacity);');
    out('      fade.SetEndTransparency(opacity * 0.15);');
    out('      fade.SetDuration(MaxF(0.05, period * 0.5));');
    out('      let anim: ref<inkAnimDef> = new inkAnimDef();');
    out('      anim.AddInterpolator(fade);');
    out('      let options: inkAnimOptions;');
    out('      options.loopType = inkanimLoopType.PingPong;');
    out('      options.loopInfinite = true;');
    out('      return widget.PlayAnimationWithOptions(anim, options);');
    out('    };');
    out('    if IsDefined(proxy) {');
    out('      proxy.Stop();');
    out('    };');
    out('    widget.SetOpacity(opacity);');
    out('    widget.SetVisible(false);');
    out('    return null;');
    out('  }');

    // build
    out('');
    out('  private func Build(root: ref<inkCanvas>) -> Void {');
    const needsSeg = els.some((e) => e.type === 'arc' || e.type === 'bar');
    if (needsSeg) {
      out('    let segments: ref<' + C + 'Segments>;');
      out('    let group: ref<inkCanvas>;');
    }
    if (els.some((e) => e.type === 'numbers')) out('    let numbers: ref<' + C + 'Numbers>;');
    els.forEach((el) => {
      const l = liveOf(el);
      const op = f(clamp01(num(el.opacity, 1)));
      const title = '    // ' + (el.name || el.type) + describe(el);
      out('');
      out(title);
      if (el.type === 'rect' || (el.type === 'image' && !String(el.atlas || '').trim())) {
        const b = boxRect(el);
        const call = 'this.Rect(root, ' + f(b.cx) + ', ' + f(b.cy) + ', ' + f(b.w) + ', ' + f(b.h) + ', '
          + f(b.deg) + ', ' + col(el.color) + ', ' + op + ')';
        out('    ' + (l ? 'this.' + l.field + ' = ' : '') + call + ';');
      } else if (el.type === 'image') {
        const b = boxRect(el);
        const v = l ? 'this.' + l.field : 'image' + el.id;
        if (!l) out('    let ' + v + ': ref<inkImage> = this.Image(root, ' + f(b.cx) + ', ' + f(b.cy) + ', '
          + f(b.w) + ', ' + f(b.h) + ', ' + f(b.deg) + ', ' + col(el.color) + ', ' + op + ');');
        else out('    ' + v + ' = this.Image(root, ' + f(b.cx) + ', ' + f(b.cy) + ', ' + f(b.w) + ', '
          + f(b.h) + ', ' + f(b.deg) + ', ' + col(el.color) + ', ' + op + ');');
        out('    ' + v + '.SetAtlasResource(' + resref(el.atlas) + ');');
        if (String(el.part || '').trim()) out('    ' + v + '.SetTexturePart(' + cname(String(el.part).trim()) + ');');
      } else if (el.type === 'line') {
        const b = lineRect(el);
        const call = 'this.Rect(root, ' + f(b.cx) + ', ' + f(b.cy) + ', ' + f(b.w) + ', ' + f(b.h) + ', '
          + f(b.deg) + ', ' + col(el.color) + ', ' + op + ')';
        out('    ' + (l ? 'this.' + l.field + ' = ' : '') + call + ';');
      } else if (el.type === 'arc' || el.type === 'bar') {
        out('    segments = new ' + C + 'Segments();');
        out('    segments.m_on = ' + col(el.colorOn) + ';');
        out('    segments.m_off = ' + col(el.colorOff) + ';');
        out('    segments.m_redOn = ' + col(el.colorRedOn) + ';');
        out('    segments.m_redOff = ' + col(el.colorRedOff) + ';');
        out('    segments.m_redFrom = ' + int(redFromIndex(el)) + ';');
        out('    group = this.Group(root);');
        out('    segments.m_group = group;');
        segmentsFor(el).forEach((s) => {
          out('    segments.Add(this.Rect(group, ' + f(s.cx) + ', ' + f(s.cy) + ', ' + f(s.w) + ', ' + f(s.h)
            + ', ' + f(s.deg) + ', ' + col(el.colorOff) + ', ' + op + '));');
        });
        if (l) out('    this.' + l.field + ' = segments;');
        if (!el.source || el.source === 'static') out('    segments.SetFraction(' + f(clamp01(num(el.staticFraction, 1))) + ');');
      } else if (el.type === 'needle') {
        out('    this.' + l.field + ' = this.Needle(root, ' + f(el.cx) + ', ' + f(el.cy) + ', ' + f(el.length)
          + ', ' + f(el.thickness) + ', ' + col(el.color) + ', ' + op + ');');
        if (!el.source || el.source === 'static') {
          out('    this.' + l.field + '.SetRotation(' + f(num(el.start, 135) + num(el.sweep, 270)
            * clamp01(num(el.staticFraction, 0))) + ');');
        }
      } else if (el.type === 'text') {
        const font = fontKeyOf(el);
        const style = fontStyleOf(el);
        const align = el.align === 'left' ? 0 : el.align === 'right' ? 2 : 1;
        let value;
        if (!el.content || el.content === 'static') {
          value = el.locKey ? 'this.Loc(' + cname(el.locKey) + ', ' + str(el.text) + ')' : str(el.text);
        } else {
          value = '""';
        }
        const call = 'this.Text(root, ' + f(el.x) + ', ' + f(el.y) + ', ' + f(el.w) + ', ' + f(el.h) + ', '
          + value + ', ' + str(FONTS[font].path) + ', ' + cname(style) + ', ' + int(el.size) + ', '
          + align + ', ' + col(el.color) + ', ' + op + ')';
        out('    ' + (l ? 'this.' + l.field + ' = ' : '') + call + ';');
      } else if (el.type === 'numbers') {
        const font = fontKeyOf(el);
        const style = fontStyleOf(el);
        const box = dialBox(el);
        out('    numbers = new ' + C + 'Numbers();');
        out('    numbers.m_group = this.Group(root);');
        out('    numbers.m_cx = ' + f(el.cx) + ';');
        out('    numbers.m_cy = ' + f(el.cy) + ';');
        out('    numbers.m_r = ' + f(num(el.r, 90)) + ';');
        out('    numbers.m_start = ' + f(num(el.start, 150)) + ';');
        out('    numbers.m_sweep = ' + f(num(el.sweep, 240)) + ';');
        out('    numbers.m_along = ' + (el.turn === 'along' ? 'true' : 'false') + ';');
        out('    numbers.m_font = ' + str(FONTS[font].path) + ';');
        out('    numbers.m_style = ' + cname(style) + ';');
        out('    numbers.m_size = ' + int(Math.max(4, num(el.size, 16))) + ';');
        out('    numbers.m_w = ' + f(box.w) + ';');
        out('    numbers.m_h = ' + f(box.h) + ';');
        out('    numbers.m_color = ' + col(el.color) + ';');
        out('    numbers.m_redColor = ' + col(el.colorRed) + ';');
        out('    numbers.m_redFrom = ' + f(dialRedFrom(el)) + ';');
        out('    numbers.m_opacity = ' + op + ';');
        out('    this.' + l.field + ' = numbers;');
        if (el.source === 'rpm') out('    // laid out for the full-scale RPM in RefreshRpm');
        else dialValues(design, el, {}).forEach((v) => out('    numbers.Add(' + str(v.text) + ', ' + f(v.fraction) + ');'));
      }
      if (l && l.flashField) out('    this.' + l.flashField + ' = null;');
    });
    out('  }');

    // refreshers
    const bySource = (src) => live.filter((l) => {
      const el = l.el;
      if (el.type === 'text') return el.content === src
        || (src === 'speed' && el.content === 'speed') || (src === 'rpm' && el.content === 'rpm1000');
      return (el.type === 'arc' || el.type === 'bar' || el.type === 'needle') && el.source === src;
    });

    const gaugeLine = (l, fraction) => {
      const el = l.el;
      if (el.type === 'needle') {
        return '    this.' + l.field + '.SetRotation(' + f(el.start) + ' + ' + f(el.sweep)
          + ' * ClampF(' + fraction + ', 0.0, 1.0));';
      }
      if (hasRange(el)) {
        fraction = 'this.InRange(' + fraction + ', ' + f(clamp01(num(el.rangeFrom, 0))) + ', ' + f(clamp01(num(el.rangeTo, 1))) + ')';
      }
      return '    this.' + l.field + '.SetFraction(' + fraction + ');';
    };

    out('');
    out('  private func RefreshAll() -> Void {');
    ['Speed', 'Rpm', 'Gear', 'Fuel', 'Units', 'Distance', 'Mode', 'Car', 'Values', 'Lights'].forEach((n) => out('    this.Refresh' + n + '();'));
    out('  }');

    out('');
    out('  private func RefreshIfShown() -> Void {');
    out('    if IsDefined(this.m_root) {');
    out('      this.RefreshValues();');
    out('      this.RefreshLights();');
    out('    };');
    out('  }');

    out('');
    out('  private func RefreshSpeed() -> Void {');
    bySource('speed').forEach((l) => {
      if (l.el.type === 'text') out('    this.SetLabel(this.' + l.field + ', IntToString(RoundF(this.DisplaySpeed())));');
      else out(gaugeLine(l, 'this.DisplaySpeed() / ' + f(speedMax)));
    });
    out('  }');

    out('');
    out('  private func RefreshRpm() -> Void {');
    live.filter((l) => (l.el.type === 'text' && (l.el.content === 'rpm' || l.el.content === 'rpm1000'))
      || ((l.el.type === 'arc' || l.el.type === 'bar' || l.el.type === 'needle') && l.el.source === 'rpm'))
      .forEach((l) => {
        if (l.el.type === 'text' && l.el.content === 'rpm') out('    this.SetLabel(this.' + l.field + ', IntToString(RoundF(this.m_rpm)));');
        else if (l.el.type === 'text') out('    this.SetLabel(this.' + l.field + ', FloatToStringPrec(this.m_rpm / 1000.0, 1));');
        else out(gaugeLine(l, 'this.m_rpm / this.m_rpmMax'));
      });
    live.filter((l) => l.el.type === 'numbers' && l.el.source === 'rpm')
      .forEach((l) => out('    this.RpmNumbers(this.' + l.field + ', ' + int(dialStep(l.el)) + ');'));
    out('  }');

    out('');
    out('  private func RefreshGear() -> Void {');
    live.filter((l) => l.el.type === 'text' && l.el.content === 'gear')
      .forEach((l) => out('    this.SetLabel(this.' + l.field + ', this.GearText(this.m_gear));'));
    out('  }');

    out('');
    out('  private func RefreshFuel() -> Void {');
    live.filter((l) => (l.el.type === 'text' && l.el.content === 'fuelPct')
      || ((l.el.type === 'arc' || l.el.type === 'bar' || l.el.type === 'needle') && l.el.source === 'fuel'))
      .forEach((l) => {
        if (l.el.type === 'text') out('    this.SetLabel(this.' + l.field + ', IntToString(RoundF(this.m_fuel * 100.0)) + "%");');
        else out(gaugeLine(l, 'this.m_fuel'));
      });
    out('  }');

    out('');
    out('  private func RefreshUnits() -> Void {');
    live.filter((l) => l.el.type === 'text' && l.el.content === 'units').forEach((l) => {
      const el = l.el;
      const m = el.locKeyMetric ? 'this.Loc(' + cname(el.locKeyMetric) + ', ' + str(el.textMetric || 'km/h') + ')' : str(el.textMetric || 'km/h');
      const i = el.locKeyImperial ? 'this.Loc(' + cname(el.locKeyImperial) + ', ' + str(el.textImperial || 'mph') + ')' : str(el.textImperial || 'mph');
      out('    this.SetLabel(this.' + l.field + ', this.m_metric ? ' + m + ' : ' + i + ');');
    });
    live.filter((l) => l.el.type === 'text' && l.el.content === 'distUnits')
      .forEach((l) => out('    this.SetLabel(this.' + l.field + ', this.m_metric ? "km" : "mi");'));
    out('  }');

    out('');
    out('  private func RefreshCar() -> Void {');
    live.filter((l) => l.el.type === 'text' && l.el.content === 'carName')
      .forEach((l) => out('    this.SetLabel(this.' + l.field + ', this.m_carName);'));
    live.filter((l) => l.el.type === 'text' && l.el.content === 'carRecord')
      .forEach((l) => out('    this.SetLabel(this.' + l.field + ', this.m_carRecord);'));
    out('  }');
    out('');
    out('  private func RefreshMode() -> Void {');
    live.filter((l) => isModeText(l.el)).forEach((l) => {
      out('    this.SetLabel(this.' + l.field + ', this.m_driveMode == 3 ? ' + str(modeWordOf(l.el, 3))
        + ' : (this.m_driveMode == 2 ? ' + str(modeWordOf(l.el, 2)) + ' : (this.m_driveMode == 0 ? ' + str(modeWordOf(l.el, 0))
        + ' : ' + str(modeWordOf(l.el, 1)) + ')));');
      // the mode's colour (a light that tints it sets it instead, in RefreshLights)
      if (!lightTints(l.el)) out('    this.' + l.field + '.SetTintColor(' + baseColor(l.el) + ');');
    });
    out('  }');

    out('');
    out('  private func RefreshDistance() -> Void {');
    live.filter((l) => l.el.type === 'text' && (l.el.content === 'odometer' || l.el.content === 'trip'))
      .forEach((l) => out('    this.SetLabel(this.' + l.field + ', this.DistanceText('
        + (l.el.content === 'trip' ? 'this.m_trip, true' : 'this.m_odometer, false') + '));'));
    out('  }');

    out('');
    out('  private func RefreshValues() -> Void {');
    live.filter((l) => (l.el.type === 'arc' || l.el.type === 'bar' || l.el.type === 'needle') && l.el.source === 'value')
      .forEach((l) => out(gaugeLine(l, 'this.GetValue(' + cname(String(l.el.valueName || 'value').trim()) + ')')));
    out('  }');

    out('');
    out('  private func RefreshLights() -> Void {');
    const lights = live.filter((l) => l.el.light && l.el.light.when);
    if (lights.length) out('    let on: Bool;');
    lights.forEach((l) => {
      const el = l.el, lt = el.light;
      let cond;
      const asHud = lt.effect === 'show' || lt.effect === 'hide' || lt.effect === 'color' || !lt.effect;
      const lampKey = lt.when === 'ct' ? (ctLamp(lt.lamp) ? lt.lamp : 'traction') : '';
      if (lt.when === 'ct') {
        const lamp = cname(lampKey);
        cond = asHud ? 'this.LampOn(' + lamp + ')' : 'this.Lamp(' + lamp + ') >= 1';
      } else if (lt.when === 'flag') cond = 'this.HasFlag(' + cname(String(lt.flag || 'flag').trim()) + ')';
      else if (lt.when === 'rpmAbove') cond = 'this.m_rpm >= ' + (carRedline ? 'this.RedlineOrMax()' : 'this.m_rpmMax') + ' * ' + f(num(lt.threshold, 0.9));
      else if (lt.when === 'speedAbove') cond = 'this.DisplaySpeed() >= ' + f(num(lt.threshold, 100));
      else cond = 'this.m_fuel <= ' + f(num(lt.threshold, 0.15));
      out('    on = ' + (dark ? 'this.m_powered && ' + (/ [|&?]/.test(cond) ? '(' + cond + ')' : cond) : cond) + ';  // ' + (el.name || el.type));
      const seg = el.type === 'arc' || el.type === 'bar' || el.type === 'numbers';
      const w = 'this.' + l.field + (seg ? '.m_group' : '');
      // a D.O.P.E. lamp the car may not have at all (-1): the part hidden then, whatever its effect
      const optional = lt.when === 'ct' && !!(ctLamp(lampKey) || {}).optional;
      const p = optional ? '      ' : '    ';
      if (optional) {
        out('    if this.Lamp(' + cname(lampKey) + ') < 0 {');
        out('      ' + w + '.SetVisible(false);  // not on this car');
        out('    } else {');
        out('      ' + w + '.SetVisible(true);');
      }
      if (lightOffLook(design, el) === 'unlit') {
        // shown in the unlit colour while off, as a real dashboard's lamps
        const lit = baseColor(el), dim = col(unlitColorOf(design));
        if (lt.effect === 'flash') {
          out(p + 'this.' + l.flashField + ' = this.Flash(' + w + ', on, ' + f(num(lt.period, 0.6)) + ', '
            + f(clamp01(num(el.opacity, 1))) + ', this.' + l.flashField + ');');
          out(p + w + '.SetVisible(true);');
          out(p + w + '.SetTintColor(on ? ' + lit + ' : ' + dim + ');');
        } else if (lt.effect === 'blink') {
          out(p + w + '.SetTintColor(on && this.Blink(' + f(Math.max(0.5, num(lt.rate, 4))) + ') ? ' + lit + ' : ' + dim + ');');
        } else {
          out(p + w + '.SetTintColor(on ? ' + lit + ' : ' + dim + ');');
        }
      } else if (lt.effect === 'hide') out(p + w + '.SetVisible(!on);');
      else if (lt.effect === 'color' && seg) {
        out(p + 'this.' + l.field + '.SetLight(on, ' + col(lt.onColor) + ');');
      } else if (lt.effect === 'color') {
        out(p + w + '.SetTintColor(on ? ' + col(lt.onColor) + ' : ' + baseColor(el) + ');');
      } else if (lt.effect === 'flash') {
        out(p + 'this.' + l.flashField + ' = this.Flash(' + w + ', on, ' + f(num(lt.period, 0.6)) + ', '
          + f(clamp01(num(el.opacity, 1))) + ', this.' + l.flashField + ');');
      } else if (lt.effect === 'blink') {
        out(p + w + '.SetVisible(on && this.Blink(' + f(Math.max(0.5, num(lt.rate, 4))) + '));');
      } else if (lt.effect === 'blinkSteady') {
        out(p + w + '.SetVisible(!on || this.Blink(' + f(Math.max(0.5, num(lt.rate, 4))) + '));');
      } else out(p + w + '.SetVisible(on);');
      if (optional) out('    }');
    });
    out('  }');
    out('}');

    // ---- system
    out('');
    out('// Holds the dashboard so any script can reach it.');
    out('public class ' + C + 'System extends ScriptableSystem {');
    out('  private let m_dash: ref<' + C + '>;');
    if (roles.length) {
      out('  private let m_colours: ref<' + C + 'Colours>;');
      out('  private let m_applied: String;');
    }
    out('');
    out('  public func Dash() -> ref<' + C + '> {');
    out('    if !IsDefined(this.m_dash) {');
    out('      this.m_dash = new ' + C + '();');
    out('    };');
    out('    return this.m_dash;');
    out('  }');
    out('');
    out('  public static func Get(game: GameInstance) -> ref<' + C + 'System> {');
    out('    return GameInstance.GetScriptableSystemsContainer(game).Get(' + cname(sysName) + ') as ' + C + 'System;');
    out('  }');
    if (roles.length) {
      out('');
      out('  private func OnAttach() -> Void {');
      out('    this.m_colours = new ' + C + 'Colours();');
      out('    ' + C + 'RegisterColours(this.m_colours);');
      out('  }');
      out('');
      out('  private func OnDetach() -> Void {');
      out('    ' + C + 'UnregisterColours(this.m_colours);');
      out('  }');
      out('');
      out('  public func Colours() -> ref<' + C + 'Colours> {');
      out('    return this.m_colours;');
      out('  }');
      out('');
      out('  // Puts the Colours settings onto the dashboard when they have changed since the last look (called on every');
      out('  // update, so a change in the menu shows as soon as V drives).');
      out('  public func ApplyColours() -> Void {');
      out('    if !IsDefined(this.m_colours) {');
      out('      return;');
      out('    };');
      out('    let key: String = IntToString(this.m_colours.hueShift) + "/" + IntToString(this.m_colours.brightness);');
      roles.forEach((r, i) => out('    key = key + "/" + IntToString(EnumInt(this.m_colours.colour' + i + '));'));
      out('    if Equals(key, this.m_applied) {');
      out('      return;');
      out('    };');
      out('    this.m_applied = key;');
      out('    let dash: ref<' + C + '> = this.Dash();');
      out('    let hue: Float = Cast<Float>(this.m_colours.hueShift);');
      out('    let bright: Float = Cast<Float>(this.m_colours.brightness) / 100.0;');
      out('    let colours: array<HDRColor>;');
      roles.forEach((r, i) => {
        out('    ArrayPush(colours, ' + C + 'Adjust(Equals(this.m_colours.colour' + i + ', ' + C + 'Colour.AsDesigned)');
        out('      ? dash.DesignedColour(' + i + ') : ' + C + 'NamedColour(this.m_colours.colour' + i + '), hue, bright));');
      });
      out('    dash.SetPalette(colours);');
      out('  }');
    }
    out('}');

    // ---- colours in the Mod Settings menu
    if (roles.length) {
      const NAMED = [['White', '1.0, 1.0, 1.0'], ['Red', '1.0, 0.15, 0.15'], ['Orange', '1.0, 0.42, 0.1'], ['Amber', '1.0, 0.62, 0.08'],
        ['Yellow', '1.0, 0.9, 0.2'], ['Lime', '0.6, 1.0, 0.2'], ['Green', '0.27, 1.0, 0.43'], ['Teal', '0.1, 0.85, 0.7'],
        ['Cyan', '0.2, 0.95, 1.0'], ['SkyBlue', '0.37, 0.62, 1.0'], ['Blue', '0.2, 0.35, 1.0'], ['Purple', '0.6, 0.3, 1.0'],
        ['Magenta', '1.0, 0.25, 0.9'], ['Pink', '1.0, 0.55, 0.75'], ['Grey', '0.56, 0.62, 0.67'], ['DarkGrey', '0.3, 0.33, 0.36']];
      const menuName = String(design.name || C).trim() || C;
      out('');
      out('// ---- Colours (Mod Settings): each of the design\'s colours as the player wants it, and a hue shift and brightness');
      out('// over all of them, on the dashboard\'s own page of the Mod Settings menu. Without the Mod Settings mod the');
      out('// design\'s own colours apply.');
      out('');
      out('enum ' + C + 'Colour {');
      out('  AsDesigned = 0,');
      NAMED.forEach(([name], i) => out('  ' + name + ' = ' + (i + 1) + (i + 1 < NAMED.length ? ',' : '')));
      out('}');
      out('');
      out('public class ' + C + 'Colours {');
      roles.forEach((r, i) => {
        const name = String(r.name || r.id).trim() || ('Colour ' + (i + 1));
        out('  @runtimeProperty("ModSettings.mod", ' + str(menuName) + ')');
        out('  @runtimeProperty("ModSettings.category", "Colours")');
        out('  @runtimeProperty("ModSettings.displayName", ' + str(name) + ')');
        out('  @runtimeProperty("ModSettings.description", ' + str('The dashboard\'s ' + name.toLowerCase() + ' colour: as designed ('
          + resolveColor(design, '@' + r.id) + ') or a named colour. The hue shift and brightness below apply on top.') + ')');
        out('  public let colour' + i + ': ' + C + 'Colour = ' + C + 'Colour.AsDesigned;');
        out('');
      });
      out('  @runtimeProperty("ModSettings.mod", ' + str(menuName) + ')');
      out('  @runtimeProperty("ModSettings.category", "Colours")');
      out('  @runtimeProperty("ModSettings.displayName", "Hue shift")');
      out('  @runtimeProperty("ModSettings.description", "Turns every colour around the colour wheel by this many degrees. 0 keeps the hues as designed; whites and greys do not change.")');
      out('  @runtimeProperty("ModSettings.step", "5")');
      out('  @runtimeProperty("ModSettings.min", "-180")');
      out('  @runtimeProperty("ModSettings.max", "180")');
      out('  public let hueShift: Int32 = 0;');
      out('');
      out('  @runtimeProperty("ModSettings.mod", ' + str(menuName) + ')');
      out('  @runtimeProperty("ModSettings.category", "Colours")');
      out('  @runtimeProperty("ModSettings.displayName", "Brightness")');
      out('  @runtimeProperty("ModSettings.description", "Every colour\'s brightness, in percent of what it is as designed or named.")');
      out('  @runtimeProperty("ModSettings.step", "5")');
      out('  @runtimeProperty("ModSettings.min", "25")');
      out('  @runtimeProperty("ModSettings.max", "150")');
      out('  public let brightness: Int32 = 100;');
      out('}');
      out('');
      out('@if(ModuleExists("ModSettingsModule"))');
      out('func ' + C + 'RegisterColours(colours: ref<' + C + 'Colours>) -> Void {');
      out('  ModSettings.RegisterListenerToClass(colours);');
      out('}');
      out('');
      out('@if(!ModuleExists("ModSettingsModule"))');
      out('func ' + C + 'RegisterColours(colours: ref<' + C + 'Colours>) -> Void {}');
      out('');
      out('@if(ModuleExists("ModSettingsModule"))');
      out('func ' + C + 'UnregisterColours(colours: ref<' + C + 'Colours>) -> Void {');
      out('  ModSettings.UnregisterListenerToClass(colours);');
      out('}');
      out('');
      out('@if(!ModuleExists("ModSettingsModule"))');
      out('func ' + C + 'UnregisterColours(colours: ref<' + C + 'Colours>) -> Void {}');
      out('');
      out('func ' + C + 'NamedColour(colour: ' + C + 'Colour) -> HDRColor {');
      NAMED.forEach(([name, rgbText]) => {
        out('  if Equals(colour, ' + C + 'Colour.' + name + ') {');
        out('    return new HDRColor(' + rgbText + ', 1.0);');
        out('  };');
      });
      out('  return new HDRColor(1.0, 1.0, 1.0, 1.0);');
      out('}');
      out('');
      out('// The colour with its hue turned by hueShift degrees and its brightness scaled (through hue, saturation, value).');
      out('func ' + C + 'Adjust(c: HDRColor, hueShift: Float, brightness: Float) -> HDRColor {');
      out('  let r: Float = c.Red;');
      out('  let g: Float = c.Green;');
      out('  let b: Float = c.Blue;');
      out('  let mx: Float = MaxF(r, MaxF(g, b));');
      out('  let mn: Float = MinF(r, MinF(g, b));');
      out('  let d: Float = mx - mn;');
      out('  let h: Float = 0.0;');
      out('  if d > 0.0001 {');
      out('    if mx == r {');
      out('      h = (g - b) / d;');
      out('    } else {');
      out('      if mx == g {');
      out('        h = (b - r) / d + 2.0;');
      out('      } else {');
      out('        h = (r - g) / d + 4.0;');
      out('      };');
      out('    };');
      out('    h = h * 60.0;');
      out('  };');
      out('  h = h + hueShift;');
      out('  while h < 0.0 {');
      out('    h += 360.0;');
      out('  };');
      out('  while h >= 360.0 {');
      out('    h -= 360.0;');
      out('  };');
      out('  let s: Float = mx > 0.0001 ? d / mx : 0.0;');
      out('  let v: Float = ClampF(mx * brightness, 0.0, 1.0);');
      out('  let hh: Float = h / 60.0;');
      out('  let sector: Int32 = Cast<Int32>(hh) % 6;');
      out('  let fr: Float = hh - Cast<Float>(sector);');
      out('  let p: Float = v * (1.0 - s);');
      out('  let q: Float = v * (1.0 - s * fr);');
      out('  let t: Float = v * (1.0 - s * (1.0 - fr));');
      out('  if sector == 0 {');
      out('    return new HDRColor(v, t, p, c.Alpha);');
      out('  };');
      out('  if sector == 1 {');
      out('    return new HDRColor(q, v, p, c.Alpha);');
      out('  };');
      out('  if sector == 2 {');
      out('    return new HDRColor(p, v, t, c.Alpha);');
      out('  };');
      out('  if sector == 3 {');
      out('    return new HDRColor(p, q, v, c.Alpha);');
      out('  };');
      out('  if sector == 4 {');
      out('    return new HDRColor(t, p, v, c.Alpha);');
      out('  };');
      out('  return new HDRColor(v, p, q, c.Alpha);');
      out('}');
    }

    // ---- hook-up
    if (ct) {
      const F = C + 'ForCarTuning';
      out('');
      out('// ---- Hook-up (D.O.P.E.): the dashboard in a window of its own on the game\'s HUD layer, fed on every');
      out('// update while V drives: speed, RPM and gear from the car, fuel and lights from D.O.P.E.\'s dashboard feed');
      out('// (CarTuningDash). It goes as V gets out. Each part is left out without D.O.P.E. or Codeware.');
      out('');
      out(CT_GUARD);
      out('public func ' + F + '(vehicle: ref<VehicleObject>) -> Void {');
      out('  if !IsDefined(vehicle) {');
      out('    return;');
      out('  };');
      out('  let game: GameInstance = vehicle.GetGame();');
      out('  let system: ref<' + C + 'System> = ' + C + 'System.Get(game);');
      out('  let layer = GameInstance.GetInkSystem().GetLayer(n"inkHUDLayer");');
      out('  if !IsDefined(system) || !IsDefined(layer) {');
      out('    return;');
      out('  };');
      out('  let dash: ref<' + C + '> = system.Dash();');
      out('  // the dashboard\'s cars (RuleFor) and D.O.P.E.\'s referee: a dashboard made for the car beats one for every car');
      out('  let level: Int32 = dash.RuleFor(vehicle);');
      out('  if level == 0 || !CarTuningDash.Claim(game, ' + cname(C) + ', vehicle, level) {');
      out('    dash.Detach();');
      out('    return;');
      out('  };');
      out('  dash.SetSizeFactor(CarTuningDash.Value(game, n"size"));');
      out('  dash.Attach(layer.GetVirtualWindow());');
      out('  dash.UseVehicle(vehicle);');
      if (design.rpmFromCar !== false) {
        out('  // the car\'s rev limit with its ECU tune, where D.O.P.E. knows it (-1 before)');
        out('  dash.SetRpmMax(CarTuningDash.Value(game, n"rpmMax"));');
      }
      out('  let board: ref<IBlackboard> = vehicle.GetBlackboard();');
      out('  dash.SetSpeed(Vector4.Length(vehicle.GetLinearVelocity()));');
      out('  dash.SetRpm(board.GetFloat(GetAllBlackboardDefs().Vehicle.RPMValue));');
      out('  dash.SetGear(board.GetInt(GetAllBlackboardDefs().Vehicle.GearValue));');
      out('  let fuel: Float = CarTuningDash.Value(game, n"fuel");');
      out('  if fuel >= 0.0 {');
      out('    dash.SetFuel(fuel);');
      out('  };');
      if (els.some((e) => e.type === 'text' && (e.content === 'odometer' || e.content === 'trip'))) {
        out('  dash.SetDistance(CarTuningDash.Value(game, n"odometer"), CarTuningDash.Value(game, n"trip"));');
      }
      if (els.some((e) => e.type === 'text' && e.content === 'driveMode')) {
        out('  dash.SetDriveMode(FloorF(CarTuningDash.Value(game, n"driveMode") + 0.5));');
      }
      lampsUsed.forEach((k) => out('  dash.SetLamp(' + cname(k) + ', CarTuningDash.Lamp(game, ' + cname(k) + '));'));
      if (dark) out('  dash.SetPowered(CarTuningDash.Lamp(game, n"power") >= 1);');
      if (roles.length) out('  system.ApplyColours();');
      out('  dash.Tick();');
      out('}');
      ['DriveEvents', 'DriverCombatEvents'].forEach((cls) => {
        out('');
        out(CT_GUARD);
        out('@wrapMethod(' + cls + ')');
        out('public func OnUpdate(timeDelta: Float, stateContext: ref<StateContext>, scriptInterface: ref<StateGameScriptInterface>) -> Void {');
        out('  wrappedMethod(timeDelta, stateContext, scriptInterface);');
        out('  ' + F + '(scriptInterface.owner as VehicleObject);');
        out('}');
      });
      out('');
      out('// Gone as V gets out.');
      out(CT_GUARD);
      out('@wrapMethod(VehicleComponent)');
      out('protected cb func OnUnmountingEvent(evt: ref<UnmountingEvent>) -> Bool {');
      out('  let result: Bool = wrappedMethod(evt);');
      out('  let vehicle: wref<VehicleObject> = this.GetVehicle();');
      out('  if IsDefined(vehicle) {');
      out('    let child: ref<GameObject> = GameInstance.FindEntityByID(vehicle.GetGame(), evt.request.lowLevelMountingInfo.childId) as GameObject;');
      out('    let system: ref<' + C + 'System> = ' + C + 'System.Get(vehicle.GetGame());');
      out('    if IsDefined(child) && child.IsPlayer() && IsDefined(system) {');
      out('      system.Dash().Detach();');
      out('    };');
      out('  };');
      out('  return result;');
      out('}');
      if (design.hideStock !== false) {
        out('');
        out('// The stock gauges hidden: the game shows them while V drives in third person.');
        [['OnSpeedValueChanged', 'speedValue', 'Float'], ['OnRpmValueChanged', 'rpmValue', 'Float'],
          ['OnGearValueChanged', 'gearValue', 'Int32']].forEach(([m, p, ty]) => {
          out(CT_GUARD);
          out('@wrapMethod(hudCarController)');
          out('protected cb func ' + m + '(' + p + ': ' + ty + ') -> Bool {');
          out('  this.GetRootWidget().SetOpacity(0.0);');
          out('  return wrappedMethod(' + p + ');');
          out('}');
          out('');
        });
        L.pop();
      }
    } else if (hook) {
      out('');
      out('// ---- Hook-up: shows the dashboard inside the stock car HUD and feeds it speed, RPM and gear.');
      out('');
      out('public func ' + C + 'ForStockHud(root: ref<inkCompoundWidget>, vehicle: ref<VehicleObject>) -> ref<' + C + '> {');
      out('  let system: ref<' + C + 'System> = ' + C + 'System.Get(GetGameInstance());');
      out('  if !IsDefined(system) || !IsDefined(root) {');
      out('    return null;');
      out('  };');
      out('  let dash: ref<' + C + '> = system.Dash();');
      out('  if dash.RuleFor(vehicle) == 0 {');
      out('    dash.DetachFrom(root);');
      out('    return null;');
      out('  };');
      if (roles.length) out('  system.ApplyColours();');
      out('  dash.Attach(root);');
      if (design.hideStock !== false) out('  dash.HideOthers();');
      out('  dash.UseVehicle(vehicle);');
      out('  return dash;');
      out('}');
      out('');
      out('@wrapMethod(hudCarController)');
      out('protected cb func OnInitialize() -> Bool {');
      out('  let result: Bool = wrappedMethod();');
      out('  ' + C + 'ForStockHud(this.GetRootCompoundWidget(), this.m_activeVehicle);');
      out('  return result;');
      out('}');
      out('');
      out('@wrapMethod(hudCarController)');
      out('protected cb func OnUninitialize() -> Bool {');
      out('  let system: ref<' + C + 'System> = ' + C + 'System.Get(GetGameInstance());');
      out('  if IsDefined(system) {');
      out('    system.Dash().DetachFrom(this.GetRootCompoundWidget());');
      out('  };');
      out('  return wrappedMethod();');
      out('}');
      out('');
      out('// The stock HUD reports speed in metres per second.');
      out('@wrapMethod(hudCarController)');
      out('protected cb func OnSpeedValueChanged(speedValue: Float) -> Bool {');
      out('  let result: Bool = wrappedMethod(speedValue);');
      out('  let dash: ref<' + C + '> = ' + C + 'ForStockHud(this.GetRootCompoundWidget(), this.m_activeVehicle);');
      out('  if IsDefined(dash) {');
      out('    dash.SetSpeed(speedValue);');
      out('  };');
      out('  return result;');
      out('}');
      out('');
      out('@wrapMethod(hudCarController)');
      out('protected cb func OnRpmValueChanged(rpmValue: Float) -> Bool {');
      out('  let result: Bool = wrappedMethod(rpmValue);');
      out('  let dash: ref<' + C + '> = ' + C + 'ForStockHud(this.GetRootCompoundWidget(), this.m_activeVehicle);');
      out('  if IsDefined(dash) {');
      out('    dash.SetRpm(rpmValue);');
      out('  };');
      out('  return result;');
      out('}');
      out('');
      out('@wrapMethod(hudCarController)');
      out('protected cb func OnGearValueChanged(gearValue: Int32) -> Bool {');
      out('  let result: Bool = wrappedMethod(gearValue);');
      out('  let dash: ref<' + C + '> = ' + C + 'ForStockHud(this.GetRootCompoundWidget(), this.m_activeVehicle);');
      out('  if IsDefined(dash) {');
      out('    dash.SetGear(gearValue);');
      out('  };');
      out('  return result;');
      out('}');
    }
    out('');
    return L.join('\n');
  }

  function describe(el) {
    const parts = [];
    if (el.type === 'arc' || el.type === 'bar' || el.type === 'needle') {
      const src = { speed: 'speed', rpm: 'RPM', fuel: 'fuel', value: 'value "' + (el.valueName || '') + '"' }[el.source];
      if (src) parts.push('follows ' + src);
    }
    if (el.type === 'text' && el.content && el.content !== 'static') parts.push('shows ' + el.content);
    if (el.type === 'numbers') {
      parts.push(el.source === 'labels' ? 'labels ' + dialLabels(el).join(' ')
        : el.source === 'rpm' ? 'RPM in thousands, every ' + dialStep(el) : 'speed, every ' + dialStep(el));
    }
    if (el.light && el.light.when) {
      const w = el.light.when === 'ct' ? 'D.O.P.E. light "' + ((ctLamp(el.light.lamp) || {}).label || el.light.lamp || '') + '"'
        : el.light.when === 'flag' ? 'flag "' + (el.light.flag || '') + '"'
        : el.light.when === 'rpmAbove' ? 'RPM above ' + Math.round(num(el.light.threshold, 0.9) * 100) + '%'
          : el.light.when === 'speedAbove' ? 'speed above ' + num(el.light.threshold, 100)
            : 'fuel below ' + Math.round(num(el.light.threshold, 0.15) * 100) + '%';
      parts.push(el.light.effect + ' on ' + w);
    }
    return parts.length ? ': ' + parts.join(', ') : '';
  }

  function fileNameFor(design) {
    return pascal(design.className || design.name, 'Dash') + '.reds';
  }

  function folderFor(design) {
    return design.module ? ident(design.module, 'Dash') : pascal(design.className || design.name, 'Dash');
  }

  // Where the export goes under r6/scripts: a dashboard fed from D.O.P.E. goes into D.O.P.E.'s Dashboards folder
  // (it still installs as a mod of its own); any other in a folder of its own.
  // ---- the dashboard file (2026-10-24): what "Save to D.O.P.E." writes into D.O.P.E.'s dashboards folder
  // (red4ext/plugins/DopeLab/dashboards; red4ext/plugins/CarTuning/dashboards in the earlier Car Tuning build), where the mod's own runtime reads it: the design as it is, without the
  // preview pictures, marked with a format and a version. Named after the design.
  function dashboardFile(design) {
    const d = JSON.parse(JSON.stringify(design));
    (d.elements || []).forEach((e) => { delete e.preview; });
    return JSON.stringify(Object.assign({ format: 'dope-dashboard', formatVersion: 1 }, d), null, 2);
  }
  function dashboardFileName(design) {
    const name = String(design.name || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/\s+/g, ' ').trim();
    return (name || pascal(design.className, 'Dash')) + '.json';
  }

  function installFolderFor(design) {
    return (design.hook === 'carTuning' ? 'CarTuning/Dashboards/' : '') + folderFor(design);
  }

  return {
    FONTS, FONT_WEIGHTS, fontKeyOf, fontStyleOf, ANCHORS, MPS_TO_KMH, MPS_TO_MPH, CT_LAMPS, CT_ICONS, ctLamp, ctIconFor, lampOf, lightBlinks,
    arcSegments, barSegments, lineRect, boxRect, segmentsFor, carSpeedScale, speedView, designIntervals, rpmMarksArc, dialView, isMinorMark,
    DIAL_MAX, dialNumbers, dialValues, dialPlace, dialTurn, dialBox, dialLabels, dialStep, dialCount,
    displaySpeed, rpmMax, sourceFraction, inRange, hasRange, textValue, gearText, lightOn, litCount, redFromIndex,
    DATE_FORMATS, dateText, TOGGLE_ACTIONS, SWITCH_ACTIONS, STATE_CONTENTS, TYRE_CONTENTS, TYRE_UNITS, TYRE_WARN_COLOR, TYRE_ALARM_COLOR, tyreLevel, tyreFitted, tyreIndexes, tyreCells, pageCount, shownPage, onShownPage, shownToggles, isSelected, songPart, scrollWindow,
    lightOffLook, unlitColorOf, baseColorOf, isRole, paletteOf, roleOf, resolveColor, resolveEl, roleId, COLOR_KEYS, MAX_ROLES,
    CAR_CLASSES, VANILLA_CARS, carList, carMakers, carsOnly,
    generate, check, fileNameFor, folderFor, installFolderFor, dashboardFile, dashboardFileName, pascal, ident, rgb,
  };
});
