// Test double for vendor/supabase.js: no network. All data goes to the Node test process via window.__db.
(function () {
  const SKEY = "mock-session";
  const getS = () => { try { return JSON.parse(localStorage.getItem(SKEY)); } catch { return null; } };
  function createClient() {
    const subs = [];
    const fire = (ev, s) => subs.forEach(cb => { try { cb(ev, s); } catch (e) { console.error(e); } });
    const auth = {
      async getSession() { return { data: { session: getS() } }; },
      onAuthStateChange(cb) { subs.push(cb); setTimeout(() => cb("INITIAL_SESSION", getS()), 0); return { data: { subscription: { unsubscribe() { } } } }; },
      async signInWithPassword({ email, password }) {
        const r = await window.__db("signin", { email, password });
        if (r.error) return { error: { message: r.error } };
        localStorage.setItem(SKEY, JSON.stringify(r.session)); fire("SIGNED_IN", r.session); return { data: r, error: null };
      },
      async signUp() { return { data: { session: null }, error: null }; },
      async resetPasswordForEmail() { return { error: null }; },
      async updateUser() { return { error: null }; },
      async signOut() { localStorage.removeItem(SKEY); fire("SIGNED_OUT", null); return { error: null }; },
    };
    function from(table) {
      const st = { table, op: "select", filters: [], order: null, range: null, single: false, rows: null };
      const b = {
        upsert(rows) { st.op = "upsert"; st.rows = Array.isArray(rows) ? rows : [rows]; return b; },
        select(cols) { st.op = "select"; st.cols = cols; return b; },
        order(c, o) { st.order = [c, o?.ascending !== false]; return b; },
        range(a, z) { st.range = [a, z]; return b; },
        gt(c, v) { st.filters.push(["gt", c, v]); return b; },
        eq(c, v) { st.filters.push(["eq", c, v]); return b; },
        maybeSingle() { st.single = true; return b; },
        then(res, rej) { return window.__db("query", { ...st, uid: getS()?.user?.id || null }).then(res, rej); },
      };
      return b;
    }
    const storage = { from: () => ({ async upload() { return { error: null }; }, getPublicUrl: p => ({ data: { publicUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" } }) }) };
    return { auth, from, storage };
  }
  window.supabase = { createClient };
})();
