/**
 * 生成集市预览图 preview.png（1024x768），不依赖任何图像库。
 * 画面直接展示旧版 CSS 图案风格的缩略图，不含虚构的界面截图。
 * 运行：node scripts/make-preview.mjs
 */
import {writeFileSync} from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import {fileURLToPath} from "node:url";

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[n] = c >>> 0;
    }
    return table;
})();

const crc32 = (buffer) => {
    let c = 0xFFFFFFFF;
    for (const byte of buffer) {
        c = CRC_TABLE[(c ^ byte) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
};

const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length, 0);
    const name = Buffer.from(type, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0);
    return Buffer.concat([length, name, data, crc]);
};

const encodePNG = (width, height, rgba) => {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const stride = width * 4 + 1;
    const raw = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
        raw[y * stride] = 0;
        rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
    }
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk("IHDR", ihdr),
        chunk("IDAT", zlib.deflateSync(raw, {level: 9})),
        chunk("IEND", Buffer.alloc(0)),
    ]);
};

const W = 1024;
const H = 768;
const img = {width: W, height: H, data: Buffer.alloc(W * H * 4)};

const setPixel = (x, y, color) => {
    if (x < 0 || y < 0 || x >= W || y >= H || !color) {
        return;
    }
    const i = (y * W + x) * 4;
    img.data[i] = color[0];
    img.data[i + 1] = color[1];
    img.data[i + 2] = color[2];
    img.data[i + 3] = 255;
};

const paint = (x0, y0, x1, y1, shader) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y1)); y++) {
        for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) {
            setPixel(x, y, shader(x, y));
        }
    }
};

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, t))));

const roundRect = (x0, y0, x1, y1, r, color) => {
    paint(x0, y0, x1, y1, (x, y) => {
        const cx = Math.min(Math.max(x, x0 + r), x1 - r);
        const cy = Math.min(Math.max(y, y0 + r), y1 - r);
        return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
            ? (typeof color === "function" ? color(x, y) : color)
            : null;
    });
};

// 5x7 点阵字库，只覆盖预览图用到的字符
const FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

const drawText = (text, x, y, scale, color) => {
    let cursor = x;
    for (const char of text.toUpperCase()) {
        const glyph = FONT[char] || FONT[" "];
        for (let row = 0; row < 7; row++) {
            for (let col = 0; col < 5; col++) {
                if (glyph[row][col] === "1") {
                    paint(cursor + col * scale, y + row * scale,
                        cursor + (col + 1) * scale, y + (row + 1) * scale, () => color);
                }
            }
        }
        cursor += 6 * scale;
    }
};

// 背景
paint(0, 0, W, H, () => [241, 242, 248]);

// 顶部：模拟旧版 CSS 题头图
paint(0, 0, W, 132, (x, y) => {
    let color = mix([119, 88, 214], [251, 190, 232], (x + y * 0.5) / 1180);
    if ((x + y) % 34 < 3) {
        color = mix(color, [255, 255, 255], 0.30);
    }
    return color;
});
paint(790, 20, 870, 100, (x, y) =>
    (x - 830) ** 2 + (y - 60) ** 2 <= 32 ** 2 ? [255, 255, 255, 255] : null);
paint(0, 128, W, 132, () => [255, 255, 255]);

// 对话框阴影 + 主体
roundRect(62, 176, 974, 722, 16, [211, 213, 226]);
roundRect(56, 170, 968, 716, 16, [255, 255, 255]);

// 标题
drawText("CLASSIC TITLE IMAGES", 88, 198, 3, [43, 43, 61]);
drawText("74 LEGACY + 12 PREVIEW PATTERNS", 88, 234, 2, [116, 116, 138]);
paint(88, 266, 936, 268, () => [229, 230, 238]);

// 12 张图案缩略卡，与 src/main.js 的 PREVIEW_BGS 12 条一一对应（从左到右、从上到下）。
// shader 是这些 CSS 的像素级手绘版本；改动任一处时请同步另一处。
const swatches = [
    (u, v) => mix([124, 92, 214], [251, 194, 235], (u + v) / 2),
    (u, v) => mix([52, 152, 219], [135, 236, 214], u),
    (u, v, x, y) => (Math.floor((x + y) / 14) % 2 ? [225, 230, 246] : [255, 255, 255]),
    (u, v) => mix([255, 153, 102], [255, 224, 138], Math.hypot(u - 0.5, v - 0.5) * 1.4),
    (u, v, x, y) => ((Math.floor(x / 18) + Math.floor(y / 18)) % 2 ? [206, 226, 244] : [246, 250, 255]),
    (u, v, x, y) => ((x % 24 - 12) ** 2 + (y % 24 - 12) ** 2 < 26 ? [244, 172, 196] : [253, 240, 246]),
    (u) => mix([255, 99, 132], [120, 201, 255], (Math.sin(u * Math.PI * 3) + 1) / 2),
    (u, v, x, y) => (x % 22 < 2 || y % 22 < 2 ? [151, 208, 186] : [239, 250, 244]),
    (u, v) => mix([236, 252, 250], [86, 190, 202], Math.hypot(u - 0.5, v - 0.5) * 1.6),
    (u, v) => mix([168, 230, 170], [90, 130, 220], v),
    (u, v, x, y) => mix([255, 214, 165], [236, 142, 168], (Math.sin((x + y) / 16) + 1) / 2),
    (u, v, x, y) => {
        let c = mix([108, 122, 224], [214, 168, 240], u);
        return (x + y) % 18 < 2 ? mix(c, [255, 255, 255], 0.55) : c;
    },
];

const CARD_W = 200;
const CARD_H = 112;
const GAP = 16;
const START_X = 88;
const START_Y = 288;
swatches.forEach((shader, index) => {
    const col = index % 4;
    const row = Math.floor(index / 4);
    const x0 = START_X + col * (CARD_W + GAP);
    const y0 = START_Y + row * (CARD_H + GAP);
    const x1 = x0 + CARD_W;
    const y1 = y0 + CARD_H;
    roundRect(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 8, [223, 225, 234]);
    roundRect(x0, y0, x1, y1, 7, (x, y) => {
        const cx = Math.min(Math.max(x, x0 + 7), x1 - 7);
        const cy = Math.min(Math.max(y, y0 + 7), y1 - 7);
        if ((x - cx) ** 2 + (y - cy) ** 2 > 49) {
            return null;
        }
        return shader((x - x0) / CARD_W, (y - y0) / CARD_H, x - x0, y - y0);
    });
});

drawText("SIYUAN NOTE PLUGIN . V3.7.1", 88, 686, 1, [148, 148, 166]);

const out = path.join(pluginRoot, "preview.png");
writeFileSync(out, encodePNG(W, H, img.data));
console.log(`已生成 preview.png (${W}x${H})`);
