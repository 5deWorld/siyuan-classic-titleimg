/**
 * 冒烟测试：在 jsdom 中模拟 SiYuan 的 DOM 与插件 API，验证注入、渲染、写入全流程。
 *
 *   npm i -D jsdom            # 或用 JSDOM_MODULE 指向已安装的 jsdom
 *   node scripts/smoke-test.mjs
 */
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import path from "node:path";
import {fileURLToPath} from "node:url";

const require = createRequire(import.meta.url);
const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let JSDOM;
for (const candidate of [process.env.JSDOM_MODULE, "jsdom"].filter(Boolean)) {
    try {
        ({JSDOM} = require(candidate));
        break;
    } catch (error) {
        // 尝试下一个候选路径
    }
}
if (!JSDOM) {
    console.error("找不到 jsdom，请先执行 npm i -D jsdom，或用 JSDOM_MODULE 指定路径");
    process.exit(1);
}

const ROOT_ID = "20261127150000-test0001";
const dom = new JSDOM(`<!DOCTYPE html><body>
<div class="protyle-background" data-node-id="${ROOT_ID}">
  <div class="protyle-background__img">
    <img src="data:image/png;base64,test">
    <div class="protyle-icons">
      <span class="protyle-icon protyle-icon--first" data-type="upload"></span>
      <span class="protyle-icon" data-type="show-random"></span>
      <span class="protyle-icon" data-type="random-cover"></span>
      <span class="protyle-icon" data-type="position"></span>
      <span class="protyle-icon protyle-icon--last" data-type="remove"></span>
    </div>
  </div>
  <div class="protyle-background__action">
    <button data-type="tag"></button>
    <button data-type="icon"></button>
    <button data-type="random"></button>
  </div>
</div>
</body>`, {runScripts: "outside-only", pretendToBeVisual: true});
const {window} = dom;
const {document} = window;
const backgroundEl = document.querySelector(".protyle-background");

let passed = 0;
const assert = (condition, message) => {
    if (!condition) {
        throw new Error("FAIL: " + message);
    }
    console.log("  ✓ " + message);
    passed++;
};
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const click = element => element.dispatchEvent(new window.MouseEvent("click", {bubbles: true, cancelable: true}));

// --- 模拟 SiYuan 运行时 -----------------------------------------------------
const calls = {fetchPost: [], showMessage: [], render: 0};

class Plugin {
    constructor(options) {
        this.name = options.name;
        this.i18n = options.i18n || {};
        this.data = {};
    }

    async loadData(name) {
        return this.data[name] ?? null;
    }

    async saveData(name, value) {
        this.data[name] = value;
        return value;
    }
}

class Dialog {
    constructor(options) {
        this.element = document.createElement("div");
        this.element.innerHTML = `<div class="b3-dialog"><div class="b3-dialog__scrim"></div><div class="b3-dialog__container">
    <div class="b3-dialog__header">${options.title || ""}</div>
    <div class="b3-dialog__body">${options.content}</div>
    <svg class="b3-dialog__close"></svg>
</div></div>`;
        document.body.appendChild(this.element);
        window.siyuan.dialogs.push(this);
    }

    destroy() {
        this.element.remove();
        const index = window.siyuan.dialogs.indexOf(this);
        if (index > -1) {
            window.siyuan.dialogs.splice(index, 1);
        }
    }
}

class Setting {
    constructor() {
        this.items = [];
    }

    addItem(item) {
        this.items.push(item);
        if (item.createActionElement) {
            item.actionElement = item.createActionElement();
        }
    }

    close() {
    }
}

const background = {
    element: backgroundEl,
    ial: {},
    render(ial, rootID) {
        calls.render++;
        this.ial = ial;
        this.lastRootID = rootID;
    },
};
const protyle = {protyle: {background, block: {rootID: ROOT_ID}}};
const siyuanAPI = {
    Plugin,
    Dialog,
    Setting,
    fetchPost: (url, payload) => calls.fetchPost.push({url, payload}),
    getAllEditor: () => [protyle],
    showMessage: text => calls.showMessage.push(text),
};

window.siyuan = {
    dialogs: [],
    menus: {menu: {remove() {}}},
    languages: {builtIn: "内置", random: "随机"},
};
if (!window.CSS) {
    window.CSS = {};
}
if (!window.CSS.escape) {
    window.CSS.escape = value => String(value).replace(/[^\w-]/g, char => "\\" + char);
}

// --- 以与 SiYuan loader 相同的方式执行 index.js ----------------------------
const code = readFileSync(path.join(pluginRoot, "index.js"), "utf8");
const dataStart = code.indexOf("const CLASSIC_BGS = ") + "const CLASSIC_BGS = ".length;
const dataEnd = code.indexOf(";\n", dataStart);
const BGS = JSON.parse(code.slice(dataStart, dataEnd));

const factory = window.eval(`(function anonymous(require, module, exports){${code}\n})`);
const moduleObj = {exports: {}};
factory(key => {
    if (key === "siyuan") {
        return siyuanAPI;
    }
    throw new Error("意外的 require: " + key);
}, moduleObj, moduleObj.exports);
const PluginClass = moduleObj.exports;

const run = async () => {
    console.log("\n[1] 加载与初始化");
    assert(typeof PluginClass === "function" && PluginClass.prototype instanceof Plugin, "插件导出继承 siyuan.Plugin 的类");
    assert(BGS.length === 74, "内置经典图案共 74 条");

    const plugin = new PluginClass({app: {}, name: "siyuan-classic-titleimg", displayName: "经典题头图", i18n: {}});
    await plugin.onload();
    plugin.onLayoutReady();
    await tick();
    assert(plugin.setting.items.length === 3, "设置面板生成 3 个开关");
    assert(backgroundEl.querySelector(".cti-classic-toolbar"), "题头图工具栏注入了经典图案按钮");
    assert(backgroundEl.querySelector('[data-type="show-random"]').nextElementSibling?.classList.contains("cti-classic-toolbar"),
        "按钮紧跟官方「内置」图标");

    console.log("\n[2] 官方图库分类");
    const gallery = document.createElement("div");
    gallery.setAttribute("data-key", "dialog-backgroundrandom");
    gallery.innerHTML = `<div class="b3-dialog"><div class="b3-dialog__body"><div class="b3-cover">
    <div class="b3-cover__tabs"><span class="b3-chip b3-chip--current" data-category="all" aria-pressed="true">全部</span></div>
    <div class="b3-cards b3-cover__cards"><div class="b3-card b3-cover__card" data-name="a.webp"></div></div>
</div></div></div>`;
    const galleryInstance = {element: gallery, destroy: () => gallery.remove()};
    window.siyuan.dialogs.push(galleryInstance);

    const body = gallery.querySelector(".b3-dialog__body");
    const tabs = gallery.querySelector(".b3-cover__tabs");
    const cards = gallery.querySelector(".b3-cover__cards");
    const allChip = tabs.querySelector('.b3-chip[data-category="all"]');
    // 模拟 coverPicker.ts 的官方 body 点击处理
    body.addEventListener("click", event => {
        const chip = event.target.closest(".b3-chip[data-category]");
        if (chip && tabs.contains(chip)) {
            tabs.querySelector(".b3-chip--current")?.classList.remove("b3-chip--current");
            chip.classList.add("b3-chip--current");
            cards.innerHTML = '<div class="b3-card b3-cover__card" data-name="b.webp"></div>';
        }
    });
    document.body.appendChild(gallery);
    await tick();
    const classicTab = tabs.querySelector(".cti-classic-tab");
    assert(classicTab, "官方图库注入了「经典图案」分类");

    click(classicTab);
    assert(cards.querySelectorAll(".cti-classic-card").length === 74, "经典分类渲染出 74 张 CSS 卡片");
    assert(classicTab.classList.contains("b3-chip--current") && !allChip.classList.contains("b3-chip--current"),
        "分类选中态与官方互斥");
    assert(cards.querySelector(".cti-classic-card").getAttribute("style").includes(BGS[0].slice(0, 40)),
        "卡片内联样式来自原始 CSS 定义");

    click(allChip);
    assert(cards.querySelectorAll(".cti-classic-card").length === 0 && cards.querySelector(".b3-cover__card"),
        "切回官方分类后恢复图片卡片");
    assert(!classicTab.classList.contains("b3-chip--current"), "官方分类恢复选中态");

    click(classicTab);
    assert(cards.querySelectorAll(".cti-classic-card").length === 74, "可再次切回经典分类");

    console.log("\n[3] 选择图案后的写入链路");
    click(cards.querySelectorAll(".cti-classic-card")[5]);
    assert(calls.render === 1, "调用了 Background.render()");
    assert(background.ial["title-img"] === BGS[5], "同步更新了 Background.ial");
    assert(background.lastRootID === ROOT_ID, "render 使用当前文档 rootID");
    assert(calls.fetchPost.length === 1 && calls.fetchPost[0].url === "/api/attr/setBlockAttrs", "调用了 setBlockAttrs");
    assert(calls.fetchPost[0].payload.id === ROOT_ID, "写入目标文档 ID 正确");
    assert(calls.fetchPost[0].payload.attrs["title-img"] === BGS[5], "写入的 title-img 与第 6 条 CSS 完全一致");
    assert(!gallery.isConnected, "选择后关闭了图库 dialog");

    console.log("\n[4] 独立选择器");
    calls.fetchPost.length = 0;
    click(backgroundEl.querySelector(".cti-classic-toolbar"));
    const picker = document.querySelector('[data-key="cti-classic-picker"]');
    assert(picker, "工具栏按钮打开独立选择器");
    assert(picker.querySelectorAll(".cti-classic-card").length === 74, "独立选择器渲染 74 张卡片");
    click(picker.querySelectorAll(".cti-classic-card")[73]);
    assert(calls.fetchPost[0]?.payload.attrs["title-img"] === BGS[73], "独立选择器写入最后一条 CSS");
    assert(!picker.isConnected, "选择后关闭独立选择器");

    console.log("\n[5] 随机按钮（设置开启后）");
    plugin.config.randomUsesClassic = true;
    calls.fetchPost.length = 0;
    const dice = backgroundEl.querySelector('[data-type="random-cover"]');
    const diceEvent = new window.MouseEvent("click", {bubbles: true, cancelable: true});
    dice.dispatchEvent(diceEvent);
    assert(diceEvent.defaultPrevented, "随机按钮的默认处理被拦截");
    assert(calls.fetchPost.length === 1 && BGS.includes(calls.fetchPost[0].payload.attrs["title-img"]),
        "随机结果是 74 条经典图案之一");

    console.log("\n[6] 卸载清理");
    plugin.onunload();
    assert(!document.querySelector(".cti-classic-toolbar"), "卸载后移除工具栏按钮");
    assert(!document.querySelector(".cti-classic-tab"), "卸载后移除图库分类");
    assert(calls.showMessage.length === 0, "全流程无异常提示");

    console.log(`\n全部通过：${passed} 项断言`);
};

run().catch(error => {
    console.error(error.message || error);
    process.exit(1);
});
