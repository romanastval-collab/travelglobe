// Иконки нижнего меню (набор «Б»: контур → сплошная форма с вырезами), сетка 28×28.
// v48: один набор с кнопками над картой (UI ниже): сетка 28, линия 1,8, скруглённые концы и углы, 26 px в поле 44 px;
// цвет — серый #AAB7CA, выбранная/нажатая — янтарь #F2A541
export const NAV = {
 "countries": {
  "off": "<path d=\"M14 3.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21z\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M14 3.5c-2.8 2.8-4.2 6.3-4.2 10.5s1.4 7.7 4.2 10.5M14 3.5c2.8 2.8 4.2 6.3 4.2 10.5s-1.4 7.7-4.2 10.5M3.5 14h21M5.4 8.6h17.2M5.4 19.4h17.2\" stroke=\"currentColor\" stroke-width=\"1.8\"/>",
  "on": "<defs><mask id=\"nv-c\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"28\" height=\"28\"><rect width=\"28\" height=\"28\" fill=\"white\"/><path d=\"M14 3.5c-2.8 2.8-4.2 6.3-4.2 10.5s1.4 7.7 4.2 10.5M14 3.5c2.8 2.8 4.2 6.3 4.2 10.5s-1.4 7.7-4.2 10.5M3.5 14h21M5.4 8.6h17.2M5.4 19.4h17.2\" stroke=\"black\" stroke-width=\"1.5\" fill=\"none\"/></mask></defs><path d=\"M14 3.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21z\" fill=\"currentColor\" mask=\"url(#nv-c)\"/><path d=\"M14 3.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21z\" stroke=\"currentColor\" stroke-width=\"1.8\"/>"
 },
 "plans": {
  "off": "<path d=\"M12 2.5c1 0 1.6 1.1 1.6 2.4V9.4l7.4 4.4v2.3l-7.4-2.3v4.4l2.4 1.8v1.8L12 20.9l-4 .9v-1.8l2.4-1.8v-4.4L3 16.1v-2.3l7.4-4.4V4.9c0-1.3.6-2.4 1.6-2.4z\" transform=\"translate(14 14) rotate(45) scale(1.2) translate(-12 -11.9)\" stroke=\"currentColor\" stroke-width=\"1.5\"/>",
  "on": "<path d=\"M12 2.5c1 0 1.6 1.1 1.6 2.4V9.4l7.4 4.4v2.3l-7.4-2.3v4.4l2.4 1.8v1.8L12 20.9l-4 .9v-1.8l2.4-1.8v-4.4L3 16.1v-2.3l7.4-4.4V4.9c0-1.3.6-2.4 1.6-2.4z\" transform=\"translate(14 14) rotate(45) scale(1.2) translate(-12 -11.9)\" stroke=\"currentColor\" stroke-width=\"1.5\" fill=\"currentColor\"/>"
 },
 "years": {
  "off": "<path d=\"M4.5 9A3.5 3.5 0 0 1 8 5.5h12A3.5 3.5 0 0 1 23.5 9v11.5A3.5 3.5 0 0 1 20 24H8a3.5 3.5 0 0 1-3.5-3.5z\" stroke=\"currentColor\" stroke-width=\"1.8\" fill=\"none\"/><path d=\"M10 3.5v4M18 3.5v4\" stroke=\"currentColor\" stroke-width=\"1.8\" fill=\"none\"/><path d=\"M4.5 11h19\" stroke=\"currentColor\" stroke-width=\"1.8\" fill=\"none\"/><path d=\"M8.5 20.5l3.6-3.6 2.6 2.1 3.6-3.9\" stroke=\"currentColor\" stroke-width=\"1.8\" fill=\"none\"/><path d=\"M19.6 13.6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z\" stroke=\"none\" fill=\"currentColor\"/>",
  "on": "<defs><mask id=\"nv-y-years\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"28\" height=\"28\"><rect width=\"28\" height=\"28\" fill=\"white\"/><path d=\"M4.5 11h19\" stroke=\"black\" stroke-width=\"2.2\" fill=\"none\"/><path d=\"M8.5 20.5l3.6-3.6 2.6 2.1 3.6-3.9\" stroke=\"black\" stroke-width=\"2.2\" fill=\"none\"/><path d=\"M19.6 13.6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z\" stroke=\"black\" stroke-width=\"2.2\" fill=\"black\"/></mask></defs><g mask=\"url(#nv-y-years)\"><path d=\"M4.5 9A3.5 3.5 0 0 1 8 5.5h12A3.5 3.5 0 0 1 23.5 9v11.5A3.5 3.5 0 0 1 20 24H8a3.5 3.5 0 0 1-3.5-3.5z\" stroke=\"currentColor\" stroke-width=\"1.8\" fill=\"currentColor\"/></g><path d=\"M10 3.5v4M18 3.5v4\" stroke=\"currentColor\" stroke-width=\"1.8\" fill=\"none\"/>"
 },
 "profile": {
  "off": "<path d=\"M8 3.5h12A2.5 2.5 0 0 1 22.5 6v16a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 22V6A2.5 2.5 0 0 1 8 3.5z\" stroke=\"currentColor\" stroke-width=\"1.8\" fill=\"none\"/><path d=\"M14 8a3.1 3.1 0 1 0 0 6.2A3.1 3.1 0 0 0 14 8zM9 20.4c.9-2.6 2.8-4 5-4s4.1 1.4 5 4\" stroke=\"currentColor\" stroke-width=\"1.8\" fill=\"none\"/>",
  "on": "<defs><mask id=\"nv-p-profile\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"28\" height=\"28\"><rect width=\"28\" height=\"28\" fill=\"white\"/><path d=\"M14 8a3.1 3.1 0 1 0 0 6.2A3.1 3.1 0 0 0 14 8zM9 20.4c.9-2.6 2.8-4 5-4s4.1 1.4 5 4\" stroke=\"black\" stroke-width=\"2.2\" fill=\"none\"/></mask></defs><g mask=\"url(#nv-p-profile)\"><path d=\"M8 3.5h12A2.5 2.5 0 0 1 22.5 6v16a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 22V6A2.5 2.5 0 0 1 8 3.5z\" stroke=\"currentColor\" stroke-width=\"1.8\" fill=\"currentColor\"/></g>"
 }
};

// v48: кнопки над картой — тем же почерком, что меню: «+», «вид карты» (показывает, во что переключит) и «весь глобус»
const G = (d) => `<path d="${d}" stroke="currentColor" stroke-width="1.8" fill="none"/>`;
export const UI = {
  add: G('M14 6v16M6 14h16'),
  // в «Карту»: сложенная бумажная карта (три панели) с экватором — «плоско»; пара к сфере ниже
  toFlat: G('M4 7.6 10.2 5l7.6 2.6L24 5v15.4L17.8 23l-7.6-2.6L4 23z') + G('M10.2 5v15.4M17.8 7.6V23M4 14.6l6.2-1.3 7.6 1.3 6.2-1.3'),
  // в «Глобус»: сфера с наклонным экватором — объём, а не плоская сетка (не путается с «Странами»)
  toGlobe: G('M14 3.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21z') + G('M3.9 12.2c3.2 2.6 16.9 2.6 20.2 0M14 3.5c-2.8 2.9-4.2 6.4-4.2 10.5s1.4 7.6 4.2 10.5M14 3.5c2.8 2.9 4.2 6.4 4.2 10.5s-1.4 7.6-4.2 10.5'),
  // «весь глобус»: рамка-уголки вокруг небольшого шара — «вписать всё»
  overview: G('M4.5 10V7a2.5 2.5 0 0 1 2.5-2.5h3M18 4.5h3A2.5 2.5 0 0 1 23.5 7v3M23.5 18v3a2.5 2.5 0 0 1-2.5 2.5h-3M10 23.5H7A2.5 2.5 0 0 1 4.5 21v-3') + G('M14 8.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM14 8.5c-1.5 1.6-2.2 3.4-2.2 5.5s.7 3.9 2.2 5.5M14 8.5c1.5 1.6 2.2 3.4 2.2 5.5s-.7 3.9-2.2 5.5'),
  // плитки Профиля: те же сетка, линия и размер, что у меню (паспорт — та же «книжечка», что у вкладки «Профиль»)
  name: G('M5.5 22.5h4.8L22 10.8a2.6 2.6 0 0 0-3.7-3.7L6.5 18.8zM16.5 9l3.5 3.5M14.5 22.5h8'),
  gender: G('M10.5 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3.5 23c1-3.8 3.7-5.8 7-5.8s6 2 7 5.8M18 5.3a4 4 0 0 1 0 7.4M20.3 17.6c1.9.8 3.3 2.6 3.9 5.4'),
  home: G('M5 12.5 14 5l9 7.5V22a1.5 1.5 0 0 1-1.5 1.5H17v-6h-6v6H6.5A1.5 1.5 0 0 1 5 22z'),
  passport: NAV.profile.off,
};
export const uiSvg = (k) => `<svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI[k]}</svg>`;
