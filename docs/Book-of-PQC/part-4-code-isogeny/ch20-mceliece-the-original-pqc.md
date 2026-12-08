---
title: Chapter-20-McEliece-The-Original-PQC
parent: Part-4-Code-Based-and-Isogeny-Based-Cryptography
---

# <a id="_top"></a>第 20 章：McEliece：最初的后量子密码

[首页](../index) › [第四部分：基于编码与基于同源的密码学](index) › 第 20 章：McEliece：最初的后量子密码

## 本页目录

- [玩具 McEliece 往返](#a-toy-mceliece-round-trip)
- [Patterson 译码算法](#pattersons-decoding-algorithm)
- [三种算法：原始 McEliece 式 PKE](#the-three-algorithms-original-mceliece-style-pke)
- [用 Python 构建 McEliece](#building-mceliece-in-python)
  - [域运算](#field-arithmetic)
  - [Goppa 码构造](#goppa-code-construction)
  - [生成矩阵与验证](#generator-matrix-and-verification)
  - [Patterson 译码](#patterson-decoding)
  - [完整的 McEliece 密钥生成、加密、解密](#full-mceliece-keygen-encrypt-decrypt)
  - [跨 50 个密钥种子的往返](#round-trip-across-50-key-seeds)
- [密码分析与 ISD 抗性](#cryptanalysis-and-isd-resistance)
- [取舍：密钥、密文与假设](#tradeoffs-keys-ciphertexts-and-assumptions)
- [练习](#exercises)
- [参考文献](#references)

McEliece 1978 年的想法是：取一个你能高效译码的码，把它伪装成一个随机码，并发布伪装后的版本（McEliece, 1978）。一般线性码的伴随式译码在最坏情况下是 NP 难的（Berlekamp et al., 1978）。McEliece 的安全性建立在所选参数下译码随机外观二元码的具体平均情形困难性之上（第 19 章）。如果伪装成立，攻击者看到的是一个看似随机的生成矩阵，并要面对开销为指数级的该译码问题。而密钥持有者知道隐藏的结构，可在多项式时间内译码。

这种伪装很简单。从二元 Goppa 码的生成矩阵 $G$ 出发（第 19 章）。在左侧乘以一个随机的可逆 $k \times k$ 矩阵 $S$：这改变了生成基，但不改变码本身。在右侧乘以一个 $n \times n$ 的置换矩阵 $P$ 来置换坐标，得到一个置换等价的码。发布 $G_{\text{pub}} = S \cdot G \cdot P$，它是该码某个置换副本的随机生成矩阵。它仍能纠正相同数量的错误，但 Patterson 算法所需的、便于译码的表示已经消失。只有掌握译码器、Goppa 多项式 $g(x)$、支撑集以及伪装 $(S, P)$ 的持有者才能撤销这一切并译码。

McEliece 提出这一构造的同年，Rivest、Shamir 和 Adleman 发表了 RSA（二者均为 1978 年）。Shor 1994 年的算法表明，一台足够大的量子计算机可以攻破 RSA。尚无已知的量子算法能以这种方式攻破 McEliece，而且自 1978 年以来，在合适的参数下没有实际攻击（无论是经典还是量子）将其攻破。密码分析一节报告了 2026 年的结构分析，这些分析要求对提交的 Classic McEliece 参数重新评估。

## <a id="a-toy-mceliece-round-trip"></a>玩具 McEliece 往返

从第 19 章的 Goppa 码出发：$\mathrm{GF}(8)$、$g(x) = x + 3$、支撑集 $L = \\{0, 1, 2, 4, 5, 6, 7\\}$，得到一个 $[n{=}7, k{=}4, d{\geq}3]$ 码，可纠正 $t = 1$ 个错误。第 19 章构建了校验矩阵 $H$。下面的生成矩阵 $G$ 张成同一个码，处于系统形式。现在把它们包装进一个 McEliece 密码系统。

密钥生成选取随机的可逆 $S$ 和随机的列置换 $P$，然后发布 $G_{\text{pub}} = S \cdot G \cdot P$：

```python
# Generator matrix G for the [7,4] Goppa code (systematic form [B^T | I_4]).
G = [[0,1,1,1,0,0,0],[1,1,0,0,1,0,0],[1,1,1,0,0,1,0],[1,0,1,0,0,0,1]]


# Scrambling matrix S (invertible 4x4 over GF(2)) and its inverse.
S = [[1,0,0,0],[1,1,0,0],[0,1,1,0],[0,0,1,1]]
S_inv = [[1,0,0,0],[1,1,0,0],[1,1,1,0],[1,1,1,1]]


# Column permutation.
perm = [2, 0, 4, 1, 6, 3, 5]


def mat_mul(A, B):
    Bt = [list(col) for col in zip(*B)]
    return [[sum(a*b for a,b in zip(ra,cb))%2 for cb in Bt] for ra in A]


# G_pub = S * G * P.
SG = mat_mul(S, G)
perm_inv = [0]*7
for i, j in enumerate(perm):
    perm_inv[j] = i
G_pub = [[SG[r][perm_inv[c]] for c in range(7)] for r in range(4)]


print("G_pub:")
for row in G_pub:
    print(" ", row)
# ==> G_pub:
# ==>   [1, 1, 0, 0, 1, 0, 0]
# ==>   [0, 1, 1, 0, 1, 0, 1]
# ==>   [0, 0, 0, 1, 1, 0, 1]
# ==>   [1, 0, 0, 1, 0, 1, 0]
```

本章打印的每个 Python 代码块，在配套仓库中也是 `chapter-code/ch20/` 下的独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式和它们运行的环境。

公钥 $G_{\text{pub}}$ 是一个 $4 \times 7$ 的二元矩阵，它不再泄露 Goppa 码的结构。加密时给编码后的消息加上一个重量为 $t$ 的错误：

```python
G_pub = [[1,1,0,0,1,0,0],[0,1,1,0,1,0,1],[0,0,0,1,1,0,1],[1,0,0,1,0,1,0]]


msg = [1, 0, 1, 1]
c = [0] * 7
for i, mi in enumerate(msg):
    if mi:
        c = [x ^ y for x, y in zip(c, G_pub[i])]


e = [0, 0, 0, 0, 1, 0, 0]  # weight-1 error at position 4
ct = [x ^ y for x, y in zip(c, e)]
print("m * G_pub =", c)
print("ciphertext =", ct)
# ==> m * G_pub = [0, 1, 0, 0, 0, 1, 1]
# ==> ciphertext = [0, 1, 0, 0, 1, 1, 1]
```

解密先反转 $P$，译码 Goppa 码，再反转 $S$。对 $t = 1$，译码归结为伴随式查找（第 19 章）。接收方应用逆置换，查找伴随式，并翻转所指的比特。被打乱的消息位于最后 $k$ 个位置（因为 $G = [B^T \mid I_k]$）。乘以 $S^{-1}$ 即可恢复原始消息：

```python
ct = [0, 1, 0, 0, 1, 1, 1]


# Parity-check matrix H for the [7,4] Goppa code.
H = [[0,1,1,0,1,0,1],[1,0,0,0,1,1,1],[1,1,0,1,0,0,1]]


def mat_vec(A, v):
    return [sum(a*x for a,x in zip(row, v))%2 for row in A]


# Step 1: undo permutation P.
perm = [2, 0, 4, 1, 6, 3, 5]
perm_inv = [0]*7
for i, j in enumerate(perm):
    perm_inv[j] = i
c_unperm = [0]*7
for i in range(7):
    c_unperm[perm_inv[i]] = ct[i]


# Step 2: syndrome decode.
s = mat_vec(H, c_unperm)
error_pos = None
for j in range(7):
    if [H[r][j] for r in range(3)] == s:
        error_pos = j
        break
c_unperm[error_pos] ^= 1


# Step 3: extract scrambled message (last k=4 bits).
m_scrambled = c_unperm[3:]


# Step 4: undo S.  m = m_scrambled * S^{-1}.
S_inv = [[1,0,0,0],[1,1,0,0],[1,1,1,0],[1,1,1,1]]
recovered = [sum(m_scrambled[i]*S_inv[i][j] for i in range(4))%2 for j in range(4)]


print("m * S =", m_scrambled)
print("recovered:", recovered)
# ==> m * S = [1, 1, 0, 1]
# ==> recovered: [1, 0, 1, 1]
```

原始消息 $(1, 0, 1, 1)$ 被恢复。发送方只需 $G_{\text{pub}}$；接收方需要译码器：$g(x)$、支撑集以及 $(S, P)$。安全性建立在从 $G_{\text{pub}}$（即 $[7, 4]$ 码某个置换副本的随机生成矩阵）出发、在不知道隐藏 Goppa 结构的情况下进行译码的困难性之上。

这个玩具例子使用 $n = 7$，对全部重量 1 错误进行暴力搜索的开销为 $\binom{7}{1} = 7$ 次运算。在真实参数下，同样的结构扩展到 $n = 3{,}488$。在那里，Classic McEliece 提交文档所定价的最便宜的通用攻击需 $2^{140.8}$ 次运算，而即便这个数字也假设了一种该提交文档自己称为物理上不切实际的内存模型（Albrecht et al., 2022, 安全审查者指南第 3.5 节）。在构建完整规模的构造之前，我们需要通用的译码算法。

## <a id="pattersons-decoding-algorithm"></a>Patterson 译码算法

第 19 章介绍了伴随式译码：计算 $s = H \cdot r^T$，在表中查找伴随式，翻转所指的比特。这种方法对 $t = 1$ 有效（表有 $n + 1$ 个条目）。对 $t = 2$，表增长到 $1 + n + \binom{n}{2} = O(n^2)$ 个条目，在 $n = 3{,}488$ 时约为 610 万条：原则上可存储。但表的大小是 $\binom{n}{t}$，随 $t$ 呈指数增长。在 Classic McEliece 的真实取值 $t = 64$ 时，它大到不可行。Patterson 1975 年的算法绕开了这张表：它在对任意 $t$ 的多项式时间内译码二元 Goppa 码（参数为 $n$ 和 $t$）（Patterson, 1975）。

该算法在多项式环 $\mathrm{GF}(2^m)[x] / g(x)$ 上工作，其中 $g(x)$ 是次数为 $t$ 的秘密 Goppa 多项式。给定接收字 $r$，步骤如下：

1. **伴随式多项式。** 计算 $S(x) = \sum_{i : r_i = 1} \frac{1}{x - \alpha_i} \bmod g(x)$，其中 $\alpha_i$ 是第 $i$ 个支撑元素。若 $S(x) = 0$，则没有错误。
2. **关键变换。** 计算 $T(x) = S(x)^{-1} + x \bmod g(x)$。
3. **平方根。** 计算 $\tau(x) = \sqrt{T(x)} \bmod g(x)$。在 $\mathrm{GF}(2^m)$ 中，域元素 $a$ 的平方根为 $a^{2^{m-1}}$。当 $g$ 不可约时，商环 $\mathrm{GF}(2^m)[x]/(g(x))$ 同构于 $\mathrm{GF}(2^{mt})$，因此多项式平方根为 $T(x)^{2^{mt-1}} \bmod g(x)$，通过在商环中进行 $mt - 1$ 次连续平方来计算。
4. **部分 GCD。** 对 $g(x)$ 和 $\tau(x)$ 运行扩展欧几里得算法，当余式的次数 $\leq \lfloor t/2 \rfloor$ 时停止。此时部分结果 $a(x)$（余式）和 $b(x)$（相应的余因子）给出错误定位多项式 $\sigma(x) = a(x)^2 + x \cdot b(x)^2$。
5. **求根。** 在每个支撑元素处计算 $\sigma(x)$。其根即为错误位置。翻转这些比特以恢复码字。

陷门差距：在给定 $g(x)$ 和支撑集的前提下，Patterson 算法在多项式时间内运行。在 mceliece348864 上，这五个步骤主要受求根支配，即在所有 $n$ 个支撑元素处计算一个次数为 $t$ 的多项式，因此整个译码大约需要 $nt = 3{,}488 \times 64 \approx 2^{17.8}$ 次域运算。在没有 $g(x)$ 的情况下，已知最好的通用攻击是信息集译码（ISD），在 Classic McEliece 实际使用的错误重量下，它需要 $2^{\Theta(n/\log_2 n)}$ 次运算（Albrecht et al., 2022, 安全审查者指南第 3.4 节）。该提交文档的指南所报告的估计值是，在此参数集下、在自由内存访问模型下为 $2^{140.8}$ 次运算（Albrecht et al., 2022, 安全审查者指南第 3.5 节）。密码分析一节给出了结构攻击的 2026 年估计，这些估计依赖各自的开销模型，并且在密钥恢复方面依赖启发式假设。下图把 Patterson 译码和 ISD 画成上下两条车道。

![从同一个原始 McEliece 密文出发的两条路径，参数为 mceliece348864，分别在有私钥和无私钥的情况下。](../figures/ch20-fig1.svg)

*图 20.1. 同一个原始 McEliece 密文以两种方式译码，参数为 mceliece348864 的 $(n, t)$。图中绘制的密文是本章的码字加错误的形式，而非 Classic McEliece 更短的 Niederreiter 伴随式，下一节会将二者区分开来。接收方持有 Goppa 多项式和支撑集，因此 Patterson 的五个步骤依次运行，开销约为 $nt = 2^{17.8}$ 次域运算，主要花在所有 $n$ 个支撑元素处计算次数为 $t$ 的错误定位多项式上。攻击者只持有 $G_{\text{pub}}$，无法构造第一步所需的伴随式多项式。对于使用信息集译码（即最好的通用攻击）的攻击者，Esser-Bellini 估计器的输出（该提交文档的指南予以报告）给出：在自由内存模型下为 $2^{140.8}$ 次运算，一旦按平方根开销计入内存访问则为 $2^{158.6}$（Albrecht et al., 2022, 安全审查者指南第 3.5 节）。单位并不相同：一边是域运算，另一边是估计器自身的运算计数，而指南称后者已经相当于超过 $2^{143}$ 次比特运算。因此差距不能简单理解为指数之差，但即便每次域运算计为数百次比特运算，差距仍保持在 110 比特以上。*

## <a id="the-three-algorithms-original-mceliece-style-pke"></a>三种算法：原始 McEliece 式 PKE

上面的玩具往返使用了预热参数（$\mathrm{GF}(8)$、$t = 1$）。本章构建*原始* McEliece 公钥加密：一个消息乘以伪装的生成矩阵，再加上一个重量为 $t$ 的错误。NIST 提交文档 Classic McEliece 则改用 Niederreiter 对偶形式（伪装的校验矩阵与伴随式密文），并包装在 KEM 变换中。练习 4 构建 Niederreiter 变体，密码分析一节会回到它。现在在 $\mathrm{GF}(2^4)$ 上以 $t = 2$ 构建完整构造，这是 Patterson 算法非平凡的最小参数集（$t = 1$ 归结为单次求逆；$t = 2$ 需要平方根和部分 GCD 步骤）。

**密钥生成。** 选取 $\mathrm{GF}(2^m)$ 上一个次数为 $t$ 的随机不可约 Goppa 多项式 $g(x)$。构造 $[n, k]$ Goppa 码的生成矩阵 $G$。采样一个随机的可逆 $k \times k$ 矩阵 $S$ 和一个随机的 $n \times n$ 置换矩阵 $P$。发布 $G_{\text{pub}} = S \cdot G \cdot P$。

**加密。** 给定 $k$ 位消息 $m$，计算 $c = m \cdot G_{\text{pub}} \oplus e$，其中 $e$ 是长度为 $n$ 的随机重量 $t$ 二元向量。

**解密。** 给定密文 $c$：(1) 撤销列置换，$c' = c \cdot P^{-1}$；(2) 使用秘密的 $g(x)$ 以 Patterson 算法译码 $c'$；(3) 从系统位置提取被打乱的消息；(4) 乘以 $S^{-1}$ 以恢复 $m$。

安全假设是：对 Classic McEliece 实际发布的码，译码是单向的——给定从其密钥生成分布中抽取的公钥，以及某个重量 $t$ 错误的伴随式，恢复该错误是困难的。对均匀随机二元线性码的译码困难性是信息集译码所定价的通用基准，而该方案的分析并不假设其密钥与随机矩阵不可区分，下文密码分析一节会解释这一点。已知最好的通用攻击是信息集译码。该提交文档的指南报告，Esser 与 Bellini 的估计器对 mceliece348864 定价为：自由内存访问下 $2^{140.8}$ 次运算，一旦按平方根开销计入内存访问则为 $2^{158.6}$（Albrecht et al., 2022, 安全审查者指南第 3.5 节）。结构攻击是另一条路径，密码分析一节给出了其 2026 年估计，这些估计依赖各自的开销模型，并且在密钥恢复方面依赖启发式假设。

Classic McEliece 用 Niederreiter 形式的 KEM 取代这一 PKE 接口：封装采样一个重量 $t$ 的错误向量，发送其伴随式，并从接收方译码出的错误向量导出共享密钥（练习 4）。

## <a id="building-mceliece-in-python"></a>用 Python 构建 McEliece

**参数。** $\mathrm{GF}(2^4)$，不可约多项式 $x^4 + x + 1$。该域有 16 个元素（整数 0 到 15，按比特模式表示多项式）。$t = 2$，因此 $g(x)$ 的次数为 2。若 $g(x)$ 在 $\mathrm{GF}(16)$ 上不可约，则它在该域中没有根，从而给出完整支撑 $n = 16$。码的参数为 $[16, 8, \geq 5]$：8 个消息比特，16 位码字，可纠正 2 个错误。

### <a id="field-arithmetic"></a>域运算

```python
def gf16_mul(a, b):
    """Multiply in GF(2^4) = GF(2)[x]/(x^4 + x + 1)."""
    result = 0
    for _ in range(4):
        if b & 1:
            result ^= a
        b >>= 1
        a <<= 1
        if a & 16:
            a ^= 0b10011  # x^4 + x + 1 = 19
    return result


def gf16_inv(a):
    """Brute-force inverse in GF(16)."""
    for x in range(1, 16):
        if gf16_mul(a, x) == 1:
            return x


print(f"3 * 5 = {gf16_mul(3, 5)}")
print(f"inv(7) = {gf16_inv(7)}")
print(f"7 * inv(7) = {gf16_mul(7, gf16_inv(7))}")
# ==> 3 * 5 = 15
# ==> inv(7) = 6
# ==> 7 * inv(7) = 1
```

### <a id="goppa-code-construction"></a>Goppa 码构造

找 $\mathrm{GF}(16)$ 上一个 2 次不可约多项式 $g(x)$，并构建二元校验矩阵 $H$。该矩阵有 $m \cdot t = 4 \cdot 2 = 8$ 行、$n = 16$ 列：

```python
import random


def gf16_mul(a, b):
    result = 0
    for _ in range(4):
        if b & 1: result ^= a
        b >>= 1; a <<= 1
        if a & 16: a ^= 0b10011
    return result


def gf16_inv(a):
    for x in range(1, 16):
        if gf16_mul(a, x) == 1: return x


def poly_eval_gf16(coeffs, x):
    result = 0
    for c in reversed(coeffs):
        result = gf16_mul(result, x) ^ c
    return result


# Find an irreducible degree-2 polynomial over GF(16).
rng = random.Random(42)
while True:
    c0, c1 = rng.randint(0, 15), rng.randint(0, 15)
    g = [c0, c1, 1]  # monic: x^2 + c1*x + c0
    if all(poly_eval_gf16(g, a) != 0 for a in range(16)):
        break  # no roots in GF(16) => irreducible for degree 2


print(f"g(x) = {g}")


# Build the 8x16 binary parity-check matrix.
support = list(range(16))
t = 2
h = [gf16_inv(poly_eval_gf16(g, a)) for a in support]


V = []
for i in range(t):
    row = []
    for j in range(16):
        lj_pow = 1
        for _ in range(i):
            lj_pow = gf16_mul(lj_pow, support[j])
        row.append(gf16_mul(lj_pow, h[j]))
    V.append(row)


H = []
for row in V:
    for bit in range(4):
        H.append([(entry >> bit) & 1 for entry in row])


print(f"H shape: {len(H)} x {len(H[0])}")
# ==> g(x) = [8, 7, 1]
# ==> H shape: 8 x 16
```

### <a id="generator-matrix-and-verification"></a>生成矩阵与验证

通过带列主元的 Gaussian 消元把 $H$ 行化简为系统形式 $[I_8 \mid B]$。生成矩阵为 $G = [B^T \mid I_8]$。在 $\mathrm{GF}(2)$ 上，每个码字 $c = m \cdot G$ 都满足 $G \cdot H^T = 0$：

```python
import random


def gf16_mul(a, b):
    result = 0
    for _ in range(4):
        if b & 1: result ^= a
        b >>= 1; a <<= 1
        if a & 16: a ^= 0b10011
    return result


def gf16_inv(a):
    for x in range(1, 16):
        if gf16_mul(a, x) == 1: return x


def poly_eval_gf16(coeffs, x):
    result = 0
    for c in reversed(coeffs):
        result = gf16_mul(result, x) ^ c
    return result


# Reproduce the Goppa code from the previous block.
rng = random.Random(42)
while True:
    c0, c1 = rng.randint(0, 15), rng.randint(0, 15)
    g = [c0, c1, 1]
    if all(poly_eval_gf16(g, a) != 0 for a in range(16)):
        break
support = list(range(16))
t, n = 2, 16
h = [gf16_inv(poly_eval_gf16(g, a)) for a in support]
V = []
for i in range(t):
    row = []
    for j in range(n):
        lj_pow = 1
        for _ in range(i): lj_pow = gf16_mul(lj_pow, support[j])
        row.append(gf16_mul(lj_pow, h[j]))
    V.append(row)
H = []
for row in V:
    for bit in range(4):
        H.append([(entry >> bit) & 1 for entry in row])


# Gaussian elimination with column pivoting.
def gauss_systematic(H):
    rows, cols = len(H), len(H[0])
    M = [list(row) for row in H]
    col_perm = list(range(cols))
    for i in range(rows):
        pivot = None
        for j in range(i, cols):
            for r in range(i, rows):
                if M[r][j] == 1:
                    if r != i: M[i], M[r] = M[r], M[i]
                    pivot = j; break
            if pivot is not None: break
        # Column swap: bring the pivot into column i so the left n-k
        # columns can form the identity block of [I_{n-k} | B].
        if pivot != i:
            for r in range(rows):
                M[r][i], M[r][pivot] = M[r][pivot], M[r][i]
            col_perm[i], col_perm[pivot] = col_perm[pivot], col_perm[i]
        for r in range(rows):
            if r != i and M[r][i] == 1:
                for c in range(cols): M[r][c] ^= M[i][c]
    return M, col_perm


H_sys, col_perm = gauss_systematic(H)
nk = len(H_sys)
k = n - nk


# G = [B^T | I_k] from H_sys = [I_{n-k} | B].
B = [[H_sys[r][nk+c] for c in range(k)] for r in range(nk)]
Bt = [list(col) for col in zip(*B)]
Ik = [[1 if i==j else 0 for j in range(k)] for i in range(k)]
G = [Bt[r] + Ik[r] for r in range(k)]


# Verify G * H^T = 0 in permuted column ordering.
H_perm = [[H[r][col_perm[c]] for c in range(n)] for r in range(nk)]
Ht = [list(col) for col in zip(*H_perm)]
GHt = [[sum(G[r][i]*Ht[i][c] for i in range(n))%2 for c in range(nk)]
       for r in range(k)]
print(f"G shape: {k} x {n}")
print(f"G * H^T = 0: {all(all(x==0 for x in row) for row in GHt)}")
# ==> G shape: 8 x 16
# ==> G * H^T = 0: True
```

### <a id="patterson-decoding"></a>Patterson 译码

注入一个重量 2 错误，并使用 Patterson 算法译码。完整实现在 `solutions/` 下的 `ch20-mceliece` 包中，名为 `patterson_decode`。对 $t = 2$，错误定位多项式 $\sigma(x)$ 的次数至多为 2，因此求根只需在 16 个域元素上穷举计算：

```python
import sys, pathlib, random
sys.path.insert(0, str(pathlib.Path("solutions/ch20-mceliece/src")))


from mceliece.gf2m import poly_eval
from mceliece.goppa import goppa_parity_check, find_irreducible_goppa_poly, full_support
from mceliece.gf2 import generator_from_parity, vec_add
from mceliece.patterson import patterson_decode


m, irred = 4, 0b10011
rng = random.Random(42)
g_coeffs = find_irreducible_goppa_poly(m, irred, 2, rng)
support = [a for a in full_support(m) if poly_eval(g_coeffs, a, m, irred) != 0]
H = goppa_parity_check(m, irred, g_coeffs, support)
G, col_perm = generator_from_parity(H)
support_sys = [support[col_perm[i]] for i in range(len(support))]


msg = [1, 0, 1, 1, 0, 0, 1, 0]
codeword = [0] * 16
for i, mi in enumerate(msg):
    if mi:
        codeword = vec_add(codeword, G[i])


received = list(codeword)
received[3] ^= 1
received[11] ^= 1


decoded = patterson_decode(received, g_coeffs, support_sys, m, irred)
print(f"errors corrected: {sum(a^b for a,b in zip(received, decoded))}")
print(f"codeword recovered: {decoded == codeword}")
# ==> errors corrected: 2
# ==> codeword recovered: True
```

### <a id="full-mceliece-keygen-encrypt-decrypt"></a>完整的 McEliece 密钥生成、加密、解密

`solutions/ch20-mceliece/` 下的独立包实现了完整方案。密钥生成选取随机 Goppa 多项式，构造 $G$，采样 $S$ 和 $P$，并发布 $G_{\text{pub}} = S \cdot G \cdot P$：

```python
import sys, pathlib, random
sys.path.insert(0, str(pathlib.Path("solutions/ch20-mceliece/src")))
from mceliece import keygen, encrypt, decrypt


pub, sec = keygen(m=4, t=2, irred=0b10011, rng=random.Random(42))
print(f"public key: {pub['k']}x{pub['n']} matrix ({pub['k']*pub['n']} bits = {pub['k']*pub['n']//8} bytes)")


msg = [1, 0, 1, 1, 0, 0, 1, 0]
ct = encrypt(pub, msg, rng=random.Random(99))
recovered = decrypt(sec, ct)
print(f"message:   {msg}")
print(f"recovered: {recovered}")
print(f"match: {msg == recovered}")
# ==> public key: 8x16 matrix (128 bits = 16 bytes)
# ==> message:   [1, 0, 1, 1, 0, 0, 1, 0]
# ==> recovered: [1, 0, 1, 1, 0, 0, 1, 0]
# ==> match: True
```

### <a id="round-trip-across-50-key-seeds"></a>跨 50 个密钥种子的往返

```python
import sys, pathlib, random
sys.path.insert(0, str(pathlib.Path("solutions/ch20-mceliece/src")))
from mceliece import keygen, encrypt, decrypt


failures = 0
for seed in range(50):
    r = random.Random(seed)
    p, s = keygen(m=4, t=2, irred=0b10011, rng=r)
    trial_msg = [r.randint(0, 1) for _ in range(p['k'])]
    c = encrypt(p, trial_msg, rng=random.Random(seed + 1000))
    if decrypt(s, c) != trial_msg:
        failures += 1
print(f"50 seeds, random messages: {failures} failures")
# ==> 50 seeds, random messages: 0 failures
```

> **注意——这个包不是什么**
>
> `solutions/ch20-mceliece` 是一个教学用的 McEliece 式公钥加密方案：原始生成矩阵加密，非常数时间，也不具备 IND-CCA2 安全性。它不是 Classic McEliece。Classic McEliece 使用 Niederreiter 对偶形式（练习 4），包装在带密文验证和隐式拒绝的 CCA 安全 KEM 变换中。早期变体还包含明文确认。

## <a id="cryptanalysis-and-isd-resistance"></a>密码分析与 ISD 抗性

这里涉及的性质是构造一节所陈述的假设：对 Classic McEliece 自身密钥的译码单向性。给定从该方案密钥生成分布中抽取的公钥和密文，恢复重量 $t$ 错误必须是困难的（Albrecht et al., 2022, 安全审查者指南第 3 节）。该提交文档引用了一个在量子随机预言机模型下的紧证明，表明 KEM 的 IND-CCA2 安全性可由该性质推出（National Institute of Standards and Technology, 2025a, 第 14 页）。

该指南还列出两个可以推出单向性的假设：对均匀随机矩阵的译码是困难的，以及公钥无法与随机矩阵相区分。它补充说“这并不是一个双向蕴含”，因为即便单向性成立，也可能存在区分器，但这一蕴含关系使区分器值得研究，作为“结构攻击的最低门槛”（Albrecht et al., 2022, 安全审查者指南第 3.1 节）。Classic McEliece 的安全性分析拒绝依赖不可区分性（Classic McEliece Team, 2025），并建立在单向性之上（Classic McEliece Team, 2026a）。

公钥 $G_{\text{pub}} = S \cdot G \cdot P$ 是一个 $k \times n$ 的二元矩阵。通用攻击把它生成的码视为一般线性码，直接译码密文。结构攻击则利用隐藏的 Goppa 结构，其目的可能是恢复秘密密钥或等价的解密密钥，也可能是直接解密。

**结构攻击。** 这条路线上的结果在达成目标上有所不同。区分器把公钥与随机矩阵区分开来，单凭它既不能恢复明文也不能恢复密钥。解密攻击利用结构恢复明文。密钥恢复输出秘密密钥或等价的解密密钥，其中任何一个都能解密发送到该公钥的每一条密文。结果在确立方式上也有所不同。攻击可以被证明有效，也可以建立在启发式假设之上，即在小实例上陈述并检验的假设。开销评估（costing）在所述开销模型中为攻击定价而不实际运行它，实验则在规模小到可以完成的实例上运行攻击。

截至 2026 年 10 月 19 日，尚无任何在通常两种意义上都高效的 Classic McEliece 结构密钥恢复攻击为人所知。没有一种运行在多项式时间内，也没有一种在提交的参数集上可行。没有任何提交参数集的密钥被恢复（Saarinen, 2026）；而 Weis 写道“这些都不接近可行”，其在下文带日期的说明中的估计是本章所报告的最低者（Weis, 2026b）。然而，这些参数集所声称的不仅仅是“不可行”。每个参数集都声称，任何攻击所需的计算资源都可比于或大于其类别参考攻击的资源，即在 AES-128、AES-192 或 AES-256 上的暴力密钥搜索（National Institute of Standards and Technology, 2016）。

针对这一声称，截至当时发表的启发式估计对每个集合都把密钥恢复定价在参考之下。Ghoshal、Ishai、Jain 和 Sun 将其启发式密钥恢复对 mceliece348864 定价为 $2^{130.4}$ 次二元运算，而 AES-128 为 $2^{143}$ 个门。对其余四个集合，这些估计至多达到 $2^{149}$，而参考为 $2^{207}$ 或 $2^{272}$，论文称其为“一种乐观的运算计数”（Ghoshal et al., 2026; National Institute of Standards and Technology, 2016）。下文带日期的说明中较晚的开销评估更低，而 Weis 的结果在计入内存后仍低于每个集合的参考。德国联邦信息安全局（BSI）于 2026 年 9 月对这些结果的初步评估建议不要在新应用中使用 Classic McEliece（German Federal Office for Information Security, 2026, 第 1 页），下文 2026 年 10 月的更新对此作了报告。

下面逐一给出各项结果，并说明各自确立了什么。从公钥中恢复 $g(x)$ 或支撑集的尝试由来已久。对*高码率*二元 Goppa 码和交替码存在多项式时间区分器（Faugère et al., 2013），但它在远低于提交参数所用错误数时就失效了，因此不适用于它们。2024 年的一个合冲（syzygy）区分器最初对 mceliece348864 定价约为 $2^{529}$ 次运算，论文 2025 年 10 月的修订将其降至 $2^{401}$（Randriambololona, 2025）。Briaud、Lemoine、Randriambololona 和 Tillich 于 2026 年的一篇论文将其区分器对 mceliece348864 定价为 $2^{454}$ 到 $2^{610}$ 次运算，具体取决于线性代数的计价方式。该论文猜测其启发式密钥恢复与区分器一样是次指数的，其 9 月 17 日的修订将针对 mceliece348864 的密钥恢复定为“至多 $2^{454}$ 量级的复杂度”（Briaud et al., 2026）。

Classic McEliece 团队在 2025 年 4 月和 2026 年 6 月，即在上述修订之前，通过假设两篇论文的声称均正确来回应它们，而对 Briaud 等人的论文，它把 $2^{610}$ 作为密钥恢复开销（Classic McEliece Team, 2025, 2026a）。这些开销中的每一个都远高于 $2^{256}$。后者是通过搜索全部 256 位种子来恢复私钥的开销，该提交文档多年前就记录过这种攻击。在 Briaud 等人的实验中，他们论文的 6 月版本在 64,000 秒内攻破了 Technology Innovation Institute（TII）声称具有 248 位安全性的挑战实例，即一个玩具 $(n, t) = (482, 7)$（Briaud et al., 2026）。在那个规模上，2008 年的 ISD 软件在单核上不到一秒就能恢复明文（Classic McEliece Team, 2026a）。论文本身表示，这项工作“目前并不构成对 Classic McEliece 的威胁”（Briaud et al., 2026）。

Ghoshal 等人的区分器在性质上有所不同。他们 2026 年 8 月的预印本提出了一个经典区分器，在 Classic McEliece 参数所遵循的渐近区间内，把 Goppa-McEliece 公钥与均匀随机的 $k \times n$ 二元矩阵区分开来（Ghoshal et al., 2026）。其保证是被证明的而非猜测的，借助线性代数和插值：$n^{O(\log n)}$ 时间，优势 $1 - o(1)$。它适用于全部五个提交参数集，其中具体实例化更便宜但更弱。对 mceliece348864 的一次执行估计为 $2^{114}$ 次二元运算，而论文自身在同一电路模型下的信息集译码参考为 $2^{151}$，它取得了被证明高于 $0.42$ 的优势，而非 $1 - o(1)$。作者表示，渐近定理中的常数尚未具体化，要放大具体优势需要对攻击重新参数化，而且这些估计虽有改进但尚不可行。

摘要中的数字不等于攻破，区分器同样不等于攻破。上述每个区分器针对的是公钥与随机矩阵的不可区分性，而该方案并不假设这一点；Ghoshal 等人也正是这样表述他们自己的结果：把公钥与随机矩阵区分开来“只是暗示存在结构弱点”（Ghoshal et al., 2026）。

Ghoshal 等人的第一版已有一种启发式解密算法，他们 8 月 27 日的修订又增加了一个启发式的 $n^{O(\log n)}$ 密钥恢复扩展，可输出等价的解密密钥，即上文定价的那个（Ghoshal et al., 2026）。二者都是启发式的而非被证明的。解密被证明能保留密文的每个无错误坐标，但丢弃每个错误坐标只是猜测；密钥恢复依赖于由小实例实验支持的猜想。二者都未在任何提交参数集上得到演示。论文现在列为待解决的问题之一，就是证明或反驳这些启发式假设。

> **注意——状态，2026 年 9 月**
>
> Ghoshal 等人的论文是一篇预印本（ePrint 2026/1630，2026 年 8 月 7 日收到，2026 年 8 月 27 日修订），撰写时正处于社区评审之中。具体数字——对 mceliece348864 在被证明高于 $0.42$ 的优势下为 $2^{114}$ 时间和 $2^{66}$ 位存储——是作者自己表 1 和表 2 的估计。Weis 对论文开销分析的重新实现，在给出的两位小数精度内复现了其表 2（Weis, 2026a, 第 3 节）。这检验的是算术而非攻击本身，且尚未有在提交规模上运行该攻击的报告。
>
> 该修订的表 3 将其启发式密钥恢复（优化前）在各参数集上定价为 $2^{130.4}$ 到 $2^{149}$ 次二元运算。其备注 5.1 报告了由 Weis 指出、未反映在表 1 和表 2 中的两项进一步优化，它们把区分器的估计时间指数削减了约 20 位。其备注 7.3 报告了带 Weis 所提出的进一步优化的初步估计，这些优化会把每个集合上的密钥恢复降到 $2^{128}$ 以下（Ghoshal et al., 2026）。
>
> Classic McEliece 团队于 2026 年 8 月 21 日，在 8 月 27 日修订之前，向 NIST pqc-forum 发布了一份声明。其初步分析表明，论文的攻击（猜测性地恢复明文）在每个参数集上都比标准攻击更慢。声明说，区分器并不是攻击：它“只是检测某个长度正确的比特串是否为公钥”，这与恢复密钥或破坏单向性是不同的问题（Classic McEliece Team, 2026b）。
>
> Saarinen 的开销评估最初于 8 月 24 日针对其自身的一条路线发布，自 8 月 30 日起已对每个 Classic McEliece 参数集为 Ghoshal 等人修订版中的直接定位子恢复路线定价。其当前修订版（9 月 15 日）对 mceliece348864 约为 $2^{126.77}$ 次比特运算，对 mceliece460896 高达约 $2^{145.22}$，工作内存从 $2^{51.33}$ 到 $2^{59.10}$ 位。其摘要指出，全部五个算术估计都低于每个集合所声称类别的 NIST 经典门参考水平。这是一个条件性的算术估计，其模型对地址生成或内存流量不计开销，某些阶段使用预算估计，并假设公开测试能唯一恢复足够多兼容的定位子值。摘要还补充说“尚未恢复任何 Classic McEliece 目标密钥”（Saarinen, 2026）。
>
> Weis 此后把 Ghoshal 等人备注中归功于他的优化作为一篇论文发布，于 9 月 11 日收到，并于 2026 年 9 月 18 日和 25 日修订（Weis, 2026a）。它扩展了 Ghoshal 等人的密钥恢复，使区分器线性代数的一次运行就产出整个秘密支撑集。它把该运行对 mceliece348864 定价为 $2^{94.3}$ 次比特运算，对其余四个集合为 $2^{99.3}$ 到 $2^{102.4}$，外加零点几比特（Weis, 2026a, 表 4）。该模型是 Ghoshal 等人的模型，不计算内存开销，且约四分之三的运算要从一个 $2^{48}$ 到 $2^{52}$ 位的向量中取一个比特。按 Classic McEliece 安全指南的方式计入内存开销，则为 $2^{110}$ 到 $2^{128}$，论文称这使每个集合都“低于 ISD，也低于所声称的水平，但差距更小”（Weis, 2026a）。
>
> 它的若干组成部分是启发式的，每一个都作为假设陈述并在小密钥上检验，论文称其中没有任何一项接近可行。其演示在每次约 700 核时的两次稀疏核计算中，恢复了一个无人解出的 TII 挑战实例 253（一个 $(n, t) = (214, 9)$ 的玩具码）的秘密密钥（Weis, 2026a, 第 7 节）。
>
> Saarinen 的开销评估并不声称在诸路线中是最优的。其第 6 节把 Weis 第一版的数字与自己的并列成表，并指出单次运行的估计依赖于在 Classic McEliece 规模上尚未检验的假设（Saarinen, 2026）。截至 9 月 29 日，尚未出现任何标注为团队声明的进一步声明，无论是在其 8 月 21 日声明的 pqc-forum 帖子中，还是在团队的 NIST 网页上（Classic McEliece Team, 2026b）。提交文档作者之一 Bernstein 以个人身份于 9 月 26 日发帖称，Weis 的论文没有解释它如何同时达到 $2^{94}$ 次比特运算和 $2^{48}$ 位内存。同一则消息论证说，这些算法的瓶颈是通信而非比特运算（Bernstein, 2026）。在使用这些数字做参数决策之前，请核对每篇论文的当前版本以及团队的任何回应。

> **注意——更新，2026 年 10 月**
>
> 自 9 月的说明以来，德国联邦信息安全局（BSI）已建议不要在新应用中使用 Classic McEliece，而 Weis 已撤回该说明所报告的资源组合。两个来源均于 2026 年 10 月 11 日阅读。
>
> BSI 的说明日期为 2026 年 9 月 29 日，于 10 月 1 日发布。它说 Classic McEliece“目前不应再用于新开发或规划新的密码应用”。对于密钥协商，BSI 依照其技术指南 TR-02102-1，建议使用基于格的 FrodoKEM 或 ML-KEM，或在 HQC（第 21 章）标准发布后使用 HQC。BSI 建议将每个后量子方案与另一个方案组合使用。TR-02102-1 仅建议将 Classic McEliece 与经典方案以混合方式使用，并构建为两者都必须被攻破。因此目前这种混合仍至少提供经典方案的安全性（German Federal Office for Information Security, 2026, 第 1 和 2 页）。
>
> TR-02102-1 的下一版本预计于 2027 年初发布，将修订对 Classic McEliece 的建议（German Federal Office for Information Security, 2026, 第 1 页）。BSI 认为，迄今为止的结果“并不能对 TR-02102-1 所推荐的参数集实现实际攻击”，但它注意到过去几个月间“结构攻击取得了显著进展”（German Federal Office for Information Security, 2026, 第 3 页）。
>
> Weis 的版本 0.5 于 2026 年 10 月 6 日发布，撤回了版本 0.1 到 0.3（即 9 月 11 日、18 日和 25 日的版本）所做的一项陈述。它们曾说，一次运行若在每个乘积中重新计算其大矩阵而非存储它，只需 $2^{47.8}$ 到 $2^{52.1}$ 位，且较小的内存不产生额外运算开销。在 9 月的说明中，正是这一陈述把 $2^{94.3}$ 次比特运算与一个 $2^{48}$ 到 $2^{52}$ 位的向量配对，即 Bernstein 所质疑的那种组合。9 月计入内存开销后为 $2^{110}$ 到 $2^{128}$ 的数字“同时使用了这两个数”，因此也随之失效。按照 Ghoshal 等人的公式计价（正如 9 月的运算计数那样），Weis 的运行需要 $2^{94}$ 到 $2^{102}$ 次运算，并存储 $2^{57}$ 到 $2^{62}$ 位（Weis, 2026b, 附录 H）。
>
> 版本 0.5 改为计算其自身的一次计算，使用不同的求解器：一个固定的电路，包含 $2^{92.3}$ 到 $2^{101.3}$ 个门，内存为 $2^{49.7}$ 到 $2^{53.6}$ 位。对 $M$ 位内存乘以 $M^{1/3}$ 或 $M^{1/2}$ 的计费（即 Classic McEliece 安全指南背后的计费方式）后，得到 $2^{108.9}$ 到 $2^{128.1}$。该范围与 9 月的接近，但其中的每个数字现在都归属于这一次计算（Weis, 2026b, 表 4 和表 5）。
>
> 其表 5 为该运行给出的每个数字都低于每个集合所声称类别的 NIST 参考水平，也低于针对单一目标的经典 ISD。针对多条密文的 ISD，以及将 Grover 算法应用于 ISD，会缩小这一差距。与按量子门计数的 Grover 计数相比，一旦按平方根计入内存开销，mceliece348864 的运行要多花 6 到 16 位（Weis, 2026b, §6 和表 5）。论文表示，这些都不接近可行。其开销建立在四个在小密钥上检验过的启发式假设之上，其中之一是求解器会终止并返回核向量（Weis, 2026b）。

**作为最佳通用攻击的 ISD。** 第 19 章涵盖了从 Prange（1962）到 May-Ozerov（2015）的 ISD 时间线。第 19 章的有界距离区间是随机二元码的半距离译码，每个指数是在所有码率上的最坏情况，落在码率 $0.45$ 到 $0.47$ 附近。在那里，BJMM 达到 $\approx 0.0494n$ 时间与 $\approx 0.0286n$ 内存，May-Ozerov 借助指数级最近邻列表把时间降至 $\approx 0.0473n$，这是 2015 年比较中最小的半距离指数，且正如第 19 章所记录的，仍是 Classic McEliece 提交文档所引用的数字（Becker et al., 2012; May &amp; Ozerov, 2015）。具体方案仍依据有限 $n$ 开销模型来确定参数，而不是依据这个渐近指数。对 NIST Classic McEliece 参数：

```python
from math import comb, log2


def prange_exponent(n, k, w):
    return log2(comb(n, w)) - log2(comb(n - k, w))


print(f"toy (n=16, k=8, t=2):  2^{prange_exponent(16, 8, 2):.1f}")
print(f"mceliece348864:        2^{prange_exponent(3488, 2720, 64):.1f}")
print(f"brute-force C(16,2) = {comb(16, 2)}")
# ==> toy (n=16, k=8, t=2):  2^2.1
# ==> mceliece348864:        2^142.8
# ==> brute-force C(16,2) = 120
```

玩具参数给出 $2^{2.1} \approx 4.3$ 次期望 Prange 迭代（对比暴力搜索的 $\binom{16}{2} = 120$），mceliece348864 给出 $2^{142.8}$。这些是迭代次数，不是运算次数。每次迭代都要付出一次 Gaussian 消元的代价，在这些维数下大约又相当于 $2^{31}$ 次比特运算，这正是提交文档自己的表格把完整 Prange 定价为 $2^{173.4}$ 的原因。

那张表是 Esser-Bellini 估计器对每个选定参数集的输出，基于关于内存访问开销的三种不同假设（Albrecht et al., 2022, 安全审查者指南第 3.5 节）。其中针对 mceliece348864 的四列如下：

| 内存模型 | Prange | Stern | BJMM | May-Ozerov |
| --- | --- | --- | --- | --- |
| 自由访问 | $2^{173.4}$ | $2^{151.4}$ | $2^{141.9}$ | $2^{140.8}$ |
| 立方根开销 | $2^{176.7}$ | $2^{159.3}$ | $2^{159.1}$ | $2^{156.4}$ |
| 平方根开销 | $2^{178.3}$ | $2^{162.8}$ | $2^{162.2}$ | $2^{158.6}$ |

沿第一行向下读，现代算法看起来具有决定性，比 Prange 换来 32.6 位。沿第三行向下读，同样的算法只换来 19.7 位，而 May-Ozerov 相对 Stern 的优势从 10.6 位缩小到 4.2 位。大部分所宣传的加速都是一种自由内存模型拒绝计入的费用。

关于最后一列有一点需要注意，而这恰恰使论点更尖锐而非缓和。该估计器并没有运行 May-Ozerov 的最近邻搜索。Esser 与 Bellini 由于该例程“继承了限制其实用性的巨大多项式开销”而将其搁置，改用更简单的替代方法来为 May-Ozerov ISD 结构定价（Esser &amp; Bellini, 2022）。2025 年的一项分析对被搁置的部分给出了界定。它为原始例程的开销设了下界，与更简单例程开销的上界作比较（Bouillaguet et al., 2025）。对于码率为 $1/2$ 的随机码，原始例程只有在长度超过 $n = 533{,}500$ 时才能胜出；对于 McEliece 中那样的二元 Goppa 码（取码率 $0.8$ 和相对距离 $0.03$），只有在超过 $n = 1{,}874{,}400$ 时才能胜出。在第二种长度下，译码本身的开销就超过 $2^{63{,}000}$ 次运算。$0.0473n$ 这个指数是真实的，而且它是渐近的。在 $n = 3{,}488$ 时，上表的这一列为一种结构定价，而非为该指数定价。

整张表中最便宜的条目 $2^{140.8}$，低于 NIST 对暴力 AES-128 密钥搜索的 $2^{143}$ 估计。指南正面应对这一点，而不是把它四舍五入掉。其估计器把对整个向量的一次运算记为一次运算，所以 $2^{140.8}$ 已经相当于超过 $2^{143}$ 次比特运算，而它所定价的攻击需要 $2^{86.6}$ 的内存。正是对这一内存计费，才使指南对 mceliece348864 定价的每一种攻击都高于 AES-128 密钥搜索，而这正是提交文档将该集合归入类别 1 的所述依据。

**NIST Classic McEliece 参数集。** Classic McEliece 是 NIST 第四轮 KEM 候选之一（Albrecht et al., 2022）。2025 年 3 月，NIST 选择 HQC 作为与已定稿的 ML-KEM（FIPS 203）一并标准化的基于编码的 KEM（National Institute of Standards and Technology, 2025b）。第四轮状态报告指出，Classic McEliece“作为当前 NIST PQC 标准化流程的一部分，已不再被考虑纳入标准化”（National Institute of Standards and Technology, 2025a）。

NIST 补充说，一旦当时仍在进行的 Classic McEliece 的 ISO 标准化完成，它可能会考虑基于该 ISO 标准制定一项标准（National Institute of Standards and Technology, 2025a）。该流程此后已经结束：2026 年 6 月发布的 ISO/IEC 18033-2:2006/Amd 2 把 Classic McEliece、FrodoKEM 和 ML-KEM 加入非对称密码标准（ISO/IEC JTC 1/SC 27, 2026）。它没有纳入本章使用的 mceliece348864：Classic McEliece 网站列出该标准包含的参数集为 mceliece460896、mceliece6688128、mceliece6960119 和 mceliece8192128，每个还有其 f、pc 和 pcf 形式（Classic McEliece, 2026）。Classic McEliece 团队于 2023 年 4 月为 ISO 准备的、并由 Josefsson 的 Internet-Draft 转录的草案只有后三个（Josefsson, 2026）。NIST 没有发布自己的 Classic McEliece 标准。五个提交参数集如下：

| 名称 | $n$ | $k$ | $t$ | $m$ | 公钥（字节） | 声称类别 |
| --- | --- | --- | --- | --- | --- | --- |
| mceliece348864 | 3,488 | 2,720 | 64 | 12 | 261,120 | 1 |
| mceliece460896 | 4,608 | 3,360 | 96 | 13 | 524,160 | 3 |
| mceliece6688128 | 6,688 | 5,024 | 128 | 13 | 1,044,992 | 5 |
| mceliece6960119 | 6,960 | 5,413 | 119 | 13 | 1,047,319 | 5 |
| mceliece8192128 | 8,192 | 6,528 | 128 | 13 | 1,357,824 | 5 |

最后一列是提交文档为每个集合声称的类别。它“依据对内存现实开销的计数”来分配这些类别，并说在自由内存访问下，分配将改为 1、2、4、4 和 5（Albrecht et al., 2022, 安全审查者指南第 3.5 节）。NIST 2025 年 3 月的报告在脚注中补充了一条告诫。它说，对信息集译码开销的独立估计“长期以来一直表明”，mceliece460896 和 mceliece460896f 这些“声称达到类别 3 安全性”的集合“未达到其安全目标”。“不过，NIST 仍相信这些参数集至少满足类别 2 安全性的标准”（National Institute of Standards and Technology, 2025a, 第 16 页）。

**为什么密钥如此之大。** Classic McEliece 发布 $T$，即校验矩阵经行化简为系统形式 $(I_{mt} \mid T)$ 后的非单位块，这使其成为 $\mathrm{GF}(2)$ 上的一个 $mt \times k$ 矩阵（Albrecht et al., 2022, 密码系统规范第 4.2 节）。它逐行存储，每行填充为整字节数，因此大小为 $mt \lceil k/8 \rceil$（Albrecht et al., 2022, 密码系统规范第 6.2 节）。对 mceliece348864，这是 $768 \times 340 = 261{,}120$ 字节（255 KiB），填充不产生任何开销，因为 $k = 2{,}720$ 已经是 8 的倍数。对 mceliece6960119，它确实有开销：$k = 5{,}413$ 向上取整为每行 677 字节，因此密钥为 $1{,}547 \times 677 = 1{,}047{,}319$ 字节，每行浪费三个比特。

该矩阵没有可用于压缩的公开结构。它拥有的结构是隐藏的 Goppa 码，而用这些术语给出的描述就是私钥。

密文则相反。Classic McEliece 使用 Niederreiter 对偶形式（练习 4），其中密文仅是 $mt$ 位的伴随式。对 mceliece348864，即 $mt = 12 \times 64 = 768$ 位 $= 96$ 字节，而原始 McEliece 密文需要 $n/8 = 436$ 字节。第四轮 Classic McEliece 不向其追加任何内容：封装只发送伴随式，并导出会话密钥为 $H(1, e, C)$，解封装则回退到隐式拒绝，而不检查明文确认哈希（Albrecht et al., 2022, 密码系统规范第 5.5 和 5.6 节）。早期的一个变体确实追加了 32 字节的确认哈希，这就是有时仍被引用的 128 字节数字的来源。

**量子攻击。** Grover 算法对 ISD 的暴力搜索部分提供二次加速，指南用一句话陈述了其后果：已知量子攻击把渐近底数替换为其平方根（Albrecht et al., 2022, 安全审查者指南第 3.4 节）。第 19 章进行了算术推导。在码率 $1/2$ 和完整的 Gilbert-Varshamov 距离下，经典 Prange 指数为 $\approx 0.1199n$，取半后变为 $\approx 0.0599n$。此设定下通常引用的 $0.1207n$ 并非码率 $1/2$ 的值：它是同一指数在所有码率上的最大值，在码率 $0.454$ 附近取得。区间比数字更重要，因为同一节排除了该区间适用于本方案的可能。其 $\Theta(n)$ 错误重量“并不出现在 McEliece 系统中”，而 Classic McEliece 定价 $t \in o(n)$，给出的是 $2^{\Theta(n/\log_2 n)}$。

这些参数集在其所述攻击开销模型下瞄准提交文档所声称的 NIST 类别（Albrecht et al., 2022, 安全审查者指南第 3.5 节）。通用的量子 ISD 估计针对一个攻击族；它们并不能决定整体评估。

**没有可比的结构性攻破。** 第 19 章涵盖了 1962 年至 2015 年间所有基于编码的候选方案的 ISD 指数记录（Becker et al., 2012; May &amp; Ozerov, 2015; Prange, 1962）。SIDH 于 2011 年提出，2022 年被 Castryck 和 Decru 攻破，其攻击利用了 SIDH 所发布的挠点像，而非同源图本身（Castryck &amp; Decru, 2023）（第 22 章涵盖此内容）。McEliece 没有可比的结构性攻破，因为在其提交参数集上尚无已知的实际攻击。

然而，长久存在并不能表明安全裕度没有改变。NIST 2025 年 3 月的报告记录了第四轮期间在密钥恢复以及把 Goppa 码与随机码区分开来的技术方面取得的“显著进展”。NIST 写道，这些技术“仍远未对提交参数集的安全性产生具体影响”，但它们“在某种程度上削弱了这样一种论点：Classic McEliece 的长期安全性由其长期的密码分析历史所保证”（National Institute of Standards and Technology, 2025a, 第 15 页）。其总体评估写道：“NIST 仍对 Classic McEliece 的安全性抱有信心，尽管近期密码分析的进展在某种程度上削弱了将其视为特别保守选择的理由”（National Institute of Standards and Technology, 2025a, 第 16 页）。上文报告的 2026 年结构性结果要求对提交的参数重新评估。

## <a id="tradeoffs-keys-ciphertexts-and-assumptions"></a>取舍：密钥、密文与假设

| 属性 | Classic McEliece（348864） | HQC-1（原 HQC-128） | ML-KEM-512 |
| --- | --- | --- | --- |
| 公钥 | 261,120 B | 2,241 B | 800 B |
| 密文 | 96 B | 4,433 B | 768 B |
| 假设 | Goppa 码 SDP（+ 结构抗性） | QCSD（判定性变体） | Module-LWE |
| NIST 状态 | 未入选 | 已入选（2025 年 3 月） | 标准（FIPS 203） |

这里的 HQC 规模遵循最新的 HQC 规范（HQC-1）。较早的 NIST 轮次和实现参考文献把该参数集称为 HQC-128。状态行仅给出 NIST 的决定。ISO 于 2026 年 6 月发布 Classic McEliece（其中未包含 mceliece348864），以及 BSI 于 2026 年 9 月的建议，是各自独立的记录，密码分析一节分别给出了它们。McEliece 的公钥远大于其他方案（255 KiB，对比 HQC 的 2,241 B、ML-KEM 的 800 B），但密文最小（96 B）。ML-KEM 在 NIST 1 级下公钥最小（800 B）。

密钥和密文大小属于性能属性，而密钥大小是实际的瓶颈，因为密钥交换需要传输公钥。对于公钥只传输一次并存储的应用（证书基础设施），255 KiB 是可控的。对于按会话协商密钥的协议（受限硬件上的 TLS 握手），这一密钥大小则不可行。是否要部署 Classic McEliece 完全是另一个问题：BSI 此后已建议不要在新应用中使用它，正如密码分析一节中 2026 年 10 月的更新所报告的那样。

第 21 章构建 HQC，这个基于编码的替代方案以对 Goppa 派生密钥的译码单向性，换取一个判定性准循环假设和远小得多的密钥。它的码不隐藏任何陷门（National Institute of Standards and Technology, 2025a, 第 10 页），因此本章所报告的结构性结果不影响它（German Federal Office for Information Security, 2026, 第 2 页）。HQC 暴露出来的反而是其准循环结构，它加速了通用译码，加速的倍数由参数付出代价，第 21 章的密码分析一节对此进行了考察。

## <a id="exercises"></a>练习

**练习 1. 全部 16 条消息。** 使用预热参数（$\mathrm{GF}(8)$、$t = 1$、$n = 7$、$k = 4$）和一个固定的密钥种子，加密并解密全部 16 条可能的 4 位消息。验证每次往返都成功。

**练习 2. ISD 迭代次数与暴力搜索。** 对玩具 $\mathrm{GF}(16)$ 参数（$n = 16$、$k = 8$、$t = 2$），计算期望的 Prange ISD 迭代次数 $\binom{n}{w} / \binom{n-k}{w}$。将其与暴力搜索所枚举的 $\binom{16}{2} = 120$ 个重量 2 向量作比较。然后解释为什么仅凭这一迭代次数会高估 Prange 的优势：一次 Prange 迭代要付出一次 Gaussian 消元的代价，而一次暴力搜索试验只是一次伴随式检查。估计每次迭代的开销，并讨论它如何改变这一比较。

**练习 3. 密钥大小算术。** Classic McEliece 使用系统形式的公钥：校验矩阵在系统形式下的非单位块 $T$，它有 $n - k$ 行、$k$ 列。对 mceliece348864（$n = 3{,}488$、$k = 2{,}720$），以字节为单位计算公钥大小。计算公钥大小与原始 McEliece 密文大小（$n$ 位）之比。用一句话解释为什么密钥大小、而非密文带宽才是实际瓶颈。

**练习 4. Niederreiter 对偶。** 在 Niederreiter 变体中（Niederreiter, 1986），公钥是伪装的校验矩阵 $H_{\text{pub}} = M \cdot H \cdot P$，消息被编码为重量 $t$ 的错误向量 $e$。密文是伴随式 $s = H_{\text{pub}} \cdot e^T$。解密先反转 $P$，再反转 $M$，并使用 Patterson 算法从伴随式恢复 $e$。为玩具 $\mathrm{GF}(16)$ 参数实现 Niederreiter 变体，并验证对全部 $\binom{16}{2} = 120$ 个重量 2 错误图样，伴随式都唯一确定 $e$。

这些练习的完整解答和编者注在[附录 D 第 20 章](../appendix-d-solutions/ch20)。另有一条独立轨道，用于重建而非阅读：`exercises/ch20-mceliece` 包把本章讲授的每个函数都替换成了存根。运行 `PQC_IMPL=exercises pytest tests/ch20`，将你的版本与证明参考实现的那个测试套件对照评分。

## <a id="references"></a>参考文献

- <a id="bib-classicmceliecenist"></a>Albrecht, M. R., Bernstein, D. J., Chou, T., Cid, C., Gilcher, J., Lange, T., Maram, V., von Maurich, I., Misoczki, R., Niederhagen, R., Paterson, K. G., Persichetti, E., Peters, C., Schwabe, P., Sendrier, N., Szefer, J., Tjhai, C. J., Tomlinson, M., &amp; Wang, W. (2022). *Classic McEliece: conservative code-based cryptography*. NIST Post-Quantum Cryptography Round 4 submission. [https://classic.mceliece.org/nist.html](https://classic.mceliece.org/nist.html)
- <a id="bib-beckerjouxmaymeurer2012"></a>Becker, A., Joux, A., May, A., &amp; Meurer, A. (2012). Decoding Random Binary Linear Codes in 2<sup>n/20</sup>: How 1+1=0 Improves Information Set Decoding. *Advances in Cryptology – EUROCRYPT 2012*, *7237*, 520–536. [https://doi.org/10.1007/978-3-642-29011-4\_31](https://doi.org/10.1007/978-3-642-29011-4_31)
- <a id="bib-berlekampmceliecevantilborg1978"></a>Berlekamp, E. R., McEliece, R. J., &amp; van Tilborg, H. C. A. (1978). On the inherent intractability of certain coding problems. *IEEE Transactions on Information Theory*, *24*(3), 384–386. [https://doi.org/10.1109/TIT.1978.1055873](https://doi.org/10.1109/TIT.1978.1055873)
- <a id="bib-bernstein2026mcelieceforum"></a>Bernstein, D. J. (2026). *Re: Quasipolynomial attack on Classic McEliece*. NIST pqc-forum, 26 September 2026. [https://groups.google.com/a/list.nist.gov/g/pqc-forum/c/2kfyUnLObWQ/m/aullZkWKBAAJ](https://groups.google.com/a/list.nist.gov/g/pqc-forum/c/2kfyUnLObWQ/m/aullZkWKBAAJ)
- <a id="bib-bouillaguetdelaplacehamdad2025"></a>Bouillaguet, C., Delaplace, C., &amp; Hamdad, M. (2025). The May-Ozerov Algorithm for Syndrome Decoding is “Galactic.” *IACR Communications in Cryptology*, *2*(1). [https://doi.org/10.62056/akjbksuc2](https://doi.org/10.62056/akjbksuc2)
- <a id="bib-briaudlemoinerandriambololonatillich2026"></a>Briaud, P., Lemoine, A., Randriambololona, H., &amp; Tillich, J.-P. (2026). *A Heuristic Subexponential Attack on the McEliece Cryptosystem*. IACR Cryptology ePrint Archive, Paper 2026/1232. [https://eprint.iacr.org/2026/1232](https://eprint.iacr.org/2026/1232)
- <a id="bib-castryckdecru2023"></a>Castryck, W., &amp; Decru, T. (2023). An efficient key recovery attack on SIDH. *Advances in Cryptology – EUROCRYPT 2023, Part V*, *14008*, 423–447. [https://doi.org/10.1007/978-3-031-30589-4\_15](https://doi.org/10.1007/978-3-031-30589-4_15)
- <a id="bib-classicmcelieceiso2026"></a>Classic McEliece. (2026). *Classic McEliece: ISO*. Classic McEliece website, version 2026.06.15 of the “ISO” web page. [https://classic.mceliece.org/iso.html](https://classic.mceliece.org/iso.html)
- <a id="bib-classicmceliecesyzygyresponse2025"></a>Classic McEliece Team. (2025). *Notes on a recent claim that a mceliece348864 distinguisher uses only 2<sup>5</sup><sup>2</sup><sup>9</sup> operations*. Classic McEliece team report, 17 April 2025. [https://classic.mceliece.org/mceliece-529-20250417.pdf](https://classic.mceliece.org/mceliece-529-20250417.pdf)
- <a id="bib-classicmceliecesubexpresponse2026"></a>Classic McEliece Team. (2026a). *Notes on recent speculation that a mceliece348864 key-recovery attack uses only 2<sup>6</sup><sup>1</sup><sup>0</sup> operations*. Classic McEliece team report, 23 June 2026. [https://classic.mceliece.org/mceliece-610-20260623.pdf](https://classic.mceliece.org/mceliece-610-20260623.pdf)
- <a id="bib-classicmcelieceholdoutstatement2026"></a>Classic McEliece Team. (2026b). *Statement on eprint 2026/1630, posted by D. J. Bernstein to the NIST pqc-forum*. NIST pqc-forum, thread “Re: Quasipolynomial attack on Classic McEliece”, 21 August 2026. [https://groups.google.com/a/list.nist.gov/g/pqc-forum/c/2kfyUnLObWQ](https://groups.google.com/a/list.nist.gov/g/pqc-forum/c/2kfyUnLObWQ)
- <a id="bib-esserbellini2022"></a>Esser, A., &amp; Bellini, E. (2022). Syndrome Decoding Estimator. *Public-Key Cryptography – PKC 2022*, *13177*, 112–141. [https://doi.org/10.1007/978-3-030-97121-2\_5](https://doi.org/10.1007/978-3-030-97121-2_5)
- <a id="bib-faugeregauthierotmaniperrettillich2013"></a>Faugère, J.-C., Gauthier-Umaña, V., Otmani, A., Perret, L., &amp; Tillich, J.-P. (2013). A Distinguisher for High-Rate McEliece Cryptosystems. *IEEE Transactions on Information Theory*, *59*(10), 6830–6844. [https://doi.org/10.1109/TIT.2013.2272036](https://doi.org/10.1109/TIT.2013.2272036)
- <a id="bib-bsi2026classicmceliece"></a>German Federal Office for Information Security. (2026). *Notes on Recent Developments Concerning Classic McEliece*. Bundesamt für Sicherheit in der Informationstechnik (BSI), dated 29 September 2026, published 1 October 2026. [https://www.bsi.bund.de/SharedDocs/Downloads/EN/BSI/Crypto/Notes\_Classic\_McEliece.pdf?\_\_blob=publicationFile&amp;v=2](https://www.bsi.bund.de/SharedDocs/Downloads/EN/BSI/Crypto/Notes_Classic_McEliece.pdf?__blob=publicationFile&v=2)
- <a id="bib-ghoshalishaijainsun2026"></a>Ghoshal, A., Ishai, Y., Jain, A., &amp; Sun, N. (2026). *Quasipolynomial Cryptanalysis of the McEliece Cryptosystem (or: PIR Meets McEliece)*. IACR Cryptology ePrint Archive, Paper 2026/1630. [https://eprint.iacr.org/2026/1630](https://eprint.iacr.org/2026/1630)
- <a id="bib-iso18033_2_amd2_2026"></a>ISO/IEC JTC 1/SC 27. (2026). *Information technology — Security techniques — Encryption algorithms — Part 2: Asymmetric ciphers — Amendment 2*. ISO/IEC 18033-2:2006/Amd 2:2026. [https://www.iso.org/standard/86890.html](https://www.iso.org/standard/86890.html)
- <a id="bib-josefssonmceliece2026"></a>Josefsson, S. (2026). *Classic McEliece*. IETF Internet-Draft draft-josefsson-mceliece-05. [https://datatracker.ietf.org/doc/draft-josefsson-mceliece/](https://datatracker.ietf.org/doc/draft-josefsson-mceliece/)
- <a id="bib-mayozerov2015"></a>May, A., &amp; Ozerov, I. (2015). On Computing Nearest Neighbors with Applications to Decoding of Binary Linear Codes. *Advances in Cryptology – EUROCRYPT 2015*, *9056*, 203–228. [https://doi.org/10.1007/978-3-662-46800-5\_9](https://doi.org/10.1007/978-3-662-46800-5_9)
- <a id="bib-mceliece1978"></a>McEliece, R. J. (1978). A public-key cryptosystem based on algebraic coding theory. *DSN Progress Report*, *42–44*, 114–116. [https://ipnpr.jpl.nasa.gov/progress\_report2/42-44/44N.PDF](https://ipnpr.jpl.nasa.gov/progress_report2/42-44/44N.PDF)
- <a id="bib-nist_pqc_criteria"></a>National Institute of Standards and Technology. (2016). *Submission Requirements and Evaluation Criteria for the Post-Quantum Cryptography Standardization Process*. Call for Proposals, Section 4.A.5 (Security Strength Categories). [https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf](https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf)
- <a id="bib-nist_ir_8545"></a>National Institute of Standards and Technology. (2025a). *Status Report on the Fourth Round of the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8545). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8545](https://doi.org/10.6028/NIST.IR.8545)
- <a id="bib-nist_hqc_selection_2025"></a>National Institute of Standards and Technology. (2025b). *NIST Selects HQC as Fifth Algorithm for Post-Quantum Encryption*. NIST news release. [https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption](https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption)
- <a id="bib-niederreiter1986"></a>Niederreiter, H. (1986). Knapsack-type cryptosystems and algebraic coding theory. *Problems of Control and Information Theory*, *15*(2), 159–166. [https://cir.nii.ac.jp/crid/1571980076566605568?lang=en](https://cir.nii.ac.jp/crid/1571980076566605568?lang=en)
- <a id="bib-patterson1975"></a>Patterson, N. J. (1975). The algebraic decoding of Goppa codes. *IEEE Transactions on Information Theory*, *21*(2), 203–207. [https://doi.org/10.1109/TIT.1975.1055350](https://doi.org/10.1109/TIT.1975.1055350)
- <a id="bib-prange1962"></a>Prange, E. (1962). The use of information sets in decoding cyclic codes. *IRE Transactions on Information Theory*, *8*(5), S5–S9. [https://doi.org/10.1109/TIT.1962.1057777](https://doi.org/10.1109/TIT.1962.1057777)
- <a id="bib-randriambololona2025syzygy"></a>Randriambololona, H. (2025). *The syzygy distinguisher*. IACR Cryptology ePrint Archive, Paper 2024/1193, revised 16 October 2025. [https://eprint.iacr.org/2024/1193](https://eprint.iacr.org/2024/1193)
- <a id="bib-saarinen2026holdout"></a>Saarinen, M.-J. O. (2026). *Bit Operation Cost of “Holdout” Key-Recovery Attacks Against Classic McEliece*. IACR Cryptology ePrint Archive, Paper 2026/1786. [https://eprint.iacr.org/2026/1786](https://eprint.iacr.org/2026/1786)
- <a id="bib-weis2026"></a>Weis, S. A. (2026a). *Improving GIJS Key Recovery for Classic McEliece*. IACR Cryptology ePrint Archive, Paper 2026/1984. [https://eprint.iacr.org/2026/1984](https://eprint.iacr.org/2026/1984)
- <a id="bib-weis2026v05"></a>Weis, S. A. (2026b). *Improving GIJS Key Recovery for Classic McEliece*. IACR Cryptology ePrint Archive, Paper 2026/1984, version 0.5. [https://eprint.iacr.org/2026/1984](https://eprint.iacr.org/2026/1984)

---

**← 上一页：** [第 19 章：面向密码学家的编码理论](ch19-coding-theory-for-cryptographers) ｜ **下一页：** [第 21 章：HQC，一个教学用实现](ch21-hqc-from-scratch) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
