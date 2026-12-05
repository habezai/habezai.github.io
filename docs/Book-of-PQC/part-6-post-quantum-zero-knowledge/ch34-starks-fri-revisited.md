---
title: Chapter-34-STARKs-and-FRI-Revisited
parent: Part-6-Post-Quantum-Zero-Knowledge
---

# <a id="_top"></a>第 34 章：重访 STARK 与 FRI

[首页](../index) › [第六部分：后量子零知识](index) › 第 34 章：重访 STARK 与 FRI

## 本页目录

- [一个 STARK 由四个阶段构成，一份证明](#a-stark-is-four-stages-one-proof)
- [八个 Fibonacci 步骤，一份非交互证明](#eight-fibonacci-steps-one-non-interactive-proof)
- [AIR、LDE 与 Reed-Solomon 提升](#air-lde-and-the-reed-solomon-lift)
- [构建证明](#building-the-proof)
  - [4.1 算术化](#41-arithmetization)
  - [4.2 LDE](#42-lde)
  - [4.3 带 Fiat-Shamir 挑战的 FRI](#43-fri-with-fiat-shamir-challenges)
  - [4.4 转录与 grinding](#44-transcript-and-grinding)
  - [4.5 证明者与验证者的接线](#45-prover-and-verifier-wiring)
- [组合可靠性预算](#composing-the-soundness-budget)
  - [5.1 逐轮 FRI 可靠性](#51-per-round-fri-soundness)
  - [5.2 跨折叠轮的组合](#52-composition-across-folding-rounds)
  - [5.3 通过 DFMS20 的 Fiat-Shamir 编译](#53-fiat-shamir-compilation-via-dfms20)
  - [5.4 grinding](#54-grinding)
  - [5.5 求和公式](#55-summation-formula)
  - [5.6 部署参数的 QROM 核算](#56-deployment-parameter-qrom-accounting)
  - [5.7 CNFL 特化](#57-cnfl-specialization)
- [参数旋钮及其作用](#parameter-knobs-and-what-they-buy)
- [第 34 章的终点与第 35 章的接续](#where-chapter-34-ends-and-chapter-35-picks-up)
- [练习](#exercises)
- [参考文献](#references)

一个 STARK 由四个阶段组合而成：L1 的算术化、L1 到 L2 桥接处的低次扩展、L2 的 FRI 邻近性测试、L4 的 Fiat-Shamir 编译。第 31 章命名了这些层。第 32 章以综述加玩具的深度构建了 L2 的 FRI 原语。第 33 章构建了 L4 的 QROM 分析，陈述了 DFMS20 的多轮界以及本部分据以确定大小的模型，并把基于 FRI 的 SNARK 的 QROM 组合标记为在部署参数下尚待完成。本章把这些部件组装成一个完整的端到端系统。运营者读完后，会知道哪个参数支配可靠性的哪个阶段，以及各阶段如何组合。

## <a id="a-stark-is-four-stages-one-proof"></a>一个 STARK 由四个阶段构成，一份证明

STARK 验证者接收一份非交互证明并接受或拒绝。该证明认证一个形如“某条轨迹满足某个算术计算”的公开声明。该证书背后的证明者—验证者结构是一条四阶段流水线。第一阶段是算术化：计算被编译为 AIR（代数中间表示），后者在逐行轨迹上命名转移约束与边界约束（Ben-Sasson 等，2018b）。第二阶段是低次扩展：轨迹被插值为一个多项式，并在一个更大的 Reed-Solomon 域上求值。第三阶段是 FRI 邻近性：码字被默克尔承诺，并证明其接近一个低次多项式。第四阶段是 Fiat-Shamir：每个验证者挑战都被替换为对迄今转录的哈希，使协议在随机预言机模型中是非交互的。

每个阶段贡献一个可靠性项，汇入第 5 节推导的组合界。表 34.2 位于关于参数旋钮的收尾一节，它列出了运营者用来收紧任一特定项的旋钮。

运营者的决策在于：在选定的参数点上，四个阶段中哪一个支配组合界。第 5.5 节给出该求和。

![基于 FRI 的 STARK 的四个阶段，从左到右](../figures/ch34-fig1.svg)

*图 34.1。前四个方框是四个阶段；第五个是它们产出的证明。每个方框下方的标签命名该阶段对组合界的贡献，其中第一个和最后一个根本不贡献可靠性项。*

## <a id="eight-fibonacci-steps-one-non-interactive-proof"></a>八个 Fibonacci 步骤，一份非交互证明

贯穿全章的示例是域 `F_97` 上一条长度为 8 的 Fibonacci 轨迹。轨迹从 `(1, 1)` 出发，应用递推 `trace[i+2] = trace[i+1] + trace[i]`，产生 `(1, 1, 2, 3, 5, 8, 13, 21)`。这些值都很小，且模 97 非平凡。初值 1 出现两次，因为轨迹从 `(1, 1)` 开始。AIR 为 `0..5` 中的 `i` 记录一条转移约束 `trace[i+2] - trace[i+1] - trace[i] == 0`，并记录两条边界约束 `trace[0] == 1`、`trace[1] == 1`。六条转移残差加两条边界残差，对诚实轨迹产生一个全零的残差列表。

选择域 `F_97` 是有意为之。其乘法群的阶为 `96 = 2^5 * 3`。2-adic 因子 `2^5 = 32` 恰好大到足以在阶为 8 的轨迹域上、以放大因子四支撑一个大小为 32 的 LDE 域。第 32 章的 FRI 模块使用同一个素数。折叠约定无需调整域算术即可沿用。

轨迹域是由 `g_8 = 64` 生成的阶为 8 的子群（由本原根 5 经 `5^12 mod 97 = 64` 导出）。LDE 域是由 `g_32 = 28` 生成的阶为 32 的子群的陪集 `5 * <g_32>`，通过整体乘以 5 平移到该子群之外。该陪集的两条性质是承重的。它与轨迹域不相交，这使轨迹域消失多项式在每个 LDE 点上非零。它在取负下封闭，因为 `-1 = g_32^16` 位于阶为 32 的子群内部，而 FRI 折叠只要求 LDE 域上的取负封闭性。

```python
# Block 1: pedagogical slice of starks.arithmetization.fibonacci_air and
# evaluate_air (stdlib only).


PRIME = 97
TRACE_LENGTH = 8


def fibonacci_trace(length, prime):
    if length < 2:
        raise ValueError("length must be at least two")
    trace = [1, 1]
    for _ in range(length - 2):
        trace.append((trace[-1] + trace[-2]) % prime)
    return trace


def transition_residue(trace, i, prime):
    return (trace[i + 2] - trace[i + 1] - trace[i]) % prime


def boundary_residues(trace, prime):
    return [(trace[0] - 1) % prime, (trace[1] - 1) % prime]


trace = fibonacci_trace(TRACE_LENGTH, PRIME)
transitions = [transition_residue(trace, i, PRIME) for i in range(TRACE_LENGTH - 2)]
boundaries = boundary_residues(trace, PRIME)


print("trace:", trace)
print("transition residues:", transitions)
print("boundary residues:", boundaries)
# ==> trace: [1, 1, 2, 3, 5, 8, 13, 21]
# ==> transition residues: [0, 0, 0, 0, 0, 0]
# ==> boundary residues: [0, 0]
```

本章印出的每个 Python 代码块，在配套仓库中也都是独立文件，位于 `chapter-code/ch34/` 下，每个块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆与环境运行方式。

残差列表全为零。证明者声称该轨迹满足 AIR，并构造一份非交互证明。验证者在三项检查后接受：对所发送轨迹的 AIR 检查、对所承诺码字的 FRI 邻近性检查，以及码字与轨迹的 Lagrange 插值在每个查询位置上的一致性检查。第 3 节与第 4 节构建每一部件。

## <a id="air-lde-and-the-reed-solomon-lift"></a>AIR、LDE 与 Reed-Solomon 提升

以下符号在全章范围内被保留。后续各节假定这些定义，不再重新引入。

| 符号 | 含义 |
| --- | --- |
| `p` | 域的素数（贯穿示例中为 97）。 |
| `L` | 轨迹长度（8）。 |
| `N` | LDE 域大小（32）。 |
| `rho` | 码率 `L / N`（1/4）。 |
| `r_FRI` | FRI 折叠轮数，对于次数界 `L` 为 `log_2 L`（玩具中为 3）。 |
| `r_FS` | 不同的公开掷币 Fiat-Shamir 轮数。该计数取决于配置。玩具中收缩为 `r_FRI + 1 = 4`（每次折叠一个挑战，然后是查询轮）。ethSTARK IOP 有 `r_eth` 轮，按（Ben-Sasson，2021）的定理 5，为三加上 `fri_step_list` 每个条目一个，而该定理的证明又多数了一轮。按定理的计数，第 5.7 节所用的 `r_FS = 6` 对应一个三层 FRI 步骤列表。不同的步骤列表会按每增加或删除一个 FRI 层而将计数移动一。第 5.3 节列出各次抽取并给出两种计数。 |
| `mu` | 独立 FRI 查询路径的数量。每条路径选取一个 LDE 位置并沿它穿过每个折叠层。运行 `mu` 条路径得到针对一个 `delta_0`-远码字的 `mu` 次独立抽取。 |
| `g` | 转录上的 grinding 位。 |
| `q` | 攻击者的量子查询预算。 |
| `k` | 目标后量子可靠性（以位计）。 |
| `delta_0` | 邻近性间隙阈值（相对汉明距离）。 |

符号 `r` 从不单独使用。当折叠轮数与 Fiat-Shamir 轮数同时出现时，各自携带其下标。

第 32 章把次数界写作 `d`。这里次数界就是轨迹长度，因此本章将其写作 `L`。

AIR 是对一种计算的紧凑代数描述（Ben-Sasson 等，2018b，第 2.2 节）。对于轨迹长度 `L` 和域素数 `p`，轨迹是一个函数 `trace : {0, ..., L - 1} -> F_p`。转移约束是一个作用于滑动行窗口上的多项式，它必须在每个起始位置为零。该多项式表达式是语法性的，意指它不命名任何具体的域元素。边界约束还会命名具体的行/值对（例如 `trace[0] == 1`）。设计 AIR 的运营者选择轨迹长度、窗口宽度、每条转移约束的多项式表达式，以及每条边界约束的行/值对。这些选择反映计算的结构，而非其一般情形下的输入。

Reed-Solomon 低次扩展把轨迹变为一个码字。设 `T = {omega^i : i = 0..L-1}` 为轨迹域，其中 `omega` 是 `F_p^*` 中阶为 `L` 的生成元。Lagrange 插值产生唯一一个次数小于 `L` 的多项式 `t(x)`，满足 `t(omega^i) = trace[i]`。LDE 域 `D` 是一个大小为 `N = L / rho` 的更大集合，其中 `rho` 是码率，`rho^{-1}` 是放大因子。在 `D` 上对 `t(x)` 求值，得到长度为 `N` 的 Reed-Solomon 码字 `c = (t(x) : x in D)`。该码字位于次数小于 `L`、相对距离至少为 `1 - rho` 的 Reed-Solomon 码之内。

运营者的决策是放大因子 `1/rho`，它确定第 5.1 节中的邻近性间隙阈值，从而确定针对一个远离该码的字在每次查询下的捕获概率。

![经由 Lagrange 插值从轨迹到 Reed-Solomon 码字](../figures/ch34-fig2.svg)

*图 34.2。左：轨迹在阶为 8 的轨迹子群上求值。右：插值所得多项式 `t(x)` 在大小为 32 的 LDE 陪集上求值，产生一个码率为 1/4 的 Reed-Solomon 码字。*

Reed-Solomon 编码不是一个密码学步骤。它是一种冗余注入：大小为 `L` 的轨迹变为大小为 `N` 的码字，而 `N` 个求值中的任意 `L` 个都足以重构 `t(x)`。FRI 利用的正是这种冗余。一个码字——即一个次数小于 `L` 的多项式的求值——会通过 FRI 邻近性测试。一个远离所有此类多项式的字则以高概率失败。第 5.1 节量化该阈值。

这里涉及三篇论文，其功劳值得准确说明。FRI 及其首个可靠性分析归功于 Ben-Sasson、Bentov、Horesh 与 Riabzev（Ben-Sasson 等，2018a）。该分析需要在很小码率下仍保持很大的查询次数。DEEP-FRI 通过在求值域之外采样改进了它（Ben-Sasson、Goldberg 等，2020）。邻近性间隙定理是一个独立而且更晚的结果，归功于 Ben-Sasson、Carmon、Ishai、Kopparty 与 Saraf（BCIKS），他们对 Reed-Solomon 码将其证明到 Johnson / Guruswami-Sudan 列表译码界 `1 - sqrt(rho)`（Ben-Sasson、Carmon 等，2020）。这一结果常被误归功于 FRI 论文。FRI 论文给出的是协议本身，而非该间隙。

BCIKS 定理 1.2 用依所处区域而定的误差 `eps_gap(rho, N, |F_p|, delta_0)` 来界定 `Pr[delta(f_beta, C) <= delta_0]`。在唯一译码区域 `delta_0 <= (1 - rho) / 2` 中，该界为 `O(N / |F_p|)`。在 Johnson 区域 `(1 - rho) / 2 < delta_0 < 1 - sqrt(rho)` 中，它为 `O(N^2 / (|F_p| * poly(rho, eta)))`，其中 `eta = (1 - sqrt(rho)) - delta_0`，这要求 `|F_p|` 至少为 `N` 的二次，才能保持非平凡。

唯一译码半径 `(1 - rho) / 2` 与 Johnson 界 `1 - sqrt(rho)` 在非正式的 STARK 写作中常被混为一谈。BCIKS 邻近性间隙一直成立到更大的 Johnson 界，但伴随的是更大的 Johnson 区域误差项，而非更简单的 `O(N / |F_p|)` 形式。在 `mu` 条独立 FRI 查询路径上，针对一个 `delta_0`-远码字的可靠性误差至多为 `(1 - delta_0)^mu`：每条路径以至少 `delta_0` 的概率捕获一个出错位置，而验证者只有在全部 `mu` 条路径都错过时才接受一个出错字。

## <a id="building-the-proof"></a>构建证明

随后有五个小节：算术化、LDE、带 Fiat-Shamir 挑战的 FRI、转录与 grinding、证明者与验证者的接线。

### <a id="41-arithmetization"></a>4.1 算术化

`AIR` 类型位于 [`solutions/` 下的 `ch34-starks` 包](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch34-starks)中。核心类型是 `TransitionConstraint`（带窗口宽度与求值回调）、`BoundaryConstraint`（带行索引与期望值）以及 `AIR`（一个容器）。Fibonacci AIR 由一个辅助函数产出，它把递推与两条边界连接在一起。

```python
# Block 2: pedagogical slice of starks.arithmetization.AIR and
# TransitionConstraint (stdlib only).


from collections import namedtuple


TransitionConstraint = namedtuple("TransitionConstraint", ["window", "evaluator", "name"])
BoundaryConstraint = namedtuple("BoundaryConstraint", ["row", "expected", "name"])


def fib_rec(trace, i, p):
    return (trace[i + 2] - trace[i + 1] - trace[i]) % p


fibonacci_transition = TransitionConstraint(window=3, evaluator=fib_rec, name="fib_rec")
fibonacci_boundaries = [
    BoundaryConstraint(row=0, expected=1, name="fib_init_0"),
    BoundaryConstraint(row=1, expected=1, name="fib_init_1"),
]


def evaluate_air(trace, transitions, boundaries, prime):
    if len(trace) < max((t.window for t in transitions), default=0):
        raise ValueError("trace shorter than largest window")
    residues = []
    for t in transitions:
        for i in range(len(trace) - t.window + 1):
            residues.append(t.evaluator(trace, i, prime))
    for b in boundaries:
        residues.append((trace[b.row] - b.expected) % prime)
    return residues


trace = [1, 1, 2, 3, 5, 8, 13, 21]
residues = evaluate_air(trace, [fibonacci_transition], fibonacci_boundaries, 97)
print(len(residues), "constraints;", "all zero" if not any(residues) else "violations")
# ==> 8 constraints; all zero
```

畸形轨迹（长度与 AIR 不匹配、窗口大于轨迹）会立即抛出 `ValueError`。整个包的错误契约是：对结构性畸形抛出异常，对未满足约束的轨迹返回非零残差。本章的内联代码块遵循同一契约。

### <a id="42-lde"></a>4.2 LDE

轨迹多项式先在轨迹域上经 Lagrange 插值，然后在 LDE 域上求值。LDE 模块暴露域构造器与多项式求值例程。代码块 3 对 Fibonacci 轨迹插值，并在前四个 LDE 点求值。

```python
# Block 3: pedagogical slice of starks.lde.extend_polynomial and
# starks.arithmetization.interpolate_trace (stdlib only).


PRIME = 97
TRACE_GEN = 64    # order 8
LDE_GEN = 28      # order 32
COSET_SHIFT = 5   # outside the order-32 subgroup


def power_sequence(g, n, p):
    seq, x = [1], 1
    for _ in range(n - 1):
        x = (x * g) % p
        seq.append(x)
    return seq


def lagrange_coeffs(ys, xs, p):
    n = len(ys)
    coeffs = [0] * n
    for j in range(n):
        num = [1]
        denom = 1
        for m in range(n):
            if m == j:
                continue
            new = [0] * (len(num) + 1)
            for idx, c in enumerate(num):
                new[idx] = (new[idx] - c * xs[m]) % p
                new[idx + 1] = (new[idx + 1] + c) % p
            num = new
            denom = (denom * (xs[j] - xs[m])) % p
        scale = (ys[j] * pow(denom, -1, p)) % p
        for idx, c in enumerate(num):
            coeffs[idx] = (coeffs[idx] + scale * c) % p
    return coeffs


def eval_poly(coeffs, x, p):
    result = 0
    for c in reversed(coeffs):
        result = (result * x + c) % p
    return result


trace = [1, 1, 2, 3, 5, 8, 13, 21]
trace_dom = power_sequence(TRACE_GEN, 8, PRIME)
lde_dom = [(COSET_SHIFT * x) % PRIME for x in power_sequence(LDE_GEN, 32, PRIME)]


coeffs = lagrange_coeffs(trace, trace_dom, PRIME)
codeword = [eval_poly(coeffs, x, PRIME) for x in lde_dom]


print("trace domain size:", len(trace_dom), "LDE domain size:", len(lde_dom))
print("first four codeword values:", codeword[:4])
# ==> trace domain size: 8 LDE domain size: 32
# ==> first four codeword values: [95, 73, 80, 45]
```

该码字有 32 个值。代码块 3 中出现了四个。完整的 32 点码字是 `t(x)` 在陪集上的 Reed-Solomon 编码。每个 LDE 点都是模 97 的非零剩余，而由陪集构造，消失多项式 `Z_T(x) = prod_{w in T} (x - w)` 在每个 LDE 点上非零。这一简化流水线不需要 `Z_T`（第 4.5 节讨论该简化），但对于任何未来引入组合多项式的扩展，这种不相交性都是承重的。

### <a id="43-fri-with-fiat-shamir-challenges"></a>4.3 带 Fiat-Shamir 挑战的 FRI

FRI 分轮折叠码字。每一轮把 `(x, -x)` 配对、并用 `x^2` 处的单个值取代它们，从而把域减半。折叠值为 `even + beta * odd / x`，其中 `even = (f(x) + f(-x)) / 2`、`odd = (f(x) - f(-x)) / 2`，`beta` 是该轮的挑战。这一机制的交互式版本出现在第 32 章。这里验证者的 `beta` 从 Fiat-Shamir 转录中抽取。在完整协议中，第 4.4 节在挤出下一个 `beta` 之前，把每一轮的默克尔根吸收进转录。代码块 4 为紧凑计，略去逐轮吸收，只展示挤出与折叠循环；代码块 5 使用会执行吸收步骤的完整生产证明者。

```python
# Block 4: pedagogical slice of starks.fri_full.fri_prove folding loop
# plus starks.transcript.Transcript.squeeze_int (stdlib only).


import hashlib


class Transcript:
    def __init__(self, sep):
        self.state = hashlib.sha256(b"ch34-tx|" + sep).digest()
        self.counter = 0


    def absorb(self, label, data):
        length = len(data).to_bytes(8, "big")
        self.state = hashlib.sha256(self.state + label + length + data).digest()


    def squeeze_int(self, label, modulus):
        ctr = self.counter.to_bytes(8, "big")
        self.counter += 1
        buf = hashlib.sha256(self.state + label + ctr).digest()
        self.state = hashlib.sha256(self.state + buf).digest()
        return int.from_bytes(buf, "big") % modulus


def fold_once(cw, dom, beta, p):
    if len(cw) != len(dom) or len(cw) & 1:
        raise ValueError("codeword must be even-length and match domain")
    half = len(cw) // 2
    two_inv = pow(2, -1, p)
    new_cw, new_dom = [], []
    # In a cyclic-group domain laid out as powers of a single generator,
    # x and -x sit half the domain apart, so cw[i + half] is f(-x).
    for i in range(half):
        fx, f_neg, x = cw[i], cw[i + half], dom[i]
        even = ((fx + f_neg) * two_inv) % p
        odd = ((fx - f_neg) * two_inv) % p
        odd = (odd * pow(x, -1, p)) % p
        new_cw.append((even + beta * odd) % p)
        new_dom.append((x * x) % p)
    return new_cw, new_dom


PRIME = 97
codeword = [95, 73, 80, 45, 24, 3, 63, 18, 38, 81, 79, 6, 9, 53, 69, 41,
            75, 50, 76, 28, 2, 78, 54, 93, 46, 92, 33, 46, 56, 12, 85, 68]
domain = [5, 43, 40, 53, 29, 36, 38, 94, 13, 73, 7, 2, 56, 16, 60, 31,
          92, 54, 57, 44, 68, 61, 59, 3, 84, 24, 90, 95, 41, 81, 37, 66]


tx = Transcript(b"ch34-stark")
betas = []
for j in range(3):
    beta = tx.squeeze_int(b"fri-beta-" + j.to_bytes(4, "big"), PRIME)
    betas.append(beta)
    codeword, domain = fold_once(codeword, domain, beta, PRIME)


print("betas mod 97:", betas)
print("folded codeword after 3 rounds:", codeword)
# ==> betas mod 97: [35, 40, 48]
# ==> folded codeword after 3 rounds: [85, 85, 85, 85]
```

三次折叠后，码字在大小为 4 的域上是常数 `85`。对于 32 点域上次数界为 8 的码字，三次折叠已经足够：每次折叠把码字的次数界减半，因此三次折叠把界从 8 降到 1（常数）。独立包同样止步于三次，而且该计数是承重的而非便利之举：第四次折叠也会把每个次数低于 16 的多项式压成常数，因此一个折叠四次并检查常数性的验证者，会接受一个码率为 1/2 的码，而 STARK 声称的是码率 1/4。对于次数界 `L`，折叠次数为 `log_2 L`，最终码字位于 `N / L` 个点上。FRI 验证者检查三件事：每一轮的默克尔承诺在被查询位置及其折叠伙伴处一致打开，每一对相邻轮之间的折叠一致性等式成立，以及最终码字是常数。折叠伙伴不是可选项。折叠等式有两个输入，而一个只认证被查询叶子的验证者会让证明者自由选择另一个输入，这足以把任意码字折叠到任意已承诺的后继上。一个不接近任何次数低于码率所隐含界的多项式的起始字，会以在第 5.1 节中界定的概率之外产生一个非常数最终字。

运营者的决策是查询次数、折叠深度与 grinding 难度之间的权衡，其 nonce 在抽取查询位置之前被转录吸收。

![带转录导出挑战的 FRI 折叠轮](../figures/ch34-fig3.svg)

*图 34.3。每一轮把域减半。每一轮的 `beta` 都从吸收了上一轮默克尔根的转录中导出。绿色最终方框标记三次折叠把次数低于 `L = 8` 的码字在 `N / L = 4` 个点上变成的常数。第四次折叠也会把次数低于 16 的压平。*

### <a id="44-transcript-and-grinding"></a>4.4 转录与 grinding

每一个 FRI 折叠挑战与每一个查询位置都从同一份转录中挤出。转录在每产生一个默克尔根时就吸收它，因此后续的挤出依赖于证明者所做的每一个承诺。证明者无法选择 `beta` 来抵消一个有缺陷的字，因为 `beta` 在证明者看到它之前就已被绑定到所承诺的字上。

Grinding 在查询选择阶段之前增加一个针对每份证明的工作量证明（PoW）。在最后一个默克尔根被吸收之后、任何查询位置被挤出之前，证明者搜索一个 nonce，使得 `sha256(state || nonce)` 至少有 `g` 个尾随零位，并吸收它。验证者针对同一状态检查该 nonce，吸收它，然后才导出位置，因此 nonce 决定了查询哪些位置。这一顺序是承重的。Grinding 把可靠性预算中的查询遗漏项减弱 `2^{-g}` 倍，因为经典伪造者得以看到的每一个查询集，平均要花费约 `2^g` 次哈希求值才能达到（第 5.4 节给出量子情形下的数值）。在位置固定之后才找到的 nonce 毫无价值：伪造者免费搜索一个有利的查询集，最后只支付一次工作量证明。ethSTARK 把其工作量证明放在同一点，即证明者所有承诺之后、查询阶段之前（Ben-Sasson，2021，第 3.11.3 节与 §6.3）。Grinding 不减弱邻近性间隙项或坏 beta 项，因为这些挑战在 nonce 存在之前就已被挤出。第 5.4 节给出判断 nonce 能触及哪些项的规则。

已部署和接近部署的 FRI 流水线在 grinding 多少位上差别很大。Block 与 Tiwari 对 2024 年 5 月 6 日当时参数的调查发现：RISC Zero 中为零，Plonky2 中为 16，Stone 的示例配置中为 24，SHARP 验证者中为 31，dYdX 中为 32（Block &amp; Tiwari，2024 中的表 2）。玩具将 `g = 4` 或 `g = 6`，以保持示例运行得快。

### <a id="45-prover-and-verifier-wiring"></a>4.5 证明者与验证者的接线

玩具证明者把轨迹以明文形式与 FRI 证明一起发送。生产 STARK 不发送它：验证者通过一个组合多项式（转移约束商与边界约束商的随机线性组合）检查约束，而 FRI 也证明该多项式是低次的。不发送轨迹并不等同于隐藏它。零知识需要对轨迹及其承诺做单独的随机化，本章与它的玩具一样省略了这一步。本章为教学上的紧凑性而舍弃了组合多项式。

玩具直接在所传输的轨迹上检查 AIR。它额外的一致性检查确保所承诺的低次字编码了该轨迹。对于每一条 FRI 查询路径，所承诺的字在该路径顶层 LDE 点 `x` 处的打开值必须等于 `t(x)`，其中 `t(x)` 是所发送轨迹的 Lagrange 插值。生产 STARK 在不发送完整轨迹的情况下证明约束关系，使用的是本玩具省略的多项式检查。

每条路径的一致性遗漏概率至多为 `(L - 1) / N`。两个次数小于 `L` 的不同多项式在 `N` 元 LDE 域上至多在 `L - 1` 个点处一致，而在 Fiat-Shamir 下，FRI 查询的顶层位置在该域上是均匀的。在 `mu` 条独立路径上，复合遗漏概率至多为 `((L - 1) / N)^mu`。生产 STARK 所封堵的路径（组合多项式加 DEEP 一致性）在本玩具中按设计保持开放。

```python
# Block 5: pedagogical slice of starks.prover.stark_prove and
# starks.verifier.stark_verify (stdlib only).


import sys
sys.path.insert(0, "solutions/ch34-starks/src")
from starks.arithmetization import fibonacci_air, fibonacci_trace
from starks.prover import stark_prove
from starks.verifier import stark_verify


air = fibonacci_air()
trace = fibonacci_trace()
honest_proof = stark_prove(air, trace, num_queries=6, grinding_bits=4)
print("honest proof accepted:", stark_verify(air, honest_proof, num_queries=6, grinding_bits=4))


forged_proof = stark_prove(air, trace, num_queries=6, grinding_bits=4)
forged_proof.trace[4] = (forged_proof.trace[4] + 1) % 97
print("forged proof accepted:", stark_verify(air, forged_proof, num_queries=6, grinding_bits=4))
# ==> honest proof accepted: True
# ==> forged proof accepted: False
```

代码块 5 的伪造改动一个轨迹值，这破坏了递推，因此验证者的 AIR 检查会在 FRI 或一致性检查运行之前拒绝它。一份只有一致性检查才能捕获的证明保留诚实轨迹、却承诺一个不同的字：即某条改动了一个值的轨迹的 LDE。代码块 6 用包中的原语构建它，并像证明者与验证者那样为转录设置种子。

```python
# Block 6: the honest trace sent with the LDE of another trace committed
# (stdlib only).


import sys
sys.path.insert(0, "solutions/ch34-starks/src")
from starks.arithmetization import (evaluate_air, fibonacci_air, fibonacci_trace,
                                    interpolate_trace)
from starks.fri_full import fri_prove, fri_verify
from starks.lde import eval_poly, extend_polynomial, lde_domain, trace_domain
from starks.prover import STARKProof
from starks.transcript import Transcript
from starks.verifier import stark_verify


air, trace = fibonacci_air(), fibonacci_trace()
other = list(trace)
other[4] = (other[4] + 1) % 97    # the trace Block 5 forged
t_dom, l_dom = trace_domain(), lde_domain()
honest_word = extend_polynomial(interpolate_trace(trace, t_dom, 97), l_dom, 97)
swapped_word = extend_polynomial(interpolate_trace(other, t_dom, 97), l_dom, 97)


def seeded_transcript():
    # What stark_prove and stark_verify absorb before FRI starts.
    tx = Transcript(domain_sep=b"ch34-stark")
    for label, value in [(b"prime", 97), (b"trace-length", 8), (b"lde-size", 32)]:
        tx.absorb_int(label, value, num_bytes=8)
    for v in trace:
        tx.absorb_int(b"trace-value", v, num_bytes=8)
    return tx


fri = fri_prove(initial_codeword=swapped_word, initial_domain=l_dom, prime=97,
                transcript=seeded_transcript(), num_queries=6, grinding_bits=4,
                degree_bound=8)
proof = STARKProof(trace=list(trace), trace_commitment=fri.commitments[0], fri_proof=fri)


fri_ok = fri_verify(proof=fri, initial_domain=l_dom, prime=97,
                    transcript=seeded_transcript(), num_queries=6, grinding_bits=4,
                    degree_bound=8)
coeffs = interpolate_trace(trace, t_dom, 97)
mismatches = sum(eval_poly(coeffs, l_dom[o.leaf_index], 97) != o.leaf_value
                 for o in fri.query_openings[0])
differ = sum(a != b for a, b in zip(honest_word, swapped_word))


print("AIR residues on the sent trace all zero:", not any(evaluate_air(air, proof.trace)))
print("FRI accepts the committed word:", fri_ok)
print("consistency fails at", mismatches, "of 6 query positions")
print("the two words differ at", differ, "of 32 LDE points")
print("proof accepted:", stark_verify(air, proof, num_queries=6, grinding_bits=4))
# ==> AIR residues on the sent trace all zero: True
# ==> FRI accepts the committed word: True
# ==> consistency fails at 6 of 6 query positions
# ==> the two words differ at 32 of 32 LDE points
# ==> proof accepted: False
```

所承诺的字是一个码字，即一个次数小于 `L` 的多项式的 LDE，因此 FRI 接受它，而所发送的轨迹满足 AIR。只有一致性检查拒绝该证明，而且这里它在每个查询位置都拒绝。改动一个轨迹值，会把插值多项式改变一个 Lagrange 基多项式的倍数，而该基多项式的根是轨迹域的其他点。LDE 陪集避开了轨迹域，因此这两个字在其全部 32 个点上都不一致。上面的 `(L - 1) / N` 界针对的是最坏情形：一个次数小于 `L` 的不同多项式，在 `N` 个点中的 `L - 1` 个点上与 `t(x)` 一致。代码块 6 的证明是对该玩具真实陈述的一份不一致证明，而不是对一个假陈述的接受证明。

代码块 5 与 6 为编排而导入独立包。内联重新声明每个原语会把任一代码块扩展到超出其教学范围。该包本身以仅依赖标准库的方式重新实现每个原语。代码块 1 到 4 保持自包含，以便读者无需完整流水线在视野内即可跟随每一机制。

## <a id="composing-the-soundness-budget"></a>组合可靠性预算

流水线的每个阶段贡献一个独立的可靠性项。组合界划分为查询前部分、查询遗漏部分与绑定部分。在 QROM 下，结果在 L4 处乘以第 5.3 节所引入模型的 DFMS20 形因子，该因子是规定的而非保守的（第 33 章）。记号沿用前面引入的符号表。

### <a id="51-per-round-fri-soundness"></a>5.1 逐轮 FRI 可靠性

设 `C` 是 `F_p` 上、在大小为 `N` 的 LDE 域 `D` 上码率为 `rho` 的 Reed-Solomon 码。设 `f : D -> F_p` 是一个函数，`delta(f, C)` 是它到该码的相对汉明距离。邻近性间隙定理的紧形式（Ben-Sasson、Carmon 等，2020）界定：在给定 `delta(f, C) > delta_0` 时，对 `F_p` 中均匀随机的折叠挑战 `beta`，折叠函数 `f_beta` 满足 `delta(f_beta, C') <= delta_0` 的概率。BCIKS 的定理 1.2 给出上文定义的依区域而定的误差 `eps_gap(rho, N, |F_p|, delta_0)`：当 `delta_0` 处于唯一译码区域时为 `O(N / |F_p|)`，当 `delta_0` 处于 Johnson 区域时为 `O(N^2 / (|F_p| * poly(rho, eta)))`（其中 `eta = (1 - sqrt(rho)) - delta_0` 是距 Johnson 界的余量）。在 `mu` 条独立 FRI 查询路径上，针对一个 `delta_0`-远码字的查询路径遗漏概率至多为 `(1 - delta_0)^mu`。

编码理论文献中出现三个阈值，常被混为一谈。唯一译码半径为 `(1 - rho) / 2`。低于该半径，每个接收字至多译码为一个码字。Johnson / Guruswami-Sudan 列表译码半径为 `1 - sqrt(rho)`。低于该半径，列表大小为多项式级，且 BCIKS 定理 1.2 给出已证明的邻近性间隙。容量界为 `1 - rho`，而生产 STARK 流水线把参数设在 Johnson 界之上，其依据是猜测的列表译码行为可达到大约该半径。

在码率 `rho = 1/4`（玩具的放大因子四）下，Johnson 界为 `1 - sqrt(1/4) = 0.5`，因此 `delta_0 < 0.5` 在已证明的界下适用。在 `rho = 1/8` 下，Johnson 界升至 `1 - sqrt(1/8) ≈ 0.646`。在 `rho = 1/16` 下，它升至 `1 - 1/4 = 0.75`。相同码率下的唯一译码值分别为 `0.375`、`0.4375` 与 `0.46875`。全章使用 Johnson 界，因为 BCIKS 对严格低于它的每个半径都证明了邻近性间隙。定理 1.2 的区间在 `1 - sqrt(rho)` 处是开的，而其 Johnson 区域误差会随余量 `eta` 缩小而增大。第 35 章在半径本身处评估其裕度模型，这就是其图表被标注为模型输出而非定理输出的原因。

> **注意——达到容量的猜想在 2025 年末被推翻**
>
> BCIKS 第 1 节猜想定理 1.2 可扩展到容量。Crites 与 Stewart 推翻了该猜想，连同 DEEP-FRI 的列表可译码性猜想，以及同一脉络中更晚的邻近性测试 WHIR 背后的互相关一致性猜想，并提出了弱于容量的替代猜想（Crites &amp; Stewart，2025）。到 Johnson 界为止的可靠性不受影响，因此本章所工作的已证明区域中没有任何东西移动。倒下的是流水线通过在其之上参数化所取得的折扣。此后一篇未经审阅的预印本由 Chai 与 Fan 发表，声称在 Johnson 界与容量之间的开放区域中有无条件界，查询次数约为两倍（Chai &amp; Fan，2026）。应将其视为一个仍在变动中的结果，而非已定论的结果。
>
> 截至 2026 年 10 月 19 日，预印本已在大特征下证明了超越 Johnson 界的界。Jeronimo 证明，对于素数域上（域至少与码一样大）的 Reed-Solomon 码，在任意固定距离（未达容量）下互相关一致性成立，误差在码长上呈多项式，其指数依赖于该距离（Jeronimo，2026）。Dao、Kominers 与 Thaler 给出了固定余量超出 Johnson 界的显式界，并用它们缩小了三个现有证明系统中的证明（Dao、Kominers 与 Thaler，2026）。他们补充说，对于查询次数已依赖于猜测的容量级界的系统，对基于 Johnson 的分析的改进“本身并不确立更小的证明”（Dao、Kominers 与 Thaler，2026）。在二元域上，Dao、Kominers、Thaler 与 Zheng 表明此类间隙在 Johnson 界之外失效（Dao、Kominers、Thaler 等，2026）。截至 2026 年 10 月 19 日的文献状况，Johnson 界之上的区域正是这一分析中仍在变动的部分。

### <a id="52-composition-across-folding-rounds"></a>5.2 跨折叠轮的组合

对于 `r_FRI` 个折叠轮，来自（Ben-Sasson 等，2018a）的并集界组合、配以（Ben-Sasson、Carmon 等，2020）的逐轮项，得到

`eps_FRI <= r_FRI * eps_gap(rho, N, |F_p|, delta_0) + (1 - delta_0)^mu`.

第一项通过并集界界定跨 `r_FRI` 个折叠轮的聚合坏 beta 概率。每一轮的贡献 `eps_gap` 遵循第 5.1 节的区域划分。第二项界定 `mu` 条独立 FRI 查询路径全部错过一个 `delta_0`-远码字的出错位置的概率。只有第二项随 `mu` 减小：坏 beta 的并集界项与 `mu` 无关，而由 `|F_p|`、`N`、`rho` 与所选区域控制。增大 `mu` 会以证明大小为代价指数级地收紧查询遗漏项。收紧坏 beta 项则需要更大的域、更小的域，或工作在 `eps_gap` 仅为 `O(N / |F_p|)` 的唯一译码区域。在本文所用 BCIKS 界下，Johnson 区域需要 `|F_p|` 为 `N` 的二次，才能保持非平凡。这是该界的局限而非该区域的局限：Ben-Sasson、Carmon、Haböck、Kopparty 与 Saraf（ePrint 2025/2055，2025 年 11 月）把直到 Johnson 半径的例外挑战数量从 `N` 的二次降到线性，且邻近性损失为零，这是一项第 35 章会提到的结果，而本章的算术并未实例化其常数（Ben-Sasson 等，2025）。

对于 `F_97` 玩具参数，玩具的数值可靠性界平凡地空洞：域太小，无法在任何合理的 `delta_0` 下支撑 BCIKS 间隙项。该玩具演示 AIR、LDE、FRI 折叠、转录绑定与一致性检查的机制；它不是一个安全参数集。生产系统依赖具体的参数分析，组合一个大的基域、需要时更高次的挑战域、大量的查询重复、默克尔绑定以及 grinding。真实参数集必须直接评估 BCIKS / FRI 误差项，而不是仅从 `mu` 与 `g` 推断安全性。ethSTARK 文档 §5.10 载有关于猜测的和可证明的 IOP 知识可靠性的完整示例（Ben-Sasson，2021）。

### <a id="53-fiat-shamir-compilation-via-dfms20"></a>5.3 通过 DFMS20 的 Fiat-Shamir 编译

交互式 STARK 协议吸收 `r_FS` 份 Fiat-Shamir 转录，其中 `r_FS` 计的是验证者发起挑战的不同公开掷币轮数。`r_FRI` 个折叠轮与 `r_FS` 之间的映射取决于协议的内部结构，而不只取决于 `r_FRI`。玩具收缩为 `r_FS = r_FRI + 1 = 4`：每次折叠一个挑战，然后是查询轮。

（Ben-Sasson，2021）的定理 5 给 ethSTARK IOP 一个总轮数 `r_eth = 3 + |fri_step_list|`。其验证者抽取约束随机性、DEEP 查询与 FRI 组合随机性，然后每个 FRI 承诺阶段层一个挑战，以及查询轮。该定理的证明计数了每一次抽取，总共 `|fri_step_list| + 4` 次，比定理所述多一次，而本章采用定理的计数。（`r_eth` 是 ethSTARK 论文的符号 `k`，此处改名以避免与本章用于目标后量子可靠性的位数的 `k` 冲突。）

第 5.7 节所用的 `r_FS = 6` 数值对应一个三层 FRI 步骤列表。增加或删除一个 FRI 层会把 `r_FS` 移动一，而在 DFMS20 形模型规则 `c_bits >= 2 log_2(2q + 1) + k / r_FS` 下的逐挑战宽度（在 `q = 2^80` 时略高于 `162 + k / r_FS`，并向上取整到下一个整数，第 33 章表 33.1）也相应移动。在 `k = 128` 下，从 `r_FS = 6` 到 `r_FS = 7` 会把逐挑战宽度从 184 位降到 181 位，变化 3 位。

第 33 章把基于 FRI 的 SNARK 与通用 DFMS20 应用区分开来，有其特定理由。FRI 有一个专门的 Fiat-Shamir 分析，利用其逐轮可靠性，而直接应用 DFMS20 会在已发表的 QROM 损失上多出额外的 `q` 的幂（Block 等，2023）。因此本小节的规则是一个规定模型而非紧致的工具，而且它也不保守：第 33 章记录说，DFMS20 的推论带有一个该模型舍弃的加性挑战空间项，因此模型产生的宽度是其自身的输出，而非经认证的最小值。这里使用它，是因为它与协议无关且易于据以确定大小。对于 `q` 次量子预言机查询与交互式可靠性误差 `eps_interactive`，本章规定的乘性模型——如第 33 章所述从 DFMS20 的推论中截取（Don 等，2020）——为

`eps_FS <= (2q + 1)^{2 r_FS} * eps_interactive`.

交互式可靠性误差组合了 FRI 项与 AIR 一致性项。对于玩具，`eps_interactive <= eps_FRI + ((L - 1) / N)^mu`。其中 `((L - 1) / N)^mu` 项是第 4.5 节推导的、重复 `mu` 次的 Schwartz-Zippel 界：在 Fiat-Shamir 下，`mu` 个 FRI 查询位置中的每一个都在 `N` 元 LDE 域上均匀分布，而两个次数小于 `L` 的不同多项式至多在 `L - 1` 个点处一致。第 33 章的多轮 Fiat-Shamir 小节陈述了 DFMS20 的推论 13，并定义了从其中截取的规定模型。本节调用的是该模型，而非针对此 STARK 的有定理支撑的界。

### <a id="54-grinding"></a>5.4 grinding

在 `g` 位的 grinding 难度下，一个候选 nonce 以概率 `2^{-g}` 通过检查，因此经典伪造者对于伪造转录尝试所看到的每一个查询集，平均要支付约 `2^g` 次哈希求值，因为 nonce 在位置被抽取之前就被吸收（第 4.4 节）。`g` 是难度，而非 nonce 的长度：玩具把其 nonce 编码为 8 字节，ethSTARK 搜索一个 64 位 nonce，而 ethSTARK 把该难度命名为 `proof_of_work_bits`，并以期望值陈述诚实证明者的成本（Ben-Sasson，2021，第 3.11.3 节与 §6.3）。Grinding 减弱什么，由 nonce 在转录中的位置决定。插入在某一轮之前的工作量证明会把该轮的可靠性误差乘以 `2^{-g}`，而不触及在它之前挤出的任何东西（Ben-Sasson，2021 中的定理 6，第 6.3 节）。玩具的 nonce 位于最后一个承诺之后、查询抽取之前，因此它减弱整个 `eps_query`：查询路径遗漏，以及第 4.5 节的轨迹一致性检查，后者在同样抽取的位置上求值。它不减弱邻近性间隙项或坏 beta 项，因为折叠挑战在 nonce 存在之前就已被挤出。ethSTARK 的参数一节把 grinding 放在同一点，即查询选择之前（Ben-Sasson，2021，第 5.10 节）。其 128 位可证明可靠性配置走得更远：`s = 141` 次查询，从第三轮直到查询轮之前的每一轮上 grinding 参数为 `4`，查询轮上为 `20`，这是同一定理应用于转录更早处（Ben-Sasson，2021，第 7.1.1 节，第 50-51 页，以及 §6.3 中的定理 6）。第 5.5 节反映该划分。

相对于量子伪造者，每次尝试的数值不是 `2^g`。被标记 nonce 的密度为 `2^{-g}`，无论有效 nonce 的数量是多少，因此振幅放大在约 `2^{g/2}` 次预言机查询内找到一个（Grover，1996），而查询模型下 grinding 所买到的裕度也相应减半。那是一个查询模型数值，而非成本数值。每一步振幅放大都要相干地求值哈希电路，而非一次；而且搜索的并行化只随机器数量的平方根增长，而在经典情形下 grinding 线性并行化，因此实际达到的裕度高于朴素的减半。`eps_query` 的 `2^{-g}` 减弱是换用攻击者模型后仍然保留的部分；每次尝试的工作因子则不是。第 5.5 节中每个组合界都在经典 ROM 中陈述，而第 5.6 节给出关于量子组合的常设警示。

### <a id="55-summation-formula"></a>5.5 求和公式

组合第 5.1 到 5.4 节，可靠性预算划分为查询前部分、查询遗漏部分与绑定部分：

`eps_total <= eps_pre + 2^{-g} * eps_query + eps_bind`

这三项是：

- `eps_pre = r_FRI * eps_gap(rho, N, |F_p|, delta_0)` 是跨折叠轮的聚合坏折叠挑战 / 邻近性间隙项，其中 `eps_gap` 遵循第 5.1 与 5.2 节的唯一译码与 Johnson 区域划分。
- `eps_query = (1 - delta_0)^mu + ((L - 1) / N)^mu` 是相对于一个 `delta_0`-远码字的查询路径遗漏概率，加上 Schwartz-Zippel 一致性遗漏（第 5.1 与 4.5 节）。
- `eps_bind` 在哈希函数的抗碰撞假设下界定默克尔承诺的绑定误差。

grinding 因子 `2^{-g}` 只减弱 `eps_query`。Grinding 提高查询选择暴力搜索的每次尝试成本；它不减弱邻近性间隙或坏 beta 失败模式（第 5.4 节）。于是经典 ROM 可靠性级别为

`k_classical ≈ -log_2(eps_total)`.

Block 等 2023（Block 等，2023）在论文的参数假设下，于经典 ROM 与 QROM 中，为在光滑乘法子群上按二折叠的 FRI 证明了 FRI 编译与默克尔绑定的 Fiat-Shamir 安全性。其推论 1.2 陈述了相对于经典 `q` 查询攻击者的自适应可靠性与知识误差 `q * eps_rbr + O(q^2 / 2^kappa)`，以及相对于 `O(q)` 查询量子攻击者的 `Theta(q * eps_fs)`。量子那一半来自 Chiesa、Manohar 与 Spooner 针对 BCS 变换的 QROM 定理，且不依赖任何计算假设（Chiesa 等，2019）。上面的划分用 grinding 与 Schwartz-Zippel 项扩展了该结果。第 5.6 节记录说，没有任何已发表工作在本部分所读生产 FRI 流水线的部署参数下，把这些项与 QROM 界组合起来。

在其假设成立之处，FRI 专属的界是更紧致的工具，尽管其常数未获陈述。第 5.3 节的通用 `(2q + 1)^{2 r_FS}` 因子是模型，它比该界多出 `q` 的幂，并舍弃了 DFMS20 的加性挑战空间项。两者都不是部署参数下的端到端核算。见第 5.6 节。

第 5.7 节把该模型的挑战宽度算术作为教学练习而非运营者决策来推演。

![各阶段对组合界的可靠性贡献](../figures/ch34-fig4.svg)

*图 34.4。两个琥珀色方框（DFMS20 形模型、QROM 间隙）标记具体数值尚待部署参数下 QROM 核算的阶段。对于本部分所读的生产 FRI 流水线，第 5.6 节记录说文献中并不包含这样的核算。渐近 QROM 界是为在光滑乘法子群上按二折叠的 FRI 证明的，依据论文的参数假设（Block 等 2023）。第 5.6 节记录说它是否能达到已部署码率仍是未解问题，以及为何 Stone 与 Boojum 所用的更大折叠以及 Stwo 的圆环 FRI 落在其外。深色中性方框（邻近性、并集界、grinding）标记具有已发表界的阶段。*

### <a id="56-deployment-parameter-qrom-accounting"></a>5.6 部署参数的 QROM 核算

本节记录对于本部分所读的生产 FRI 流水线——Stone、Starknet 的 Stwo、ZKsync Era 的 Boojum、Plonky2 与 Plonky3——关于 FRI 的 Fiat-Shamir 步骤的 QROM 安全性，已经发表了什么、尚未发表什么。它把五个缺口分开对待，因为它们不可互换，且各自附带其检索或所依据阅读的日期。文献检索覆盖截至 2026 年 10 月 19 日的记录，途径包括 ePrint 自身的检索、arXiv 与网络、Alexander Block 的出版物页面以及 StarkWare 的仓库。

**已发表的按二折叠结果。** Block 等 2023 在其 2026 年 10 月 10 日阅读的 ePrint 版本中，在论文的参数假设下，为在光滑乘法子群上按二折叠的 FRI 与批量 FRI 证明了渐近的 QROM Fiat-Shamir 安全性。他们通过证明 FRI 的逐轮可靠性并应用 Chiesa、Manohar 与 Spooner 的 QROM 定理得到它（Block 等，2023；Chiesa 等，2019）。该论文明确声明，通过 Fiat-Shamir 以非交互方式运行的 FRI 在量子随机预言机模型中无条件安全，即不依赖任何计算假设（Block 等，2023）。量子界的常数未获陈述，因此它没有固定任何部署参数。该论文形式化地证明了 FRI、批量 FRI 与类 Plonky2 的结果，但对 ethSTARK 与 RISC Zero 的逐轮知识可靠性只作了勾勒。StarkWare 自己同期发布的 ethSTARK 文档为较晚的 FRI 轮与 grinding 提供了更细粒度的 Fiat-Shamir 分析（Ben-Sasson，2021）。

**已部署的码率。** 该论文的一条参数假设是一个码率条件，它与论文随后分析的参数相冲突。Block 等的预备部分假设次数界与求值域大小都是 2 的幂，且次数界至多为域大小的平方根（Block 等，2023 中的 §3.1）。按字面理解，这把码率上限定为域大小的平方根的倒数。其附录 A.2 把定理 4.1——他们的逐轮可靠性定理——应用于次数界 $2^{10}$、$2^{15}$、$2^{20}$ 与 $2^{25}$，码率分别为 1/2、1/4、1/8 与 1/16，而这十六对中没有一个满足该条件（Block 等，2023 中的附录 A.2）。

Block 与 Tiwari 2024 在经典 ROM 中按已部署和接近部署的参数为 FRI 定价，同样的冲突也出现在那里。他们复述了该条件，然后评估违反它的参数集（Block &amp; Tiwari，2024 中的 §2.1 与表 2）。为撰写本节，两篇论文于 2026 年 10 月 1 日及 2026 年 10 月 10 日再次被阅读，且每篇都只在预备部分陈述一次该条件，未给出理由。因此本书把这些定理是否能达到已部署码率视为一个开放问题，既未解决也未排除。

**更大的折叠与转录扩展。** Block 等的 FRI 比 Stone 与 Boojum 的更窄。他们把定理陈述用于按二折叠直到常数的 FRI（Block 等，2023 中的定理 4.1）。StarkWare 为 Ethereum 发布的 Solidity 验证者只接受在未折叠首层之后按 4、8 或 16 折叠（步长 2 到 4）（StarkWare Industries，2026）。因此它所接受的每一份 Stone 证明在每个后续步骤都折叠超过二。ethSTARK 文档为一个通用步骤调度证明了逐轮可靠性，针对的是承诺单条轨迹的 IOP（Ben-Sasson，2021 中的定理 5），而该验证者所接受的每个 Cairo 布局都承诺第二条交互轨迹（StarkWare Industries，2026）。

Boojum 同样折叠超过二。在截至 2026 年 10 月 19 日的源码中，其证明者与验证者根据安全目标、grinding 位、默克尔帽大小、LDE 因子与轨迹长度计算 FRI 调度。证明者拒绝一个自带调度的配置。每个步骤都按 8 折叠，只是最后一步可按 4 或 2 折叠（Matter Labs，2026）。因此对于 Stone、Boojum 以及任何其他折叠超过二的流水线，该渐近 QROM 界是对已发表定理的扩展，而对 Stone，该扩展还必须覆盖交互轨迹。截至 2026 年 10 月 19 日，没有任何论文陈述过它。

**圆环 FRI。** Block 等的定理假定域的一个光滑乘法子群，因此不覆盖 Stwo 的圆环 FRI。StarkWare 的 S-two 白皮书为它证明了逐轮知识可靠性，即 Chiesa、Manohar 与 Spooner 提升所接受的输入，但未得出任何量子结论（Carmon 等，2026）。它只在经典随机预言机模型中陈述其非交互界，未经证明地指出 BCS 分析可适配其混合域默克尔树，并把 QROM 推迟到未来版本（Carmon 等，2026）。截至 2026 年 10 月 19 日，该白皮书在 2026 年 3 月 24 日之后没有修订，而检索也未在其他地方发现关于圆环 FRI 的 QROM 陈述。

**端到端组合。** 在截至 2026 年 10 月 19 日的记录中，该检索未发现对这五条流水线中任一条在具体部署参数下的端到端 QROM 核算。这样的核算会把该流水线 FRI 变体的 QROM 界与默克尔绑定、哈希输出宽度、grinding、批量处理、递归以及各系统参数选择组合起来。Block 与 Tiwari 2024 在经典 ROM 中完成了该组合中朴素 FRI 的部分，计入了查询轮 grinding，并排除了批量处理与更大的折叠（Block &amp; Tiwari，2024，第 3.3 节）。他们报告在所调查参数集中，除一个例外，可证明安全性比猜测的安全性低 21 到 63 位（Block &amp; Tiwari，2024）。

在文献之外，有一个项目发表了对其自身系统的核算。Parano1d，一条工作量证明链，为其主网在 2026 年 9 月所运行的参数，发表了一个量子随机预言机模型下的端到端可靠性定理，并得出结论认为它们满足 NIST 第 1 类（Nemo，2026）。其仅计预言机查询的界在接近 $2^{64.7}$ 次查询时达到一半，远低于本部分据以确定大小的 $2^{80}$。第 1 类结论改为按 AES-128 密钥搜索来定价门数与电路深度，并且它依赖于对其 Poseidon2b 哈希每次量子查询所声明的最低成本，而文章把这一成本作为前提陈述而非证明。

该界还假定了一个理想化的哈希接口。它替代了生产所用的固定 Poseidon2b 置换，以及其递归验证器在电路内部所做的哈希，而这一替换引入的误差被陈述为条件而非被评估。对其承诺的逐轮分析是项目自身的，位于 Block 等定理之外。其顺序查询计数界特化了 Block 等也使用的 Chiesa-Manohar-Spooner 提升。其第 1 类主项则特化了 Chung、Fehr、Huang 与 Liao 的并行压缩预言机转移界（Nemo，2026）。它没有为本部分所读的任何流水线提供数值。

因此，阅读本节的运营者会为本部分所读的每条流水线继承一个具体核算的警示。在此之上还有：光滑乘法子群上 FRI 的开放码率问题；对 Stone 与 Boojum 等更大折叠、以及 Stone 的交互轨迹而言未获陈述的扩展；以及圆环 FRI 缺失的 QROM 陈述。针对这些流水线、相对于量子攻击者的每一个具体可靠性数值，都取决于那项尚待完成的组合，以及那三个问题中每个问题对该流水线的适用情况。

### <a id="57-cnfl-specialization"></a>5.7 CNFL 特化

CNFL（Collect Now, Forge Later，现在收集、以后伪造）威胁未来验证的完整性（Renz，2026）。在 L4，针对基于 FRI 的 Fiat-Shamir 的已发表结果（DFMS20 是通用情形，Block 等 2023 是 FRI 的具体情形）是伪造概率的上界。第 5.6 节记录说，这两者在本文所读生产 FRI 流水线的部署参数下都还没有已发表的 QROM 实例化。一个过于宽松、无法认证 128 位的界，意味着该证明在那个参数点并未确立 128 位。它并不构造任何攻击。宽松的界不是攻击存在的证据，也不是攻击不存在的证据。

对截至 2026 年 10 月 19 日记录的文献检索，未发现任何利用收集转录对 FRI 可靠性发起的已发表攻击。风险在于，一个遗留验证者在量子跨越点之后仍在服役，并接受量子攻击者那时能够伪造的任何东西；这是一个验证者生命周期问题，而非收集问题。HNDL 威胁过去数据的机密性；CNFL 威胁未来验证的完整性。

第 31 章的四层分解让分析能逐层把 CNFL 路由穿过 STARK。L1（AIR）是不带密码学绑定的纯语法，因此 CNFL 在 L1 不适用。L3（协议编排）对 STARK 而言是信息论的，没有长期秘密状态。剩下 L2 与 L4，而两者都不是收集问题：它们都是关于仍在服役的验证者会接受什么的问题。

L2（FRI 邻近性与默克尔）把一个信息论的邻近性检查与抗碰撞的默克尔承诺结合起来。FRI 邻近性不携带计算困难性假设，因此 CNFL 不经过 FRI 的可靠性论证。默克尔绑定是计算性的，其量子抗碰撞安全预算在 BHT 与 CNPS 界下衰减（Brassard 等，1998），（Chailloux 等，2017）。这种衰减是未来验证者与哈希生命周期的问题：今天选定的哈希必须在任何仍于 CNFL 跨越点运行的验证者的量子碰撞预算下成立。这不是转录收集的问题，因为 2040 年发现的碰撞在 2026 年就已经是碰撞，无论收集了哪些转录。

L4（Fiat-Shamir）是本章的狭义 CNFL 模型放置剩余风险的地方。它不是一条收集路径，因为截至 2026 年 10 月 19 日已发表的任何针对 Fiat-Shamir FRI 的攻击都不使用收集的转录。它是一个保证缺口：第 5.6 节记录说，在本部分所读生产 FRI 流水线的部署参数下，还没有任何 QROM 界被实例化，而遗留验证者会被持续接受证明，直到被替换。

本节用第 5.3 节引入的 DFMS20 形模型推演 L4 的挑战宽度算术。第 33 章并未把其多轮规则应用于 FRI。这里作为教学模型使用，该逐轮挑战宽度规则给出 `c_bits >= 2 log_2(2q + 1) + k / r_FS`。取一个完整示例：`r_FS = 6`（第 5.3 节的三层 FRI 步骤列表）、`q = 2^80`、`k = 128`。于是每个 Fiat-Shamir 挑战必须从一个大小为 `c_bits >= 2 log_2(2^81 + 1) + 128 / 6` 的空间中抽取，即略高于 `162 + 21.33 = 183.33`，因此为 184 位。

这个 `c_bits` 算术是第 33 章简化后的 DFMS 式挑战空间规则，而非端到端的 ethSTARK 可靠性分析。按（Ben-Sasson，2021）第 5.10 节，ethSTARK 的基域为 `p = 2^61 + 20 * 2^32 + 1`（约 61 位）。ethSTARK 从扩域中抽取其 FRI 挑战，其中 `F_{p^3}` 给出约 183 位。在（Ben-Sasson，2021）§5.10.1 的猜测可靠性设置下，`e = 3` 达到 128 位安全性。在 §5.10.2 的可证明 IOP 知识可靠性设置下，`e = 3` 的查询前界约为 `2^{-122}`，达不到 128 位。同一节建议对 128 位可证明知识可靠性使用 `e = 4`（约 244 位的扩域，配 140 条 FRI 查询路径与 20 位 grinding），而（Ben-Sasson，2021）的 §7.1.1 给出 141 条查询路径。183 位的 `F_{p^3}` 数值比模型的 184 位阈值低一位，但该比较是一个玩具 DFMS 挑战空间计算，不应与 ethSTARK 的具体可证明分析混为一谈。

Starknet 的 Stone 证明者——第 35 章最先阅读的已部署路径上证明递归根的那个——在 Cairo 域本身之上运行 FRI，即 252 位素数 `P = 2^251 + 17 * 2^192 + 1`：其随附的 Cairo 参数命名该域并把 `use_extension_field` 设为 false，且每个验证者挑战都是它的一个元素（StarkWare，2023）。该余量按挑战熵 `log_2 |C|` 衡量，而非按存储宽度衡量，而 `log_2 P = 251.0`，因此该域比模型的 184 位阈值高出 67 位。同样的警示适用（具体的 Starknet 分析与 DFMS 玩具规则是分开的）。在相同的 `r_FS` 下，一个低于 128 位的基域若不做扩域升级，将完全落在阈值之下。

184 位要求是一个既不紧致也不保守的模型的阈值（第 33 章）：它来自与协议无关的 DFMS20 规则，而第 33 章表明专门的 FRI 损失是两者中更轻的那个。第 5.6 节记录说，那个更轻的界覆盖什么，以及在本部分所读生产 FRI 流水线的部署参数下其组合尚未发表。因此 184 位数值与各部署的余量都读作模型输出，而那些流水线的具体 CNFL 暴露仍待完成。

对 L4 处的 CNFL 适用两类应对。若 STARK 之上有一个基于配对的封装，该封装会被替换，因为 Shor 攻破它。在 STARK 内部，只有对组合部署的适用分析才能说明已部署参数是否达到目标。就地更改它们是候选路径之一，而该分析还必须说明更改是否足够，或该 STARK 是否需要更多。ZKsync 与 Starknet 是两个参考案例。

ZKsync Era 在 Boojum 升级下运行一个基于 FRI 的内层 STARK 证明。最终实现阶段把内层 STARK 与一个非透明、基于配对的 SNARK 配对，后者把它压缩为 Ethereum 可验证的证明。这种混合架构记录在 ZKsync Boojum 公告中（ZKsync，2023）。（“非透明、基于配对的 SNARK”之外的确切封装构造是公告未明确的实现细节。）

内层 STARK 中 L4 处的 CNFL 取决于第 5.6 节的部署参数 QROM 核算、开放的码率问题，以及对 Boojum 更大折叠的扩展。外层封装处的 CNFL 不取决于任何东西：它是配对假设上的一个 Shor 问题，而具备 Shor 能力的攻击者无论内层 STARK 的参数如何，都会在外层封装处伪造证明。因此运营者的时间线由封装替换驱动。外层封装在链的 CNFL 时间线上、按 Mosca 不等式迁移到后量子方案，而第 40 章推导迁移机制。

Starknet 自己的文档描述其 L1 验证路径。SHARP（SHARed Prover），StarkWare 的证明聚合器，用一个以 Cairo 编写的验证者程序在链下验证它收到的每一份证明，递归地聚合这些验证，并把该序列中的最后一份证明发送到 Ethereum 上的 Solidity 验证者（StarkWare，2025a）。从 Starknet 版本 0.14.0 起，Stwo 生成 SHARP 聚合的每一份证明，除了其递归树的根——那些根仍由 Stone 证明，以便 SHARP 的链上验证者无需改动（StarkWare，2025a）。第 35 章记录 2025 年末的证明者切换（StarkWare，2025b）并阅读两个参数点。在这条有文档记录的路径上，不存在外层配对 SNARK 封装，而 L1 合约所读的证明是 Stone 对递归根的证明。Stwo 的证明终止于其下的递归 Cairo 验证者。

这条路径被记录为即将改变：StarkWare 在 2026 年 3 月 31 日写道，SHARP“将很快纳入基于电路的递归证明，而 L1 验证者（solidity）将被改为验证一份 S-two 电路证明”（StarkWare，2026）。未发现该改动截至 2026 年 10 月 19 日已经上线的公开记录，因此 Stone 根设计是该路径最后的有公开记录的状态，而不是关于任何更晚日期所部署合约的断言。

Starknet 的 STARK 中 L4 处的 CNFL 取决于适用于 ZKsync 内层 STARK 的、来自第 5.6 节的同一核算与开放码率问题。对于 Stone 根，它还取决于对更大折叠的扩展以及对交互轨迹的扩展，而 Boojum 需要其中的前者。对于 Stwo 的叶子，它还取决于关于圆环 FRI 的 QROM 陈述。

运营者的时间线从该核算出发，而链的 CNFL 窗口上的 Mosca 不等式界定了运营者能等待它多久（第 40 章）。这里 CNFL 窗口是第 36 章由 Mosca 不等式定义的暴露窗口，其中 `X` 读作验证者参数集的重用窗口，正如第 40 章那样。对组合部署的适用分析必须确定现有参数是否达到目标，若未达到，哪些更改足够。它可能认证现有参数、为特定更改提供理由，或让保证问题保持未解，因此仅其发表本身并非有利结果。上面的示意性挑战宽度规则不提供任何经认证的部署最小值。参数更改是候选，而任何由此产生的验证者升级都通过其所触及合约的升级权限发布，第 35 章为 Starknet 记录了这一点。

Stone 的 252 位 Cairo 域比模型的 184 位阈值高出 67 位余量，因此模型在根证明处显示没有挑战宽度不足（受上述玩具 DFMS 对具体分析的警示约束）。Stwo 的叶子证明是同一条路径上的第二个参数点，由递归 Cairo 验证者而非 L1 合约强制执行，第 35 章在代码块 3 处阅读它。验证者升级节奏是运营者的决策，第 40 章推导它。

表 34.1。已部署 STARK 流水线上 CNFL 的运营者决策摘要。

| 部署 | CNFL 触发条件 | 运营者动作 | 治理路径 | 时间线驱动因素 |
| --- | --- | --- | --- | --- |
| ZKsync（Boojum） | Shor 攻破外层配对封装 | 用 PQ 方案替换外层封装 | ZK Nation 治理（第 35 章），第 40 章机制 | 链的 CNFL 窗口上的 Mosca 不等式 |
| Starknet（直接验证者） | 在 Starknet 已部署参数上的适用 QROM 分析未认证目标裕度，或在链的 CNFL 窗口上的 Mosca 不等式下没有及时发表 | 若及时出现，按其判定行事。若没有，则在保证未解的情况下作出升级决策。参数更改是候选，而非经认证的补救 | 合约多签与安全委员会（第 35 章），第 40 章机制 | 对组合部署的适用 QROM 分析（未发表，如第 5.6 节所记录），受链的 CNFL 窗口上的 Mosca 不等式约束 |

## <a id="parameter-knobs-and-what-they-buy"></a>参数旋钮及其作用

基于 FRI 的 STARK 部署中的每个运营者选择，都会影响第 5.5 节组合界的一个或多个项。表 34.2 列出七个主要旋钮及其对证明大小、可靠性与证明者时间的影响，并附一个 ethSTARK 参考值（Ben-Sasson，2021）。玩具有意省略了生产部署中存在的组合多项式。玩具的权衡轮廓是生产轮廓的严格子集。

表 34.2。STARK 参数旋钮及其作用。

| 参数 | 运营者旋钮 | 证明大小影响 | 可靠性影响 | 证明者时间 | ethSTARK 参考值 |
| --- | --- | --- | --- | --- | --- |
| 放大因子 `1/rho` | 设定 LDE 大小 `N = L / rho` | 在固定 `mu` 下：更大的域与默克尔路径。在固定目标可靠性下：可能降低所需 `mu` | 提高 Johnson 界阈值（允许更大的 `delta_0`），在固定 `mu` 下降低每次查询的遗漏概率 | 更高：更多 LDE 求值 | 4 到 8 |
| FRI 查询 `mu` | 设定独立 FRI 查询路径。每条路径诱导跨折叠层的打开 | 与 `mu` 线性相关（每条路径的打开加默克尔路径） | 指数级地降低 `(1 - delta_0)^mu` | 轻度到中度的验证者与证明大小开销。证明者开销由打开生成主导 | 在 80 / 100 / 128 位下猜测值为 31 / 41 / 55（§5.10.1）；可证明值为 79 / 105 / 141（§7.1.1） |
| 折叠轮数 `r_FRI` | 由域大小、次数界与 `fri_step_list` 导出 | 对数级 | 并集界项随 `r_FRI` 线性增长 | 对数级 | 由 `fri_step_list` 导出 |
| grinding 位 `g` | 每份证明的 PoW | 常数（一个 nonce） | 当如玩具那样应用在最终查询轮时，把 `eps_query` 减弱 `2^{-g}`；不影响 `eps_pre` 或 `eps_bind`。若应用在更早的轮，则改为减弱该轮的项 | 随 `g` 指数级：约 `2^g` 次哈希 | 最终查询轮为 20（§5.10.1 与 §7.1.1）。128 位可证明设置从第三轮到查询轮之前的每一轮再加 4 位（§7.1.1） |
| 默克尔哈希宽度 | 设定碰撞阈值 | 每条路径线性 | 支配 `eps_bind` 上的 BHT 与 CNPS PQ 界 | 显著但可并行。取决于元数与哈希选择 | 80 位参考测量中使用 160 位摘要的 BLAKE2s（§3.5） |
| 挑战空间大小 | 设定每轮的域宽度 | 较小 | 作为每轮“一除以挑战空间大小”的因子进入 `eps_pre`。模型的 DFMS20 形因子 `(2q+1)^{2 r_FS}` 乘以组合后的 `eps_total` | 可忽略 | 基域 `F_p` 约 61 位，FRI 的 `F_{p^3}` 约 183 位 |
| 轨迹长度 `L` | 取决于计算 | 与 `L` 线性相关 | 向 `eps_query` 增加 `((L - 1) / N)^mu` 一致性项 | 在 `L` 很大时占主导 | 受计算约束 |

参考列出自该文档。玩具全程为其默克尔哈希与转录使用 SHA-256，这是一个教学选择。第 32 章的权衡讨论只覆盖 L2：哈希宽度与默克尔元数。本章增加了 L1 与 L4 的旋钮。放大因子与 FRI 查询次数控制 L2 的邻近性间隙项与查询遗漏项。grinding 若如玩具那样置于查询抽取之前，就只减弱可靠性预算中的查询遗漏部分（第 5.5 节）；挑战空间大小进入规定的 DFMS20 形组合。grinding 与挑战空间都位于 L4，因此带有 CNFL 暴露，直到一份部署参数下的分析——第 5.6 节记录其为未发表——表明已部署的值（或更改后的值）达到目标。

## <a id="where-chapter-34-ends-and-chapter-35-picks-up"></a>第 34 章的终点与第 35 章的接续

本章端到端地构建了一个 STARK 并为其定价。它有四个阶段，一个划分为查询前部分、查询遗漏部分与绑定部分的组合界，以及七个旋钮，每个旋钮移动其一个或多个项（表 34.2）。有两个结果值得按其原样继续保留。grinding 若如玩具那样置于查询抽取之前，就只减弱查询遗漏项，因此一条仅靠查询轮 grinding 来购买可靠性的流水线，只在一个预算列中购买它。而 L4 处的 DFMS20 形因子是一个规定模型，替代针对 FRI 的专门 QROM 分析。第 5.6 节记录说，没有任何已发表工作在本部分所读生产 FRI 流水线的部署参数下完成过这样的分析。这就是为什么表 34.1 把 Starknet 那一行与一项分析而非固定日期绑定，并以 Mosca 不等式界定等待时间。

本章没有做的，是阅读一个已部署系统。它的两个部署行是一份运营者决策摘要。ZKsync 的主导暴露位于外层配对封装，是一个 Shor 问题，而其内层 STARK 带有自己的尚待完成的 QROM 问题（第 35 章）。Starknet 的暴露位于其 STARK 在已部署参数下的 QROM 可靠性中。在那里，一份第 5.6 节记录为未发表的分析必须说明是否需要任何更改、以及哪些更改足够，而参数更改是候选而非已定的补救。那是答案的形状，而非答案本身。

第 35 章把这三个系统拆开。Zcash，本章从未提及，作为一个完整案例研究回归，在 Sapling 中运行 Groth16、在 Orchard 中运行 Halo 2，通往同一结论的两条不同密码学路径。ZKsync Era 按其复合体的本来面目被分解：内部为琥珀色，外部为红色。Starknet 一分为二，因为其证明者在 2025 年末于主网从 Stone 迁移到 Stwo（2025 年 11 月 3 日宣布，L2BEAT 把该切换的日期记为 10 月 19 日），而 Stwo 在 Mersenne-31 上运行的 Circle STARK 算术化并不是这里构建的算术化。每个系统被放入图 35.1 的双轴网格并给出一个位裕度，然后对照本章的玩具进行阅读，从玩具舍弃而每个已部署流水线都保留的组合多项式开始。第 35 章在本章规定性模型下计算那些裕度，所用配置被标记为示意性的，而非经核实的部署参数。

## <a id="exercises"></a>练习

E1。一个 STARK 的 LDE 域大小 `N = 2^20`、放大因子 4、FRI 折叠轮数 `r_FRI = 18`、哈希输出宽度 256 位，每个轨迹元素 32 字节。每条 FRI 查询路径贡献一次轨迹打开（32 字节）加上每轮一个默克尔认证路径。为得到附录 D 中的完整答案，把每条逐轮认证路径视为深度为 `log_2 N = 20` 的扁平哈希链（一个教学用上界：生产中每一轮的路径是当前域的深度，每轮减少一）。忽略默克尔根本身（验证者已持有的一个常数）、配对打开的兄弟去重以及最终层常数。把证明大小以字节写成 `mu` 的函数，然后在 `mu = 40` 时以千字节陈述它。

E2。一条 STARK 流水线的目标是对查询预算 `q = 2^80` 的量子攻击者达到 128 位后量子可靠性。该协议有 `r_FS = 8` 个 Fiat-Shamir 轮。应用本章的 DFMS20 形模型规则，按不使用 `2 q_bits` 简化的方式计算 `c_bits >= 2 log_2(2q + 1) + k / r_FS`。计算最小整数 `c_bits`。说明 256 位域是否满足模型的宽度，以及每个挑战一个域元素是否满足，并说明模型的答案认证什么、不认证什么（第 33 章）。

E3。扩展 Fibonacci AIR，加入一个取值为 `{0, 1}` 的辅助列 `c[i]`。转移变为 `trace[i+2] = trace[i+1] + trace[i] + c[i]`。写出两条转移约束：一条代数约束（修改后的递推），一条布尔约束（`c[i]` 为零或一的约束）。陈述关于 `c` 的边界约束。在轨迹长度 `L = 16` 下，把组合多项式取为约束多项式按约束逐条除以其所适用行的消失多项式：布尔约束的行消失多项式为 `x^L - 1`（它在每一行都成立），递推的行消失多项式为 `(x^L - 1) / ((x - omega^{L-2})(x - omega^{L-1}))`（它只在最前 `L - 2` 行成立）。把每条轨迹列视为在阶为 `L` 的轨迹子群上插值的次数 `< L` 的单变量多项式。陈述所得的组合多项式次数，以布尔约束为最坏情形约束（其乘积结构支配代数递推的次数）。

E4。一条生产 STARK 以 SHA-256 默克尔哈希、`mu = 40` 条独立 FRI 查询路径、25 位 grinding，以及从 252 位域中抽取的逐轮 Fiat-Shamir 挑战部署。一个未来的量子攻击者今天收集了 10,000 份转录，并在 2040 年以预算 `q = 2^80` 查询一个 QROM 预言机。说明 (i) 四个 STARK 层中哪一层携带本章的 CNFL 暴露，以及该暴露由什么构成；(ii) 对于 `r_FS = 20` 轮，模型的 DFMS20 形乘性损失是多少。然后说明 (iii) 在本章的 DFMS 形逐轮模型规则下（按不使用 `2 q_bits` 简化的方式计算，而非在端到端 ethSTARK 式可证明 IOP 分析下），252 位挑战空间在 128 位 PQ 目标下是否足够。指出 (iv) 第 34 章中提供 FRI 的 QROM Fiat-Shamir 界的那一条引用，并说明第 5.6 节记录在部署参数下得到数值方面缺少什么。最后说明 (v) 那 10,000 份收集的转录对任何已知的针对 L4 可靠性的攻击有何贡献。

E5（可选扩展）。第 4 节的 AIR 容器假定单一轨迹列：`evaluate_air` 迭代一个扁平的 `trace`，而一条转移约束不携带任何命名其窗口读取哪一列的字段。E3 已经需要第二列，并把它作为自身的单变量多项式插值，因此这是一个关于一条轨迹有多少列、而非关于多项式中变量数量的问题。范围仅为该容器。指出第 4 节中容纳 AIR 容器的小节以及声明它的内联代码块，并给出多列版本所需的记录字段。然后说明仅改变容器本身不能买到什么：指出其证明者与验证者接线仍然只承诺单一码字的那个小节，并说明多列轨迹在那里需要而单列轨迹不需要什么。集成不在本节范围内，而说明原因也是答案的一部分。

这些练习的完整解答与编辑注在 [附录 D，第 34 章](../appendix-d-solutions/ch34)。另有一条轨道，面向重建而非阅读：包 `exercises/ch34-starks` 把本章讲授的每个函数都替换为存根。运行 `PQC_IMPL=exercises pytest tests/ch34`，用证明参考实现的测试套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-bensassonethstark2021"></a>Ben-Sasson, E. (2021). *ethSTARK Documentation*. IACR ePrint 2021/582. [https://eprint.iacr.org/2021/582](https://eprint.iacr.org/2021/582)
- <a id="bib-bensassonbentovhoreshriabzev2018fri"></a>Ben-Sasson, E., Bentov, I., Horesh, Y., &amp; Riabzev, M. (2018a). Fast Reed-Solomon Interactive Oracle Proofs of Proximity. *45th International Colloquium on Automata, Languages, and Programming (ICALP 2018)*. [https://doi.org/10.4230/LIPIcs.ICALP.2018.14](https://doi.org/10.4230/LIPIcs.ICALP.2018.14)
- <a id="bib-bensassonbentovhoreshriabzev2018"></a>Ben-Sasson, E., Bentov, I., Horesh, Y., &amp; Riabzev, M. (2018b). *Scalable, Transparent, and Post-Quantum Secure Computational Integrity*. IACR ePrint 2018/046. [https://eprint.iacr.org/2018/046](https://eprint.iacr.org/2018/046)
- <a id="bib-bensassoncarmonhabockkoppartysaraf2025"></a>Ben-Sasson, E., Carmon, D., Haböck, U., Kopparty, S., &amp; Saraf, S. (2025). *On Proximity Gaps for Reed-Solomon Codes*. IACR ePrint 2025/2055. [https://eprint.iacr.org/2025/2055](https://eprint.iacr.org/2025/2055)
- <a id="bib-bensassoncarmonishaikoppartysaraf2020"></a>Ben-Sasson, E., Carmon, D., Ishai, Y., Kopparty, S., &amp; Saraf, S. (2020). Proximity Gaps for Reed-Solomon Codes. *Proceedings of the 61st IEEE Annual Symposium on Foundations of Computer Science (FOCS 2020)*, 900–909. [https://doi.org/10.1109/FOCS46700.2020.00088](https://doi.org/10.1109/FOCS46700.2020.00088)
- <a id="bib-bensassongoldbergkoppartysaraf2019"></a>Ben-Sasson, E., Goldberg, L., Kopparty, S., &amp; Saraf, S. (2020). DEEP-FRI: Sampling Outside the Box Improves Soundness. *Proceedings of the 11th Innovations in Theoretical Computer Science Conference (ITCS 2020)*. [https://doi.org/10.4230/LIPIcs.ITCS.2020.5](https://doi.org/10.4230/LIPIcs.ITCS.2020.5)
- <a id="bib-blockgarretakatzthalertiwarizajac2023"></a>Block, A. R., Garreta, A., Katz, J., Thaler, J., Tiwari, P. R., &amp; Zajac, M. (2023). Fiat-Shamir Security of FRI and Related SNARKs. *Advances in Cryptology — ASIACRYPT 2023*, 3–40. [https://doi.org/10.1007/978-981-99-8724-5\_1](https://doi.org/10.1007/978-981-99-8724-5_1)
- <a id="bib-blocktiwari2024"></a>Block, A. R., &amp; Tiwari, P. R. (2024). On the Concrete Security of Non-interactive FRI. *Security and Cryptography for Networks — SCN 2024*. [https://doi.org/10.1007/978-3-031-71070-4\_13](https://doi.org/10.1007/978-3-031-71070-4_13)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-carmonetal2026stwo"></a>Carmon, D., Goldberg, L., Haböck, U., Lerer, L., Lesokhin, I., Papini, S., &amp; Samocha, S. (2026). *S-two Whitepaper*. IACR Cryptology ePrint Archive, Paper 2026/532. [https://eprint.iacr.org/2026/532](https://eprint.iacr.org/2026/532)
- <a id="bib-chaifan2026"></a>Chai, R., &amp; Fan, X. (2026). *FRI Soundness Above the Johnson Bound via Threshold Halving*. IACR ePrint 2026/858. [https://eprint.iacr.org/2026/858](https://eprint.iacr.org/2026/858)
- <a id="bib-chaillouxnayaplasenciaschrottenloher2017"></a>Chailloux, A., Naya-Plasencia, M., &amp; Schrottenloher, A. (2017). An Efficient Quantum Collision Search Algorithm and Implications on Symmetric Cryptography. *Advances in Cryptology — ASIACRYPT 2017*, 211–240. [https://doi.org/10.1007/978-3-319-70697-9\_8](https://doi.org/10.1007/978-3-319-70697-9_8)
- <a id="bib-chiesamanoharspooner2019"></a>Chiesa, A., Manohar, P., &amp; Spooner, N. (2019). Succinct Arguments in the Quantum Random Oracle Model. *Theory of Cryptography — TCC 2019*, 1–29. [https://doi.org/10.1007/978-3-030-36033-7\_1](https://doi.org/10.1007/978-3-030-36033-7_1)
- <a id="bib-critesstewart2025"></a>Crites, E., &amp; Stewart, A. (2025). *On Reed-Solomon Proximity Gaps Conjectures*. IACR ePrint 2025/2046. [https://eprint.iacr.org/2025/2046](https://eprint.iacr.org/2025/2046)
- <a id="bib-daokominersthaler2026"></a>Dao, Q., Kominers, S. D., &amp; Thaler, J. (2026). *Reed-Solomon Codes Beyond Johnson: Efficient Decoding and Smaller Cryptographic Proofs*. IACR ePrint 2026/2056. [https://eprint.iacr.org/2026/2056](https://eprint.iacr.org/2026/2056)
- <a id="bib-daokominersthalerzheng2026"></a>Dao, Q., Kominers, S. D., Thaler, J., &amp; Zheng, K. Z. (2026). *Counterexamples to Beyond-Johnson Proximity Gaps over Binary Fields*. IACR ePrint 2026/2424. [https://eprint.iacr.org/2026/2424](https://eprint.iacr.org/2026/2424)
- <a id="bib-donfehrmajenzschaffner2020"></a>Don, J., Fehr, S., &amp; Majenz, C. (2020). The Measure-and-Reprogram Technique 2.0: Multi-Round Fiat-Shamir and More. *Advances in Cryptology — CRYPTO 2020*. [https://doi.org/10.1007/978-3-030-56877-1\_21](https://doi.org/10.1007/978-3-030-56877-1_21)
- <a id="bib-grover1996"></a>Grover, L. K. (1996). A fast quantum mechanical algorithm for database search. *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 212–219. [https://doi.org/10.1145/237814.237866](https://doi.org/10.1145/237814.237866)
- <a id="bib-jeronimo2026"></a>Jeronimo, F. G. (2026). *Algorithmic List Decoding at Capacity and Optimal Proximity Gaps for Reed-Solomon Codes*. arXiv:2609.05870. [https://arxiv.org/abs/2609.05870](https://arxiv.org/abs/2609.05870)
- <a id="bib-matterlabsboojum2026"></a>Matter Labs. (2026). *Boojum: proof configuration and FRI schedule*. GitHub repository of Matter Labs, zksync-crypto, crate boojum, tag v0.32.11 (commit 80581a12, full hash in the URL). [https://github.com/matter-labs/zksync-crypto/tree/80581a12573cc4399496fba47f2f693b68202719/crates/boojum](https://github.com/matter-labs/zksync-crypto/tree/80581a12573cc4399496fba47f2f693b68202719/crates/boojum)
- <a id="bib-nemo2026parano1d"></a>Nemo, I. (2026). *Parano1d meets NIST PQC Category 1*. Parano1d Lab, research article dated 5 August 2026. [https://lab.parano1d.org/research/parano1d-nist-pqc-category-one/](https://lab.parano1d.org/research/parano1d-nist-pqc-category-one/)
- <a id="bib-renz2026"></a>Renz, A. (2026). *Post-Quantum Risk in Deployed Zero-Knowledge Architectures: A Layered Analysis*. Self-published technical report, Zenodo. [https://doi.org/10.5281/zenodo.21425310](https://doi.org/10.5281/zenodo.21425310)
- <a id="bib-stoneprover"></a>StarkWare. (2023). *Stone Prover*. GitHub repository, starkware-libs/stone-prover. [https://github.com/starkware-libs/stone-prover](https://github.com/starkware-libs/stone-prover)
- <a id="bib-starkwaresharp"></a>StarkWare. (2025a). *SHARP*. Starknet documentation, learn/protocol/sharp. [https://docs.starknet.io/learn/protocol/sharp](https://docs.starknet.io/learn/protocol/sharp)
- <a id="bib-stwostarknet2025"></a>StarkWare. (2025b). *S-two Is Live on Starknet Mainnet: The Fastest Prover for a More Private Future*. Starknet blog. [https://www.starknet.io/blog/s-two-is-live-on-starknet-mainnet-the-fastest-prover-for-a-more-private-future/](https://www.starknet.io/blog/s-two-is-live-on-starknet-mainnet-the-fastest-prover-for-a-more-private-future/)
- <a id="bib-starkwarerecursivecircuit2026"></a>StarkWare. (2026). *Minutes to Seconds: Efficiency Gains with Recursive Circuit Proving*. StarkWare blog, 31 March 2026. [https://starkware.co/blog/minutes-to-seconds-efficiency-gains-with-recursive-circuit-proving/](https://starkware.co/blog/minutes-to-seconds-efficiency-gains-with-recursive-circuit-proving/)
- <a id="bib-starkwareevmverifier"></a>StarkWare Industries. (2026). *starkex-contracts: EVM verifier, Prng.sol and VerifierChannel.sol*. GitHub, starkware-libs/starkex-contracts, commit f3b25069 (full hash in the URL), evm-verifier/solidity/contracts. [https://github.com/starkware-libs/starkex-contracts/tree/f3b250690c5d927a6e398e9c1735d9193a643034/evm-verifier/solidity/contracts](https://github.com/starkware-libs/starkex-contracts/tree/f3b250690c5d927a6e398e9c1735d9193a643034/evm-verifier/solidity/contracts)
- <a id="bib-zksyncboojum2023"></a>ZKsync. (2023). *Boojum Upgrade: zkSync Era’s New High-Performance Proof System for Radical Decentralization*. ZKsync blog. [https://paragraph.com/@zksync/boojum-upgrade-zksync-era-s-new-high-performance-proof-system-for-radical-decentralization](https://paragraph.com/@zksync/boojum-upgrade-zksync-era-s-new-high-performance-proof-system-for-radical-decentralization)

---

**← 上一页：** [第 33 章：QROM 中的 Fiat-Shamir](ch33-fiat-shamir-qrom) ｜ **下一页：** [第 35 章：案例研究：Zcash、ZKsync、Starknet](ch35-case-studies) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
