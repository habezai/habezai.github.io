---
title: (置顶) just-the-docs
parent: Tools
nav_order: 0
---

# just-the-docs
{: .no_toc }

## Table of contents
{: .no_toc .text-delta }

<nav class="right-toc" markdown="1">
  1. 目录
  {:toc}
</nav>

## 1.创建新站点
> To get started with creating a site, simply:
> 1.click ["use this template"](https://github.com/just-the-docs/just-the-docs-template/generate) to create a GitHub repository

点击链接，填写一个仓库名，然后点击Create即可。
![](vx_images/168072486713038.png)

## 2.发布新站点
> go to Settings > Pages > Build and deployment > Source, and select GitHub Actions

![](vx_images/269311856677118.png)


## 3.网站首页和配置修改

`index.md` 简单demo

```markdown
---
title: 首页
layout: home
---

正文替换为实际内容
```

`_config.yml` 除了主题固定采用just-the-docs，别的都可依据实际使用值进行自定义。

```markdown
title: Habezai's Knowledge Farm
description: A Knowledge Farm for Habezai!

theme: just-the-docs

url: https://habezai.github.io

aux_links:
  "本项目源码":
    - "https://github.com/habezai/habezai.github.io"  
  "在线演示":
    - "https://github.com/habezai"  
  "个人GitHub":
    - "https://github.com/habezai"  
```

## 4.在本地构建和预览站点
假设你已经安装了 [Jekyll](https://jekyllrb.com/) 和 [Bundler](https://bundler.io/)，


- 安装
    1. [windows下安装Ruby(Ruby+DevKit )](https://rubyinstaller.org/downloads/)
    2. 
```bash
gem install jekyll bundler
``` 
    3. 查看安装状态
```bash
ruby -v
jekyll -v
bundler -v
```

- 修改你的工作目录到你的站点根目录。
- 执行 `bundle install`.
- 执行 `bundle exec jekyll serve --port 4001` 构建你的站点并在 `localhost:4001` 上预览(默认端口为4000,如果4000端口被占用,则使用4001端口)。
- 构建好的内容会存在 `_site` 目录下。

如果需要启用修改后自动刷新浏览器，执行 `bundle exec jekyll serve --livereload --port 4001` 即可。

差异是 `--livereload` 选项: 如果未指定,则默认不启用自动刷新功能,即使未设置此选项，修改markdown等文件的编译也是自动的,只是不会自动刷新浏览器。

## 5.在不同的平台上发布你构建的网站
只需要上传`_site`目录下的所有文件。

## 6.交互式 Python 代码块

正文里用 `python`（简写 `py` 也行）作为代码块的语言标记，就会自动升级成「可编辑 + 可运行 + 输出可打印」的互动块：

- 代码块顶部是工具栏：左侧标示语言，右侧四个按钮 **运行 / 编辑 / 复制 / 重置**。
- 点「运行」会真的在浏览器里执行这段 Python，下面弹出「输出」面板：`print` 的结果、异常的 traceback（已剔除 Pyodide 内部栈帧，只留你代码的行号）都显示在这里，右上角标注耗时。
- 点「编辑」把高亮代码换成可直接改写的输入框：`Tab` 缩进 4 空格，`Shift + Tab` 退格，`Ctrl / ⌘ + Enter` 直接运行。
- 改过的代码块会显示黄色「已修改」角标，内容按「页面路径 + 块序号」存进浏览器 localStorage，刷新还在；点「重置」恢复文章原文并清掉本地副本。
- 按 `Ctrl + P` 打印时工具栏自动隐藏，代码与输出完整展开，可以直接打印或导出 PDF。

运行机制有三个要点：

| 要点 | 说明 |
| --- | --- |
| 按需加载 | 页面只多一个约 12 KB 的脚本；Python 运行时（Pyodide，约 10 MB）等第一次点「运行」才从 CDN 下载，之后走浏览器缓存。只读不跑，就零额外流量。 |
| 隔离执行 | 代码跑在 Web Worker 里，写成 `while True:` 也只卡住后台线程，页面照常滚动；点「停止」立即终止，下一次运行会自动重建运行时。 |
| 共享命名空间 | 同一页所有代码块共用一个 Python 全局命名空间：先运行前面的块，后面的块就能直接用它的函数和常量。 |

单个代码块关闭互动 —— 在围栏结束之后单独写一行属性列表：

````markdown
```python
print("这一块保持静态高亮")
```
{: .no-run }
````

整页关闭 —— front matter 里加一行：

````markdown
---
title: 某个不想带交互的页面
interactive_code: false
---
````

换运行时来源 —— `_config.yml`：

````yaml
interactive_code:
  enabled: true
  pyodide_index_url: "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/"
````

把 Pyodide 的整套文件（`pyodide.js`、`pyodide.asm.js`、`pyodide.asm.wasm`、`python_stdlib.zip`、`pyodide-lock.json`）放进站点目录，再把 `pyodide_index_url` 指向它（结尾必须带斜杠），就变成完全自托管，不依赖外部 CDN。

实现位置：`assets/js/interactive-code.js`（界面与状态）、`assets/js/interactive-code-worker.js`（Pyodide Worker）、`_sass/custom/custom.scss` 里的「交互式 Python 代码块」一节。

下面这一段可以直接试：

```python
print("改我一行，再点运行")
for i in range(3):
    print("第", i + 1, "次")
```

## 7.数学公式不被 markdown 吃掉

KaTeX 只负责把 `$...$` 画成公式，但 `$...$` 里的字符是先经过 kramdown 的。kramdown 会把其中一些当成 markdown 语法，于是公式在页面上坏掉。三类真实故障与处理：

| 页面上的现象 | 原因 | 处理方式 |
| --- | --- | --- |
| 同一个词出现两遍，后面跟着裸 LaTeX | 行内公式里出现两个 `*`（例如 `$\mathbb{F}_p^*$` 出现两次），被配成 `<em>` 插进 `$...$` 中间，定界符错位，auto-render 把后面的正文也吞进公式 | 源文件写 `^{\ast}`；其余由插件转义 |
| 下标被拆断，如 `$\mathbb{Z}_n$` 与 `$\mathbb{Z}_{n_1}$` | 两个 `_` 被配成 `<em>` | 插件统一转义 |
| 集合花括号消失，`$\{0,1\}$` 渲染成 `0,1` | kramdown 吃掉 `\{` 的反斜杠 | 源文件写 `\\{` 与 `\\}` |
| 表格里的公式被切成两个单元格，如 `$(|C|)^{-r}$` | 表格把 `|` 当列分隔符 | 插件转义；`\|` 统一换成等价的 `\Vert` |

统一保护在 `_plugins/math_escape.rb`：markdown 转换前，只对行内 `$...$` 内的 `_` `*` `|` 补一个反斜杠，kramdown 会把它去掉，KaTeX 收到的仍是原字符，渲染结果不变。展示公式 `$$...$$`、围栏代码块、行内代码都不在改动范围内。

写新内容时记住一句：**星号写 `\ast`，花括号写双反斜杠，竖线交给插件**。

需要注意部署方式：本仓库由 `.github/workflows/pages.yml` 在 Actions 里跑 `bundle exec jekyll build`，所以 `_plugins/` 生效；如果改用 GitHub Pages 的「内置构建」（Deploy from a branch），自定义插件会被忽略，那时只能靠源文件里的 `^{\ast}` 与 `\\{`。
