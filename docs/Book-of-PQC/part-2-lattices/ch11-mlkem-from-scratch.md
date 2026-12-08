---
title: Chapter-11-ML-KEM-from-Scratch
parent: Part-2-Lattices
---

# <a id="_top"></a>第 11 章：从零实现 ML-KEM（FIPS 203）

[首页](../index) › [第二部分：基于格的密码学](index) › 第 11 章：从零实现 ML-KEM（FIPS 203）

## 本页目录

- [K-PKE：带压缩的 Module-Regev](#k-pke-as-module-regev-with-compression)
- [一个具体的 ML-KEM-768 参数与种子推导](#a-concrete-ml-kem-768-parameter-and-seed-derivation)
- [ML-KEM 数学预备知识](#the-ml-kem-math-preliminaries)
- [逐步构造](#step-by-step-construction)
  - [序列化：ByteEncode 与 ByteDecode](#serialization-byteencode-and-bytedecode)
  - [哈希原语：H、G、PRF、XOF、J](#hash-primitives-h-g-prf-xof-j)
  - [采样：CBD\_eta 与拒绝采样均匀分布](#sampling-cbd_eta-and-rejection-sampled-uniform)
  - [（256, 3329）处的专用部分 NTT](#the-specialized-partial-ntt-at-256-3329)
  - [K-PKE.KeyGen](#k-pkekeygen)
  - [K-PKE.Encrypt](#k-pkeencrypt)
  - [K-PKE.Decrypt](#k-pkedecrypt)
  - [Fujisaki-Okamoto 封装层](#the-fujisaki-okamoto-wrapper)
- [密码分析与已知攻击](#cryptanalysis-and-known-attacks)
- [第二部分内部的权衡](#tradeoffs-inside-part-ii)
- [练习](#exercises)
- [参考文献](#references)

ML-KEM 可以读作把第 10 章的 Regev 风格加密模式搬到第 9 章的 Module-LWE 设定中（National Institute of Standards and Technology, 2024）。噪声分布从第 10 章所用的玩具均匀分布切换为中心二项分布 $\text{CBD}_\eta$。密文经过压缩以削减字节。具体的压缩映射在 Kyber 的 NIST PQC 提交中引入，并由 FIPS 203 标准化。整个构造被包进 Fujisaki-Okamoto 变换，把它从 IND-CPA 提升到 IND-CCA2。底层的解密恒等式与第 10 章的相同：$c_2 - s^\top c_1$ 恢复出 $\text{Decompress}_1(\mu) \in \\{0, 1665\\}$ 加上一个有界噪声项。这里 $1665 = \lceil q/2 \rceil$ 是 FIPS 203 在 $q = 3329$ 时对消息比特 $1$ 的向上舍入（round-half-up）像。改变的是秘密所处的代数、噪声所抽取的分布，以及密文如何打包并在解封装时被验证。

本章在 FIPS 203 规定的 ML-KEM-768 参数集 $(n, q, k) = (256, 3329, 3)$ 上构建整个构造（National Institute of Standards and Technology, 2024），并且与 NIST 自动化密码验证协议（ACVP）的测试向量逐字节匹配。第二个论断是一项实现结果，而非标准所报告的内容，`tests/ch11/test_vectors.py` 正是检查它的地方。第 13 章处理确定三个标准化参数集的原始与对偶格攻击。

## <a id="k-pke-as-module-regev-with-compression"></a>K-PKE：带压缩的 Module-Regev

K-PKE 是 ML-KEM 底层所依赖的公钥加密组件（National Institute of Standards and Technology, 2024）。它继承第 10 章 Regev 的秘密消去恒等式，并改变四件事。第一，秘密生活在 $R_q^k$ 中而非 $\mathbb{Z}_q^n$。第二，噪声分布是 $\text{CBD}_\eta$ 而非第 10 章的玩具均匀分布。第三，密文在每个坐标上被压缩到 $d_u$ 与 $d_v$ 比特以削减传输字节。第四，每个多项式乘法都在 NTT 域中运行，因为 $R_q$ 在 $\zeta = 17$ 处允许一个专用变换。

FO 封装层不触碰 K-PKE 内部（Fujisaki &amp; Okamoto, 1999）。它位于 K-PKE 周围，从消息的哈希导出加密随机性，并在解封装时重新加密以检测被篡改的密文。当重加密检查失败时，解封装器返回一个从每密钥拒绝种子导出的伪随机值，使得对抗性密文无法通过误差预言机探测秘密（Hofheinz et al., 2017）。

## <a id="a-concrete-ml-kem-768-parameter-and-seed-derivation"></a>一个具体的 ML-KEM-768 参数与种子推导

ML-KEM-768 以模秩 $k = 3$、噪声宽度 $(\eta_1, \eta_2) = (2, 2)$、压缩宽度 $(d_u, d_v) = (10, 4)$ 工作在 NIST 安全类别 3（National Institute of Standards and Technology, 2024）。封装密钥为 $1184$ 字节，解封装密钥为 $2400$ 字节，密文为 $1088$ 字节，共享秘密为 $32$ 字节。字节长度由参数集固定，并在下面代码中依据 FIPS 203 §8 表 3（字节长度）以及 §5–§7 的 K-PKE 与 ML-KEM 算法计算。

另外两个集合在四个数字上与 ML-KEM-768 不同，其余一切都与它一致。三者都固定 $n = 256$、$q = 3329$、$\eta_2 = 2$，且三者都返回 $32$ 字节的共享秘密。

| 集合 | $k$ | $\eta_1$ | $(d_u, d_v)$ | 类别 | $\text{ek}$ | $\text{dk}$ | $c$ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ML-KEM-512 | 2 | 3 | (10, 4) | 1 | 800 | 1632 | 768 |
| ML-KEM-768 | 3 | 2 | (10, 4) | 3 | 1184 | 2400 | 1088 |
| ML-KEM-1024 | 4 | 2 | (11, 5) | 5 | 1568 | 3168 | 1568 |

尺寸以字节为单位。参数列来自 FIPS 203 §8 表 2，尺寸列来自 §8 表 3，类别列来自 §8 周围的正文而非这两张表（National Institute of Standards and Technology, 2024）。

一个在 NIST ACVP 测试用例 26 处的具体参数实例固定了种子并复现出精确的字节长度。本代码块推导 $(\rho, \sigma)$ 与固定字节长度；它不运行完整的封装，后者由下面的逐步构造逐步搭建出来。

```python
import hashlib


# ML-KEM-768 parameter constants from FIPS 203 Section 8 Table 2.
n, q, k = 256, 3329, 3
eta_1, eta_2 = 2, 2
d_u, d_v = 10, 4


# Derived byte lengths from FIPS 203 Section 8 Table 3 and the K-PKE/ML-KEM algorithms.
ek_len = 384 * k + 32
dk_pke_len = 384 * k
dk_len = dk_pke_len + ek_len + 32 + 32
ct_len = 32 * (d_u * k + d_v)
ss_len = 32


# NIST ACVP test case ML-KEM-768 tcId = 26 seeds.
d_hex = "A2B4BCA315A6EA4600B4A316E09A2578AA1E8BCE919C8DF3A96C71C843F5B38B"
z_hex = "D6BF055CB7B375E3271ED131F1BA31F83FEF533A239878A71074578B891265D1"
d = bytes.fromhex(d_hex)
z = bytes.fromhex(z_hex)


# The K-PKE seed derivation: G(d || k) splits SHA3-512 into (rho, sigma).
rho_sigma = hashlib.sha3_512(d + bytes([k])).digest()
rho = rho_sigma[:32]
sigma = rho_sigma[32:]


print("ek_len =", ek_len)
print("dk_len =", dk_len)
print("ct_len =", ct_len)
print("ss_len =", ss_len)
print("rho[:8]   =", rho[:8].hex())
print("sigma[:8] =", sigma[:8].hex())
# ==> ek_len = 1184
# ==> dk_len = 2400
# ==> ct_len = 1088
# ==> ss_len = 32
# ==> rho[:8]   = e2212400769de8e1
# ==> sigma[:8] = ea2f872a82cc0c20
```

本章打印的每个 Python 代码块在配套仓库中也是一个独立文件，位于 `chapter-code/ch11/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式及其运行环境。

密钥生成器接收 $32$ 字节种子 $d$，并对拼接 $d \mathbin\Vert k$ 应用 $G = \text{SHA3-512}$，其中字节 $k$ 是等于模秩的域分隔符。$G(d \mathbin\Vert k)$ 的两个 $32$ 字节半部分成为矩阵种子 $\rho$ 与噪声种子 $\sigma$。FIPS 203 固定了精确的字节顺序，使得对同一 $d$ 做哈希的两个实现产生相同的导出种子（National Institute of Standards and Technology, 2024）。K-PKE.KeyGen 与 ML-KEM 封装层由 `pytest tests/ch11/test_vectors.py` 对照 NIST 测试向量进行验证。提交的固定数据文件位于 `tests/ch11/vectors/ml_kem_{512,768,1024}_acvp.json`。这些固定数据由 NIST ACVP 服务器引入。消费这些向量的 FIPS 验证项目是密码算法验证项目（CAVP），这是标准中用来指代 FIPS 203 §6 所引测试范围的名称（National Institute of Standards and Technology, 2024）。

## <a id="the-ml-kem-math-preliminaries"></a>ML-KEM 数学预备知识

有四个对象反复出现：环 $R_q$ 及其部分 NTT、秩 $k$ 处的 Module-LWE 问题、中心二项分布 $\text{CBD}_\eta$，以及 $\mathbb{Z}_q$ 上的压缩与解压缩映射。

**$(n, q) = (256, 3329)$ 处的环 $R_q$。** 该环为 $R_q = \mathbb{Z}_{3329}[x] / (x^{256} + 1)$。整数 $q = 3329$ 为素数。整数 $256$ 整除 $q - 1 = 3328 = 256 \cdot 13$，因此 $\mathbb{Z}_q$ 有一个 $256$ 次本原单位根。整数 $512$ 不整除 $q - 1$，因此 $\mathbb{Z}_q$ 没有 $512$ 次本原单位根（National Institute of Standards and Technology, 2024）。$\mathbb{Z}_q^\times$ 中有 $\phi(256) = 128$ 个 $256$ 次本原单位根。FIPS 203 固定 $\zeta = 17$ 为 ML-KEM 所用的具体那个，并指出 $\zeta^{128} = -1 \pmod q$，这可直接验证。

多项式 $x^{256} + 1$ 在 $\mathbb{Z}_q$ 上分解为 $128$ 个二次多项式而非 $256$ 个线性多项式，因为只有 $256$ 次本原单位根可用。分解为

$$
x^{256} + 1 = \prod_{i=0}^{127} \bigl(x^2 - \zeta^{2\,\text{BitRev}_7(i) + 1}\bigr) \pmod q,
$$

其中 $\text{BitRev}_7$ 反转 $i$ 的七位二进制表示。因此 $R_q$ 上的 NTT 是一个**部分** NTT：它把 $R_q$ 拆成 $128$ 个二次扩张 $\mathbb{Z}_q[X] / (X^2 - \gamma_i)$ 的乘积，而非 $256$ 个 $\mathbb{Z}_q$ 的拷贝。NTT 域中的乘法并非逐点：每相邻的一对系数代表不同二次扩张中的一个 $1$ 次多项式，而基情形乘法把这样的两对映射到一个新的对。下文关于专用部分 NTT 的小节给出完整定义。FIPS 203 §4.3 与算法 9、10、11、12 对其进行了形式化（National Institute of Standards and Technology, 2024）。

**秩 $k$ 处的 Module-LWE。** 第 9 章引入了 Module-LWE，作为 Ring-LWE 与扁平 LWE 之间的中间问题（Langlois &amp; Stehlé, 2015）。秩 $k$、$m$ 个样本的一般 Module-LWE 实例抽取秘密 $\mathbf{s} \in R_q^k$、矩阵 $\mathbf{A} \in R_q^{m \times k}$ 与误差 $\mathbf{e} \in R_q^m$。该实例输出样本 $(\mathbf{A}, \mathbf{t} = \mathbf{A} \mathbf{s} + \mathbf{e})$，其中 $\mathbf{t} \in R_q^m$。在 K-PKE 中，行数被设为等于模秩，因此 $\mathbf{A} \in R_q^{k \times k}$、$\mathbf{t} \in R_q^k$。三个 ML-KEM 参数集分别在 $k \in \\{2, 3, 4\\}$ 处实例化它，对应 ML-KEM-$512$、ML-KEM-$768$ 与 ML-KEM-$1024$。环与模数在三个集合中都固定为 $(n, q) = (256, 3329)$，因此扩展安全级别是通过提高 $k$ 而非扩大环来实现的。

**中心二项分布。** ML-KEM 从 $\text{CBD}_\eta$ 抽取秘密与误差多项式，这是一个支撑集为 $\\{-\eta, -\eta + 1, \ldots, \eta\\}$ 的离散分布（National Institute of Standards and Technology, 2024）。定义为

$$
\text{CBD}_\eta = \sum_{i=1}^{\eta} (a_i - b_i),
$$

其中每个 $a_i$ 与 $b_i$ 都是独立的公平硬币投掷。在 $\eta = 2$ 时支撑集为 $\\{-2, -1, 0, 1, 2\\}$，概率为 $(1/16, 4/16, 6/16, 4/16, 1/16)$。在 $\eta = 3$ 时支撑集为 $\\{-3, \ldots, 3\\}$，具有相应的二项权重。该分布对称，均值为零、方差为 $\eta / 2$，因此 $\text{CBD}_2$ 的方差为 $1$，$\text{CBD}_3$ 的方差为 $1.5$。FIPS 203 §4.2.2 使用 $\text{CBD}_\eta$ 取代第 10 章教学用 Regev 的玩具均匀噪声（National Institute of Standards and Technology, 2024）。

第 8 章“哪种误差分布”的注释把中心二项分布与玩具的均匀噪声以及 $\bar\Psi_\alpha$（Regev 定理所用的舍入高斯分布）并列，并说明了为什么三者在归约中不可互换（Regev, 2009）。本章新增之处在于秘密也从中心二项分布抽取，而第 8 至 10 章均匀抽取秘密。

从误差分布抽取的秘密不会让 LWE 在诸如 $q = 3329$ 的素数幂模数下变得更简单：依据 Applebaum、Cash、Peikert 与 Sahai 的引理 2，针对该形式的求解器同样能求解任意秘密的 LWE。该引理在花费 $O(n^2)$ 个样本、以高概率在一个可逆块上之后，把任意秘密的样本映射到此类秘密的样本，并把均匀样本映射到均匀样本（Applebaum et al., 2009, sec. 3.1）。它针对普通 LWE 陈述并保持误差分布不变，因此它本身并不能把第 8 章与第 9 章的高斯误差归约变成关于 ML-KEM 模形式与中心二项参数的定理。

**压缩与解压缩。** 一个 $\text{Compress}_d$ 映射接收 $x \in \mathbb{Z}_q$，返回环上最接近 $q / 2^d$ 的倍数在 $\\{0, 1, \ldots, 2^d - 1\\}$ 中的下标：

$$
\text{Compress}_d(x) = \left\lfloor \frac{2^d \cdot x}{q} \right\rceil \bmod 2^d,
$$

其中 $\lfloor \cdot \rceil$ 为向上舍入到最近整数（round-half-up）（National Institute of Standards and Technology, 2024）。逆映射 $\text{Decompress}_d(y) = \lfloor q \cdot y / 2^d \rceil$ 映射回 $\mathbb{Z}_q$。压缩是有损的。往返误差被最近倍数的半宽所界住：

$$
\bigl|\text{Decompress}_d\bigl(\text{Compress}_d(x)\bigr) - x\bigr| \leq \left\lceil \frac{q}{2^{d+1}} \right\rceil,
$$

其中绝对值在 $\mathbb{Z}_q$ 的对称代表元中取。在 $q = 3329$、$d = 10$ 时该界为 $2$。在 $d = 4$ 时该界为 $105$。这两个数字直接进入 K-PKE 噪声预算，而该预算必须在压缩误差之上覆盖 Module-LWE 误差。特殊情况 $d = 1$ 支配消息编码：$\text{Decompress}_1(0) = 0$，且在 $q = 3329$ 时 $\text{Decompress}_1(1) = \lceil q/2 \rceil = 1665$，这来自中点 $q/2 = 1664.5$ 处的向上舍入。因此编码消息生活在 $\\{0, 1665\\}^n$ 而非 $\\{0, 1664\\}^n$（National Institute of Standards and Technology, 2024）。

**扩展噪声预算。** 只要解码器输入与编码消息（它等于 $\text{Decompress}_1(\text{ByteDecode}_1(m))$，是 $\\{0, 1665\\}^n$ 中的一个元素）之间的总对称代表元距离在每个坐标上都保持在 $q/4$ 以下，K-PKE 就能正确解密。解码器输入为 $\tilde v - \mathbf{s}^\top \tilde{\mathbf{u}}$，其中 $\tilde{\mathbf{u}}$ 与 $\tilde v$ 是解压缩后的密文部分。压缩密文 $(\mathbf u, v)$ 解压缩为 $(\tilde{\mathbf u}, \tilde v) = (\mathbf u + \delta_u, v + \delta_v)$，因此用第 10 章的秘密消去恒等式展开得到

$$
\tilde v - \mathbf{s}^\top \tilde{\mathbf u} = \text{Decompress}_1(\text{ByteDecode}_1(m)) + \mathbf{e}^\top \mathbf{y} - \mathbf{s}^\top \mathbf{e}_1 + e_2 + \delta_v - \mathbf{s}^\top \delta_u,
$$

其中 $\mathbf{y}$ 是加密临时向量（FIPS 203 算法 14 的名称，本章保留 $r$ 表示 $32$ 字节硬币种子），$\delta_u$、$\delta_v$ 分别是 $\mathbf u$ 与 $v$ 上的压缩误差。$\mathbf{u}$ 上的压缩误差以 $-\mathbf{s}^\top \delta_u$ 的形式、乘以秘密后进入解码器，而非裸的 $+\delta_u$，因为解压缩后的密文是 $\mathbf{u} + \delta_u$，且与 $\mathbf{s}$ 的内积会把 $\delta_u$ 项传播过去。

两个 Module-LWE 内积项 $\mathbf{e}^\top \mathbf{y}$ 与 $\mathbf{s}^\top \mathbf{e}_1$ 各自组合了 $k$ 个 $\text{CBD}_\eta$ 分布多项式的环乘法，因此每个输出系数本身都是负循环卷积下 $k n$ 个 CBD 样本乘积的带符号和。标量项 $e_2$ 是 $R_q$ 中单个 $\text{CBD}_{\eta_2}$ 采样的多项式，没有卷积。乘以秘密的压缩项 $\mathbf{s}^\top \delta_u$ 继承与 $\mathbf{s}^\top \mathbf{e}_1$ 相同的 $k$ 个环乘积结构，其中 $\mathbf{e}_1$ 的角色由逐系数的、被 $\lceil q/2^{d_u + 1} \rceil$ 界住的压缩误差扮演。$\delta_u$ 与 $\delta_v$ 之间的这种不对称，正是 FIPS 203 把更细的压缩宽度用在 $\mathbf u$ 上的原因：$\delta_v$ 裸地到达解码器，而 $\delta_u$ 经过与秘密的 $kn$ 个乘积被放大后到达。

该聚合量通过次高斯论证集中在其典型值附近。正确性要求系数误差在每个坐标上都保持在编码值周围 $q/4$ 大小的解码区域之内。由于 FIPS 203 把半整数向上舍入，且比特 $1$ 编码为 $\lceil q/2 \rceil = 1665$，精确的解码边界在一个整数上不对称。$-832$ 到 $+832$ 的误差在 $0$ 周围能正确解码，但在 $1665$ 周围只有 $-832$ 到 $+831$。本章把 $\lfloor q/4 \rfloor = 832$ 当作概念上的噪声预算阈值，并依赖 FIPS 203 的解封装失败分析来给出精确比率。

FIPS 203 选择 $(k, \eta_1, \eta_2, d_u, d_v)$，使得任一坐标离开解码区域的概率，即解密失败率 $\delta$，在所有三个参数集下都在密码学上可忽略。FIPS 203 §3.2 表 1 列出解封装失败率：ML-KEM-512 为 $2^{-138.8}$，ML-KEM-768 为 $2^{-164.8}$，ML-KEM-1024 为 $2^{-174.8}$（National Institute of Standards and Technology, 2024）。

## <a id="step-by-step-construction"></a>逐步构造

该构造从字节级原语向外走到 K-PKE 与 ML-KEM 封装层。内联代码块只使用 numpy 与 hashlib，以便能独立运行。完整实现位于 `solutions/ch11-mlkem/`。

### <a id="serialization-byteencode-and-bytedecode"></a>序列化：ByteEncode 与 ByteDecode

FIPS 203 §4.2.1（算法 5 与 6）规定了通过 `ByteEncode_d` 与 `ByteDecode_d` 对多项式进行位打包序列化（National Institute of Standards and Technology, 2024）。一个系数在 $[0, 2^d)$ 中（对 $d = 12$ 为 $[0, q)$）的长度 $256$ 多项式，使用每个系数 $d$ 比特恰好打包成 $32 d$ 字节。编码在每个 $d$ 比特字段内为小端序，跨字段也为小端序。当输入系数能放进 $d$ 比特时，`ByteEncode_d` 与 `ByteDecode_d` 互逆。对于 $d = 12$，解码器模 $q$ 归约，因此畸形的 $12$ 比特值会被规范化。

直接整数形式很短。把 $256$ 个系数看作以 $2^d$ 为基的大整数的各位，让 `int.to_bytes` 输出小端字节串。解码器用 `int.from_bytes` 与一个位掩码逆转打包。

```python
import numpy as np


Q = 3329
N = 256




def byte_encode_d(f, d):
    assert f.shape == (N,)
    # Precondition: for d < 12 the coefficients are already reduced
    # modulo 2^d; for d = 12 they are reduced modulo q. FIPS ByteEncode
    # does not itself mask, so assert the range rather than rely on it.
    if d == 12:
        assert bool(np.all((0 <= f) & (f < Q)))
    else:
        assert bool(np.all((0 <= f) & (f < (1 << d))))
    mask = (1 << d) - 1
    big = 0
    for i in range(N):
        big |= (int(f[i]) & mask) << (i * d)
    return big.to_bytes(32 * d, "little")




def byte_decode_d(B, d):
    assert len(B) == 32 * d
    mask = (1 << d) - 1
    big = int.from_bytes(B, "little")
    f = np.zeros(N, dtype=np.int64)
    for i in range(N):
        coeff = (big >> (i * d)) & mask
        if d == 12:
            coeff %= Q
        f[i] = coeff
    return f




rng = np.random.default_rng(seed=20260411)
f = rng.integers(0, Q, size=N, dtype=np.int64)
encoded = byte_encode_d(f, 12)
decoded = byte_decode_d(encoded, 12)
print("encoded length =", len(encoded))
print("round trip equal =", bool(np.array_equal(decoded, f)))
# ==> encoded length = 384
# ==> round trip equal = True
```

$R_q$ 中的每个多项式在 $d = 12$ 时序列化为 $384$ 字节，每个压缩多项式序列化为 $32 d$ 字节。$R_q^k$ 中的一个向量只是拼接 $k$ 个这样的字节串。ML-KEM-768 在 $d = 12$ 时编码公开向量 $\mathbf{t}$，产生 $3 \cdot 384 = 1152$ 字节，并附加 $32$ 字节矩阵种子 $\rho$，得到之前计算的 $1184$ 字节封装密钥。字节层是与 NIST 测试向量的约定：任何匹配测试向量的实现都必须在这一层产生相同的字节。

### <a id="hash-primitives-h-g-prf-xof-j"></a>哈希原语：H、G、PRF、XOF、J

ML-KEM 使用五个哈希原语，全部构建于 Python `hashlib` 暴露的 Keccak 置换之上，并全部由 FIPS 203 §4.1 固定（National Institute of Standards and Technology, 2024）。

| 函数 | 实例化 | 吸收 | 挤出 | 用于 |
| --- | --- | --- | --- | --- |
| $H$ | SHA3-256 | 任意字节串 | $32$ 字节 | 对 $\text{ek}$ 做哈希，写入 $\text{dk}$ 与 $G$ 的输入 |
| $G$ | SHA3-512 | 任意字节串 | $64$ 字节，分成两半 | KeyGen 中的 $(\rho, \sigma)$，Encaps 中的 $(K, r)$ |
| $\text{PRF}_\eta$ | SHAKE-256 | $32$ 字节种子，一字节 nonce | $64 \eta$ 字节 | CBD 采样器 |
| $\text{XOF}$ | SHAKE-128 | $32$ 字节种子，两个下标字节 | 流式 | $\hat{\mathbf{A}}$ 的拒绝采样器 |
| $J$ | SHAKE-256 | 任意字节串 | $32$ 字节 | Decaps 中的隐式拒绝值 |

$G$ 在两个调用点被调用，对其两个半部分采用两种不同的标记。下面 K-PKE KeyGen 构造把该切分标记为 $(\rho, \sigma)$，即 $\mathbf{A}$ 与 CBD 噪声的两个种子；KEM 的封装与解封装路径把它标记为 $(K, r)$，即共享秘密半部分与重加密随机性。两种标记命名的是同一个把 $64$ 字节切成两个 $32$ 字节半部分的模式，只是应用在不同的调用点。

从零实现 Keccak 的内容在别处。下面的构造把 SHA-3 与 SHAKE 当作不透明预言机。

```python
import hashlib




def H(data):
    return hashlib.sha3_256(data).digest()




def G(data):
    digest = hashlib.sha3_512(data).digest()
    return digest[:32], digest[32:]




def PRF(eta, seed, nonce):
    assert eta in (2, 3)
    shake = hashlib.shake_256()
    shake.update(seed + bytes([nonce]))
    return shake.digest(64 * eta)




def XOF(shake_input, outlen):
    shake = hashlib.shake_128()
    shake.update(shake_input)
    return shake.digest(outlen)




def J(data):
    return hashlib.shake_256(data).digest(32)




# A sanity check: G applied to the empty byte string is SHA3-512 of
# the empty byte string split into two 32-byte halves. Compare the
# concatenation against the canonical FIPS 202 digest.
k_half, r_half = G(b"")
full = k_half + r_half
expected = bytes.fromhex(
    "a69f73cca23a9ac5c8b567dc185a756e97c982164fe25859e0d1dcc1475c80a6"
    "15b2123af1f5f94c11e3e9402c3ac558f500199d95b6d3e301758586281dcd26"
)
print("H len =", len(H(b"abc")))
print("PRF(2) len =", len(PRF(2, b"\x00" * 32, 0)))
print("J len =", len(J(b"")))
print("G matches SHA3-512 on empty input =", full == expected)
# ==> H len = 32
# ==> PRF(2) len = 128
# ==> J len = 32
# ==> G matches SHA3-512 on empty input = True
```

`PRF(eta, seed, nonce)` 中的 nonce 是一个单字节域分隔符。K-PKE.KeyGen 对秘密 $\mathbf{s}$ 使用 nonce $0, 1, \ldots, k - 1$，对误差 $\mathbf{e}$ 使用 nonce $k, k + 1, \ldots, 2k - 1$，因此同一 $\sigma$ 种子对不同行产生看起来独立的输出。K-PKE.Encrypt 对临时向量 $\mathbf{y}$ 使用 nonce $0, \ldots, k - 1$，对 $\mathbf{e}_1$ 使用 nonce $k, \ldots, 2k - 1$，对标量 $e_2$ 使用 nonce $2k$。nonce 纪律由 FIPS 203 固定，使得两个实现产生相同的导出随机性。

### <a id="sampling-cbd_eta-and-rejection-sampled-uniform"></a>采样：CBD\_eta 与拒绝采样均匀分布

有两种不同的采样器供给 K-PKE。第一种是 $\text{CBD}_\eta$（FIPS 203 算法 8），它接收来自 PRF 的 $64 \eta$ 字节串，产生一个系数取自中心二项分布的多项式。第二种是均匀 NTT 采样器（FIPS 203 算法 7），它从 XOF 流中拒绝采样字节，直到拥有 $256$ 个严格小于 $q = 3329$ 的系数。均匀采样器用于从 $32$ 字节种子 $\rho$ 直接在 NTT 域中展开矩阵 $\hat{\mathbf{A}}$。

```python
import hashlib
import numpy as np


Q = 3329
N = 256




def _bytes_to_bits(b):
    bits = []
    for byte in b:
        for j in range(8):
            bits.append((byte >> j) & 1)
    return bits




def cbd_eta(byte_string, eta):
    assert len(byte_string) == 64 * eta
    bits = _bytes_to_bits(byte_string)
    f = np.zeros(N, dtype=np.int64)
    for i in range(N):
        x = sum(bits[2 * i * eta + j] for j in range(eta))
        y = sum(bits[2 * i * eta + eta + j] for j in range(eta))
        f[i] = (x - y) % Q
    return f




def sample_ntt(shake_input):
    shake = hashlib.shake_128()
    shake.update(shake_input)
    bytes_requested = 168 * 5
    raw = shake.digest(bytes_requested)
    idx = 0
    out = np.zeros(N, dtype=np.int64)
    j = 0
    while j < N:
        if idx + 3 > len(raw):
            bytes_requested += 168
            raw = shake.digest(bytes_requested)
        b0, b1, b2 = raw[idx], raw[idx + 1], raw[idx + 2]
        idx += 3
        d1 = b0 | ((b1 & 0x0F) << 8)
        d2 = (b1 >> 4) | (b2 << 4)
        if d1 < Q:
            out[j] = d1
            j += 1
        if j < N and d2 < Q:
            out[j] = d2
            j += 1
    return out




# An all-zero CBD input at eta=2, standing in for PRF output, produces
# the zero polynomial because every paired-bit x = y = 0 gives f[i] = 0.
# Other inputs produce coefficients in {-2, -1, 0, 1, 2} in Z_q.
f_zero = cbd_eta(b"\x00" * 128, 2)
print("CBD(0 bytes, eta=2) sums =", int(f_zero.sum()))


# The rejection sampler consumes bytes until it has accepted 256
# coefficients below q.
# Two distinct seeds produce distinct polynomials with overwhelming
# probability.
a = sample_ntt(b"\x00" * 34)
b = sample_ntt(b"\x01" * 34)
print("sample_ntt output length =", int(a.shape[0]))
print("distinct seeds distinct output =", bool(not np.array_equal(a, b)))
# ==> CBD(0 bytes, eta=2) sums = 0
# ==> sample_ntt output length = 256
# ==> distinct seeds distinct output = True
```

CBD 采样器以 $2\eta$ 为块连续读取 $512\eta$ 比特，每个系数一块。该系数是块前 $\eta$ 比特中 $1$ 的个数减去后 $\eta$ 比特中 $1$ 的个数（FIPS 203 算法 8：$f[i] = \sum_{j<\eta} b[2i\eta + j] - \sum_{j<\eta} b[2i\eta + \eta + j]$）。在 $\eta = 2$ 时结果为 $\\{-2, -1, 0, 1, 2\\}$ 中的整数。采样器模 $q$ 归约以把输出保持在规范范围 $[0, q)$ 内，因此负样本表现为接近 $q - 1$ 的值。

拒绝采样器以三个为一组解释 SHAKE-128 字节流，把每组读作两个 $12$ 比特候选。落在 $[0, q)$ 中的候选被接受；落在 $[q, 2^{12})$ 中的候选被拒绝。拒绝率为 $(2^{12} - q) / 2^{12} = 767 / 4096 \approx 0.187$，因此大约每五个候选中就有一个被丢弃，$256$ 个被接受的系数通常需要少于 $500$ 字节的 SHAKE 输出。采样器预先请求 $840$ 字节作为余量，并在少见的倒霉流耗尽时挤出更多。

### <a id="the-specialized-partial-ntt-at-256-3329"></a>（256, 3329）处的专用部分 NTT

FIPS 203 §4.3 在 $R_q$ 上定义了一个专用 NTT（National Institute of Standards and Technology, 2024）。该映射不是第 9 章的完整负循环 NTT，因为 $\mathbb{Z}_{3329}$ 有 $256$ 次本原单位根（$\zeta = 17$）但没有 $512$ 次本原单位根。因此环拆成 $128$ 个二次扩张而非 $256$ 个 $\mathbb{Z}_q$ 的拷贝。正向 NTT 运行迭代式 Cooley-Tukey 蝶形方案（FIPS 203 算法 9），使用位反转的旋转因子。逆向（算法 10）运行 Gentleman-Sande 蝶形，并在末尾乘以 $128^{-1} = 3303 \pmod q$ 缩放。NTT 域中的乘法并非逐点：FIPS 203 算法 11 在 $128$ 对相邻系数上运行 `BaseCaseMultiply`，每对代表不同 $\mathbb{Z}_q[X] / (X^2 - \gamma_i)$ 因子中的一个 $1$ 次多项式。gamma 值为 $\gamma_i = \zeta^{2\,\text{BitRev}_7(i) + 1}$。

NTT 是本章唯一长到值得专门给一个代码块的原语。下面的内联代码块定义了 `bit_rev_7`、zeta 表、正向与逆向 NTT，以及在 $128$ 个槽位上运行 `BaseCaseMultiply` 的 `multiply_ntts` 例程。一个自洽性检查验证往返 `inverse_ntt(multiply_ntts(ntt(f), ntt(g)))` 等于 $R_q$ 中一个独立的教科书式多项式乘法。

```python
import numpy as np


Q = 3329
N = 256
ZETA = 17
INV_128 = pow(128, -1, Q)  # 3303




def bit_rev_7(i):
    out = 0
    for _ in range(7):
        out = (out << 1) | (i & 1)
        i >>= 1
    return out




ZETAS_NTT = [pow(ZETA, bit_rev_7(k), Q) for k in range(128)]
ZETAS_MUL = [pow(ZETA, 2 * bit_rev_7(k) + 1, Q) for k in range(128)]




def ntt(f):
    f_hat = np.asarray(f, dtype=np.int64).copy() % Q
    i = 1
    length = 128
    while length >= 2:
        start = 0
        while start < N:
            zeta = ZETAS_NTT[i]
            i += 1
            for j in range(start, start + length):
                t = (zeta * int(f_hat[j + length])) % Q
                f_hat[j + length] = (int(f_hat[j]) - t) % Q
                f_hat[j] = (int(f_hat[j]) + t) % Q
            start += 2 * length
        length //= 2
    return f_hat




def inverse_ntt(f_hat):
    f = np.asarray(f_hat, dtype=np.int64).copy() % Q
    i = 127
    length = 2
    while length <= 128:
        start = 0
        while start < N:
            zeta = ZETAS_NTT[i]
            i -= 1
            for j in range(start, start + length):
                t = int(f[j])
                f[j] = (t + int(f[j + length])) % Q
                f[j + length] = (zeta * (int(f[j + length]) - t)) % Q
            start += 2 * length
        length *= 2
    return (f * INV_128) % Q




def multiply_ntts(f_hat, g_hat):
    out = np.zeros(N, dtype=np.int64)
    for i in range(128):
        gamma = ZETAS_MUL[i]
        a0, a1 = int(f_hat[2 * i]), int(f_hat[2 * i + 1])
        b0, b1 = int(g_hat[2 * i]), int(g_hat[2 * i + 1])
        out[2 * i] = (a0 * b0 + a1 * b1 * gamma) % Q
        out[2 * i + 1] = (a0 * b1 + a1 * b0) % Q
    return out




# Self-consistency check: the NTT product equals schoolbook convolution
# in R_q, for a random polynomial pair.
def schoolbook(f, g):
    h = np.zeros(N, dtype=np.int64)
    for i in range(N):
        fi = int(f[i])
        for j in range(N):
            k = i + j
            term = (fi * int(g[j])) % Q
            if k < N:
                h[k] = (int(h[k]) + term) % Q
            else:
                h[k - N] = (int(h[k - N]) - term) % Q
    return h




rng = np.random.default_rng(seed=20260411)
f = rng.integers(0, Q, size=N, dtype=np.int64)
g = rng.integers(0, Q, size=N, dtype=np.int64)
h_ntt = inverse_ntt(multiply_ntts(ntt(f), ntt(g)))
h_school = schoolbook(f, g)
print("NTT product equals schoolbook =", bool(np.array_equal(h_ntt, h_school)))
print("ZETAS_NTT[1] =", ZETAS_NTT[1])
# ==> NTT product equals schoolbook = True
# ==> ZETAS_NTT[1] = 1729
```

该检查通过，是因为正向 NTT、逆向 NTT、位反转 zeta 表以及槽位式 `BaseCaseMultiply` 在构造上都正确。值 $\text{ZETAS\_NTT}[1] = 1729$ 是第一个非平凡旋转因子，出现在 FIPS 203 附录 A 中（National Institute of Standards and Technology, 2024）。它是一个有用的地标，而非完整的测试。错误的本原根会改变它，任何触及下标 1 的位反转错误也会改变它。局限于代码块未打印位置的置换错误则会让它保持不变。教科书式交叉检查是一条独立计算路径。像 `ntt(f) == ntt(f)` 这样的同义反复检查无法捕捉 NTT 实现本身的缺陷。

### <a id="k-pkekeygen"></a>K-PKE.KeyGen

K-PKE.KeyGen 接收 $32$ 字节种子 $d$，输出 K-PKE 公钥 $\text{ek}_\text{PKE}$ 与秘密密钥 $\text{dk}_\text{PKE}$。推导从 $G(d \mathbin\Vert k) = (\rho, \sigma)$ 开始，它把 SHA3-512 摘要切成矩阵种子与噪声种子。矩阵 $\hat{\mathbf{A}} \in R_q^{k \times k}$ 通过拒绝采样器从 $\rho$ 直接在 NTT 域中展开，每个条目调用一次。FIPS 203 规定条目 $[i][j]$ 的 XOF 输入为 $\rho \mathbin\Vert j \mathbin\Vert i$（列字节在前，行字节在后），使得读取同一 $\rho$ 的两个实现产生相同的矩阵条目（National Institute of Standards and Technology, 2024）。

秘密向量 $\mathbf{s}$ 与误差向量 $\mathbf{e}$ 使用 $\text{PRF}_{\eta_1}(\sigma, \text{nonce})$ 从 $\text{CBD}_{\eta_1}$ 采样。K-PKE.KeyGen 对 $\mathbf{s}$ 使用 nonce $0, 1, \ldots, k - 1$，对 $\mathbf{e}$ 使用 nonce $k, k + 1, \ldots, 2k - 1$，因此同一 $\sigma$ 种子对不同行产生看起来独立的输出，两个向量从不碰撞。两个向量随后被变换到 NTT 域：$\hat{\mathbf{s}} = \text{NTT}(\mathbf{s})$ 与 $\hat{\mathbf{e}} = \text{NTT}(\mathbf{e})$。

公开向量为 $\hat{\mathbf{t}} = \hat{\mathbf{A}} \hat{\mathbf{s}} + \hat{\mathbf{e}}$，所有乘法都在 NTT 域中。封装密钥为 $\text{ek}_\text{PKE} = \text{ByteEncode}_{12}(\hat{\mathbf{t}}) \mathbin\Vert \rho$，长度为 $384 k + 32$。解密密钥为 $\text{dk}_\text{PKE} = \text{ByteEncode}_{12}(\hat{\mathbf{s}})$，长度为 $384 k$。两者都存储在 NTT 域中，而非系数域中，因为后续每次乘法都将在 NTT 空间中发生。

一个简短的内联代码块用上文导出的噪声种子 $\sigma$，在 NIST tcId=26 种子处复现 ML-KEM-768 的前八个秘密与误差样本。

```python
import hashlib
import numpy as np




def PRF(eta, seed, nonce):
    shake = hashlib.shake_256()
    shake.update(seed + bytes([nonce]))
    return shake.digest(64 * eta)




def cbd_eta(byte_string, eta):
    bits = []
    for byte in byte_string:
        for j in range(8):
            bits.append((byte >> j) & 1)
    f = np.zeros(256, dtype=np.int64)
    for i in range(256):
        x = sum(bits[2 * i * eta + j] for j in range(eta))
        y = sum(bits[2 * i * eta + eta + j] for j in range(eta))
        f[i] = (x - y) % 3329
    return f




# Reconstruct sigma from the NIST tcId=26 d seed.
d = bytes.fromhex(
    "A2B4BCA315A6EA4600B4A316E09A2578AA1E8BCE919C8DF3A96C71C843F5B38B"
)
k = 3
sigma = hashlib.sha3_512(d + bytes([k])).digest()[32:]


# Sample s row 0 (nonce 0) and e row 0 (nonce k = 3) with eta_1 = 2.
s_row_0 = cbd_eta(PRF(2, sigma, 0), 2)
e_row_0 = cbd_eta(PRF(2, sigma, k), 2)


# Put the outputs into symmetric representatives for inspection.
def sym(f):
    return [int(x) - 3329 if int(x) > 1664 else int(x) for x in f]




print("s_row_0[:8] =", sym(s_row_0[:8]))
print("e_row_0[:8] =", sym(e_row_0[:8]))
print("nonce 0 vs nonce 3 distinct =",
      bool(not np.array_equal(s_row_0, e_row_0)))
# ==> s_row_0[:8] = [0, 0, -1, 0, 2, 0, 1, -1]
# ==> e_row_0[:8] = [0, 0, 0, -1, 1, 0, 0, 0]
# ==> nonce 0 vs nonce 3 distinct = True
```

这些系数在 $\\{-2, -1, 0, 1, 2\\}$ 中，即 $\text{CBD}_2$ 的支撑集。打印的检查只确立了两行不同。独立性是 PRF 的一个性质：在 FIPS 203 下 nonce 是域分隔符，因此在同一 $\sigma$ 下由不同 nonce 导出的 $\mathbf{s}$ 与 $\mathbf{e}$ 与独立采样的多项式计算不可区分，而数组比较无法验证这一点。nonce 方案中的一个缺陷（例如对 $\mathbf{s}$ 与 $\mathbf{e}$ 都重用 nonce $0$）会把误差坍缩进秘密，并悄悄破坏安全性归约。这样的缺陷会通过所有在同一实现两侧运行的往返测试，因为密钥生成、加密与解密保持相互一致，直到对手利用它之前没有什么会失败。对照 NIST 测试向量的逐字节匹配会立刻抓住它，方式是比对所得的 $\hat{\mathbf{t}}$ 与 $\text{ek}_\text{PKE}$ 字节与标准。

### <a id="k-pkeencrypt"></a>K-PKE.Encrypt

K-PKE.Encrypt 接收 $\text{ek}_\text{PKE}$ 字节、一个 $32$ 字节消息 $m$ 与一个 $32$ 字节硬币种子 $r$，产生压缩密文 $c$。第一步从 $\text{ek}_\text{PKE}$ 解码 $\hat{\mathbf{t}}$ 与矩阵种子 $\rho$。FIPS 203 算法 14 用与 KeyGen 相同的字节顺序 $\rho \mathbin\Vert j \mathbin\Vert i$ 重新展开 $\hat{\mathbf{A}}$，然后在代数上使用 $\hat{\mathbf{A}}^\top$（算法 14 的第 19 行显式写出 $\hat{\mathbf{A}}^\top$）。`solutions/ch11-mlkem/` 中的旗舰代码在 `sample_matrix_ntt` 上暴露一个 `transpose=True` 标志，它把两个后缀字节交换为 $\rho \mathbin\Vert i \mathbin\Vert j$，并直接具现转置视图。因此 Encrypt 内部的行式乘积 $\sum_j \hat{\mathbf{A}}[i][j] \cdot \hat{\mathbf{y}}[j]$ 求值为 $\hat{\mathbf{A}}_\text{KeyGen}^\top \mathbf{y}$，而无需显式转置操作。字节顺序交换是一种实现便利，而非另一个不同的 FIPS 矩阵定义。

加密临时随机性 $\mathbf{y}, \mathbf{e}_1, e_2$ 从硬币种子 $r$ 采样。该纪律对 $\mathbf{y}$ 使用 $\text{CBD}_{\eta_1}$ 与 nonce $0, \ldots, k - 1$。它对 $\mathbf{e}_1$ 使用 $\text{CBD}_{\eta_2}$ 与 nonce $k, \ldots, 2k - 1$。标量 $e_2$ 使用 $\text{CBD}_{\eta_2}$ 与 nonce $2k$。NTT 把 $\mathbf{y}$ 带入变换空间。密文部分为

$$
\mathbf{u} = \text{NTT}^{-1}(\hat{\mathbf{A}}^\top \hat{\mathbf{y}}) + \mathbf{e}_1,
$$

$$
v = \text{NTT}^{-1}(\hat{\mathbf{t}}^\top \hat{\mathbf{y}}) + e_2 + \text{Decompress}_1(\text{ByteDecode}_1(m)),
$$

其中 $\hat{\mathbf{t}}^\top \hat{\mathbf{y}}$ 是模中的点积，$\text{ByteDecode}_1$ 把 $m$ 的 $256$ 个比特读成一个系数在 $\\{0, 1\\}$ 中的多项式。这里 $\text{Decompress}_1$ 在 $q = 3329$ 时把 $1 \mapsto \lceil q/2 \rceil = 1665$、$0 \mapsto 0$。

密文为 $c = \text{ByteEncode}_{d_u}(\text{Compress}_{d_u}(\mathbf{u})) \mathbin\Vert \text{ByteEncode}_{d_v}(\text{Compress}_{d_v}(v))$，总长度为 $32 (d_u k + d_v)$。在 ML-KEM-768 下两部分为 $960 + 128 = 1088$ 字节。

由硬币种子 $r$ 带来的去随机化意味着同一消息在同一公钥、同一硬币种子下产生相同密文。因此 K-PKE.Encrypt 是其三个输入的确定性函数，这对 Decaps 内部 FO 重加密检查能够工作至关重要。

### <a id="k-pkedecrypt"></a>K-PKE.Decrypt

K-PKE.Decrypt 接收 $\text{dk}_\text{PKE}$ 与 $c$，恢复消息。密文拆成 $c_1$（压缩后的 $\mathbf{u}$）与 $c_2$（压缩后的 $v$）。解压缩撤销舍入，产生 $\mathbb{Z}_q$ 中的近似 $\tilde{\mathbf{u}}$ 与 $\tilde{v}$，其余误差由预备知识中的压缩噪声公式界住。

解密恒等式是第 10 章的秘密消去，并计入了额外的压缩与 Module-LWE 噪声项：

$$
w = \tilde{v} - \text{NTT}^{-1}\!\left(\hat{\mathbf{s}}^\top \text{NTT}(\tilde{\mathbf{u}})\right) = \text{Decompress}_1(\text{ByteDecode}_1(m)) + (\text{noise}),
$$

其中 $\hat{\mathbf{s}}$ 从 $\text{dk}_\text{PKE}$ 解码（FIPS 203 算法 15 第 6 行：解码器用 `ntt` 把 $\tilde{\mathbf{u}}$ 带入 NTT 域，槽位式运行 `multiply_ntts`，求和，再用 `inverse_ntt` 回到系数域）。恢复的消息为 $\text{Compress}_1(w)$，它对更接近 $\lceil q/2 \rceil = 1665$ 的系数读出 $1$，对更接近 $0$ 的系数读出 $0$。

一个在 $k = 2$、$q = 97$ 处的微小 Module-LWE 往返，在不调用完整 ML-KEM NTT 机制的情况下演示了模设定中的秘密消去恒等式。参数是第 10 章 $q = 97$ 处的扁平 Regev 玩具，但用模秩 $k = 2$ 取代秘密维数 $n = 4$。每个环元素是 $\mathbb{Z}_{97}$ 中的单个整数，因为在 $n = 1$ 时环就是 $\mathbb{Z}_q$。

```python
import numpy as np


q = 97
k = 2


rng = np.random.default_rng(seed=0)


# Module-Regev at k = 2, n = 1: secret and error live in Z_q^k,
# matrix lives in Z_q^{k x k}, public vector is a Z_q^k column.
s = rng.integers(-1, 2, size=k, dtype=np.int64) % q
A = rng.integers(0, q, size=(k, k), dtype=np.int64)
e = rng.integers(-1, 2, size=k, dtype=np.int64) % q
t = (A @ s + e) % q


# Encryption: r, e1 in Z_q^k, e2 scalar. mu is the message bit.
mu = 1
r = rng.integers(-1, 2, size=k, dtype=np.int64) % q
e1 = rng.integers(-1, 2, size=k, dtype=np.int64) % q
e2 = int(rng.integers(-1, 2, dtype=np.int64)) % q
u = (A.T @ r + e1) % q
v = int((t @ r + e2 + ((q + 1) // 2) * mu) % q)


# Decryption: w = v - s^T u. Round to nearer of 0 or (q+1)//2 using
# the same decode formula as Chapter 10 (midpoint -> 0).
w = (v - int(s @ u)) % q
half_q = q // 2
decoded = ((2 * w + half_q) // q) % 2
print("(q + 1) // 2 =", (q + 1) // 2)
print("w =", w)
print("decoded mu =", decoded, "expected =", mu)
# ==> (q + 1) // 2 = 49
# ==> w = 49
# ==> decoded mu = 1 expected = 1
```

编码乘数为 $\lceil q/2 \rceil = (q+1)/2 = 49$，以在素数模 $q = 97$ 处映照 FIPS 203 的向上舍入约定，而非对称的 $\lfloor q/2 \rfloor = 48$。解密值 $w = 49$ 恰好落在 $\lceil q/2 \rceil = 49$ 上，因此解码器公式返回期望比特 $1$。这个微小实例中的噪声在种子 $0$ 处恰好完美抵消。其他种子会在解码半宽 $q/4 \approx 24$ 以内给出非零值。该玩具省略了 CBD 噪声、压缩与 NTT。只有模结构和秘密消去恒等式得以保留。真实的 ML-KEM-768 情形是同一恒等式在 $(k, n, q) = (3, 256, 3329)$ 处、带 CBD 噪声与压缩，FIPS 203 噪声预算把二者都吸收进去。

### <a id="the-fujisaki-okamoto-wrapper"></a>Fujisaki-Okamoto 封装层

上述 K-PKE 方案是 IND-CPA，而非 IND-CCA2。在第 10 章“由判定性 LWE 得到 IND-CPA”一节的“用一次查询解密挑战”下，对挑战在第二个分量加上 $\lfloor q/2 \rfloor$ 后做一次解密查询，就返回挑战比特的补。同样的查询在压缩形式上对 K-PKE 也有效：对压缩 $v$ 的某个系数在模 $2^{d_v}$ 下加上 $2^{d_v - 1}$，会把 $w$ 的对应系数移动约 $q/2$ 并翻转那个消息比特。

如果给攻击者一个对畸形密文有用的解密预言机，解码器边界行为就可能泄露关于秘密 $\mathbf{s}$ 的信息。精确的攻击与查询复杂度取决于所选的选择密文构造，第 13 章在其“小秘密玩具中的解码器边界密钥恢复”一节中详细处理了其中一种。FIPS 203 明确指出 K-PKE 不是 IND-CCA2 安全的，不得单独使用，仅作为 ML-KEM 内部的组件被批准（National Institute of Standards and Technology, 2024）。Fujisaki-Okamoto 风格变换旨在通过把加密方的随机性变为消息与公钥的确定性函数，来移除这一有用的预言机信号。在解封装时，解封装器重新运行加密方，并对重加密验证密文（Fujisaki &amp; Okamoto, 1999; Hofheinz et al., 2017）。

ML-KEM.KeyGen 内部接收两个 $32$ 字节种子 $d$ 与 $z$。种子 $d$ 供给 K-PKE.KeyGen，$z$ 是隐式拒绝种子，存储在 $\text{dk}$ 内仅供解封装器使用。解封装密钥为 $\text{dk} = \text{dk}_\text{PKE} \mathbin\Vert \text{ek} \mathbin\Vert H(\text{ek}) \mathbin\Vert z$。哈希 $H(\text{ek})$ 被预先计算，使解封装不必在每次调用时重新哈希公钥，拒绝种子 $z$ 随行。

ML-KEM.Encaps 接收公钥 $\text{ek}$ 与一个 $32$ 字节消息 $m$。显式带 $m$ 的“内部”形式才是匹配 NIST 测试向量的形式；外部形式均匀随机抽取 $m$。Encaps 计算 $(K, r) = G(m \mathbin\Vert H(\text{ek}))$，用去随机化的硬币种子 $r$ 运行 K-PKE.Encrypt，返回 $(K, c)$。共享秘密 $K$ 是消息与公钥承诺的哈希。硬币种子 $r$ 是同一哈希的另一半。

ML-KEM.Decaps 接收 $\text{dk}$ 与 $c$。它运行 K-PKE.Decrypt 恢复候选消息 $m'$，然后重算 $(K', r') = G(m' \mathbin\Vert H(\text{ek}))$。它重新运行 K-PKE.Encrypt 产生 $c' = \text{K-PKE.Encrypt}(\text{ek}, m', r')$，并把 $c$ 与 $c'$ 比较。若匹配，共享秘密为 $K'$。若不匹配，共享秘密为伪随机拒绝值 $\bar{K} = J(z \mathbin\Vert c)$，其中 $J = \text{SHAKE-256}$ 截断到 $32$ 字节。拒绝分支对同一 $(z, c)$ 对返回同一 $\bar{K}$。翻转 $c$ 的任何字节都会给出不同的 $\bar{K}$。篡改密文的对手无法通过该预言机提取信息，因为返回的 $K$ 除经由哈希外独立于秘密。

![ML-KEM Encaps 与 Decaps 调用图。](../figures/ch11-fig1.svg)

*图 11.1. ML-KEM Encaps 与 Decaps 调用图，展示 Fujisaki-Okamoto 重加密检查。Encaps 是从 `m` 到 `c` 的一次前向传递。Decaps 恢复 `m'`，重新运行流水线得到 `c'`，在匹配时返回 `K'`，在不匹配时返回伪随机拒绝值 `J(z || c)`。*

该图使 FO 封装层的形状可见。解封装器第二次运行 K-PKE.Encrypt，这是开销大的操作。末尾的相等检查很便宜。拒绝分支对 K-PKE 秘密 $\mathbf{s}$ 没有代数依赖。正是这一结构性质，使得 FO 风格封装层在 $G$、$H$、$J$ 的 ROM（或 QROM）理想化下论证不会泄露有用的解密预言机信号。

一个使用替代 K-PKE 函数的重加密检查模拟演示，在不引入完整包的情况下说明了该结构。

```python
import hashlib




def H(data):
    return hashlib.sha3_256(data).digest()




def G(data):
    digest = hashlib.sha3_512(data).digest()
    return digest[:32], digest[32:]




def J(data):
    return hashlib.shake_256(data).digest(32)




# Mock K-PKE: encryption prepends m to a deterministic tag derived
# from (ek, r); decryption reads m from the first 32 bytes. This is
# not the real Module-Regev construction — it exists only to exercise
# the FO wrapper's re-encryption check at the byte level. What
# matters for the mock: it round-trips on honest inputs and diverges
# when any byte of the ciphertext is flipped.
def mock_kpke_encrypt(ek, m, r):
    tag = hashlib.sha3_256(ek + r).digest()
    return m + tag




def mock_kpke_decrypt(dk_pke, c):
    return c[:32]




ek = b"public key bytes".ljust(32, b"\x00")
m = b"message_of_exactly_32_bytes_okay"
z = b"implicit_rejection_seed_32_bytes"
dk_pke = b"stub dk_pke, unused by the mock" + b"\x00"


# Encapsulate.
K, r = G(m + H(ek))
c = mock_kpke_encrypt(ek, m, r)


# Decapsulate: recover m', recompute (K', r'), re-encrypt, compare.
m_prime = mock_kpke_decrypt(dk_pke, c)
K_prime, r_prime = G(m_prime + H(ek))
c_prime = mock_kpke_encrypt(ek, m_prime, r_prime)
if c == c_prime:
    K_out = K_prime
else:
    K_out = J(z + c)


# Honest path: K matches K_prime.
print("honest decapsulation matches encapsulation K =", K_out == K)


# Tampered path: flip a byte of c and observe the rejection branch.
c_tampered = bytes([c[0] ^ 0xFF]) + c[1:]
m_prime_bad = mock_kpke_decrypt(dk_pke, c_tampered)
K_prime_bad, r_prime_bad = G(m_prime_bad + H(ek))
c_reenc = mock_kpke_encrypt(ek, m_prime_bad, r_prime_bad)
if c_tampered == c_reenc:
    K_bad = K_prime_bad
else:
    K_bad = J(z + c_tampered)
print("tampered decapsulation returns J(z || c) =",
      K_bad == J(z + c_tampered))
print("tampered K != honest K =", K_bad != K)
# ==> honest decapsulation matches encapsulation K = True
# ==> tampered decapsulation returns J(z || c) = True
# ==> tampered K != honest K = True
```

该模拟只演练控制流。真实的 K-PKE.Encrypt 是前面各小节构建的 Module-Regev 构造。重要的是封装层形状：解封装器总是运行 K-PKE.Decrypt，总是重算 $(K', r')$，总是重新加密，总是比较。没有针对解密失败信号的提前返回。对解封装器计时的对手，无论密文被篡改还是诚实，看到的工作量都相同，除了模拟加密器内部的数据相关分支之外。FIPS 203 §6.3 把解密、重算、重加密、比较这一序列规定为 ML-KEM.Decaps\_internal，算法 18（National Institute of Standards and Technology, 2024）。生产形式在 `solutions/` 下的 `ch11-mlkem` 包中，被提升为 Module-LWE 上的完整 K-PKE。

模拟中 Python 的 `if c == c_prime:` 分支是教学性的。真实的 ML-KEM 解封装器必须在常数时间内执行密文比较与共享秘密选择。FIPS 203 §6.3 称隐式拒绝标志是一段必须在其返回前销毁的秘密中间数据。因此它也必须不通过时间、分支或内存访问行为泄漏。

**Encaps 与 Decaps 之前的输入检查。** FIPS 203 §7.2 与 §7.3 要求实现运行安全敏感路径之前验证输入，二者之间共命名了五项检查（National Institute of Standards and Technology, 2024）。

| FIPS 203 检查 | 位置 | 测试内容 |
| --- | --- | --- |
| 类型检查 | Encaps | $\text{ek}$ 恰好为 $384 k + 32$ 字节 |
| 模数检查 | Encaps | $\text{ek}[0{:}384k]$ 经 $\text{ByteDecode}_{12}$ 再经 $\text{ByteEncode}_{12}$ 往返后保持不变 |
| 密文类型检查 | Decaps | $c$ 恰好为 $32 (d_u k + d_v)$ 字节 |
| 解封装密钥类型检查 | Decaps | $\text{dk}$ 恰好为 $768 k + 96$ 字节 |
| 哈希检查 | Decaps | $\text{dk}$ 中存储的哈希等于对其旁嵌入的 $\text{ek}$ 重新做 $H$ 的结果 |

往返相等是实际的模数检查，因为 $\text{ByteDecode}_{12}$ 总是对每个 $12$ 比特块模 $q$ 归约，因此编码 $[0, q)$ 之外值的畸形块无法在重新编码后幸存。未通过检查的输入绝不会到达依赖秘密的代码路径：FIPS 203 规定不得对其运行 ML-KEM.Encaps 与 ML-KEM.Decaps，并把失败的形式留给实现。FIPS 203 作出一项操作上的区分：若已在别处获得密钥有效性的保证，则封装密钥与解封装密钥检查不必在每次操作时重复，但密文检查必须在每次执行 ML-KEM.Decaps 时进行。

`solutions/` 下的 `ch11-mlkem` 包实现了 §6 的内部算法，即 ACVP 向量所针对的接口，因此它在 `ml_kem_encaps_internal` 与 `ml_kem_decaps_internal` 顶部断言三项长度检查，既不实现模数检查也不实现哈希检查。这一分离遵循标准：FIPS 203 把输入检查附加到 §7 的 ML-KEM.Encaps 与 ML-KEM.Decaps 上，它们包装内部算法而非居于其内。生产 KEM 必须补上另外两项。

## <a id="cryptanalysis-and-known-attacks"></a>密码分析与已知攻击

第 13 章处理完整的格密码分析。FIPS 203 §8 声称 ML-KEM-512、ML-KEM-768 与 ML-KEM-1024 分别处于 NIST 安全类别 1、3、5（National Institute of Standards and Technology, 2024）。表 2 本身给出参数元组与所需 RBG 强度。类别映射出现在周围的 §8 正文中。

这些类别来自 NIST 的 PQC 评估框架，它按攻击所需资源相对于对通用原语的参考攻击来给方案评级，而非按单一比特安全数。对于 ML-KEM 所用的参数集，类别 1、3、5 分别对应于基于针对 AES-128、AES-192、AES-256 进行密钥恢复之代价的参考安全级别；类别 2 与 4 使用哈希碰撞参考问题。CRYSTALS-Kyber 提交包用核心 SVP 方法学为 $(n, q, k, \eta_1, d_u, d_v)$ 元组定价，覆盖 Albrecht-Player-Scott 综述所编目的攻击族（Albrecht et al., 2015; Avanzi et al., 2021, sec. 5.1），第 13 章在给定的攻击与代价模型下将这些估计与 ML-KEM 参数重跑并对照已发布的类别声明来解读其代价值，而非从中推导该表。

单独针对 K-PKE（无 FO 封装层）时，拥有解密预言机的对手通过探测噪声预算边界附近的解码器决策来恢复关于秘密向量 $\mathbf{s}$ 的信息。该攻击的结构形状：选取一个解密值 $\tilde v - \mathbf{s}^\top \tilde{\mathbf{u}}$ 紧贴解码器边界的密文。观察解码比特是否为攻击者所预期，每次查询推断关于 $\mathbf{s}$ 一个坐标的信息。确切的查询复杂度取决于攻击模型与密文构造。第 13 章“小秘密玩具中的解码器边界密钥恢复”一节完整地走过针对第 10 章扁平 Regev PKE 一个小秘密变体的这样一种构造，并说明对 K-PKE 中心二项秘密而言会有什么变化。这里的要点是 K-PKE 是 IND-CPA，而非 IND-CCA2，需要被包装。

FO 风格封装层旨在通过重新加密并隐式拒绝畸形密文来移除有用的解密预言机信号。被篡改的密文 $c \neq c'$ 返回伪随机拒绝值 $J(z \mathbin\Vert c)$，它依赖于 $z$（秘密但每密钥固定）与 $c$（公开），但对 K-PKE 秘密 $\mathbf{s}$ 没有代数依赖。在随机预言机模型中，一个翻转比特并观察 $K$ 的对手学到的是 $c$ 的一个随机函数，关于 $\mathbf{s}$ 一无所知。

Hofheinz-Hövelmanns-Kiltz IND-CCA2 定理（Hofheinz et al., 2017）使这一点严格：它要求 K-PKE 是 OW-CPA 且 $\delta$-正确的，并在随机预言机模型中得出 IND-CCA2，带有显式的归约损失。OW-CPA（选择明文攻击下的单向性）弱于 IND-CPA：它只要求没有高效对手能在给定公钥与均匀随机消息的加密下，以不可忽略的概率之外的概率恢复整条消息（Hofheinz et al., 2017, sec. 1.1 and 2.1）。只有当消息空间很大时 IND-CPA 才蕴含它，K-PKE 的 $2^{256}$ 条消息正是如此，因为猜测恢复消息的概率为消息数分之一（Hofheinz et al., 2017, sec. 2.1）。该定理的界为较弱的假设付出代价：它带有 $2 q_{\mathrm{RO}}$ 倍 OW-CPA 优势，其中 $q_{\mathrm{RO}}$ 计数对手的随机预言机查询，而第 5 章陈述的界中带有 $3$ 倍 IND-CPA 优势（Hofheinz et al., 2017, sec. 3.3）。

变换的后半部分所依赖的刚性（解密一个密文并重新加密结果会得到同一密文或拒绝）并非 K-PKE 的假设。该定理针对变换中部的去随机化方案证明它，该方案在硬币 $G(m)$ 下加密 $m$ 并在解密时重新加密。

安全性陈述是基于归约的，依赖于底层 Module-LWE 假设、$G$、$H$、$J$ 的 ROM 理想化，以及来自 FIPS 203 §3.2 表 1 的小解封装失败概率 $\delta$。Hofheinz、Hövelmanns 与 Kiltz 针对 KEM 的量子随机预言机定理（§4.3 与 §4.4）是为在密文后附加确认哈希的变体证明的，而 ML-KEM 并不携带这样的哈希。因此对 ML-KEM 自身变换的 QROM 分析并不在他们的论文中（Hofheinz et al., 2017, sec. 4）。解封装器处的常数时间实现纪律也是必需的。因此 ML-KEM 是在这些假设下“被认为满足 IND-CCA2”，而非无条件成立（National Institute of Standards and Technology, 2024）。

## <a id="tradeoffs-inside-part-ii"></a>第二部分内部的权衡

ML-KEM 的环与模数在所有三个参数集中固定。主要的安全杠杆是模秩 $k$，并对 $\eta_1$ 做较小的参数集调整，对 ML-KEM-1024 还调整密文压缩宽度。替代方案沿两条轴分布：留在格上但改变环结构，或完全离开格。

- ML-KEM 对扁平 Regev（第 10 章）：扁平 Regev 在概念上更简单且没有 NTT，但其携带 $A$ 的公钥按 $O(n^2)$ 字节缩放。一个匹配 ML-KEM-768 安全性的第 10 章 Regev 实例将需要巨大的 $n$，公钥会达到兆字节量级。第 13 章的权衡作出同样的比较，但不为其固定参数集。ML-KEM 的 $1184$ 字节封装密钥在 $\hat{\mathbf{t}}$（三个 $384$ 字节的环元素）旁以 $32$ 字节种子取代矩阵。让矩阵不上线路的是种子而非环：在 $k = 3$ 时仅 $\hat{\mathbf{A}}$ 就有 $k^2 \times 384 = 3456$ 字节。播种不需要环，因此扁平密钥也能以种子取代 $A$。
- ML-KEM 对 Ring-LWE KEM（第 9 章的 Ring-LWE 设定，其加密后继由第 10 章构建）：$k = 1$ 的 Ring-LWE KEM 会比 ML-KEM-768 更小，但 Module-LWE 的秩参数 $k$ 提供了更干净的安全杠杆。在 Ring-LWE 中扩展安全性意味着扩大 $n$，这会改变环、NTT 以及其他每个原语。扩展 Module-LWE 意味着提高 $k$，这保持环固定，只是增加更多矩阵行与更多 PRF 调用。这正是上面参数表所示：三个集合共享环、NTT 以及哈希与 XOF 层，差异在于 $k$ 加上两项补偿性调整。ML-KEM-512 的 $\eta_1 = 3$ 买回较小秩所放弃的噪声余量；ML-KEM-1024 的更宽 $(d_u, d_v) = (11, 5)$ 在更大的噪声和下把 $\delta$ 保持在 $2^{-174}$ 以下（National Institute of Standards and Technology, 2024）。
- ML-KEM 对非格 KEM（第四部分）：基于编码的 KEM 依赖不同的困难假设，并在带宽上权衡不同的代价。HQC（第 21 章）是 NIST 在类别 3 上选中的唯一另一个后量子 KEM，即在 2025 年 3 月的第 4 轮 KEM 选择中（National Institute of Standards and Technology, 2025a），最终标准预计于 2027 年出台，依据 NIST 对该选择的公告（National Institute of Standards and Technology, 2025b）。它立足于伴随式译码问题而非 Module-LWE（Gaborit et al., 2026）。截至 2026 年 10 月 19 日，ML-KEM-768 以 $1{,}184$ 字节的 $\text{ek}$ 与 $1{,}088$ 字节的密文（National Institute of Standards and Technology, 2024 中的表 3）是类别 3 上唯一 FIPS 标准化的后量子 KEM。HQC-3 是 2026 年 10 月 HQC 规范中当前的类别 3 配置，列出 $4{,}514$ 字节的封装密钥与 $8{,}978$ 字节的密文，二者都比 ML-KEM-768 大数倍。

SLH-DSA（第 17 章）、ML-DSA（第 12 章）与 SQIsign（第 23 章）是签名方案，而非 KEM 的替代品。那里的比较是按原语角色而非按密文大小，且这些章节各自讨论自己的带宽权衡。FO 风格变换在 NIST 第三轮的格 KEM 中很常见，但确切的哈希调度、拒绝行为与字节布局因方案而异。ML-KEM 特定的 FO 风格哈希调度与隐式拒绝行为是设计选择，而非仅由 Module-LWE 强加的后果（Hofheinz et al., 2017）。因此 Saber、FrodoKEM、NTRU 与 ML-KEM 即便其封装逻辑遵循同样宽泛的重加密并检查模式，也会产生不同的密文字节。第 13 章恰好攻击 ML-KEM 所用的 Module-LWE 实例。

第 12 章是紧接着的下一步。ML-DSA 保留本章的模格设定，把目标从密钥封装改为签名，而这几乎改变了所有下游内容。它立足于 Module-SIS 以保证不可伪造性，同时立足 Module-LWE 以保证密钥恢复，并选择一个允许完整 $256$ 点 NTT 的模数，而非本章的部分 NTT。使它的输出可以安全发布的是拒绝采样，而非 Fujisaki-Okamoto 封装层。

## <a id="exercises"></a>练习

1. **$d = 10$ 处的压缩噪声。** 对 $x \in \mathbb{Z}_q$ 运行一次 numpy 扫描，验证 $|\text{Decompress}_{10}(\text{Compress}_{10}(x)) - x| \leq 2$。在 $d = 11$ 与 $d = 4$ 处计算闭式上界 $\lceil q / 2^{d+1} \rceil$，然后在每个宽度下扫描所有 $x \in \mathbb{Z}_q$，把该界与实际最大对称误差相比较。该界在 $d = 4$ 时为 $105$，而扫描最大值为 $104$；在 $d = 10$ 时二者都等于 $2$。解释为什么闭式是一个上界，而非总是精确最大值。
2. **CBD 对均匀噪声（压力测试）。** 把 `solutions/` 下 `ch11-mlkem` 包中的 `sample_poly_cbd(eta, seed, nonce)` 替换为 $\\{-\eta, \ldots, \eta\\}$ 上的均匀采样器。替换物接收同样三个参数并返回同样的形状：一个次数为 255、系数取自给定支撑集的多项式。FIPS-203 的解封装失败率（ML-KEM-768 的 $\delta < 2^{-164.8}$）小到无法在任何可行的蒙特卡洛中观察到。先人为地降低噪声预算：把 $d_u$ 从 $10$ 降到 $8$，把 $\eta_1$ 从 $2$ 提到 $3$，保持 $d_v = 4$，然后在每个采样器下运行 K-PKE 往返 $10^4$ 次并比较失败计数。把预算降得比这更低，比较就停止工作，因为两个采样器在几乎每次试验中都失败。解释为什么均匀分布更重的尾部会产生在相同支撑宽度下被中心二项分布更紧的尾部所压制的失败。
3. **篡改密文解封装。** 在 NIST tcId $= 26$ 种子处运行 ML-KEM-768 密钥生成，在任意 $m$ 下封装以产生诚实的 $(K, c)$，翻转 $c$ 的一个字节得到 $c^{\ast}$，并解封装 $c^{\ast}$。确认返回的共享秘密恰好等于 $J(z \mathbin\Vert c^{\ast})$，而非诚实的 $K$。用另一个不同的字节翻转重复，观察到一个不同的拒绝值。解释哈希 $J$ 的哪个性质使这足以阻挡解密预言机。
4. **矩阵转置技巧。** FIPS 203 算法 14 在 K-PKE.Encrypt 中用与 K-PKE.KeyGen 相同的字节顺序规定 $\hat{\mathbf{A}}[i][j] \leftarrow \text{SampleNTT}(\rho \mathbin\Vert j \mathbin\Vert i)$，然后在第 19 行在代数上使用 $\hat{\mathbf{A}}^\top$。阅读 `solutions/` 下 `ch11-mlkem` 包中的 `sample_matrix_ntt`，验证两条路径一致。以 `transpose=True` 调用它（它把两个后缀字节交换为 $\rho \mathbin\Vert i \mathbin\Vert j$），然后计算 $\sum_j \hat{\mathbf{A}}[i][j] \cdot \hat{\mathbf{y}}[j]$，应当与以 `transpose=False` 调用后再计算 $\sum_j \hat{\mathbf{A}}^\top[i][j] \cdot \hat{\mathbf{y}}[j]$ 得到相同的乘积。写一个小的 pytest，断言两种方法给出完全相同的 $\hat{\mathbf{u}}$ 张量。实现等价性是重点。FIPS 本身停留在原始方向并在代数上应用转置。

这些练习的完整解答与编者注在 [附录 D 第 11 章](../appendix-d-solutions/ch11)中。另有一条独立的轨道，面向重建而非阅读：`exercises/ch11-mlkem` 包把本章讲授的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch11`，用那套证明参考实现通过的测试套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-albrechtplayerscott2015"></a>Albrecht, M. R., Player, R., &amp; Scott, S. (2015). On the concrete hardness of Learning with Errors. *Journal of Mathematical Cryptology*, *9*(3), 169–203. [https://doi.org/10.1515/jmc-2015-0016](https://doi.org/10.1515/jmc-2015-0016)
- <a id="bib-applebaumcashpeikertsahai2009"></a>Applebaum, B., Cash, D., Peikert, C., &amp; Sahai, A. (2009). Fast cryptographic primitives and circular-secure encryption based on hard learning problems. In S. Halevi (Ed.), *Advances in Cryptology – CRYPTO 2009* (Vol. 5677, pp. 595–618). Springer. [https://doi.org/10.1007/978-3-642-03356-8\_35](https://doi.org/10.1007/978-3-642-03356-8_35)
- <a id="bib-kyberround3spec"></a>Avanzi, R., Bos, J., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schanck, J. M., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2021). *CRYSTALS-Kyber Algorithm Specifications and Supporting Documentation (Version 3.02)*. NIST Post-Quantum Cryptography Project, Round 3 submission package. [https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf](https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf)
- <a id="bib-fujisakiokamoto1999"></a>Fujisaki, E., &amp; Okamoto, T. (1999). Secure integration of asymmetric and symmetric encryption schemes. *Advances in Cryptology – CRYPTO 1999*, *1666*, 537–554. [https://doi.org/10.1007/3-540-48405-1\_34](https://doi.org/10.1007/3-540-48405-1_34)
- <a id="bib-hqcspec2026"></a>Gaborit, P., Aguilar-Melchor, C., Aragon, N., Bettaieb, S., Bidoux, L., Blazy, O., Deneuville, J.-C., Persichetti, E., Zémor, G., Bos, J., Dion, A., Lacan, J., Robert, J.-M., Véron, P., Barreto, P. S. L. M., Ghosh, S., Gueron, S., Güneysu, T., Misoczki, R., … Vasseur, V. (2026). *HQC: Hamming Quasi-Cyclic*. [https://pqc-hqc.org/doc/hqc\_specifications\_2026\_10\_12.pdf](https://pqc-hqc.org/doc/hqc_specifications_2026_10_12.pdf)
- <a id="bib-hofheinzhovelmannskiltz2017"></a>Hofheinz, D., Hövelmanns, K., &amp; Kiltz, E. (2017). A modular analysis of the Fujisaki-Okamoto transformation. *Theory of Cryptography – TCC 2017, Part I*, *10677*, 341–371. [https://doi.org/10.1007/978-3-319-70500-2\_12](https://doi.org/10.1007/978-3-319-70500-2_12)
- <a id="bib-langloisstehle2015"></a>Langlois, A., &amp; Stehlé, D. (2015). Worst-case to average-case reductions for module lattices. *Designs, Codes and Cryptography*, *75*(3), 565–599. [https://doi.org/10.1007/s10623-014-9938-4](https://doi.org/10.1007/s10623-014-9938-4)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_ir_8545"></a>National Institute of Standards and Technology. (2025a). *Status Report on the Fourth Round of the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8545). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8545](https://doi.org/10.6028/NIST.IR.8545)
- <a id="bib-nist_hqc_selection_2025"></a>National Institute of Standards and Technology. (2025b). *NIST Selects HQC as Fifth Algorithm for Post-Quantum Encryption*. NIST news release. [https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption](https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption)
- <a id="bib-regev2009"></a>Regev, O. (2009). On lattices, learning with errors, random linear codes, and cryptography. *Journal of the ACM*, *56*(6), 34:1-34:40. [https://doi.org/10.1145/1568318.1568324](https://doi.org/10.1145/1568318.1568324)

---

**← 上一页：** [第 10 章：从零实现 Regev 加密](ch10-regev-encryption-from-scratch) ｜ **下一页：** [第 12 章：从零实现 ML-DSA（FIPS 204）](ch12-mldsa-from-scratch) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 20, 2026*
