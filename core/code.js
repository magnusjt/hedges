// Which gardens are solved, as a code of a few letters and digits: five bits to a character, and two characters at the end that catch a slip. The first bit says how the rest
// is written: 0, one bit for each garden; 1, the lengths of the runs of solved and unsolved ones, by turns. The shorter of the two is taken: whoever solves more or less in order has 5 to 11 characters, with 41 gardens or with 200.
// The place of a garden in the code. New gardens are added at the end. Nothing here is ever moved, taken out or used again, or old codes would mean something else; a garden that is dropped keeps its place.
export const PLACES = [
  'first-arrivals', 'room-for-one-more', 'separate-tables', 'group-photograph', 'only-two-came', 'garden-path', 'the-last-seat', 'pinwheel', 'fours',
  'striped-lawn', 'two-couples', 'wallflowers', 'receiving-line', 'two-parasols', 'a-seat-between', 'the-longer-table', 'between-the-tables', 'three-roses',
  'parasol-in-the-way', 'rose-walk', 'two-benches', 'between-the-flower-beds', 'narrow-garden', 'there-and-back', 'two-paths', 'three-a-side', 'three-avenues',
  'through-the-middle', 'passing-the-plate', 'tea-for-twelve', 'three-abreast', 'wedding-party', 'card-tables', 'the-maypole', 'five-to-a-table',
  'one-after-another', 'bench-by-the-roses', 'window-seats', 'right-across-the-lawn', 'two-long-tables', 'quadrille-in-sixes', 'corner-card-tables', 'all-across-the-lawn', 'longways-for-many', 'plates-to-pass',
  'trial-first-twos', 'trial-corners', 'trial-ten-guests', 'trial-threes', 'trial-one-three', 'trial-winding', 'trial-turned',
  'trial-hall', 'trial-side-rooms', 'trial-spiral', 'trial-crooked', 'trial-full-house', 'trial-one-rose',
  'trial-across', 'trial-two-stares', 'trial-one-long-look', 'trial-whole-party', 'trial-long-way', 'trial-starer-rose', 'trial-everybody', 'trial-out-of-step', 'trial-rose-middle', 'trial-long-rows', 'trial-woodbine', 'trial-magnolia', 'trial-privet', 'trial-bryony', 'trial-tansy',
];
const SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';                       // without I, L, O and U, which are misread
// Two characters at the end. 1021 is a prime below 32 x 32: any one wrong character and any two neighbours that have changed places are caught.
const check = digits => { const h = digits.reduce((h, d) => (h * 33 + d) % 1021, 7); return [h >> 5, h & 31]; };

const MOST = 10000;                                                      // no more gardens than this, whatever a code says
// A number from 1 on, as so many zeros as it has further binary digits, and then itself.
const number = n => '0'.repeat(Math.floor(Math.log2(n))) + n.toString(2);

// on: the places of the solved ones, in order.
function write(on) {
  if (!on.length) return '';
  const has = new Set(on), plain = Array.from({ length: on.at(-1) + 1 }, (_, i) => +has.has(i)).join('');
  const runs = plain[0] + plain.match(/1+|0+/g).map(r => number(r.length)).join('');
  let bits = runs.length < plain.length ? '1' + runs : '0' + plain; bits += '0'.repeat((5 - bits.length % 5) % 5);
  const digits = bits.match(/.{5}/g).map(b => parseInt(b, 2)); return [...digits, ...check(digits)].map(d => SIGNS[d]).join('');
}
function read(digits) {
  const bits = digits.map(d => d.toString(2).padStart(5, '0')).join(''), on = [];
  if (bits[0] === '0') { for (let i = 1; i < bits.length; i++) if (bits[i] === '1') on.push(i - 1); return on; }
  for (let at = 2, place = 0, solved = bits[1] === '1'; ; solved = !solved) {
    const one = bits.indexOf('1', at); if (one < 0) return on;           // only filling is left
    const end = one + (one - at) + 1, n = parseInt(bits.slice(one, end), 2); if (end > bits.length || place + n > MOST) return null;
    if (solved) for (let i = 0; i < n; i++) on.push(place + i);
    place += n; at = end;
  }
}

// ids: the solved ones. Nothing solved: an empty code.
export const toCode = (ids, places = PLACES) => write(places.flatMap((id, i) => ids.includes(id) ? [i] : []));
// The solved ids, or null if it is no such code. Small letters, spaces and hyphens do no harm. Places this version does not know yet are passed over.
export function fromCode(text, places = PLACES) {
  const code = text.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'), digits = [...code].map(c => SIGNS.indexOf(c)); if (digits.length < 3 || digits.includes(-1)) return null;
  const on = read(digits.slice(0, -2)); return on && write(on) === code ? on.flatMap(i => places[i] ?? []) : null;
}
