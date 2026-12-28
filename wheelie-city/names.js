'use strict';
// Wheelie City — what the shops are called. The map says where every business stands and what kind it is; the names over
// the doors are made up here, so no real company's name is on a sign. A business's name is worked out from its real one, so
// a chain stays a chain, a shop is called the same every time (and for everyone online), and nothing needs storing.
//   shopNames(m)            renames m.shops, and buildings named after a business (called once, as the city loads)
//   shopBoard(name, kind)   the sign: { bg, ink, font, edge } drawn by shopBoardTexture
const NAME_KEEP = /^(theatre|casino|mall|charity|vacant)$/;          // (places, not brands: they keep the map's own name)
const _nl = (s) => s.split('|');
const NM = {
  who: _nl("Marlow|Delgado|Okafor|Benetti|Halloran|Castellan|Whitlock|Sorensen|Vance|Moreau|Kessler|Tamsin|Bellamy|Arroyo|Lindqvist|Pruitt|Castellano|Ferrante|Ainsley|Mercado|Odell|Rosario|Thackery|Novak|Hargrove|Selby|Ibarra|Winslow|Crane|Dupree|Yardley|Calloway|Petrov|Santoro|Beckett|Mendel|Fontaine|Rusk|Abernathy|Quill|Larkin|Solano|Trevino|Hobart|Maddox|Ostrow|Kimura|Voss|Tully|Renner|Garrity|Bascom|Leduc|Farrow|Strand|Corrigan|Holloway|Amato|Dray|Pell"),
  first: _nl("Rosa|Benny|Gus|Lola|Manny|Etta|Otis|Nina|Sal|Dot|Frankie|Mabel|Theo|Carmen|Hank|Ruby|Vito|Pearl|Miko|Ines|Leo|Tess|Omar|Greta|Joaquin|Bea|Rudy|Marisol|Abe|Fern|Dario|Olive|Yusuf|Lena|Chuy|Hattie|Enzo|Priya|Walt|Soledad"),
  thing: _nl("Lantern|Sparrow|Anchor|Juniper|Copper|Willow|Harbor|Comet|Fig|Magnolia|Falcon|Marble|Saffron|Ember|Cedar|Pigeon|Orchid|Granite|Velvet|Tide|Canary|Clover|Foxglove|Meridian|Poppy|Raven|Sable|Thistle|Beacon|Mango|Indigo|Cobalt|Pepper|Lark|Maple|Mosaic|Nectar|Onyx|Palm|Quartz|Ribbon|Sage|Tulip|Umber|Wren|Yucca|Zephyr|Acorn|Bramble|Coral|Dune|Echo|Fern|Garnet|Heron|Iris|Jasper|Kite|Lotus|Moss"),
  adj: _nl("Golden|Little|Lucky|Blue|Red|Happy|Silver|Old|Royal|Sunny|Green|Midnight|Wild|Grand|Crooked|Hungry|Salty|Quiet|Rusty|Twin|Painted|Velvet|Brass|Electric|Merry|Bright|Hidden|Honest|Jolly|Lazy|Northern|Paper|Southern|Tiny|Lofty|Rolling|Dancing|Crimson|Humble"),
  s1: _nl("Vel|Mar|Zan|Lum|Cor|Nov|Trin|Sol|Bex|Kar|Orl|Pel|Rav|Sen|Tal|Ulm|Wex|Yor|Dran|Fen|Gal|Hal|Jun|Lor|Mev|Nel|Ost|Prel|Quin|Ryd|Sav|Tov|Vor|Zel|Brin|Cal|Del|Erl|Fal|Grel"),
  s2: _nl("ora|ento|iva|exa|ano|ique|on|ella|aro|ix|umi|eta|ondo|ara|ista|elle|ova|une|ado|ily|ero|ason|ium|ane|oro|ita|ways|well|mark|by"),
};
// what kind of place it is: patterns to fill in ({w} someone's surname, {f} a first name, {t} a thing, {a} an adjective, {c} a coined word, {x} one of the words here)
const NK = (pat, x) => ({ pat: _nl(pat), x: _nl(x || 'Shop') });
const NAMES = {
  restaurant: NK("{f}'s Kitchen|{a} {t}|{t} & {t}|{w}'s|The {a} {x}|{f}'s {x}|{t} {x}|{a} {x}|Casa {f}|{w} & Daughters|{t} House|Cafe {f}|{c}|Chez {f}|{x} {t}", "Table|Kitchen|Grill|Noodle House|Taqueria|Trattoria|Bistro|Spoon|Oyster Bar|Dumpling House|Curry House|Steakhouse|Cantina|Sushi|Diner|Ramen|Pho|Smokehouse|Brasserie|Tavola|Izakaya|Rotisserie|Mezze|Wok"),
  fast_food: NK("{f}'s {x}|{a} {x}|{c} {x}|{x} Stop|{f}'s {x}|{t} {x}|{c}", "Burgers|Chicken|Pizza|Tacos|Subs|Wings|Hot Dogs|Bowls|Falafel|Slices|Burritos|Fried Fish|Wraps|Noodles|Shakes|Donuts|Kebab|Poke"),
  cafe: NK("{t} {x}|{a} {x}|{f}'s {x}|{c} {x}|{t} & {t}|{c}|The {a} Cup|{w} {x}", "Coffee|Roasters|Cafe|Espresso|Coffee Bar|Tea House|Coffee Co|Brew|Tea & Coffee"),
  bakery: NK("{f}'s {x}|{t} {x}|{w} {x}|{a} {x}", "Bakery|Bakehouse|Bread|Patisserie|Oven|Loaf|Crumb"),
  ice_cream: NK("{f}'s {x}|{a} {x}|{t} {x}|{c} {x}", "Gelato|Ice Cream|Scoops|Creamery|Frozen Yogurt|Soft Serve"),
  bar: NK("The {a} {t}|{f}'s {x}|{t} {x}|{w}'s {x}|The {t}|{a} {x}", "Bar|Lounge|Taproom|Saloon|Cocktails|Tavern|Wine Bar"),
  pub: NK("The {a} {t}|The {t} & {t}|{w}'s {x}|The {t} {x}", "Arms|Alehouse|Public House|Brewery|Taproom|Pub"),
  nightclub: NK("{c}|Club {c}|{t} Room|{a} {x}", "Room|Club|Disco|Basement"),
  clothes: NK("{c}|{w} & {w}|{t} {x}|{f} {w}|{w}|{c} {x}|{a} {x}", "Threads|Apparel|Clothing|Denim|Outfitters|Studio|Vintage|Menswear|Boutique|Supply"),
  luxe: NK("{c}|{w}|{f} {w}|{w} & {w}|Maison {w}|Casa {c}", "Atelier"),
  shoes: NK("{c} {x}|{w}'s {x}|{a} {x}|{t} {x}|{c}", "Shoes|Footwear|Soles|Sneakers|Boots|Kicks"),
  jewelry: NK("{w} & Sons|{w} {x}|{c} {x}|{f} {w} {x}|{t} {x}", "Jewelers|Diamonds|Gold|Fine Jewelry|Watches"),
  bank: NK("{c} Bank|{w} Bank|First {t} Bank|{t} Credit Union|{w} Trust|{a} {t} Savings", "Bank"),
  pharmacy: NK("{c} {x}|{w} {x}|{t} {x}|{f}'s {x}", "Pharmacy|Drugs|Health|Rx|Drugstore"),
  supermarket: NK("{c} {x}|{w}'s {x}|{t} {x}|{a} {x}|{c}", "Market|Foods|Grocers|Supermarket|Fresh|Grocery"),
  convenience: NK("{c} {x}|{a} {x}|{f}'s {x}|{w} {x}|{t} {x}|{a} {t} {x}", "Mart|Corner Store|Deli & Grocery|Mini Mart|Food Mart|Stop|Bodega|Market"),
  alcohol: NK("{a} {t} {x}|{w} {x}|{f}'s {x}|{t} {x}", "Liquor|Wine & Spirits|Bottle Shop|Wines|Cellars"),
  hairdresser: NK("{f}'s {x}|{t} {x}|{a} {x}|{f} {w} {x}|{c} {x}", "Hair|Barbers|Salon|Barbershop|Hair Studio|Cuts"),
  beauty: NK("{f}'s {x}|{t} {x}|{c} {x}|{a} {x}", "Nails|Beauty|Spa|Skin|Nail Bar|Brows|Cosmetics"),
  massage: NK("{t} {x}|{a} {x}|{c} {x}", "Massage|Bodywork|Spa|Foot Spa"),
  tattoo: NK("{a} {t} {x}|{t} {x}|{f}'s {x}", "Tattoo|Ink|Tattoo Parlor"),
  fuel: NK("{c}|{c} {x}|{t} {x}|{w} {x}", "Fuel|Gas|Petroleum|Oil"),
  car_repair: NK("{w} {x}|{f}'s {x}|{a} {t} {x}|{t} {x}|{c} {x}", "Auto Repair|Garage|Motors|Tire & Brake|Auto Body|Collision|Smog & Lube"),
  car: NK("{w} {x}|{c} {x}|{t} {x}", "Motors|Auto Sales|Cars|Automotive"),
  car_parts: NK("{w} {x}|{c} {x}|{t} {x}", "Auto Parts|Parts|Car Audio"),
  motorcycle: NK("{w} {x}|{a} {t} {x}|{f}'s {x}", "Cycles|Motorcycles|Moto"),
  bicycle: NK("{t} {x}|{w} {x}|{a} {x}|{f}'s {x}", "Cycles|Bikes|Bike Shop|Bicycles"),
  mobile_phone: NK("{c} {x}|{c}|{t} {x}", "Wireless|Mobile|Phones|Cell"),
  electronics: NK("{c} {x}|{c}|{t} {x}|{w} {x}", "Electronics|Digital|Computers|Audio|Repairs"),
  laundry: NK("{t} {x}|{a} {x}|{f}'s {x}|{w} {x}", "Laundry|Cleaners|Laundromat|Wash & Fold|Dry Cleaning"),
  optician: NK("{w} {x}|{c} {x}|{t} {x}", "Optical|Eyewear|Vision|Opticians"),
  books: NK("{t} {x}|{a} {t} {x}|{w} {x}|{f}'s {x}", "Books|Bookshop|Paper|Pages|Comics"),
  florist: NK("{f}'s {x}|{t} {x}|{a} {x}|{w} {x}", "Flowers|Florist|Blooms|Garden"),
  furniture: NK("{w} {x}|{c} {x}|{t} {x}|{c}|{w} & {w}", "Furniture|Home|Interiors|Living|Beds|Housewares"),
  hardware: NK("{w} {x}|{t} {x}|{f}'s {x}|{w} & Sons {x}", "Hardware|Tools|Paint|Supply|Lumber"),
  gift: NK("{a} {t} {x}|{f}'s {x}|{t} {x}", "Gifts|Souvenirs|Curios|Trading Post|Cards & Gifts"),
  pet: NK("{f}'s {x}|{a} {x}|{t} {x}", "Pets|Paws|Pet Supply|Dog Wash|Critters"),
  tobacco: NK("{a} {t} {x}|{t} {x}|{w} {x}", "Smoke Shop|Tobacco|Cigars|Vape"),
  cannabis: NK("{t} {x}|{a} {x}|{c} {x}", "Dispensary|Cannabis|Green House|Leaf"),
  department_store: NK("{c}|{w} & {w}|{w}'s|{c} {x}", "Stores|Department Store|Outlet"),
  variety_store: NK("{a} {x}|{c} {x}|{f}'s {x}", "Dollar Store|Variety|Discount|Bargains|99¢"),
  cinema: NK("{t} {x}|{w} {x}|{c} {x}", "Cinema|Pictures|Movie House|Screens"),
  sports: NK("{c}|{c} {x}|{t} {x}|{w} {x}", "Sports|Athletics|Outdoors|Surf & Skate|Fitness"),
  copyshop: NK("{c} {x}|{t} {x}|{w} {x}", "Print|Shipping|Copy Center|Mail & Pack"),
  travel_agency: NK("{t} {x}|{c} {x}|{w} {x}", "Travel|Tours|Holidays"),
  butcher: NK("{w} {x}|{f}'s {x}|{w} & Sons {x}|{t} {x}", "Meats|Butchers|Fish Market|Provisions"),
  sweets: NK("{f}'s {x}|{t} {x}|{a} {x}", "Candy|Chocolate|Sweets|Confections"),
  art: NK("{w} {x}|{t} {x}|{c} {x}", "Gallery|Framing|Art Supply|Studio"),
  shop: NK("{w} {x}|{t} {x}|{f}'s {x}|{a} {t} {x}|{c}", "Supply|Trading|& Co|Store|Goods|Emporium"),
};
const NAME_AS = { food_court: 'fast_food', pizza: 'fast_food', deli: 'convenience', pastry: 'bakery', coffee: 'cafe', tea: 'cafe', chemist: 'pharmacy', nutrition_supplements: 'pharmacy', wine: 'alcohol', beverages: 'alcohol', cosmetics: 'beauty', perfumery: 'beauty', hairdresser_supply: 'beauty', dry_cleaning: 'laundry', greengrocer: 'supermarket', health_food: 'supermarket', wholesale: 'supermarket', seafood: 'butcher', tyres: 'car_repair', watches: 'jewelry', bag: 'luxe', fashion_accessories: 'luxe', boutique: 'luxe', leather: 'luxe', tailor: 'clothes', fabric: 'clothes', second_hand: 'clothes', shoe_repair: 'shoes', computer: 'electronics', hifi: 'electronics', photo: 'electronics', video_games: 'electronics', stationery: 'books', newsagent: 'convenience', music: 'books', toys: 'gift', antiques: 'gift', craft: 'gift', houseware: 'furniture', kitchen: 'furniture', interior_decoration: 'furniture', bed: 'furniture', carpet: 'furniture', doityourself: 'hardware', trade: 'hardware', paint: 'hardware', confectionery: 'sweets', chocolate: 'sweets', frame: 'art', pet_grooming: 'pet', 'e-cigarette': 'tobacco', money_lender: 'bank', outdoor: 'sports' };
const nameHash = (s, k) => { let h = 2166136261 ^ Math.imul(k, 40503); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
// names of well-known companies the generator could stumble on: never used
const NAME_NOT = /^(calix|delmark|delwell|corona|solara|solaris|halston|valentino|marriott|hobart|cor[eo]lle|volvo|nova|novado|maxwell|savon|triumph|fendi|kimura|zelle|tivoli|sonix|zanussi|orion|norelco|galaxy|velvet|calvin|marella|savane|galvin|calista|solaro|the palm|corner bakery|marista|novone)$/i;
function fakeName(real, kind, taken) {
  const id = real.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') || real, K = NAMES[kind] || NAMES[NAME_AS[kind]] || NAMES.shop;
  for (let t = 0; t < 9; t++) {
    let n = t * 31 + 1; const pk = (a) => a[Math.floor(nameHash(id, n++) * a.length)];
    let used = ''; const w = { w: () => pk(NM.who), f: () => pk(NM.first), t: () => pk(NM.thing), a: () => pk(NM.adj), x: () => pk(K.x), c: () => pk(NM.s1) + pk(NM.s2) };
    const s = pk(K.pat).replace(/\{(\w)\}/g, (_, c) => { let v = w[c](); if (used.includes(v)) v = w[c](); used += v + '|'; return v; }).replace(/s's\b/g, "s'");
    if (!(taken && taken.has(s.toLowerCase())) && !NAME_NOT.test(s) && !/\b(\w+) (?:& )?\1\b|(el|en|or|al|il|ar|un|in)\2|[lnrv]{3}/i.test(s)) return s;
  }
  return `${K.x[0]} ${Math.floor(nameHash(id, 7) * 90 + 10)}`;
}
function shopNames(m) {
  const real = new Set(), as = new Map(); for (const s of m.shops) real.add(s[0].toLowerCase());
  // (a chain is one name, whatever each branch is filed under: the commonest kind wins)
  const kinds = new Map(); for (const s of m.shops) { let k = kinds.get(s[0]); if (!k) kinds.set(s[0], k = {}); k[s[1]] = (k[s[1]] || 0) + 1; }
  for (const [nm, k] of kinds) { const kind = Object.keys(k).sort((a, b) => k[b] - k[a] || (a < b ? -1 : 1))[0]; if (!NAME_KEEP.test(kind)) as.set(nm, fakeName(nm, kind, real)); }
  m.shops = m.shops.map((s) => as.has(s[0]) ? [as.get(s[0]), ...s.slice(1)] : s);
  // buildings the map names after a shop
  const names = m.names.slice(), at = new Map(); let n = 0;
  for (let b = 0; b < m.B; b++) {
    const i = m.bName[b], nm = i ? m.names[i] : ''; if (!nm || /mall|cent(re|er)|plaza|galleria|shopping|market place|square/i.test(nm)) continue;
    if (!as.has(nm) && (!(m.bFlags[b] & 1) || (m.bFlags[b] & 8))) continue;
    let j = at.get(i); if (j === undefined) { if (names.length > 65534) break; j = names.push(as.get(nm) || fakeName(nm, 'shop', real)) - 1; at.set(i, j); } m.bName[b] = j; n++;
  }
  m.names = names; return n;
}

// ---------------------------------------------------------------- the board over the door
// a few ways real signs are made, picked by name so every branch of a chain has the same one
const BOARD_FONT = [['800', '"Archivo", Arial, sans-serif', 0], ['600', 'Georgia, "Times New Roman", serif', 0], ['italic 700', 'Georgia, "Times New Roman", serif', 0], ['900', '"Arial Black", "Archivo", sans-serif', 0], ['400', '"Trebuchet MS", "Archivo", sans-serif', 0.14], ['700', '"Arial Narrow", "Archivo", sans-serif', 0.06]];
function shopBoard(name, kind, col) {
  const h = (k) => nameHash(name, 300 + k), f = BOARD_FONT[/^(clothes|jewelry|luxe|bag|watches|bakery|hairdresser)$/.test(kind) ? [1, 4, 5, 2][Math.floor(h(1) * 4)] : Math.floor(h(1) * BOARD_FONT.length)], q = h(2);
  const c = new THREE.Color(col), hsl = c.getHSL({}); c.setHSL((hsl.h + (h(3) - 0.5) * 0.16 + 1) % 1, clamp(hsl.s * (0.7 + h(4) * 0.4), 0, 0.8), clamp(hsl.l * (0.75 + h(5) * 0.6), 0.1, 0.42));
  // coloured board, light board with coloured letters, dark board with warm letters, bare timber
  return q < 0.45 ? { bg: '#' + c.getHexString(), ink: '#fbf7ee', f } : q < 0.65 ? { bg: '#e9e4d8', ink: '#' + c.getHexString(), f } : q < 0.87 ? { bg: '#1b1c1f', ink: ['#f6e7c4', '#ffffff', '#ffd27a'][Math.floor(h(6) * 3)], f } : { bg: '#5a3f2a', ink: '#f7ead0', f, wood: true };
}
function shopBoardTexture(name, kind, col) {
  const B = shopBoard(name, kind, col), k = quality === 'low' ? 1 : 2, W = 256 * k, H = 64 * k, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = mulberry(Math.floor(nameHash(name, 9) * 1e6));
  g.fillStyle = B.bg; g.fillRect(0, 0, W, H);
  if (B.wood) for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,10,4' : '190,140,90'},${0.05 + r() * 0.1})`; g.fillRect(0, r() * H, W, k * (0.5 + r() * 2.5)); }
  // the face is a sheet in a folded frame: lit from above, a dark return below, some rain and dust on it
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.24)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const [wt, fam, sp] = B.f; let size = 38 * k; const font = () => { g.font = `${wt} ${size}px ${fam}`; }, up = sp > 0 || nameHash(name, 11) < 0.25, text = up ? name.toUpperCase() : name; font();
  const width = () => g.measureText(text).width + sp * size * (text.length - 1); while (width() > W * 0.88 && size > 13 * k) { size -= k; font(); }
  g.textBaseline = 'middle'; const put = (x, y) => { if (!sp) { g.textAlign = 'center'; g.fillText(text, x, y, W * 0.92); return; } g.textAlign = 'left'; const s = Math.min(1, W * 0.92 / width()); let q = x - width() * s / 2; for (const ch of text) { g.fillText(ch, q, y); q += (g.measureText(ch).width + sp * size) * s; } };
  g.fillStyle = 'rgba(0,0,0,.42)'; put(W / 2 + 1.4 * k, H * 0.53 + 1.6 * k); g.fillStyle = B.ink; put(W / 2, H * 0.53);          // (raised letters and the shadow they throw)
  for (let i = 0; i < 16; i++) { const x = r() * W, w = k * (0.6 + r() * 2.2), h = H * (0.2 + r() * 0.7); gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `rgba(30,24,18,${0.05 + r() * 0.12})`); gr.addColorStop(1, 'rgba(30,24,18,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, h); }
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3 * k; g.strokeRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = k; g.strokeRect(2.5 * k, 2.5 * k, W - 5 * k, H - 5 * k);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
