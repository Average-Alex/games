// Wheelie City — bike mods: the parts you can buy and fit, your paint, and what they do to the ride.
//
//   MOD_SLOTS / MODS     where a part goes, and every part there is
//   bikeFit(key)         what's on a bike: { parts: { slot: id }, paint: { zone: '#rrggbb' }, glow: '#rrggbb' }
//   bikeSpec(key, fit)   its numbers with those parts on: the same shape as BIKES[key]; bikeNow() is the one you're on
//   modBuy / modFit / modPaint   change yours (saved on this machine)
// Your own bikes keep theirs in BIKE_MODS. Somebody else's comes with their look (riderLook.fit, online.js and bots.js).
'use strict';
const MOD_SLOTS = {
  battery: 'Battery', controller: 'Controller', motor: 'Motor', exhaust: 'Exhaust', ecu: 'ECU', engine: 'Engine',
  gearing: 'Sprockets', brakes: 'Brakes', suspension: 'Suspension', tyres: 'Tyres', bars: 'Bars', seat: 'Seat', pegs: 'Pegs', glow: 'Underglow',
};
const BIKE_ZONES = { body: 'Bodywork', accent: 'Accents', frame: 'Frame', rim: 'Rims', spring: 'Springs' };
// for: the bikes it fits ('e', 'gas', 'all', or a list of keys). mul multiplies one of the bike's numbers, add adds to it
// (brake and soft are 1 on every standard bike), set replaces it (dirt: how well a knobby digs in off the road, 1.3 is
// standard). ratio: how much shorter the gearing is. snd: loud and open (a bright exhaust) for audio.js. look is for modparts.js.
const LIL = ['lbx', 'rtr', 'sting'], MXERS = ['sx125', 'yz250', 'crf450', 'varg', 'storm'], ROADIES = ['smc', 'ninja250', 'ninja400', 'r3', 'duke390', 'z900', 'cbr600'], FOURS = ['grom', 'crf450', ...ROADIES];
const MODS = [
  { id: 'batt-chi', slot: 'battery', brand: 'Chi', name: '72V battery', for: [...LIL, 'ultra'], price: 2100, blurb: 'Higher voltage: more power and a higher top speed.', mul: { power: 1.3, vmax: 1.12 }, add: { mass: 3 }, look: { col: '#1a1b1e', band: '#e0342b' } },
  { id: 'batt-chimax', slot: 'battery', brand: 'Chi', name: '72V Max battery', for: LIL, price: 2800, blurb: 'The big one: enough current for any controller, and a bit heavier.', mul: { power: 1.42, vmax: 1.13 }, add: { mass: 6 }, look: { col: '#101114', band: '#d6a64f' } },
  { id: 'batt-apex', slot: 'battery', brand: 'Chi', name: '81 Apex battery', for: ['ultra'], price: 3600, blurb: '80 Ah at 81 volts, built for the Ultra Bee. Needs a tuned controller in real life.', mul: { power: 1.4, vmax: 1.14 }, add: { mass: 5 }, look: { col: '#1a1b1e', band: '#8a5cf5' } },
  { id: 'batt-big', slot: 'battery', brand: 'Long-range', name: '60V big pack', for: LIL, price: 1300, blurb: 'A bigger pack that holds its punch.', mul: { power: 1.12, vmax: 1.03 }, add: { mass: 4 }, look: { col: '#2b2e33', band: '#2f8fe0' } },
  { id: 'batt-varg-big', slot: 'battery', brand: 'Long-range', name: '8.5 kWh big pack', for: ['varg'], price: 4200, blurb: 'More cells to pull from: more power and top speed, and a little more weight.', mul: { power: 1.16, vmax: 1.06 }, add: { mass: 5 }, look: { col: '#1a1b1e', band: '#2f8fe0' } },
  { id: 'batt-varg-light', slot: 'battery', brand: 'Race', name: 'Lightweight sprint pack', for: ['varg'], price: 3800, blurb: 'Fewer cells and a lot less weight: the front comes up easier and it flicks about more.', mul: { power: 1.02, inertia: 0.9 }, add: { mass: -9 }, look: { col: '#2b2e33', band: '#e0342b' } },
  { id: 'batt-storm', slot: 'battery', brand: 'Race', name: 'High-output pack', for: ['storm'], price: 3900, blurb: 'Same voltage as standard, much stronger cells.', mul: { power: 1.2, vmax: 1.05 }, look: { col: '#1a1b1e', band: '#38e0a0' } },
  { id: 'ctrl-ebmx', slot: 'controller', brand: 'EBMX', name: 'X-9000 controller', for: [...LIL, 'ultra'], price: 1150, blurb: 'Lets far more current through. Comes up on the back wheel much easier.', mul: { power: 1.45, ka: 1.06, vmax: 1.05 }, look: { col: '#101114', band: '#f2a81d' } },
  { id: 'ctrl-torp', slot: 'controller', brand: 'Torp', name: 'TC500 controller', for: [...LIL, 'ultra'], price: 950, blurb: 'Smooth, tunable from your phone, and a good step up.', mul: { power: 1.28, ka: 1.03 }, look: { col: '#1b1d22', band: '#38c2ff' } },
  { id: 'ctrl-torp1000', slot: 'controller', brand: 'Torp', name: 'TC1000 controller', for: [...LIL, 'ultra'], price: 1300, blurb: 'The TC500\'s big brother: twice the headroom.', mul: { power: 1.5, ka: 1.05, vmax: 1.05 }, look: { col: '#23262c', band: '#37e0cf' } },
  { id: 'ctrl-race', slot: 'controller', brand: 'Race', name: 'High-current controller', for: ['storm'], price: 1600, blurb: 'Takes the lid off the standard one.', mul: { power: 1.3, ka: 1.03, vmax: 1.04 }, look: { col: '#101114', band: '#e0342b' } },
  { id: 'motor-race', slot: 'motor', brand: 'EBMX', name: 'XLB-60 motor', for: LIL, price: 1250, blurb: 'A far stronger motor that bolts straight in. More torque, all the way up.', mul: { power: 1.25, traction: 1.05, vmax: 1.05 }, add: { mass: 1 }, look: { col: '#c9ccd0', band: '#f2a81d' } },
  { id: 'motor-torp', slot: 'motor', brand: 'Torp', name: 'TM40 motor', for: ['lbx'], price: 1250, blurb: 'Rated for silly power. Revs out where the standard one gives up.', mul: { power: 1.28, traction: 1.03, vmax: 1.07 }, add: { mass: 2 }, look: { col: '#1b1d22', band: '#38c2ff' } },
  { id: 'motor-wound', slot: 'motor', brand: 'Race', name: 'Rewound motor', for: ['ultra', 'storm'], price: 1500, blurb: 'Thicker copper: more torque, and it stays cool.', mul: { power: 1.2, traction: 1.04, vmax: 1.03 }, look: { col: '#c9ccd0', band: '#c8102e' } },
  { id: 'exh-slip', slot: 'exhaust', brand: 'Slip-on', name: 'Carbon silencer', for: 'gas', price: 500, blurb: 'Lighter, and a bit louder.', mul: { power: 1.04 }, add: { mass: -2 }, snd: { loud: 1.15, open: 1.2 }, look: { col: '#1b1c1f', tip: '#c9ccd0' } },
  { id: 'exh-fmf', slot: 'exhaust', brand: 'FMF', name: 'Factory 4.1 slip-on', for: ['crf450'], price: 700, blurb: 'The one you see at every track. Deep, and loud.', mul: { power: 1.06 }, add: { mass: -2 }, snd: { loud: 1.25, open: 1.3 }, look: { col: '#b9bcc2', tip: '#1b1c1f' } },
  { id: 'exh-pipe', slot: 'exhaust', brand: 'FMF', name: 'Fatty pipe and silencer', for: ['sx125', 'yz250'], price: 480, blurb: 'The two-stroke classic: fatter midrange, sharper crackle.', mul: { power: 1.08 }, add: { mass: -1 }, snd: { loud: 1.22, open: 1.3 }, look: { col: '#c9ccd0', tip: '#8f949b' } },
  { id: 'exh-akra', slot: 'exhaust', brand: 'Akrapovič', name: 'Slip-on', for: ROADIES, price: 850, blurb: 'Titanium can, carbon end cap, a proper note.', mul: { power: 1.05 }, add: { mass: -3 }, snd: { loud: 1.2, open: 1.25 }, look: { col: '#8f8c96', tip: '#17181a' } },
  { id: 'exh-full', slot: 'exhaust', brand: 'Race', name: 'Full titanium system', for: 'gas', price: 1500, blurb: 'Loud. Everyone will know.', mul: { power: 1.09 }, add: { mass: -4 }, snd: { loud: 1.4, open: 1.5 }, look: { col: '#a9a2b8', tip: '#5a6fd0' } },
  { id: 'ecu-flash', slot: 'ecu', brand: 'Tuner', name: 'ECU flash', for: [...FOURS, 'sx125'], price: 400, blurb: 'Sharper throttle, and a bit more at the top.', mul: { power: 1.06, vmax: 1.03 }, snd: { loud: 1.03, open: 1.05 }, look: {} },
  { id: 'ecu-vortex', slot: 'ecu', brand: 'Vortex', name: 'X10 ECU', for: ['crf450', 'smc'], price: 800, blurb: 'A programmable race ECU with a map for every track.', mul: { power: 1.09, vmax: 1.03 }, snd: { loud: 1.05, open: 1.08 }, look: {} },
  { id: 'ecu-map', slot: 'ecu', brand: 'Race', name: 'Power map', for: ['varg'], price: 700, blurb: 'It\'s all software on this one. As if it needed more.', mul: { power: 1.12, vmax: 1.06 }, look: {} },
  { id: 'eng-big', slot: 'engine', brand: 'Race', name: 'Big bore kit', for: 'gas', price: 1600, blurb: 'More of everything.', mul: { power: 1.2, ka: 1.03, vmax: 1.04 }, snd: { loud: 1.08, open: 1.02 }, look: {} },
  { id: 'eng-cam', slot: 'engine', brand: 'Race', name: 'Cam and high-comp piston', for: FOURS, price: 750, blurb: 'Pulls harder up top.', mul: { power: 1.1, vmax: 1.03 }, snd: { loud: 1.04, open: 1.06 }, look: {} },
  { id: 'gear-short', slot: 'gearing', brand: 'Sprocket', name: 'Wheelie gearing', for: 'all', price: 90, blurb: 'Bigger back sprocket: comes up easier, tops out sooner.', mul: { ka: 1.1, traction: 1.04, vmax: 0.92 }, ratio: 1.1, look: { col: '#f2a81d' } },
  { id: 'gear-tall', slot: 'gearing', brand: 'Sprocket', name: 'Top speed gearing', for: 'all', price: 90, blurb: 'Smaller back sprocket: faster, lazier off the line.', mul: { ka: 0.95, vmax: 1.09 }, ratio: 0.92, look: { col: '#c9ccd0' } },
  { id: 'brk-ultra', slot: 'brakes', brand: 'Sur-Ron', name: 'Ultra Bee brakes', for: LIL, price: 550, blurb: 'Motorbike calipers and 240 mm discs off the Ultra Bee. The swap everyone does.', mul: { brake: 1.25 }, look: { disc: 1.18, col: '#1a1b1e' } },
  { id: 'brk-mt7', slot: 'brakes', brand: 'Magura', name: 'MT7 brakes', for: LIL, price: 420, blurb: 'Four-piston downhill brakes. Light levers, lots of feel.', mul: { brake: 1.18 }, look: { disc: 1.08, col: '#d8e020' } },
  { id: 'brk-galfer', slot: 'brakes', brand: 'Galfer', name: 'Oversize front disc', for: 'all', price: 260, blurb: 'A bigger wave disc and grippier pads.', mul: { brake: 1.15 }, look: { disc: 1.15, col: '#9aa0a6' } },
  { id: 'brk-race', slot: 'brakes', brand: 'Race', name: 'Big disc race brakes', for: 'all', price: 720, blurb: 'Stops now. Easier to hold a wheelie on the back brake.', mul: { brake: 1.45 }, look: { disc: 1.3, col: '#c8102e' } },
  { id: 'sus-fast', slot: 'suspension', brand: 'FastAce', name: 'AHX12RV fork', for: LIL, price: 750, blurb: 'A stiffer 37 mm fork that takes a proper landing.', mul: { soft: 1.12, grip: 1.02 }, look: { col: '#c9ccd0' } },
  { id: 'sus-ext', slot: 'suspension', brand: 'EXT', name: 'Ferro fork', for: ['lbx', 'sting'], price: 1800, blurb: 'Downhill-race fork, made in Italy. Plush, then endless.', mul: { soft: 1.3, grip: 1.05 }, add: { mass: -1 }, look: { col: '#2a2c30' } },
  { id: 'sus-air', slot: 'suspension', brand: 'Air', name: 'Air fork and shock', for: 'all', price: 1300, blurb: 'Lighter, plusher, bigger landings.', mul: { soft: 1.2, grip: 1.03 }, add: { mass: -2 }, look: { col: '#1a1b1e' } },
  { id: 'sus-gold', slot: 'suspension', brand: 'Race', name: 'Gold race suspension', for: 'all', price: 2200, blurb: 'Soaks up anything you land.', mul: { soft: 1.4, grip: 1.06 }, look: { col: '#d6a64f' } },
  { id: 'tyre-knob', slot: 'tyres', brand: 'Off-road', name: 'Knobby tyres', for: 'all', price: 180, blurb: 'Dig in on grass and sand, a bit loose on the road.', mul: { grip: 0.98 }, set: { knobby: true, dirt: 1.42 }, look: { kind: 'knob' } },
  { id: 'tyre-mx33', slot: 'tyres', brand: 'Dunlop', name: 'Geomax MX33 tyres', for: MXERS, price: 260, blurb: 'What half the start gate runs. Bites in anything soft.', mul: { grip: 1.01 }, set: { knobby: true, dirt: 1.48 }, look: { kind: 'knob' } },
  { id: 'tyre-gummy', slot: 'tyres', brand: 'Enduro', name: 'Gummy knobblies', for: [...LIL, 'ultra', ...MXERS], price: 230, blurb: 'Super-soft rubber: grips rocks, roots and road.', mul: { grip: 1.05 }, set: { knobby: true, dirt: 1.38 }, look: { kind: 'knob' } },
  { id: 'tyre-moto', slot: 'tyres', brand: 'Supermoto', name: 'Street tyres', for: 'all', price: 260, blurb: 'Grip on the road, none off it.', mul: { grip: 1.12 }, set: { knobby: false }, look: { kind: 'slick' } },
  { id: 'bars-high', slot: 'bars', brand: 'Riser', name: 'High bars', for: 'all', price: 140, blurb: 'Wider and taller: quicker to pull up, and to catch.', mul: { inertia: 0.95 }, look: { rise: 0.05, col: '#c8102e' } },
  { id: 'bars-pro', slot: 'bars', brand: 'ProTaper', name: 'Evo bars', for: 'all', price: 110, blurb: 'Fat, no crossbar, a little more leverage.', mul: { inertia: 0.97 }, look: { rise: 0.02, col: '#1f5fbf' } },
  { id: 'seat-low', slot: 'seat', brand: 'Custom', name: 'Gripper seat', for: 'all', price: 110, blurb: 'Two-tone, and it doesn\'t slide.', mul: {}, look: { kind: 'grip' } },
  { id: 'pegs-wide', slot: 'pegs', brand: 'CNC', name: 'Wide foot pegs', for: 'all', price: 90, blurb: 'More to stand on.', mul: { inertia: 0.98 }, look: { col: '#c9ccd0' } },
  { id: 'glow-led', slot: 'glow', brand: 'Neon', name: 'LED underglow', for: 'all', price: 200, blurb: 'Lights up the road under you at night. Any colour.', mul: {}, look: {} },
];
const GLOW_STD = '#3de0ff';          // (the underglow until you pick a colour)
const MOD_BY_ID = Object.assign(Object.create(null), Object.fromEntries(MODS.map((m) => [m.id, m])));
const modFits = (m, key) => key !== 'scooter' && key !== 'police' && (m.for === 'all' || (Array.isArray(m.for) ? m.for.includes(key) : BIKES[key].type === m.for));
const modsFor = (key, slot) => MODS.filter((m) => (!slot || m.slot === slot) && modFits(m, key));
const slotsFor = (key) => Object.keys(MOD_SLOTS).filter((s) => modsFor(key, s).length);
// yours: { bikeKey: { own: [ids], parts: { slot: id }, paint: { zone: colour }, glow: colour } }
const BIKE_MODS = store.get('wc-mods', {}), NO_FIT = { parts: {}, paint: {}, glow: '' };
const modsOf = (key) => { const m = BIKE_MODS[key] || (BIKE_MODS[key] = {}); m.own ||= []; m.parts ||= {}; m.paint ||= {}; m.glow ||= ''; return m; };
// somebody's fit, checked: only parts that go on that bike, real colours, zones there are (other players' too: online.js)
const modCol = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
function cleanFit(key, f) {
  const o = { parts: {}, paint: {}, glow: '' }; f = f && typeof f === 'object' ? f : {}; const P = f.parts && typeof f.parts === 'object' ? f.parts : {}, C = f.paint && typeof f.paint === 'object' ? f.paint : {};
  for (const s in MOD_SLOTS) { const id = Object.hasOwn(P, s) && P[s], m = typeof id === 'string' && MOD_BY_ID[id]; if (m && m.slot === s && modFits(m, key)) o.parts[s] = id; }
  if (key !== 'police') { for (const z in BIKE_ZONES) if (Object.hasOwn(C, z) && modCol(C[z])) o.paint[z] = C[z]; if (Object.hasOwn(C, 'finish') && ['matte', 'metal'].includes(C.finish)) o.paint.finish = C.finish; if (modCol(f.glow)) o.glow = f.glow; } return o;
}
for (const k of Object.keys(BIKE_MODS)) { const v = BIKE_MODS[k]; if (!BIKES[k]) { delete BIKE_MODS[k]; continue; } BIKE_MODS[k] = { own: Array.isArray(v && v.own) ? v.own.filter((id) => typeof id === 'string' && MOD_BY_ID[id]) : [], ...cleanFit(k, v) }; }
const saveMods = () => store.set('wc-mods', BIKE_MODS);
// (riderLook.fit is only there while somebody else is being drawn; a bike standing about, not yours, is standard)
function bikeFit(key = bikeKey) { return riderLook.fit || (key === 'police' || typeof bikePropMode !== 'undefined' && bikePropMode ? NO_FIT : modsOf(key)); }
const modOwned = (key, id) => modsOf(key).own.includes(id);
function modBuy(key, id) { const m = MOD_BY_ID[id]; if (!m || !modFits(m, key) || modOwned(key, id) || !payFor(m.price)) return false; modsOf(key).own.push(id); saveMods(); modFit(key, m.slot, id); return true; }
function modFit(key, slot, id) { const o = modsOf(key); if (id && (!modOwned(key, id) || MOD_BY_ID[id].slot !== slot)) return false; if (id) o.parts[slot] = id; else delete o.parts[slot]; saveMods(); modChanged(key); return true; }
function modPaint(key, zone, col) { const o = modsOf(key); if (zone === 'glow') o.glow = col || ''; else if (col) o.paint[zone] = col; else delete o.paint[zone]; saveMods(); modChanged(key); }
// rebuilt with it on, if it's the bike you're on
function modChanged(key) { _specs.clear(); if (key === bikeKey && rig) { buildBike(); sfx.setBike(); if (MAP) placeRig(0); } if (state === 'menu') buildCards(); }
// parts stacked on parts give less and less: past `at`, each bit more counts for `k` of what it says
const MOD_CAP = { power: [1.5, 0.45], ka: [1.08, 0.4], traction: [1.05, 0.4], vmax: [1.18, 0.5] };
const _specs = new Map();
function bikeSpec(key, fit = bikeFit(key)) {
  const B = BIKES[key], ids = Object.values(fit.parts); if (!ids.length) return B; const k = key + ids.join(); if (_specs.has(k)) return _specs.get(k);
  const o = { ...B, brake: 1, soft: 1, loud: 1, open: 1, ratio: 1 }, mul = {};
  for (const id of ids) {
    const m = MOD_BY_ID[id]; if (!m || !modFits(m, key)) continue; for (const q in m.mul) mul[q] = (mul[q] || 1) * m.mul[q]; for (const q in m.add || {}) o[q] += m.add[q]; Object.assign(o, m.set || {});
    o.ratio *= m.ratio || 1; if (m.snd) { o.loud *= m.snd.loud; o.open *= m.snd.open; }
  }
  for (const q in mul) { const c = MOD_CAP[q], t = mul[q]; o[q] *= c && t > c[0] ? c[0] + (t - c[0]) * c[1] : t; }
  // however much is on it, the front only comes up by itself about as much as it does on a big bike: the throttle alone never throws you off
  const lift = (b) => b.ka * b.traction * Math.min(1.1, b.grip), most = Math.max(22.8 - 1.5 * Math.max(0, 1.1 - o.inertia), lift(B) * (B.inertia > 1.2 ? 1.02 : 1)); if (lift(o) > most) o.ka *= most / lift(o);
  if (o.motor) o.motor = { ...o.motor, ratio: o.motor.ratio * o.ratio };
  bikeSums(o); o.bars.ease = clamp(B.bars.ease + (o.ka / B.ka - 1) * 1.5 + (o.traction / B.traction - 1) * 0.8 + (B.inertia - o.inertia) * 0.6, 0.1, 1);          // (how easily it comes up, against how it was)
  if (_specs.size > 200) _specs.clear(); _specs.set(k, o); return o;
}
const bikeNow = () => bikeSpec(bikeKey);
