---
title: Chapter-12-ML-DSA-from-Scratch
parent: Part-2-Lattices
---

# <a id="_top"></a>第 12 章：从零实现 ML-DSA（FIPS 204）

[首页](../index) › [第二部分：基于格的密码学](index) › 第 12 章：从零实现 ML-DSA（FIPS 204）

## 本页目录

- [带中止的 Fiat-Shamir 签名](#signatures-as-fiat-shamir-with-aborts)
- [一个具体的 ML-DSA-65 参数集与种子派生](#a-concrete-ml-dsa-65-parameter-and-seed-derivation)
- [ML-DSA 数学预备知识](#the-ml-dsa-math-preliminaries)
- [逐步构建](#step-by-step-construction)
  - [序列化：SimpleBitPack 与 BitPack](#serialization-simplebitpack-and-bitpack)
  - [从单个 SHAKE 派生哈希](#hash-derivations-from-a-single-shake)
  - [采样：SampleInBall、ExpandA、ExpandS、ExpandMask](#sampling-sampleinball-expanda-expands-expandmask)
  - [(256, 8380417) 上的完整 NTT](#the-full-ntt-at-256-8380417)
  - [Power2Round、Decompose 与提示](#power2round-decompose-and-the-hint)
  - [密钥生成](#keygen)
  - [签名：拒绝采样中止循环](#sign-the-rejection-sampling-abort-loop)
  - [验证：通过 UseHint 重算承诺](#verify-recomputing-the-commitment-through-usehint)
- [密码分析与已知攻击](#cryptanalysis-and-known-attacks)
- [第二部分内部的取舍](#tradeoffs-inside-part-ii)
- [练习](#exercises)
- [参考文献](#references)

一个 ML-DSA 签名分三步构建：承诺、挑战和响应。秘密是一个短模向量 $\mathbf{s}_1$；公钥是一个 Module-LWE 样本 $\mathbf{t} = \mathbf{A}\mathbf{s}_1 + \mathbf{s}_2$。签名者对一个新的随机掩码 $\mathbf{y}$ 作出承诺，通过对承诺与消息一起哈希得到挑战 $c$，并以 $\mathbf{z} = \mathbf{y} + c\mathbf{s}_1$ 作出响应。持有 $\mathbf{t}$ 的验证者可以检查该响应。这三步正是 Schnorr 识别方案的动作，第 33 章在其“一个 Schnorr 证明：交互式与编译式”一节中在素数阶群上构建了该方案。ML-DSA 将该方案移到第 9 章的 Module-LWE 设定中，通过 Fiat-Shamir 变换将其编译为签名，并通过拒绝采样使发布变得安全（Fiat &amp; Shamir, 1987; National Institute of Standards and Technology, 2024a; Schnorr, 1991）。它标准化了 CRYSTALS-Dilithium 方案（Ducas et al., 2018）。

如果直接发布，响应会泄露 $\mathbf{s}_1$，因为其分布依赖于秘密。Lyubashevsky 的修正方法是拒绝任何落在固定盒之外的 $\mathbf{z}$，并用新的掩码重新开始，于是实际输出的每个 $\mathbf{z}$ 的分布都与 $\mathbf{s}_1$ 无关（Lyubashevsky, 2009, 2012）。这个拒绝步骤就是 Fiat-Shamir with aborts 中的“with aborts”。

本章按 FIPS 204 规定的 ML-DSA-65 参数集构建整套构造（National Institute of Standards and Technology, 2024a），其输出与 NIST ACVP 测试向量逐字节一致。第二个说法是实现的成果，而不是标准所报告的内容：`tests/ch12/test_vectors.py` 在全部三个参数集上针对从 NIST ACVP-Server 仓库内置（vendored）的测试夹具进行检查。ML-KEM（第 11 章）仅依赖 Module-LWE，而 ML-DSA 依赖两个假设：Module-LWE 保护秘密密钥，Module-SIS 防止伪造。第 13 章构建这两个假设中第一个背后的格密码分析，在 Module-LWE 上运行原始攻击（primal）与对偶攻击（dual），并针对 ML-KEM 的实例运行块大小到类别的估计器。同一套机制也为本章表格中 Module-LWE 的那一半给出代价估计。

## <a id="signatures-as-fiat-shamir-with-aborts"></a>带中止的 Fiat-Shamir 签名

公钥是一个单独的 Module-LWE 样本。KeyGen 抽取短秘密 $\mathbf{s}_1 \in R_q^\ell$ 和短误差 $\mathbf{s}_2 \in R_q^k$，从种子扩展公开矩阵 $\mathbf{A} \in R_q^{k \times \ell}$，并发布 $\mathbf{t} = \mathbf{A}\mathbf{s}_1 + \mathbf{s}_2$。从 $(\mathbf{A}, \mathbf{t})$ 恢复 $\mathbf{s}_1$ 就是第 9 章的 Module-LWE 问题（Langlois &amp; Stehlé, 2015）。到此为止，这就是把角色重新命名的 ML-KEM 密钥方程。

签名是转化为非交互式的识别证明。承诺是 $\mathbf{w} = \mathbf{A}\mathbf{y}$ 的高位，将其与消息一起哈希以得到 $c$ 就是 Fiat-Shamir 步骤。验证者的检查之所以有效，是因为 $\mathbf{A}\mathbf{z} - c\mathbf{t} = \mathbf{A}\mathbf{y} + c\mathbf{A}\mathbf{s}_1 - c(\mathbf{A}\mathbf{s}_1 + \mathbf{s}_2) = \mathbf{w} - c\mathbf{s}_2$，当 $c\mathbf{s}_2$ 很小时，它与 $\mathbf{w}$ 具有相同的高位。匹配的高位会重算出相同的挑战，证明就此闭合。

在这一草图与安全签名之间有两个问题，ML-DSA 的机制正是为解决它们而存在。

第一，$\mathbf{z} = \mathbf{y} + c\mathbf{s}_1$ 泄露秘密。在素数阶群上，Schnorr 通过在群阶模下均匀抽取掩码来隐藏秘密，因此无论秘密如何，响应都是均匀的（Schnorr, 1991）。格没有这种均匀掩码：$\mathbf{y}$ 从一个有界盒中抽取，而 $\mathbf{y} + c\mathbf{s}_1$ 是一个平移后的盒，其位置依赖 $c\mathbf{s}_1$。拒绝采样消除了这种依赖。签名者从 $(-\gamma_1, \gamma_1]$ 均匀抽取 $\mathbf{y}$，计算 $\mathbf{z}$，仅当每个系数都落入更小的盒 $(-\gamma_1 + \beta, \gamma_1 - \beta)$ 时才输出它，其中 $\beta$ 界定 $c\mathbf{s}_1$ 的无穷范数。在这个更小的盒内，$\mathbf{z}$ 的分布完全均匀，不携带关于 $\mathbf{s}_1$ 的任何信息（Lyubashevsky, 2012）。盒外的响应被丢弃，签名者用新的掩码重新开始。重启次数是公开的；被丢弃的值是秘密的。

一个标量模型精确地展示了泄露及其消除。它不是 ML-DSA。它只保留一个系数，用 $c = \pm 1$ 代替 ML-DSA 的多项式挑战，秘密 $s$ 满足 $\lvert s \rvert \le 4$。其掩码界被缩小到 $\gamma_1 = 2^{10}$，小到下面的代码块可以为每个秘密列出全部 $4{,}096$ 个 $(c, y)$ 对，而不是对它们采样。

```python
# A scalar model of z = y + c*s1, not ML-DSA: one coefficient, a challenge
# c of +1 or -1, a secret s with |s| <= 4, and the mask bound cut to 2**10
# so that every mask y can be listed rather than sampled.
gamma_1, eta = 2**10, 4
masks = range(-gamma_1 + 1, gamma_1 + 1)  # y uniform on (-gamma_1, gamma_1]


tops, accepted = [], set()
for s in range(-eta, eta + 1):
    pairs = [(c, y + c * s) for c in (-1, 1) for y in masks]
    tops.append(max(c * z for c, z in pairs) - gamma_1)
    kept = frozenset((c, z) for c, z in pairs if abs(z) < gamma_1 - eta)
    accepted.add(kept)


print("secrets s:", list(range(-eta, eta + 1)))
print("top of c*z, less gamma_1:", tops)
print("distinct accepted sets:", len(accepted))
print("pairs in it:", len(kept), "of", len(pairs))
# ==> secrets s: [-4, -3, -2, -1, 0, 1, 2, 3, 4]
# ==> top of c*z, less gamma_1: [-4, -3, -2, -1, 0, 1, 2, 3, 4]
# ==> distinct accepted sets: 1
# ==> pairs in it: 4078 of 4096
```

本章打印的每个 Python 代码块在配套仓库中也是一个独立文件，位于 `chapter-code/ch12/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆与环境配置。

没有拒绝时，由于 $c^2 = 1$，$c z$ 等于 $c y + s$，并且只在 $c = 1$、$y = \gamma_1$ 时达到最大值 $\gamma_1 + s$，因此其范围的上端会泄露 $s$。有拒绝时，签名者仅在 $\lvert z \rvert < \gamma_1 - 4$ 时保留 $(c, z)$，这个裕度等于最大的 $\lvert c s \rvert$。于是每个被保留的对都恰好来自一个掩码，$y = z - c s$，并且每个秘密都能到达所有这些对，因此无论 $s$ 是什么，输出在同样的 $4{,}078$ 个对上都是均匀的。ML-DSA-65 对 $\mathbf{z}$ 的每个系数运行同样的论证，其中 $\gamma_1 = 2^{19}$，裕度 $\beta = 196$ 界定 $c\mathbf{s}_1$ 的每个系数，即 $\mathbf{s}_1$ 的 $49$ 个系数的带符号和（National Institute of Standards and Technology, 2024a）。

第二，完整发布 $\mathbf{t}$ 会使公钥很大，因此 ML-DSA 丢弃每个系数的低 $d = 13$ 位，只传送顶部部分 $\mathbf{t}_1$。这种截断破坏了干净的检查 $\mathbf{A}\mathbf{z} - c\mathbf{t}$，因为验证者现在只知道 $\mathbf{t}_1 = (\mathbf{t} - \mathbf{t}_0)/2^d$，而不知道 $\mathbf{t}$。签名者用一个每系数一位的提示弥补这一缺口，该提示告诉验证者缺失的低位部分 $\mathbf{t}_0$ 如何移动重算承诺的高位。这个提示就是 MakeHint / UseHint 机制，它正是 ML-DSA 的代数与 ML-KEM 的代数最不同之处。

本章其余部分构建这些部件：舍入与提示代数，抽取 $\mathbf{A}$、$\mathbf{s}_1$、$\mathbf{s}_2$、$\mathbf{y}$、$c$ 的采样器，完整的 NTT，以及 KeyGen、Sign、Verify 的组装。没有秘密的伪造意味着产出一个短 $\mathbf{z}$ 和一个匹配的 $c$，满足验证方程，方案分析将其表述为 SelfTargetMSIS，这是建立在由 $\mathbf{A}$ 和 $\mathbf{t}$ 构成的矩阵上的 Module-SIS 形状的问题，还涉及哈希函数（Ducas et al., 2018, sec. 4.1 and 4.2; National Institute of Standards and Technology, 2024a, sec. 3.2）。两个假设是分离的：Module-LWE 隐藏密钥，Module-SIS 阻止伪造。

## <a id="a-concrete-ml-dsa-65-parameter-and-seed-derivation"></a>一个具体的 ML-DSA-65 参数集与种子派生

FIPS 204 在一个环上固定三组参数集。环常数 $(n, q, d) = (256, 8380417, 13)$ 和 $\zeta = 1753$ 在三者中都相同。变化的是模块形状以及依附其上的界（National Institute of Standards and Technology, 2024a）。

| 参数 | ML-DSA-44 | ML-DSA-65 | ML-DSA-87 |
| --- | --- | --- | --- |
| $(k, \ell)$，$\mathbf{A}$ 的维数 | $(4,4)$ | $(6,5)$ | $(8,7)$ |
| $\eta$，秘密系数界 | $2$ | $4$ | $2$ |
| $\tau$，$c$ 中的非零系数 | $39$ | $49$ | $60$ |
| $\gamma_1$，掩码界 | $2^{17}$ | $2^{19}$ | $2^{19}$ |
| $\gamma_2$，低阶窗口 | $(q{-}1)/88$ | $(q{-}1)/32$ | $(q{-}1)/32$ |
| $\omega$，提示预算 | $80$ | $55$ | $75$ |
| $\lambda$，$\tilde c$ 的碰撞强度 | $128$ | $192$ | $256$ |
| $\beta = \tau\eta$，盒裕度 | $78$ | $196$ | $120$ |
| 公钥，字节 | $1312$ | $1952$ | $2592$ |
| 秘密密钥，字节 | $2560$ | $4032$ | $4896$ |
| 签名，字节 | $2420$ | $3309$ | $4627$ |
| 声称的 NIST 类别 | 2 | 3 | 5 |

本章自始至终构建中间那组。表中的每个字节长度都由参数集固定，而不是任意选择。下面的代码块根据 FIPS 204 §7.2 为其编码器给出的打包宽度计算 ML-DSA-65 的全部三个长度，并精确复现该列的三个字节大小条目。

在 NIST ACVP 密钥生成测试用例 $26$ 上的一个具体实例固定种子，并复现精确的字节长度。这个代码块派生 KeyGen 从主种子中分离出的三个子种子 $(\rho, \rho', K)$；它不运行完整的密钥生成，完整密钥生成由下面的构造逐步搭建。

```python
import hashlib


# ML-DSA-65 parameters (FIPS 204 Table 1; n is the ring degree, from Section 2.4.1).
n, q, d = 256, 8380417, 13
k, l, eta = 6, 5, 4
gamma_1, omega, lam = 1 << 19, 55, 192


# Bit widths that drive the packed lengths (FIPS 204 Section 7.2 encoders).
t1_bits = (q - 1).bit_length() - d            # 23 - 13 = 10
eta_bits = (2 * eta).bit_length()             # bitlen(8) = 4
gamma1_bits = (2 * gamma_1 - 1).bit_length()  # 20


# Derived byte lengths (FIPS 204 Table 2), computed rather than hard-coded.
c_tilde_len = lam // 4
pk_len = 32 + 32 * t1_bits * k
sk_len = 32 + 32 + 64 + 32 * eta_bits * (k + l) + 32 * d * k
sig_len = c_tilde_len + 32 * gamma1_bits * l + omega + k


# NIST ACVP ML-DSA-65 keyGen test case tcId = 26 seed.
xi = bytes.fromhex(
    "A991FD42B071D49C48AE3E75C647459E0DAAD1E1BA356A04801912D3294BCFF8"
)


# The KeyGen seed expansion: H(xi || k || l) split into (rho, rho', K).
raw = hashlib.shake_256(xi + bytes([k]) + bytes([l])).digest(128)
rho, rho_prime, K = raw[:32], raw[32:96], raw[96:128]


print("pk_len =", pk_len)
print("sk_len =", sk_len)
print("sig_len =", sig_len)
print("c_tilde_len =", c_tilde_len)
print("rho[:8]  =", rho[:8].hex())
print("rho'[:8] =", rho_prime[:8].hex())
print("K[:8]    =", K[:8].hex())
# ==> pk_len = 1952
# ==> sk_len = 4032
# ==> sig_len = 3309
# ==> c_tilde_len = 48
# ==> rho[:8]  = 36db0b5dce98bd19
# ==> rho'[:8] = 3a443ee0b259e6e5
# ==> K[:8]    = 33824e8fa472bead
```

密钥生成器取 $32$ 字节种子 $\xi$，对拼接 $\xi \mathbin\Vert k \mathbin\Vert \ell$ 应用 $H = \text{SHAKE-256}$，挤压出 $128$ 字节。单个字节 $k$ 和 $\ell$ 是等于模块维数的域分隔符。FIPS 204 在最终标准中加入了它们，因此在较早的公开草案下生成的密钥会不同（National Institute of Standards and Technology, 2024a）。前 $32$ 字节成为矩阵种子 $\rho$，接下来的 $64$ 字节成为噪声种子 $\rho'$，最后 $32$ 字节成为签名种子 $K$。种子 $\rho$ 逐字成为公钥的前 $32$ 字节，因此这里派生的 $\rho$ 与该测试用例的 ACVP 公钥的前导字节一致。KeyGen 以及签名和验证路径由 `pytest tests/ch12/test_vectors.py` 对照 NIST 向量检查。夹具位于 `tests/ch12/vectors/ml_dsa_{44,65,87}_acvp.json`，从 NIST ACVP-Server 仓库内置，源提交固定在各文件中。

## <a id="the-ml-dsa-math-preliminaries"></a>ML-DSA 数学预备知识

有六个对象反复出现：环 $R_q$ 及其完整 NTT，Module-LWE 与 Module-SIS 问题，用于公钥压缩的 Power2Round，用于高位承诺的 Decompose，将 MakeHint 与 UseHint 联系起来的提示恒等式，以及驱动拒绝的范数界。

**$(n, q) = (256, 8380417)$ 上的环 $R_q$。** 该环为 $R_q = \mathbb{Z}_{8380417}[x]/(x^{256}+1)$。模数 $q = 8380417 = 2^{23} - 2^{13} + 1$ 是素数（National Institute of Standards and Technology, 2024a）。与 ML-KEM 的 $q = 3329$ 不同，这个 $q$ 满足 $q \equiv 1 \pmod{2n}$：$q - 1 = 8380416 = 8192 \cdot 1023$ 能被 $2n = 512$ 整除，所以 $\mathbb{Z}_q$ 有一个本原 $512$ 次单位根，FIPS 204 固定 $\zeta = 1753$ 作为 ML-DSA 使用的那个。因此多项式 $x^{256} + 1$ 在 $\mathbb{Z}_q$ 上分解为 $256$ 个不同的线性项，

$$
x^{256} + 1 = \prod_{i=0}^{255} \bigl(x - \zeta^{2\,\text{BitRev}_8(i) + 1}\bigr) \pmod q,
$$

所以 NTT 是一个**完整**变换：一个多项式映射到 $256$ 个独立标量，环乘法变成逐系数乘法。这是与 ML-KEM 的结构性差异，后者的 $q$ 只允许一个本原 $256$ 次根，使环分裂为 $128$ 个二次因子，需要一次基例乘法。ML-DSA 更大的 $q$ 换来了更简单的变换。

**Module-LWE 与 Module-SIS。** 第 9 章将 Module-LWE 引入为 Ring-LWE 与扁平 LWE 之间的问题（Langlois &amp; Stehlé, 2015）。ML-DSA 的密钥方程是维数 $(k, \ell)$ 上的 Module-LWE 样本：秘密 $\mathbf{s}_1 \in R_q^\ell$ 和误差 $\mathbf{s}_2 \in R_q^k$ 都是短的，$\mathbf{A} \in R_q^{k \times \ell}$ 是均匀的，公开值是 $\mathbf{t} = \mathbf{A}\mathbf{s}_1 + \mathbf{s}_2$。恢复秘密就是 Module-LWE。

伪造是对偶问题。不知道 $\mathbf{s}_1$ 的伪造者必须产出一个短 $\mathbf{z}$ 和一个挑战 $c$，满足验证关系。在该关系中 $\mathbf{A}\mathbf{z} - c\mathbf{t}$ 不必为零：其高位必须与消息一起哈希回 $c$。然而，对同一承诺在不同挑战下的两个这类伪造，其差是建立在由 $\mathbf{A}$ 和 $\mathbf{t}$ 构成的 $R_q$ 上齐次线性系统的一个短非零解。寻找这类系统的短解就是 Module-SIS（Short Integer Solution）问题，其最坏情况困难性可追溯到 Ajtai 对非结构化情形的归约，以及 Langlois 和 Stehlé 对结构化情形的模块格归约（Ajtai, 1996; Langlois &amp; Stehlé, 2015）。这两个假设族相互独立，ML-DSA 两者都需要。三组参数集通过模块维数 $(k, \ell)$ 同时缩放两个问题，而环 $(n, q)$ 保持不变。

用第 8 章的记号，SIS 实例是一个均匀的 $A \in \mathbb{Z}_q^{m \times n}$ 和一个低于 $q$ 的长度界。解是第 8 章格 $\Lambda_q^\perp(A)$ 在该界内的一个非零向量，即一个非零 $v \in \mathbb{Z}^m$，满足 $A^\top v \equiv 0 \pmod q$ 且 $\|v\|$ 不超过该界（Ajtai, 1996; Micciancio &amp; Regev, 2009, sec. 3）。该界位于 $q$ 之下，因为 $q e_1$（$e_1$ 是第一个单位向量）以长度 $q$ 位于该格中。Module-SIS 用 $R_q$ 替换 $\mathbb{Z}_q$，FIPS 204 以无穷范数度量该解（National Institute of Standards and Technology, 2024a, sec. 3.2）。

第 8 章的对偶攻击是一次 SIS 搜索：它所需的 $\Lambda_q^\perp(A)$ 的短向量就是 LWE 样本矩阵的一个 SIS 解。每个 SIS 解在模 $q$ 下也非零，正如攻击所要求，因为每个条目都能被 $q$ 整除的非零向量长度至少为 $q$。SelfTargetMSIS，即下面注释中的伪造问题，是一种不同的搜索。它的短向量在由 $\mathbf{A}$ 和 $\mathbf{t}$ 构成的矩阵下不必映射为零，其最后一项（一个挑战）必须等于其像与消息一起的哈希（Ducas et al., 2018, sec. 4.1 and 4.2）。

> **注 — FIPS 204 实际假设什么**
>
> 朴素的 Module-SIS 是伪造问题的形状，而不是字面上的假设。FIPS 204 §3.2 指出 ML-DSA 的安全性“基于 $R_q$ 上的 MLWE 问题以及一个称为 SelfTargetMSIS 的 MSIS 非标准变体”，其中挑战被固定为承诺的随机预言机哈希，而不是由对手选择（National Institute of Standards and Technology, 2024a）。第 6 章指出了同一对假设。在随机预言机模型中，SelfTargetMSIS 至少和 Module-SIS 一样难，其中分叉引理归约将任何 SelfTargetMSIS 求解器转化为 Module-SIS 求解器，而强不可伪造性变体也需要朴素 Module-SIS（Ducas et al., 2018）。

**Power2Round：丢弃公钥的低位。** Power2Round 将一个系数 $r \in \mathbb{Z}_q$ 围绕二的幂拆分为高位部分和低位部分（National Institute of Standards and Technology, 2024a 中的算法 35）。记 $r_0 = r \bmod^\pm 2^d$ 为 $(-2^{d-1}, 2^{d-1}]$ 中的居中剩余，它返回 $(r_1, r_0)$ 且 $r = r_1 \cdot 2^d + r_0$。逐系数应用到 $\mathbf{t}$ 上，它产生 $\mathbf{t}_1$（装在公钥中）和 $\mathbf{t}_0$（保留在秘密密钥中）。在 $d = 13$ 时，公钥每个系数存储 $\lceil \log_2 q \rceil - d = 23 - 13 = 10$ 位而非 $23$ 位，公钥大小的大部分缩减正来自这里。居中剩余 $\bmod^\pm$ 是一种代表元位于 $(-\alpha/2, \alpha/2]$ 而非 $[0, \alpha)$ 的归约。它是最小化范数的代表元，也是每个 ML-DSA 界所针对的那个代表元。

**Decompose 与高位承诺。** Decompose 是围绕不同模数 $2\gamma_2$ 的同样拆分（National Institute of Standards and Technology, 2024a 中的算法 36）。它返回 $(r_1, r_0)$，其中 $r = r_1 \cdot 2\gamma_2 + r_0$ 且 $r_0 = r \bmod^\pm 2\gamma_2$，但在上边界 $r - r_0 = q - 1$ 处例外，此时它置 $r_1 = 0$ 且 $r_0 \mathrel{-}= 1$，使 $r_1$ 保持在 $\\{0, \ldots, (q-1)/(2\gamma_2) - 1\\}$ 中。$\text{HighBits}$ 和 $\text{LowBits}$ 是两个输出。签名者对掩码乘积 $\mathbf{w} = \mathbf{A}\mathbf{y}$ 的 $\text{HighBits}(\mathbf{w})$ 作出承诺。窗口 $\gamma_2$ 的选择使高位只取足够少的值，以便紧凑地哈希。在 ML-DSA-65，$(q-1)/(2\gamma_2) = 16$，所以每个高位系数是 $16$ 个值之一，打包进 $4$ 位。

**提示恒等式。** 验证者重算 $\mathbf{w}$ 的一个近似值，但会因截断项 $c\mathbf{t}_0$ 而有偏差，该项它无法计算，因为公钥不携带 $\mathbf{t}_0$。FIPS 204 §6.1 明确指出，丢弃这些位是性能优化而非安全优化，并且低位可以从少量签名中重建，不必视为秘密（National Institute of Standards and Technology, 2024a）。MakeHint 逐系数记录一个位，表示加上扰动 $z$ 是否改变 $r$ 的高位；UseHint 应用该位以恢复校正后的高位（National Institute of Standards and Technology, 2024a 中的算法 39 和 40）。起支配作用的恒等式是

$$
\text{UseHint}\bigl(\text{MakeHint}(z, r),\, r\bigr) = \text{HighBits}(r + z) \quad \text{whenever } \|z\|_\infty \le \gamma_2.
$$

该界正是单个位足够的原因：在窗口内，加上 $z$ 最多使高位部分移动 $\pm 1$，因此一位“高位是否变化，以及朝哪个方向变化”就是完整信息，方向从 $r_0$ 的符号读出。Sign 通过拒绝强制 $\|c\mathbf{t}_0\|_\infty < \gamma_2$，因此这个界对提示所校正的项始终成立。该恒等式在下面舍入代码块的 $20{,}000$ 个随机对上验证，并由 `tests/ch12/test_mldsa_rounding.py` 固定。

**范数界与拒绝。** ML-DSA 在居中代表元上使用无穷范数 $\|\cdot\|_\infty$。挑战 $c$ 恰好有 $\tau$ 个系数等于 $\pm 1$，其余为零，所以 $\|c\mathbf{s}_1\|_\infty \le \tau \eta = \beta$（每个输出系数是最多 $\tau$ 个秘密系数的带符号和，每个系数被 $\eta$ 界定）。这个 $\beta = \tau\eta$ 就是盒裕度。签名者仅当 $\|\mathbf{z}\|_\infty < \gamma_1 - \beta$ 时接受 $\mathbf{z}$，无论秘密如何，这个盒都位于平移后的盒 $\mathbf{y} + c\mathbf{s}_1$ 内。因此每个秘密都能到达每个被接受的 $\mathbf{z}$，每个都恰好来自一个掩码 $\mathbf{y} = \mathbf{z} - c\mathbf{s}_1$，正如上面的标量模型所示。

签名者还要求 $\|\mathbf{r}_0\|_\infty < \gamma_2 - \beta$，这样 $\mathbf{w} - c\mathbf{s}_2$ 的低位部分就无法越过高位边界。在 ML-DSA-65，$\beta = 49 \cdot 4 = 196$。这两个拒绝测试是 Sign 的第一个中止点，期望重启次数的通常估计由它们切掉的盒的比例得出（Ducas et al., 2018; Lyubashevsky, 2012）。

## <a id="step-by-step-construction"></a>逐步构建

该构造从字节级原语向外走到 KeyGen、Sign 和 Verify。内联代码块只使用 numpy 和 hashlib，因此可以独立运行。完整实现位于 `solutions/ch12-mldsa/`。最终组装代码块导入该包来运行端到端签名，因为 KeyGen、Sign 和 Verify 例程太大，无法完整地内联复现。

### <a id="serialization-simplebitpack-and-bitpack"></a>序列化：SimpleBitPack 与 BitPack

ML-DSA 放到线上的每个多项式，都是长度 $256$ 的系数向量在特定字段宽度下的小端位打包（National Institute of Standards and Technology, 2024a, sec. 7.1）。并非线上的一切都是多项式。对象编码器把公钥构造成原始种子 $\rho$ 后接打包的 $t_1$。签名是原始挑战字节 $\tilde{c}$，然后是打包的 $z$，然后是提示编码（National Institute of Standards and Technology, 2024a, sec. 7.2）。提示在多项式一侧也是例外，因为 $\text{HintBitPack}$ 写出非零系数的位置，而不是为每个系数写固定宽度字段。两个原语完成打包。$\text{SimpleBitPack}(w, b)$ 用每个 $\text{bitlen}(b)$ 位打包 $[0, b]$ 中的无符号系数。$\text{BitPack}(w, a, b)$ 用 $\text{bitlen}(a + b)$ 位存储无符号值 $b - w_i$，从而打包 $[-a, b]$ 中的带符号系数。两者都把系数 $i$ 放进一个大整数的位位置 $[i \cdot \text{width}, (i+1) \cdot \text{width})$，并用 `int.to_bytes(..., "little")` 输出，这与 ML-KEM 序列化器在 $d = 12$ 时使用的惯用法相同。

```python
import numpy as np




def bitlen(m):
    return m.bit_length()




def bit_pack(w, a, b):
    width = bitlen(a + b)
    mask = (1 << width) - 1
    big = 0
    for i in range(256):
        big |= ((b - int(w[i])) & mask) << (i * width)
    return big.to_bytes(32 * width, "little")




def bit_unpack(v, a, b):
    width = bitlen(a + b)
    big = int.from_bytes(v, "little")
    mask = (1 << width) - 1
    return np.array([b - ((big >> (i * width)) & mask) for i in range(256)],
                    dtype=np.int64)




# The response z packs at (a, b) = (gamma_1 - 1, gamma_1) for ML-DSA-65,
# so each coefficient uses bitlen(2*gamma_1 - 1) = 20 bits.
gamma_1 = 1 << 19
rng = np.random.default_rng(seed=20260723)
z = rng.integers(-(gamma_1 - 1), gamma_1 + 1, size=256, dtype=np.int64)
packed = bit_pack(z, gamma_1 - 1, gamma_1)
recovered = bit_unpack(packed, gamma_1 - 1, gamma_1)
print("bits per coefficient =", bitlen(2 * gamma_1 - 1))
print("packed length =", len(packed))
print("round trip equal =", bool(np.array_equal(recovered, z)))
# ==> bits per coefficient = 20
# ==> packed length = 640
# ==> round trip equal = True
```

存储值 $b - w_i$ 将有符号范围 $[-a, b]$ 映射到无符号范围 $[0, a+b]$，因此打包器永远不必编码符号位，`bit_unpack` 通过从 $b$ 中减去来反转它。签名的响应向量 $\mathbf{z}$ 有 $\ell$ 个多项式，每个 $20$ 位，得到 $5 \cdot 640 = 3200$ 字节，构成 $3309$ 字节签名的主体。提示有自己的稀疏格式 HintBitPack，它逐个多项式列出集合位置，后跟 $k$ 个累积结束标记。它的解码器是唯一可以拒绝的序列化器：当位置不是严格递增、结束标记越界或未使用的槽非零时，返回 FIPS 204 的 $\bot$。这种拒绝正是使提示格式错误的签名验证失败的原因，并由 `tests/ch12/test_mldsa_encode.py` 检验。

### <a id="hash-derivations-from-a-single-shake"></a>从单个 SHAKE 派生哈希

ML-DSA 只使用 SHAKE，不需要 ML-KEM 那套 $H$、$G$、PRF、XOF 和 $J$ 的动物园（National Institute of Standards and Technology, 2024a, sec. 3.7）。SHAKE-256 是通用哈希 $H$，按步骤需要的输出长度调用；SHAKE-128 是可扩展输出，用于扩充公开矩阵。每个派生都是对域分隔字节串的一次 $H$ 调用：KeyGen 种子拆分、公钥转录 $\text{tr} = H(\text{pk}, 64)$、消息代表元 $\mu = H(\text{tr} \mathbin\Vert M', 64)$、每次签名的掩码种子 $\rho'' = H(K \mathbin\Vert \text{rnd} \mathbin\Vert \mu, 64)$，以及挑战哈希 $\tilde c = H(\mu \mathbin\Vert \text{w1Encode}(\mathbf{w}_1), \lambda/4)$。

```python
import hashlib




def H(data, outlen):
    return hashlib.shake_256(data).digest(outlen)




def integer_to_bytes(x, length):
    return x.to_bytes(length, "little")




# ML-DSA-65 module shape.
k, l = 6, 5


# KeyGen seed split: (rho, rho', K) = H(xi || k || l, 128).
xi = bytes.fromhex(
    "A991FD42B071D49C48AE3E75C647459E0DAAD1E1BA356A04801912D3294BCFF8"
)
raw = H(xi + integer_to_bytes(k, 1) + integer_to_bytes(l, 1), 128)
rho, rho_prime, K = raw[:32], raw[32:96], raw[96:128]


# The public-key transcript tr = H(pk, 64), the message representative
# mu = H(tr || M', 64), and the per-signature mask seed rho'' = H(K || rnd || mu, 64).
pk_stub = bytes(1952)                       # length of a real ML-DSA-65 pk
tr = H(pk_stub, 64)
m_prime = integer_to_bytes(0, 1) + integer_to_bytes(0, 1) + b"sign me"
mu = H(tr + m_prime, 64)
rho_dprime = H(K + bytes(32) + mu, 64)      # rnd = 0^32 is the deterministic variant


print("H is SHAKE256 :", H(b"", 32) == hashlib.shake_256(b"").digest(32))
print("len(rho, rho', K) =", (len(rho), len(rho_prime), len(K)))
print("len(tr, mu, rho'') =", (len(tr), len(mu), len(rho_dprime)))
print("mu[:8] =", mu[:8].hex())
# ==> H is SHAKE256 : True
# ==> len(rho, rho', K) = (32, 64, 32)
# ==> len(tr, mu, rho'') = (64, 64, 64)
# ==> mu[:8] = 5cc3785bc60dd808
```

实际签名的消息是 $\mu$，而不是原始消息 $M$。内部消息 $M'$ 是按上下文串框定的 $M$，即 $M' = 0x00 \mathbin\Vert |\text{ctx}| \mathbin\Vert \text{ctx} \mathbin\Vert M$。这里上下文为空，所以 $M'$ 是两个零字节后跟消息。随机化因子 $\text{rnd}$ 是 $32$ 字节：在对冲（hedged）变体中随机，在确定性变体中全为零。对冲是 FIPS 204 的默认设置，它防止通过重签同一消息并比较输出而施加的故障攻击。确定性变体是没有新鲜随机性可供签名时使用的许可替代方案（National Institute of Standards and Technology, 2024a）。ACVP 向量固定的是确定性形式，因此本章始终以 $\text{rnd} = 0^{32}$ 签名。

### <a id="sampling-sampleinball-expanda-expands-expandmask"></a>采样：SampleInBall、ExpandA、ExpandS、ExpandMask

ML-DSA 中每个结构化值都从 SHAKE 流中挤压出来并经过过滤（National Institute of Standards and Technology, 2024a, sec. 7.3）。出现四个采样器。ExpandA（SHAKE-128）直接在 NTT 域中填充矩阵 $\hat{\mathbf{A}}$，拒绝任何解码为 $\ge q$ 的值的三个字节读取。ExpandS（SHAKE-256）填充短秘密向量，拒绝映射到 $[-\eta, \eta]$ 的小窗口之外的半字节。ExpandMask 不拒绝；它将固定数量的字节位解包到掩码范围 $(-\gamma_1, \gamma_1]$。SampleInBall 构建挑战 $c$：恰好 $\tau$ 个系数设为 $\pm 1$，其余为零，由流驱动的 Fisher-Yates 式交换放置，符号取自前八个挤压出的字节。

```python
import hashlib
import numpy as np




def sample_in_ball(rho, tau):
    xof = hashlib.shake_256(rho)
    need = 8
    stream = xof.digest(need)
    signs = int.from_bytes(stream[:8], "little")
    c = np.zeros(256, dtype=np.int64)
    pos = 8
    for i in range(256 - tau, 256):
        while True:
            if pos >= len(stream):
                need += 168
                stream = xof.digest(need)
            j = stream[pos]
            pos += 1
            if j <= i:
                break
        c[i] = c[j]
        bit = (signs >> (i + tau - 256)) & 1
        c[j] = -1 if bit else 1
    return c




# ML-DSA-65: tau = 49 nonzero coefficients, challenge seed c-tilde is 48 bytes.
tau = 49
c = sample_in_ball(bytes(range(48)), tau)
print("challenge length =", int(c.shape[0]))
print("nonzero coefficients =", int(np.count_nonzero(c)))
print("values are +-1 only =", set(int(x) for x in c) == {-1, 0, 1})
print("sum of coefficients =", int(c.sum()))
# ==> challenge length = 256
# ==> nonzero coefficients = 49
# ==> values are +-1 only = True
# ==> sum of coefficients = 3
```

循环让 $i$ 从 $256 - \tau$ 运行到 $255$。每一步读取字节直到找到一个位置 $j \le i$，把 $j$ 处的内容移到位置 $i$（位置 $i$ 仍为零，因为之前每一步只写入不大于其自身较小 $i$ 的位置），并在 $j$ 处写入一个新的 $\pm 1$。每次迭代恰好增加一个非零系数，无论流中包含什么：如果 $j$ 已持有 $\pm 1$，它被带到 $i$，而 $j$ 被重新赋号；如果 $j$ 为零，它成为新的 $\pm 1$。因此该构造保证恰好 $\tau$ 个非零系数。带符号和依赖于数据（这里是 $3$，意味着 $49$ 个中有 $26$ 个是 $+1$）。SampleInBall 固定的是数量和幅值，而不是和。一个具有 $\tau$ 个非零 $\pm 1$ 系数的挑战有无穷范数 $1$ 和 1-范数 $\tau$，这正是将 $c\mathbf{s}_1$ 和 $c\mathbf{s}_2$ 界定为 $\beta = \tau\eta$ 的原因。

### <a id="the-full-ntt-at-256-8380417"></a>(256, 8380417) 上的完整 NTT

因为 $q \equiv 1 \pmod{2n}$，ML-DSA 的 NTT 是完整的负循环变换，而不是 ML-KEM 的部分变换（National Institute of Standards and Technology, 2024a, sec. 7.5）。正向变换是使用位反转旋转因子 $\text{zetas}[k] = \zeta^{\text{BitRev}_8(k)} \bmod q$ 的时域抽取（Cooley-Tukey）蝶形；逆变换是使用取反旋转因子的 Gentleman-Sande 蝶形，随后用 $n^{-1} = 8347681 \bmod q$ 进行一次缩放。NTT 域中的乘法就是普通的逐系数乘法，没有基例乘法，因为 $x^{256}+1$ 的每个因子都是线性的。

```python
import numpy as np


Q = 8380417
N = 256
ZETA = 1753
N_INV = pow(N, -1, Q)




def bit_rev_8(k):
    r = 0
    for _ in range(8):
        r = (r << 1) | (k & 1)
        k >>= 1
    return r




ZETAS = [pow(ZETA, bit_rev_8(k), Q) for k in range(256)]




def ntt(w):
    w_hat = (np.asarray(w, dtype=np.int64) % Q).copy()
    m = 0
    length = 128
    while length >= 1:
        start = 0
        while start < N:
            m += 1
            zeta = ZETAS[m]
            for j in range(start, start + length):
                t = (zeta * int(w_hat[j + length])) % Q
                w_hat[j + length] = (int(w_hat[j]) - t) % Q
                w_hat[j] = (int(w_hat[j]) + t) % Q
            start += 2 * length
        length //= 2
    return w_hat




def ntt_inverse(w_hat):
    w = (np.asarray(w_hat, dtype=np.int64) % Q).copy()
    m = 256
    length = 1
    while length < N:
        start = 0
        while start < N:
            m -= 1
            zeta = (-ZETAS[m]) % Q
            for j in range(start, start + length):
                t = int(w[j])
                w[j] = (t + int(w[j + length])) % Q
                w[j + length] = (zeta * (t - int(w[j + length]))) % Q
            start += 2 * length
        length *= 2
    return np.array([(N_INV * int(w[j])) % Q for j in range(N)], dtype=np.int64)




def multiply_ntts(a_hat, b_hat):
    return np.array([(int(a_hat[i]) * int(b_hat[i])) % Q for i in range(N)],
                    dtype=np.int64)




def schoolbook(a, b):
    out = [0] * N
    for i in range(N):
        ai = int(a[i])
        for j in range(N):
            k = i + j
            prod = ai * int(b[j])
            if k < N:
                out[k] = (out[k] + prod) % Q
            else:                      # X^256 = -1: wrap with a sign flip
                out[k - N] = (out[k - N] - prod) % Q
    return np.array(out, dtype=np.int64)




rng = np.random.default_rng(seed=20260723)
f = rng.integers(0, Q, size=N, dtype=np.int64)
g = rng.integers(0, Q, size=N, dtype=np.int64)
prod_ntt = ntt_inverse(multiply_ntts(ntt(f), ntt(g)))
prod_school = schoolbook(f, g)
print("N_INV =", N_INV)
print("ZETAS[1] =", ZETAS[1])
print("NTT product equals schoolbook =", bool(np.array_equal(prod_ntt, prod_school)))
# ==> N_INV = 8347681
# ==> ZETAS[1] = 4808194
# ==> NTT product equals schoolbook = True
```

正向 NTT、逆向 NTT 和逐系数乘法在构造上就是正确的，而教科书式（schoolbook）交叉检查是独立的计算路径：像 `ntt(f) == ntt(f)` 这样的同义反复检查什么也抓不到。值 $\text{ZETAS}[1] = 4808194$ 是蝶形消耗的第一个旋转因子，在 `tests/ch12/test_mldsa_ntt.py` 中对照 FIPS 204 表固定，同时固定的还有 $\text{ZETAS}[128] = \zeta = 1753$。两者都是地标式的检查，而不是完整测试：错误的根会改变它们，任何到达索引 1 或 128 的位反转错误也会改变它们，但局限于其他位置的错误会让两者都保持不变。缩放因子 $n^{-1} = 8347681$ 在逆变换末尾应用一次，而 ML-KEM 的部分 NTT 用 $128^{-1}$ 缩放，因为它把环分裂成 $128$ 个因子。

### <a id="power2round-decompose-and-the-hint"></a>Power2Round、Decompose 与提示

舍入算子在 $[0, q)$ 中的整数上逐系数定义（National Institute of Standards and Technology, 2024a 中的算法 35 至 40）。Power2Round 丢弃低 $d$ 位；Decompose 围绕 $2\gamma_2$ 拆分；MakeHint 和 UseHint 携带一位校正。下面的代码块定义全部四个标量核心，检查 Power2Round 重构其输入，并在 $20{,}000$ 个随机对上检查提示恒等式。

```python
import numpy as np


Q = 8380417
D = 13




def mod_pm(r, alpha):
    m = r % alpha
    return m - alpha if m > alpha // 2 else m




def power2round(r):
    r %= Q
    r0 = mod_pm(r, 1 << D)
    return (r - r0) >> D, r0




def decompose(r, gamma2):
    r %= Q
    r0 = mod_pm(r, 2 * gamma2)
    if r - r0 == Q - 1:
        return 0, r0 - 1
    return (r - r0) // (2 * gamma2), r0




def high_bits(r, gamma2):
    return decompose(r, gamma2)[0]




def make_hint(z, r, gamma2):
    return 1 if high_bits(r, gamma2) != high_bits((r + z) % Q, gamma2) else 0




def use_hint(h, r, gamma2):
    m = (Q - 1) // (2 * gamma2)
    r1, r0 = decompose(r, gamma2)
    if h == 1:
        return (r1 + 1) % m if r0 > 0 else (r1 - 1) % m
    return r1




gamma_2 = (Q - 1) // 32     # ML-DSA-65/87 low-order window


# Power2Round splits a public coefficient into a top part and the dropped d bits.
t = 4211255
t1, t0 = power2round(t)
print("power2round(t) = (t1, t0) =", (t1, t0))
print("t1 * 2^d + t0 == t :", t1 * (1 << D) + t0 == t)


# The hint lets a verifier that knows r and the hint recover HighBits(r + z)
# whenever the perturbation z stays within the low-order window gamma_2.
# UseHint decomposes r itself and branches on the sign of the low part.
rng = np.random.default_rng(seed=7)
ok = True
for _ in range(20000):
    r = int(rng.integers(0, Q))
    z = int(rng.integers(-gamma_2, gamma_2 + 1))
    if use_hint(make_hint(z, r, gamma_2), r, gamma_2) != high_bits((r + z) % Q, gamma_2):
        ok = False
        break
print("UseHint(MakeHint(z, r), r) == HighBits(r + z) for |z| <= gamma_2 :", ok)
# ==> power2round(t) = (t1, t0) = (514, 567)
# ==> t1 * 2^d + t0 == t : True
# ==> UseHint(MakeHint(z, r), r) == HighBits(r + z) for |z| <= gamma_2 : True
```

重构 $t_1 \cdot 2^d + t_0 = 514 \cdot 8192 + 567 = 4211255$ 精确恢复输入，这是 Power2Round 保证的不变量。提示恒等式对全部 $20{,}000$ 个对成立，因为扰动保持在窗口 $\gamma_2$ 内。练习会问在 $\|z\|_\infty = \gamma_2 + 1$ 处会发生什么，在那里单个位不再足够。UseHint 从低位部分 $r_0$ 的符号读出校正方向：正的 $r_0$ 意味着系数刚好位于边界之下，加上 $z$ 把它推上去，所以高位部分递增；非正的 $r_0$ 意味着它递减。模数 $m = (q-1)/(2\gamma_2)$ 循环地环绕高位部分，使范围顶部的边界情形与 Decompose 的边界规则保持一致。

### <a id="keygen"></a>密钥生成（KeyGen）

KeyGen 扩展种子、抽取秘密、形成 Module-LWE 样本并截断它。它从 $\xi$ 派生 $(\rho, \rho', K)$，直接从 NTT 域中的 $\rho$ 扩展 $\hat{\mathbf{A}}$，并用 ExpandS 从 $\rho'$ 抽取 $(\mathbf{s}_1, \mathbf{s}_2)$。它计算 $\mathbf{t} = \mathbf{A}\mathbf{s}_1 + \mathbf{s}_2$（矩阵乘积在 NTT 域中运行并返回），应用 Power2Round 得到 $(\mathbf{t}_1, \mathbf{t}_0)$，并打包 $\text{pk} = \rho \mathbin\Vert \text{SimpleBitPack}(\mathbf{t}_1)$ 和 $\text{sk} = \rho \mathbin\Vert K \mathbin\Vert \text{tr} \mathbin\Vert \text{BitPack}(\mathbf{s}_1) \mathbin\Vert \text{BitPack}(\mathbf{s}_2) \mathbin\Vert \text{BitPack}(\mathbf{t}_0)$，其中 $\text{tr} = H(\text{pk}, 64)$。

密钥方程是唯一的新代数，在环次数 $n = 1$ 时最容易看出，此时每个环元素都是单个整数，模块变成 $\mathbb{Z}_q$ 上的普通矩阵算术。下面的代码块在 $(k, \ell) = (2, 2)$ 处运行 $\mathbf{t} = \mathbf{A}\mathbf{s}_1 + \mathbf{s}_2$，并用真实的 $d = 13$ 截断，使用与完整方案相同的 $q$ 和 Power2Round。

```python
import numpy as np


Q = 8380417
D = 13




def mod_pm(r, alpha):
    m = r % alpha
    return m - alpha if m > alpha // 2 else m




def power2round(r):
    r %= Q
    r0 = mod_pm(r, 1 << D)
    return (r - r0) >> D, r0




# The ML-DSA key equation t = A s1 + s2, shown at ring degree n = 1 so each
# ring element is a single integer in Z_q. Module shape (k, l) = (2, 2), secret
# coefficients drawn from [-eta, eta] with eta = 4. The real scheme runs the
# same equation over degree-255 polynomials with A expanded from rho.
rng = np.random.default_rng(seed=204)
A = rng.integers(0, Q, size=(2, 2), dtype=np.int64)
s1 = rng.integers(-4, 5, size=2, dtype=np.int64)
s2 = rng.integers(-4, 5, size=2, dtype=np.int64)
t = (A @ s1 + s2) % Q


# Power2Round drops the low d = 13 bits of t; the public key ships t1 only.
t1 = np.empty(2, dtype=np.int64)
t0 = np.empty(2, dtype=np.int64)
for i in range(2):
    t1[i], t0[i] = power2round(int(t[i]))


print("t  =", [int(x) for x in t])
print("t1 =", [int(x) for x in t1])
print("reconstructs t :",
      all(int(t1[i]) * (1 << D) + int(t0[i]) == int(t[i]) for i in range(2)))
print("t0 within (-2^12, 2^12] :",
      bool(np.all((t0 > -(1 << (D - 1))) & (t0 <= (1 << (D - 1))))))
# ==> t  = [2613718, 1033595]
# ==> t1 = [319, 126]
# ==> reconstructs t : True
# ==> t0 within (-2^12, 2^12] : True
```

公钥传送 $\mathbf{t}_1$（这里是 $[319, 126]$），并把 $\mathbf{t}_0$ 保留在秘密密钥中。验证者重构 $\mathbf{t}_1 \cdot 2^d$，它与真实 $\mathbf{t}$ 相差被丢弃的 $\mathbf{t}_0$，每个系数以 $2^{d-1} = 4096$ 为界。这个差距正是提示在验证期间校正的东西。由于低位是最不重要的位，丢弃它们不会在安全上给公钥带来任何损失：Dilithium 的安全性分析假设公钥是完整的 $\mathbf{t}$ 而非截断的 $\mathbf{t}_1$，因此隐藏 $\mathbf{t}_0$ 并不是保护密钥的原因（Ducas et al., 2018）。FIPS 204 只把 $\mathbf{t}_0$ 保留在秘密密钥中，好让签名者能计算提示，而不是因为它在 Module-LWE 意义上是秘密的（National Institute of Standards and Technology, 2024a）。

### <a id="sign-the-rejection-sampling-abort-loop"></a>签名：拒绝采样中止循环

Sign 就是带中止的 Fiat-Shamir 循环。它解码秘密密钥，计算 $\mu = H(\text{tr} \mathbin\Vert M', 64)$ 和掩码种子 $\rho'' = H(K \mathbin\Vert \text{rnd} \mathbin\Vert \mu, 64)$，然后循环。每次迭代：

1. 从 $\rho''$ 和一个计数器 $\kappa$ 扩展新的掩码 $\mathbf{y} \in R_q^\ell$，并把 $\kappa$ 增加 $\ell$，以便下一次尝试读取新的一块子种子。
2. 计算承诺 $\mathbf{w} = \mathbf{A}\mathbf{y}$ 及其高位 $\mathbf{w}_1 = \text{HighBits}(\mathbf{w})$。
3. 派生挑战 $\tilde c = H(\mu \mathbin\Vert \text{w1Encode}(\mathbf{w}_1), \lambda/4)$ 和 $c = \text{SampleInBall}(\tilde c)$。
4. 形成响应 $\mathbf{z} = \mathbf{y} + c\mathbf{s}_1$ 和低位部分 $\mathbf{r}_0 = \text{LowBits}(\mathbf{w} - c\mathbf{s}_2)$。
5. 如果 $\|\mathbf{z}\|_\infty \ge \gamma_1 - \beta$ 或 $\|\mathbf{r}_0\|_\infty \ge \gamma_2 - \beta$，则拒绝并重启。
6. 构建提示 $\mathbf{h} = \text{MakeHint}(-c\mathbf{t}_0,\, \mathbf{w} - c\mathbf{s}_2 + c\mathbf{t}_0)$，如果 $\|c\mathbf{t}_0\|_\infty \ge \gamma_2$ 或提示的置位超过 $\omega$ 个，则拒绝。
7. 否则输出 $\sigma = (\tilde c, \mathbf{z}, \mathbf{h})$。

第 5 步中的两个拒绝测试正是“带中止”设计的全部要点。第一个把 $\mathbf{z}$ 保持在这样一个盒内：其分布与 $\mathbf{s}_1$ 无关；第二个使 $\mathbf{w} - c\mathbf{s}_2$ 的低位部分离边界足够远，从而其高位等于 $\mathbf{w}$ 的高位。第 6 步的测试使提示可被单个位校正，并保持在其稀疏预算 $\omega$ 内。每次被拒绝的尝试都被完整丢弃：除了前进的计数器 $\kappa$（它只读取新鲜随机性）之外，没有任何部分状态带到下一次迭代。

![ML-DSA 签名中止循环。](../figures/ch12-fig1.svg)

*图 12.1。ML-DSA 签名循环，显示使其成为带中止的 Fiat-Shamir 的两个拒绝门。一次尝试采样新掩码 `y`，承诺 `HighBits(A y)`，通过哈希承诺与消息派生挑战 `c`，并形成响应 `z = y + c s1`。第一个门在 `z` 或低位部分 `r0` 离开其安全盒时拒绝；第二个门在提示项 `c t0` 太大或提示超过其预算 `omega` 时拒绝。被拒绝的尝试用新掩码重启；被接受的尝试输出签名。*

该图使循环结构清晰可见。两个门位于不同位置，因为它们守护不同的东西。第一个门同时守护两个性质：它对 $\mathbf{z}$ 的界通过拒绝任何分布会依赖 $\mathbf{s}_1$ 的响应来保护零知识，它对 $\mathbf{r}_0$ 的界通过使 $\mathbf{w} - c\mathbf{s}_2$ 的低位部分避开高位边界来保护正确性。循环经过的期望次数很小且公开。绝不能泄露的是任何关于被丢弃尝试的信息。

### <a id="verify-recomputing-the-commitment-through-usehint"></a>验证：通过 UseHint 重算承诺

Verify 解码 $(\tilde c, \mathbf{z}, \mathbf{h})$，如果提示解码返回 $\bot$ 便立即拒绝。它重算近似承诺

$$
\mathbf{w}'_{\text{approx}} = \mathbf{A}\mathbf{z} - c \cdot \mathbf{t}_1 \cdot 2^d,
$$

它展开为 $\mathbf{w} - c\mathbf{s}_2 + c\mathbf{t}_0$：代入 $\mathbf{A}\mathbf{z} = \mathbf{w} + c\mathbf{A}\mathbf{s}_1 = \mathbf{w} + c(\mathbf{t} - \mathbf{s}_2)$ 和 $c\mathbf{t}_1 2^d = c(\mathbf{t} - \mathbf{t}_0)$ 会消去 $c\mathbf{t}$ 项。应用 $\mathbf{w}'_1 = \text{UseHint}(\mathbf{h}, \mathbf{w}'_{\text{approx}})$ 用提示位撤销 $c\mathbf{t}_0$ 扰动，恢复 $\text{HighBits}(\mathbf{w} - c\mathbf{s}_2)$，它等于 $\mathbf{w}_1$，因为签名者拒绝了任何 $\mathbf{r}_0$ 太大的尝试。Verify 然后重算 $\tilde c' = H(\mu \mathbin\Vert \text{w1Encode}(\mathbf{w}'_1), \lambda/4)$，并当且仅当 $\|\mathbf{z}\|_\infty < \gamma_1 - \beta$ 且 $\tilde c' = \tilde c$ 时接受。

端到端代码块导入从零实现的包，在 ML-DSA-65 上运行 KeyGen、Sign 和 Verify，并确认对签名的一个字节篡改会被拒绝。它使用 ACVP tcId=26 种子生成密钥，并用确定性 $\text{rnd} = 0^{32}$ 签名。

```python
import sys


sys.path.insert(0, "solutions/ch12-mldsa/src")
from mldsa.params import ML_DSA_65
from mldsa.ml_dsa import (
    ml_dsa_keygen_internal,
    ml_dsa_sign_internal,
    ml_dsa_verify_internal,
)


# The from-scratch package assembles the primitives above into the three
# operations. KeyGen expands a 32-byte seed; Sign runs the abort loop; Verify
# recomputes the commitment through UseHint. These are the internal (explicit
# seed and rnd) variants the ACVP vectors drive.
xi = bytes.fromhex(
    "A991FD42B071D49C48AE3E75C647459E0DAAD1E1BA356A04801912D3294BCFF8"
)
pk, sk = ml_dsa_keygen_internal(ML_DSA_65, xi)


# M' is the internal message: 0x00 || len(ctx) || ctx || message, empty context.
m_prime = bytes([0, 0]) + b"the abort loop terminates"
sigma = ml_dsa_sign_internal(ML_DSA_65, sk, m_prime, bytes(32))


good = ml_dsa_verify_internal(ML_DSA_65, pk, m_prime, sigma)
tampered = bytes([sigma[0] ^ 0x01]) + sigma[1:]
bad = ml_dsa_verify_internal(ML_DSA_65, pk, m_prime, tampered)


print("pk, sk, sig lengths =", (len(pk), len(sk), len(sigma)))
print("honest signature verifies =", good)
print("tampered signature verifies =", bad)
# ==> pk, sk, sig lengths = (1952, 4032, 3309)
# ==> honest signature verifies = True
# ==> tampered signature verifies = False
```

被篡改的签名翻转 $\tilde c$ 的一个字节，因此验证者采样到不同的挑战 $c$，重算出不同的 $\mathbf{w}'_1$，并发现 $\tilde c' \ne \tilde c$。改为篡改响应 $\mathbf{z}$ 会触发范数检查或挑战重算；篡改提示会触发 HintBitUnpack 的 $\bot$ 路径或重算的高位。这些拒绝路径中的每一条都由 `tests/ch12/test_mldsa_sign.py` 中针对每个参数集的篡改测试在全部三组上检验。这些是选定的字节翻转、错误消息和错误密钥，因此它们表明所展示的篡改会被拒绝，而不是表明任何签名的任何修改都无法验证。那个更强的陈述是构造及其所述假设的性质，而不是有限测试集能确立的东西。参考实现是玩具代码：它用普通的 `==` 比较 $\tilde c$。部署的签名者必须在常数时间内运行每个依赖秘密的步骤，这是密码分析一节会回到的要点。在通常情形，每个验证输入都是公开的，比较不处理任何机密。FIPS 204 §3.6.3 将消息、签名和公钥列为某些应用需要保密的输入，它要求的是在不再需要时销毁潜在敏感的中间数据（National Institute of Standards and Technology, 2024a）。常数时间比较是本书针对该情形给出的实现建议。标准中任何地方都没有使用这个短语。

## <a id="cryptanalysis-and-known-attacks"></a>密码分析与已知攻击

ML-DSA 为 ML-DSA-44、ML-DSA-65 和 ML-DSA-87 声称 NIST 安全类别 2、3 和 5（National Institute of Standards and Technology, 2024a）。这些类别根据攻击所需的资源相对于对通用原语的参考攻击来给方案评级，其中类别 2 和 4 使用哈希碰撞参考问题，类别 1、3 和 5 使用针对 AES 的密钥恢复。两个独立的攻击设定参数，每个假设一个。

密钥恢复是 Module-LWE。能从 $(\mathbf{A}, \mathbf{t})$ 恢复 $\mathbf{s}_1$ 的攻击者将持有签名密钥。代价是求解 Module-LWE 实例的代价，CRYSTALS-Dilithium 设计论文用与设定 ML-KEM 参数相同的核心-SVP 方法学来估算（Ducas et al., 2018, sec. 4.3）。第 13 章构建该估计器并端到端运行，先针对 ML-KEM 的 Module-LWE 实例，再针对 ML-DSA 的实例，从 Kannan 嵌入经过核心-SVP 代价模型直到 NIST 类别下限。简短版本是：模块维数 $(k, \ell)$ 就是安全杠杆，正如模块秩对 ML-KEM 那样。

伪造是 Module-SIS。没有密钥的伪造者必须展示一个短 $\mathbf{z}$ 和一个满足验证关系的挑战 $c$。由于 $\mathbf{z}$ 受 $\gamma_1 - \beta$ 范数界约束，且 $c$ 是稀疏的 $\pm 1$ 向量，伪造就是一个短向量。它在由 $\mathbf{A}$ 和 $\mathbf{t}$ 构成的矩阵下的像与消息哈希后，回给出它自己的挑战。其代价是相应 SelfTargetMSIS 实例的代价，在经典随机预言机模型中至少和 Module-SIS 一样难，通过一个非紧归约（Ducas et al., 2018, sec. 4）。提示预算 $\omega$ 和界 $\beta$ 在此起作用：它们限制伪造者在最后几个系数中拥有的松弛量，FIPS 204 设定它们使 SIS 实例保持与目标类别一样难。

这两个攻击就是 ML-DSA 需要两个假设而 ML-KEM 只需要一个的原因。证明通过不同的门倚赖两者：密钥恢复是 Module-LWE 实例，伪造归约到 SelfTargetMSIS，具体估计将其定价为 Module-SIS 实例。失去任一假设都会移除相应的保证。

拒绝循环是实现中最敏感的点。迭代次数是公开的，不泄露任何东西，因为接受区域不依赖秘密（Lyubashevsky, 2012）。危险在于被拒绝的值。每个被丢弃的 $\mathbf{z}$ 以及每个中间量 $c\mathbf{s}_1$、$c\mathbf{s}_2$、$c\mathbf{t}_0$ 都依赖秘密，因此泄露某个系数是否接近拒绝边界、或泄露范数检查时序的侧信道，会给攻击者一个关于秘密的带噪视图。

FIPS 204 §3.6.3 要求实现一俟不再需要就销毁任何潜在敏感的中间数据，并补充说在某些情形（其中包括确定性签名）必须格外小心侧信道和故障攻击（National Institute of Standards and Technology, 2024a）。依赖秘密步骤（对 $\mathbf{z}$、$\mathbf{r}_0$ 和 $c\mathbf{t}_0$ 的范数比较、提示构建，以及每个触及 $\mathbf{s}_1$、$\mathbf{s}_2$、$\mathbf{t}_0$ 或掩码 $\mathbf{y}$ 的算术步骤）的常数时间执行是满足该要求的公认方式。本章用于签名的确定性变体正是带有警示的那个：§3.4 说在侧信道攻击令人担忧且无法以其他方式缓解的平台上不应使用它。

需要量子随机预言机模型（QROM）中 Fiat-Shamir 变换的安全性，才能声称对量子对手（而不仅是经典对手）的 EUF-CMA（Goldwasser et al., 1988）。对 ML-DSA，它依赖 Kiltz、Lyubashevsky 和 Schaffner 的 QROM 分析，FIPS 204 §3.2 为 SelfTargetMSIS 引用了该分析（Kiltz et al., 2018; National Institute of Standards and Technology, 2024a）。第 33 章的“三动 sigma 与 Fiat-Shamir”一节描述了该分析，以及它与变换的一般 QROM 结果有何不同。Barbosa 等和 Devevey 等后来在该分析中发现了错误，并给出了修正的证明（Barbosa et al., 2023; Devevey et al., 2023）。错误之一是一个间隙，Kiltz、Lyubashevsky 和 Schaffner 确认了它，位于该分析从对看不到签名的攻击者的安全性到对选择消息攻击的安全性的步骤中（Barbosa et al., 2023）。Barbosa 等表明，一旦填补该间隙，Dilithium 所声称的安全级别仍然成立（Barbosa et al., 2023）。

与 ML-KEM 一样，安全性陈述基于归约：它假设 Module-LWE 和 SelfTargetMSIS 的困难性，将 SHAKE 理想化为随机预言机，并要求常数时间实现，因此 ML-DSA 被相信在这些假设下是 EUF-CMA 安全的，而不是无条件安全。

## <a id="tradeoffs-inside-part-ii"></a>第二部分内部的取舍

ML-DSA 和 ML-KEM 共享一个环族、一种序列化风格和 Module-LWE 假设，在其他几乎所有方面则分道扬镳。比较按原语角色进行。

- ML-DSA 对比 ML-KEM（第 11 章）：ML-KEM 是包裹在 Fujisaki-Okamoto 变换中以从一个假设达到 IND-CCA2 的密钥封装机制；ML-DSA 是在两个假设上用带中止的 Fiat-Shamir 构建的签名。ML-KEM 的 $q = 3329$ 迫使采用带基例乘法的部分 NTT；ML-DSA 的 $q = 8380417$ 允许带逐点乘法的完整 NTT，代价是系数更大。ML-KEM 的运行时间只随公开数据（其拒绝采样器扩展的种子）变化，在其依赖秘密的步骤以常数时间运行的实现中。ML-DSA 的签名者运行可变次数的中止迭代，因此即使接受区域不依赖数据，签名时间也依赖数据。ML-DSA 的对象更大：类别 3 下 $1952$ 字节公钥和 $3309$ 字节签名，而 ML-KEM-768 是 $1184$ 字节封装密钥和 $1088$ 字节密文，因为签名必须携带完整的掩码响应向量，而 KEM 密文只携带一个压缩样本。
- ML-DSA 对比 SLH-DSA（第 17 章）：SLH-DSA 是 FIPS 205 标准化的基于哈希的签名，它完全不依赖结构化格假设，只依赖其哈希函数的安全性。这使 SLH-DSA 成为针对 Module-LWE 或 Module-SIS 未来被攻破的保守选择，代价是签名大得多（其各参数集大约 $8$ 到 $50$ 千字节，而 ML-DSA-65 是 $3{,}309$ 字节）且签名更慢。NIST 将 ML-DSA 呈现为其主要签名标准，将 SLH-DSA 呈现为依赖不同数学方法的备份，供 ML-DSA 被证明有漏洞时使用（National Institute of Standards and Technology, 2024c）。这是一个预期的角色，而不是测量结果。该公告没有对部署实际使用什么作出任何声明，本书也没有。上面的尺寸和速度数字是部署在可接受格假设时所权衡的东西（National Institute of Standards and Technology, 2024a, 2024b）。
- 中止循环是格 Fiat-Shamir 族独有的。ML-KEM 的 FO 包装器和 SLH-DSA 的哈希树都没有类似的东西，因为两者都不需要在有界盒内隐藏依赖秘密的响应。拒绝步骤是 ML-DSA 从 Module-LWE 而非哈希树或 KEM 构建签名所付出的代价。

第 13 章通过为本章和第 11 章共同倚赖的 Module-LWE 假设定价来结束第二部分。它用 Python 构建核心-SVP 估计器，通过它运行原始攻击和对偶攻击，并在所述代价模型下把 BKZ 块大小转换为位数，然后对照已发布的类别声明来解读，而不是自行指定类别。它先针对 ML-KEM 的实例运行这套机制，再针对 ML-DSA 的实例。它的估计器只给 Module-LWE 定价，它报告的 Module-SIS 行是 Dilithium 提交自己的，因此上面的参数表在伪造一侧仍被视为给定。

## <a id="exercises"></a>练习

1. **统计中止迭代次数。** 阅读 `solutions/` 下 `ch12-mldsa` 包中被追踪的签名器 `_sign_internal_traced`，它随签名一起返回拒绝循环的迭代次数。在 ML-DSA-65 上以确定性 $\text{rnd} = 0^{32}$ 签几百条不同的消息，记录每次的迭代次数，并报告均值。将其与两测试预测比较，该预测是两个接受概率之积的倒数：$\|\mathbf{z}\|_\infty < \gamma_1 - \beta$ 的概率和 $\|\mathbf{r}_0\|_\infty < \gamma_2 - \beta$ 的概率。该预测只为算法 7 的两个中止点之一定价。找出另一个，说明它使计数朝哪个方向移动，并说明差异是否大到能在你的样本中看出来。解释为什么提高 $\gamma_1$ 会降低期望迭代次数但增大签名，以及 ML-DSA-65 为何处于该取舍上的当前位置。
2. **提示窗口及其边缘。** 上面的代码块在从窗口内部抽取的 $20{,}000$ 个对上检查提示恒等式，它从不失败。向窗外走一步。使用 `solutions/` 下 `ch12-mldsa` 包中的 `power2round`、`decompose`、`make_hint` 和 `use_hint`，找到一对 $(r, z)$，满足 $\|z\|_\infty = \gamma_2 + 1$ 且 $\text{UseHint}(\text{MakeHint}(z, r), r) \ne \text{HighBits}(r + z)$。报告两个值相差多远，并解释为什么单位提示在窗口 $\|z\|_\infty \le \gamma_2$ 内恰好足够，但多走一步就不够。UseHint 从 $r_0$ 符号推断方向正是论证转折之处。把它与 Sign 中的第二个拒绝测试联系起来，后者对提示必须校正的项强制 $\|c\mathbf{t}_0\|_\infty < \gamma_2$。
3. **哪种检查抓住哪种篡改。** 使用 `solutions/` 下的 `ch12-mldsa` 包，在 ML-DSA-65 上签一条消息，然后产生三个被篡改的签名：一个翻转打包响应 $\mathbf{z}$ 内部的某个字节，一个破坏提示字节使某个多项式的位置不再严格递增，一个翻转挑战哈希 $\tilde c$ 的某个字节。对每个都运行验证，并确定三个验证者检查中哪一个拒绝它：对 $\mathbf{z}$ 的范数界、HintBitUnpack 的 $\bot$ 路径，还是重算挑战的比较 $\tilde c' = \tilde c$。解释为什么没有单一检查能抓住全部三个。
4. **承诺绑定编码宽度。** 在 `solutions/` 下的 `ch12-mldsa` 包中，`w1_encode` 按 $(q-1)/(2\gamma_2) - 1$ 所蕴含的宽度打包 $\mathbf{w}_1$ 的每个高位系数：ML-DSA-65 为 $4$ 位，ML-DSA-44 为 $6$ 位。在 `w1_encode` 内把 ML-DSA-65 的打包加宽到 $6$ 位，并重新运行签名后验证的往返。它仍然验证通过。现在用加宽后的验证者检查由*未修改*签名者产生的签名。它失败。解释两个结果。宽度进入 $\tilde c = H(\mu \mathbin\Vert \text{w1Encode}(\mathbf{w}_1), \lambda/4)$，因此在错误宽度上达成一致的签名者和验证者仍然一致。在宽度上不一致的签名者和验证者对同一个 $\mathbf{w}_1$ 哈希不同的字节串，重算的挑战不再匹配。方案中没有任何东西检查宽度；它只是被约定。这就是为什么字节层是安全契约的一部分，而不只是编码细节。

这些练习的详细解答和编辑说明见 [附录 D，第 12 章](../appendix-d-solutions/ch12)。另有一条轨道，面向重建而非阅读：`exercises/ch12-mldsa` 包将本章教授的每个函数都替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch12`，对照证明参考实现的测试套件给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-ajtai1996"></a>Ajtai, M. (1996). Generating hard instances of lattice problems (extended abstract). *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 99–108. [https://doi.org/10.1145/237814.237838](https://doi.org/10.1145/237814.237838)
- <a id="bib-barbosabarthedoczkaletal2023"></a>Barbosa, M., Barthe, G., Doczkal, C., Don, J., Fehr, S., Grégoire, B., Huang, Y.-H., Hülsing, A., Lee, Y., &amp; Wu, X. (2023). Fixing and Mechanizing the Security Proof of Fiat-Shamir with Aborts and Dilithium. In H. Handschuh &amp; A. Lysyanskaya (Eds.), *Advances in Cryptology – CRYPTO 2023* (Vol. 14085, pp. 358–389). Springer. [https://doi.org/10.1007/978-3-031-38554-4\_12](https://doi.org/10.1007/978-3-031-38554-4_12)
- <a id="bib-deveveyfallahpourpasseleguestehle2023"></a>Devevey, J., Fallahpour, P., Passelègue, A., &amp; Stehlé, D. (2023). A Detailed Analysis of Fiat-Shamir with Aborts. In H. Handschuh &amp; A. Lysyanskaya (Eds.), *Advances in Cryptology – CRYPTO 2023* (Vol. 14085, pp. 327–357). Springer. [https://doi.org/10.1007/978-3-031-38554-4\_11](https://doi.org/10.1007/978-3-031-38554-4_11)
- <a id="bib-ducaskiltzlepointetal2018"></a>Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2018). CRYSTALS-Dilithium: A Lattice-Based Digital Signature Scheme. *IACR Transactions on Cryptographic Hardware and Embedded Systems*, *2018*(1), 238–268. [https://doi.org/10.13154/tches.v2018.i1.238-268](https://doi.org/10.13154/tches.v2018.i1.238-268)
- <a id="bib-fiatshamir1987"></a>Fiat, A., &amp; Shamir, A. (1987). How To Prove Yourself: Practical Solutions to Identification and Signature Problems. In A. M. Odlyzko (Ed.), *Advances in Cryptology — CRYPTO ’86* (pp. 186–194). Springer. [https://doi.org/10.1007/3-540-47721-7\_12](https://doi.org/10.1007/3-540-47721-7_12)
- <a id="bib-goldwassermicalirivest1988"></a>Goldwasser, S., Micali, S., &amp; Rivest, R. L. (1988). A digital signature scheme secure against adaptive chosen-message attacks. *SIAM Journal on Computing*, *17*(2), 281–308. [https://doi.org/10.1137/0217017](https://doi.org/10.1137/0217017)
- <a id="bib-kiltzlyubashevskyschaffner2018"></a>Kiltz, E., Lyubashevsky, V., &amp; Schaffner, C. (2018). A Concrete Treatment of Fiat-Shamir Signatures in the Quantum Random-Oracle Model. *Advances in Cryptology — EUROCRYPT 2018*. [https://eprint.iacr.org/2017/916](https://eprint.iacr.org/2017/916)
- <a id="bib-langloisstehle2015"></a>Langlois, A., &amp; Stehlé, D. (2015). Worst-case to average-case reductions for module lattices. *Designs, Codes and Cryptography*, *75*(3), 565–599. [https://doi.org/10.1007/s10623-014-9938-4](https://doi.org/10.1007/s10623-014-9938-4)
- <a id="bib-lyubashevsky2009"></a>Lyubashevsky, V. (2009). Fiat-Shamir with Aborts: Applications to Lattice and Factoring-Based Signatures. In M. Matsui (Ed.), *Advances in Cryptology – ASIACRYPT 2009* (Vol. 5912, pp. 598–616). Springer. [https://doi.org/10.1007/978-3-642-10366-7\_35](https://doi.org/10.1007/978-3-642-10366-7_35)
- <a id="bib-lyubashevsky2012"></a>Lyubashevsky, V. (2012). Lattice Signatures without Trapdoors. In D. Pointcheval &amp; T. Johansson (Eds.), *Advances in Cryptology – EUROCRYPT 2012* (Vol. 7237, pp. 738–755). Springer. [https://doi.org/10.1007/978-3-642-29011-4\_43](https://doi.org/10.1007/978-3-642-29011-4_43)
- <a id="bib-micciancioregev2009"></a>Micciancio, D., &amp; Regev, O. (2009). Lattice-based cryptography. In D. J. Bernstein, J. Buchmann, &amp; E. Dahmen (Eds.), *Post-Quantum Cryptography* (pp. 147–191). Springer. [https://doi.org/10.1007/978-3-540-88702-7\_5](https://doi.org/10.1007/978-3-540-88702-7_5)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_pqc_release_2024"></a>National Institute of Standards and Technology. (2024c). *NIST Releases First 3 Finalized Post-Quantum Encryption Standards*. NIST news release. [https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards)
- <a id="bib-schnorr1991"></a>Schnorr, C. P. (1991). Efficient Signature Generation by Smart Cards. *Journal of Cryptology*, *4*(3), 161–174. [https://doi.org/10.1007/BF00196725](https://doi.org/10.1007/BF00196725)

---

**← 上一页：** [第 11 章：从零实现 ML-KEM（FIPS 203）](ch11-mlkem-from-scratch) ｜ **下一页：** [第 13 章：格密码分析](ch13-lattice-cryptanalysis) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 13 日*
