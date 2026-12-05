const fs = require('fs');
const p = '/home/project/public/riderouter_v11.html';
let s = fs.readFileSync(p, 'utf8');

// 1. Remove the Unsplash stock-photo fallback constant
const a = "const SHOP_FALLBACK_IMG='https://images.unsplash.com/photo-1571068316344-75bc76f77890?w=400&h=300&fit=crop';";
if (s.includes(a)) {
  s = s.replace(a + '\r\n', '').replace(a + '\n', '').replace(a, '');
  console.log('removed SHOP_FALLBACK_IMG');
} else console.log('SHOP_FALLBACK_IMG already gone');

const nl = s.includes('\r\n') ? '\r\n' : '\n';

// 2. Rewrite the shop modal image block: real photo when available, literal No image otherwise.
//    The placeholder sits BEHIND the img (z-index) so a failed load reveals "No image",
//    and the broken <img> removes itself instead of leaking stray markup.
const oldImg = [
  '<div class="mt-4 relative rounded-xl border border-slate-800 overflow-hidden aspect-[4/3] bg-slate-800/60">',
  '<div class="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-500">',
  "${ic('shop','h-6 w-6')}",
  '<span class="text-[11px] text-slate-400">No photo available</span></div>',
  '<img src="${esc(_img)}" alt="${esc(s.n)}" class="relative h-full w-full object-cover" onerror="this.style.display=\'none\'" loading="lazy"/></div>'
].join('');
const newImg = [
  '<div class="mt-4 relative rounded-xl border border-slate-800 overflow-hidden aspect-[4/3] bg-slate-800/60">',
  '${s.img?',
  '`<img src="${esc(s.img)}" alt="${esc(s.n)}" class="absolute inset-0 h-full w-full object-cover" onerror="this.remove()" loading="lazy"/>',
  '<span class="absolute inset-0 grid place-items-center text-[13px] font-bold text-slate-400" style="z-index:-1">No image</span>`',
  ':`<span class="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400">',
  "${ic('shop','h-6 w-6')}",
  '<span class="text-[13px] font-bold">No image</span></span>`}</div>'
].join('');
if (!s.includes(oldImg)) { console.error('image block anchor not found'); process.exit(1); }
s = s.replace(oldImg, newImg);

// 3. Drop the now-dead fallback variable use
s = s.replace("const s=best.s,_img=s.img||SHOP_FALLBACK_IMG;openModal(", "const s=best.s;openModal(");

fs.writeFileSync(p, s);
console.log('shop modal image block rewritten');
