/**
 * 从 SiYuan 源码提取旧版题头图 CSS 数据，并生成可直接安装的 index.js。
 *
 * 用法：node scripts/build.mjs [--check]
 *   --check  只校验数据一致性，不写文件
 *
 * 数据来源：siyuan/app/src/protyle/header/Background.ts 的 `const bgs = [...]`
 * 校验基线：git tag v3.7.1 的同名数组（逐条字符串比较）
 */
import {readFileSync, writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import path from "node:path";
import {fileURLToPath} from "node:url";

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siyuanRoot = path.resolve(pluginRoot, "../siyuan");
const SOURCE_REL = "app/src/protyle/header/Background.ts";
const LEGACY_TAG = "v3.7.1";
const PLACEHOLDER = "/* __CLASSIC_BGS__ */";

/** 截取 `const bgs = [ ... ];` 并按 JS 数组字面量求值 */
const extractBgs = (source) => {
    const marker = source.indexOf("const bgs = [");
    if (marker < 0) {
        throw new Error("未找到 `const bgs = [`，SiYuan 源码结构可能已变化");
    }
    const open = source.indexOf("[", marker);
    const close = source.indexOf("\n];", open);
    if (open < 0 || close < 0) {
        throw new Error("无法定位 bgs 数组的结束位置");
    }
    const literal = source.slice(open, close + 2);
    const value = new Function(`return ${literal};`)();
    if (!Array.isArray(value)) {
        throw new Error("bgs 解析结果不是数组");
    }
    return value;
};

const headSource = readFileSync(path.join(siyuanRoot, SOURCE_REL), "utf8");
const legacySource = execFileSync("git", ["show", `${LEGACY_TAG}:${SOURCE_REL}`], {
    cwd: siyuanRoot,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
});
const headCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
    cwd: siyuanRoot,
    encoding: "utf8",
}).trim();

const current = extractBgs(headSource);
const legacy = extractBgs(legacySource);

const diff = [];
for (let i = 0; i < Math.max(current.length, legacy.length); i++) {
    if (current[i] !== legacy[i]) {
        diff.push(i);
    }
}
const digest = createHash("sha256").update(JSON.stringify(current)).digest("hex").slice(0, 16);

console.log(`HEAD(${headCommit}) 条数: ${current.length}`);
console.log(`${LEGACY_TAG} 条数: ${legacy.length}`);
console.log(`逐条差异: ${diff.length}${diff.length ? ` -> 索引 ${diff.join(", ")}` : "（完全一致）"}`);
console.log(`数据指纹: ${digest}`);

if (diff.length || current.length !== legacy.length) {
    console.error("\n校验失败：当前源码与 v3.7.1 的 bgs 数组不一致，请人工复核后再构建。");
    process.exit(1);
}

if (process.argv.includes("--check")) {
    process.exit(0);
}

const template = readFileSync(path.join(pluginRoot, "src/main.js"), "utf8");
if (!template.includes(PLACEHOLDER)) {
    throw new Error(`src/main.js 中缺少占位符 ${PLACEHOLDER}`);
}
const banner = `// 由 scripts/build.mjs 生成，请勿手工修改本段数据。
// 来源: siyuan ${headCommit} ${SOURCE_REL}
// 校验: 与 v3.7.1 逐条一致，共 ${current.length} 条，sha256 前缀 ${digest}`;
const dataCode = `${banner}\nconst CLASSIC_BGS = ${JSON.stringify(current, null, 4)};`;
writeFileSync(path.join(pluginRoot, "index.js"), template.replace(PLACEHOLDER, dataCode), "utf8");
console.log(`\n已生成 ${path.join(pluginRoot, "index.js")}`);
