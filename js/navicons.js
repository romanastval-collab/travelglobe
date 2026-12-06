// Иконки нижнего меню (набор «Б»: контур → сплошная форма с вырезами), сетка 28×28.
// v48: один набор с кнопками над картой (UI ниже): сетка 28, линия 1,8, скруглённые концы и углы, 26 px в поле 44 px;
// цвет — серый #AAB7CA, выбранная/нажатая — янтарь #F2A541
// v93: самолёт сдвинут к центру поля (был на 1,5 px левее и 1,75 px ниже соседних значков)
export const NAV = {
 "countries": {
  "off": "<path d=\"M14 3.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21z\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M14 3.5c-2.8 2.8-4.2 6.3-4.2 10.5s1.4 7.7 4.2 10.5M14 3.5c2.8 2.8 4.2 6.3 4.2 10.5s-1.4 7.7-4.2 10.5M3.5 14h21M5.4 8.6h17.2M5.4 19.4h17.2\" stroke=\"currentColor\" stroke-width=\"1.8\"/>",
  "on": "<defs><mask id=\"nv-c\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"28\" height=\"28\"><rect width=\"28\" height=\"28\" fill=\"white\"/><path d=\"M14 3.5c-2.8 2.8-4.2 6.3-4.2 10.5s1.4 7.7 4.2 10.5M14 3.5c2.8 2.8 4.2 6.3 4.2 10.5s-1.4 7.7-4.2 10.5M3.5 14h21M5.4 8.6h17.2M5.4 19.4h17.2\" stroke=\"black\" stroke-width=\"1.5\" fill=\"none\"/></mask></defs><path d=\"M14 3.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21z\" fill=\"currentColor\" mask=\"url(#nv-c)\"/><path d=\"M14 3.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21z\" stroke=\"currentColor\" stroke-width=\"1.8\"/>"
 },
 "plans": {
  "off": "<path d=\"M12 2.5c1 0 1.6 1.1 1.6 2.4V9.4l7.4 4.4v2.3l-7.4-2.3v4.4l2.4 1.8v1.8L12 20.9l-4 .9v-1.8l2.4-1.8v-4.4L3 16.1v-2.3l7.4-4.4V4.9c0-1.3.6-2.4 1.6-2.4z\" transform=\"translate(15.6 12.1) rotate(45) scale(1.2) translate(-12 -11.9)\" stroke=\"currentColor\" stroke-width=\"1.5\"/>",
  "on": "<path d=\"M12 2.5c1 0 1.6 1.1 1.6 2.4V9.4l7.4 4.4v2.3l-7.4-2.3v4.4l2.4 1.8v1.8L12 20.9l-4 .9v-1.8l2.4-1.8v-4.4L3 16.1v-2.3l7.4-4.4V4.9c0-1.3.6-2.4 1.6-2.4z\" transform=\"translate(15.6 12.1) rotate(45) scale(1.2) translate(-12 -11.9)\" stroke=\"currentColor\" stroke-width=\"1.5\" fill=\"currentColor\"/>"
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

// v48: кнопки над картой — тем же почерком, что меню: «+», «настройки карты» и «весь глобус»
const G = (d) => `<path d="${d}" stroke="currentColor" stroke-width="1.8" fill="none"/>`;
export const UI = {
  add: G('M14 6v16M6 14h16'),
  // v50: «настройки карты» — стопка слоёв (как в Apple и Google Картах): по тапу меню «Глобус / Карта» и снимок Земли
  layers: G('M14 4.5l9.5 5.2L14 15 4.5 9.7z') + G('M4.5 14.2 14 19.5l9.5-5.3M4.5 18.7 14 24l9.5-5.3'),
  // «весь глобус»: рамка-уголки вокруг небольшого шара — «вписать всё»
  overview: G('M4.5 10V7a2.5 2.5 0 0 1 2.5-2.5h3M18 4.5h3A2.5 2.5 0 0 1 23.5 7v3M23.5 18v3a2.5 2.5 0 0 1-2.5 2.5h-3M10 23.5H7A2.5 2.5 0 0 1 4.5 21v-3') + G('M14 8.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM14 8.5c-1.5 1.6-2.2 3.4-2.2 5.5s.7 3.9 2.2 5.5M14 8.5c1.5 1.6 2.2 3.4 2.2 5.5s-.7 3.9-2.2 5.5'),
  // плитки Профиля: те же сетка, линия и размер, что у меню (паспорт — та же «книжечка», что у вкладки «Профиль»)
  name: G('M5.5 22.5h4.8L22 10.8a2.6 2.6 0 0 0-3.7-3.7L6.5 18.8zM16.5 9l3.5 3.5M14.5 22.5h8'),
  gender: G('M10.5 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3.5 23c1-3.8 3.7-5.8 7-5.8s6 2 7 5.8M18 5.3a4 4 0 0 1 0 7.4M20.3 17.6c1.9.8 3.3 2.6 3.9 5.4'),
  home: G('M5 12.5 14 5l9 7.5V22a1.5 1.5 0 0 1-1.5 1.5H17v-6h-6v6H6.5A1.5 1.5 0 0 1 5 22z'),
  passport: NAV.profile.off,
  // v91: экран «Данные» — «бочка» хранилища; «сохранить» — стрелка в лоток; «восстановить» — стрелка назад по кругу; «удалить» — корзина
  data: G('M5.5 7.5a8.5 3 0 1 0 17 0a8.5 3 0 1 0-17 0zM5.5 7.5v13c0 1.66 3.8 3 8.5 3s8.5-1.34 8.5-3v-13M5.5 14c0 1.66 3.8 3 8.5 3s8.5-1.34 8.5-3'),
  // v101: «Мои рекорды» — кубок: чаша с ручками, ножка, подставка
  records: G('M9.5 4.5h9v6.5a4.5 4.5 0 0 1-9 0zM9.5 7H7.25a2.25 2.25 0 0 0 0 4.5h2.6M18.5 7h2.25a2.25 2.25 0 0 1 0 4.5h-2.6M14 15.5V20M10.5 20h7v3.5h-7z'),
  save: G('M14 4.5v12M9 11.5l5 5 5-5M5 17.5v3A2.5 2.5 0 0 0 7.5 23h13a2.5 2.5 0 0 0 2.5-2.5v-3'),
  restore: G('M5.5 14a8.5 8.5 0 1 0 2.5-6M5 4.5V9h4.5M14 9.5V14l3 2'),
  trash: G('M5 8h18M11 8V5.5h6V8M7.5 8l1 14a2 2 0 0 0 2 1.8h7a2 2 0 0 0 2-1.8l1-14M12 12.5v7M16 12.5v7'),
};
export const uiSvg = (k) => `<svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI[k]}</svg>`;

// v60: один набор иконок на всё приложение (ui.md п.3.1). Раньше было три: NAV/UI здесь (сетка 28), ICONS в store.js
// (сетка 24, линия 1,6) и svg в app.js (сетка 24, линия 1,8–2,2, с размерами внутри). Теперь всё — сетка 28, линия 1,8,
// скруглённые концы; размер задаёт место (14–26 px). Пути из сетки 24 пересчитаны ×7/6 — форма и место те же.
// Жирнее (BOLD) — только мелкие знаки «×» и «›» (14–17 px), иначе они теряются; «…» — залитые точки.
export const LINE = {
  back: 'M17.5 5.83l-8.17 8.17 8.17 8.17',
  calendar: 'M5.25 7.58A1.75 1.75 0 0 1 7 5.83h14a1.75 1.75 0 0 1 1.75 1.75V22.17a1.75 1.75 0 0 1-1.75 1.75H7A1.75 1.75 0 0 1 5.25 22.17zM5.25 11.67h17.5M9.92 3.5v4.67M18.08 3.5v4.67',
  camera: 'M4.67 9.92A1.75 1.75 0 0 1 6.42 8.17h2.57L10.85 5.83h6.3l1.87 2.33h2.57A1.75 1.75 0 0 1 23.33 9.92v10.5a1.75 1.75 0 0 1-1.75 1.75h-15.17A1.75 1.75 0 0 1 4.67 20.42zM14 19.13a3.97 3.97 0 1 0 0-7.93 3.97 3.97 0 0 0 0 7.93z',
  check: 'M5.83 14.58l5.25 5.25L22.17 8.17',
  flag: 'M6.42 24.5V4.67M6.42 5.25c4.67-2.33 8.17 2.33 13.42 0v10.5c-5.25 2.33-8.75-2.33-13.42 0',
  globe: 'M14 3.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zM3.5 14h21M14 3.5c2.92 3.03 4.43 6.53 4.43 10.5s-1.52 7.47-4.43 10.5c-2.92-3.03-4.43-6.53-4.43-10.5S11.08 6.53 14 3.5z',
  pin: 'M14 24.5s8.17-7.23 8.17-13.42a8.17 8.17 0 0 0-16.33 0C5.83 17.27 14 24.5 14 24.5zM14 14a2.92 2.92 0 1 0 0-5.83 2.92 2.92 0 0 0 0 5.83z',
  plus: 'M14 5.83v16.33M5.83 14h16.33',
  tip: 'M10.5 21h7M11.67 24.5h4.67M14 3.5a7 7 0 0 0-4.2 12.6c0.7 0.58 1.17 1.4 1.17 2.33V18.67h6.07v-0.23c0-0.93 0.47-1.75 1.17-2.33A7 7 0 0 0 14 3.5z',
  share: 'M14 3.5v14M8.75 8.75L14 3.5l5.25 5.25M9.33 12.83H7.58A1.75 1.75 0 0 0 5.83 14.58v8.17A1.75 1.75 0 0 0 7.58 24.5h12.83a1.75 1.75 0 0 0 1.75-1.75v-8.17a1.75 1.75 0 0 0-1.75-1.75H18.67',
  close: 'M7 7l14 14M21 7L7 21',
  chev: 'M10.5 5.83l8.17 8.17-8.17 8.17',
  search: 'M12.25 4.67a7.58 7.58 0 1 0 0 15.17 7.58 7.58 0 0 0 0-15.17zM18.08 18.08l5.83 5.83',
  dots: 'M7 11.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2zM14 11.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2zM21 11.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2z',
  home: 'M5 12.5 14 5l9 7.5V22a1.5 1.5 0 0 1-1.5 1.5H17v-6h-6v6H6.5A1.5 1.5 0 0 1 5 22z',
};
export const BOLD = 2.6;
const WEIGHT = { close: BOLD, chev: BOLD };
// иконка строкой SVG: name — из LINE, size — px, w — толщина линии в сетке 28 (по умолчанию 1,8)
export function lineSvg(name, size = 20, w) {
  const d = LINE[name] || '';
  const body = name === 'dots' ? `<path d="${d}" fill="currentColor"/>` : `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || WEIGHT[name] || 1.8}"/>`;
  return `<svg viewBox="0 0 28 28" width="${size}" height="${size}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
