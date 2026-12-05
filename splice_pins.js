const fs = require('fs');
const p = '/home/project/public/riderouter_v11.html';
const lines = fs.readFileSync(p, 'utf8').split('\n');
if (!lines[1559].startsWith('const SHOP_FALLBACK_IMG')) { console.error('anchor A mismatch: ' + lines[1559].slice(0, 60)); process.exit(1); }
if (!lines[1569].includes('spoke_wheel')) { console.error('anchor B mismatch: ' + lines[1569].slice(0, 60)); process.exit(1); }
const NEW = [
"/* Only real Bangkok bike shops and cafes that are open as of 2026. No stock photos:",
"   a pin shows a photo only when a verified real one exists, otherwise the modal",
"   literally says No image. Live OpenStreetMap listings are added on top by loadOsmBikePins. */",
"const SHOP_PINS=[PICKUP_SHOP,",
" {id:'moon_rider_cafe',n:'Moon Rider Cafe (BKOOL Bicycle)',th:'Moon Rider Cafe',lat:13.749717,lng:100.531333,address:'121/78 Phayathai Road, Ratchathewi, Bangkok',xy:proj(13.749717,100.531333),t:'shop',verified:true},",
" {id:'bico_cafe',n:'Bico Cafe',th:'Bico Cafe',lat:13.7159,lng:100.5686,address:'61/52 Sukhumvit Soi 26, Khlong Tan, Bangkok',xy:proj(13.7159,100.5686),t:'shop',verified:true},",
" {id:'aran_bicicletta',n:'Aran Bicicletta Cycle House & Cafe',th:'Aran Bicicletta Cycle House & Cafe',lat:13.783793,lng:100.543494,address:'Phahonyothin Soi Aree 2, Bangkok',xy:proj(13.783793,100.543494),t:'shop',verified:true},",
" {id:'granny_bike_cafe',n:'Granny Bike & Cafe',th:'Granny Bike & Cafe',lat:13.74974,lng:100.498207,address:'Phra Nakhon, near Khao San Road, Bangkok',xy:proj(13.74974,100.498207),t:'shop',verified:true},",
" {id:'touring_boy_bike_cafe',n:'Touring Boy Bike Cafe',th:'Touring Boy Bike Cafe',lat:13.76074,lng:100.51194,address:'Dusit, Bangkok',xy:proj(13.76074,100.51194),t:'shop',verified:true},",
" {id:'rebuild_bike_cafe',n:'Rebuild Bike & Cafe',th:'Rebuild Bike & Cafe',lat:13.7884069,lng:100.428199,address:'Western Bangkok, Thailand',xy:proj(13.7884069,100.428199),t:'shop',verified:true},",
" {id:'candbike_bangkok',n:'Candbike Bangkok Tours',th:'Candbike Bangkok Tours',lat:13.7205,lng:100.5103,address:'429 Krung Thon Buri Road, Bang Yi Ruea, Thonburi, Bangkok',xy:proj(13.7205,100.5103),t:'shop',verified:true},",
" {id:'sealee_fixed',n:'Sealee Fixed',th:'Sealee Fixed',lat:13.802,lng:100.57,address:'Lat Phrao, Bangkok',xy:proj(13.802,100.57),t:'shop',verified:true},",
" {id:'wheels_bike_bistro',n:'The Wheels Bike & Bistro',th:'The Wheels Bike & Bistro',lat:13.6648,lng:100.642,address:'228 Srinakarin Road, Bangkok',xy:proj(13.6648,100.642),t:'shop',verified:true}];",
].join('\n');
lines.splice(1559, 11, NEW);
fs.writeFileSync(p, lines.join('\n'));
console.log('pins block replaced, new total lines: ' + lines.length);
