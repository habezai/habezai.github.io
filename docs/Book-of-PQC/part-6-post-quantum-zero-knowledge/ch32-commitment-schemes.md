---
title: Chapter-32-PQ-Safe-Commitment-Schemes
parent: Part-6-Post-Quantum-Zero-Knowledge
---

# <a id="_top"></a>第 32 章：PQ 安全的承诺方案

[首页](../index) › [第六部分：后量子零知识](index) › 第 32 章：PQ 安全的承诺方案

## 本页目录

- [一个 16 元素向量，四个承诺族](#a-16-element-vector-four-commitment-families)
- [作为原语的多项式承诺](#polynomial-commitments-as-a-primitive)
- [四种构造](#four-constructions)
  - [KZG：结构化参考串中的陷门](#kzg-trapdoor-in-the-structured-reference-string)
  - [默克尔：基于哈希的绑定性](#merkle-hash-based-binding)
  - [FRI：以接近性作为承诺](#fri-proximity-as-commitment)
  - [格 PCS：SIS 绑定性、近期文献](#lattice-pcs-sis-binding-recent-literature)
  - [内积论证：透明 DL 替代方案](#inner-product-arguments-as-the-transparent-dl-alternative)
- [逐族密码分析](#cryptanalysis-per-family)
- [四个族之间的权衡](#tradeoffs-across-the-four-families)
- [第 32 章在哪里结束，第 33 章从哪里接续](#where-chapter-32-ends-and-chapter-33-picks-up)
- [练习](#exercises)
- [参考文献](#references)

L2 是第 31 章引入的分解中承重的量子安全轴。对每个 L2 族，量子对手会做什么，以及在多大的参数代价下系统得以恢复？本章涉及四个族：KZG，得名于 Kate、Zaverucha 和 Goldberg（基于配对，被 Shor 攻破）；默克尔（基于哈希，被定量削弱）；FRI（基于哈希，外加信息论接近性论证）；以及格多项式承诺（基于 Module-SIS）。一个简短的尾声覆盖内积论证，作为 KZG 的 DL 透明但被 Shor 攻破的替代方案。KZG、默克尔和 FRI 被推导到共同深度：承诺定义、打开协议、绑定归约、量子对手分析。格族得到定义、绑定归约和量子分析，所引构造依赖的求值协议被排除在范围之外，代之以一个系数承诺玩具。末尾的权衡表用具体参数扩展第 31 章的表 31.2。

## <a id="a-16-element-vector-four-commitment-families"></a>一个 16 元素向量，四个承诺族

证明者持有一个多项式 `p(x) = a_0 + a_1 x + ... + a_{15} x^{15}`，系数在有限域 `F` 中。验证者随后在 `F` 中发送一个挑战点 `z`，并要求 `y = p(z)`。证明者在 `z` 处打开承诺，返回 `y` 以及一个见证 `W`。验证者运行 `Verify(C, z, y, W)` 并接受或拒绝。

四个族的功能接口完全相同。不同之处在于 `C` 和 `W` 的字节形态、`Verify` 检查的代数方程，以及具备 Shor 或 Grover 能力的对手能用承诺转录做什么。本章余下部分逐族地走过这些差异。

## <a id="polynomial-commitments-as-a-primitive"></a>作为原语的多项式承诺

多项式承诺方案（文献及下表缩写为 PCS）此处通过简化的四算法求值接口来处理。Kate、Zaverucha 和 Goldberg 定义了六个算法，把整多项式打开与验证同求值见证及其验证分开（Kate et al., 2010, sec. 3.1）。下面四个保留设置与承诺，并把求值对作为打开与验证：

- `Setup(1^lambda, d)` 返回公共参数 `pp`（对于带可信设置的方案，还返回一个应被销毁的陷门）。参数 `d` 给出可承诺多项式次数的上界。
- `Commit(pp, p)` 返回一个短承诺 `C`，把证明者绑定到 `p`。
- `Open(pp, p, z)` 返回 `(y, W)`，其中 `y = p(z)`。
- `Verify(pp, C, z, y, W)` 返回接受或拒绝。

正确性指诚实产生的打开能通过验证。绑定性指没有高效对手能产生 `(C, z, y_1, W_1)` 与 `(C, z, y_2, W_2)` 且 `y_1 != y_2` 而两者都通过验证。隐藏性（在需要时）指 `C` 不向计算有界对手泄露关于 `p` 的信息。四个族都满足正确性和绑定性。IPA（Pedersen 风格）承诺可通过指数中的均匀盲化实现统计隐藏；格 PCS 在 Module-LWE 下是计算隐藏的；KZG、默克尔和 FRI 具有绑定性，但没有额外的随机坐标就不具备隐藏性。

当目标是多项式算术时，域 `F` 是一个素数阶有限域。KZG 取其系数模其群的素数阶，FRI 在素数域 `F_p` 上工作，如第 34 章所做。默克尔小节把树的元数写作 `b`。环扩张只出现在格 PCS 小节，那里系数位于多项式环 `R_q = Z_q[X] / (X^n + 1)` 中，参数采用第 9 章和第 10 章确立的设置。

## <a id="four-constructions"></a>四种构造

构造小节依次走过四个族，每族配一段教学用 Python 代码。每个内联代码块都是独立包 [`solutions/ch32-commitment-schemes/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch32-commitment-schemes) 的仅用标准库的摘录。生产级 KZG 与生产级 FRI 不在范围内：真实 KZG 需要具有两个源群的配对友好曲线，而生产级 FRI 属于第 34 章覆盖的 STARK 流水线。

### <a id="kzg-trapdoor-in-the-structured-reference-string"></a>KZG：结构化参考串中的陷门

KZG 把承诺放在椭圆曲线群的一个素数阶子群 `G` 中，该曲线允许双线性配对 `e: G x G_2 -> G_T`。设置在群阶模下采样一个陷门 `tau`，在 `G` 中构造结构化参考串 `SRS = (g, g^tau, g^(tau^2), ..., g^(tau^d))`，公布 `SRS` 及其 `G_2` 对应物，并擦除 `tau`。

承诺是一个群元素：`C = g^(p(tau))`。证明者无需知道 `tau`，通过计算乘积 `prod_i SRS[i]^(a_i)` 从 SRS 得到 `C`，它等于 `g^(sum_i a_i tau^i) = g^(p(tau))`。在 `z` 处打开产生商多项式 `q(x) = (p(x) - y) / (x - z)`（因为 `x - z` 整除 `p(x) - p(z)`，所以它是多项式）及其承诺 `W = g^(q(tau))`。验证使用配对方程 `e(C / g^y, g_2) = e(W, g_2^tau / g_2^z)`（Kate et al., 2010）。

绑定性归约到 `d`-强 Diffie-Hellman（d-SDH）假设，正如 Kate-Zaverucha-Goldberg 原始论文所确立（Kate et al., 2010）。曲线上的离散对数（DLOG）预言机足以攻破 d-SDH，因为从 `g^tau` 恢复 `tau` 后，攻击者可从 SRS 计算任意 `(c, g^{1 / (tau + c)})` 对。因此一个 DLOG 求解器可攻破 KZG 绑定性：相关的实例化是 Shor 的多项式时间量子 DLOG（Shor, 1994）。

代码块 1 展示 SRS 构造与承诺例程。玩具使用安全素数 `p = 2027 = 2 * 1013 + 1`，在 `F_p^*` 的阶为 `1013` 的乘法子群中工作。这是选定的玩具安全素数，小到可暴力枚举，又大到子群算术并非平凡。真实 KZG 通常使用 BN254（子群阶约 254 位）或 BLS12-381（子群阶约 255 位，位于 381 位基域内，其坐标编码产生 48 字节压缩 G1 元素）。生成元 `g = 4 = 2^2`，其中 `2` 是 `F_2027` 的本原根，因此 `4` 位于唯一的阶 1013 的指数 2 子群中。

```python
# Block 1: pedagogical slice of commitment_schemes.toy_kzg.setup and commit (stdlib only).


PRIME = 2027       # 2 * 1013 + 1 (safe prime)
ORDER = 1013       # prime order of the subgroup
GEN = 4            # generator of the order-1013 subgroup


def srs_setup(degree, tau):
    powers = []
    tau_power = 1
    for _ in range(degree + 1):
        powers.append(pow(GEN, tau_power, PRIME))
        tau_power = (tau_power * tau) % ORDER
    return powers


def commit(coeffs, srs):
    result = 1
    for c, power in zip(coeffs, srs):
        result = (result * pow(power, c, PRIME)) % PRIME
    return result


tau = 500
srs = srs_setup(degree=4, tau=tau)
p = [7, 11, 13, 17, 19]              # p(x) = 7 + 11x + 13x^2 + 17x^3 + 19x^4
C = commit(p, srs)
print(f"|SRS| = {len(srs)}, C = {C}")
# ==> |SRS| = 5, C = 1499
```

本章打印的每个 Python 代码块，同时也是配套仓库中 `chapter-code/ch32/` 下的一个独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了仓库克隆及其运行环境。

无论多项式次数是多少，承诺都是一个群元素（`C = 1499`）。打开再增加第二个元素：见证 `W = g^(q(tau))`，其中 `q(x) = (p(x) - y) / (x - z)`。在 BLS12-381 上的已部署 KZG 中，每个压缩 G1 点为 48 字节（Hopwood et al., 2026），因此一个 KZG 承诺加其打开见证共计 96 字节，与 `d` 无关。BLS12-381 处于名义 128 位级别，按 Crypto Forum Research Group 关于配对友好曲线的 Internet-Draft 所报告的估计约为 126 位（Sakemi et al., 2026, sec. 4）。

对 KZG 的 Shor 攻击从 SRS 恢复 `tau`。元素 `g^tau` 是第二个 SRS 条目，与 `g` 一同公布。具备 Shor 能力的对手计算 `g^tau` 以 `g` 为底的离散对数，并在量子多项式时间内得到 `tau`（Shor, 1994）。一旦知道 `tau`，对手即可随意伪造打开。对任意承诺 `C`、任意选定点 `z` 且 `z != tau`、任意选定的求值 `y_fake`，对手在群中令 `W = (C * g^(-y_fake))^(1 / (tau - z))`。伪造的 `(y_fake, W)` 通过配对方程，因为一旦 `tau` 可用，该方程就是一个代数恒等式。唯一的边界情形 `z = tau` 并非防御。公式除以 `tau - z`，因此在该点验证方程强制 `y = p(tau)`，只有诚实求值被接受。其他每个点仍然容许任意伪造。

先读下图的中间行：SRS 元素 `g^tau` 就是攻击面。SRS 轮换无法关闭这个窗口：新的 `tau'` 会在同一多项式时间进度下被恢复。

![KZG Shor 攻击路径](../figures/ch32-fig1.svg)

*图 32.1。具备 Shor 能力的对手在多项式时间内恢复 `tau`，并针对任意 `z != tau` 处的任意选定求值 `y` 伪造打开。运维者决策是迁移到哪个 L2 族（FRI、默克尔或格 PCS）以及证明大小预算。*

代码块 2 在玩具 SRS 上演示该攻击。经典暴力枚举代替量子线路：DLOG 搜索遍历 `[1, ORDER)`，对玩具是 1012 个值，而在生产曲线上对 Shor 是多项式时间可解的。

```python
# Block 2: pedagogical slice of toy_kzg.shor_recover_tau and forge_opening (stdlib only).


PRIME = 2027
ORDER = 1013
GEN = 4


def shor_recover_tau(srs):
    # Recover tau from (g, g^tau). Classical brute force here; Shor is poly(log ORDER).
    g_tau = srs[1]
    for candidate in range(1, ORDER):
        if pow(GEN, candidate, PRIME) == g_tau:
            return candidate
    raise ValueError("tau not recoverable")


def forge_opening(C, z, y_fake, tau):
    # Given tau, W = (C * g^{-y_fake})^(1 / (tau - z)) in the order-ORDER subgroup.
    # Edge case: at z == tau the formula divides by zero, forcing y == p(tau);
    # the forger picks any z != tau.
    if (tau - z) % ORDER == 0:
        raise ValueError("z == tau: verification forces y = p(tau), no forgery possible at this point")
    numerator = (C * pow(GEN, (-y_fake) % ORDER, PRIME)) % PRIME
    inv_tz = pow((tau - z) % ORDER, -1, ORDER)
    return pow(numerator, inv_tz, PRIME)


# Prover's honest state from Block 1 (reproduced here; blocks run in isolation).
def srs_setup(degree, tau):
    powers, tau_power = [], 1
    for _ in range(degree + 1):
        powers.append(pow(GEN, tau_power, PRIME))
        tau_power = (tau_power * tau) % ORDER
    return powers


def commit(coeffs, srs):
    r = 1
    for c, power in zip(coeffs, srs):
        r = (r * pow(power, c, PRIME)) % PRIME
    return r


tau_true = 777
srs = srs_setup(degree=4, tau=tau_true)
C = commit([2, 3, 5, 7, 11], srs)


recovered = shor_recover_tau(srs)
y_fake = 42
W_fake = forge_opening(C, z=100, y_fake=y_fake, tau=recovered)
print(f"recovered tau = {recovered}, forged W = {W_fake}")
# ==> recovered tau = 777, forged W = 1376
```

Shor 恢复陷门，对手为任意 `y_fake` 产生伪造见证。绑定性在每个 `z != tau` 处崩溃。例外 `z = tau` 被迫取诚实求值 `y = p(tau)`，因为伪造公式在那里除以零。在正常操作中 `tau` 是隐藏的，对手选择任何其他点，于是每个承诺的绑定性都被摧毁。KZG 构造内部没有任何东西能阻止这一点。曲线阶上的参数提升只能推迟时间线。该攻击在群阶的比特长度上仍是多项式的。

运维侧的含义是 KZG 无法通过参数调整恢复。迁移需要 L2 的结构性替换。第 31 章的图 31.1 正是出于这个原因把 Groth16 的 L2 单元标为红色（Groth, 2016）。基于 KZG 的 PLONK 同一单元也是红色，但 PLONK 构造把多项式承诺方案作为可单独实例化的理想原语从验证者中分离出来。PLONK 验证者是针对任何满足该接口的多项式承诺方案定义的。(Gabizon et al., 2019) 第 4 节把 KZG 作为一种具体选择。这正是使承诺替换为 FRI 或格 PCS 成为可能、而无需重写 L2 以上协议逻辑的原因。
### <a id="merkle-hash-based-binding"></a>默克尔：基于哈希的绑定性

默克尔承诺把数据哈希成 `n` 位摘要，每次折叠 `b` 个摘要（元数），沿一棵平衡的 `b` 叉树向上，并公布根摘要作为承诺（Merkle, 1989）。在叶子索引 `i` 处打开，返回叶子值以及从叶子到根的 `log_b N` 层中每层 `b - 1` 个兄弟摘要的路径。验证从叶子与记录的兄弟摘要重构每个父摘要，并与承诺根核对相等。

绑定性归约到哈希函数的抗碰撞性。如果两个不同的叶子集合产生同一个根，那么在折叠路径上的某个内部节点处至少发生过一次碰撞。对于多项式的承诺，叶子是 `p` 在固定求值域上的 `N = 2^k` 个求值。在被查询点打开会返回匹配的叶子及其路径。这样构造的多项式承诺需要第二个要素：验证者必须能检测出证明者承诺了一个不接近任何次数小于 `d` 的多项式的向量。用于该检测的接近性论证不属于默克尔层本身。FRI 在下一小节加入它。

代码块 3 构造一棵二叉和一棵四叉默克尔树，然后为三种哈希输出宽度各打印两个后量子碰撞裕度。两者都以作者命名：BHT 指 Brassard、Høyer 和 Tapp（Brassard et al., 1998），CNPS 指 Chailloux、Naya-Plasencia 和 Schrottenloher（Chailloux et al., 2017）。

```python
# Block 3: pedagogical slice of commitment_schemes.merkle.commit_leaves and
# quantum_collision_bits_{bht,cnps} (stdlib only).


import hashlib


def hash_bytes(data, width_bits):
    # SHAKE128's collision-resistance security strength is capped at
    # 128 bits regardless of output length (FIPS 202 Appendix A.1), so
    # routing 384/512-bit outputs through SHAKE128 would not actually
    # deliver the BHT/CNPS margins computed below. SHAKE256 is the
    # right XOF for output widths past 256 bits.
    if width_bits == 256:
        return hashlib.sha256(data).digest()
    if width_bits >= 384:
        return hashlib.shake_256(data).digest(width_bits // 8)
    return hashlib.shake_128(data).digest(width_bits // 8)


def merkle_root(leaves, arity, width_bits):
    zero = bytes(width_bits // 8)
    level = [hash_bytes(leaf, width_bits) for leaf in leaves]
    padded = arity
    while padded < len(level):
        padded *= arity
    level += [zero] * (padded - len(level))
    while len(level) > 1:
        level = [
            hash_bytes(b"".join(level[i:i + arity]), width_bits)
            for i in range(0, len(level), arity)
        ]
    return level[0]


leaves = [f"eval-{i}".encode() for i in range(8)]
root_bin = merkle_root(leaves, arity=2, width_bits=256)
root_quad = merkle_root(leaves, arity=4, width_bits=256)
print(f"binary root first 4 bytes = {root_bin[:4].hex()}")
print(f"quaternary root first 4 bytes = {root_quad[:4].hex()}")


for n in (256, 384, 512):
    bht = n // 3
    cnps = (2 * n) // 5
    print(f"n={n}: BHT={bht}, CNPS={cnps}")
# ==> binary root first 4 bytes = e3a3d759
# ==> quaternary root first 4 bytes = b1add67a
# ==> n=256: BHT=85, CNPS=102
# ==> n=384: BHT=128, CNPS=153
# ==> n=512: BHT=170, CNPS=204
```

`n = 256` 处的 BHT 界是 85 位，低于本书作为长期目标采用的保守 128 位后量子碰撞裕度。面向高保证设置的 NSA / CNSA 2.0 配置推动了更宽的哈希，如 SHA-384 / SHA-512（US National Security Agency, 2022）。NCSC 指南更针对具体参数集，为大多数用例推荐 ML-KEM-768 和 ML-DSA-65（UK National Cyber Security Centre, 2024），并不直接规定默克尔 / STARK 的哈希宽度。在 `n = 384` 处，BHT 界越过 128 位。CNPS 界去掉了支撑 BHT 的量子随机访问经典内存（QRACM）假设，给出更保守的估计：`n = 256` 时 102 位，`n = 384` 时 153 位。拒绝把 QRACM 视为物理现实的部署，可以在 102 位 PQ 目标下论证 `n = 256`；把 BHT 界作为最坏情况纳入的部署，则需要 `n = 384` 才能达到 128 位。

![128 位 PQ 下的默克尔哈希宽度定尺寸](../figures/ch32-fig2.svg)

*图 32.2。比较两列。`n = 256` 给出 85 位 BHT 和 102 位 CNPS 抗碰撞性，均低于 128 位 PQ 目标。`n = 384` 给出 128 位 BHT（达到目标）与 153 位 CNPS（超过目标）。*

上述每个宽度都假设哈希的抗碰撞安全强度至少为 `n / 2` 位，这是对原语的约束，而不只是对输出长度的约束。因此 `n = 384` 意味着 SHA-384、SHA3-384 或输出 384 位的 SHAKE256。SHAKE128 无论请求多少输出字节，其抗碰撞强度上限都是 128 位（FIPS 202 附录 A.1）。因此一个 384 位的 SHAKE128 摘要会报告一个它实际并不提供的 128 位 BHT 裕度。第 31 章陈述了 BHT 与 CNPS 两个界；本章为每个界所蕴含的参数定尺寸。

为便于阅读，代码块 3 中的玩具用同一原语哈希叶子和内部节点。生产级默克尔承诺把叶子哈希与内部节点哈希域分离（通常用一字节标签前缀），并把树的元数、向量长度以及任何求值域元数据绑定进承诺，以防止不同形状的树之间的混淆代理攻击。上述分析的 BHT 与 CNPS 界建立在该域分离层之上。

Shor 攻击不直接适用于默克尔。量子对手限于碰撞查找，而对对称原语的碰撞查找受 BHT 或 CNPS 约束，不受 Shor 约束。当目标裕度偏薄时，运维侧的修法是提升哈希宽度。这就是为何第 31 章把默克尔单元标为琥珀色而非红色。在第 31 章的图 31.2 中，琥珀色意味着参数调整可恢复裕度，或者具体核算仍待定；红色意味着需要结构性替换。默克尔单元属于前者。
### <a id="fri-proximity-as-commitment"></a>FRI：以接近性作为承诺

FRI（Fast Reed-Solomon IOP of Proximity，或 IOPP）通过固定 `F_p^*` 中一个大小为 `N = 2^k` 的乘法子群 `D`，在 `D` 的每个点上求值多项式，并通过默克尔根承诺所得的求值向量，从而承诺一个多项式。FRI 论文为其主定理陈述了二进制加法码情形，并在一条注记中把它推广到这种光滑乘法设置（Ben-Sasson et al., 2018, sec. 1.1.3）。把 FRI 从向量承诺提升为多项式承诺的是接近性论证。在 `log_2 d` 个折叠轮中，证明者把次数声明归约为一个常数性声明。初始声明是所承诺的向量是某个次数小于 `d` 的多项式的求值；归约后的声明是折叠后的向量（现在位于 `N / d` 个点上）为常数。轮数由次数上界决定，而不是由域决定：再多折叠一次也会把每个次数低于 `2d` 的多项式压平，因此验证者将会检验错误的码。

每一轮把域减半。给定 `f: D -> F` 与验证者挑战 `beta`，证明者发送由下式定义的 `f': D^2 -> F`：

`f'(x^2) = (f(x) + f(-x)) / 2 + beta * (f(x) - f(-x)) / (2 x).`

恒等式 `f(x) = f_e(x^2) + x * f_o(x^2)` 把 `f` 分解为偶分量和奇分量。折叠把 `D^2` 上的这两个单变量多项式合并为一个，`beta` 是验证者选择的线性组合系数。经过 `log_2 d` 轮后，域有 `N / d` 个点，证明者发送最终向量，验证者检查其常数性并对照整条折叠链的一致性。

绑定论证是双重的。每一轮的默克尔根把证明者绑定到该轮的一个特定函数。FRI 的可靠性分析处理其余部分。第一个这样的分析由 Ben-Sasson、Bentov、Horesh 和 Riabzev 给出。下文核算使用的接近性间隙定理是 Ben-Sasson、Carmon、Ishai、Kopparty 和 Saraf（BCIKS）的较晚结果。取一个与每个次数小于 `d` 的多项式的相对汉明距离为 `delta` 的字，且 `delta` 低于 Johnson 界 `1 - sqrt(rho)`。接近性间隙定理把每轮坏挑战概率界定为 `delta`、码率 `rho = d / N`、域大小 `N` 和域大小 `|F|` 的函数（Ben-Sasson, Carmon, et al., 2020; Ben-Sasson et al., 2018）。坏挑战是使一个远字靠近该码的折叠系数，也是域大小进入的项。第 34 章第 5.1 节陈述该定理的区间与误差项。查询阶段单独核算。FRI 查询并不局限于一轮：它选取初始域的一个位置，并跟随它穿过每个折叠轮，在每一轮检查下一个函数在该位置与前一个函数的折叠一致。单次查询漏掉一个 `delta`-远字的概率约为 `1 - delta`，因此以 `mu` 次独立查询，漏检概率约降至 `(1 - delta)^mu`。

在整条折叠链上，FRI 自身的可靠性误差并不是逐轮项的干净乘积。标准核算用对 `log_2 d` 个折叠轮的和（联合界）加上查询阶段误差来界定它，每一轮的贡献由其在该轮参数下的接近性间隙定理决定（Ben-Sasson, Carmon, et al., 2020; Ben-Sasson et al., 2018; Ben-Sasson, Goldberg, et al., 2020）。第 34 章第 5.2 节推导 FRI 折叠链上的复合，第 5.5 节加入默克尔绑定项与 grinding 因子。

两个约束界定了该构造的适用范围。折叠恒等式要求 `char(F) != 2`，以使 `1/2` 与 `1/(2x)` 存在；求值域必须是阶为 `2^k` 的乘法子群，且足够大以容纳码字。域 `F_97` 满足两者，具有一个阶为 32 的子群，Goldilocks 和 BabyBear 也满足。Mersenne-31 满足第一条而不满足第二条，因为 2 是整除 `p - 1` 的最大 2 的幂，这就是 Stwo 改为在圆群上折叠的原因（第 35 章）。Binius 这类二进制域系统在 `GF(2^k)` 的塔上运行，并使用不同的折叠与编码机制（Diamond &amp; Posen, 2025）。

有两个邻近方案值得点名对照。DEEP-FRI 修改了 FRI 协议本身。在每一折叠轮，验证者还在求值域外采样一个点，证明者在此声明折叠多项式的值，下一轮的函数是以该点为商做除后的折叠。其可靠性是关于修改后协议的新定理，从 DEEP-FRI 论文自身对里德-所罗门码的归约证明，而非来自 Ben-Sasson-Bentov-Horesh-Riabzev 论证，并且达到该码的列表译码半径。那个采样一个域外点、通过做商把求值声明变成低次声明、再把结果交给未改动接近性检验的构造，是同一篇论文的 DEEP-ALI（Ben-Sasson, Goldberg, et al., 2020）。像 Brakedown 这类基于哈希的多项式承诺使用张量码接近性检验，作为 FRI 里德-所罗门折叠的替代，代价是证明更大（Golovnev et al., 2023）。

代码块 4 在 `F_97` 中实现一轮 FRI 折叠。选择 `p = 97` 可容纳一个阶为 32 的乘法子群（因为 `96 = 2^5 * 3`），足够折叠四次。生成元 `g = 8` 在 `F_97^*` 中阶为 16，张成一个 16 元素的域。该域在取负下封闭：对 `x = g^i`，元素 `-x = g^(i + 8)` 位于域列表的位置 `i + 8`，折叠把它与位置 `i` 配对。

```python
# Block 4: pedagogical slice of commitment_schemes.fri.fold_once (stdlib only).


PRIME = 97


def gen_domain(size, generator):
    # Multiplicative subgroup domain {1, g, g^2, ..., g^(size-1)}.
    out, current = [], 1
    for _ in range(size):
        out.append(current)
        current = (current * generator) % PRIME
    return out


def eval_poly(coeffs, x):
    result = 0
    for c in reversed(coeffs):
        result = (result * x + c) % PRIME
    return result


def fold_once(evals, domain, beta):
    half = len(domain) // 2
    two_inv = pow(2, -1, PRIME)
    new_evals, new_domain = [], []
    for i in range(half):
        x = domain[i]
        fx, f_neg_x = evals[i], evals[i + half]
        even = ((fx + f_neg_x) * two_inv) % PRIME
        odd = ((fx - f_neg_x) * two_inv * pow(x, -1, PRIME)) % PRIME
        new_evals.append((even + beta * odd) % PRIME)
        new_domain.append((x * x) % PRIME)
    return new_evals, new_domain


domain = gen_domain(16, generator=8)                 # order-16 subgroup of F_97^*
p = [7, 3]                                           # p(x) = 7 + 3x (degree 1)
evals = [eval_poly(p, x) for x in domain]
folded_once, domain_once = fold_once(evals, domain, beta=5)
folded_twice, domain_twice = fold_once(folded_once, domain_once, beta=11)
folded_thrice, _ = fold_once(folded_twice, domain_twice, beta=17)
print(f"after 3 folds: len = {len(folded_thrice)}, values = {folded_thrice}")
# ==> after 3 folds: len = 2, values = [22, 22]
```

> **提示——交互式演示**
>
> 该折叠的交互式版本位于 [FRI 折叠演示](../demos/ch32-fri-folding.html)。在 $\mathbb{F}_{97}$ 上滑动挑战 $\beta$，观察次数 1 码字的八个折叠值始终等于常数 $(7 + 3\beta) \bmod 97$，在本章的 $\beta = 5$ 处读到 $22$。换成非低次字并用同一 $\beta$ 折叠，则不大可能整条链上保持一致。它可能侥幸通过某个不走运的 $\beta$，但在随机验证者挑战下，接近性间隙论证界定了每轮的失败概率。

一个次数 1 的多项式折叠三次后塌缩为一个长度 2 的常数向量。两个条目都等于 `22`，对 `p(x) = 7 + 3 x` 和 `beta_1 = 5`，这是标量 `a_0 + beta_1 * a_1 = 7 + 15 = 22`。随后以 `beta_2 = 11` 和 `beta_3 = 17` 折叠使常数保持不变，因为输入已是零次。对次数为 1 的 `p(x)`，次数上界是 `d = 2`，所以一次折叠就在 8 个点上结束协议；代码块 4 继续折叠，以展示常数保持为常数，而同样三次折叠会把任何次数低于 8 的多项式在最后两个点上变为常数，这就是折叠次数是协议参数而非可选项的原因。非低次的函数不必塌缩为常数。验证者的检查会拒绝远离每个低次多项式的函数，除非以每轮一个接近性间隙项加一个查询漏检项的概率发生，且只有查询漏检项会随每次额外查询重复而收紧（Ben-Sasson, Carmon, et al., 2020; Ben-Sasson et al., 2018）。

运维者决策是查询次数，它把查询漏检项降到目标可靠性之下，前提是域足够大，坏挑战项已位于其下。与重建 L2 相比，增加查询是廉价的。

![带逐轮可靠性的 FRI 折叠调度](../figures/ch32-fig3.svg)

*图 32.3。读下面板。FRI 接近性定理与查询次数共同界定 FRI 跨 `log_2 d` 个折叠轮的可靠性误差。每轮贡献一个接近性间隙（坏挑战）项，由域大小、域尺寸、码率与译码半径决定。各轮共享一个查询漏检项，只有它是额外查询能缩小的，如第 34 章对该界所做的划分。链条由联合界核算，而非干净乘积（Ben-Sasson et al., 2018; Block et al., 2023）。*

FRI 的量子姿态有两个方面。接近性间隙结果是信息论的。它不假设任何原语的计算困难性，因此量子对手对接近性论证本身运行 Grover 或 Shor 一无所获。然而每一轮的默克尔承诺继承其哈希函数的 BHT 或 CNPS 碰撞裕度，而编译为非交互式的 Fiat-Shamir 继承第 33 章覆盖的 QROM 分析。Block et al. 2023 给出了针对在光滑乘法子群上按二折叠的 FRI 和批量 FRI 的已发表渐近 QROM 分析，证明了逐轮可靠性并应用 Chiesa、Manohar 和 Spooner 的提升（Block et al., 2023; Chiesa et al., 2019）。量子界的常数未说明，因此它不固定任何部署参数，且论文的具体表格是针对单独 FRI 的经典 ROM 数字。

> **注记——FRI 在部署参数下仍待定的事项**
>
> 该界与那些表格都没有为 FRI 在部署参数下给出后量子可靠性数字。能为本部分所读生产 FRI 流水线给出这样一个数字的 QROM 核算尚属开放，第 34 章第 5.6 节记录了该检索、其范围及其日期。

ethSTARK 的参数选择在随机预言机模型下计入 grinding 定价，记录于（Ben-Sasson, 2021, sec. 5.10），并且是练习 E1 的完整示例。

FRI 的 L2 单元在第 31 章的图 31.2 中因两方面都是琥珀色。哈希宽度提升可在 BHT 与 CNPS 下恢复碰撞裕度，而无需结构性替换；更多查询，或在坏挑战项起约束作用时更大的挑战域，可缩小交互可靠性项。第 34 章第 5.6 节把 FRI 的 Fiat-Shamir 编译背后的 QROM 核算，在本部分所读生产 FRI 流水线的部署参数下，记录为未发表（见上文注记）。只有在部署参数下的分析才能说明这些参数是否达到目标，或哪些更改可以做到。
### <a id="lattice-pcs-sis-binding-recent-literature"></a>格 PCS：SIS 绑定性、近期文献

一个格多项式承诺把多项式系数编码为一个短向量 `m`，并通过 `C = A_0 m + A_1 r + e mod q` 承诺，其中 `(r, e)` 是证明者独立于 `m` 采样的短随机量，在所引构造中来自离散高斯，该构造把同一承诺写作 `A_0 m + A_1 mu`，把误差并入随机向量（Hwang et al., 2024）。矩阵位于 `Z_q^(k x n)` 与 `Z_q^(k x l)` 中，由公开种子采样。生产构造利用第 9 章和第 10 章的多项式环 `R_q = Z_q[X] / (X^n + 1)` 的代数结构，把求值声明 `p(z) = y` 归约为对 `m` 和 `e` 的一组小范数检查。下面的代码块 5 在 `Z_q` 而非 `R_q` 中工作，以保持玩具可检查。本章引用的求值协议依赖环结构，不在此范围内。

有四种构造标记了 2024 至 2026 年的这条线，它们并不在同一轴上竞争。Greyhound 把环归约与 LaBRADOR 简洁论证结合起来压缩证明，是后续论文所对照的单变量基线（Beullens &amp; Seiler, 2023; Nguyen &amp; Seiler, 2024）。Jindo 面向客户端证明，那里证明者速度和求值隐藏性比最后几 KB 的证明更重要。它报告在证明生成、验证与证明大小合计上比 CELPC 大约高一个数量级（Hwang et al., 2026）。Hachi 把构造推广到扩域上的多线性多项式（Nguyen et al., 2026）。

第四个条目是一个关于引用该文献本身的告诫。HyperWolf 是一种超立方张量构造，报告在 `N = 2^25` 时证明大小与 Greyhound 量级相近，但验证者时间更低（Zhang, Gao, et al., 2025）。该 eprint 于 2025 年 10 月被撤回。作者以 Serval 替换它，Serval 自身的 eprint 注记将其描述为同一工作的优化，增加了实现与 $\ell_2$ 范数证明。Serval 的摘要以 `L = 2^20` 为头条，但其自己的表格把 Greyhound 列于 `L = 2^25` 和 `L = 2^30`，两者均为 128 位安全，且正文直言其证明比 Greyhound 大，而在大 `L` 时验证者更快（Zhang, Chow, et al., 2025）。该表附带两条提醒：Serval 的尺寸由证明大小公式计算而来，而非取自其微基准；其验证者比较统计的是环操作而非挂钟时间，因为它不跨代码库比较计时。

绑定性归约到 Module-SIS（模块短整数解问题）的困难性。在玩具形式 `C = A m + e` 中（真实方案的 `r` 会作为同一方程的更多短坐标加入 `e`），它读作：给定 `A`，找出短向量 `(m', e') != (0, 0)` 使得 `A m' + e' = 0 mod q`。同一承诺的两个打开，若揭示的 `(m, e)` 对不同，则给出 `A (m_a - m_b) + (e_a - e_b) = 0 mod q`，这是一个 Module-SIS 解。若两个打开都满足 `||m||_inf <= beta_m` 与 `||e||_inf <= beta_e`，则差向量满足 `||delta_m||_inf <= 2 beta_m` 与 `||delta_e||_inf <= 2 beta_e`，因此参数选择必须使范数界 `max(2 beta_m, 2 beta_e)` 处的 Module-SIS 是困难的。

下面的玩具在标量 `Z_q` 而非模或环 `R_q` 上工作，因此它展示的是小参数下的普通 SIS；生产格 PCS 在 `R_q` 上工作，并归约为 Module-SIS 或构造特定的模或环 SIS 变体。Ajtai 的最坏情况到平均情况归约确立了一般格上的 SIS（Ajtai, 1996）。模变体由 Langlois 和 Stehle 形式化（Langlois &amp; Stehlé, 2015）。Greyhound 在陈述 Module-SIS 处引用他们，Hachi 亦然（Nguyen et al., 2026; Nguyen &amp; Seiler, 2024）。Hwang、Seo 和 Song 则不然：他们的 Module-SIS 定义不带引用，其困难性估计改为遵循 Gama 和 Nguyen 的根 Hermite 因子（Hwang et al., 2024）。

绑定性于隐藏性依赖两个不同的假设。绑定性如上所述是 Module-SIS。隐藏性是计算性的，来自随机量而非消息：`A_1 r + e` 是一个 Module-LWE 样本，其秘密 `r` 与误差 `e` 都短且新鲜，采自该方案的离散高斯，因此在该短秘密分布下的 Module-LWE 下，它与均匀不可区分，而把 `A_0 m` 加到均匀向量上会隐藏 `m`。Hwang、Seo 和 Song 正是用这些术语陈述隐藏性——作为以其打开随机量采样宽度的高斯下的 Module-LWE，而绑定性为 Module-SIS（Hwang et al., 2024）。秘密按设计是短的，而非环上均匀：均匀的 `r` 会破坏 Module-SIS 绑定论证所需的短打开条件。单独随机化 `e` 则不会。接收者可以选择两条候选消息，使它们在短误差下的承诺永不相同，如代码块 5 的消息与零消息，然后从 `C` 中减去 `A m_0` 和 `A m_1`，保留残差较短的那一个。代码块 5 只展示绑定方程；它固定 `e`、不含 `r`，且不具隐藏性。Module-LWE 是第 9 章定义、ML-KEM 在 FIPS 203 参数下使用的假设（National Institute of Standards and Technology, 2024）。

代码块 5 在一个小标量 SIS 风格实例上构建承诺方程，而非文献意义下的环上 Module-SIS 实例。这里参数 `(q, n, k)` 仅用于教学：`q = 257`，`n = 8`（消息维度，而非 `X^n + 1` 的环次数，因为玩具没有环），`k = 4`（承诺维度），`beta_m = 5`（由 `m = [3, -2, 1, 0, -4, 2, -1, 5]` 得到的消息界）与 `beta_e = 2`（由 `e = [1, -1, 0, 2]` 得到的误差界）。生产参数在每个维度上大约大两个数量级。

```python
# Block 5: pedagogical slice of commitment_schemes.lattice_pcs.commit (stdlib only).


import hashlib


MODULUS = 257
DIMENSION = 8
COMMIT_SIZE = 4


def sample_matrix(seed):
    rows, counter, buf = [], 0, b""
    for _ in range(COMMIT_SIZE):
        row = []
        for _ in range(DIMENSION):
            while len(buf) < 4:
                buf += hashlib.sha256(seed + counter.to_bytes(8, "big")).digest()
                counter += 1
            word = int.from_bytes(buf[:4], "big")
            buf = buf[4:]
            row.append(word % MODULUS)
        rows.append(row)
    return rows


def commit_sis(A, m, e):
    C = []
    for row, err in zip(A, e):
        acc = sum(a * mi for a, mi in zip(row, m)) + err
        C.append(acc % MODULUS)
    return C


A = sample_matrix(b"ch32-demo-seed")
m = [3, -2, 1, 0, -4, 2, -1, 5]
e = [1, -1, 0, 2]
C = commit_sis(A, m, e)
print(f"C = {C}")
# ==> C = [67, 146, 188, 205]
```

承诺是 `Z_q` 中一个长度 4 的向量。生产格 PCS 的承诺更大。Greyhound 报告对次数至多 `2^30` 的多项式，求值证明为 53 KB，其具体尺寸设定为达到约 128 位的安全级别（Nguyen &amp; Seiler, 2024）。Hachi 的比较表为 30 变量多项式复现该数字，并把自身置于 55 KB，因此两者在大小上相差不到百分之四（Nguyen et al., 2026）。

大小不是这条线一直在移动的地方。Hachi 所声称的超越 Greyhound 的收益是验证者上渐近的 `lambda` 因子，它把时间从 2.8 秒降到 227 毫秒（Nguyen et al., 2026）。仔细读这组数字。227 毫秒并不是一次测量：Hachi 的表格只计时第一轮，在一台不支持 AVX 的 Mac Mini M4 上为 96.5 毫秒，其正文又为 Greyhound 阶段加上取自私人通信的 130 毫秒尾段。Greyhound 的 2.8 秒是在 AVX-512 Xeon 核心上的整验证者时间。渐近声明自成一体。两个挂钟数字并非在同一台机器上或对同一工作量测得。证明大小自 2024 年以来一直停留在 50 KB 附近，此后的论文在验证者时间、证明者时间、多线性支持与隐藏性上竞争。引用这些数字之一的读者应标注日期并指明参数集，因为各论文的比较基准并不相同。

Module-SIS 的量子姿态是可信的后量子困难性，但有一个关于指数的告诫。对 Module-SIS 或 Module-LWE 没有已知的 Shor 式多项式时间量子攻击。量子格筛法确实改善了设定其参数的攻击中指数的常数。在第 13 章推导的 core-SVP 成本模型中，块大小 `beta` 下一次经典筛法调用的启发式渐近估计（以 RAM 模型计数）为 `2^(0.292 beta + o(beta))`（Avanzi et al., 2021, sec. 5.1.1; Becker et al., 2016）。Laarhoven 对筛法最近邻步骤的量子搜索把它变为 `2^(0.265 beta + o(beta))`（Laarhoven, 2015, sec. 14.2.10），同样是启发式的，且基于该论文的假设：量子搜索能像 RAM 一样访问筛法的经典列表（Laarhoven, 2015, sec. 14.1）。量子收益是在一个随块大小保持线性的指数中的更小常数，因此运行时间 `T` 变为约 `T^0.91` 并保持指数级，这就是与 Shor 的定性差异。

承重的不确定性正是第二部分所识别的那一个：格密码分析自 2016 年以来取得了渐进进展（Albrecht et al., 2016; Guo &amp; Johansson, 2021; MATZOV, 2022），未来的改进将调整具体参数而非攻破构造。注意格 PCS 论文对该调整的报告有多么单薄。Greyhound 把具体尺寸设定为达到约 128 位安全级别，仅以引用陈述其方法，指向 LaBRADOR 的参数以及 Micciancio 和 Regev 的综述来说明秩如何选择；Hachi 使用 Lattice Estimator 对无穷范数下的 Module-SIS 以 128 位目标固定其参数（Nguyen et al., 2026; Nguyen &amp; Seiler, 2024）。两者都没有公布第 13 章为 ML-KEM 走过的逐攻击、逐成本模型分解，因此即使格 PCS 裕度与标准化 KEM 的裕度都读作 128，它们也并非基于同一证据。

### <a id="inner-product-arguments-as-the-transparent-dl-alternative"></a>内积论证：透明 DL 替代方案

Bulletproofs（Bünz et al., 2018）、Halo（Bowe et al., 2019）及其后的 Halo 2（Zcash, 2026）通过素数阶椭圆曲线群上的内积论证（IPA）承诺一个多项式。承诺是单个群元素；对长度为 `N` 的向量，打开是 `O(log N)` 个群元素。绑定性归约到底层曲线上的离散对数问题。设置是透明的：与 KZG 不同，没有陷门。具备 Shor 能力的对手在多项式时间内恢复承诺密钥元素之间的离散对数关系。对手随后通过与 KZG 攻击相同的机制伪造打开：一旦知道离散对数结构，打开方程就成为一个代数恒等式（Shor, 1994）。IPA 的设置透明性对 Shor 没有帮助；透明性论证关乎信任，而非量子安全。

IPA 情形与 KZG 在同一粒度上被 Shor 攻破。第 31 章的表 31.2 把 Halo 2 和 Bulletproofs 与 Groth16、PLONK 一同标为在 Shor 下被攻破。迁移路径通向 L2 的 FRI、默克尔或格 PCS，选择由部署的证明大小、证明者成本和设置透明性目标决定。
## <a id="cryptanalysis-per-family"></a>逐族密码分析

每个族有一个主导的量子攻击。表 32.1 列出每个族的攻击及运维者应对。

表 32.1. 每个承诺族的主导量子攻击。

| 族 | 攻击 | 运维者应对 |
| --- | --- | --- |
| KZG | Shor 从 SRS 恢复 tau，在任意选定求值 z != tau 处伪造打开。 | L2 的结构性替换。无参数修正。 |
| 默克尔 | 对哈希的量子碰撞查找：QRACM 下 BHT 2^{n/3}，无 QRACM 时 CNPS 2^{2n/5}。 | 哈希宽度提升。n = 256 时 85（BHT）/ 102（CNPS）位 PQ；n = 384 时 128（BHT）/ 153（CNPS）位 PQ。 |
| FRI | 默克尔/哈希碰撞裕度（BHT 或 CNPS）加上 Fiat-Shamir/QROM 编译与具体 FRI 参数分析。 | 针对碰撞裕度提升哈希宽度，针对查询漏检项增加查询，并在坏挑战项起约束作用处使用更大的挑战域。Fiat-Shamir/QROM 部分需要在部署参数下的分析来说明是否需要任何更改（第 34 章第 5.6 节）。 |
| 格 PCS | Module-SIS 格密码分析。无已知多项式时间量子攻击；量子筛法在块大小 beta 下把 core-SVP 指数常数从 2^{0.292 beta} 改善到 2^{0.265 beta}。 | 在经典与量子筛法成本模型下，于假设族内部调参。 |
| IPA（Bulletproofs、Halo 2） | Shor 恢复承诺密钥元素之间的 DL 关系，伪造打开。 | L2 的结构性替换。无参数修正。 |

表 32.1 按绑定归约的形状区分三个族。KZG 和 IPA 继承易受 Shor 攻击的离散对数绑定性，无参数修正。默克尔和 FRI 继承抗碰撞性绑定性，可由哈希宽度提升恢复。FRI 的查询漏检项随更多查询而缩小，其坏挑战项随更大挑战域而缩小。FRI 的 Fiat-Shamir/QROM 部分需要在部署参数下的分析。Module-SIS 绑定的格 PCS 依赖一个后量子假设：不存在已知的多项式时间量子攻击，而量子筛法（在设定参数的攻击内部）只给出指数中的常数因子缩减，而非多项式加速。与 Shor 对离散对数的多项式时间攻破相比，这是定性差异，而不只是定量差异。

## <a id="tradeoffs-across-the-four-families"></a>四个族之间的权衡

表 32.2 用具体参数扩展第 31 章的表 31.2。证明大小在两者都产生时包括承诺加打开见证。对元数 `b`，默克尔打开为 `(b-1) * log_b(N) * n` 位，忽略生产部署所绑定的叶值及域元数据。该表引用二叉情形 `b = 2`。在 FRI 行中，`mu` 是为达到目标可靠性而选择的查询重复次数，即上文绑定论证所用的同一 `mu`。它不是安全参数；安全参数是 `Setup(1^lambda, d)` 中的 `lambda`。证明者与验证者成本在多项式次数 `d` 上是渐近的。

表 32.2. 在 128 位经典与 128 位 PQ 目标下的双轴权衡。

| 族 | 设置 | 绑定性 | 证明大小（128 位经典） | 证明大小（128 位 PQ） | 证明者成本 | 验证者成本 |
| --- | --- | --- | --- | --- | --- | --- |
| KZG | 可信（tau 已销毁） | d-SDH（DL） | 96 字节（BLS12-381，名义 128 位，C + W） | 不适用（被 Shor 攻破） | O(d log d) FFT + O(d) 多标量乘 | O(1) + 2 次配对 |
| 默克尔 | 透明 | 抗碰撞性 | (b-1) \* log\_b(N) \* n 位 | 同形式，BHT-128 需 n &gt;= 384 | O(N) 次哈希 | O(log\_b N) 次哈希 |
| FRI | 透明 | 抗碰撞性 + 接近性间隙 | O(mu \* log^2 N) \* n 位 | 同形式，n &gt;= 384，更多查询，必要时更大挑战域；具体参数 QROM 核算因系统而异且待定（第 34 章第 5.6 节） | O(N log N) | O(mu \* log^2 N) |
| 格 PCS（Greyhound） | 透明（公开种子） | Module-SIS | 次数至多 2^30 时约 53 KB（Nguyen &amp; Seiler, 2024） | 同一参数下相同 | O(N) | 至多对数因子的 O(sqrt N) |
| IPA（Bulletproofs / Halo 2） | 透明 | DL | O(log N) 个群元素 | 不适用（被 Shor 攻破） | O(N) 次群运算 | O(N) 或递归下 O(log^2 N) |

在 128 位经典下，被 Shor 攻破的族（KZG 与 IPA）证明最小，但在 128 位 PQ 下没有恢复路径。优先考虑证明大小的部署面临结构性迁移。

基于哈希的族（默克尔与 FRI）在 128 位 PQ 下通过哈希宽度提升恢复其碰撞裕度，FRI 通过更多查询缩小查询漏检项，并在坏挑战项起约束作用处通过更大挑战域缩小该项。沿这条路径，证明大小保持在经典大小的小常数因子之内。FRI 的 Fiat-Shamir 编译随后是否达到目标，则是表 32.2 记录为待定（见上文注记）的 QROM 问题。

格族在 128 位经典与 128 位 PQ 下携带相同的证明大小，因为其绑定性已依赖于一个后量子假设。权衡在于绝对大小：对 Greyhound，次数至多 `2^30` 时约 53 KB（Nguyen &amp; Seiler, 2024），而在可比参数下 KZG 为 96 字节、默克尔为数百字节。它与普通 IPA 行共同的一点是验证者不是多对数的：未经修改的 Bulletproofs 验证在向量长度上是线性的（Bünz et al., 2018），而分摊它的递归累积是一项单独的条件，而非单次验证的成本。Greyhound 的证明在次数上界上是多对数的，但其验证者运行于它的平方根（Nguyen &amp; Seiler, 2024），这就是其后的论文在验证而非大小上竞争的原因。

所有透明设置（默克尔、FRI、格 PCS、IPA）都避开了 KZG 所携带的可信设置风险。在 KZG 中，一个被攻破的可信设置仪式会泄露 `tau`，并摧毁 SRS 每个用户的绑定性，这与是否存在量子计算机无关。对 KZG 的 Shor 攻破是同一风险的后量子版本：对手直接从 SRS 恢复 `tau`，无需被腐蚀的仪式参与者。

## <a id="where-chapter-32-ends-and-chapter-33-picks-up"></a>第 32 章在哪里结束，第 33 章从哪里接续

本章推导了表 31.2 的 L2 列。四个族被定价，其中三个达到共同深度，格族则差一个求值打开协议；答案分成三路而非两路。KZG 与 IPA 被 Shor 攻破，无参数修正。默克尔通过哈希宽度提升恢复。FRI 的 L2 裕度需要那次提升，外加更多查询，并在坏挑战项起约束作用处加上上述权衡所指的更大挑战域；而其 Fiat-Shamir 编译带有表 32.2 记录的 QROM 告诫。格 PCS 已依赖一个后量子假设，并以绝对大小为其付出代价。此层之上的任何东西都未被分析。

第 33 章接手 L4，即把这些承诺上构建的交互协议编译为非交互式证明的 Fiat-Shamir 变换。它把已部署系统分为三档——三移动 Sigma 协议、多轮交互论证、基于 FRI 的 SNARK——各配其所陈述的已发表 QROM 结果，并推导前两档界背后的 measure-and-reprogram 技术。这种连续性既是结构上的也是具体的：第 33 章的 Schnorr 示例复用本章的玩具群，`p = 2027` 及由 `g = 4` 生成的阶 1013 子群。第 33 章把子群阶写作 `n`，与第 31 章一致，把 `q` 留给对手的量子查询预算。

第 33 章没有关闭的是上面的注记。它呈现 Fiat-Shamir 安全证明，并为其前两档推导挑战宽度（第二档在一个规定模型下），而对 FRI 不推导。第 34 章第 5.6 节所列生产 FRI 流水线的部署参数核算，是该节记录的开放项，而第 35 章是把已部署流水线对照它来解读之处。L3 没有自己的章节，原因如第 31 章所述：它不承载单独的计算困难性假设，因此其姿态继承自此处选择的 L2。第 34 章仍在复合可靠性预算内为其信息论贡献定价。

## <a id="exercises"></a>练习

E1. ethSTARK 建议的 80 位配置在随机预言机模型下以计入其 20 位 grinding 达到 80 位猜测安全性，并在其 FRI 默克尔层使用 160 位摘要的 BLAKE2s（Ben-Sasson, 2021, sec. 3.5 与 §5.10.1）。计算 160 位哈希的 BHT 与 CNPS 后量子碰撞界。在三种情形下论证 160 位是否足够。(a) 针对 BHT 量子对手的 80 位抗碰撞裕度。(b) 针对 CNPS 无 QRACM 对手的同一目标。(c) 本书作为长期目标采用的更严格 128 位 PQ 碰撞裕度。说明每种情形所需的最小哈希输出宽度。与假想的 256、320 和 384 位输出作对比，并说明它们在每种模型中哪一个达到 128 位目标。

E2. 在安全素数 `p = 2027` 上构造一个玩具 SRS，陷门 `tau = 500`，次数 4。通过在阶 1013 子群上暴力搜索来模拟 Shor 的离散对数子程序。验证恢复的值等于 `tau`。使用 `forge_opening` 为多项式 `[7, 11, 13, 17, 19]` 的承诺在 `z = 100` 处针对求值声明 `y_fake = 42` 产生一个见证 `W_fake`。直接在群中验证伪造，检查 `W_fake^(tau - z) mod p` 等于 `(C * g^{-y_fake}) mod p`，这正是配对方程所编码的代数恒等式。

E3. 2024–2026 年文献报告了一条相互关联的格 PCS 构造线：Hwang-Seo-Song 2024、Greyhound（Nguyen-Seiler 2024）、Jindo（Hwang-Lee-Seo-Song 2026）、Hachi（Nguyen-O’Rourke-Zhang 2026）以及 Serval（eprint 2025/1903，被撤回的 HyperWolf 的优化后继（Zhang, Chow, et al., 2025; Zhang, Gao, et al., 2025））。阅读摘要，确定在三种情形下哪篇论文是当前前沿。(a) 128 位 PQ 下证明大小最小的单变量多项式承诺。(b) 同一目标下证明大小最小的多线性多项式承诺。(c) 128 位 PQ 下验证者时间最低。说明所选定论文在每种情形下报告的具体证明大小与参数集。

E4. 按第 32 章的四个族对 Binius 的承诺方案（Diamond &amp; Posen, 2025）归类。Binius 在二进制域的塔上运行，并通过多线性多项式码字上的默克尔树承诺。它属于默克尔族、FRI 族、新的格族，还是其他什么？用一段话论证，并说明你的分类的量子姿态。向前指路：第 34 章构建与该分类并列的 FRI 流水线，在素数域 `F_97` 而非二进制域塔上，且不处理 Binius。

这些练习的完整解答与编辑说明见[附录 D 第 32 章](../appendix-d-solutions/ch32)。另有一条用于重建而非阅读的独立路径：包 `exercises/ch32-commitment-schemes` 把本章讲授的每个函数都替换为占位实现。运行 `PQC_IMPL=exercises pytest tests/ch32`，用证明参考实现的那套测试来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-ajtai1996"></a>Ajtai, M. (1996). Generating hard instances of lattice problems (extended abstract). *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 99–108. [https://doi.org/10.1145/237814.237838](https://doi.org/10.1145/237814.237838)
- <a id="bib-albrechtbaiducas2016"></a>Albrecht, M. R., Bai, S., &amp; Ducas, L. (2016). A subfield lattice attack on overstretched NTRU assumptions: Cryptanalysis of some FHE and graded encoding schemes. *Advances in Cryptology – CRYPTO 2016*, *9814*, 153–178. [https://doi.org/10.1007/978-3-662-53018-4\_6](https://doi.org/10.1007/978-3-662-53018-4_6)
- <a id="bib-kyberround3spec"></a>Avanzi, R., Bos, J., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schanck, J. M., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2021). *CRYSTALS-Kyber Algorithm Specifications and Supporting Documentation (Version 3.02)*. NIST Post-Quantum Cryptography Project, Round 3 submission package. [https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf](https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf)
- <a id="bib-beckerducasgamalaarhoven2016"></a>Becker, A., Ducas, L., Gama, N., &amp; Laarhoven, T. (2016). New directions in nearest neighbor searching with applications to lattice sieving. *Proceedings of the 27th Annual ACM-SIAM Symposium on Discrete Algorithms (SODA)*, 10–24. [https://doi.org/10.1137/1.9781611974331.ch2](https://doi.org/10.1137/1.9781611974331.ch2)
- <a id="bib-bensassonethstark2021"></a>Ben-Sasson, E. (2021). *ethSTARK Documentation*. IACR ePrint 2021/582. [https://eprint.iacr.org/2021/582](https://eprint.iacr.org/2021/582)
- <a id="bib-bensassonbentovhoreshriabzev2018fri"></a>Ben-Sasson, E., Bentov, I., Horesh, Y., &amp; Riabzev, M. (2018). Fast Reed-Solomon Interactive Oracle Proofs of Proximity. *45th International Colloquium on Automata, Languages, and Programming (ICALP 2018)*. [https://doi.org/10.4230/LIPIcs.ICALP.2018.14](https://doi.org/10.4230/LIPIcs.ICALP.2018.14)
- <a id="bib-bensassoncarmonishaikoppartysaraf2020"></a>Ben-Sasson, E., Carmon, D., Ishai, Y., Kopparty, S., &amp; Saraf, S. (2020). Proximity Gaps for Reed-Solomon Codes. *Proceedings of the 61st IEEE Annual Symposium on Foundations of Computer Science (FOCS 2020)*, 900–909. [https://doi.org/10.1109/FOCS46700.2020.00088](https://doi.org/10.1109/FOCS46700.2020.00088)
- <a id="bib-bensassongoldbergkoppartysaraf2019"></a>Ben-Sasson, E., Goldberg, L., Kopparty, S., &amp; Saraf, S. (2020). DEEP-FRI: Sampling Outside the Box Improves Soundness. *Proceedings of the 11th Innovations in Theoretical Computer Science Conference (ITCS 2020)*. [https://doi.org/10.4230/LIPIcs.ITCS.2020.5](https://doi.org/10.4230/LIPIcs.ITCS.2020.5)
- <a id="bib-beullensseiler2023"></a>Beullens, W., &amp; Seiler, G. (2023). LaBRADOR: Compact Proofs for R1CS from Module-SIS. *Advances in Cryptology — CRYPTO 2023*, 518–548. [https://doi.org/10.1007/978-3-031-38554-4\_17](https://doi.org/10.1007/978-3-031-38554-4_17)
- <a id="bib-blockgarretakatzthalertiwarizajac2023"></a>Block, A. R., Garreta, A., Katz, J., Thaler, J., Tiwari, P. R., &amp; Zajac, M. (2023). Fiat-Shamir Security of FRI and Related SNARKs. *Advances in Cryptology — ASIACRYPT 2023*, 3–40. [https://doi.org/10.1007/978-981-99-8724-5\_1](https://doi.org/10.1007/978-981-99-8724-5_1)
- <a id="bib-bowegrigghopwood2019"></a>Bowe, S., Grigg, J., &amp; Hopwood, D. (2019). *Recursive Proof Composition without a Trusted Setup*. IACR ePrint 2019/1021. [https://eprint.iacr.org/2019/1021](https://eprint.iacr.org/2019/1021)
- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-bunzbootlebonehpoelstrawuillemaxwell2018"></a>Bünz, B., Bootle, J., Boneh, D., Poelstra, A., Wuille, P., &amp; Maxwell, G. (2018). Bulletproofs: Short Proofs for Confidential Transactions and More. *2018 IEEE Symposium on Security and Privacy (SP)*. [https://doi.org/10.1109/SP.2018.00020](https://doi.org/10.1109/SP.2018.00020)
- <a id="bib-chaillouxnayaplasenciaschrottenloher2017"></a>Chailloux, A., Naya-Plasencia, M., &amp; Schrottenloher, A. (2017). An Efficient Quantum Collision Search Algorithm and Implications on Symmetric Cryptography. *Advances in Cryptology — ASIACRYPT 2017*, 211–240. [https://doi.org/10.1007/978-3-319-70697-9\_8](https://doi.org/10.1007/978-3-319-70697-9_8)
- <a id="bib-chiesamanoharspooner2019"></a>Chiesa, A., Manohar, P., &amp; Spooner, N. (2019). Succinct Arguments in the Quantum Random Oracle Model. *Theory of Cryptography — TCC 2019*, 1–29. [https://doi.org/10.1007/978-3-030-36033-7\_1](https://doi.org/10.1007/978-3-030-36033-7_1)
- <a id="bib-diamondposen2023"></a>Diamond, B. E., &amp; Posen, J. (2025). Succinct Arguments over Towers of Binary Fields. *Advances in Cryptology — EUROCRYPT 2025, Part IV*, *15604*, 93–122. [https://doi.org/10.1007/978-3-031-91134-7\_4](https://doi.org/10.1007/978-3-031-91134-7_4)
- <a id="bib-gabizonwilliamsonciobotaru2019"></a>Gabizon, A., Williamson, Z. J., &amp; Ciobotaru, O. (2019). *PLONK: Permutations over Lagrange-bases for Oecumenical Noninteractive Arguments of Knowledge*. IACR ePrint 2019/953. [https://eprint.iacr.org/2019/953](https://eprint.iacr.org/2019/953)
- <a id="bib-golovnevleesettythalerwahby2021"></a>Golovnev, A., Lee, J., Setty, S., Thaler, J., &amp; Wahby, R. S. (2023). Brakedown: Linear-time and Field-agnostic SNARKs for R1CS. *Advances in Cryptology — CRYPTO 2023*. [https://doi.org/10.1007/978-3-031-38545-2\_7](https://doi.org/10.1007/978-3-031-38545-2_7)
- <a id="bib-groth2016"></a>Groth, J. (2016). On the Size of Pairing-based Non-interactive Arguments. *Advances in Cryptology — EUROCRYPT 2016*. [https://doi.org/10.1007/978-3-662-49896-5\_11](https://doi.org/10.1007/978-3-662-49896-5_11)
- <a id="bib-guojohansson2021"></a>Guo, Q., &amp; Johansson, T. (2021). Faster dual lattice attacks for solving LWE with applications to CRYSTALS. In M. Tibouchi &amp; H. Wang (Eds.), *Advances in Cryptology – ASIACRYPT 2021* (Vol. 13093, pp. 33–62). Springer. [https://doi.org/10.1007/978-3-030-92068-5\_2](https://doi.org/10.1007/978-3-030-92068-5_2)
- <a id="bib-hopwoodbowehornbywilcox2025"></a>Hopwood, D.-E., Bowe, S., Hornby, T., &amp; Wilcox, N. (2026). *Zcash Protocol Specification, Version v2026.7.0 &#91;NU6.2&#93;* &#91;Protocol Specification&#93;. [https://zips.z.cash/protocol/protocol.pdf](https://zips.z.cash/protocol/protocol.pdf)
- <a id="bib-hwangleeseosong2026"></a>Hwang, I., Lee, H., Seo, J., &amp; Song, Y. (2026). *Jindo: Practical Lattice-Based Polynomial Commitments for Client-Side Proving*. IACR ePrint 2026/044. [https://eprint.iacr.org/2026/044](https://eprint.iacr.org/2026/044)
- <a id="bib-hwangseosong2024"></a>Hwang, I., Seo, J., &amp; Song, Y. (2024). Concretely Efficient Lattice-based Polynomial Commitment from Standard Assumptions. *Advances in Cryptology — CRYPTO 2024*. [https://doi.org/10.1007/978-3-031-68403-6\_13](https://doi.org/10.1007/978-3-031-68403-6_13)
- <a id="bib-katezaveruchagoldberg2010"></a>Kate, A., Zaverucha, G. M., &amp; Goldberg, I. (2010). Constant-Size Commitments to Polynomials and Their Applications. In *Advances in Cryptology — ASIACRYPT 2010* (Vol. 6477, pp. 177–194). Springer. [https://doi.org/10.1007/978-3-642-17373-8\_11](https://doi.org/10.1007/978-3-642-17373-8_11)
- <a id="bib-laarhoven2015thesis"></a>Laarhoven, T. (2015). *Search Problems in Cryptography: From Fingerprinting to Lattice Sieving* &#91;Phdthesis, Eindhoven University of Technology&#93;. [https://research.tue.nl/en/publications/search-problems-in-cryptography-from-fingerprinting-to-lattice-si/](https://research.tue.nl/en/publications/search-problems-in-cryptography-from-fingerprinting-to-lattice-si/)
- <a id="bib-langloisstehle2015"></a>Langlois, A., &amp; Stehlé, D. (2015). Worst-case to average-case reductions for module lattices. *Designs, Codes and Cryptography*, *75*(3), 565–599. [https://doi.org/10.1007/s10623-014-9938-4](https://doi.org/10.1007/s10623-014-9938-4)
- <a id="bib-matzov2022"></a>MATZOV. (2022). *Report on the Security of LWE: Improved Dual Lattice Attack*. Zenodo. [https://doi.org/10.5281/zenodo.6412486](https://doi.org/10.5281/zenodo.6412486)
- <a id="bib-merkle1989"></a>Merkle, R. C. (1989). A Certified Digital Signature. *Advances in Cryptology – CRYPTO ’89*, *435*, 218–238. [https://doi.org/10.1007/0-387-34805-0\_21](https://doi.org/10.1007/0-387-34805-0_21)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nguyenorourkezhang2026"></a>Nguyen, N. K., O’Rourke, G., &amp; Zhang, J. (2026). *Hachi: Efficient Lattice-Based Multilinear Polynomial Commitments over Extension Fields*. IACR ePrint 2026/156. [https://eprint.iacr.org/2026/156](https://eprint.iacr.org/2026/156)
- <a id="bib-nguyenseiler2024"></a>Nguyen, N. K., &amp; Seiler, G. (2024). Greyhound: Fast Polynomial Commitments from Lattices. *Advances in Cryptology — CRYPTO 2024*. [https://doi.org/10.1007/978-3-031-68403-6\_8](https://doi.org/10.1007/978-3-031-68403-6_8)
- <a id="bib-sakemikannowahby2026"></a>Sakemi, Y., Kanno, S., &amp; Wahby, R. S. (2026). *Pairing-Friendly Curves*. IRTF CFRG Internet-Draft draft-irtf-cfrg-pairing-friendly-curves-14. [https://datatracker.ietf.org/doc/html/draft-irtf-cfrg-pairing-friendly-curves-14](https://datatracker.ietf.org/doc/html/draft-irtf-cfrg-pairing-friendly-curves-14)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-ncscnextsteps"></a>UK National Cyber Security Centre. (2024). *Next steps in preparing for post-quantum cryptography*. NCSC guidance paper. [https://www.ncsc.gov.uk/paper/next-steps-in-preparing-for-post-quantum-cryptography](https://www.ncsc.gov.uk/paper/next-steps-in-preparing-for-post-quantum-cryptography)
- <a id="bib-nsa_cnsa2"></a>US National Security Agency. (2022). *Commercial National Security Algorithm Suite 2.0*. NSA Cybersecurity Advisory. [https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA\_CNSA\_2.0\_ALGORITHMS.PDF](https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS.PDF)
- <a id="bib-zcashhalo2book2026"></a>Zcash. (2026). *The halo2 Book*. zcash.github.io/halo2, read 15 September 2026. [https://zcash.github.io/halo2/](https://zcash.github.io/halo2/)
- <a id="bib-serval2025"></a>Zhang, L., Chow, S. S. M., Gao, S., &amp; Xiao, B. (2025). *Serval: Slack-Free ℓ₂-Sound Polynomial Commitments from Lattices*. IACR ePrint 2025/1903. [https://eprint.iacr.org/2025/1903](https://eprint.iacr.org/2025/1903)
- <a id="bib-hyperwolf2025"></a>Zhang, L., Gao, S., &amp; Xiao, B. (2025). *HyperWolf: Efficient Polynomial Commitment Schemes from Lattices*. IACR ePrint 2025/922. [https://eprint.iacr.org/2025/922](https://eprint.iacr.org/2025/922)

---

**← 上一页：** [第 31 章：四层分解](ch31-four-layer-decomposition) ｜ **下一页：** [第 33 章：QROM 中的 Fiat-Shamir](ch33-fiat-shamir-qrom) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 20, 2026*
