/** 첫 화면이 그려지기 전에 테마를 정해 색이 깜빡이지 않게 한다 */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}
var m=matchMedia("(prefers-color-scheme: dark)");
var set=function(){document.documentElement.classList.toggle("dark",t?t==="dark":m.matches)};set();
m.addEventListener&&m.addEventListener("change",function(){try{t=localStorage.getItem("theme")}catch(e){}set()})})()`;
