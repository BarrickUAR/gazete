// Açık/koyu tema: seçim localStorage'da tutulur; yoksa cihaz ayarı. THEME_SCRIPT <head> içinde, ilk boyamadan önce çalışır.
export const THEME_KEY = "cc-theme";
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="dark"}})()`;
