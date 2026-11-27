# 经典题头图（Classic Title Images）

在新版思源笔记的**官方图片题头图功能之上**，把 v3.7.1 及更早版本内置的 74 款 CSS 渐变／纹理题头图重新作为可选项加回来。

## 背景

思源 3.8.x 把题头图的「内置」换成了图片图库（`app/appearance/covers/` 的 72 张 webp）。旧版那 74 条 CSS 图案**一张都没丢**，仍完整保存在 `app/src/protyle/header/Background.ts` 的 `const bgs = [...]` 里，但已经降级成「内置图片列表加载失败时的兜底」，用户没法主动选。

更关键的是：**新版客户端本来就能渲染这些 CSS 题头图**。`Background.render()` 会判断 `title-img` 里是否含 `url(`；不含时直接把整段样式写到题头图元素上（`Background.ts:791-804`）。所以数据格式一直兼容，缺的只是一个选择入口。

这个插件只补入口：不改思源源码、不替换官方图库、不拦截上传流程，官方所有题头图功能照常使用。

## 功能

1. **官方图库新增分类**：点击题头图的「内置」按钮，图片图库顶部会多出一个「经典图案」分类，切过去就是 74 张旧版图案卡片；切回「全部」等官方分类，图片图库原样恢复。
2. **工具栏独立入口**：题头图悬浮工具栏新增一个按钮，直接打开复刻 v3.7.1 的图案选择器（`.b3-cards` 网格 + 128px 卡片）。
3. **可选：骰子随机**：开启设置后，题头图上的「随机」按钮改为从 74 款经典图案中随机，而不是随机使用新版图片。默认关闭，不影响官方行为。

三者都可以在插件设置里单独开关。

## 安装

**集市安装（推荐）**：设置 → 集市 → 插件 → 搜索「经典题头图」→ 安装 → 启用。

**手动安装**：在思源「设置 → 关于」里找到**工作空间路径**，把本目录**整体**复制到其下的 `data/plugins/`。目录名必须是 `siyuan-classic-titleimg`（必须与 `plugin.json` 里的 `name` 一致，否则内核不识别），然后重启思源，或在「设置 → 集市 → 已安装」中启用。

`index.js` 是自包含的成品，**不需要 npm 安装或构建**。

```
siyuan-classic-titleimg/
├── plugin.json          集市 / 内核清单
├── index.js             自包含成品（74 条数据 + 逻辑）
├── index.css            插件样式
├── icon.png             集市图标 160x160
├── preview.png          集市预览图 1024x768
├── i18n/                中英文文案
├── README.md            英文说明（default）
├── README.zh-CN.md      中文说明
├── LICENSE              AGPL-3.0-or-later
├── PUBLISH.md           集市发布操作指南
├── src/main.js          可读源码模板
└── scripts/
    ├── build.mjs        数据提取 / 一致性校验 / 生成 index.js
    ├── publish.mjs      构建 package.zip + 本地复现集市校验
    ├── smoke-test.mjs   jsdom 运行时冒烟测试
    ├── make-icons.mjs   生成 icon.png
    └── make-preview.mjs 生成 preview.png
```

## 使用

- 打开任意文档，鼠标移到题头图区域，点工具栏上的滚筒图标（在「内置」图标右侧）→ 选一张图案。
- 或者点「内置」打开官方图库 → 切到「经典图案」分类 → 选一张。
- 选完立刻生效，题头图会变成对应的渐变／纹理。想换回图片，照常用官方图库或上传即可。
- 想还原成无题头图，点官方工具栏的垃圾桶按钮。

插件设置位于「设置 → 集市 → 已安装 → 经典题头图 → 设置」：

| 设置项 | 默认 | 说明 |
| --- | --- | --- |
| 在新版图库中显示「经典图案」分类 | 开 | 关掉后官方图库与原生完全一致 |
| 在题头图工具栏显示经典图案按钮 | 开 | 关掉后只剩图库入口 |
| 「随机」按钮使用经典图案 | 关 | 仅作用于题头图上的骰子按钮 |

## 实现原理

**数据来源**：`scripts/build.mjs` 从 `siyuan/app/src/protyle/header/Background.ts` 的 `const bgs` 提取数组，并与 `git show v3.7.1:...` 逐条字符串比较。当前结果：HEAD `c901a603` 74 条、v3.7.1 74 条、**差异 0 条**，数据指纹 `4f8504248ee65e7a`。构建时会把校验结果打进 `index.js` 顶部注释。

**挂接方式**（全部只读 DOM，不改思源内部对象）：

| 入口 | 做法 |
| --- | --- |
| 官方图库 | `MutationObserver` 捕获 `[data-key="dialog-backgroundrandom"] .b3-cover__tabs`，插入一个 `.b3-chip` 分类。锁屏壁纸图库没有这个 `data-key`，不会被误改。 |
| 题头图工具栏 | `MutationObserver` 捕获新增的 `.protyle-background`，在 `[data-type="show-random"]` 后插入 `.protyle-icon`。 |
| 随机按钮 | 在 `document` 的捕获阶段拦截 `[data-type="random-cover"]`（仅在设置开启时）。 |

点分类时会阻止事件冒泡到官方 `body` 的监听器，避免它拿 `coversByCategory.get("__classic_titleimg__")` 的空结果覆盖卡片；切回官方分类仍由官方监听器正常处理。

**写入链路**：通过插件 API `getAllEditor()` 找到对应 `Protyle` 的 `background` 实例，复刻官方 `openBuiltInPicker` 的三步：

```js
background.ial["title-img"] = css;
background.render(background.ial, protyle.block.rootID);
fetchPost("/api/attr/setBlockAttrs", {id: protyle.block.rootID, attrs: {"title-img": css}});
```

因此写进文档属性 `title-img` 的就是一段 CSS 字符串，和 v3.7.1 生成的文档**完全同构**：导出、同步、历史、其他客户端（包括 3.8.x）都能正常显示。只有在极少数拿不到 `Protyle` 实例的场景（浮窗、特殊标签页）才退化为直接更新 DOM + 调 API。

## 维护

升级思源后若想确认 74 条图案没变：

```bash
node scripts/build.mjs --check   # 只校验，不写文件
node scripts/build.mjs           # 校验并重新生成 index.js
```

脚本需要同级目录存在 `../siyuan` 仓库及 `v3.7.1` 标签。若源码改名或数组结构变化，脚本会直接报错而不是静默生成错误数据。

发布与打包（详见 [PUBLISH.md](PUBLISH.md)）：

```bash
node scripts/publish.mjs --check                    # 本地复现集市 PR Check 校验
node scripts/publish.mjs --owner=你的GitHub用户名   # 填仓库地址并生成 dist/package.zip
node scripts/make-preview.mjs                       # 重新生成 preview.png
node scripts/make-icons.mjs                         # 重新生成 icon.png
```

可选的运行时验证（jsdom 模拟思源 DOM 与插件 API，覆盖工具栏注入、图库分类切换、74 张卡片渲染、`ial` / `render()` / `setBlockAttrs` 写入链路、独立选择器、随机按钮、卸载清理，共 28 项断言）：

```bash
npm i -D jsdom            # 仅开发时需要，不影响插件安装
node scripts/smoke-test.mjs
```

## 许可与数据来源

`index.js` 中的 74 条 CSS 定义，是**逐字提取**自 [思源笔记](https://github.com/siyuan-note/siyuan) 的 `app/src/protyle/header/Background.ts`（`const bgs`），思源采用 **GNU AGPL-3.0-or-later** 许可。与 `v3.7.1` 标签逐条比对结果为 74/74 完全一致。插件未打包任何第三方字体或图片，`icon.png` 与 `preview.png` 均由 `scripts/` 下的脚本从零生成。

本插件同样以 **GNU AGPL-3.0-or-later** 发布，见 [LICENSE](LICENSE)。

## 已知限制

- 图库分类依赖 3.8.x 的 `.b3-cover__tabs` 结构；更低版本不会出现该分类，但工具栏按钮和独立选择器仍可使用（它们只依赖一直存在的 `.protyle-background`）。
- 「随机」开关只影响题头图上的骰子按钮，不影响「添加题头图」弹出菜单里的「随机」菜单项。
- 经典图案是 CSS，不能像图片那样拖动调整位置；应用后官方的「调整位置」按钮会按原有逻辑自动隐藏。
- 移动端使用普通 `Dialog`，未针对 bottom sheet 做专门适配，桌面端体验最完整。
- 停用或卸载插件后，已经设置的经典题头图**不会消失**（数据存在文档属性里）。想换回官方图片，用官方图库重新选一张即可。
