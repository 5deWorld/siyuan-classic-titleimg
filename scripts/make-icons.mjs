/**
 * 生成插件图标 icon.png（160x160），不依赖任何图像库。
 * 运行：node scripts/make-icons.mjs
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
    ihdr[8] = 8;  // 8 bit
    ihdr[9] = 6;  // RGBA
    const stride = width * 4 + 1;
    const raw = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
        raw[y * stride] = 0; // filter: none
        rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
    }
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk("IHDR", ihdr),
        chunk("IDAT", zlib.deflateSync(raw, {level: 9})),
        chunk("IEND", Buffer.alloc(0)),
    ]);
};

const canvas = (width, height) => ({width, height, data: Buffer.alloc(width * height * 4)});
const mix = (a, b, t) => a.map((value, index) => Math.round(value + (b[index] - value) * t));

const setPixel = (target, x, y, color) => {
    if (x < 0 || y < 0 || x >= target.width || y >= target.height) {
        return;
    }
    const [r, g, b, a = 255] = color;
    if (a <= 0) {
        return;
    }
    const index = (y * target.width + x) * 4;
    const src = a / 255;
    const dst = target.data[index + 3] / 255;
    const out = src + dst * (1 - src);
    target.data[index] = Math.round((r * src + target.data[index] * dst * (1 - src)) / out);
    target.data[index + 1] = Math.round((g * src + target.data[index + 1] * dst * (1 - src)) / out);
    target.data[index + 2] = Math.round((b * src + target.data[index + 2] * dst * (1 - src)) / out);
    target.data[index + 3] = Math.round(out * 255);
};

const paint = (target, x0, y0, x1, y1, shader) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(target.height, Math.ceil(y1)); y++) {
        for (let x = Math.max(0, Math.floor(x0)); x < Math.min(target.width, Math.ceil(x1)); x++) {
            setPixel(target, x, y, shader(x, y));
        }
    }
};

const icon = canvas(160, 160);
const from = [124, 92, 214];
const to = [251, 194, 235];

// 上半部分：旧版风格的渐变 + 斜向纹理，代表题头图
paint(icon, 0, 0, 160, 76, (x, y) => {
    let color = mix(from, to, (x + y) / 230);
    if ((x + y) % 26 < 3) {
        color = mix(color, [255, 255, 255], 0.38);
    }
    return [...color, 255];
});
// 太阳
paint(icon, 100, 18, 132, 50, (x, y) =>
    (x - 116) ** 2 + (y - 34) ** 2 <= 14 ** 2 ? [255, 255, 255, 235] : [0, 0, 0, 0]);
// 题头图与正文的分界
paint(icon, 0, 74, 160, 78, () => [255, 255, 255, 235]);
paint(icon, 0, 78, 160, 160, () => [252, 252, 254, 255]);
// 正文占位行
for (const [x0, y, width] of [[22, 92, 116], [22, 110, 96], [22, 128, 68]]) {
    paint(icon, x0, y, x0 + width, y + 6, () => [166, 158, 190, 255]);
}

writeFileSync(path.join(pluginRoot, "icon.png"), encodePNG(icon.width, icon.height, icon.data));
console.log("已生成 icon.png (160x160)");
