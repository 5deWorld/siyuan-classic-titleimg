# 发布到思源社区集市

插件已按集市规范准备完毕：`plugin.json`、`LICENSE`、中英文 README、`icon.png`、`preview.png`、构建脚本和自动发布工作流都已就位。你只需完成 GitHub 侧的 4 个步骤。

> 官方依据：[siyuan-note/bazaar README](https://github.com/siyuan-note/bazaar#submitting-a-bazaar-package)、[plugin-sample 规范](https://github.com/siyuan-note/plugin-sample#list-on-the-marketplace)，自动校验源码在 bazaar 仓库的 `rules/` 与 `actions/check/`。

## 发布清单速览

| 项目 | 当前状态 |
| --- | --- |
| `plugin.json` 字段白名单、url、version、readme、icon、preview | 已符合，`url` 里的 `YOUR_GITHUB_ID` 是唯一待填项 |
| 包根必需文件 `README.md` / `plugin.json` / `index.js` | 已有 |
| 仓库根 `LICENSE`（AGPL-3.0-or-later 全文） | 已有 |
| `package.zip`（运行文件直接在 zip 根、路径用 `/`、无点开头条目） | 由 `scripts/publish.mjs` 生成到 `dist/` |
| GitHub 公开仓库、Latest Release、名为 `package.zip` 的 Asset | **需要你创建** |
| 在 bazaar 的 `plugins.txt` 加一行并提 PR | **需要你操作** |

---

## 第 0 步：填入 GitHub 用户名（必做）

集市检查要求 `plugin.json` 的 `url` 必须**精确等于** `https://github.com/<owner>/siyuan-classic-titleimg`（不允许末尾斜杠、`.git` 或指向别的仓库）。现在里面是占位符，执行：

```bash
cd siyuan-classic-titleimg
node scripts/publish.mjs --owner=你的GitHub用户名
```

这条命令会：把 `url` 写回 `plugin.json` → 按集市规则做一次本地校验 → 生成 `dist/package.zip`。校验不通过会直接报错并退出。

只校验不打包：`node scripts/publish.mjs --check`

## 第 1 步：建公开仓库并推送

在 GitHub 新建仓库，注意：

- **仓库名必须是 `siyuan-classic-titleimg`**，与 `plugin.json` 的 `name` 一致（官方示例也要求仓库名 = 插件名）。
- **必须公开**。PR Check 会调 GitHub API 检查仓库可见性，私有仓库直接判失败。
- 默认分支 `main`。
- 根目录要有 `LICENSE`（已在，别删）。

```bash
git init
git add .
git commit -m "Initial release: classic title images"
git branch -M main
git remote add origin https://github.com/<你的用户名>/siyuan-classic-titleimg.git
git push -u origin main
```

`dist/` 已在 `.gitignore` 里，不必提交；`src/`、`scripts/`、`i18n/`、`.github/` 建议都推上去（开源可审核，PR 模板第 3 条只针对闭源包）。**注意 `.github/` 等点开头目录不要打进 `package.zip`**，脚本已自动排除。

## 第 2 步：发 GitHub Release

Release 必须满足：状态是 **Latest**（不能是 draft，也不要勾 pre-release）、tag 指向有效 commit、Asset 里有且仅有一个文件名为 **`package.zip`** 的附件。

**方式 A：自动（推荐）**。仓库里的 `.github/workflows/release.yml` 会在推 `v*` 标签时自动构建并附上 `package.zip`：

```bash
git tag v1.1.0
git push origin v1.1.0
```

等 Actions 跑完，到 Releases 页确认已生成 Release 且附件是 `package.zip`。工作流会把 `github.repository_owner` 自动填进打包内容的 `url`，所以即使忘了第 0 步，Release 里的清单也是对的（但还是建议本地先跑一次，让仓库源码也正确）。

**方式 B：手动**。

```bash
node scripts/publish.mjs --owner=你的GitHub用户名
git add plugin.json && git commit -m "Set repository URL" && git push
```

然后 GitHub → Releases → Draft a new release → Tag version 填 `v1.1.0` → 把 `dist/package.zip` 拖进附件区 → Publish release。

建议 tag 与 `plugin.json` 的 `version` 对应（`v1.1.0` ↔ `1.1.0`），虽然 PR Check 不强制，但后续 stage 索引靠 `version` 判断是否有更新。

## 第 3 步：Fork bazaar 并提交 PR

1. Fork [siyuan-note/bazaar](https://github.com/siyuan-note/bazaar)，若已 fork 过先同步最新 `main`。
2. 在仓库根目录的 **`plugins.txt`** 末尾加一行（一行一个 `owner/repo`，无逗号、无空行、不重复）：

   ```
   <你的用户名>/siyuan-classic-titleimg
   ```

3. 一个 PR **只加这一个包**，不要顺手下架别的包、不要改 `themes.txt` / `deprecated.json` / `stage/**` / `.github/**`。检查器规定：改了列表文件时不能同时改其它路径，否则直接 FlowError。
4. PR 正文按模板确认三点：
   - 不涉及侵权内容（例如无商用授权的字体）——本插件图标与预览图是脚本从零生成的，无第三方素材；
   - 你是作者（或已获授权），同意思源社区集市收录、展示清单与说明文档、缓存并分发 `package.zip`，且许可证允许再分发——本插件为 AGPL-3.0-or-later；
   - 若闭源，需建私有源码仓库并授权 `@TCOTC`、`@88250`、`@Vanessa219`——本插件开源，不适用。
5. 机器人会把标题自动规范成 `Add <owner>/siyuan-classic-titleimg`。

> 关于授权的一个提醒：插件里的 74 条 CSS 是从思源 AGPL-3.0 源码逐字提取的。选择与思源一致的 AGPL-3.0-or-later，并在 README 的「License and data provenance / 许可与数据来源」里注明来源，是审核时最不容易被追问的做法。若审核者问起，直接指到 LICENSE 与 README 相应章节。

## 第 4 步：等 PR Check

自动检查依次验证（任一项出问题都会在 PR 里以中英文列出）：

1. 仓库公开、根目录有非空 `LICENSE` / `LICENSE.txt`；
2. 存在 Latest Release、含名为 `package.zip` 的 Asset、tag 可解析到 commit；
3. `package.zip` 路径只用 `/`、无符号链接、包根判定无歧义；
4. 包根有 `README.md`、`plugin.json`、`index.js`；
5. 清单字段在白名单内，`name` 未被占用、`url` 与 `owner/repo` 精确一致、`version` 是不带 `v` 的语义化版本、`readme` 声明的文件都在包里；
6. `icon` / `preview` 是包根文件、格式与扩展名一致、分别 ≤ 64 KiB / 512 KiB；
7. `backends` / `frontends` / `kernels` 取值合法，`all` 不与具体平台混用；
8. 包内没有点开头条目（`.git`、`.github`、`.gitignore`、`.DS_Store`）、没有 `*.tmp`、没有 `data/storage/{local,recent-doc,ref-used}.json`——这些文件会被思源数据同步忽略，装机后表现不一致。

`node scripts/publish.mjs --check` 已在本地复现了上述绝大部分规则。

**检查失败时不要另开新 PR**：直接修仓库或更新 Release 里的 `package.zip`，约 20 分钟后定时任务会自动复检；维护者也可以加 `Check` 标签立刻触发。通过后维护者会人工 review 再合并。

## 合并之后

索引通常几分钟内更新（可能要重启一次思源刷新集市缓存），之后用户就能在「设置 → 集市 → 插件」搜到「经典题头图」。

## 后续更新

**不需要再提 PR**：

1. 把 `plugin.json` 的 `version` 调高（如 `1.1.1`，语义化版本、不带 `v`）；
2. 推送代码，打新 tag 并发布新 Release（附件仍是新构建的 `package.zip`）；
3. 集市索引一般 1–3 小时内自动拉取。

### 本次 1.1.0（新增 12 款扩展经典样式）

本地清单已升到 `1.1.0` 并重新打包，但**集市仍分发 1.0.0**，因为 stage 索引只读 GitHub 的 Latest Release。要让新功能真正上架，需要：

```bash
git add -A
git commit -m "feat: add 12 preview-image styles and bump to 1.1.0"
git push origin master
git tag v1.1.0
git push origin v1.1.0
```

推标签后 `release.yml` 会自动用当前源码构建 `package.zip` 并附到 `v1.1.0` Release。等 Release 变为 Latest 且状态正常，集市索引会在 1–3 小时内更新到 1.1.0。也可不推标签，手动把本地 `dist/package.zip` 上传为 `v1.1.0` Release 的附件，效果相同。

若长时间没更新，多半是 `version` 忘递增，可查 bazaar 仓库里带 `stage-fail` 标签的 issue 和 Stage workflow 日志。

## 常见驳回原因速查

| 现象 | 原因 / 修法 |
| --- | --- |
| `url` 报错 | 仍是 `YOUR_GITHUB_ID` 占位符，或写成官方仓库地址；跑 `--owner=你的用户名` |
| 提示缺 `package.zip` | Release 是 draft / pre-release，或附件名不是 `package.zip` |
| 提示包根缺少文件 | zip 里多包了一层文件夹且并列多个目录，或文件不在根；用本仓库脚本重新打包 |
| 提示点开头条目 | 把 `.github/`、`.gitignore`、`.DS_Store` 打进去了；本脚本已排除 |
| 提示 `readme.*` 文件不存在 | 删了 `README.zh-CN.md` 却没同步改 `plugin.json` 的 `readme` |
| 提示仓库不公开 | 把仓库设为 Public |
| 提示 `version` 未提高 | 更新包时递增 `version` |
| FlowError：混改路径 | PR 里除 `plugins.txt` 外还改了别的文件 |
| 图标/预览图超限 | `icon.png` ≤ 64 KiB、`preview.png` ≤ 512 KiB，且必须是 PNG/JPEG/WebP/AVIF（不支持 SVG） |
