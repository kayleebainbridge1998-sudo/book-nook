// In-memory stand-in for the Supabase tables, enforcing the same per-user rule as the RLS policies.
export function makeDb() {
  const db = { books: new Map(), profiles: new Map(), users: new Map(), calls: [], failNext: 0 };
  db.handle = (op, p) => {
    db.calls.push({ op, table: p.table, kind: p.op, n: p.rows?.length || 0, t: Date.now() });
    if (op === "signin") { const u = db.users.get(p.email); if (!u || u.password !== p.password) return { error: "Invalid login credentials" }; return { session: { access_token: "x", user: { id: u.id, email: p.email, user_metadata: {} } } }; }
    if (!p.uid) return { data: null, error: { message: "JWT missing" } };
    if (p.op === "upsert") {
      if (db.failNext > 0) { db.failNext--; return { error: { code: "503", message: "simulated network failure" } }; }
      for (const r of p.rows) {
        if (r.updated_at === "now") r.updated_at = new Date().toISOString(); // Postgres reads "now" as its own current time
        if (p.table === "books") {
          const ex = db.books.get(r.id);
          if ((r.user_id && r.user_id !== p.uid) || (ex && ex.user_id !== p.uid)) return { error: { code: "42501", message: "new row violates row-level security policy" } };
          if (!/^[0-9a-f-]{36}$/i.test(r.id)) return { error: { code: "22P02", message: "invalid input syntax for type uuid" } };
          db.books.set(r.id, { ...r, user_id: p.uid });
        } else {
          if (r.id !== p.uid) return { error: { code: "42501", message: "row-level security" } };
          db.profiles.set(r.id, { ...r });
        }
      }
      return { error: null };
    }
    // select
    let rows = p.table === "books" ? [...db.books.values()].filter(r => r.user_id === p.uid) : [...db.profiles.values()].filter(r => r.id === p.uid);
    for (const [f, c, v] of p.filters) rows = rows.filter(r => f === "eq" ? r[c] === v : r[c] > v);
    if (p.order) rows.sort((a, b) => (a[p.order[0]] < b[p.order[0]] ? -1 : a[p.order[0]] > b[p.order[0]] ? 1 : 0) * (p.order[1] ? 1 : -1));
    if (p.range) rows = rows.slice(p.range[0], p.range[1] + 1);
    rows = JSON.parse(JSON.stringify(rows));
    if (p.single) return { data: rows[0] || null, error: null };
    return { data: rows, error: null };
  };
  return db;
}
