/**
 * 经典题头图（Classic Title Images）
 *
 * 在 SiYuan 新版「图片图库」之外，恢复 v3.7.1 及更早版本内置的 74 款 CSS 渐变/纹理题头图。
 * 插件不修改 SiYuan 源码，也不覆盖官方功能：
 *   1. 官方图库（内置按钮）顶部多出一个「经典图案」分类，图片分类照常使用；
 *   2. 题头图工具栏多一个按钮，可直接打开复刻旧版的选择器；
 *   3. 可选：题头图上的骰子（随机）按钮改为从 74 款经典图案中随机。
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

const CONFIG_FILE = "config.json";
const DEFAULTS = {
    showInGallery: true,
    showToolbarButton: true,
    randomUsesClassic: false,
};

// 官方 openBuiltInPicker 会为该 dialog 设置 data-key，锁屏壁纸图库没有，借此精确区分
const GALLERY_DIALOG_KEY = "dialog-backgroundrandom";
const CATEGORY = "__classic_titleimg__";
const CLASS_TAB = "cti-classic-tab";
const CLASS_CARD = "cti-classic-card";
const CLASS_TOOLBAR = "cti-classic-toolbar";
const TRANSPARENT_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

// i18n 文件未加载或缺少键时的中文兜底，避免界面出现 undefined
const I18N_FALLBACK = {
    classicTab: "经典图案",
    pickerTitle: "经典题头图（旧版内置样式）",
    pickerHint: "这里是从 v3.7.1 完整保留下来的 74 款 CSS 渐变与纹理，点击即可应用到当前文档的题头图。新版图片图库不受影响。",
    cardLabel: "经典图案",
    toolbarTip: "经典题头图",
    noDocument: "未找到当前文档，请先打开一个文档再选择题头图",
    setGallery: "在新版图库中显示「经典图案」分类",
    setGalleryDesc: "点击题头图上的「内置」按钮后，图库顶部会多出一个「经典图案」分类。官方图片分类与上传流程完全不变。",
    setToolbar: "在题头图工具栏显示经典图案按钮",
    setToolbarDesc: "在题头图悬浮工具栏上增加一个按钮，可以直接打开旧版样式的图案选择器。",
    setRandom: "「随机」按钮使用经典图案",
    setRandomDesc: "开启后，点击题头图上的骰子按钮会从 74 款旧版 CSS 图案中随机选取，而不是随机使用新版图片。",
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
        this.config = Object.assign({}, DEFAULTS, saved && typeof saved === "object" ? saved : {});
        this.iconId = pickIcon();
        this.lastBackgroundEl = null;
        this.pickerDialog = null;

        this.buildSetting();
        this.bindEvents();

        // onload 阶段布局可能尚未就绪，onLayoutReady 会再扫描一次
        this.injectAll();
        this.scanGalleryTabs();
    }

    onLayoutReady() {
        this.injectAll();
    }

    onunload() {
        this.observer?.disconnect();
        if (this.onClickCapture) {
            document.removeEventListener("click", this.onClickCapture, true);
        }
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
        addSwitch("randomUsesClassic", "setRandom", "setRandomDesc");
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

            if (this.config.randomUsesClassic && target.closest('[data-type="random-cover"]')) {
                event.preventDefault();
                event.stopPropagation();
                window.siyuan.menus?.menu?.remove?.();
                const index = Math.floor(Math.random() * CLASSIC_BGS.length);
                this.applyToBackground(index, backgroundEl || this.lastBackgroundEl);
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
                    }
                    node.querySelectorAll?.(".protyle-background").forEach(element => this.injectToolbar(element));
                    this.tryInjectGalleryTab(node);
                }
            }
        });
        this.observer.observe(document.body, {childList: true, subtree: true});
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
        const anchor = icons.querySelector('[data-type="show-random"]') || icons.querySelector('[data-type="random-cover"]');
        if (anchor) {
            anchor.after(button);
        } else {
            icons.appendChild(button);
        }
    }

    injectAll() {
        if (!this.config.showToolbarButton) {
            return;
        }
        document.querySelectorAll(".protyle-background").forEach(element => this.injectToolbar(element));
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
        const chip = document.createElement("span");
        chip.className = "b3-chip b3-chip--hover " + CLASS_TAB;
        chip.setAttribute("role", "button");
        chip.setAttribute("tabindex", "0");
        chip.setAttribute("aria-pressed", "false");
        chip.dataset.category = CATEGORY;
        chip.textContent = t(this, "classicTab");
        // 阻止冒泡到官方 body 的 click 监听，否则它会用空分类覆盖我们渲染的卡片
        chip.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            this.renderClassicCards(dialogEl, tabs, chip);
        });
        tabs.appendChild(chip);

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

    renderClassicCards(dialogEl, tabs, chip) {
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
        cards.innerHTML = this.buildCardsHtml();
        cards.scrollTop = 0;
    }

    buildCardsHtml() {
        const label = escapeHtml(t(this, "cardLabel"));
        return CLASSIC_BGS.map((css, index) =>
            `<div class="b3-card ${CLASS_CARD}" data-index="${index}" role="button" tabindex="0" aria-label="${label} ${index + 1}" style="height:128px;${escapeHtml(css)}"></div>`
        ).join("");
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
    <div class="b3-cards cti-cards">${this.buildCardsHtml()}</div>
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
        const css = CLASSIC_BGS[index];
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
