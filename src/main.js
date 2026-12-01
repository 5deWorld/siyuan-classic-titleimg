/**
 * 经典题头图（Classic Title Images）
 *
 * 在 SiYuan 新版「图片图库」之外，恢复 v3.7.1 及更早版本内置的 74 款 CSS 渐变/纹理题头图，
 * 并额外提供 12 款「扩展经典」图案（源自本插件 preview.png 里的 12 张色卡）。
 * 插件不修改 SiYuan 源码，也不覆盖官方功能：
 *   1. 官方图库（内置按钮）顶部多出「官方经典」「扩展经典」两个分类，图片分类照常使用；
 *   2. 题头图工具栏多一个按钮，可直接打开复刻旧版的选择器（含两组图案）；
 *   3. 题头图上的骰子（随机）按钮支持 4 种来源：混合、仅官方图片、仅官方经典、仅扩展经典；
 *   4. 图片题头图会多出「拖动位置」按钮，插件把骰子移到它之后，让连续随机时骰子始终在指针下。
 *
 * 选中图案后，写入方式与官方完全一致：修改 Background.ial["title-img"] -> Background.render()
 * -> POST /api/attr/setBlockAttrs。因此文档属性、导出、同步、其他客户端都能正常识别。
 */
const {
    Plugin,
    Dialog,
    Setting,
    fetchPost,
    getAllEditor,
    showMessage,
} = require("siyuan");

/* __CLASSIC_BGS__ */

/**
 * 「扩展经典」12 款，顺序与 preview.png 里 4x3 的色卡一一对应（从左到右、从上到下）。
 * 这些不是 SiYuan 原版数据，而是把预览图的手绘 shader 精确翻译成 CSS background 声明，
 * 让预览图里看到的每一张都能真正选到。格式与 CLASSIC_BGS 一致：不含 url(、双引号、
 * 反斜杠与换行，可直接写入 title-img 属性并放进 style。
 * 编号 01-12 依次对应色卡：
 *   01 紫→粉对角渐变   02 蓝→青绿水平渐变 03 淡紫斜条纹   04 橙黄径向渐变
 *   05 蓝白棋盘格       06 粉色圆点阵列     07 蓝粉正弦条纹 08 绿色细网格
 *   09 青白径向渐变     10 绿→蓝垂直渐变   11 橙粉斜向波纹 12 蓝紫渐变＋白细斜纹
 * 数组内保持纯字符串字面量，便于测试脚本用 JSON.parse 精确读取。
 */
const PREVIEW_BGS = [
    "background:linear-gradient(135deg, #7c5cd6, #fbc2eb);",
    "background:linear-gradient(90deg, #3498db, #87ecd6);",
    "background:repeating-linear-gradient(45deg, #e1e6f6 0 10px, #ffffff 10px 20px);",
    "background:radial-gradient(circle at 50% 50%, #ff9966, #ffe08a);",
    "background:conic-gradient(#cee2f4 25%, #f6faff 0 50%, #cee2f4 0 75%, #f6faff 0);background-size:36px 36px;",
    "background:radial-gradient(circle at 12px 12px, #f4acc4 5px, #fdf0f6 5px);background-size:24px 24px;",
    "background:linear-gradient(90deg, #bc96c2 0%, #78c9ff 17%, #bc96c2 33%, #ff6384 50%, #bc96c2 67%, #78c9ff 83%, #bc96c2 100%);",
    "background:linear-gradient(#97d0ba 2px, transparent 2px),linear-gradient(90deg, #97d0ba 2px, transparent 2px),#effaf4;background-size:22px 22px;",
    "background:radial-gradient(circle at 50% 50%, #ecfcfa, #56beca);",
    "background:linear-gradient(180deg, #a8e6aa, #5a82dc);",
    "background:repeating-linear-gradient(45deg, #ffd6a5 0, #ec8ea8 35px, #ffd6a5 70px);",
    "background:repeating-linear-gradient(45deg, rgba(255,255,255,0.55) 0 1.4px, transparent 1.4px 12.7px),linear-gradient(90deg, #6c7ae0, #d6a8f0);"
];

// 统一索引空间：0-73 为原版官方经典，74-85 为扩展经典。卡片 data-index 与随机共用。
const ALL_BGS = CLASSIC_BGS.concat(PREVIEW_BGS);

const CONFIG_FILE = "config.json";
// 骰子随机的四种来源模式。official 为默认，保持思源原生行为不变。
const RANDOM_MODES = ["mixed", "official", "officialClassic", "extendedClassic"];
const RANDOM_MODE_LABELS = {
    mixed: "randomModeMixed",
    official: "randomModeOfficial",
    officialClassic: "randomModeOfficialClassic",
    extendedClassic: "randomModeExtendedClassic",
};
// manifest.json 读取失败时的兜底（3.8.x 内置封面为 72 张 webp）
const OFFICIAL_COVER_FALLBACK = 72;
const DEFAULTS = {
    showInGallery: true,
    showToolbarButton: true,
    randomMode: "official",
};
const normalizeMode = value => RANDOM_MODES.includes(value) ? value : "official";

// 官方 openBuiltInPicker 会为该 dialog 设置 data-key，锁屏壁纸图库没有，借此精确区分
const GALLERY_DIALOG_KEY = "dialog-backgroundrandom";
const CATEGORY = "__classic_titleimg__";
const PREVIEW_CATEGORY = "__classic_titleimg_preview__";
const CLASS_TAB = "cti-classic-tab";
const CLASS_CARD = "cti-classic-card";
const CLASS_TOOLBAR = "cti-classic-toolbar";
const CLASS_GROUP_LABEL = "cti-group-label";
const TRANSPARENT_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

// i18n 文件未加载或缺少键时的中文兜底，避免界面出现 undefined
const I18N_FALLBACK = {
    classicTab: "官方经典",
    previewTab: "扩展经典",
    pickerTitle: "经典题头图（官方经典 · 扩展经典）",
    pickerHint: "前 74 款是从 v3.7.1 完整保留下来的 CSS 渐变与纹理（官方经典）；后 12 款是本插件原创的扩展样式（扩展经典）。点击即可应用到当前文档的题头图，新版图片图库不受影响。",
    cardLabel: "官方经典",
    previewCardLabel: "扩展经典",
    groupClassic: "v3.7.1 官方经典 · 74 款",
    groupPreview: "扩展经典 · 12 款（本插件新增）",
    toolbarTip: "经典题头图",
    noDocument: "未找到当前文档，请先打开一个文档再选择题头图",
    setGallery: "在新版图库中显示「官方经典」「扩展经典」分类",
    setGalleryDesc: "点击题头图上的「内置」按钮后，图库顶部会多出「官方经典」和「扩展经典」两个分类。官方图片分类与上传流程完全不变。",
    setToolbar: "在题头图工具栏显示经典题头图按钮",
    setToolbarDesc: "在题头图悬浮工具栏上增加一个按钮，可以直接打开图案选择器，内含 74 款官方经典与 12 款扩展经典。",
    setRandom: "「随机」按钮的题头图来源",
    setRandomDesc: "选择点击题头图上骰子按钮时随机抽取的范围。混合模式按各来源的可选题头图数量加权；「仅官方图片」完全交给思源原生处理。",
    randomModeMixed: "混合：官方图片 + 官方经典 + 扩展经典",
    randomModeOfficial: "仅官方图片（原生行为）",
    randomModeOfficialClassic: "仅官方经典（74 款）",
    randomModeExtendedClassic: "仅扩展经典（12 款）",
};

const t = (plugin, key) => plugin.i18n?.[key] ?? I18N_FALLBACK[key] ?? key;

const escapeHtml = (value) => String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** 优先使用 SiYuan 自带图标，避免自行引入 SVG */
const pickIcon = () => {
    for (const id of ["iconPaintRoller", "iconPaintBucket", "iconTheme", "iconImage"]) {
        if (document.getElementById(id)) {
            return id;
        }
    }
    return "iconImage";
};

module.exports = class ClassicTitleImgPlugin extends Plugin {
    async onload() {
        let saved = null;
        try {
            saved = await this.loadData(CONFIG_FILE);
        } catch (error) {
            console.warn("[classic-titleimg] 读取配置失败，使用默认值", error);
        }
        const savedConfig = saved && typeof saved === "object" ? saved : {};
        this.config = Object.assign({}, DEFAULTS, savedConfig);
        // 兼容 1.0.x 的布尔开关 randomUsesClassic：开 -> 仅官方经典，关 -> 仅官方图片。
        // 必须依据「原始存档」判断，因为 DEFAULTS 里已经带有 randomMode 默认值。
        if (!RANDOM_MODES.includes(savedConfig.randomMode) && "randomUsesClassic" in savedConfig) {
            this.config.randomMode = savedConfig.randomUsesClassic === true ? "officialClassic" : "official";
            delete this.config.randomUsesClassic;
            void this.saveData?.(CONFIG_FILE, this.config);
        }
        this.officialCoverCount = OFFICIAL_COVER_FALLBACK;
        this.iconId = pickIcon();
        this.lastBackgroundEl = null;
        this.pickerDialog = null;

        void this.loadOfficialCoverCount();
        this.buildSetting();
        this.bindEvents();

        // onload 阶段布局可能尚未就绪，onLayoutReady 会再扫描一次
        this.injectAll();
        this.scanGalleryTabs();
    }

    onLayoutReady() {
        this.injectAll();
    }

    /** 混合模式按条目数加权，需要知道官方封面图的实际数量 */
    async loadOfficialCoverCount() {
        if (typeof fetch !== "function") {
            return;
        }
        try {
            const response = await fetch("/appearance/covers/manifest.json");
            if (!response?.ok) {
                return;
            }
            const covers = await response.json();
            if (Array.isArray(covers) && covers.length > 0) {
                this.officialCoverCount = covers.length;
            }
        } catch (error) {
            // 读取失败时静默使用兜底值，不影响随机功能
        }
    }

    /**
     * 返回统一索引空间（0-85）里的下标；null 表示不拦截、交给思源原生处理。
     * random 参数便于测试注入固定序列。
     */
    pickRandomIndex(mode, random = Math.random) {
        const normalized = normalizeMode(mode);
        if (normalized === "official") {
            return null;
        }
        if (normalized === "officialClassic") {
            return Math.floor(random() * CLASSIC_BGS.length);
        }
        if (normalized === "extendedClassic") {
            return CLASSIC_BGS.length + Math.floor(random() * PREVIEW_BGS.length);
        }
        // mixed：三个来源按可选题头图数量加权，让每一张图被抽中的概率相同
        const officialCount = Math.max(0, this.officialCoverCount || OFFICIAL_COVER_FALLBACK);
        const classicCount = CLASSIC_BGS.length;
        const extendedCount = PREVIEW_BGS.length;
        const pick = random() * (officialCount + classicCount + extendedCount);
        if (pick < officialCount) {
            return null;
        }
        if (pick < officialCount + classicCount) {
            return Math.floor(random() * classicCount);
        }
        return classicCount + Math.floor(random() * extendedCount);
    }

    onunload() {
        this.observer?.disconnect();
        this.classObserver?.disconnect();
        if (this.onClickCapture) {
            document.removeEventListener("click", this.onClickCapture, true);
        }
        // 先停掉观察者再还原，避免还原动作再次触发同步
        this.restoreDiceOrder();
        document.querySelectorAll("." + CLASS_TOOLBAR).forEach(element => element.remove());
        document.querySelectorAll("." + CLASS_TAB).forEach(element => element.remove());
        if (this.pickerDialog?.element?.isConnected) {
            this.pickerDialog.destroy();
        }
        this.pickerDialog = null;
        this.lastBackgroundEl = null;
    }

    buildSetting() {
        this.setting = new Setting({width: "720px", height: "70vh"});
        const addSwitch = (key, titleKey, descKey) => {
            this.setting.addItem({
                title: t(this, titleKey),
                description: t(this, descKey),
                direction: "column",
                createActionElement: () => {
                    const input = document.createElement("input");
                    input.className = "b3-switch fn__flex-center";
                    input.type = "checkbox";
                    input.checked = Boolean(this.config[key]);
                    input.addEventListener("change", () => {
                        this.config[key] = input.checked;
                        void this.saveData(CONFIG_FILE, this.config);
                        this.onConfigChanged(key);
                    });
                    return input;
                },
            });
        };
        addSwitch("showInGallery", "setGallery", "setGalleryDesc");
        addSwitch("showToolbarButton", "setToolbar", "setToolbarDesc");

        this.setting.addItem({
            title: t(this, "setRandom"),
            description: t(this, "setRandomDesc"),
            direction: "column",
            createActionElement: () => {
                const select = document.createElement("select");
                select.className = "b3-select fn__flex-center fn__size200";
                for (const mode of RANDOM_MODES) {
                    const option = document.createElement("option");
                    option.value = mode;
                    option.textContent = t(this, RANDOM_MODE_LABELS[mode]);
                    select.appendChild(option);
                }
                select.value = normalizeMode(this.config.randomMode);
                select.addEventListener("change", () => {
                    this.config.randomMode = normalizeMode(select.value);
                    void this.saveData(CONFIG_FILE, this.config);
                    this.onConfigChanged("randomMode");
                });
                return select;
            },
        });
    }

    onConfigChanged(key) {
        if (key === "showToolbarButton") {
            if (this.config[key]) {
                this.injectAll();
            } else {
                document.querySelectorAll("." + CLASS_TOOLBAR).forEach(element => element.remove());
            }
        } else if (key === "showInGallery") {
            if (this.config[key]) {
                this.scanGalleryTabs();
            } else {
                document.querySelectorAll("." + CLASS_TAB).forEach(element => {
                    // 若停留在经典分类，先切回「全部」，避免留下无法返回的空卡片区
                    if (element.classList.contains("b3-chip--current")) {
                        element.parentElement?.querySelector('.b3-chip[data-category="all"]')?.click();
                    }
                    element.remove();
                });
            }
        }
    }

    bindEvents() {
        // 捕获阶段：记录目标编辑器，并在必要时拦截官方的随机按钮
        this.onClickCapture = (event) => {
            const target = event.target;
            if (!(target instanceof Element)) {
                return;
            }
            const backgroundEl = target.closest(".protyle-background");
            if (backgroundEl) {
                this.lastBackgroundEl = backgroundEl;
            }

            if (target.closest("." + CLASS_TOOLBAR)) {
                event.preventDefault();
                event.stopPropagation();
                window.siyuan.menus?.menu?.remove?.();
                this.openPicker(backgroundEl || this.lastBackgroundEl);
                return;
            }

            if (target.closest('[data-type="random-cover"]')) {
                const index = this.pickRandomIndex(this.config.randomMode);
                // null 表示抽中官方图片（或模式为「仅官方图片」）：不拦截，交回思源原生随机
                if (index !== null) {
                    event.preventDefault();
                    event.stopPropagation();
                    window.siyuan.menus?.menu?.remove?.();
                    this.applyToBackground(index, backgroundEl || this.lastBackgroundEl);
                }
            }
        };
        document.addEventListener("click", this.onClickCapture, true);

        // 编辑器与 dialog 都是动态创建的，统一用 MutationObserver 挂接
        this.observer = new MutationObserver(records => {
            for (const record of records) {
                for (const node of record.addedNodes) {
                    if (!(node instanceof Element)) {
                        continue;
                    }
                    // 编辑过程中 DOM 变化非常频繁，先排除与目标结构无关的节点
                    if (!node.matches(".protyle-background, .b3-cover__tabs") &&
                        !node.querySelector(".protyle-background, .b3-cover__tabs")) {
                        continue;
                    }
                    if (node.matches(".protyle-background")) {
                        this.injectToolbar(node);
                        this.syncDiceOrder(node);
                    }
                    node.querySelectorAll?.(".protyle-background").forEach(element => {
                        this.injectToolbar(element);
                        this.syncDiceOrder(element);
                    });
                    this.tryInjectGalleryTab(node);
                }
            }
        });
        this.observer.observe(document.body, {childList: true, subtree: true});

        // Background.render() 只是切换「拖动位置」按钮的 fn__none（不新增节点），
        // 因此单独监听 class 变化，在图片题头图出现的同一轮微任务内把骰子归位。
        // 过滤到 data-type="position"，编辑时的高频 class 变化只做一次 matches 判断即被丢弃。
        this.classObserver = new MutationObserver(records => {
            const backgrounds = new Set();
            for (const record of records) {
                const target = record.target;
                if (target instanceof Element && target.matches?.('[data-type="position"]')) {
                    const backgroundEl = target.closest(".protyle-background");
                    if (backgroundEl) {
                        backgrounds.add(backgroundEl);
                    }
                }
            }
            backgrounds.forEach(element => this.syncDiceOrder(element));
        });
        this.classObserver.observe(document.body, {
            subtree: true,
            attributes: true,
            attributeFilter: ["class"],
        });
    }

    /**
     * 让骰子在「图片题头图」和「CSS 题头图」两种状态下停在同一屏幕位置。
     *
     * .protyle-icons 是 right:8px 右对齐的，视觉顺序 == DOM 顺序，最右侧固定是「删除」。
     * 思源原生顺序为 ... random-cover, position, remove；position（拖动位置）默认带
     * fn__none，只有 title-img 含 url( 时才由 Background.render() 显示。它一出现就把
     * 骰子往左挤一格：连续随机时，上一秒还在骰子上的指针，下一秒点到的就是拖动按钮。
     * 把骰子移到 position 之后（仍紧邻 remove），两种状态下它都是倒数第二个可见按钮。
     */
    syncDiceOrder(backgroundEl) {
        const icons = backgroundEl.querySelector(".protyle-background__img > .protyle-icons");
        if (!icons) {
            return;
        }
        const dice = icons.querySelector('[data-type="random-cover"]');
        const position = icons.querySelector('[data-type="position"]');
        if (!dice || !position || position.classList.contains("fn__none")) {
            // 拖动按钮隐藏时，原生顺序下骰子本来就在倒数第二位，无需改动
            return;
        }
        if (position.nextElementSibling !== dice) {
            position.after(dice);
        }
    }

    /** 卸载时把骰子放回思源原生位置，不留残余 DOM 改动 */
    restoreDiceOrder() {
        document.querySelectorAll(".protyle-background").forEach(backgroundEl => {
            const icons = backgroundEl.querySelector(".protyle-background__img > .protyle-icons");
            const dice = icons?.querySelector('[data-type="random-cover"]');
            const position = icons?.querySelector('[data-type="position"]');
            if (icons && dice && position && position.nextElementSibling === dice) {
                icons.insertBefore(dice, position);
            }
        });
    }

    /** 在题头图悬浮工具栏的「内置」图标后插入一个入口 */
    injectToolbar(backgroundEl) {
        if (!this.config.showToolbarButton) {
            return;
        }
        const icons = backgroundEl.querySelector(".protyle-background__img > .protyle-icons");
        if (!icons || icons.querySelector("." + CLASS_TOOLBAR)) {
            return;
        }
        const button = document.createElement("span");
        button.className = "protyle-icon ariaLabel " + CLASS_TOOLBAR;
        button.setAttribute("data-type", "cti-classic");
        button.setAttribute("aria-label", t(this, "toolbarTip"));
        button.innerHTML = `<svg><use xlink:href="#${this.iconId}"></use></svg>`;
        const anchor = icons.querySelector('[data-type="show-random"]');
        if (anchor) {
            anchor.after(button);
        } else {
            // 没有「内置」图标时插在骰子左侧，避免占用骰子右侧的固定位置
            icons.insertBefore(button, icons.querySelector('[data-type="random-cover"]'));
        }
    }

    injectAll() {
        // 骰子归位与「是否显示工具栏按钮」无关，即使那个开关关掉也要执行
        document.querySelectorAll(".protyle-background").forEach(element => {
            this.injectToolbar(element);
            this.syncDiceOrder(element);
        });
    }

    scanGalleryTabs() {
        if (!this.config.showInGallery) {
            return;
        }
        document.querySelectorAll(`[data-key="${GALLERY_DIALOG_KEY}"] .b3-cover__tabs`).forEach(tabs => {
            this.injectGalleryTab(tabs, tabs.closest("[data-key]"));
        });
    }

    tryInjectGalleryTab(node) {
        if (!this.config.showInGallery) {
            return;
        }
        const tabsList = [];
        if (node.matches?.(".b3-cover__tabs")) {
            tabsList.push(node);
        }
        node.querySelectorAll?.(".b3-cover__tabs").forEach(element => tabsList.push(element));
        for (const tabs of tabsList) {
            const dialogEl = tabs.closest("[data-key]");
            if (!dialogEl || dialogEl.dataset.key !== GALLERY_DIALOG_KEY) {
                continue;
            }
            if (!tabs.querySelector("." + CLASS_TAB)) {
                this.injectGalleryTab(tabs, dialogEl);
            }
        }
    }

    injectGalleryTab(tabs, dialogEl) {
        // 两个分类共用 CLASS_TAB，便于卸载 / 关闭设置时一次性清理；靠 data-category 区分数据来源
        const specs = [
            {category: CATEGORY, label: t(this, "classicTab"), list: CLASSIC_BGS, offset: 0, labelKey: "cardLabel"},
            {category: PREVIEW_CATEGORY, label: t(this, "previewTab"), list: PREVIEW_BGS, offset: CLASSIC_BGS.length, labelKey: "previewCardLabel"},
        ];
        for (const spec of specs) {
            const chip = document.createElement("span");
            chip.className = "b3-chip b3-chip--hover " + CLASS_TAB;
            chip.setAttribute("role", "button");
            chip.setAttribute("tabindex", "0");
            chip.setAttribute("aria-pressed", "false");
            chip.dataset.category = spec.category;
            chip.textContent = spec.label;
            // 阻止冒泡到官方 body 的 click 监听，否则它会用空分类覆盖我们渲染的卡片
            chip.addEventListener("click", event => {
                event.preventDefault();
                event.stopPropagation();
                this.renderCards(dialogEl, tabs, chip, spec.list, spec.offset, spec.labelKey);
            });
            tabs.appendChild(chip);
        }

        const cards = dialogEl.querySelector(".b3-cover__cards");
        if (cards && !cards.dataset.ctiBound) {
            cards.dataset.ctiBound = "1";
            cards.addEventListener("click", event => {
                const card = event.target.closest?.("." + CLASS_CARD);
                if (!card || !cards.contains(card)) {
                    return;
                }
                event.preventDefault();
                event.stopPropagation();
                this.applyToBackground(Number(card.dataset.index), this.resolveBackground(dialogEl));
                this.closeDialog(dialogEl);
            });
        }
    }

    renderCards(dialogEl, tabs, chip, list, offset, labelKey) {
        tabs.querySelectorAll(".b3-chip--current").forEach(element => {
            element.classList.remove("b3-chip--current");
            element.setAttribute("aria-pressed", "false");
        });
        chip.classList.add("b3-chip--current");
        chip.setAttribute("aria-pressed", "true");
        const cards = dialogEl.querySelector(".b3-cover__cards");
        if (!cards) {
            return;
        }
        cards.innerHTML = this.buildCardsHtml(list, offset, labelKey);
        cards.scrollTop = 0;
    }

    buildCardsHtml(list = ALL_BGS, offset = 0, labelKey = "cardLabel") {
        const label = escapeHtml(t(this, labelKey));
        return list.map((css, index) =>
            `<div class="b3-card ${CLASS_CARD}" data-index="${offset + index}" role="button" tabindex="0" aria-label="${label} ${offset + index + 1}" style="height:128px;${escapeHtml(css)}"></div>`
        ).join("");
    }

    /** 独立选择器：74 款原版 + 分组标题 + 12 款扩展经典 */
    buildPickerHtml() {
        return `<div class="${CLASS_GROUP_LABEL}">${escapeHtml(t(this, "groupClassic"))}</div>` +
            this.buildCardsHtml(CLASSIC_BGS, 0, "cardLabel") +
            `<div class="${CLASS_GROUP_LABEL}">${escapeHtml(t(this, "groupPreview"))}</div>` +
            this.buildCardsHtml(PREVIEW_BGS, CLASSIC_BGS.length, "previewCardLabel");
    }

    /** 独立选择器：复刻 v3.7.1 的 b3-cards 网格 */
    openPicker(backgroundEl) {
        const target = backgroundEl || this.lastBackgroundEl;
        if (!target) {
            showMessage(t(this, "noDocument"), 4000);
            return;
        }
        const dialog = new Dialog({
            title: t(this, "pickerTitle"),
            content: `<div class="cti-picker">
    <div class="b3-label__text">${escapeHtml(t(this, "pickerHint"))}</div>
    <div class="b3-cards cti-cards">${this.buildPickerHtml()}</div>
</div>`,
            width: "912px",
            height: "70vh",
        });
        dialog.element.setAttribute("data-key", "cti-classic-picker");
        this.pickerDialog = dialog;

        const body = dialog.element.querySelector(".b3-dialog__body");
        body.addEventListener("click", event => {
            const card = event.target.closest?.("." + CLASS_CARD);
            if (!card || !body.contains(card)) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            this.applyToBackground(Number(card.dataset.index), target);
            dialog.destroy();
        });
        body.addEventListener("keydown", event => {
            if (event.isComposing || (event.key !== "Enter" && event.key !== " ")) {
                return;
            }
            const card = event.target.closest?.("." + CLASS_CARD);
            if (card) {
                event.preventDefault();
                card.click();
            }
        });
    }

    resolveBackground(dialogEl) {
        if (this.lastBackgroundEl?.isConnected) {
            return this.lastBackgroundEl;
        }
        const oid = dialogEl?.dataset?.popoverOid;
        if (oid) {
            const popoverEl = document.querySelector(`.protyle-background[data-node-id="${CSS.escape(oid)}"]`);
            if (popoverEl) {
                return popoverEl;
            }
        }
        return document.querySelector(".protyle-background[data-node-id]");
    }

    /**
     * getAllEditor() 返回的是 Protyle 包装实例，background / block 挂在其 .protyle（IProtyle）上；
     * 部分场景也可能直接给出 IProtyle，这里统一归一化，避免依赖单一形态。
     */
    findEditor(backgroundEl) {
        const entries = (getAllEditor?.() || []).map(item => {
            const scope = item?.protyle || item;
            return {
                background: scope?.background,
                rootID: scope?.block?.rootID,
            };
        });
        return entries.find(entry => entry.background?.element === backgroundEl) ||
            entries.find(entry => entry.background?.element?.contains?.(backgroundEl)) || null;
    }

    /** 与官方 Background.openBuiltInPicker 相同的写入链路 */
    applyToBackground(index, backgroundEl) {
        const css = ALL_BGS[index];
        if (!css) {
            return;
        }
        const target = backgroundEl || this.resolveBackground();
        if (!target) {
            showMessage(t(this, "noDocument"), 4000);
            return;
        }
        const editor = this.findEditor(target);
        if (editor?.background && editor?.rootID) {
            const background = editor.background;
            background.ial = background.ial || {};
            background.ial["title-img"] = css;
            background.render(background.ial, editor.rootID);
            fetchPost("/api/attr/setBlockAttrs", {
                id: editor.rootID,
                attrs: {"title-img": css},
            });
            return;
        }
        // 极端场景（浮窗、特殊标签页）拿不到 Protyle 实例时，退化为直接更新 DOM
        const rootID = target.dataset.nodeId;
        if (!rootID) {
            showMessage(t(this, "noDocument"), 4000);
            return;
        }
        this.applyDom(target, css);
        fetchPost("/api/attr/setBlockAttrs", {id: rootID, attrs: {"title-img": css}});
    }

    applyDom(backgroundEl, css) {
        const img = backgroundEl.querySelector(".protyle-background__img > img");
        if (!img) {
            return;
        }
        img.setAttribute("style", css);
        img.setAttribute("src", TRANSPARENT_PNG);
        img.style.objectPosition = "";
        backgroundEl.querySelector('.protyle-background__action [data-type="random"]')?.classList.add("fn__none");
        backgroundEl.querySelector('[data-type="position"]')?.classList.add("fn__none");
        backgroundEl.querySelector(".protyle-background__img")?.classList.remove("fn__none");
    }

    closeDialog(dialogEl) {
        const instance = (window.siyuan.dialogs || []).find(item => item.element === dialogEl);
        if (instance) {
            instance.destroy();
        } else {
            dialogEl.querySelector(".b3-dialog__close")?.click();
        }
    }
};
