/* Car Arena maps as data. Positions are in floor pixels of the 1254 px floor art (centre 627,627). props: [type, x, y, size, rotation].
   Types: cup_pink, cup_choc, wedge, donut, lolli, cookie, cookie2, gummy. The start is at pixel (627, ~875): keep it clear.
   look = recolour of the floor art (orig, plum, orange, dark, berry). A new map with its own art only needs a floor image + this block. */
export const MAPS_OLD = {
  candy: {
    name: 'Candy Arena', look: 'orig',
    pads: [[334, 329], [918, 329], [341, 910], [913, 910], [253, 994], [1000, 994]],
    props: [
      ['cup_pink', 462, 242, 110, 0], ['wedge', 631, 258, 211, 0], ['donut', 800, 125, 110, 0], ['cup_choc', 795, 237, 110, 0],
      ['lolli', 1039, 212, 87, 0], ['cookie', 1018, 476, 110, 0], ['gummy', 1017, 616, 104, 0], ['cookie2', 1014, 767, 112, 0.3],
      ['donut', 240, 539, 110, 0], ['cup_pink', 232, 673, 110, 0], ['gummy', 233, 806, 104, 0], ['cup_choc', 448, 982, 110, 0],
      ['cookie', 438, 1101, 110, 0], ['wedge', 616, 1017, 211, 3.14159], ['cup_pink', 800, 989, 110, 0], ['cookie', 807, 1101, 110, 0]
    ]
  },
  // Placeholder theme proposal: Strawberry Land = the same floor art recoloured pink, with a different obstacle layout. Real art can replace it later.
  strawberry: {
    name: 'Strawberry Land', look: 'berry', grass: '#e0709a',
    pads: [[627, 220], [250, 330], [1004, 330], [330, 700], [924, 700], [627, 1000]],
    props: [
      ['donut', 430, 200, 110, 0], ['donut', 824, 200, 110, 0], ['wedge', 627, 440, 211, 1.5708], ['lolli', 330, 440, 87, 0],
      ['lolli', 924, 440, 87, 0], ['cookie', 220, 600, 110, 0], ['cookie', 1034, 600, 110, 0], ['gummy', 470, 650, 104, 0],
      ['gummy', 784, 650, 104, 0], ['cup_choc', 250, 880, 110, 0], ['cup_choc', 1004, 880, 110, 0], ['cup_pink', 420, 1040, 110, 0],
      ['cup_pink', 834, 1040, 110, 0], ['cookie2', 627, 1130, 112, 1.5708], ['wedge', 200, 1090, 211, 0.6], ['wedge', 1054, 1090, 211, -0.6]
    ]
  }
};

/* NEW ART (default). Floor px: playfield tiles span x 151..1099, y 155..1109 (8 x 8 tiles of about 119 px), centre (625, 632). The gold platform is drawn in code at the centre.
   The start is at about (625, 842): keep x 500..750, y 760..1000 clear. 'ramp' = boost pad (arrow shows the direction; rotation 0 = north). */
export const MAPS = {
  candy: {
    name: 'Candy Arena', look: 'orig',
    pads: [[360, 340], [890, 340], [200, 820], [1050, 820], [625, 1050], [780, 700]],
    propsLite: [   // default: 6 obstacles + 2 boost ramps, wide lanes, clear centre. ?obst=full = the earlier busy layout below
      ['cup_pink', 270, 290, 95, 0], ['cup_choc', 985, 290, 95, 0], ['lolli', 215, 640, 75, 0], ['lolli', 1040, 640, 75, 0], ['cookie', 330, 960, 95, 0], ['gummy', 930, 960, 90, 0],
      ['ramp', 420, 830, 90, 0], ['ramp', 830, 540, 90, 3.14159]
    ],
    props: [
      ['donut', 625, 215, 95, 0], ['cup_pink', 270, 285, 95, 0], ['cup_choc', 985, 285, 95, 0], ['cookie2', 400, 440, 96, 0.3], ['gummy', 850, 430, 90, 0],
      ['lolli', 230, 620, 75, 0], ['lolli', 1020, 620, 75, 0], ['cookie', 330, 960, 95, 0], ['gummy', 930, 960, 90, 0], ['cup_pink', 280, 760, 95, 0],
      ['cup_choc', 980, 780, 95, 0], ['cookie', 470, 620, 95, 0], ['ramp', 420, 830, 90, 0], ['ramp', 830, 540, 90, 3.14159]
    ]
  },
  strawberry: {
    floorFile: 'art-floor-berry.js', obstFile: 'art-obst-berry.js', wall: { cx: 627, cz: 621, hx: 504, hz: 489, r: 30 },   // user's strawberry floor: tiles span x 123..1131, y 133..1110
    name: 'Strawberry Land', look: 'berry', grass: '#e0709a',
    pads: [[625, 270], [250, 400], [1000, 400], [330, 760], [930, 760], [625, 1055]],
    propsLite: [
      ['sb_strawberry', 430, 215, 95, 0], ['sb_cone', 820, 215, 95, 0], ['sb_cake', 215, 640, 95, 0], ['sb_jar', 1035, 640, 95, 0], ['sb_wafer', 300, 930, 95, 0], ['sb_cream', 950, 930, 95, 0],
      ['ramp', 625, 560, 90, 0], ['ramp', 300, 520, 90, 1.5708]
    ],
    props: [
      ['sb_strawberry', 430, 215, 95, 0], ['sb_strawberry', 820, 215, 95, 0], ['sb_wafer', 625, 430, 96, 1.5708], ['sb_cone', 380, 520, 75, 0], ['sb_cone', 870, 520, 75, 0],
      ['sb_cake', 215, 640, 95, 0], ['sb_cake', 1035, 640, 95, 0], ['sb_macaron', 460, 700, 90, 0], ['sb_macaron', 790, 700, 90, 0], ['sb_jar', 230, 930, 95, 0],
      ['sb_jar', 1020, 930, 95, 0], ['sb_cream', 420, 1050, 95, 0], ['sb_cream', 830, 1050, 95, 0], ['ramp', 625, 560, 90, 0], ['ramp', 300, 520, 90, 1.5708]
    ]
  }
};
