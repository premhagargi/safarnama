/** Messages the CRM page sends to the app. Keep in step with src/lib/admin/app/app-mode.ts in the site. */
export type PageMessage =
  | { type: "route"; path: string; title: string }
  | { type: "session"; signedIn: boolean; email?: string; name?: string | null; role?: string }
  | { type: "counts"; counts: Record<string, number> }
  | { type: "theme"; theme: "light" | "dark" }
  | { type: "overlay"; open: boolean }
  | { type: "open-external"; url: string }
  | { type: "open-app-settings" }
  | { type: "file"; name: string; mime: string; base64: string }
  | { type: "refreshed"; ok: boolean }
  | { type: "sign-in-result"; ok: boolean; status: number; error?: string; email?: string; name?: string | null; role?: string }
  | { type: "signed-out" };

export function parseMessage(raw: string): PageMessage | null {
  try {
    const m = JSON.parse(raw) as { oxd?: number; type?: string };
    if (m?.oxd !== 1 || typeof m.type !== "string") return null;
    return m as PageMessage;
  } catch {
    return null;
  }
}

/** Sends a message back from code the app runs inside a page. */
const POST = `function __oxdPost(m){var s=JSON.stringify(Object.assign({oxd:1},m));if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(s)}else if(window.parent!==window){window.parent.postMessage(s,"*")}}`;

export const js = {
  refresh: `${POST};(window.__oxdAdmin?window.__oxdAdmin.refresh():Promise.resolve(false)).then(function(ok){__oxdPost({type:"refreshed",ok:!!ok})},function(){__oxdPost({type:"refreshed",ok:false})});true;`,
  openSearch: `window.__oxdAdmin&&window.__oxdAdmin.openSearch();true;`,
  setTheme: (t: "light" | "dark") =>
    `try{localStorage.setItem("oxd-crm-theme",${JSON.stringify(t)})}catch(e){};window.__oxdAdmin&&window.__oxdAdmin.setTheme(${JSON.stringify(t)});true;`,
  signIn: (email: string, password: string) =>
    `${POST};fetch("/api/admin/auth/login/",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({email:${JSON.stringify(email)},password:${JSON.stringify(password)}})}).then(function(r){return r.json().catch(function(){return null}).then(function(b){__oxdPost({type:"sign-in-result",ok:r.ok&&!!(b&&b.success),status:r.status,error:b&&b.error,email:b&&b.data&&b.data.email,name:b&&b.data&&b.data.name,role:b&&b.data&&b.data.role})})},function(){__oxdPost({type:"sign-in-result",ok:false,status:0})});true;`,
  signOut: `${POST};fetch("/api/admin/auth/logout/",{method:"POST",credentials:"include"}).then(function(){__oxdPost({type:"signed-out"})},function(){__oxdPost({type:"signed-out"})});true;`,
  /** Before the page loads: tell the CRM it is inside the app, and how much room the bottom bar takes. */
  boot: (bottom: number) =>
    `window.__OXD_APP__=1;try{sessionStorage.setItem("oxd-app","1")}catch(e){};document.documentElement.style.setProperty("--oxd-app-bottom","${bottom}px");true;`,
};
