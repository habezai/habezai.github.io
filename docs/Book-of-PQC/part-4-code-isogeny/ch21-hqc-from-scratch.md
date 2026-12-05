---
title: Chapter-21-HQC-A-Teaching-Implementation
parent: Part-4-Code-Based-and-Isogeny-Based-Cryptography
---

# <a id="_top"></a>第 21 章：HQC，一个教学用实现

[首页](../index) › [第四部分：基于编码与基于同源的密码学](index) › 第 21 章：HQC，一个教学用实现

## 本页目录

- [玩具 HQC 往返](#a-toy-hqc-round-trip)
- [环、稀疏向量与噪声预算](#ring-sparse-vectors-and-noise-budget)
  - [多项式环 GF(2)&#91;x&#93;/(xn−1)](#the-polynomial-ring-gf2xxn1textgf2xxn---1gf2xxn1)
  - [稀疏向量采样](#sparse-vector-sampling)
  - [重复码](#repetition-code)
  - [噪声预算](#noise-budget)
- [用 Python 构建 HQC](#building-hqc-in-python)
  - [GF(2)&#91;x&#93;/(xn−1) 中的多项式运算](#polynomial-arithmetic-in-gf2xxn1textgf2xxn---1gf2xxn1)
  - [稀疏向量采样](#sparse-vector-sampling-1)
  - [重复码](#repetition-code-1)
  - [HQC 密钥生成](#hqc-key-generation)
  - [HQC 加密](#hqc-encryption)
  - [HQC 解密与噪声消除](#hqc-decryption-and-noise-cancellation)
  - [多种子往返](#multi-seed-round-trip)
  - [Fujisaki-Okamoto 封装](#the-fujisaki-okamoto-wrapper)
  - [与参考 KAT 的一致性](#reference-kat-compliance)
- [密码分析与已知攻击](#cryptanalysis-and-known-attacks)
  - [准循环伴随式译码问题](#the-quasi-cyclic-syndrome-decoding-problem)
  - [针对 HQC 的 ISD](#isd-against-hqc)
  - [结构攻击](#structural-attacks)
  - [解密失败率](#decryption-failure-rate)
  - [NIST 参数集](#nist-parameter-sets)
- [权衡：McEliece、HQC 与 ML-KEM](#tradeoffs-mceliece-hqc-and-ml-kem)
- [练习](#exercises)
- [参考文献](#references)

Classic McEliece（第 20 章）源于 McEliece 1978 年的二元 Goppa 密码系统（McEliece, 1978），此后在合适的参数下，还没有实际攻击攻破过这一谱系。第 20 章的密码分析一节以其截至 2026 年 10 月的论述和带有日期的注释，报告了 2026 年的结构分析，这些分析要求对提交的参数重新评估。Classic McEliece 的公钥极其庞大：对于声称达到 NIST 安全级别 1 的 mceliece348864 参数集，公钥为 261,120 字节（Albrecht et al., 2022）。该密钥是校验矩阵约化为系统形式后的非单位块，没有任何可将其压缩的公开结构（第 20 章）。对带宽受限的协议而言——比如嵌入式硬件上的 TLS 握手——每次会话都传输该矩阵并不现实。

HQC（Hamming Quasi-Cyclic）是一种基于编码的 KEM，其公钥是 $\text{GF}(2)[x]/(x^n - 1)$ 中的两个多项式（Gaborit et al., 2026）。在 NIST 级别 1，HQC-1 的公钥为 2,241 字节，约为 mceliece348864 的 1/116。这种紧凑性来自将 HQC 自身的码限制为双循环准循环结构：其庞大的二元校验矩阵由少量长度为 $n$ 的环元素生成，而非稠密存储。这 2,241 字节是参考编码，比两个多项式本身还小：一个 2,209 字节的环元素，加上一个 32 字节的种子，后者用于重新生成第二个均匀环元素（Gaborit et al., 2026, sec. 4.2）。第 19 章介绍了循环多项式乘法；本章用它构建一个完整的密码系统。

这两个方案基于不同的假设，暴露不同的攻击面。Classic McEliece 直接在其 Goppa 导出的公钥上陈述假设：恢复权重为 $t$ 的错误是困难的，即 Goppa 码 SDP 并把结构抗性一并计入（第 20 章）。它并未将这一点经由“密钥与随机矩阵不可区分”的论断来论述。文献使用该推论来推动对区分器的研究，而提交文档拒绝依赖它（Albrecht et al., 2022，安全评审指南第 3.1 节；Classic McEliece Team, 2026）。攻击者可以通用地译码，或利用隐藏的 Goppa 结构，而 2026 年的分析走的是第二条路。

HQC 在其码中不隐藏任何陷门：它所译码的纠错码是公开的（National Institute of Standards and Technology, 2025a, p. 10），其秘密密钥是一对稀疏向量。攻击者没有隐藏的码可以去恢复，而德国联邦信息安全局（BSI）在 2026 年 9 月指出，关于 Goppa 码的结构性结果不影响 HQC（German Federal Office for Information Security, 2026 第 2 页，德文）。

HQC 的安全性归约为一种结构化的伴随式译码变体：准循环伴随式译码问题（QCSD）。这种结构并非没有代价：它给攻击者带来可度量的加速，下文的密码分析一节会为此定价，而公布的安全级别已经将其扣除。该假设也比 Goppa 码假设更新，后者可追溯到 McEliece 1978 年的方案（McEliece, 1978）。对随机双循环码——即双块准循环情形——的译码，到 2007 年已成为一个密码学假设（Gaborit &amp; Girault, 2007 §IV-B）。HQC 的判定型准循环译码可追溯到 2016 年（Aguilar et al., 2016 定义 13）。在 HQC 的参数集上，没有任何证明或高效攻击能将 QCSD 与通用伴随式译码区分开。

## <a id="a-toy-hqc-round-trip"></a>玩具 HQC 往返

下面的代码在玩具参数下运行一次完整的 HQC 密钥生成、加密和解密。环的次数为 $n = 83$，秘密权重 $w = 3$，加密权重 $w_r = 3$，误差权重 $w_e = 3$，重复因子 $r = 17$。消息长度为 $k = \lfloor 83/17 \rfloor = 4$ 比特。

```python
import random


def poly_add(a, b):
    return [ai ^ bi for ai, bi in zip(a, b)]


def poly_mul(a, b, n):
    c = [0] * n
    for i in range(n):
        if a[i] == 0:
            continue
        for j in range(n):
            if b[j]:
                c[(i + j) % n] ^= 1
    return c


def sample_sparse(n, w, rng):
    positions = rng.sample(range(n), w)
    vec = [0] * n
    for p in positions:
        vec[p] = 1
    return vec


def support(v):
    return [i for i, x in enumerate(v) if x]


def rep_encode(message, r, n):
    codeword = []
    for bit in message:
        codeword.extend([bit] * r)
    codeword.extend([0] * (n - len(codeword)))
    return codeword


def rep_decode(received, r, n):
    k = n // r
    message = []
    for i in range(k):
        block = received[i * r : (i + 1) * r]
        ones = sum(block)
        message.append(1 if ones > r // 2 else 0)
    return message


N, W, W_R, W_E, R = 83, 3, 3, 3, 17
K = N // R  # 4


# Key generation
rng = random.Random(0)
s = [rng.randint(0, 1) for _ in range(N)]
x = sample_sparse(N, W, rng)
y = sample_sparse(N, W, rng)
h = poly_add(x, poly_mul(s, y, N))


print("x support:", support(x))
print("y support:", support(y))
print("h weight: ", sum(h))
# ==> x support: [14, 41, 78]
# ==> y support: [62, 75, 80]
# ==> h weight:  46
```

本章打印的每个 Python 代码块，在配套仓库中也各是一个独立文件，位于 `chapter-code/ch21/` 下，每个块一个文件，唯一的例外是符合参考实现的 HQC 调用形式的草图，它全是注释。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式和它们运行的环境。

秘密密钥是权重为 3 的稀疏二元向量对 $(x, y)$。公钥是 $(s, h)$，其中 $s$ 是均匀随机多项式，$h = x + s \cdot y$ 定义在 $\text{GF}(2)[x]/(x^{83} - 1)$ 中。公钥由两个长度为 83 的二元向量组成：共 166 比特。

> **注意——本章调换了规范中两个符号的名称**
>
> 玩具实现把均匀元素命名为 $s$，把派生元素命名为 $h$。HQC 规范使用相反的约定：$h$ 均匀，$s = x + h \cdot y$，加密为 $u = r_1 + h \cdot r_2$，解密为 $v - u \cdot y$。在 $\text{GF}(2)$ 上，商环是交换的，减法等于加法，因此相消效果相同。只有符号名称与参考实现不同。第 19 章的准循环一节使用规范的字母。将本章与 HQC 文档或其已知答案测试（KAT）文件对照阅读时，请记住这一调换。

```python
import random


def poly_add(a, b):
    return [ai ^ bi for ai, bi in zip(a, b)]


def poly_mul(a, b, n):
    c = [0] * n
    for i in range(n):
        if a[i] == 0:
            continue
        for j in range(n):
            if b[j]:
                c[(i + j) % n] ^= 1
    return c


def sample_sparse(n, w, rng):
    positions = rng.sample(range(n), w)
    vec = [0] * n
    for p in positions:
        vec[p] = 1
    return vec


def support(v):
    return [i for i, x in enumerate(v) if x]


def rep_encode(message, r, n):
    codeword = []
    for bit in message:
        codeword.extend([bit] * r)
    codeword.extend([0] * (n - len(codeword)))
    return codeword


def rep_decode(received, r, n):
    k = n // r
    message = []
    for i in range(k):
        block = received[i * r : (i + 1) * r]
        ones = sum(block)
        message.append(1 if ones > r // 2 else 0)
    return message


N, W, W_R, W_E, R = 83, 3, 3, 3, 17
K = N // R


# Reconstruct key from seed 0
rng = random.Random(0)
s = [rng.randint(0, 1) for _ in range(N)]
x = sample_sparse(N, W, rng)
y = sample_sparse(N, W, rng)
h = poly_add(x, poly_mul(s, y, N))


# Encryption
msg = [1, 0, 1, 1]
rng_enc = random.Random(1000)
r1 = sample_sparse(N, W_R, rng_enc)
r2 = sample_sparse(N, W_R, rng_enc)
e = sample_sparse(N, W_E, rng_enc)


u = poly_add(r1, poly_mul(r2, s, N))
codeword = rep_encode(msg, R, N)
v = poly_add(poly_add(poly_mul(r2, h, N), codeword), e)


print("r1 support:", support(r1))
print("r2 support:", support(r2))
print("e support: ", support(e))
print("u weight:", sum(u))
print("v weight:", sum(v))
# ==> r1 support: [12, 50, 54]
# ==> r2 support: [8, 45, 59]
# ==> e support:  [21, 55, 68]
# ==> u weight: 40
# ==> v weight: 42
```

加密采样三个新的稀疏向量 $(r_1, r_2, e)$ 并计算：

$$
u = r_1 + r_2 \cdot s
$$

$$
v = r_2 \cdot h + \text{encode}(m) + e
$$

密文 $(u, v)$ 由两个长度为 83 的二元向量组成。消息 $[1, 0, 1, 1]$ 在加入 $v$ 之前，通过将每个比特重复 17 次来编码。

```python
import random


def poly_add(a, b):
    return [ai ^ bi for ai, bi in zip(a, b)]


def poly_mul(a, b, n):
    c = [0] * n
    for i in range(n):
        if a[i] == 0:
            continue
        for j in range(n):
            if b[j]:
                c[(i + j) % n] ^= 1
    return c


def sample_sparse(n, w, rng):
    positions = rng.sample(range(n), w)
    vec = [0] * n
    for p in positions:
        vec[p] = 1
    return vec


def rep_encode(message, r, n):
    codeword = []
    for bit in message:
        codeword.extend([bit] * r)
    codeword.extend([0] * (n - len(codeword)))
    return codeword


def rep_decode(received, r, n):
    k = n // r
    message = []
    for i in range(k):
        block = received[i * r : (i + 1) * r]
        ones = sum(block)
        message.append(1 if ones > r // 2 else 0)
    return message


N, W, W_R, W_E, R = 83, 3, 3, 3, 17
K = N // R


# Reconstruct everything from seeds
rng = random.Random(0)
s = [rng.randint(0, 1) for _ in range(N)]
x = sample_sparse(N, W, rng)
y = sample_sparse(N, W, rng)
h = poly_add(x, poly_mul(s, y, N))


msg = [1, 0, 1, 1]
rng_enc = random.Random(1000)
r1 = sample_sparse(N, W_R, rng_enc)
r2 = sample_sparse(N, W_R, rng_enc)
e = sample_sparse(N, W_E, rng_enc)


u = poly_add(r1, poly_mul(r2, s, N))
codeword = rep_encode(msg, R, N)
v = poly_add(poly_add(poly_mul(r2, h, N), codeword), e)


# Decryption
noisy_code = poly_add(v, poly_mul(u, y, N))
noise = poly_add(noisy_code, codeword)
recovered = rep_decode(noisy_code, R, N)


print("noise weight:", sum(noise))
for bi in range(K):
    block = noise[bi * R : (bi + 1) * R]
    print(f"  block {bi}: {sum(block)} errors (capacity 8)")
print("recovered:", recovered)
print("match:", recovered == msg)
# ==> noise weight: 19
# ==>   block 0: 2 errors (capacity 8)
# ==>   block 1: 5 errors (capacity 8)
# ==>   block 2: 5 errors (capacity 8)
# ==>   block 3: 4 errors (capacity 8)
# ==> recovered: [1, 0, 1, 1]
# ==> match: True
```

解密计算 $v + u \cdot y$（在 $\text{GF}(2)$ 上，加法等于减法）。结果是 $\text{encode}(m) + \text{noise}$，其中噪声项为 $r_2 \cdot x + r_1 \cdot y + e$。噪声在 83 个位置上的权重为 19。这些比特中有 16 个落入四个 17 比特的重复块，分布不均，分别为 2、5、5 和 4，其余三个落在这些块未覆盖的 15 个填充位置。每个块至多有 5 个错误，完全在 $\lfloor(17-1)/2\rfloor = 8$ 的纠错能力之内。多数表决译码恢复出原始消息。

## <a id="ring-sparse-vectors-and-noise-budget"></a>环、稀疏向量与噪声预算

### <a id="the-polynomial-ring-gf2xxn1textgf2xxn---1gf2xxn1"></a>多项式环 $\text{GF}(2)[x]/(x^n - 1)$

第 19 章介绍了环 $\text{GF}(2)[x]/(x^n - 1)$，其中多项式具有二元系数，乘法在次数 $n$ 处回绕。两个运算定义了该环：加法是逐分量异或，乘法是循环卷积。多项式 $a(x) = \sum_{i=0}^{n-1} a_i x^i$ 存储为长度为 $n$ 的二元向量 $[a_0, a_1, \ldots, a_{n-1}]$。

HQC 选择 $n$ 为原始素数：它是素数，并且 2 是模 $n$ 的原始根。仅要求素性会给出 $\gcd(n, 2) = 1$，从而得到半单环，这使算术表现良好。原始性带来更强的性质。它迫使 $x^n - 1$ 在 $\text{GF}(2)$ 上恰好分解为两个不可约因子，即 $x - 1$ 和一个次数为 $n - 1$ 的因子，于是该环分裂为两个分量，$\text{GF}(2) \times \text{GF}(2^{n-1})$。这些是它仅有的真商：到 $\text{GF}(2)$ 的奇偶映射——其单个比特由下文困难假设中的奇偶约束来考虑——以及满尺寸的 $\text{GF}(2^{n-1})$。原始性所排除的是任何中间次数的商，即 $x^n - 1$ 除 $x - 1$ 和次数为 $n - 1$ 的那个因子之外的任何因子。规范将阻止结构攻击列为理由（Gaborit et al., 2026, sec. 2.3）。三个参数集都满足这一点，玩具的 $n = 83$ 也是如此。

环结构意味着，将两个多项式相乘并对 $x^n - 1$ 取模，等价于将循环矩阵乘以一个向量。循环结构意味着 HQC 存储两个次数小于 $n$ 的多项式，而不是一个稠密矩阵。

### <a id="sparse-vector-sampling"></a>稀疏向量采样

权重为 $w$ 的二元向量在 $n$ 个位置中恰好有 $w$ 个 1。这样的向量数量为 $\binom{n}{w}$。对于玩具参数（$n = 83$，$w = 3$），有 $\binom{83}{3} = 91{,}881$ 个可能的秘密向量。对于 HQC-1（$n = 17{,}669$，$w = 67$），一个权重为 $w$ 的向量约有 $2^{631}$ 种可能。秘密是数对 $(x, y)$，因此朴素的支持集空间约为 $(2^{631})^2 \approx 2^{1262}$（Gaborit et al., 2026）。安全性并非由这一计数论证来声称。相关的假设是准循环伴随式译码（QCSD）。该计数只表明，直接枚举稀疏支持集是遥不可及的。

### <a id="repetition-code"></a>重复码

玩具中的内部纠错码是重复码。编码将每个消息比特重复 $r$ 次。译码对每 $r$ 个接收比特组成的块应用多数表决：若超过 $r/2$ 个比特为 1，则译为 1，否则译为 0。纠错能力为每块 $\lfloor(r-1)/2\rfloor$ 个错误。当 $r = 17$ 时，该码每块最多纠正 8 个错误。

真实的 HQC 规范使用级联码，而非纯重复码：一个外层的、定义在 $\text{GF}(2^8)$ 上的缩短 Reed-Solomon 码，后接一个内层的、复制的一阶 Reed-Muller 码 $\text{RM}(1, 7) = [128, 8, 64]$（Gaborit et al., 2026, sec. 3.5）。每个 Reed-Muller 码字比特被复制（级别 1 复制 3 次，级别 3 和 5 复制 5 次），复制后的块以最大似然方式译码。得到的符号再由代数 Reed-Solomon 译码器纠正。这种级联在纠错能力与码率的权衡上远优于纯重复码。玩具仅使用重复码，因为多数表决译码没有任何前置要求。Reed-Solomon 和 Reed-Muller 译码在密码系统之前都需要各自的构建。

### <a id="noise-budget"></a>噪声预算

HQC 解密的正确性取决于噪声预算。解密计算：

$$
v + u \cdot y = r_2 \cdot h + \text{encode}(m) + e + (r_1 + r_2 \cdot s) \cdot y
$$

展开 $h = x + s \cdot y$ 并在 $\text{GF}(2)$ 上化简：

$$
v + u \cdot y = \text{encode}(m) + \underbrace{r_2 \cdot x + r_1 \cdot y + e}_{\text{noise}}
$$

噪声项有三个分量。两个是稀疏向量的乘积（$r_2 \cdot x$ 和 $r_1 \cdot y$），第三个是误差向量 $e$。每个乘积的权重至多为 $w_r \cdot w$（当所有交叉项落在不同位置时），因此总噪声权重至多为 $2 w_r w + w_e$。对于玩具（$w_r = w = w_e = 3$），最坏情况是 $2 \cdot 3 \cdot 3 + 3 = 21$。在实践中，$\text{GF}(2)$ 上的相消会降低这一数值。上面的引导示例达到了噪声权重 19。

当每个 17 比特重复块至多有 8 个错误时，解密成功。每块的期望错误数约为 $\text{noise\_weight} \cdot r / n$。当噪声权重为 19、$r/n = 17/83 \approx 0.20$ 时，每块的期望错误数约为 3.9，远低于 8 的能力上限。在这些玩具参数下，下文的多随机种子测试在 320 次确定性试验中观察到 2 次失败（0.625%）。这是粗略的冒烟测试观察，不是统计学上有意义的密码学解密失败率估计。它只确认玩具参数被有意设得足够小，以至于失败确实会出现。

## <a id="building-hqc-in-python"></a>用 Python 构建 HQC

### <a id="polynomial-arithmetic-in-gf2xxn1textgf2xxn---1gf2xxn1"></a>$\text{GF}(2)[x]/(x^n - 1)$ 中的多项式运算

加法是逐分量异或。乘法是卷积

$$
c_k = \sum_{i} a_i b_{(k-i) \bmod n} \bmod 2.
$$

```python
def poly_add(a, b):
    return [ai ^ bi for ai, bi in zip(a, b)]


def poly_mul(a, b, n):
    c = [0] * n
    for i in range(n):
        if a[i] == 0:
            continue
        for j in range(n):
            if b[j]:
                c[(i + j) % n] ^= 1
    return c


# Worked example: (1 + x^2 + x^5) * (1 + x + x^3) mod x^83 - 1
N = 83
a = [0] * N
b = [0] * N
a[0], a[2], a[5] = 1, 1, 1
b[0], b[1], b[3] = 1, 1, 1
c = poly_mul(a, b, N)
support = [i for i, v in enumerate(c) if v]
print("product support:", support)
# ==> product support: [0, 1, 2, 6, 8]
```

乘积 $(1 + x^2 + x^5)(1 + x + x^3)$ 展开为九项。在 $\text{GF}(2)$ 上，$x^3$ 和 $x^5$ 项各出现两次并相消，剩下 $1 + x + x^2 + x^6 + x^8$。所有次数都低于 83，因此在这个例子中模约化没有效果。

### <a id="sparse-vector-sampling-1"></a>稀疏向量采样

```python
import random


def sample_sparse(n, w, rng):
    positions = rng.sample(range(n), w)
    vec = [0] * n
    for p in positions:
        vec[p] = 1
    return vec


rng = random.Random(42)
v = sample_sparse(83, 3, rng)
support = [i for i, x in enumerate(v) if x]
print("support:", support)
print("weight: ", sum(v))
# ==> support: [3, 14, 81]
# ==> weight:  3
```

该函数均匀随机地无放回地选取 $w$ 个位置，然后将这些位置置为 1。使用 `random.Random` 实例可使采样在给定种子下具有确定性。

> **危险——玩具的随机性不是密码学随机性**
>
> 这里出现 `random.Random` 只是为了打印出的支持集和权重能在读者机器上复现。真实的 HQC 实现必须从经批准的密码学随机比特生成器中抽取每个稀疏向量。带种子的 Mersenne Twister 会向任何看到足够多输出的人泄漏其内部状态，在这个构造中就是秘密 $(x, y)$。

### <a id="repetition-code-1"></a>重复码

编码将每个比特重复 $r$ 次并填充到长度 $n$。

```python
def rep_encode(message, r, n):
    codeword = []
    for bit in message:
        codeword.extend([bit] * r)
    codeword.extend([0] * (n - len(codeword)))
    return codeword


def rep_decode(received, r, n):
    k = n // r
    message = []
    for i in range(k):
        block = received[i * r : (i + 1) * r]
        ones = sum(block)
        message.append(1 if ones > r // 2 else 0)
    return message


msg = [1, 0, 1, 1]
R, N = 17, 83
cw = rep_encode(msg, R, N)
print("first block (17 bits):", cw[:17])
print("second block (17 bits):", cw[17:34])
# ==> first block (17 bits): [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
# ==> second block (17 bits): [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
```

消息比特 1 变成 17 个 1；消息比特 0 变成 17 个 0。码字占据 83 个位置中的 $4 \times 17 = 68$ 个。其余 15 个用零填充。

译码可容忍不超过纠错能力的错误。

```python
def rep_encode(message, r, n):
    codeword = []
    for bit in message:
        codeword.extend([bit] * r)
    codeword.extend([0] * (n - len(codeword)))
    return codeword


def rep_decode(received, r, n):
    k = n // r
    message = []
    for i in range(k):
        block = received[i * r : (i + 1) * r]
        ones = sum(block)
        message.append(1 if ones > r // 2 else 0)
    return message


msg = [1, 0, 1, 1]
R, N = 17, 83
cw = rep_encode(msg, R, N)


# Inject 5 errors into the first block
corrupted = list(cw)
for i in [2, 5, 8, 11, 14]:
    corrupted[i] = 1 - corrupted[i]


block0 = corrupted[:R]
ones = sum(block0)
print(f"corrupted block 0: {ones} ones out of {R}")
print(f"majority vote: {'1' if ones > R // 2 else '0'}")
recovered = rep_decode(corrupted, R, N)
print("decoded message:", recovered)
# ==> corrupted block 0: 12 ones out of 17
# ==> majority vote: 1
# ==> decoded message: [1, 0, 1, 1]
```

块 0 的 17 个 1 中有 5 个被翻转为 0，剩下 12 个 1。由于 $12 > 17/2 = 8.5$，多数表决仍译为 1。纠错能力为每块 8 个错误，5 个错误完全在该限制之内。

### <a id="hqc-key-generation"></a>HQC 密钥生成

密钥生成采样一个均匀随机多项式 $s$、两个权重为 $w$ 的稀疏秘密向量 $(x, y)$，并计算 $h = x + s \cdot y$。

```python
import random


def poly_add(a, b):
    return [ai ^ bi for ai, bi in zip(a, b)]


def poly_mul(a, b, n):
    c = [0] * n
    for i in range(n):
        if a[i] == 0:
            continue
        for j in range(n):
            if b[j]:
                c[(i + j) % n] ^= 1
    return c


def sample_sparse(n, w, rng):
    positions = rng.sample(range(n), w)
    vec = [0] * n
    for p in positions:
        vec[p] = 1
    return vec


N, W = 83, 3
rng = random.Random(0)
s = [rng.randint(0, 1) for _ in range(N)]
x = sample_sparse(N, W, rng)
y = sample_sparse(N, W, rng)
h = poly_add(x, poly_mul(s, y, N))


x_pos = [i for i, v in enumerate(x) if v]
y_pos = [i for i, v in enumerate(y) if v]
print("x support:", x_pos)
print("y support:", y_pos)
print("h weight: ", sum(h))
print("public key size: 2 *", N, "=", 2 * N, "bits")
# ==> x support: [14, 41, 78]
# ==> y support: [62, 75, 80]
# ==> h weight:  46
# ==> public key size: 2 * 83 = 166 bits
```

公钥 $(s, h)$ 为 $2n = 166$ 比特。作为对比，一个形状相同——长度 $2n$、维数 $n$——的非结构化码会显式公布其校验矩阵的 $n \times n$ 非单位块，即 $n^2 = 6{,}889$ 比特，再加上 83 比特的伴随式。准循环结构在这些玩具参数下将该显式形式压缩了 $(n + 1)/2 = 42$ 倍。该因子随 $n$ 增大，因为稠密块按 $n^2$ 增长，而两个环元素按 $n$ 增长。

### <a id="hqc-encryption"></a>HQC 加密

加密采样三个稀疏向量 $(r_1, r_2, e)$ 并计算密文 $(u, v)$。

```python
import random


def poly_add(a, b):
    return [ai ^ bi for ai, bi in zip(a, b)]


def poly_mul(a, b, n):
    c = [0] * n
    for i in range(n):
        if a[i] == 0:
            continue
        for j in range(n):
            if b[j]:
                c[(i + j) % n] ^= 1
    return c


def sample_sparse(n, w, rng):
    positions = rng.sample(range(n), w)
    vec = [0] * n
    for p in positions:
        vec[p] = 1
    return vec


def rep_encode(message, r, n):
    codeword = []
    for bit in message:
        codeword.extend([bit] * r)
    codeword.extend([0] * (n - len(codeword)))
    return codeword


N, W, W_R, W_E, R = 83, 3, 3, 3, 17


# Reconstruct public key from seed 0
rng = random.Random(0)
s = [rng.randint(0, 1) for _ in range(N)]
x = sample_sparse(N, W, rng)
y = sample_sparse(N, W, rng)
h = poly_add(x, poly_mul(s, y, N))


# Encrypt message [1, 0, 1, 1]
msg = [1, 0, 1, 1]
rng_enc = random.Random(1000)
r1 = sample_sparse(N, W_R, rng_enc)
r2 = sample_sparse(N, W_R, rng_enc)
e = sample_sparse(N, W_E, rng_enc)


u = poly_add(r1, poly_mul(r2, s, N))
codeword = rep_encode(msg, R, N)
v = poly_add(poly_add(poly_mul(r2, h, N), codeword), e)


r1_pos = [i for i, v in enumerate(r1) if v]
r2_pos = [i for i, v in enumerate(r2) if v]
e_pos = [i for i, v in enumerate(e) if v]
print("r1 support:", r1_pos)
print("r2 support:", r2_pos)
print("e support: ", e_pos)
print("ciphertext size: 2 *", N, "=", 2 * N, "bits")
# ==> r1 support: [12, 50, 54]
# ==> r2 support: [8, 45, 59]
# ==> e support:  [21, 55, 68]
# ==> ciphertext size: 2 * 83 = 166 bits
```

密文 $(u, v)$ 同样是 $2n$ 比特。

### <a id="hqc-decryption-and-noise-cancellation"></a>HQC 解密与噪声消除

解密计算 $v + u \cdot y$ 并译码重复码。

```python
import random


def poly_add(a, b):
    return [ai ^ bi for ai, bi in zip(a, b)]


def poly_mul(a, b, n):
    c = [0] * n
    for i in range(n):
        if a[i] == 0:
            continue
        for j in range(n):
            if b[j]:
                c[(i + j) % n] ^= 1
    return c


def sample_sparse(n, w, rng):
    positions = rng.sample(range(n), w)
    vec = [0] * n
    for p in positions:
        vec[p] = 1
    return vec


def rep_encode(message, r, n):
    codeword = []
    for bit in message:
        codeword.extend([bit] * r)
    codeword.extend([0] * (n - len(codeword)))
    return codeword


def rep_decode(received, r, n):
    k = n // r
    message = []
    for i in range(k):
        block = received[i * r : (i + 1) * r]
        ones = sum(block)
        message.append(1 if ones > r // 2 else 0)
    return message


N, W, W_R, W_E, R = 83, 3, 3, 3, 17
K = N // R


# Reconstruct everything from seeds
rng = random.Random(0)
s = [rng.randint(0, 1) for _ in range(N)]
x = sample_sparse(N, W, rng)
y = sample_sparse(N, W, rng)
h = poly_add(x, poly_mul(s, y, N))


msg = [1, 0, 1, 1]
rng_enc = random.Random(1000)
r1 = sample_sparse(N, W_R, rng_enc)
r2 = sample_sparse(N, W_R, rng_enc)
e = sample_sparse(N, W_E, rng_enc)


u = poly_add(r1, poly_mul(r2, s, N))
codeword = rep_encode(msg, R, N)
v = poly_add(poly_add(poly_mul(r2, h, N), codeword), e)


# Decryption
noisy_code = poly_add(v, poly_mul(u, y, N))
recovered = rep_decode(noisy_code, R, N)


# Verify the noise decomposition
noise = poly_add(noisy_code, codeword)
expected_noise = poly_add(
    poly_add(poly_mul(r2, x, N), poly_mul(r1, y, N)), e
)
print("noise matches r2*x + r1*y + e:", noise == expected_noise)
print("noise weight:", sum(noise))
print("recovered:", recovered)
print("correct:", recovered == msg)
# ==> noise matches r2*x + r1*y + e: True
# ==> noise weight: 19
# ==> recovered: [1, 0, 1, 1]
# ==> correct: True
```

噪声的分解与推导所预测的完全一致：$r_2 \cdot x + r_1 \cdot y + e$。19 个噪声比特中，16 个落入四个活跃的重复块，3 个落入译码器忽略的 15 位置零填充区（位置 68 到 82）。没有活跃块收到超过 8 个错误，因此多数表决译码成功。

图 21.1 展示了本章玩具参数下 HQC 内部的 IND-CPA PKE 核心，而非完整的加盐 HHK KEM 封装（Fujisaki-Okamoto 一节会讨论后者）。关键观察是，解密通过秘密 $y$ 抵消准循环外层，留下一个有界权重的噪声项，由内部码来纠正。

![HQC PKE 核心流程。](../figures/ch21-fig1.svg)

*图 21.1。本章玩具参数下 HQC 的 IND-CPA PKE 核心，而非完整的加盐 HHK KEM 封装（在 Fujisaki-Okamoto 一节中讨论）。KeyGen 采样均匀的 `s` 和稀疏秘密 `(x, y)`，并公布 `(s, h)`，其中 `h = x + s·y`。Encrypt 采样稀疏随机量 `(r1, r2, e)`，对消息进行重复编码，并输出 `(u, v) = (r1 + s·r2, Enc(m) + h·r2 + e)`。Decrypt 计算 `v - y·u`，它等于 `Enc(m)` 加上一个有界噪声项，并对内部码进行多数表决译码以恢复 `m`。真实 HQC 按参考规范用外层 Reed-Solomon 与内层复制 Reed-Muller 级联码取代重复码。*

该流程使双层结构清晰可见。外层是准循环结构：`(s, h)` 和 `(u, v)` 位于 `R_n = GF(2)[x] / (x^n - 1)` 中，加密添加掩码 `h · r_2`，解密通过秘密 `y` 将其抵消。内层是纠错码：残差 `ε = r_2 · x + r_1 · y + e` 具有有界权重，内部译码器将其清理干净。玩具对内层使用重复码；HQC 使用外层 Reed-Solomon 与内层复制 Reed-Muller 级联码，在纠错能力与码率的权衡上要好得多。

### <a id="multi-seed-round-trip"></a>多种子往返

使用固定种子的单次试验无法测试噪声预算在密钥对与消息构成的整个空间中是否成立。下面的测试在 20 个独立密钥对上运行全部 16 种可能的 4 比特消息（共 320 次试验）。

```python
import random


def poly_add(a, b):
    return [ai ^ bi for ai, bi in zip(a, b)]


def poly_mul(a, b, n):
    c = [0] * n
    for i in range(n):
        if a[i] == 0:
            continue
        for j in range(n):
            if b[j]:
                c[(i + j) % n] ^= 1
    return c


def sample_sparse(n, w, rng):
    positions = rng.sample(range(n), w)
    vec = [0] * n
    for p in positions:
        vec[p] = 1
    return vec


def rep_encode(message, r, n):
    codeword = []
    for bit in message:
        codeword.extend([bit] * r)
    codeword.extend([0] * (n - len(codeword)))
    return codeword


def rep_decode(received, r, n):
    k = n // r
    message = []
    for i in range(k):
        block = received[i * r : (i + 1) * r]
        ones = sum(block)
        message.append(1 if ones > r // 2 else 0)
    return message


N, W, W_R, W_E, R = 83, 3, 3, 3, 17
K = N // R
successes = 0
total = 0


for seed in range(20):
    rng_k = random.Random(seed)
    s = [rng_k.randint(0, 1) for _ in range(N)]
    x = sample_sparse(N, W, rng_k)
    y = sample_sparse(N, W, rng_k)
    h = poly_add(x, poly_mul(s, y, N))


    for mi in range(2**K):
        m = [(mi >> b) & 1 for b in range(K)]
        rng_e = random.Random(seed * 1000 + mi + 5000)
        r1 = sample_sparse(N, W_R, rng_e)
        r2 = sample_sparse(N, W_R, rng_e)
        e = sample_sparse(N, W_E, rng_e)
        u = poly_add(r1, poly_mul(r2, s, N))
        cw = rep_encode(m, R, N)
        v = poly_add(poly_add(poly_mul(r2, h, N), cw), e)
        noisy = poly_add(v, poly_mul(u, y, N))
        rec = rep_decode(noisy, R, N)
        total += 1
        if rec == m:
            successes += 1


print(f"{successes}/{total} round-trips succeeded")
# ==> 318/320 round-trips succeeded
```

320 次试验中有 318 次成功。两次失败发生在噪声集中在一个重复块、超出 8 的纠错能力时。这个 320 分之 2 的数字是确定性的冒烟测试观察，不是密码学解密失败率估计：玩具参数被有意设得足够小，以至于失败确实会出现。HQC 并非完全正确。解密失败率（DFR）是一个设计参数，规范将 HQC-1 的 DFR 保持在 $2^{-127}$ 以下（Gaborit et al., 2026 表 8）。

### <a id="the-fujisaki-okamoto-wrapper"></a>Fujisaki-Okamoto 封装

上面的方案是 IND-CPA 安全的：它能抵御选择明文攻击。对于 KEM 应用（密钥封装），需要 IND-CCA2 安全性。HQC 的规范通过带隐式拒绝的加盐 Fujisaki-Okamoto 变换，从公钥方案构建其 KEM，并在随机预言机模型中证明结果具有 IND-CCA2 安全性（Gaborit et al., 2026, sec. 6.2）。该变换保留了 Fujisaki 和 Okamoto 1999 年构造中的重加密检查（Fujisaki &amp; Okamoto, 1999），这也是 ML-KEM 等现代格 KEM 使用的思想（第 11 章“Fujisaki-Okamoto 封装”一节），尽管确切的构造有所不同。

下面的构造是简化形式的 FO/HHK 思想。参考 HQC KEM 使用加盐变体：带隐式拒绝的 HHK、密文中携带的 16 字节盐，以及折叠进哈希输入的封装密钥。确切的字节级派生在 HQC 文档中规定（Gaborit et al., 2026, sec. 3.7）。简化变换将 IND-CPA 方案包装成一个 KEM，包含三个操作：

1. KeyGen：运行 IND-CPA 密钥生成。采样一个拒绝种子 $z$。封装密钥即 IND-CPA 公钥。解封装密钥包揽 IND-CPA 秘密密钥、公钥和 $z$。
2. Encaps(ek)：采样随机消息 $m$。派生加密随机量 $r = H(m \| \text{ek})$。以随机量 $r$ 运行 IND-CPA 加密，产生密文 $c$。计算共享秘密 $K = G(m \| c)$。返回 $(K, c)$。
3. Decaps(dk, c)：运行 IND-CPA 解密以恢复 $m'$。重新计算 $r' = H(m' \| \text{ek})$ 和 $c' = \text{Encrypt}(\text{ek}, m'; r')$。若 $c' = c$，返回 $K = G(m' \| c)$。否则返回 $K_{\text{reject}} = J(z \| c)$，这是一种不泄漏任何秘密密钥信息的隐式拒绝。

重加密检查是 IND-CCA2 安全性的核心。提交被修改密文的攻击者会得到拒绝密钥 $J(z \| c)$，它与随机值不可区分。在随机预言机模型下，针对带隐式拒绝的非加盐变换，从 IND-CPA 到 IND-CCA2 的形式化归约出现在 Hofheinz、Hövelmanns 和 Kiltz 的工作中（Hofheinz et al., 2017, sec. 3）。规范陈述了加盐变体自身的界（Gaborit et al., 2026 定理 6.4）。

本章的玩具实现演示了 IND-CPA 核心。FO 封装是结构性的（哈希与重加密），而非代数性的。

### <a id="reference-kat-compliance"></a>与参考 KAT 的一致性

本书对三个最终确定标准——ML-KEM、ML-DSA 和 SLH-DSA——的从零实现，都在各自的测试套件中对照 NIST 公布的 ACVP 向量进行检查。本章的 HQC 没有达到这一标准，与参考规范的偏离是有意为之，而非缺陷。它体现在四个方面：

- 内部码：这里是纯重复码；参考实现中是外层 Reed-Solomon 与内层复制 Reed-Muller 级联码。
- 封装：这里是 IND-CPA PKE；参考实现中是 FO 封装的 IND-CCA2 KEM。
- 环次数：逐页演示用 `n = 83`；参考实现在安全级别 1、3、5 上分别用 `17669 / 35851 / 57637`。
- 随机性调度：这里用 Python 的 `random.Random(seed)`；参考实现中用 NIST 提交的确定性随机比特生成器调度。

下面的代码块勾勒了符合参考实现的实现所应暴露的调用形式。本章其余部分演练玩具。该代码块是一个例外标记，不是可运行的运行时。参见 `tests/ch21/vectors/index.md` 获取官方 KAT 文件的抓取说明，参见 `tests/ch21/test_vectors.py` 了解当这些文件被纳入仓库后会激活的测试框架。截至 2026 年 10 月 19 日，参考仓库唯一的发布版本仍是 2025 年 8 月 22 日的版本，因此其 KAT 文件遵循 2025 年 8 月的规范。它们的值不会与 2026 年 10 月规范的实现匹配，其解封装密钥是 2,321 字节的展开形式，而不是后续修订版设为默认的 32 字节种子（Gaborit et al., 2026 第 2 页）。

```python
# A reference-compliant HQC-1 KEM exposes the four NIST KAT fields.
# The toy in this chapter does not match this call shape; a reference
# build would live under solutions/ch21-hqc-reference/.
#
# from hqc_reference.hqc128 import keygen, encaps, decaps
# seed = bytes.fromhex("...")          # NIST KAT "seed" field, 48 bytes
# pk, sk = keygen(seed=seed)            # expected pk == 2241 bytes, sk == 32
# ct, ss = encaps(pk, seed=seed)        # expected ct == 4433, ss == 32 bytes
# ss_prime = decaps(ct, sk)             # expected ss_prime == ss
```

## <a id="cryptanalysis-and-known-attacks"></a>密码分析与已知攻击

### <a id="the-quasi-cyclic-syndrome-decoding-problem"></a>准循环伴随式译码问题

HQC 的 IND-CPA 安全性建立在两个判定型准循环伴随式译码假设之上，而不是一个。规范的定理 6.3 将攻击者针对 PKE 的优势上界设为针对这两个假设的优势之和（Gaborit et al., 2026, sec. 6.2.1）：

$$
\text{Adv}^{\text{IND-CPA}}_{\text{HQC-PKE}}(\mathcal{A}) \leq \text{Adv}^{\text{2-DQCSD-P}}(\mathcal{B}_1) + \text{Adv}^{\text{3-DQCSD-PT}}(\mathcal{B}_2)
$$

第一个假设涵盖公钥，第二个涵盖密文。2-DQCSD-P 要求攻击者区分：在双块准循环校验矩阵下，固定权重向量的伴随式，与一个均匀对，且矩阵和伴随式的奇偶性都是固定的而非自由的。3-DQCSD-PT 是同一问题的三块版本，又多了一个转折。级联码字的长度为 $n_1 n_2'$，按规范的记号，即外层码的长度乘以复制 Reed-Muller 码的长度。该长度不是素数，因此 HQC 在其上方第一个原始素数 $n$ 的环中工作，并在不需要的地方丢弃最后 $l = n - n_1 n_2'$ 个比特。在 HQC-1 中，这是 17,669 比特环中的 5 个比特（Gaborit et al., 2026, sec. 2.3）。KEM 的 IND-CCA2 界复用这两个优势（加倍），再加上加盐 Fujisaki-Okamoto 变换贡献的项（Gaborit et al., 2026, sec. 6.2.2）。

在玩具的尺度上，第一个归约目标读作：对于已知的公开 $s$，区分数对 $(s, h = x + s \cdot y)$（其中 $(x, y)$ 稀疏）与 $h$ 在奇偶性正确的环元素中均匀抽取的数对。奇偶约束不是可选的：在 $1$ 处求值多项式会把乘积变成权重奇偶性的乘积，因此当秘密的权重 $w$ 为奇数时，每个诚实的 $h$ 都满足 $h(1) = 1 + s(1)$。与无约束的均匀 $h$ 比较时，这一比特在一半情况下就能取胜。这就是 2-DQCSD-P 中的“P”。

搜索变体要求攻击者从公开实例中恢复稀疏的 $(x, y)$。一个高效的搜索求解器也会给出区分器，因此搜索问题至少与判定问题一样困难。两者都是通用伴随式译码问题（SDP）的结构化变体，第 20 章将 SDP 与 McEliece 自身的假设区分开来。准循环结构给攻击者额外的代数信息：该码在循环移位下不变。

### <a id="isd-against-hqc"></a>针对 HQC 的 ISD

第 19 章的信息集译码（ISD）算法（Prange、Lee-Brickell、Stern、BJMM）适用于 HQC，且准循环结构确实给攻击者带来了好处。准循环实例的每个循环移位都是同一问题的另一个有效实例，因此只需求解其中一个的攻击者用一份代价得到 $n$ 个目标。这就是 DOOM 攻击（从多个中译码一个），规范将其收益定价为 $O(\sqrt{n})$，并在设定参数前扣除（Gaborit et al., 2026, sec. 6.3）。在 HQC-1 的 $n = 17{,}669$ 处，该因子约为 133，即约 7 比特。公布的安全级别已经扣除了它，这正是值得带走的要点：结构不是免费的，它已在参数大小中付出代价。

### <a id="structural-attacks"></a>结构攻击

与 SIDH（第 22 章）不同——Castryck 和 Decru 在其中找到了一种利用辅助挠点信息的攻击，当起始曲线的自同态环已知时，该攻击以启发式多项式时间运行（Castryck &amp; Decru, 2023）——针对 QCSD 不存在可比的攻破。已针对准循环码研究过的结构攻击作用于 $x^n - 1$ 的因式分解，且低次因子越多，攻击越犀利。这正是环选择发挥作用之处：当 $n$ 为原始素数时，$x^n - 1$ 在 $\text{GF}(2)$ 上恰好有两个不可约因子，该类攻击便失效（Gaborit et al., 2026, sec. 6.3）。这种防御是对 $n$ 的设计约束，而不是没有尝试过攻击，这比乍听起来要弱，因为它只在没有发现能被双因子条件阻挡的攻击时才成立。

### <a id="decryption-failure-rate"></a>解密失败率

HQC 并非完全正确。在玩具中，当噪声向量 $r_2 \cdot x + r_1 \cdot y + e$ 的过多错误落入一个重复块时，解密失败。在真实 HQC 中，对应的事件是级联 Reed-Solomon 与复制 Reed-Muller 译码器在采样误差分布下失败。解密失败的概率即解密失败率（DFR）。高 DFR 会促成反应攻击：对手提交大量密文，利用解密失败的规律来提取秘密密钥。

规范将 HQC-1 的 DFR 上界设为 $2^{-127.9}$，依据其 2026 年 10 月修订版采用的细化失败模型（Gaborit et al., 2026 表 16）。级联 Reed-Solomon 与复制 Reed-Muller 内部码的纠错能力远高于玩具中使用的纯重复码。玩具在 $n = 83$ 时 320 分之 2 的冒烟测试失败反映的是有意设置的较小参数，而非构造的弱点。

### <a id="nist-parameter-sets"></a>NIST 参数集

2025 年 3 月，NIST 选择 HQC 标准化，作为额外的基于编码的 KEM，以及已最终确定的 ML-KEM 的后备（National Institute of Standards and Technology, 2025a, 2025b）。截至 2026 年 10 月 19 日，HQC 标准尚未发布。三个参数集来自 2026 年 10 月的规范（Gaborit et al., 2026 表 8 和表 9）：

| 集合 | $n$ | $w$ | $w_r{=}w_e$ | DFR | 公钥 (B) | 密文 (B) | 级别 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| HQC-1 | 17,669 | 67 | 76 | $< 2^{-127}$ | 2,241 | 4,433 | 1 |
| HQC-3 | 35,851 | 101 | 114 | $< 2^{-192}$ | 4,514 | 8,978 | 3 |
| HQC-5 | 57,637 | 132 | 150 | $< 2^{-256}$ | 7,237 | 14,421 | 5 |

2026 年 10 月的修订版将三个集合中的 $w$ 都提高了 1，并将 HQC-1 和 HQC-5 中的 $w_r = w_e$ 提高了 1。2025 年 8 月的规范中 $w$ 分别为 66、100 和 131，$w_r = w_e$ 分别为 75、114 和 149（Gaborit et al., 2025）。修订版对解密失败率的细化分析为额外的噪声腾出了空间，HQC-1 的表格上界从低于 $2^{-128}$ 移至低于 $2^{-127}$。规范给出的提高理由是补偿信息集译码的一小点改进（Gaborit et al., 2026 第 2 页）。密钥和密文大小没有改变。

> **注——同样的三个集合有两个名称**
>
> 2025 年 8 月的规范将这些集合重命名为 HQC-1、HQC-3 和 HQC-5（Gaborit et al., 2025），2026 年 10 月的规范保留这些名称，本书沿用它们。早期的 NIST 轮次文档和大多数已发表的基准测试称它们为 hqc-128、hqc-192 和 hqc-256。名称并不固定一个集合的参数。2026 年 10 月的修订版在相同名称下提高了权重并保持了大小，因此在此之前发布的安全估计、失败率或计时都是针对较早的集合，无论使用哪个名称。

每个级联码将一个定义在 $\text{GF}(2^8)$ 上的外层缩短 Reed-Solomon 码与一个内层复制的 $\text{RM}(1,7)$ 码配对，记作 $[n, k, d]$（长度、维数、最小距离）：

| 级别 | 外层 RS | 内层复制 RM | 复制重数 |
| --- | --- | --- | --- |
| 1 | $[46, 16, 31]$ | $[384, 8, 192]$ | 3 |
| 3 | $[56, 24, 33]$ | $[640, 8, 320]$ | 5 |
| 5 | $[90, 32, 59]$ | $[640, 8, 320]$ | 5 |

Reed-Solomon 码是最大距离可分码，因此外层码有 $d = n - k + 1$（级别 1 时，$46 - 16 + 1 = 31$）。内部码重复 $\text{RM}(1,7) = [128, 8, 64]$ 码字的每个比特，因此其长度和最小距离都随复制重数缩放（Gaborit et al., 2026, sec. 3.5）。在级别 1，重数为 3，得到 $128 \times 3 = 384$ 和 $64 \times 3 = 192$；在级别 3 和 5，重数为 5，得到 $128 \times 5 = 640$ 和 $64 \times 5 = 320$。

公钥和密文大小随 $n$ 线性增长。在级别 1，HQC 的公钥比声称同一级别的 mceliece348864 小约 116 倍（2,241 B 对 261,120 B）。

## <a id="tradeoffs-mceliece-hqc-and-ml-kem"></a>权衡：McEliece、HQC 与 ML-KEM

| 属性 | Classic McEliece (348864) | HQC-1 | ML-KEM-512 |
| --- | --- | --- | --- |
| 公钥 | 261,120 B | 2,241 B | 800 B（National Institute of Standards and Technology, 2024） |
| 密文 | 96 B | 4,433 B | 768 B（National Institute of Standards and Technology, 2024） |
| pk + ct | 261,216 B | 6,674 B | 1,568 B |
| 假设 | Goppa 码 SDP + 结构抗性 | QCSD | Module-LWE |
| 假设提出时间 | 1978 | 2016（搜索形式：不晚于 2007） | 2012 |
| DFR | 0 | $< 2^{-127}$ | 可忽略（$< 2^{-139}$） |
| NIST 状态 | 未入选（National Institute of Standards and Technology, 2025a） | 2025 年入选；FIPS 待发布（National Institute of Standards and Technology, 2025b） | 标准（FIPS 203） |

密钥和密文大小是性能属性。McEliece 具有最小的密文（96 字节），但具有最大的公钥（261 KB）。HQC-1 的公钥比 mceliece348864 小约 116 倍，密文大约大 46 倍。ML-KEM 具有最小的合计大小，但基于格假设而非基于编码的假设。

HQC 的假设日期是引入该方案及其判定假设的论文的日期（Aguilar et al., 2016 定义 13 和定理 1），方括号中的日期是搜索问题的日期（Gaborit &amp; Girault, 2007 §IV-B）。当前的证明使用带有奇偶和截断的较新版本。2016 年的形式是与没有奇偶约束的均匀分布比较（Aguilar et al., 2016 定义 13），因此上文密码分析一节所述的单比特区分器会攻破它，奇偶条件被作为对策加入（Gaborit et al., 2026 第 4 页）。

状态行仅给出 NIST 的决定。ML-KEM 于 2024 年标准化为 FIPS 203。NIST 于 2025 年 3 月选择 HQC，作为基于编码的后备 KEM（National Institute of Standards and Technology, 2025a, 2025b）。截至 2026 年 10 月 19 日，其标准的草案尚未发布。ISO 于 2026 年 6 月发布 Classic McEliece（其中省略了 mceliece348864）是另一份记录（Classic McEliece, 2026; ISO/IEC JTC 1/SC 27, 2026）。BSI 2026 年 9 月的说明也是如此，第 20 章 2026 年 10 月的更新报告了该说明。该说明建议在新应用中不要使用 Classic McEliece，并将 HQC 列为其建议用于密钥协商的方案之一（一旦其标准发布）（German Federal Office for Information Security, 2026 第 1 页）。

第 22 章离开线性码，转向另一种数学对象：椭圆曲线之间的同源。它也延续了上文密码分析一节所指出的权衡。HQC 公布代数结构——准循环关系——以缩小密钥，并在参数大小中为这种结构给攻击者带来的加速付出代价。SIDH 公布辅助挠点像，以使其密钥交换得以工作，而 2022 年 Castryck 和 Decru 恰恰用这些反过来攻击它。第 22 章先构建被攻破的方案，再解释攻破，因为在这个问题上，失败比幸存者教得更多。

## <a id="exercises"></a>练习

**练习 1.** 在 $n = 97$、$w = 3$、$w_r = 3$、$w_e = 3$、$r = 17$ 下重新实现玩具 HQC。计算消息长度 $k = \lfloor 97/17 \rfloor$。运行 20 个密钥种子，每个种子使用全部 $2^k$ 条消息。将解密失败率与 $n = 83$ 的玩具比较。

**练习 2.** 对于类似 HQC-1 的权重（$n = 17{,}669$、$w = 67$、$w_r = w_e = 76$），计算最坏情况噪声权重界 $2 w_r w + w_e = 2 \cdot 76 \cdot 67 + 76 = 10{,}260$。作为一个玩具重复码思想实验，假设这些噪声均匀分布在长度为 $r$ 的重复块上，并计算每块的期望错误数。为什么这个玩具计算会高估真实 HQC 的实际解密失败率？（提示：多项式乘积中的 $\text{GF}(2)$ 相消、误差的概率分布，以及真实 HQC 使用级联 Reed-Solomon 与复制 Reed-Muller 译码器而非纯重复码。）

**练习 3.** 填写一张 Classic McEliece、HQC 和 ML-KEM 的公钥 + 密文大小表，按其各自声称的 NIST 安全级别（1、3、5）对其参数集分组。在哪个级别，HQC 的 pk + ct 合计在三者中最小？在哪个级别，McEliece 的公钥与 HQC 之比值最大？

**练习 4.** 对于重复因子 $r = 3, 5, 7, 11, 17$，计算纠错能力 $\lfloor(r-1)/2\rfloor$ 和码率 $1/r$（每个消息比特花费 $r$ 个码字比特）。为什么在 HQC-1 的规模下纯重复码变得不切实际？HQC 的级联 Reed-Solomon 与复制 Reed-Muller 码的什么性质使其更高效？

这些练习的完整解答与编辑注记见[附录 D 第 21 章](../appendix-d-solutions/ch21)。另一条轨道用于重建而非阅读：包 `exercises/ch21-hqc` 将本章教授的每个函数替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch21`，将你的版本对照证明参考实现的那套测试进行评分。

## <a id="references"></a>参考文献

- <a id="bib-aguilarblazydeneuvilleetal2016"></a>Aguilar, C., Blazy, O., Deneuville, J.-C., Gaborit, P., &amp; Zémor, G. (2016). *Efficient Encryption from Random Quasi-Cyclic Codes*. arXiv:1612.05572v1 &#91;cs.CR&#93;. [https://arxiv.org/abs/1612.05572v1](https://arxiv.org/abs/1612.05572v1)
- <a id="bib-classicmceliecenist"></a>Albrecht, M. R., Bernstein, D. J., Chou, T., Cid, C., Gilcher, J., Lange, T., Maram, V., von Maurich, I., Misoczki, R., Niederhagen, R., Paterson, K. G., Persichetti, E., Peters, C., Schwabe, P., Sendrier, N., Szefer, J., Tjhai, C. J., Tomlinson, M., &amp; Wang, W. (2022). *Classic McEliece: conservative code-based cryptography*. NIST Post-Quantum Cryptography Round 4 submission. [https://classic.mceliece.org/nist.html](https://classic.mceliece.org/nist.html)
- <a id="bib-castryckdecru2023"></a>Castryck, W., &amp; Decru, T. (2023). An efficient key recovery attack on SIDH. *Advances in Cryptology – EUROCRYPT 2023, Part V*, *14008*, 423–447. [https://doi.org/10.1007/978-3-031-30589-4\_15](https://doi.org/10.1007/978-3-031-30589-4_15)
- <a id="bib-classicmcelieceiso2026"></a>Classic McEliece. (2026). *Classic McEliece: ISO*. Classic McEliece website, version 2026.06.15 of the “ISO” web page. [https://classic.mceliece.org/iso.html](https://classic.mceliece.org/iso.html)
- <a id="bib-classicmceliecesubexpresponse2026"></a>Classic McEliece Team. (2026). *Notes on recent speculation that a mceliece348864 key-recovery attack uses only 2<sup>6</sup><sup>1</sup><sup>0</sup> operations*. Classic McEliece team report, 23 June 2026. [https://classic.mceliece.org/mceliece-610-20260623.pdf](https://classic.mceliece.org/mceliece-610-20260623.pdf)
- <a id="bib-fujisakiokamoto1999"></a>Fujisaki, E., &amp; Okamoto, T. (1999). Secure integration of asymmetric and symmetric encryption schemes. *Advances in Cryptology – CRYPTO 1999*, *1666*, 537–554. [https://doi.org/10.1007/3-540-48405-1\_34](https://doi.org/10.1007/3-540-48405-1_34)
- <a id="bib-hqcsubmission"></a>Gaborit, P., Aguilar-Melchor, C., Aragon, N., Bettaieb, S., Bidoux, L., Blazy, O., Deneuville, J.-C., Persichetti, E., Zémor, G., Bos, J., Dion, A., Lacan, J., Robert, J.-M., Véron, P., Barreto, P. S. L. M., Ghosh, S., Gueron, S., Güneysu, T., Misoczki, R., … Vasseur, V. (2025). *HQC: Hamming Quasi-Cyclic*. [https://pqc-hqc.org/doc/hqc\_specifications\_2025\_08\_22.pdf](https://pqc-hqc.org/doc/hqc_specifications_2025_08_22.pdf)
- <a id="bib-hqcspec2026"></a>Gaborit, P., Aguilar-Melchor, C., Aragon, N., Bettaieb, S., Bidoux, L., Blazy, O., Deneuville, J.-C., Persichetti, E., Zémor, G., Bos, J., Dion, A., Lacan, J., Robert, J.-M., Véron, P., Barreto, P. S. L. M., Ghosh, S., Gueron, S., Güneysu, T., Misoczki, R., … Vasseur, V. (2026). *HQC: Hamming Quasi-Cyclic*. [https://pqc-hqc.org/doc/hqc\_specifications\_2026\_10\_12.pdf](https://pqc-hqc.org/doc/hqc_specifications_2026_10_12.pdf)
- <a id="bib-gaboritgirault2007"></a>Gaborit, P., &amp; Girault, M. (2007). Lightweight code-based identification and signature. *2007 IEEE International Symposium on Information Theory (ISIT)*, 191–195. [https://doi.org/10.1109/ISIT.2007.4557225](https://doi.org/10.1109/ISIT.2007.4557225)
- <a id="bib-bsi2026classicmceliece"></a>German Federal Office for Information Security. (2026). *Notes on Recent Developments Concerning Classic McEliece*. Bundesamt für Sicherheit in der Informationstechnik (BSI), dated 29 September 2026, published 1 October 2026. [https://www.bsi.bund.de/SharedDocs/Downloads/EN/BSI/Crypto/Notes\_Classic\_McEliece.pdf?\_\_blob=publicationFile&amp;v=2](https://www.bsi.bund.de/SharedDocs/Downloads/EN/BSI/Crypto/Notes_Classic_McEliece.pdf?__blob=publicationFile&v=2)
- <a id="bib-hofheinzhovelmannskiltz2017"></a>Hofheinz, D., Hövelmanns, K., &amp; Kiltz, E. (2017). A modular analysis of the Fujisaki-Okamoto transformation. *Theory of Cryptography – TCC 2017, Part I*, *10677*, 341–371. [https://doi.org/10.1007/978-3-319-70500-2\_12](https://doi.org/10.1007/978-3-319-70500-2_12)
- <a id="bib-iso18033_2_amd2_2026"></a>ISO/IEC JTC 1/SC 27. (2026). *Information technology — Security techniques — Encryption algorithms — Part 2: Asymmetric ciphers — Amendment 2*. ISO/IEC 18033-2:2006/Amd 2:2026. [https://www.iso.org/standard/86890.html](https://www.iso.org/standard/86890.html)
- <a id="bib-mceliece1978"></a>McEliece, R. J. (1978). A public-key cryptosystem based on algebraic coding theory. *DSN Progress Report*, *42–44*, 114–116. [https://ipnpr.jpl.nasa.gov/progress\_report2/42-44/44N.PDF](https://ipnpr.jpl.nasa.gov/progress_report2/42-44/44N.PDF)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_ir_8545"></a>National Institute of Standards and Technology. (2025a). *Status Report on the Fourth Round of the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8545). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8545](https://doi.org/10.6028/NIST.IR.8545)
- <a id="bib-nist_hqc_selection_2025"></a>National Institute of Standards and Technology. (2025b). *NIST Selects HQC as Fifth Algorithm for Post-Quantum Encryption*. NIST news release. [https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption](https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption)

---

**← 上一页：** [第 20 章：McEliece——原始 PQC](ch20-mceliece-the-original-pqc) ｜ **下一页：** [第 22 章：写给程序员的同源](ch22-isogenies-for-programmers) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
