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
      <span class="protyle-icon fn__none" data-type="position"></span>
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
const previewMatch = code.match(/const PREVIEW_BGS = (\[[\s\S]*?\]);/);
const PREVIEW = previewMatch ? JSON.parse(previewMatch[1]) : [];
const ALL = BGS.concat(PREVIEW);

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
    assert(BGS.length === 74, "内置官方经典共 74 条");
    assert(PREVIEW.length === 12, "扩展经典新增 12 条");
    assert(PREVIEW.every(css => !css.includes("url(") && !css.includes('"') && !css.includes("\\") && !/\n/.test(css)),
        "新增 CSS 可安全写入 title-img / style 属性");
    assert(ALL.length === 86, "统一索引空间共 86 条");

    const plugin = new PluginClass({app: {}, name: "siyuan-classic-titleimg", displayName: "经典题头图", i18n: {}});
    await plugin.onload();
    plugin.onLayoutReady();
    await tick();
    assert(plugin.setting.items.length === 3, "设置面板生成 3 个设置项");
    assert(backgroundEl.querySelector(".cti-classic-toolbar"), "题头图工具栏注入了官方经典按钮");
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
    const tabChips = tabs.querySelectorAll(".cti-classic-tab");
    assert(tabChips.length === 2, "官方图库注入了「官方经典」与「扩展经典」两个分类");
    const classicTab = tabChips[0];
    const previewTab = tabChips[1];
    assert(classicTab.textContent === "官方经典", "第一个分类显示为「官方经典」");
    assert(previewTab.textContent === "扩展经典", "第二个分类显示为「扩展经典」");

    click(classicTab);
    assert(cards.querySelectorAll(".cti-classic-card").length === 74, "经典分类渲染出 74 张 CSS 卡片");
    assert(classicTab.classList.contains("b3-chip--current") && !allChip.classList.contains("b3-chip--current"),
        "分类选中态与官方互斥");
    assert(cards.querySelector(".cti-classic-card").getAttribute("style").includes(BGS[0].slice(0, 40)),
        "卡片内联样式来自原始 CSS 定义");

    console.log("\n[2b] 扩展经典分类");
    click(previewTab);
    const previewCards = cards.querySelectorAll(".cti-classic-card");
    assert(previewCards.length === 12, "扩展经典分类渲染出 12 张卡片");
    assert(Number(previewCards[0].dataset.index) === 74 && Number(previewCards[11].dataset.index) === 85,
        "扩展经典卡片使用 74-85 的统一索引");
    assert(previewCards[0].getAttribute("style").includes(PREVIEW[0].slice(0, 40)),
        "扩展经典卡片内联样式来自 PREVIEW_BGS");
    assert(previewTab.classList.contains("b3-chip--current") && !classicTab.classList.contains("b3-chip--current"),
        "两个插件分类的选中态互斥");
    click(classicTab);
    assert(cards.querySelectorAll(".cti-classic-card").length === 74, "可从扩展经典切回经典分类");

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
    assert(picker.querySelectorAll(".cti-classic-card").length === 86, "独立选择器渲染 74+12 共 86 张卡片");
    assert(picker.querySelectorAll(".cti-group-label").length === 2, "独立选择器含两个分组标题");
    click(picker.querySelectorAll(".cti-classic-card")[73]);
    assert(calls.fetchPost[0]?.payload.attrs["title-img"] === BGS[73], "独立选择器写入官方经典最后一条 CSS");
    assert(!picker.isConnected, "选择后关闭独立选择器");

    console.log("\n[4b] 扩展经典写入链路");
    calls.fetchPost.length = 0;
    click(backgroundEl.querySelector(".cti-classic-toolbar"));
    const picker2 = document.querySelector('[data-key="cti-classic-picker"]');
    const allCards = picker2.querySelectorAll(".cti-classic-card");
    assert(Number(allCards[74].dataset.index) === 74 && Number(allCards[85].dataset.index) === 85,
        "独立选择器中扩展经典索引连续");
    click(allCards[85]);
    assert(calls.fetchPost.length === 1 && calls.fetchPost[0].payload.attrs["title-img"] === PREVIEW[11],
        "点击最后一张扩展经典卡片写入 PREVIEW_BGS[11]");
    assert(background.ial["title-img"] === PREVIEW[11], "ial 同步为扩展经典 CSS");
    assert(!picker2.isConnected, "选择扩展经典后关闭独立选择器");

    console.log("\n[5] 骰子随机：四种模式");
    const modeSelect = plugin.setting.items[2].actionElement;
    assert(modeSelect?.tagName === "SELECT" && modeSelect.options.length === 4, "随机来源使用 4 项下拉框");
    assert(Array.from(modeSelect.options).map(option => option.value).join(",") ===
        "mixed,official,officialClassic,extendedClassic", "四种模式顺序正确");
    assert(modeSelect.value === "official", "下拉框默认选中「仅官方图片」");

    const dice = backgroundEl.querySelector('[data-type="random-cover"]');
    const clickDice = () => {
        const event = new window.MouseEvent("click", {bubbles: true, cancelable: true});
        dice.dispatchEvent(event);
        return event;
    };

    // 仅官方图片：完全交给思源原生 setRandomBackground()
    assert(plugin.config.randomMode === "official", "默认模式为仅官方图片");
    calls.fetchPost.length = 0;
    let diceEvent = clickDice();
    assert(!diceEvent.defaultPrevented && calls.fetchPost.length === 0, "仅官方图片：插件不拦截、不写入");

    // 仅官方经典：74 条 CSS 之一
    plugin.config.randomMode = "officialClassic";
    calls.fetchPost.length = 0;
    diceEvent = clickDice();
    assert(diceEvent.defaultPrevented && BGS.includes(calls.fetchPost[0]?.payload.attrs["title-img"]),
        "仅官方经典：写入 74 条官方经典之一");

    // 仅扩展经典：12 条 CSS 之一
    plugin.config.randomMode = "extendedClassic";
    calls.fetchPost.length = 0;
    diceEvent = clickDice();
    assert(diceEvent.defaultPrevented && PREVIEW.includes(calls.fetchPost[0]?.payload.attrs["title-img"]),
        "仅扩展经典：写入 12 条扩展经典之一");

    // 下拉框切换即时生效
    modeSelect.value = "officialClassic";
    modeSelect.dispatchEvent(new window.Event("change"));
    assert(plugin.config.randomMode === "officialClassic", "切换下拉框即时生效并落盘");

    // 混合：按数量加权的三条分支（注入固定随机数）
    assert(plugin.pickRandomIndex("mixed", () => 0.01) === null, "混合：抽中官方图片分支时不拦截");
    const mixedClassic = plugin.pickRandomIndex("mixed", () => 0.5);
    assert(mixedClassic >= 0 && mixedClassic < 74, "混合：抽中官方经典分支");
    const mixedExtended = plugin.pickRandomIndex("mixed", () => 0.99);
    assert(mixedExtended >= 74 && mixedExtended < 86, "混合：抽中扩展经典分支");
    plugin.config.randomMode = "mixed";
    calls.fetchPost.length = 0;
    diceEvent = clickDice();
    assert(diceEvent.defaultPrevented ?
        (calls.fetchPost.length === 1 && ALL.includes(calls.fetchPost[0].payload.attrs["title-img"])) :
        calls.fetchPost.length === 0,
        "混合：抽中官方不拦截，抽中经典则写入 86 条之一");

    console.log("\n[5b] 骰子在图片 / CSS 题头图之间保持同一屏幕位置");
    const icons = backgroundEl.querySelector(".protyle-background__img > .protyle-icons");
    const positionBtn = icons.querySelector('[data-type="position"]');
    const diceBtn = icons.querySelector('[data-type="random-cover"]');
    const removeBtn = icons.querySelector('[data-type="remove"]');
    const visibleIcons = () => Array.from(icons.children).filter(el => !el.classList.contains("fn__none"));
    // 工具栏 right:8px 右对齐，最后一个可见按钮是「删除」，倒数第二个就是指针停留处
    const penultimate = () => visibleIcons().at(-2);

    assert(positionBtn.classList.contains("fn__none"), "CSS 题头图下「拖动位置」按钮默认隐藏");
    assert(diceBtn === dice, "插件复用思源原生骰子节点，没有替换按钮");
    assert(diceBtn.nextElementSibling === positionBtn, "初始保持思源原生 DOM 顺序");
    assert(penultimate() === diceBtn, "CSS 题头图：骰子是倒数第二个可见按钮");

    // 模拟官方随机到图片：Background.render() 移除 position 的 fn__none
    positionBtn.classList.remove("fn__none");
    await tick();
    assert(positionBtn.nextElementSibling === diceBtn, "随机到图片后，骰子移到「拖动位置」按钮之后");
    assert(diceBtn.nextElementSibling === removeBtn, "骰子仍紧邻「删除」按钮");
    assert(penultimate() === diceBtn, "图片题头图：骰子仍是倒数第二个可见按钮，指针无需移动");

    positionBtn.classList.add("fn__none");
    positionBtn.classList.remove("fn__none");
    await tick();
    assert(positionBtn.nextElementSibling === diceBtn && diceBtn.nextElementSibling === removeBtn,
        "状态反复切换后顺序保持幂等");

    positionBtn.classList.add("fn__none");
    await tick();
    assert(positionBtn.nextElementSibling === diceBtn, "切回 CSS 题头图时不再搬动骰子");
    assert(penultimate() === diceBtn, "切回 CSS 题头图后骰子位置依旧不变");

    // 骰子归位不依赖「显示工具栏按钮」开关
    positionBtn.classList.remove("fn__none");
    icons.insertBefore(diceBtn, positionBtn);
    plugin.config.showToolbarButton = false;
    plugin.injectAll();
    assert(positionBtn.nextElementSibling === diceBtn, "关闭工具栏按钮开关时骰子归位依然生效");
    plugin.config.showToolbarButton = true;
    plugin.injectAll();

    // 后打开、已经是图片题头图的文档，也要自动归位
    const secondBg = document.createElement("div");
    secondBg.className = "protyle-background";
    secondBg.innerHTML = `<div class="protyle-background__img"><div class="protyle-icons">
      <span data-type="show-random"></span>
      <span data-type="random-cover"></span>
      <span data-type="position"></span>
      <span data-type="remove"></span>
    </div></div>`;
    document.body.appendChild(secondBg);
    await tick();
    const secondPosition = secondBg.querySelector('[data-type="position"]');
    assert(secondPosition.nextElementSibling?.dataset.type === "random-cover",
        "后打开的图片题头图文档也会自动归位骰子");

    // 归位后骰子仍可连续点击：文档级事件委托不依赖按钮在工具栏里的 DOM 位置
    plugin.config.randomMode = "officialClassic";
    calls.fetchPost.length = 0;
    const afterMove = clickDice();
    assert(afterMove.defaultPrevented && calls.fetchPost.length === 1,
        "骰子归位后仍可继续点击随机，事件委托不受 DOM 移动影响");

    console.log("\n[6] 卸载清理");
    plugin.onunload();
    assert(diceBtn.nextElementSibling === positionBtn, "卸载后骰子还原到思源原生顺序");
    assert(secondBg.querySelector('[data-type="random-cover"]').nextElementSibling === secondPosition,
        "卸载后所有文档的骰子顺序一并还原");
    assert(!document.querySelector(".cti-classic-toolbar"), "卸载后移除工具栏按钮");
    assert(!document.querySelector(".cti-classic-tab"), "卸载后移除图库分类");
    assert(calls.showMessage.length === 0, "全流程无异常提示");

    console.log("\n[7] 1.0.x 旧配置迁移");
    const legacyOn = new PluginClass({app: {}, name: "siyuan-classic-titleimg", displayName: "经典题头图", i18n: {}});
    legacyOn.data["config.json"] = {showInGallery: true, showToolbarButton: true, randomUsesClassic: true};
    await legacyOn.onload();
    assert(legacyOn.config.randomMode === "officialClassic", "旧开关开启 -> 仅官方经典");
    assert(!("randomUsesClassic" in legacyOn.config), "迁移后移除旧字段");
    legacyOn.onunload();

    const legacyOff = new PluginClass({app: {}, name: "siyuan-classic-titleimg", displayName: "经典题头图", i18n: {}});
    legacyOff.data["config.json"] = {randomUsesClassic: false};
    await legacyOff.onload();
    assert(legacyOff.config.randomMode === "official", "旧开关关闭 -> 仅官方图片");
    legacyOff.onunload();

    console.log(`\n全部通过：${passed} 项断言`);
};

run().catch(error => {
    console.error(error.message || error);
    process.exit(1);
});
