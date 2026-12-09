// Sign in, create account, forgot password, set a new password.
import { esc } from "../util.js";
import { sb } from "../store.js";
import { on } from "../ui.js";

let mode = "signin", msg = "", err = "", email = "";
const here = () => location.origin + location.pathname.replace(/[^/]*$/, "");

export function authView() {
  const head = `<img class="logo" src="icons/icon-192.png" alt=""><h1>Book Nook</h1>`;
  const box = `${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}${msg ? `<p class="note" role="status">${esc(msg)}</p>` : ""}`;
  if (mode === "signup") return `<div class="auth">${head}<p class="sub" style="text-align:center;margin-top:6px">Create your account so your books are saved safely and sync between devices.</p>
   <form id="authForm"><div class="field"><label for="a-name">Your name</label><input id="a-name" autocomplete="given-name" required></div>
   <div class="field"><label for="a-email">Email</label><input id="a-email" type="email" autocomplete="email" required value="${esc(email)}"></div>
   <div class="field"><label for="a-pass">Password</label><input id="a-pass" type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters"></div>
   ${box}<button class="btn wide" style="margin-top:16px">Create account</button></form>
   <button class="linkbtn" data-act="authMode" data-m="signin" style="display:block;margin:10px auto 0">I already have an account</button></div>`;
  if (mode === "forgot") return `<div class="auth">${head}<p class="sub" style="text-align:center;margin-top:6px">We'll email you a link to set a new password.</p>
   <form id="authForm"><div class="field"><label for="a-email">Email</label><input id="a-email" type="email" autocomplete="email" required value="${esc(email)}"></div>
   ${box}<button class="btn wide" style="margin-top:16px">Send reset link</button></form>
   <button class="linkbtn" data-act="authMode" data-m="signin" style="display:block;margin:10px auto 0">Back to sign in</button></div>`;
  if (mode === "reset") return `<div class="auth">${head}<p class="sub" style="text-align:center;margin-top:6px">Choose a new password.</p>
   <form id="authForm"><div class="field"><label for="a-pass">New password</label><input id="a-pass" type="password" autocomplete="new-password" minlength="8" required></div>
   ${box}<button class="btn wide" style="margin-top:16px">Save new password</button></form></div>`;
  return `<div class="auth">${head}<p class="sub" style="text-align:center;margin-top:6px">Your cosy reading journal 🦇</p>
   <form id="authForm"><div class="field"><label for="a-email">Email</label><input id="a-email" type="email" autocomplete="email" required value="${esc(email)}"></div>
   <div class="field"><label for="a-pass">Password</label><input id="a-pass" type="password" autocomplete="current-password" required></div>
   ${box}<button class="btn wide" style="margin-top:16px">Sign in</button></form>
   <button class="btn soft wide" style="margin-top:10px" data-act="authMode" data-m="signup">Create an account</button>
   <button class="linkbtn" data-act="authMode" data-m="forgot" style="display:block;margin:6px auto 0">Forgot password?</button></div>`;
}

export function setAuthMode(m, message = "") { mode = m; msg = message; err = ""; }
export function bindAuth(rerender) {
  const f = document.getElementById("authForm"); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault(); err = ""; msg = "";
    const v = id => document.getElementById(id)?.value.trim() || "";
    email = v("a-email") || email; // keep it on screen if the form is shown again
    const btn = f.querySelector("button"); btn.disabled = true; btn.textContent = "One moment…";
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email: v("a-email"), password: document.getElementById("a-pass").value });
        if (error) throw error;
      } else if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({ email: v("a-email"), password: document.getElementById("a-pass").value, options: { data: { name: v("a-name") }, emailRedirectTo: here() } });
        if (error) throw error;
        if (!data.session) { mode = "signin"; msg = "Almost there! Check your email and tap the link to confirm your account, then sign in here."; }
      } else if (mode === "forgot") {
        const { error } = await sb.auth.resetPasswordForEmail(v("a-email"), { redirectTo: here() });
        if (error) throw error;
        mode = "signin"; msg = "Check your email for a link to set a new password.";
      } else if (mode === "reset") {
        const { error } = await sb.auth.updateUser({ password: document.getElementById("a-pass").value });
        if (error) throw error;
        mode = "signin"; msg = "Password updated."; location.reload(); return;
      }
    } catch (ex) { err = friendly(ex); }
    rerender();
  };
}
function friendly(e) {
  const m = (e && e.message) || String(e);
  if (/invalid login/i.test(m)) return "That email and password don't match. Check them and try again.";
  if (/email not confirmed/i.test(m)) return "Please confirm your email first. Check your inbox for the link.";
  if (/already registered|already been registered/i.test(m)) return "There's already an account with that email. Try signing in instead.";
  if (/password should be|at least/i.test(m)) return "Your password needs at least 8 characters.";
  if (/rate limit|too many/i.test(m)) return "Too many tries. Wait a minute and try again.";
  if (/fetch|network/i.test(m)) return "Couldn't connect. Check your internet connection and try again.";
  return m;
}
on("authMode", el => { setAuthMode(el.dataset.m); document.dispatchEvent(new Event("bn-auth-render")); });
