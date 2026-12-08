---
title: Chapter-19-Coding-Theory-for-Cryptographers
parent: Part-4-Code-Based-and-Isogeny-Based-Cryptography
---

# <a id="_top"></a>第 19 章：面向密码学家的编码理论

[首页](../index) › [第四部分：基于编码与基于同源的密码学](index) › 第 19 章：面向密码学家的编码理论

## 本页目录

- [&#91;7,4,3&#93; Hamming 码](#the-743-hamming-code)
- [GF(2) 上的线性码](#linear-codes-over-gf2)
- [用 Python 构造编码](#building-codes-in-python)
  - [&#91;7,4,3&#93; Hamming 码](#the-743-hamming-code-1)
  - [伴随式表译码](#syndrome-table-decoding)
  - [Prange 信息集译码](#prange-information-set-decoding)
  - [Goppa 码](#goppa-codes)
  - [准循环码](#quasi-cyclic-codes)
- [信息集译码](#information-set-decoding)
- [基于编码、基于格与基于哈希](#code-based-vs-lattice-based-vs-hash-based)
- [练习](#exercises)
- [参考文献](#references)

编码为消息添加冗余，使小的错误能够被检测并纠正。Hamming 1950 年的论文从“仅靠检错为何不够”这一问题出发。贝尔实验室的 Model 5 继电器计算机能自我检查，但它们在夜间和周末无人值守地运行，因此“错误意味着计算经常陷入停滞”（Hamming, 1950）。添加冗余的想法由来已久，且已被充分理解。给定 $k$ 位的消息，生成 $n > k$ 位的码字。设计冗余的方式，要使得即便传输中有少数比特翻转，接收方仍能恢复原始消息。

密码学上的关键转折在于：如果编码的结构是秘密的呢？如果你知道结构，译码是高效的。如果你不知道，那么已知最好的通用算法会按随机线性码来译码，其耗时随错误数呈指数增长（Prange, 1962），尽管攻击者也可能转而攻击隐藏的结构本身。最坏情况下的判定问题是 NP 完全的（Berlekamp et al., 1978）。这是两种不同的陈述，下文关于伴随式译码的一节会将它们区分开来。“有密钥时容易”与“无密钥时困难”之间的这道鸿沟，正是 McEliece 密码系统背后的安全假设。

McEliece 于 1978 年提出了第一个基于编码的公钥密码系统（McEliece, 1978），与 RSA 同年。二元 Goppa 码这条路线此后在合适的参数下一直抵御住了实际密码分析，尽管许多结构化变体和缩减参数变体已经倒下。第 20 章的状态说明报告了 2026 年的结构分析，这些分析要求对提交的 Classic McEliece 参数集重新评估。

**记号。** 在第四部分的编码各章，即第 19 至 21 章中，$n$ 表示码长（一个码字中的比特数），$k$ 表示维数（消息比特数），$d$ 表示最小汉明距离。准循环码是例外：在本章的准循环一节以及第 21 章中，$n$ 是一个循环块的块长，而码的长度为 $2n$ 或 $3n$。一个 $[n, k, d]$ 码把 $k$ 位消息编码为 $n$ 位、最小距离为 $d$ 的码字。该记号沿用 MacWilliams 与 Sloane（MacWilliams &amp; Sloane, 1977, 第 1 章第 2 节和第 3 节）。它与第三部分用 $n$ 表示哈希输出长度的用法并不冲突，后者针对的是另一个不同的密码学族；而第 24 章再次重置了 $n$ 的含义，用于多变量系统，那里的 $n$ 统计的是变量数而非码字比特数。

## <a id="the-743-hamming-code"></a>&#91;7,4,3&#93; Hamming 码

最小的有趣例子是 $[7,4,3]$ Hamming 码。它接收 4 位消息，追加 3 个校验位，产生一个 7 位码字。冗余使接收方能够纠正任意单比特错误。

从校验矩阵 $H$ 出发，这是一个 $3 \times 7$ 的二元矩阵，处于系统形式 $H = [A \mid I_3]$。$H$ 的七个列正是 $\mathrm{GF}(2)^3$ 的七个非零向量。每个可能的非零伴随式都对应唯一的一列：

$$
H = \begin{pmatrix} 1 & 1 & 0 & 1 & 1 & 0 & 0 \\ 1 & 0 & 1 & 1 & 0 & 1 & 0 \\ 0 & 1 & 1 & 1 & 0 & 0 & 1 \end{pmatrix}.
$$

生成矩阵 $G$ 是一个 $4 \times 7$ 的矩阵，处于系统形式 $G = [I_4 \mid A^T]$，其中 $A$ 是 $H$ 左侧的 $3 \times 4$ 块：

$$
G = \begin{pmatrix} 1 & 0 & 0 & 0 & 1 & 1 & 0 \\ 0 & 1 & 0 & 0 & 1 & 0 & 1 \\ 0 & 0 & 1 & 0 & 0 & 1 & 1 \\ 0 & 0 & 0 & 1 & 1 & 1 & 1 \end{pmatrix}.
$$

定义关系式是 $\mathrm{GF}(2)$ 上的 $G \cdot H^T = 0$。这说的是 $G$ 的每一行（因而每个码字，因为码字是 $G$ 各行的线性组合）都位于 $H$ 的零空间中。

通过计算 $c = m \cdot G$ 来编码消息 $m = (1, 0, 1, 1)$：

```python
# Generator matrix G for the [7,4,3] Hamming code (systematic form).
G = [
    [1, 0, 0, 0, 1, 1, 0],
    [0, 1, 0, 0, 1, 0, 1],
    [0, 0, 1, 0, 0, 1, 1],
    [0, 0, 0, 1, 1, 1, 1],
]


def gf2_encode(message, G):
    n = len(G[0])
    codeword = [0] * n
    for i, bit in enumerate(message):
        if bit:
            codeword = [(c ^ g) for c, g in zip(codeword, G[i])]
    return codeword


m = [1, 0, 1, 1]
c = gf2_encode(m, G)
print("codeword:", c)
# ==> codeword: [1, 0, 1, 1, 0, 1, 0]
```

本章打印的每个 Python 代码块，在配套仓库中也是 `chapter-code/ch19/` 下的独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式和它们运行的环境。

码字的前四位就是消息本身（因为 $G$ 处于系统形式），后三位是校验位。

现在在第 2 个位置（从 0 开始计数）引入一个单比特错误。接收字为 $r = c + e$，其中 $e$ 在第 2 个位置有一个 1。计算伴随式 $s = H \cdot r^T$：

```python
H = [
    [1, 1, 0, 1, 1, 0, 0],
    [1, 0, 1, 1, 0, 1, 0],
    [0, 1, 1, 1, 0, 0, 1],
]


def gf2_mat_vec(A, v):
    return [sum(a * x for a, x in zip(row, v)) % 2 for row in A]


c = [1, 0, 1, 1, 0, 1, 0]
r = list(c)
r[2] ^= 1  # flip bit 2


s = gf2_mat_vec(H, r)
print("received:", r)
print("syndrome:", s)
# ==> received: [1, 0, 0, 1, 0, 1, 0]
# ==> syndrome: [0, 1, 1]
```

伴随式 $(0, 1, 1)$ 是 $H$ 的第 2 列。这并非巧合。由于对任意有效码字都有 $H \cdot c^T = 0$，伴随式 $H \cdot r^T = H \cdot (c + e)^T = H \cdot e^T$ 只依赖于错误图样，而与发送的是哪个码字无关。当 $e$ 在第 $j$ 个位置有一个 1 时，伴随式等于 $H$ 的第 $j$ 列。接收方在表中查找该伴随式，翻转所指的比特，即可恢复原始码字。

这样做之所以可行，是因为 $H$ 的七个列全都互不相同。每个单比特错误产生唯一的伴随式，而零向量（全零伴随式）对应无错误。该码有 $2^3 = 8$ 个可能的伴随式，对应 7 种单比特错误图样加上无错误情形。$2^4 = 16$ 个码字及其 8 元的半径 1 纠错球恰好划分 $\mathrm{GF}(2)^7$：$16 \times 8 = 128 = 2^7$。（每个球包含码字本身加上它的 7 个单比特邻居：$\binom{7}{0} + \binom{7}{1} = 1 + 7 = 8$。）能以这种方式无浪费地恰好充满整个空间、不浪费任何伴随式的码称为**完美码**（MacWilliams &amp; Sloane, 1977, 第 1 章第 5 节）。（$\mathrm{GF}(2)^7$ 的球堆积图需要七个维度；其算术本身已经承载了直觉。）

## <a id="linear-codes-over-gf2"></a>GF(2) 上的线性码

**线性码。** 长度为 $n$、维数为 $k$ 的二元线性码 $C$ 是 $\mathrm{GF}(2)^n$ 的一个 $k$ 维子空间。它包含 $2^k$ 个码字。作为子空间，意味着任意两个码字之和仍是码字，且零向量总是一个码字（MacWilliams &amp; Sloane, 1977, 第 1 章第 2 节）。

**生成矩阵。** 一个 $k \times n$ 的矩阵 $G$，其各行构成 $C$ 的一组基。每个码字都是各行唯一的线性组合：对某个 $m \in \mathrm{GF}(2)^k$ 有 $c = m \cdot G$。处于**系统形式**的生成矩阵 $G = [I_k \mid P]$ 把消息嵌入前 $k$ 个位置，并追加 $n - k$ 个校验位（MacWilliams &amp; Sloane, 1977, 第 1 章第 2 节）。

**校验矩阵。** 一个 $(n - k) \times n$ 的矩阵 $H$，满足 $C = \ker(H) = \\{v \in \mathrm{GF}(2)^n : H \cdot v^T = 0\\}$。在系统形式下 $H = [A \mid I_{n-k}]$，其中 $A = P^T$。由于 $A^T = (P^T)^T = P$，乘积为 $\mathrm{GF}(2)$ 上的 $G \cdot H^T = I_k \cdot A^T + P \cdot I_{n-k} = P + P = 0$，因为特征 2 中 $x + x = 0$。关系式 $G \cdot H^T = 0$ 就是定义性约束：$G$ 的每一行都满足所有校验式（MacWilliams &amp; Sloane, 1977, 第 1 章第 1 节和第 2 节）。

**伴随式。** 对接收字 $r = c + e$（其中 $c$ 是发送的码字，$e$ 是错误图样），伴随式为 $s = H \cdot r^T = H \cdot e^T$。伴随式只依赖于错误，而与发送的是哪个码字无关。两个具有相同伴随式的接收字相差一个码字。

**最小距离。** 线性码的最小距离为 $d(C) = \min\\{\mathrm{wt}(c) : c \in C,\, c \neq 0\\}$，其中 $\mathrm{wt}(c)$ 是汉明重量（非零坐标的个数）。对线性码而言，最小距离等于某个非零码字的最小重量，因为 $\mathrm{dist}(c_1, c_2) = \mathrm{wt}(c_1 - c_2)$ 而 $c_1 - c_2$ 本身也是码字（MacWilliams &amp; Sloane, 1977, 第 1 章定理 1）。

**纠错能力。** 一个 $[n, k, d]$ 码最多能纠正 $t = \lfloor(d-1)/2\rfloor$ 个错误。译码器寻找与接收字最接近的码字。如果至多翻转了 $t$ 位，最近的码字就是发送的那个。

**Hamming 界。** 伴随式的个数为 $2^{n-k}$，每个都须对应一个重量不超过 $t$ 的不同错误图样。此类图样的个数为 $\sum_{i=0}^{t} \binom{n}{i}$。要使该码纠正所有重量为 $t$ 的错误，伴随式必须足够：

$$
\sum_{i=0}^{t} \binom{n}{i} \leq 2^{n-k}.
$$

取等号即定义一个完美码。$[7,4,3]$ Hamming 码是完美的：$\binom{7}{0} + \binom{7}{1} = 1 + 7 = 8 = 2^{7-4}$（MacWilliams &amp; Sloane, 1977, 第 1 章定理 6 和定理 8）。

**伴随式译码问题（SDP）。** 第 3 章曾以有界重量形式介绍过这个问题，并引用了 NP 完全性结果。这里给出精确陈述。判定版本：给定一个 $(n-k) \times n$ 的二元矩阵 $H$、一个目标伴随式 $s \in \mathrm{GF}(2)^{n-k}$ 以及一个重量上界 $w$，判定是否存在某个 $e \in \mathrm{GF}(2)^n$ 满足 $\mathrm{wt}(e) \leq w$ 且 $H \cdot e^T = s$。Berlekamp、McEliece 和 van Tilborg 于 1978 年证明该判定问题是 NP 完全的（Berlekamp et al., 1978）。相关的搜索问题，即当这样的 $e$ 存在时将其找出，是 NP 难的。基于编码的密码学建立在一个更强的实际假设之上：在所选参数下看起来随机的实例平均而言是困难的。当错误重量接近 $t$ 时，对于随机 $[n, k]$ 码，尚无已知的多项式时间译码算法。

## <a id="building-codes-in-python"></a>用 Python 构造编码

### <a id="the-743-hamming-code-1"></a>&#91;7,4,3&#93; Hamming 码

Hamming 码的生成矩阵与校验矩阵，并附带 $G \cdot H^T = 0$ 这一检验，用以确认二者描述的是同一个码。下面的伴随式表是译码器的那一半，完整的编码、注入错误与译码循环在 `solutions/ch19-coding-theory` 的 `coding_theory` 包中运行：

```python
# GF(2) matrix product A * B^T where B_rows holds the rows of B.
# Each row of B is a column of B^T, so the (i,j) entry of the product
# is the dot product of A's row i with B's row j, reduced mod 2.
def gf2_mul_by_transpose(A, B_rows):
    return [[sum(a * b for a, b in zip(row_a, row_b)) % 2
             for row_b in B_rows]
            for row_a in A]


G = [
    [1, 0, 0, 0, 1, 1, 0],
    [0, 1, 0, 0, 1, 0, 1],
    [0, 0, 1, 0, 0, 1, 1],
    [0, 0, 0, 1, 1, 1, 1],
]
H = [
    [1, 1, 0, 1, 1, 0, 0],
    [1, 0, 1, 1, 0, 1, 0],
    [0, 1, 1, 1, 0, 0, 1],
]


# Verify the defining relationship: G * H^T = 0.
# Pass H directly: each row of H is a column of H^T.
product = gf2_mul_by_transpose(G, H)
print("G * H^T =", product)
# ==> G * H^T = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]
```

### <a id="syndrome-table-decoding"></a>伴随式表译码

为 $[7,4,3]$ Hamming 码构造完整的“伴随式到错误”查找表。该表把 7 个非零伴随式逐一映射到它所纠正的单比特错误：

```python
H = [
    [1, 1, 0, 1, 1, 0, 0],
    [1, 0, 1, 1, 0, 1, 0],
    [0, 1, 1, 1, 0, 0, 1],
]


# Build syndrome table: syndrome -> error position.
table = {}
for j in range(7):
    syn = tuple(H[r][j] for r in range(3))
    table[syn] = j


print("syndrome table:")
for syn, pos in sorted(table.items()):
    print(f"  {syn} -> position {pos}")
# ==> syndrome table:
# ==>   (0, 0, 1) -> position 6
# ==>   (0, 1, 0) -> position 5
# ==>   (0, 1, 1) -> position 2
# ==>   (1, 0, 0) -> position 4
# ==>   (1, 0, 1) -> position 1
# ==>   (1, 1, 0) -> position 0
# ==>   (1, 1, 1) -> position 3
```

重量为 2 的错误超出了该码的纠错能力（$t = 1$），会产生一个映射到错误位置的伴随式：

```python
H = [
    [1, 1, 0, 1, 1, 0, 0],
    [1, 0, 1, 1, 0, 1, 0],
    [0, 1, 1, 1, 0, 0, 1],
]


def gf2_mat_vec(A, v):
    return [sum(a * x for a, x in zip(row, v)) % 2 for row in A]


# Encode the zero message, flip bits 0 and 1 (weight-2 error).
c = [0, 0, 0, 0, 0, 0, 0]
e = [1, 1, 0, 0, 0, 0, 0]
r = [(ci ^ ei) for ci, ei in zip(c, e)]
s = gf2_mat_vec(H, r)
print("syndrome of weight-2 error:", s)
# ==> syndrome of weight-2 error: [0, 1, 1]


# Syndrome (0,1,1) maps to position 2, not positions 0 and 1.
# The decoder "corrects" to the wrong codeword.
print("decoder thinks error is at position 2")
# ==> decoder thinks error is at position 2
```

伴随式 $(0,1,1)$ 是 $H$ 第 0 列与第 1 列的异或，恰好等于第 2 列。译码器无法区分位于位置 0 和 1 的重量 2 错误与位于位置 2 的重量 1 错误。这是意料之中的：该码最多纠正 $t = \lfloor(3-1)/2\rfloor = 1$ 个错误。

### <a id="prange-information-set-decoding"></a>Prange 信息集译码

给定校验矩阵 $H$ 和伴随式 $s$，伴随式译码问题要求找出一个满足 $H \cdot e^T = s$ 的低重量错误向量 $e$。Prange 算法（Prange, 1962）是最简单的攻击：

1. 随机选取 $k$ 个列索引作为“信息集”$I$。
2. 令 $J$ 为剩余的 $n - k$ 个索引。
3. 从 $J$ 中的列提取 $(n-k) \times (n-k)$ 子矩阵 $H_J$。
4. 若 $H_J$ 在 $\mathrm{GF}(2)$ 上可逆，求解 $H_J \cdot e_J = s$。
5. 若 $\mathrm{wt}(e_J) = w$（目标错误重量），输出 $e$：在 $I$ 中的位置为 0，在 $J$ 中的位置为 $e_J$。

当随机选出的信息集避开了全部 $w$ 个错误位置时，算法成功。每次迭代的成功概率为 $\binom{n-w}{k} / \binom{n}{k}$，因此期望迭代次数为：

$$
\text{Prange cost} = \frac{\binom{n}{k}}{\binom{n-w}{k}}.
$$

对 $[7,4,3]$ Hamming 码取 $w = 1$，得到 $\binom{7}{4}/\binom{6}{4} = 35/15 \approx 2.3$ 次迭代。该公式以采样集合 $J$ 能给出可逆的 $H_J$ 为条件，而这一条件在 $\mathrm{GF}(2)$ 上以常数概率成立。该常数会改变小规模情形的精确计数，但不改变渐近指数。对真实参数而言，开销是指数级的：

```python
import math


def prange_exponent(n, k, w):
    """Log2 of expected Prange iterations: C(n,k) / C(n-w,k)."""
    log_cost = (
        sum(math.log2(n - i) for i in range(k))
        - sum(math.log2(n - w - i) for i in range(k))
    )
    return log_cost


# Hamming [7,4,3] with w=1.
exp_hamming = prange_exponent(7, 4, 1)
print(f"[7,4,3] w=1: 2^{exp_hamming:.1f} iterations")
# ==> [7,4,3] w=1: 2^1.2 iterations


# Classic McEliece mceliece348864: n=3488, k=2720, w=64.
exp_mce = prange_exponent(3488, 2720, 64)
print(f"mceliece348864: 2^{exp_mce:.1f} iterations")
# ==> mceliece348864: 2^142.8 iterations


# Classic McEliece mceliece6960119: n=6960, k=5413, w=119.
exp_mce2 = prange_exponent(6960, 5413, 119)
print(f"mceliece6960119: 2^{exp_mce2:.1f} iterations")
# ==> mceliece6960119: 2^263.4 iterations
```

对 mceliece348864，Prange 约 $2^{143}$ 次迭代是基准。下文关于信息集译码的一节概述各项改进。

### <a id="goppa-codes"></a>Goppa 码

二元 Goppa 码是一类带有隐藏代数结构的码，该结构使知道结构的人能够高效译码，而校验矩阵在外人看来像是随机的。这正是 McEliece 1978 年密码系统背后的陷门（McEliece, 1978）。

其构造使用扩域。固定 $m \geq 1$ 并在 $\mathrm{GF}(2^m)$ 中工作。选取 $\mathrm{GF}(2^m)$ 上一个 $t$ 次不可约多项式 $g(x)$，以及一个由 $\mathrm{GF}(2^m)$ 中 $n$ 个互不相同、且不是 $g$ 的根的元素组成的支撑集 $L = \\{\alpha_0, \alpha_1, \ldots, \alpha_{n-1}\\}$。二元 Goppa 码 $\Gamma(L, g)$ 定义为：

$$
\Gamma(L, g) = \left\{c \in \mathrm{GF}(2)^n \;:\; \sum_{i=0}^{n-1} \frac{c_i}{x - \alpha_i} \equiv 0 \pmod{g(x)}\right\}.
$$

该码的参数为 $[n,\, \geq n - mt,\, \geq 2t + 1]$，最多纠正 $t$ 个错误（MacWilliams &amp; Sloane, 1977, 第 12 章第 3 节）。在给定 $g(x)$ 和 $L$ 的前提下，Patterson 算法可在多项式时间内译码 $\Gamma(L, g)$（Patterson, 1975）。在没有 $g(x)$ 和支撑集 $L$ 的情况下，二元校验矩阵被设计得看起来像一个随机的 $(mt) \times n$ 二元矩阵，而通用的伴随式译码（它是指数级的）构成了攻击的基准。攻击者也可能利用隐藏的 Goppa 结构。因此安全性建立在两条腿之上：随机外观码译码的平均情形困难性，以及不存在能恢复或利用隐藏 Goppa 结构的有效攻击。第 20 章将探讨 Classic McEliece 的结构性方面。

最小的具体例子使用 $m = 3$（因此 $\mathrm{GF}(2^3) = \mathrm{GF}(8)$）和 $t = 1$。域 $\mathrm{GF}(8) = \mathrm{GF}(2)[x]/(x^3 + x + 1)$ 有 8 个元素（0 到 7）。取 $g(x) = x - \alpha$，其中 $\alpha$ 为某个根，并令 $L$ 为 $\mathrm{GF}(8)$ 中排除 $\alpha$ 的 7 个元素。取 $\alpha = 3$、$L = \\{0, 1, 2, 4, 5, 6, 7\\}$，支撑集有 $n = 7$ 个元素，码的参数为 $[7,\, \geq 7 - 3,\, \geq 3] = [7,\, \geq 4,\, \geq 3]$。校验矩阵为 $3 \times 7$，元素为 $H_j = 1/(\alpha_j \oplus \alpha)$ 展开为二进制：

```python
def gf8_mul(a, b):
    """Multiply in GF(2^3) = GF(2)[x]/(x^3 + x + 1)."""
    p = 0
    for _ in range(3):
        if b & 1:
            p ^= a
        b >>= 1
        a <<= 1
        if a & 0b1000:
            a ^= 0b1011  # reduce mod x^3 + x + 1
    return p


def gf8_inv(a):
    """Brute-force inverse in GF(8). Crashes on zero input."""
    assert a != 0, "zero has no inverse"
    for x in range(1, 8):
        if gf8_mul(a, x) == 1:
            return x


# Goppa code with g(x) = x - 3 over GF(8), support = GF(8) \ {3}.
g_root = 3
support = [i for i in range(8) if i != g_root]
print("support:", support)
# ==> support: [0, 1, 2, 4, 5, 6, 7]


# H_j = 1 / (L_j XOR g_root), expanded to 3 binary rows.
H_goppa = [[0] * len(support) for _ in range(3)]
for j, alpha in enumerate(support):
    val = gf8_inv(alpha ^ g_root)
    for bit in range(3):
        H_goppa[2 - bit][j] = (val >> bit) & 1


print("Goppa parity-check matrix:")
for row in H_goppa:
    print(" ", row)
# ==> Goppa parity-check matrix:
# ==>   [1, 1, 0, 1, 0, 0, 1]
# ==>   [1, 0, 0, 0, 1, 1, 1]
# ==>   [0, 1, 1, 0, 1, 0, 1]
```

这个 $3 \times 7$ 的二元校验矩阵没有可见的结构能揭示 Goppa 多项式或支撑集。这个玩具实例太小，实际上隐藏不了任何东西。它只展示了陷门的形状。这就是陷门：码的拥有者知道 $g(x)$，可以用 Patterson 算法高效译码（Patterson, 1975）；而窃听者看到的只是一个看似随机的二元矩阵，必须从公开的译码实例中恢复低重量错误。它可以使用通用译码，也可以利用隐藏的 Goppa 结构。第 20 章将讨论这两条路径，并围绕该结构构建完整的 McEliece 密钥生成、加密和解密。

### <a id="quasi-cyclic-codes"></a>准循环码

准循环（QC）码是指这样一种码：任意码字按固定块长进行循环移位后仍是码字。其校验矩阵由循环块构成，每个块完全由它的第一行决定。循环乘法对应于 $\mathrm{GF}(2)$ 上模 $x^n - 1$ 的多项式乘法。

HQC 使用这种结构。其名称代表“Hamming Quasi-Cyclic”（Hamming 准循环），不过该方案的内部码并不是 Hamming 码。第 21 章介绍 HQC 的实际构造。一个双循环准循环码由单个向量 $h \in \mathrm{GF}(2)^n$ 描述：校验矩阵的形式为 $[I_n \mid \mathrm{rot}(h)]$，其中 $\mathrm{rot}(h)$ 是一个 $n \times n$ 的循环矩阵，其各行是 $h$ 的循环移位。HQC 实际的公钥并不只是 $h$；它是数对 $(h, s)$，其中 $s = x + h \cdot y$ 是秘密稀疏向量 $x, y$ 的带噪伴随式（第 21 章）。准循环结构带来的是紧凑性：一个循环块由一行决定。存储 $h$ 需要 $n$ 位；而存储随机 $[2n, n]$ 码的完整校验矩阵需要 $n \cdot 2n$ 位：

```python
# Key-size savings from quasi-cyclic structure.
# Random [2n, n] code: parity-check matrix has n * 2n bits.
# QC code: store one row of the circulant block, n bits.


n_hqc1 = 17_669
random_matrix_bits = n_hqc1 * (2 * n_hqc1)
qc_bits = n_hqc1
savings = random_matrix_bits / qc_bits


# Ceil division: 17,669 bits needs 2,209 bytes, not 2,208.
random_matrix_bytes = -(-random_matrix_bits // 8)
qc_bytes = -(-qc_bits // 8)


print(f"random matrix: {random_matrix_bits:,} bits = {random_matrix_bytes:,} bytes")
print(f"QC representation: {qc_bits:,} bits = {qc_bytes:,} bytes")
print(f"savings factor: {savings:,.0f}x")
# ==> random matrix: 624,387,122 bits = 78,048,391 bytes
# ==> QC representation: 17,669 bits = 2,209 bytes
# ==> savings factor: 35,338x
```

> **注意——哪个稠密矩阵才是公平的比较**
>
> 上面的代码块存储了随机 $[2n, n]$ 码完整的 $n \times 2n$ 校验矩阵，即 $2n^2$ 位。如果像实现中那样把单位块留作隐含，则诚实的稠密比较对象就只有 $n \times n$ 的非单位块，即 $n^2$ 位，节省倍数因此是 $n$ 而不是 $2n$。附录 D 以第二种方式求解练习 4。无论采用哪种方式，准循环压缩的倍数都在四到五个数量级，因此这一选择只改变醒目的数字，而不改变结论。

代价在于，准循环结构引入了可能有助于攻击者的代数关系。HQC 的安全性建立在准循环伴随式译码（QCSD）问题之上，它是通用 SDP 的结构化变体而非通用 SDP 本身。结构既是压缩密钥的原因，也正是 QCSD 需要单独密码分析的原因：尚无已知算法利用准循环结构攻破 HQC 所选参数。第 21 章陈述了到 HQC 规范所用判定性 QCSD 变体（2-DQCSD-P 和 3-DQCSD-PT）的 IND-CPA 归约，并在此基础之上以玩具参数构建该方案的 IND-CPA 核心。

循环乘法是环 $\mathrm{GF}(2)[x]/(x^n - 1)$ 中的多项式乘法。向量 $h = (h_0, h_1, \ldots, h_{n-1})$ 表示多项式 $h(x) = h_0 + h_1 x + \cdots + h_{n-1} x^{n-1}$。将两个这样的多项式相乘并对 $x^n - 1$ 取模约简，会把高次项回绕过来，这恰好就是循环移位所做的：

```python
def poly_mul_mod(a, b, n):
    """Multiply polynomials a and b in GF(2)[x]/(x^n - 1)."""
    result = [0] * n
    for i, ai in enumerate(a):
        if ai == 0:
            continue
        for j, bj in enumerate(b):
            if bj:
                result[(i + j) % n] ^= 1
    return result


# Small example: n=5, multiply (1 + x) by (1 + x^3) mod x^5 - 1.
a = [1, 1, 0, 0, 0]
b = [1, 0, 0, 1, 0]
c = poly_mul_mod(a, b, 5)
print("product mod x^5-1:", c)
# ==> product mod x^5-1: [1, 1, 0, 1, 1]
```

## <a id="information-set-decoding"></a>信息集译码

Prange 1962 年的算法是基准 ISD（Prange, 1962）。此后每一项改进都精炼同一框架：猜测码字位置的一个无结构子集，求解由此得到的方程组，并检查解是否具有正确的重量。

下面的 ISD 指数时间线针对随机二元码的半距离译码：错误重量取 Gilbert-Varshamov 距离的一半，且每个指数是该算法依赖于码率的开销在所有码率上的最大值，这正是各篇论文所报告的最坏情况，对表中的每种算法都落在码率 $0.45$ 到 $0.47$ 附近。与全距离译码相比，这个有界距离区间更接近基于编码的 KEM 所用的设定。每个时间指数都伴随着算法列表所占用的内存，后来的改进正是以此为其速度付出代价。具体方案仍用有限 $n$ 估计器来选择各自的码率、重量并确定参数规模，而不用这个渐近指数。每一项都是渐近开销 $2^{cn}$：

| 年份 | 算法 | 时间指数 | 内存指数 | 参考文献 |
| --- | --- | --- | --- | --- |
| 1962 | Prange | $\approx 0.0575n$ | 多项式 | (Prange, 1962) |
| 1989 | Stern | $\approx 0.0556n$ | $\approx 0.0135n$ | (Stern, 1989) |
| 2011 | MMT | $\approx 0.0537n$ | $\approx 0.0216n$ | (May et al., 2011) |
| 2012 | BJMM | $\approx 0.0494n$ | $\approx 0.0286n$ | (Becker et al., 2012) |
| 2015 | May-Ozerov | $\approx 0.0473n$ | 指数级，未列入表格 | (May &amp; Ozerov, 2015) |

内存一列是 BJMM 的比较表针对每种为速度优化的算法所报告的空间系数（Becker et al., 2012, 表 1）。May-Ozerov 的定理只给出时间指数，没有内存系数。它的最近邻搜索保留指数级大小的列表，其作者将由此带来的巨大多项式开销记为一个未决问题。

每项改进都在信息集内部采用更精细的搜索策略。Lee-Brickell 允许信息集内部存在少量错误位置。对于 $n = 1024$、$t = 37$ 的 Goppa 码，这使其攻击比当时已知的最佳攻击便宜约 $2^{11}$ 倍（Lee &amp; Brickell, 1988）。Stern 把信息集一分为二，并使用生日式的碰撞搜索来寻找部分匹配（Stern, 1989）。BJMM 利用“表示技术”：在 $\mathrm{GF}(2)$ 中，一个目标向量作为两个向量之和具有指数多种表示。这些额外的表示加速了碰撞搜索（Becker et al., 2012）。

BJMM 的 $0.0494n$ 是在这一区间内针对随机二元码最常被引用的经典里程碑。May-Ozerov 的最近邻搜索将其进一步降至 $0.0473n$，这正是 Classic McEliece 提交文档自身相对于 Prange $0.0576n$ 所引用的数字（Albrecht et al., 2022, 安全审查者指南第 3.4 节）。在 Gilbert-Varshamov 距离一半处对所有码率最大化 Prange 开销公式的指数，得到 $0.0575131n$，即表中的 $0.0575n$。所引用的 $0.0576n$ 是同一最大值向上取整的结果，正如 BJMM 论文对其最坏情况系数所做的那样（Becker et al., 2012, 第 1 节）。

标准机构依据详细的有限 $n$ 开销模型而非单一的渐近指数来确定参数。作为对比，第 13 章的格核心 SVP 模型给出开销 $2^{0.292\beta}$，其中 $\beta$ 是 BKZ 块大小。二者都是指数时间的攻击。从 Prange 在半距离处的 $\approx 0.0575n$ 到 May-Ozerov 的 $\approx 0.0473n$，五十年来指数只是温和下降，与格算法相比进展缓慢，而格筛选的指数 $0.292$ 自 2016 年以来本身也一直保持稳定。

**量子 ISD。** Grover 算法对 ISD 的暴力搜索部分提供二次加速，两份提交文档都用一句话陈述了其后果。Classic McEliece 的安全审查者指南让已知量子攻击把渐近底数替换为其平方根（Albrecht et al., 2022, 安全审查者指南第 3.4 节）。HQC 规范则“通过将安全位数除以二（取复杂度的平方根）”获得其量子安全安全性（Gaborit et al., 2026, 第 6.3 节）。两者都引用同一来源，即 Bernstein 关于将 Grover 算法应用于信息集译码的分析（Bernstein, 2010）。

取半适用于该区间所提供的任何指数，因此必须明确指的是哪个区间。以码率 $1/2$ 和完整的 Gilbert-Varshamov 距离（$\delta \approx 0.1100$，由 $H_2(\delta) = 1 - R$ 得出）取 Prange，经典指数 $H_2(R) - (1-\delta)H_2(R/(1-\delta))$ 求值为 $\approx 0.1199n$，Grover 将其降为 $\approx 0.0599n$。此设定下常被引用的 $0.1207n$ 并非码率 $1/2$ 的值：它是同一指数在所有码率上的最大值，在码率 $0.454$ 附近取得。另请注意，把 *Prange* 的指数减半并不等于把*最优*经典指数减半，因为改进算法的量子变体会重新平衡其参数，而不是继承一个干净的平方根（Albrecht et al., 2022, 安全审查者指南第 3.3 节）。

两份提交文档实际上都没有用 $2^{cn}$ 区间来为其自身参数定价。Classic McEliece 分析错误重量 $t \in o(n)$，给出的是 $2^{\Theta(n/\log_2 n)}$ 而非 $2^{\Theta(n)}$，并明确表示编码理论文献中使用的 $\Theta(n)$ 重量“并不出现在 McEliece 系统中”（Albrecht et al., 2022, 安全审查者指南第 3.4 节）。HQC 分析 $\omega = O(\sqrt{n})$（Gaborit et al., 2026, 第 6.3 节）。这些参数集在其所述攻击开销模型下瞄准提交文档所声称的 NIST 类别（Albrecht et al., 2022, 安全审查者指南第 3.5 节；Gaborit et al., 2026, 第 6.3 节）。通用的量子 ISD 估计只针对一个攻击族；它们并不能决定整体评估。

## <a id="code-based-vs-lattice-based-vs-hash-based"></a>基于编码、基于格与基于哈希

下面所有规模都使用类别 1 的参数集（128 位经典安全目标）。HQC 的规模遵循 2026 年 10 月的规范（Gaborit et al., 2026, 表 9）。2025 年 8 月的规范重命名了参数集（Gaborit et al., 2025）：较早轮次所称的 HQC-128 在那里是 HQC-1，本书使用当前名称。Classic McEliece 的密文仅为 Niederreiter 伴随式，32 字节的会话密钥是单独的一次封装输出（Albrecht et al., 2022, 密码系统规范第 6.2 节）。HQC 的起源是 2016 年那篇引入该方案及其判定性假设的论文（Aguilar et al., 2016, 定义 13 和定理 1）。方括号中的日期针对的是搜索问题：2007 年的一项身份识别方案已经依赖于对随机双循环码（即准循环码）的译码（Gaborit &amp; Girault, 2007, §IV-B）。当前规范证明所用的变体出现得更晚，增加了一个针对某个区分器的奇偶校验条件，第 21 章对此有所描述（Gaborit et al., 2026, 第 4 页）。

| 属性 | ML-KEM-512 | SLH-DSA-128s | mceliece348864 | HQC-1 |
| --- | --- | --- | --- | --- |
| 困难性假设 | Module-LWE | 哈希/XOF 性质 | Goppa 码 SDP（+ 结构抗性） | QCSD（判定性变体） |
| 代表性起源 | 2012（LWE：2005） | 1979 | 1978 | 2016（搜索形式：至迟 2007） |
| 公钥 | 800 B | 32 B | 261,120 B | 2,241 B |
| 密文 / 签名 | 768 B | 7,856 B | 96 B | 4,433 B |
| 归约类型 | 最坏情况到平均情况（GapSVP 到 LWE） | 由哈希/XOF 得到 EUF-CMA | 无最坏情况到平均情况的归约 | 判定性 QCSD 到 IND-CPA；经变换得到 KEM |

McEliece 的公钥很大，因为随机 Goppa 码的系统形式矩阵不具备可用于压缩的可利用结构。HQC 的准循环结构由第一行确定每个循环块，因此 HQC 的密钥只有千字节量级，而其码的显式校验矩阵会达到兆字节量级，代价是一个结构化假设。SLH-DSA 的密钥最小，但签名最大。

在规模上，没有哪个假设族被完全支配，但个别参数集会被支配，这一区别很重要。把两行规模看作坐标。mceliece348864 的密钥最大（261 KB），但密文最小（96 B）；SLH-DSA-128s 的密钥最小（32 B），但输出最大（7,856 B）；ML-KEM-512 在两个轴上都居于二者之间。表中没有其他集合能在密钥和输出两方面同时胜过这三者中的任何一个。HQC-1 在两方面都被 ML-KEM-512 击败：密钥为 2,241 字节对 800 字节，密文为 4,433 字节对 768 字节。HQC 换来的并不是相对于 ML-KEM 的规模优势，而是一个具有 2,241 字节密钥的基于编码的假设，相对于 mceliece348864 的 261,120 字节。基于编码的家族之所以不被支配，是因为 mceliece348864，而不是因为反被支配的 HQC-1。下图绘制了全部四个点。

在对数轴上绘制这些点，可以直观地看出这种取舍的形状。两个轴都跨越数个数量级，因此线性图会把四个点中的三个挤压到原点附近。

![在声称的 NIST 类别 1 下公钥与密文或签名规模的对比。](../figures/ch19-fig1.svg)

*图 19.1. 声称的 NIST 类别 1 下公钥与密文或签名规模的对比，两轴均为对数。虚线阶梯标出的是没有其他集合能在两个轴上同时胜过的三个集合。SLH-DSA-128s 以 7,856 字节的签名换取 32 字节的密钥；mceliece348864 以 261,120 字节的密钥换取 96 字节的密文；ML-KEM-512 在两方面都居于二者之间。HQC-1 位于阶梯的上方偏右，在两个轴上都大于 ML-KEM-512。它换来的并不是相对于 ML-KEM 的规模优势，而是一个具有 2,241 字节密钥的基于编码的假设，相对于 mceliece348864 的 261,120 字节，这正是第 21 章所展开的取舍。*

二元 Goppa McEliece 这条路线拥有所有后量子候选方案中最长的记录：自 1978 年以来，在合适的参数下没有实际攻击将其攻破。即便如此，第 20 章的状态说明所报告的 2026 年结构分析仍要求对提交的参数重新评估。1962 年至 2015 年间 ISD 指数的改进只是温和地降低了常数（在有界距离区间中，从 Prange 的 $\approx 0.0575n$ 到 May-Ozerov 的 $\approx 0.0473n$），与同期格算法的进展相比进展缓慢。在这段时期内，译码困难性这一基础在持续的密码分析审视下依然成立，尽管具体方案仍取决于参数选择以及对结构攻击的抵抗能力。

第 20 章以最初的生成矩阵形式从 Goppa 码构建 McEliece，然后将它与 Niederreiter 形式的 Classic McEliece KEM 联系起来。第 21 章从准循环码构建 HQC。

## <a id="exercises"></a>练习

**练习 1. 手工验证 $G \cdot H^T = 0$。** 在 $\mathrm{GF}(2)$ 上将本章的 $4 \times 7$ 生成矩阵 $G$ 与 $3 \times 7$ 校验矩阵 $H$ 的转置相乘。乘积是一个 $4 \times 3$ 矩阵。确认每个元素都为零。然后用一句话解释为什么这一关系保证每个码字都具有零伴随式。

**练习 2. 译码一个重量 2 错误。** 使用本章的 Hamming 码编码消息 $(1, 1, 0, 0)$。翻转码字第 2 和第 5 个位置的比特。计算伴随式。在表中查找该伴随式，并报告译码器认为错误位于哪个位置。鉴于 $t = \lfloor(3-1)/2\rfloor = 1$，解释为什么译码器会纠正到错误的码字。

**练习 3. 估计 Prange ISD 开销。** 使用 `math.comb` 和公式 $\binom{n}{k}/\binom{n-w}{k}$，计算以下情形的期望 Prange 迭代次数：(a) 取 $w = 1$ 的 $[7,4,3]$ Hamming 码；(b) 取 $n = 3488$、$k = 2720$、$w = 64$ 的 mceliece348864。把两个结果都表示为 $\log_2$。验证 (a) 约为 $2^{1.2} \approx 2.3$ 次迭代，(b) 约为 $2^{143}$。

**练习 4. 准循环密钥节省。** 存储一个稠密的 $n \times n$ 二元矩阵需要 $n^2$ 位。同样大小的循环块由其第一行确定，因此只需 $n$ 位。对 $n = 17{,}669$ 的 HQC-1，以字节为单位计算两种存储量，各自向上取整到整字节，并给出节省倍数。该倍数接近 $n$ 但并不等于它。说明原因。（这是仅针对非单位块的比较，即上文旁注所称的诚实稠密比较。若像本章正文的代码块那样针对完整的 $n \times 2n$ 校验矩阵进行比较，则稠密一侧和倍数都会翻倍。）

这些练习的完整解答和编者注在[附录 D 第 19 章](../appendix-d-solutions/ch19)。另有一条独立轨道，用于重建而非阅读。`exercises/ch19-coding-theory` 包提供了本章完整打印的六个例程。它留下存根的是本章仅作描述的四个例程：通用的 GF(2) 矩阵乘积、把查找表变成译码器的零伴随式条目、参数化的 Goppa 校验构造，以及带开销估计器的 Prange ISD。运行 `PQC_IMPL=exercises pytest tests/ch19`，将你的版本与证明参考实现的那个测试套件对照评分。

## <a id="references"></a>参考文献

- <a id="bib-aguilarblazydeneuvilleetal2016"></a>Aguilar, C., Blazy, O., Deneuville, J.-C., Gaborit, P., &amp; Zémor, G. (2016). *Efficient Encryption from Random Quasi-Cyclic Codes*. arXiv:1612.05572v1 &#91;cs.CR&#93;. [https://arxiv.org/abs/1612.05572v1](https://arxiv.org/abs/1612.05572v1)
- <a id="bib-classicmceliecenist"></a>Albrecht, M. R., Bernstein, D. J., Chou, T., Cid, C., Gilcher, J., Lange, T., Maram, V., von Maurich, I., Misoczki, R., Niederhagen, R., Paterson, K. G., Persichetti, E., Peters, C., Schwabe, P., Sendrier, N., Szefer, J., Tjhai, C. J., Tomlinson, M., &amp; Wang, W. (2022). *Classic McEliece: conservative code-based cryptography*. NIST Post-Quantum Cryptography Round 4 submission. [https://classic.mceliece.org/nist.html](https://classic.mceliece.org/nist.html)
- <a id="bib-beckerjouxmaymeurer2012"></a>Becker, A., Joux, A., May, A., &amp; Meurer, A. (2012). Decoding Random Binary Linear Codes in 2<sup>n/20</sup>: How 1+1=0 Improves Information Set Decoding. *Advances in Cryptology – EUROCRYPT 2012*, *7237*, 520–536. [https://doi.org/10.1007/978-3-642-29011-4\_31](https://doi.org/10.1007/978-3-642-29011-4_31)
- <a id="bib-berlekampmceliecevantilborg1978"></a>Berlekamp, E. R., McEliece, R. J., &amp; van Tilborg, H. C. A. (1978). On the inherent intractability of certain coding problems. *IEEE Transactions on Information Theory*, *24*(3), 384–386. [https://doi.org/10.1109/TIT.1978.1055873](https://doi.org/10.1109/TIT.1978.1055873)
- <a id="bib-bernstein2010grover"></a>Bernstein, D. J. (2010). Grover vs. McEliece. *Post-Quantum Cryptography – PQCrypto 2010*, *6061*, 73–80. [https://doi.org/10.1007/978-3-642-12929-2\_6](https://doi.org/10.1007/978-3-642-12929-2_6)
- <a id="bib-hqcsubmission"></a>Gaborit, P., Aguilar-Melchor, C., Aragon, N., Bettaieb, S., Bidoux, L., Blazy, O., Deneuville, J.-C., Persichetti, E., Zémor, G., Bos, J., Dion, A., Lacan, J., Robert, J.-M., Véron, P., Barreto, P. S. L. M., Ghosh, S., Gueron, S., Güneysu, T., Misoczki, R., … Vasseur, V. (2025). *HQC: Hamming Quasi-Cyclic*. [https://pqc-hqc.org/doc/hqc\_specifications\_2025\_08\_22.pdf](https://pqc-hqc.org/doc/hqc_specifications_2025_08_22.pdf)
- <a id="bib-hqcspec2026"></a>Gaborit, P., Aguilar-Melchor, C., Aragon, N., Bettaieb, S., Bidoux, L., Blazy, O., Deneuville, J.-C., Persichetti, E., Zémor, G., Bos, J., Dion, A., Lacan, J., Robert, J.-M., Véron, P., Barreto, P. S. L. M., Ghosh, S., Gueron, S., Güneysu, T., Misoczki, R., … Vasseur, V. (2026). *HQC: Hamming Quasi-Cyclic*. [https://pqc-hqc.org/doc/hqc\_specifications\_2026\_10\_12.pdf](https://pqc-hqc.org/doc/hqc_specifications_2026_10_12.pdf)
- <a id="bib-gaboritgirault2007"></a>Gaborit, P., &amp; Girault, M. (2007). Lightweight code-based identification and signature. *2007 IEEE International Symposium on Information Theory (ISIT)*, 191–195. [https://doi.org/10.1109/ISIT.2007.4557225](https://doi.org/10.1109/ISIT.2007.4557225)
- <a id="bib-hamming1950"></a>Hamming, R. W. (1950). Error detecting and error correcting codes. *The Bell System Technical Journal*, *29*(2), 147–160. [https://doi.org/10.1002/j.1538-7305.1950.tb00463.x](https://doi.org/10.1002/j.1538-7305.1950.tb00463.x)
- <a id="bib-leebrickell1988"></a>Lee, P. J., &amp; Brickell, E. F. (1988). An Observation on the Security of McEliece’s Public-Key Cryptosystem. *Advances in Cryptology – EUROCRYPT ’88*, *330*, 275–280. [https://doi.org/10.1007/3-540-45961-8\_25](https://doi.org/10.1007/3-540-45961-8_25)
- <a id="bib-macwilliamssloane1977"></a>MacWilliams, F. J., &amp; Sloane, N. J. A. (1977). *The Theory of Error-Correcting Codes*. North-Holland. [https://doi.org/10.1016/s0924-6509%2808%29x7030-8](https://doi.org/10.1016/s0924-6509%2808%29x7030-8)
- <a id="bib-maymeurerthomae2011"></a>May, A., Meurer, A., &amp; Thomae, E. (2011). Decoding Random Linear Codes in Õ(2<sup>0.054n</sup>). *Advances in Cryptology – ASIACRYPT 2011*, *7073*, 107–124. [https://doi.org/10.1007/978-3-642-25385-0\_6](https://doi.org/10.1007/978-3-642-25385-0_6)
- <a id="bib-mayozerov2015"></a>May, A., &amp; Ozerov, I. (2015). On Computing Nearest Neighbors with Applications to Decoding of Binary Linear Codes. *Advances in Cryptology – EUROCRYPT 2015*, *9056*, 203–228. [https://doi.org/10.1007/978-3-662-46800-5\_9](https://doi.org/10.1007/978-3-662-46800-5_9)
- <a id="bib-mceliece1978"></a>McEliece, R. J. (1978). A public-key cryptosystem based on algebraic coding theory. *DSN Progress Report*, *42–44*, 114–116. [https://ipnpr.jpl.nasa.gov/progress\_report2/42-44/44N.PDF](https://ipnpr.jpl.nasa.gov/progress_report2/42-44/44N.PDF)
- <a id="bib-patterson1975"></a>Patterson, N. J. (1975). The algebraic decoding of Goppa codes. *IEEE Transactions on Information Theory*, *21*(2), 203–207. [https://doi.org/10.1109/TIT.1975.1055350](https://doi.org/10.1109/TIT.1975.1055350)
- <a id="bib-prange1962"></a>Prange, E. (1962). The use of information sets in decoding cyclic codes. *IRE Transactions on Information Theory*, *8*(5), S5–S9. [https://doi.org/10.1109/TIT.1962.1057777](https://doi.org/10.1109/TIT.1962.1057777)
- <a id="bib-stern1989"></a>Stern, J. (1989). A method for finding codewords of small weight. *Coding Theory and Applications*, *388*, 106–113. [https://doi.org/10.1007/BFb0019850](https://doi.org/10.1007/BFb0019850)

---

**← 上一页：** [第 18 章：基于哈希的签名密码分析](../part-3-hash-based/ch18-hash-based-signature-cryptanalysis) ｜ **下一页：** [第 20 章：McEliece：最初的后量子密码](ch20-mceliece-the-original-pqc) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 26, 2026*
