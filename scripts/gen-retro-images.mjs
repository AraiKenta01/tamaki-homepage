// 平成の個人サイト風の装飾画像を生成する（依存なし、Node標準のzlibだけでPNGを書く）。
// 生成物はコミットする。画像を作り直すときだけ `node scripts/gen-retro-images.mjs` を実行する。
//   public/images/retro/wallpaper.png    背景の壁紙（「Yuri Tamaki ♪」のドット文字を互い違いに並べたタイル）
//   public/images/retro/rainbow-line.png 区切り用の虹色ライン
//   public/images/retro/counter-0.png〜counter-9.png 来客カウンターの7セグ数字（1桁1ファイル。
//     横並びのスプライトにすると、画面倍率が整数でない端末で隣の桁がはみ出して見えるため）
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const OUT_DIR = "public/images/retro";

// --- PNG（パレット形式）を書く ---
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
/** pixels: パレット番号の2次元配列、palette: [[r,g,b], ...] */
function writePng(path, pixels, palette) {
  const height = pixels.length;
  const width = pixels[0].length;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // ビット深度
  ihdr[9] = 3; // パレット形式
  const raw = Buffer.concat(pixels.map((row) => Buffer.from([0, ...row])));
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("PLTE", Buffer.from(palette.flat())),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
  console.log(`${path}: ${width}x${height}, ${png.length} bytes`);
}

// --- 5x7のドットフォント（必要な文字だけ） ---
const FONT = {
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "♪": ["00110", "00101", "00100", "00100", "01100", "11100", "11000"],
};

function drawText(canvas, text, x0, y0, color, scale) {
  let x = x0;
  for (const ch of text) {
    const glyph = FONT[ch];
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] !== "1") continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const px = (x + gx * scale + sx) % canvas[0].length;
            const py = (y0 + gy * scale + sy) % canvas.length;
            canvas[py][px] = color;
          }
        }
      }
    }
    x += 6 * scale;
  }
}

mkdirSync(OUT_DIR, { recursive: true });

// 壁紙: 薄い黄色の地に薄いピンクの文字。本文（黒）を直接載せても十分読める薄さにする。
{
  const text = "Yuri Tamaki ♪ ";
  const scale = 2;
  const width = [...text].length * 6 * scale;
  const height = 40;
  const canvas = Array.from({ length: height }, () => Array(width).fill(0));
  drawText(canvas, text, 0, 3, 1, scale);
  drawText(canvas, text, width / 2, 23, 2, scale); // 2段目は半分ずらし、色も変える
  writePng(`${OUT_DIR}/wallpaper.png`, canvas, [
    [255, 255, 204], // 地: 薄い黄色
    [255, 153, 204], // 文字1: ピンク
    [153, 204, 255], // 文字2: 水色
  ]);
}

// 虹色ライン: 赤→橙→黄→緑→青→藍→紫を横に並べ、上下1pxを白で縁取る。
{
  const colors = [
    [255, 0, 0],
    [255, 128, 0],
    [255, 255, 0],
    [0, 192, 0],
    [0, 0, 255],
    [75, 0, 130],
    [200, 0, 200],
  ];
  const band = 16;
  const width = colors.length * band;
  const height = 6;
  const canvas = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      y === 0 || y === height - 1 ? 0 : 1 + Math.floor(x / band),
    ),
  );
  writePng(`${OUT_DIR}/rainbow-line.png`, canvas, [[255, 255, 255], ...colors]);
}

// 7セグ数字: 1桁 12x20px、黒地に緑。点灯していないセグメントは暗い緑で描く（当時のカウンター画像風）。
{
  const W = 12;
  const H = 20;
  // セグメント a b c d e f g の点灯パターン
  const DIGITS = [
    "1111110",
    "0110000",
    "1101101",
    "1111001",
    "0110011",
    "1011011",
    "1011111",
    "1110000",
    "1111111",
    "1111011",
  ];
  DIGITS.forEach((pattern, d) => {
    const canvas = Array.from({ length: H }, () => Array(W).fill(0));
    const fill = (x0, y0, w, h, c) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) canvas[y][x] = c;
    };
    const seg = (i) => (pattern[i] === "1" ? 2 : 1);
    fill(3, 1, 6, 2, seg(0)); // a
    fill(9, 3, 2, 6, seg(1)); // b
    fill(9, 11, 2, 6, seg(2)); // c
    fill(3, 17, 6, 2, seg(3)); // d
    fill(1, 11, 2, 6, seg(4)); // e
    fill(1, 3, 2, 6, seg(5)); // f
    fill(3, 9, 6, 2, seg(6)); // g
    writePng(`${OUT_DIR}/counter-${d}.png`, canvas, [
      [0, 0, 0],
      [0, 51, 0],
      [0, 255, 0],
    ]);
  });
}
