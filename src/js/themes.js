// Сцените на играта. Всяка има собствена дъска, фигури, светлина и цветове на менютата.
// set: формата на фигурите · decor: рози и листенца · flat: цветовете на 2D дъската
export const THEMES = {
  wood: {
    name: 'Класика', note: 'Дървена дъска като на турнир', set: 'staunton', decor: false,
    white: { color: '#ffebc6', metal: '#d9a54e', grain: .24, rough: .42, coat: .35, env: .8 }, black: { color: '#2a1810', metal: '#d9a54e', grain: .3, rough: .36, coat: .5, env: .9 },
    board: { wood: 1, light: '#e6c290', lightVein: '#c4955c', dark: '#8a5430', darkVein: '#5f3519', deep: '#6d3e20', frame: '#4a2814', frameVein: '#2f180b', gold: '#d9b272' }, rough: .46, refl: .45,
    flat: { light: '#f0d9b5', dark: '#b58863', white: '#ffffff', ink: '#2b1a10', black: '#2f2621', blackLine: '#f3e6d3', rim: '#f3e6d3' },
    table: '#3c5a4a', table2: '#2f4a3c', side: '#3a1f10',
    rose: '#d9a441', roseDeep: '#a8702a', leaf: '#4f7a56', petal: '#f0d08a',
    sun: { color: '#fff1dc', k: 2.9, pos: [-5.5, 8.5, 3.5] }, fill: '#e6efff', env: { sky: '#b9b2a6', key: '#fff0d6', keyK: 9, rim: '#ffd9a8', soft: '#ffffff', floor: '#5a4a3a' }, envK: .64, exposure: 1.07,
    glow: '#ffe3b0',
  },
  dawn: {
    name: 'Зора', note: 'Розовата долина на изгрев',
    flat: { light: '#f9e9e1', dark: '#cc7d8d', white: '#ffffff', ink: '#4a1226', black: '#571530', blackLine: '#ffdfe2', rim: '#ffe9ea' },
    white: { color: '#fffaf5', metal: '#e2ab5c' }, black: { color: '#4d0a20', metal: '#e8b05e', coat: .8, env: .8 },
    board: { light: '#f5e4d8', lightVein: '#d9a99b', dark: '#c4697a', darkVein: '#f0b9b8', deep: '#9c4459', frame: '#4b1027', frameVein: '#7a2440', gold: '#e3b36c' },
    table: '#f2ddd2', table2: '#e4bfb4', side: '#430e22',
    rose: '#e8587c', roseDeep: '#b32650', leaf: '#4f7a56', petal: '#f59fb2',
    sun: { color: '#ffeedd', k: 2.7, pos: [-5.5, 8, 3.5] }, fill: '#ffd9dd', env: { sky: '#d6a5ae', key: '#ffdcb8', keyK: 9, rim: '#ffb48f', soft: '#ffe9ec', floor: '#8a5058' }, envK: .66, exposure: 1.06,
    glow: '#ffd2a8',
  },
  night: {
    name: 'Лунна нощ', note: 'Градина под пълната луна',
    flat: { light: '#d5e1ea', dark: '#6b90aa', white: '#ffffff', ink: '#14263a', black: '#1b2247', blackLine: '#dbe6f5', rim: '#dbe6f5' },
    white: { color: '#f7f8fa', metal: '#d5dde8' }, black: { color: '#17123a', metal: '#c3cfdf', coat: .8, env: .75 },
    board: { light: '#cfdbe3', lightVein: '#8fa9bb', dark: '#4d7590', darkVein: '#9cc0d2', deep: '#2c4f69', frame: '#0f2236', frameVein: '#28506e', gold: '#cdd9e6' },
    table: '#2d4c63', table2: '#1d3549', side: '#0c1c2e',
    rose: '#dfe6f4', roseDeep: '#8fa3c9', leaf: '#2f5a58', petal: '#dbe4f5',
    sun: { color: '#e2ecff', k: 2.3, pos: [-5, 8.5, 3] }, fill: '#7fa5d8', env: { sky: '#35566f', key: '#dcebff', keyK: 9, rim: '#8fc4e8', soft: '#a9c3e6', floor: '#16283a' }, envK: .72, exposure: 1.06,
    glow: '#cfe6ff',
  },
  garden: {
    name: 'Градина', note: 'Слънчев следобед сред рози',
    flat: { light: '#eeeed2', dark: '#769656', white: '#ffffff', ink: '#23301a', black: '#2b2a26', blackLine: '#eef0dc', rim: '#eef0dc' },
    white: { color: '#fffaf0', metal: '#d8a54a' }, black: { color: '#1f1416', metal: '#e0ad50', coat: .55, env: .55 },
    board: { light: '#f3ead2', lightVein: '#cdb98c', dark: '#5b8f72', darkVein: '#a9d0b2', deep: '#356650', frame: '#5a3320', frameVein: '#8a5632', gold: '#e6bd68' },
    table: '#dfd0b4', table2: '#c2ad8a', side: '#4a2917',
    rose: '#e23b4e', roseDeep: '#9c1230', leaf: '#3f7a45', petal: '#f0566a',
    sun: { color: '#fff6e4', k: 2.8, pos: [-5, 9, 4] }, fill: '#d6ecff', env: { sky: '#a9c6d8', key: '#fff4d8', keyK: 9, rim: '#d8f0c8', soft: '#ffffff', floor: '#6d6a4c' }, envK: .64, exposure: 1.04,
    glow: '#fff1c4',
  },
};
