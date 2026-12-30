// Flat sushi illustrations, all drawn in a 200 x 150 box.
const rice = (d) => `<path d="${d}" fill="#fffefa"/>`;
const grains = (points) =>
  `<g stroke="#d9dccb" stroke-width="3" stroke-linecap="round">${points
    .map(([x, y, a]) => `<path d="M-4 0H4" transform="translate(${x} ${y}) rotate(${a})"/>`)
    .join("")}</g>`;
const shadow = (cx = 100, rx = 78) => `<ellipse cx="${cx}" cy="134" rx="${rx}" ry="7" fill="#13251e" opacity=".14"/>`;
const riceBed =
  rice("M26 100C24 78 48 70 100 70s76 8 74 30c-1 22-16 32-74 32s-73-10-74-32Z") +
  grains([[44, 108, 20], [62, 120, -15], [84, 113, 10], [106, 122, -8], [128, 112, 25], [148, 119, -20], [160, 104, 40]]);

const art = {
  nigiri: `${shadow()}${riceBed}
    <path d="M14 92C16 54 52 30 104 30c50 0 80 20 84 56 1 12-9 15-20 9-20-10-40-13-66-13-28 0-46 5-66 17-12 7-23 5-22-7Z" fill="#ff7a52"/>
    <g fill="none" stroke="#ffd3c2" stroke-width="5" stroke-linecap="round"><path d="M42 54c12 8 18 20 18 32M70 38c14 10 22 26 22 42M102 34c14 10 23 27 24 46M134 37c13 10 21 26 23 46"/></g>`,
  maki: `${shadow(100, 70)}
    <path d="M34 62v40c0 18 28 32 66 32s66-14 66-32V62Z" fill="#1c3a2f"/>
    <path d="M50 88v26M72 98v28M128 98v28M150 88v26" stroke="#2c5546" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="100" cy="60" rx="66" ry="36" fill="#1c3a2f"/><ellipse cx="100" cy="59" rx="57" ry="29" fill="#fffefa"/>
    ${grains([[56, 56, 30], [68, 74, -20], [84, 39, 10], [118, 40, -15], [138, 48, 35], [140, 68, -30], [116, 80, 12], [88, 81, -8]])}
    <path d="M76 54c8-10 28-12 36-4 6 8 2 18-10 20-16 3-34-4-26-16Z" fill="#ff7a52"/><path d="M84 58c6-6 14-7 20-4" stroke="#ffd3c2" stroke-width="4" stroke-linecap="round" fill="none"/>
    <path d="M112 50c10-2 18 4 16 12-2 7-12 10-18 6 5-5 6-12 2-18Z" fill="#8fb04a"/>`,
  tamago: `${shadow()}${riceBed}
    <path d="M22 52c0-9 6-14 16-14h124c10 0 16 5 16 14v26c0 8-6 13-16 13H38c-10 0-16-5-16-13Z" fill="#ffc93f"/>
    <path d="M22 52c0-9 6-14 16-14h124c10 0 16 5 16 14v5H22Z" fill="#ffdc7a"/>
    <path d="M38 70h36M128 76h32M132 66h18" stroke="#e8a51e" stroke-width="4" stroke-linecap="round"/>
    <path d="M86 38h30v53c0 14 0 28-1 40-10 1-19 1-28 0-1-12-1-26-1-40Z" fill="#1c3a2f"/>`,
  gunkan: `${shadow(100, 72)}
    <path d="M30 66c0-16 30-26 70-26s70 10 70 26v42c0 16-30 26-70 26s-70-10-70-26Z" fill="#1c3a2f"/>
    <path d="M48 92v26M74 102v24M126 102v24M152 92v26" stroke="#2c5546" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="100" cy="63" rx="62" ry="20" fill="#fffefa"/>
    ${[[58, 54], [80, 60], [104, 63], [128, 60], [146, 53], [68, 40], [90, 44], [114, 45], [136, 40], [82, 28], [104, 27], [124, 29]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#f4502c"/><circle cx="${x}" cy="${y}" r="10" fill="#ff7f4d"/><circle cx="${x - 4}" cy="${y - 4}" r="3" fill="#ffe3d3"/>`)
      .join("")}`,
  onigiri: `${shadow(100, 66)}
    ${rice("M82 24c8-13 28-13 36 0l50 82c9 15 0 28-17 28H49c-17 0-26-13-17-28Z")}
    ${grains([[96, 34, 20], [84, 54, -20], [112, 56, 30], [98, 70, 0], [70, 80, 35], [130, 82, -25], [50, 108, 15], [150, 110, -15]])}
    <path d="M70 90h60v44H70Z" fill="#1c3a2f"/><path d="M82 100v24M100 98v26M118 100v24" stroke="#2c5546" stroke-width="3" stroke-linecap="round"/>`,
  temaki: `${shadow(98, 44)}
    <path d="M118 20c8-14 26-10 24 6l-6 40-26-6Z" fill="#8fb04a"/>
    <path d="M62 24c-2-14 16-20 24-8l20 40-32 12Z" fill="#ff7a52"/><path d="M72 22l14 30" stroke="#ffd3c2" stroke-width="5" stroke-linecap="round"/>
    ${rice("M40 58c0-20 24-26 36-16 8-12 32-12 40 0 14-8 42 0 40 20 0 16-24 26-58 26S40 76 40 58Z")}
    ${grains([[56, 56, 20], [76, 60, -20], [98, 54, 10], [120, 60, -15], [140, 60, 30]])}
    <path d="M34 60c30 18 96 20 130 2 4 6 2 12-2 18l-48 50c-6 6-16 6-20-1L34 74c-3-5-3-10 0-14Z" fill="#1c3a2f"/>
    <path d="M36 62l78 68" stroke="#2c5546" stroke-width="4" stroke-linecap="round"/>`,
};

export const SUSHI = { nigiri: "Nigiri", maki: "Maki", tamago: "Tamago", gunkan: "Gunkan", onigiri: "Onigiri", temaki: "Temaki" };

export const sushiSvg = (kind) =>
  `<svg viewBox="0 0 200 150" aria-hidden="true">${art[kind] ?? art.nigiri}</svg>`;
