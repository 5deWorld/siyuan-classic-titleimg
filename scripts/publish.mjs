/**
 * 构建思源社区集市用的 dist/package.zip，并在本地复现 bazaar PR Check 的主要校验。
 *
 *   node scripts/publish.mjs --check
 *       只校验清单与待打包文件，不生成 zip
 *   node scripts/publish.mjs --owner=你的GitHub用户名
 *       替换 plugin.json 的 url 占位符（写回磁盘）并生成 dist/package.zip
 *   node scripts/publish.mjs
 *       用当前 plugin.json 生成 dist/package.zip
 *   node scripts/publish.mjs --owner=xxx --no-manifest
 *       只在打包内容里替换 owner，不修改磁盘上的 plugin.json（供 CI 使用）
 *
 * 校验规则对照 siyuan-note/bazaar 的 rules/ 与 actions/check/：
 * 必需文件、清单字段白名单、url/version/readme、icon/preview 大小与格式、
 * zip 路径分隔符、点开头条目、*.tmp、符号链接、包根判定。
 */
import {readFileSync, writeFileSync, existsSync, statSync, mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import zlib from "node:zlib";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Map();
for (const arg of process.argv.slice(2)) {
    const matched = /^--([^=]+)(?:=(.*))?$/.exec(arg);
    if (matched) {
        args.set(matched[1], matched[2] === undefined ? true : matched[2]);
    } else {
        args.set(arg, true);
    }
}

const problems = [];
const warnings = [];
const report = (level, message) => {
    console.log(`  [${level}] ${message}`);
    if (level === "FAIL") problems.push(message);
    if (level === "WARN") warnings.push(message);
};
const ok = (m) => report("OK", m);
const fail = (m) => report("FAIL", m);
const warn = (m) => report("WARN", m);

// ---------------------------------------------------------------- 清单读取

console.log("=== 本地集市校验（对照 siyuan-note/bazaar PR Check）===\n");
const manifestPath = path.join(root, "plugin.json");
let manifest;
try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    ok("plugin.json 是合法 JSON");
} catch (error) {
    fail(`无法解析 plugin.json：${error.message}`);
    process.exit(1);
}

const owner = args.get("owner");
const repoName = "siyuan-classic-titleimg";
if (owner) {
    const replaced = String(manifest.url || "").replace(
        /^(https:\/\/github\.com\/)[^/]+(\/[^/]+\/?)$/i,
        (_, prefix, suffix) => prefix + owner + suffix.replace(/^\/[^/]+/, "/" + repoName),
    );
    if (!/^https:\/\/github\.com\/[^/]+\/siyuan-classic-titleimg$/i.test(replaced)) {
        fail(`无法把 url 改写为 https://github.com/${owner}/${repoName}，当前值：${manifest.url}`);
    } else {
        manifest.url = replaced;
        if (args.has("no-manifest")) {
            ok(`打包内容使用 url = ${replaced}（未写回磁盘）`);
        } else {
            writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
            ok(`已写回 plugin.json：url = ${replaced}`);
        }
    }
}

// ---------------------------------------------------------------- 打包文件

const INCLUDE = [
    "plugin.json",
    "index.js",
    "index.css",
    "icon.png",
    "preview.png",
    "README.md",
    "README.zh-CN.md",
    "LICENSE",
    "i18n/en.json",
    "i18n/en_US.json",
    "i18n/zh_CN.json",
];

const files = new Map();
for (const name of INCLUDE) {
    const full = path.join(root, name);
    if (!existsSync(full) || !statSync(full).isFile()) {
        fail(`缺少待打包文件 ${name}`);
        continue;
    }
    files.set(name, readFileSync(full));
}
if (files.has("plugin.json") && owner) {
    files.set("plugin.json", Buffer.from(JSON.stringify(manifest, null, 2) + "\n", "utf8"));
}
ok(`待打包文件 ${files.size} 个（源码、脚本、.github 不进包）`);

// ---------------------------------------------------------------- 清单校验（对照 rules/manifest.go）

const ALLOWED_KEYS = new Set([
    "name", "author", "url", "version", "displayName", "description", "readme",
    "icon", "preview", "funding", "keywords", "minAppVersion",
    "backends", "frontends", "kernels", "bootAppearances",
    "disabledInPublish", "settingsWindow", "publish",
]);
const semver = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

const unknown = Object.keys(manifest).filter(key => !ALLOWED_KEYS.has(key));
unknown.length ? fail(`plugin.json 含集市不允许的字段：${unknown.join(", ")}`) : ok("清单字段均在白名单内");

if (manifest.name === repoName) ok(`name = ${manifest.name}（与仓库名一致）`);
else fail(`name 应为 ${repoName}，当前为 ${manifest.name}`);

if (typeof manifest.author === "string" && manifest.author.trim()) ok(`author = ${manifest.author}`);
else fail("author 必须是非空字符串");

const urlPattern = /^https:\/\/github\.com\/([^/]+)\/([^/]+)$/;
const urlMatch = urlPattern.exec(String(manifest.url || ""));
if (!urlMatch) {
    fail(`url 必须是 https://github.com/<owner>/${repoName}，当前为 ${manifest.url}`);
} else if (urlMatch[2] !== repoName) {
    fail(`url 中的仓库名应为 ${repoName}，当前为 ${urlMatch[2]}`);
} else if (/^YOUR_/i.test(urlMatch[1])) {
    warn(`url 里仍是占位符 ${urlMatch[1]}，发布前必须执行 --owner=你的GitHub用户名`);
} else {
    ok(`url = ${manifest.url}`);
}

if (typeof manifest.version === "string" && semver.test(manifest.version)) ok(`version = ${manifest.version}（语义化版本）`);
else fail(`version 必须是不带 v 前缀的语义化版本，当前为 ${manifest.version}`);

if (manifest.minAppVersion !== undefined) {
    if (typeof manifest.minAppVersion === "string" && semver.test(manifest.minAppVersion)) ok(`minAppVersion = ${manifest.minAppVersion}`);
    else fail(`minAppVersion 必须是语义化版本，当前为 ${manifest.minAppVersion}`);
}

for (const key of ["displayName", "description"]) {
    const value = manifest[key];
    if (value && typeof value === "object" && !Array.isArray(value) && value.default) ok(`${key} 含 default`);
    else fail(`${key} 必须是含 default 键的对象`);
}

const readme = manifest.readme;
if (!readme || typeof readme !== "object" || !readme.default) {
    fail("readme 必须是含 default 键的对象");
} else {
    let allFound = true;
    for (const [locale, fileName] of Object.entries(readme)) {
        if (typeof fileName !== "string" || !fileName || /^[/\\]|\.\.|[\\]/.test(fileName)) {
            fail(`readme.${locale} 的路径不合法：${fileName}`);
            allFound = false;
        } else if (!files.has(fileName)) {
            fail(`readme.${locale} 声明的 ${fileName} 不在 package.zip 中`);
            allFound = false;
        }
    }
    if (allFound) ok(`readme 全部 ${Object.keys(readme).length} 个语言文件均存在`);
}

const BACKENDS = new Set(["windows", "linux", "darwin", "ios", "android", "harmony", "docker", "all"]);
const FRONTENDS = new Set(["desktop", "desktop-window", "mobile", "browser-desktop", "browser-mobile", "all"]);
for (const [key, allowed] of [["backends", BACKENDS], ["frontends", FRONTENDS], ["kernels", BACKENDS]]) {
    const value = manifest[key];
    if (value === undefined) continue;
    if (!Array.isArray(value) || value.some(v => !allowed.has(v))) {
        fail(`${key} 含非法取值：${JSON.stringify(value)}`);
    } else if (value.includes("all") && value.length > 1) {
        fail(`${key} 中 "all" 不能与其它取值混用`);
    } else {
        ok(`${key} = ${JSON.stringify(value)}`);
    }
}

if (Array.isArray(manifest.keywords) && manifest.keywords.every(v => typeof v === "string")) ok(`keywords ${manifest.keywords.length} 项`);
else fail("keywords 必须是字符串数组");

// ---------------------------------------------------------------- 图片与 LICENSE

const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
for (const [key, limit] of [["icon", 64 * 1024], ["preview", 512 * 1024]]) {
    const fileName = manifest[key];
    if (!fileName) continue;
    if (typeof fileName !== "string" || /[/\\]/.test(fileName)) {
        fail(`${key} 必须是包根文件名，当前为 ${fileName}`);
        continue;
    }
    const data = files.get(fileName);
    if (!data) {
        fail(`${key} 声明的 ${fileName} 不在 package.zip 中`);
        continue;
    }
    if (data.length > limit) fail(`${fileName} 为 ${data.length} 字节，超过 ${limit} 字节上限`);
    else if (!data.subarray(0, 8).equals(PNG_MAGIC)) fail(`${fileName} 不是 PNG（内容需与扩展名一致）`);
    else ok(`${fileName}：${data.length} 字节，PNG，未超 ${limit / 1024} KiB`);
}

const license = files.get("LICENSE");
if (license && license.length > 0) ok(`LICENSE：${license.length} 字节（仓库根目录也需保留一份）`);
else fail("缺少非空 LICENSE（PR Check 会检查仓库根目录的 LICENSE / LICENSE.txt）");

// ---------------------------------------------------------------- 包内条目校验（对照 rules/zip.go、syncignore.go、root.go）

const REQUIRED_ROOT = ["README.md", "plugin.json", "index.js"];
for (const name of REQUIRED_ROOT) {
    files.has(name) ? ok(`包根必需文件 ${name}`) : fail(`package.zip 包根缺少 ${name}`);
}

for (const name of files.keys()) {
    const parts = name.split("/");
    if (name.includes("\\")) fail(`条目路径含反斜杠：${name}`);
    else if (name.startsWith("/")) fail(`条目路径为绝对路径：${name}`);
    else if (parts.includes("..")) fail(`条目路径含 ..：${name}`);
    else if (parts.some(p => p.startsWith("."))) fail(`条目以 . 开头（数据同步会忽略）：${name}`);
    else if (name.endsWith(".tmp")) fail(`条目为 *.tmp：${name}`);
    else if (/data\/storage\/(local|recent-doc|ref-used)\.json$/.test(name)) fail(`条目命中同步忽略规则：${name}`);
}

// ---------------------------------------------------------------- ZIP 构建（无第三方依赖）

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        table[n] = c >>> 0;
    }
    return table;
})();
const crc32 = (buffer) => {
    let c = 0xFFFFFFFF;
    for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
};

const buildZip = (entries) => {
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
    const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
    const parts = [];
    const central = [];
    let offset = 0;

    for (const [name, raw] of entries) {
        const nameBuf = Buffer.from(name, "utf8");
        // ZIP method 8 使用 raw DEFLATE，不能用带 zlib 头尾的 deflateSync
        const compressed = zlib.deflateRawSync(raw, {level: 9});
        const crc = crc32(raw);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(0, 6);
        local.writeUInt16LE(8, 8);
        local.writeUInt16LE(dosTime, 10);
        local.writeUInt16LE(dosDate, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(compressed.length, 18);
        local.writeUInt32LE(raw.length, 22);
        local.writeUInt16LE(nameBuf.length, 26);
        local.writeUInt16LE(0, 28);
        parts.push(local, nameBuf, compressed);

        const cd = Buffer.alloc(46);
        cd.writeUInt32LE(0x02014b50, 0);
        cd.writeUInt16LE(0x0314, 4);   // CreatorVersion: Unix + 2.0，保证 Mode() 判定为普通文件
        cd.writeUInt16LE(20, 6);
        cd.writeUInt16LE(0, 8);
        cd.writeUInt16LE(8, 10);
        cd.writeUInt16LE(dosTime, 12);
        cd.writeUInt16LE(dosDate, 14);
        cd.writeUInt32LE(crc, 16);
        cd.writeUInt32LE(compressed.length, 20);
        cd.writeUInt32LE(raw.length, 24);
        cd.writeUInt16LE(nameBuf.length, 28);
        cd.writeUInt16LE(0, 30);
        cd.writeUInt16LE(0, 32);
        cd.writeUInt16LE(0, 34);
        cd.writeUInt16LE(0, 36);
        cd.writeUInt32LE((0o100644 << 16) >>> 0, 38); // 普通文件 0644，避免符号链接判定失败
        cd.writeUInt32LE(offset, 42);
        central.push(Buffer.concat([cd, nameBuf]));
        offset += local.length + nameBuf.length + compressed.length;
    }

    const centralBuf = Buffer.concat(central);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(centralBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);
    return Buffer.concat([...parts, centralBuf, eocd]);
};

const readZipEntries = (buf) => {
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("找不到 ZIP 结束记录");
    const count = buf.readUInt16LE(eocd + 10);
    let cursor = buf.readUInt32LE(eocd + 16);
    const list = [];
    for (let i = 0; i < count; i++) {
        if (buf.readUInt32LE(cursor) !== 0x02014b50) throw new Error("中央目录损坏");
        const nameLen = buf.readUInt16LE(cursor + 28);
        const extraLen = buf.readUInt16LE(cursor + 30);
        const commentLen = buf.readUInt16LE(cursor + 32);
        const mode = (buf.readUInt32LE(cursor + 38) >>> 16) & 0o170000;
        list.push({
            name: buf.toString("utf8", cursor + 46, cursor + 46 + nameLen),
            mode,
        });
        cursor += 46 + nameLen + extraLen + commentLen;
    }
    return list;
};

// ---------------------------------------------------------------- 输出

if (problems.length) {
    console.log(`\n发现 ${problems.length} 个必须修复的问题：`);
    for (const item of problems) console.log(`  - ${item}`);
    process.exit(1);
}
console.log(`  校验通过（${warnings.length} 条提醒）`);

if (args.has("check")) {
    console.log("\n--check 模式：未生成 package.zip");
    process.exit(0);
}

const zipBuffer = buildZip([...files.entries()]);
const entries = readZipEntries(zipBuffer);
for (const entry of entries) {
    if (entry.mode !== 0o100000) fail(`条目 ${entry.name} 不是普通文件（mode=${entry.mode.toString(8)}）`);
}
if (problems.length) process.exit(1);
ok(`生成的 zip 含 ${entries.length} 个普通文件条目，路径均为 /`);

const topLevel = new Set(entries.map(e => e.name.split("/")[0]));
if (topLevel.size > 0 && !entries.some(e => !e.name.includes("/"))) {
    fail("zip 根下没有任何文件，包根判定会失败");
} else {
    ok("zip 根下直接是包文件（包根判定不会歧义）");
}

const distDir = path.join(root, "dist");
mkdirSync(distDir, {recursive: true});
const outPath = path.join(distDir, "package.zip");
writeFileSync(outPath, zipBuffer);
const sha = createHash("sha256").update(zipBuffer).digest("hex");
console.log(`\n已生成 ${path.relative(root, outPath)}`);
console.log(`  大小：${zipBuffer.length} 字节`);
console.log(`  SHA-256：${sha}`);
console.log(`  条目：${entries.map(e => e.name).join(", ")}`);
if (warnings.length) {
    console.log("\n提醒：");
    for (const item of warnings) console.log(`  - ${item}`);
}
