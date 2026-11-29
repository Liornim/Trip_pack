// Reads `wrangler kv namespace list` output on stdin, prints the id of our namespace (or nothing).
let s = '';
process.stdin.on('data', (d) => (s += d)).on('end', () => {
  const i = s.indexOf('[');
  const list = i >= 0 ? JSON.parse(s.slice(i)) : [];
  const ns = list.find((x) => String(x.title).endsWith('trip-sync-TRIP'));
  process.stdout.write(ns ? ns.id : '');
});
