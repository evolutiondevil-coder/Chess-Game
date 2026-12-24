// Трите сцени на играта. Всяка има собствена дъска, фигури, светлина и цветове на менютата.
export const THEMES = {
  dawn: {
    name: 'Зора', note: 'Розовата долина на изгрев',
    white: { color: '#fffaf5', metal: '#e2ab5c' }, black: { color: '#4d0a20', metal: '#e8b05e', coat: .8, env: .8 },
    board: { light: '#f5e4d8', lightVein: '#d9a99b', dark: '#c4697a', darkVein: '#f0b9b8', deep: '#9c4459', frame: '#4b1027', frameVein: '#7a2440', gold: '#e3b36c' },
    table: '#f2ddd2', table2: '#e4bfb4', side: '#430e22',
    rose: '#e8587c', roseDeep: '#b32650', leaf: '#4f7a56', petal: '#f59fb2',
    sun: { color: '#ffeedd', k: 2.7, pos: [-5.5, 8, 3.5] }, fill: '#ffd9dd', env: { sky: '#d6a5ae', key: '#ffdcb8', keyK: 9, rim: '#ffb48f', soft: '#ffe9ec', floor: '#8a5058' }, envK: .66, exposure: 1.06,
    glow: '#ffd2a8',
  },
  night: {
    name: 'Лунна нощ', note: 'Градина под пълната луна',
    white: { color: '#f7f8fa', metal: '#d5dde8' }, black: { color: '#17123a', metal: '#c3cfdf', coat: .8, env: .75 },
    board: { light: '#cfdbe3', lightVein: '#8fa9bb', dark: '#4d7590', darkVein: '#9cc0d2', deep: '#2c4f69', frame: '#0f2236', frameVein: '#28506e', gold: '#cdd9e6' },
    table: '#2d4c63', table2: '#1d3549', side: '#0c1c2e',
    rose: '#dfe6f4', roseDeep: '#8fa3c9', leaf: '#2f5a58', petal: '#dbe4f5',
    sun: { color: '#e2ecff', k: 2.3, pos: [-5, 8.5, 3] }, fill: '#7fa5d8', env: { sky: '#35566f', key: '#dcebff', keyK: 9, rim: '#8fc4e8', soft: '#a9c3e6', floor: '#16283a' }, envK: .72, exposure: 1.06,
    glow: '#cfe6ff',
  },
  garden: {
    name: 'Градина', note: 'Слънчев следобед сред рози',
    white: { color: '#fffaf0', metal: '#d8a54a' }, black: { color: '#1f1416', metal: '#e0ad50', coat: .55, env: .55 },
    board: { light: '#f3ead2', lightVein: '#cdb98c', dark: '#5b8f72', darkVein: '#a9d0b2', deep: '#356650', frame: '#5a3320', frameVein: '#8a5632', gold: '#e6bd68' },
    table: '#dfd0b4', table2: '#c2ad8a', side: '#4a2917',
    rose: '#e23b4e', roseDeep: '#9c1230', leaf: '#3f7a45', petal: '#f0566a',
    sun: { color: '#fff6e4', k: 2.8, pos: [-5, 9, 4] }, fill: '#d6ecff', env: { sky: '#a9c6d8', key: '#fff4d8', keyK: 9, rim: '#d8f0c8', soft: '#ffffff', floor: '#6d6a4c' }, envK: .64, exposure: 1.04,
    glow: '#fff1c4',
  },
};
