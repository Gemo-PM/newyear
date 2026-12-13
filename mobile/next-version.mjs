// Next app version after the last release tag (e.g. "app-2.1.4" -> "2.1.5").
// Each part counts 0-9 and carries: 2.1.9 -> 2.2.0, 2.9.9 -> 3.0.0. Anything before 2.1 (the 2.0.<run> builds) -> 2.1.0.
const m = String(process.argv[2] || '').match(/(\d+)\.(\d+)\.(\d+)$/);
let [a, b, c] = m ? m.slice(1).map(Number) : [0, 0, 0];
if (a < 2 || (a === 2 && b < 1)) [a, b, c] = [2, 1, 0];
else {
  c++;
  if (c > 9) { c = 0; b++; }
  if (b > 9) { b = 0; a++; }
}
console.log(`${a}.${b}.${c}`);
