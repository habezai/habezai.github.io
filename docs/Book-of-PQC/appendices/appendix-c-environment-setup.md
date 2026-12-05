---
title: Appendix-C-Environment-Setup
parent: Appendices
---

# <a id="_top"></a>附录 C：环境配置

[首页](../index) › [附录](index) › 附录 C：环境配置

## 本页目录

- [你需要安装的内容](#what-you-need-installed)
- [克隆仓库](#clone-the-repository)
- [创建全新的虚拟环境](#create-a-fresh-virtual-environment)
- [代码块如何被验证](#how-the-code-blocks-are-verified)
- [运行某一章的 pytest 套件](#run-a-chapters-pytest-suite)
- [自己实现一章](#implementing-a-chapter-yourself)
- [第二部分补充：第 7 章至第 13 章的 NumPy](#part-ii-addendum-numpy-for-chapters-7-through-13)
- [量子模拟器不在范围内](#quantum-simulators-are-out-of-scope)
- [冒烟测试](#smoke-test)
- [常见配置问题](#common-setup-issues)
  - [第二部分某章出现“No module named ‘numpy’”](#no-module-named-numpy-in-a-part-ii-chapter)
  - [Pytest 报告“no tests ran”](#pytest-reports-no-tests-ran)
  - [python3 --version 报告 3.8 或 3.9](#python3---version-reports-38-or-39)
  - [venv 已激活，但 which python 仍指向系统 CPython](#the-venv-activates-but-which-python-still-points-at-the-system-cpython)
  - [某章的代码块在书中能运行，粘贴到 REPL 后却失败](#a-chapters-code-block-runs-in-the-book-but-fails-when-pasted-into-a-repl)
- [退出条件](#exit-condition)
- [参考文献](#references)

本书中每一个意在独立运行的代码块，都能在版本 3.10 或更新的原版 CPython 安装上运行。大多数章节只使用标准库。第 7 章至第 13 章的代码块，以及附录 D 中第 7 章与第 11 章的解答，还需要 NumPy 1.26 或更新版本；其他每一章都只用标准库。第 29 章的持久计数器代码块及其背后的 `pki_migration` 包仅限 POSIX：`fcntl` 锁定和目录 fsync 没有 Windows 标准库等价物，因此在 Windows 上请在 WSL 下运行它们。任何处都不假定其他第三方包。如果书中某个代码块在满足这些约束的机器上失败，那就是书中的一个 bug。请将其报告至 [contact@encryptorium.com](mailto:contact@encryptorium.com)，或在[伴随代码仓库](https://github.com/Encryptorium/book-of-pqc-code)上提交 issue。

第 4 章提到，对 Shor 量子周期查找步骤做端到端的教学模拟，通常要使用 Qiskit 或 Cirq 这类通用量子框架；此时它引用本附录。环境契约将两者都排除在外。本附录余下部分解释如何满足该契约。

## <a id="what-you-need-installed"></a>你需要安装的内容

两款软件，都是标准配置：

1. **CPython 3.10 或更新版本。** 教学代码用 PEP 604 联合语法（`bytes | None`）标注可选参数，这要求 3.10。该要求是下限，而非区间：任何 3.10 或更新版本的发行版都合格，包括自 2026 年 10 月起稳定的 3.15 系列。本书的持续集成在 CPython 3.12 上运行代码块和测试套件。在 Debian 与 Ubuntu 上包名为 `python3`。在 macOS 上，Homebrew 包 `python@3.12` 与 CI 运行的解释器相匹配。在 Windows 上，python.org 的官方安装程序附带较新的 CPython。
2. **git。** 伴随代码仓库位于 `https://github.com/Encryptorium/book-of-pqc-code`。任何较新的 git 发行版均可。

这就是全部清单。没有 Node.js，没有 Docker，没有 SageMath，没有 Rust 工具链。

## <a id="clone-the-repository"></a>克隆仓库

```plaintext
git clone https://github.com/Encryptorium/book-of-pqc-code.git
cd book-of-pqc-code
```

仓库包含全部 41 章的完整代码集。

布局如下：

- `chapter-code/chNN/` 是该章打印并由 CI 运行的每一个 Python 代码块，每个一块，随时可运行。这些文件由章节正文生成，因此你运行的就是页面所显示的，包括 `# ==>` 输出标记。标记为 `no-verify` 的代码块是门禁不运行的草稿，不会写在那里。见下面关于代码块数量的段落。
- `solutions/chNN-<slug>/` 是某一章的参考实现，作为一个独立的 Python 包。
- `exercises/chNN-<slug>/` 是同一个包，但该章所讲授的函数被替换为桩。每个桩保留其签名，在参考实现有 docstring 之处保留其 docstring，并增加一个契约块描述它对调用方负有什么义务。
- `tests/chNN/` 是 pytest 套件，包括某些章所具有的 NIST 向量比较。它对两棵目录树都能运行。

正文和图表不在这个仓库中。它们发布于 [https://book.encryptorium.com](../index)。编号练习的完整解答是附录 D。在 `exercises/` 中检验你工作的是 `tests/chNN/`，与检验 `solutions/` 的是同一套件。参考树是供你事后阅读的，而不是套件拿来与你的代码做 diff 的对象。

## <a id="create-a-fresh-virtual-environment"></a>创建全新的虚拟环境

```plaintext
python3 -m venv .venv
source .venv/bin/activate
```

在 Windows PowerShell 上，激活行改为 `.venv\Scripts\Activate.ps1`。

激活之后，在较新的 CPython 3.12 或更新版本的 venv 上执行 `pip list` 只显示 `pip`。CPython 3.10 与 3.11 还会把 `setuptools` 安装到新 venv 中，而某些经过发行版补丁的构建在任何版本上都会包含 `setuptools`（或 `wheel`）。两种输出都是正确的：pip 在隔离的 PEP 517 环境中构建每个 `solutions/chNN-*` 包，因此 venv 中已存在的 `setuptools` 在安装期间不起作用。本书参考包中需要一项外部依赖：NumPy 1.26 或更新版本，由其中六个声明（第 7 章至第 12 章的包）。另有两个包传递性地需要它，因为 `solutions/ch27-hybrid` 从 `solutions/ch11-mlkem` 导入 ML-KEM，而 `solutions/ch29-pki` 导入第 27 章的组合器。其他每个包都只依赖标准库运行。

## <a id="how-the-code-blocks-are-verified"></a>代码块如何被验证

本书正文中的 293 个 Python 代码块中，有 291 个带有 `# ==>` 预期输出标记。本书持续集成中的一道门禁会提取每个围栏 Python 代码块，隔离运行它，并将 stdout 与那些标记比较。没有标记的两个代码块就是标记为 `no-verify` 的两个，门禁会跳过它们：两者都是草稿，而非意在独立运行的代码片段。其他每个代码块都会运行，而语法错误或运行期异常无论标记说什么都会使门禁失败。

那道门禁读取章节 Markdown，因此它在正文所在之处运行，而非在代码仓库中运行。代码块仍会到达你手中。第二道门禁把每个已验证的章体代码块写出到 `chapter-code/chNN/`，并运行它写出的文件，因此你克隆中的副本是已验证的副本，而非它的转录。那就是 291 个中的 214 个。附录 D 页面上的 76 个代码块以及本页的 1 个在第二道门禁下运行但不导出，因为附录 D 的是完整答案，其更完整形式是 `solutions/` 包。两个 `no-verify` 草稿就是第一道门禁跳过的两个。运行其中一个只需克隆，格章节还需 NumPy：

```plaintext
python3 chapter-code/ch01/01-factor-trial-division.py
3233 = 53 x 61
```

每个文件在头部注释中注明其来自的章、节和页面。两个 `no-verify` 草稿不在那里发布，因为它们是门禁不运行的两个。

在两道门禁之间，除那两个草稿之外，书中打印的每个代码块都已执行过，且每个参考包都有自己的套件。这是两项独立的保证：某一章的清单单独验证，它不必是从旁边的包中剪切出来的。第 13 章是值得了解的案例，其中打印的 LLL 在 NumPy 下运行，而该包的估计器只用标准库且不实现任何格归约。

## <a id="run-a-chapters-pytest-suite"></a>运行某一章的 pytest 套件

`solutions/chNN-<slug>/` 下的每个包都在 `tests/chNN/` 处附带匹配的 pytest 套件。一章因拥有值得测试的代码而获得包和套件，这与在正文中打印代码不是一回事。第 3 章不打印任何代码，因此它没有 `chapter-code/ch03/`。其附录 D 答案是可执行的，因此它像其他任何章节一样附带 `solutions/`、`exercises/` 和 `tests/ch03`。Pytest 本身不属于标准库，也不声明为任何章节包的依赖，因为各章的运行时代码从不导入它。在运行任何测试套件之前，先向 venv 安装一次 pytest：

```plaintext
pip install pytest
```

然后从仓库根目录运行某一章：

```plaintext
pytest tests/ch04
```

无需先安装包。每个 `tests/chNN/conftest.py` 都把该章包的 `src/` 目录放到 `sys.path` 前端，因此套件直接从克隆中导入该包。

对于旗舰实现，该章测试目录下的 `test_vectors.py` 会逐字节地把包输出与 NIST 官方自动化密码验证协议（ACVP）向量进行对照。对于 ML-KEM（第 11 章），密钥生成、封装和解封装各自在全部三个参数集上对照 ACVP 向量。对于 ML-DSA（第 12 章），密钥生成和签名在全部三个参数集上逐字节复现 ACVP 向量，而验证接受每一个真实签名并拒绝每一个被篡改的签名。

对于 SLH-DSA（第 17 章），运行四项检查。十二个参数集对照 FIPS 205 表 2 固定，密钥生成在全部十二个参数集上复现 ACVP 向量。验证在全部十二个参数集上接受每一个有效的 ACVP 用例，并拒绝无效用例，后者由测试夹具在两个 128s 参数集上提供。签名生成在六个快速参数集上逐字节复现。六个小签名参数集运行太慢，无法在 CI 下运行，会跳过而不是被静默丢弃。一次干净的运行以每条断言对应 `passed` 或 `skipped` 结束。如果某个向量失败，则本书的实现偏离了已发布的规范，那就是一个 bug。

`pip install -e solutions/chNN-<slug>` 是可选的。它改变交互式 `import` 的解析位置，而不改变套件的行为。最多安装一棵树。练习包是参考包的副本，包含 `pyproject.toml`，因此两者声明相同的分发名称，而 pip 会把第二次安装视为替换第一次，而非保留两者。第 7 章至第 12 章无论如何都需要 venv 中有 NumPy。见下面“第二部分补充：第 7 章至第 13 章的 NumPy”一节。

## <a id="implementing-a-chapter-yourself"></a>自己实现一章

测试套件通过 `PQC_IMPL` 环境变量选择从哪棵树导入。它默认是 `solutions`，因此新克隆的即可显示为绿：

```plaintext
pytest tests/ch04
```

将其设为 `exercises`，改为针对桩工作：

```plaintext
PQC_IMPL=exercises pytest tests/ch04
```

在 Windows PowerShell 上，那一行分为赋值、运行和重置三步：

```plaintext
$env:PQC_IMPL = 'exercises'
python -m pytest tests/ch04
Remove-Item Env:PQC_IMPL
```

在你编写之前，每个被打桩的函数都会抛出 `NotImplementedError`，因此首次运行按设计是红的。打开 `exercises/ch04-classical-to-pq/`，实现一个函数，然后再次运行套件。失败会随着你的推进而收窄。

`PQC_IMPL` 会一次切换克隆中的每个包，而不只是你正在处理的那一章，而且少数几章会导入另一章的包。第 27 章导入第 11 章的 ML-KEM，第 29 章导入第 27 章和第 15 章的 XMSS。因此第 29 章的套件在 `exercises` 下运行，会在夹具设置时于第 15 章的 `xmss_keygen` 桩内部失败，还没走到任何要求你编写的内容。先实现它所依赖的章节，或者在此之前让该章针对 `solutions` 运行。

每一章只要有参考包，也就会有桩包，因此三棵树保持同步：一个 `solutions/chNN-<slug>` 包、一个匹配的 `exercises/chNN-<slug>` 包，以及一个 `tests/chNN` 目录一同附带。`PQC_IMPL=exercises` 对克隆中存在的每个测试目录都能解析。没有任何一章是它收集不到东西的。某一章可能缺少的是 `chapter-code/chNN/`，它只保存正文自己打印的清单：第 3 章不打印任何代码，因此没有该目录，但仍附带其他三棵树。

`PQC_IMPL` 只接受 `solutions` 或 `exercises`。任何其他值都会停止并报出点名该变量的错误，而不是一个令人困惑的导入失败。

有两点值得知道。大多数桩带有参考实现自身的 docstring，因此你据以实现的契约就是本书所描述的，而非转述。其余的是参考实现本身编写时没有 docstring 的函数，大多是单行地址访问器和域算术辅助函数，在这些地方契约块承载完整的契约。而且没有任何东西被隐藏：`solutions/` 就在同一个克隆中。阅读它会让你失去这道练习，这笔交易只有你能定价。

## <a id="part-ii-addendum-numpy-for-chapters-7-through-13"></a>第二部分补充：第 7 章至第 13 章的 NumPy

格构造各章（第 7 章至第 12 章）把 Module-LWE 秘密、公钥、密文和签名表示为 NumPy 整数数组。纯 Python 实现的教学代价是，线性代数内容消失在手工编写的循环里，而在任何完整的向量检查中，Module-LWE 的矩阵-向量乘积成为运行时间的主导。NumPy 让正文与运行时间都保持紧凑，又不添加读者无法跟上的任何抽象。

要运行任何第二部分章节，请在 venv 内安装 NumPy：

```plaintext
pip install "numpy>=1.26"
```

这是本书中任何章节引入的唯一第三方依赖。用 pip 安装第二部分包会自动完成：

```plaintext
pip install -e solutions/ch11-mlkem
```

安装后，`pip list` 显示 `numpy` 版本为 1.26 或更新。第 13 章包（格密码分析）只用标准库：它用 Python 的 `math` 模块做根-Hermite 因子的闭式代价估计，且不声明任何依赖。该章本身仍需要 NumPy，用于运行 Kannan 嵌入的玩具 LLL 代码块。

## <a id="quantum-simulators-are-out-of-scope"></a>量子模拟器不在范围内

第 4 章从零构建玩具 RSA 和玩具 ECDSA，然后用几行 `gcd` 算术在一个 9 位模数上走查 Shor 算法的经典后处理。该章刻意不做的是模拟量子周期查找子程序。经典地模拟一个有用的 Shor 电路本身在量子比特数上就是指数级的。端到端的教学实现通常会使用 Qiskit 或 Cirq 这类通用量子框架，而从零构建等价机制会是一次可观的绕路。把其中任何一个拉进读者的 venv，都会把该章的重点从经典后处理转移到模拟器配置，那是另一本书。

如果你想要端到端地看量子部分，原始的 Shor 论文（Shor, 1994）以及 Nielsen 与 Chuang 的教材（Nielsen &amp; Chuang, 2010 中的第 5.3 节）完整走查了该电路。本书在经典片段结束之处引用了两者。

## <a id="smoke-test"></a>冒烟测试

一旦 Python 安装完毕且 venv 已激活，这个代码块就确认环境：

```python
import hashlib


sha = hashlib.sha256(b"book-of-pqc setup ok").hexdigest()[:16]
print(sha)
# ==> e0ae8dc9e81b9052
```

只要代码块按原样运行，打印的前缀就是 `e0ae8dc9e81b9052`：相同字节的 SHA-256 不依赖于解释器或 venv。不同的前缀意味着代码块本身被改动过（字符串、切片或引号被编辑器改了）。该代码块不检查哪个解释器处于活动状态。若需如此，请运行 `python3 --version` 和 `which python3`（在 Windows 上为 `where python`），并确认 venv 的路径。

## <a id="common-setup-issues"></a>常见配置问题

以下几种情况最容易让读者卡住。

### <a id="no-module-named-numpy-in-a-part-ii-chapter"></a>第二部分某章出现“No module named ‘numpy’”

venv 已激活，但未安装 numpy。在 venv 内运行 `pip install "numpy>=1.26"` 并重试。

### <a id="pytest-reports-no-tests-ran"></a>Pytest 报告“no tests ran”

Pytest 是在仓库根目录以外的地方调用的。章节测试目录相对于它解析，因此 `cd` 进入克隆，并在那里运行 `pytest tests/chNN`。

### <a id="python3---version-reports-38-or-39"></a>`python3 --version` 报告 3.8 或 3.9

某些参考包用 PEP 604 联合标注一个可选参数，例如 `bytes | None`，却没有从 `__future__` 导入 `annotations`。在这两个版本上，标注在函数定义时就被求值，因此导入这些模块之一会抛出 `TypeError: unsupported operand type(s) for |`，而不是 `SyntaxError`。安装 CPython 3.10 或更新版本。如果某个系统包管理器固定了较旧的版本，python.org 的官方 CPython 安装程序能干净地绕过该固定。

### <a id="the-venv-activates-but-which-python-still-points-at-the-system-cpython"></a>venv 已激活，但 `which python` 仍指向系统 CPython

先检查激活脚本是被 source 的，而不是被执行的。source 的写法是 `source .venv/bin/activate`。执行该脚本会改为修改一个随后退出的子 shell 的 PATH，因此你所在的 shell 从来看不到它。如果它确实是被 source 的，请检查 PATH 和任何 `python` 别名，因为激活会前置环境自己的可执行目录，而上游脚本本身会重置命令哈希。

### <a id="a-chapters-code-block-runs-in-the-book-but-fails-when-pasted-into-a-repl"></a>某章的代码块在书中能运行，粘贴到 REPL 后却失败

验证门禁在一个全新的解释器中运行每个代码块。较早代码块中的变量不会泄漏到较晚的代码块中。如果某一章把一次计算拆分到两个代码块中，第二个代码块会重述它所需的变量，REPL 也需要同样处理。

## <a id="exit-condition"></a>退出条件

按照上述步骤操作的读者，拥有一个装有 CPython 3.10 或更新版本的 venv、一个代码仓库的新克隆，以及（对于格章节）NumPy 1.26 或更新版本。从仓库根目录运行 `pytest tests/` 会收集完整的 41 章套件，并应报告每个测试为通过或跳过、没有失败，因为套件默认针对参考实现。在 WSL 之外的 Windows 上有一个例外：整个 `tests/ch29` 套件会在收集阶段失败，因为它所测试的包导入了仅限 POSIX 的 `fcntl` 模块（上面第 29 章的例外情况）。某些用例按设计仍会跳过，最显眼的是六个小签名参数集上的 SLH-DSA 签名生成向量，它们运行太慢，无法在 CI 下运行。Pytest 为每个跳过打印一个 `s`，却不说明原因。在命令中加上 `-rs` 即可打印每一个的原因。从那时起，每一章的代码都是可复现的，而 `PQC_IMPL=exercises` 会把附带桩包的章节变成一道练习。

## <a id="references"></a>参考文献

- <a id="bib-nielsenchuang2010"></a>Nielsen, M. A., &amp; Chuang, I. L. (2010). *Quantum Computation and Quantum Information: 10th Anniversary Edition*. Cambridge University Press. [https://www.cambridge.org/highereducation/books/quantum-computation-and-quantum-information/01E10196D0A682A6AEFFEA52D53BE9AE](https://www.cambridge.org/highereducation/books/quantum-computation-and-quantum-information/01E10196D0A682A6AEFFEA52D53BE9AE)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)

---

**← 上一页：** [附录 B：符号参考](appendix-b-notation) ｜ **下一页：** [附录 D：习题解答](../appendix-d-solutions/index) →

[返回附录索引](index) ｜ [返回总目录](../index)
