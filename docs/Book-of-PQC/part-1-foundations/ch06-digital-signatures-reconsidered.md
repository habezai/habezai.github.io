---
title: Chapter-6-Digital-Signatures-Reconsidered
parent: Part-1-Foundations
---

# <a id="_top"></a>第 6 章：重新审视数字签名

[首页](../index) › [第一部分：基础](index) › 第 6 章：重新审视数字签名

## 本页目录

- [教科书式伪造](#a-textbook-forgery)
- [作为游戏的 EUF-CMA](#euf-cma-as-a-game)
- [nonce 复用可恢复密钥](#nonce-reuse-recovers-the-key)
- [教科书式捷径为何无法满足 EUF-CMA](#why-textbook-shortcuts-fail-euf-cma)
- [后量子签名各家族间的权衡](#tradeoffs-across-post-quantum-signature-families)
- [第一部分到此为止，第二部分接续](#where-part-i-ends-and-part-ii-picks-up)
- [练习](#exercises)
- [参考文献](#references)

若一个对手已经见过其对任意选择消息的签名，却仍无法对一条新消息产生有效签名，则签名方案是安全的。该安全目标称为 EUF-CMA，是自适应选择消息攻击下存在性不可伪造的缩写（Goldwasser et al., 1988）。本书中的每个数字签名方案都针对该游戏或其强化版本。教科书式 RSA 在结构上就会失败，只需一行代数伪造。

ECDSA 展示了另一种失败模式：其安全性关键取决于每条消息的秘密 nonce $k$。在同一私钥下，对两条哈希在标量阶 $N$ 下不同的消息复用 $k$，仅凭这两个签名就能直接恢复密钥。几行 Python 就能让双签名情形具体化。

## <a id="a-textbook-forgery"></a>教科书式伪造

教科书式 RSA 签名把消息提升到私钥指数次幂再对公开模数取模，并称之为签名（Rivest et al., 1978）。验证检查是 $s^e \equiv m \pmod{n}$，它逆转了签名映射。原始模幂运算是单位群 $(\mathbb{Z}/n\mathbb{Z})^\times$ 上的群同态。若 $s_1 = m_1^d \bmod n$ 且 $s_2 = m_2^d \bmod n$，那么由一行代数可得 $s_1 s_2 \equiv (m_1 m_2)^d \pmod{n}$。任何见过两个有效签名的人都能把它们相乘，得到对 $(m_1 m_2) \bmod n$ 的有效签名，而无需知道 $d$ 或分解 $n$。

下面的代码片段在第 5 章用于玩具 RSA-KEM 的同一 64 位模数上运行该伪造：

```python
# Textbook RSA signing on the 64-bit modulus from Chapter 5.
# Raw modular exponentiation is a group homomorphism on (Z/nZ)^*:
# s1 * s2 = (m1 * m2)^d mod n, which verifies as a signature on (m1 * m2) mod n.
p = 3184935163
q = 3199286161
n = p * q
e = 65537
d = pow(e, -1, (p - 1) * (q - 1))


# Honest signer produces two legitimate signatures.
m1 = 0x1111222233334444
m2 = 0x5555666677778888
s1 = pow(m1, d, n)
s2 = pow(m2, d, n)


# Attacker sees (m1, s1) and (m2, s2) and multiplies them.
s_forged = (s1 * s2) % n
m_forged = (m1 * m2) % n


# The forged pair verifies under the textbook rule s^e == m mod n,
# and m_forged is a fresh message the signer never signed.
assert m_forged not in {m1, m2}
assert pow(s_forged, e, n) == m_forged
print(pow(s_forged, e, n) == m_forged)
# ==> True
```

本章打印输出的每个 Python 代码块，在配套仓库中也是 `chapter-code/ch06/` 下的一个独立文件，每块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了如何克隆仓库以及它们运行的环境。

原始 RSA 签名保留了签名与消息之间的同态关系，任何有用的签名安全定义都必须排除这种形态的伪造。教学性修复是全定义域哈希 RSA（FDH-RSA）：把消息哈希到完整的 RSA 定义域并签名代表元，于是方案输出 $\sigma = H(m)^d \bmod n$ 而非 $m^d \bmod n$。

RSA 幂运算仍是乘性的，因此攻击者仍可计算 $\sigma_1 \sigma_2 \bmod n$。然而该乘积只有在消息 $m^{\ast}$ 满足 $H(m^{\ast}) \equiv H(m_1) H(m_2) \pmod{n}$ 时才验证为该消息的签名。在随机预言机模型中，找到这样的 $m^{\ast}$ 需要在攻击者选定的值处反演随机预言机，这仅以可忽略概率成功（Bellare &amp; Rogaway, 1996; Boneh &amp; Shoup, 2023）。第 5 章在其旁注“在随机预言机模型中是什么意思”中定义了该模型，位于 [Fujisaki-Okamoto 变换一节](ch05-kem-vs-key-agreement-vs-pke#the-fujisaki-okamoto-transform-from-pke-component-to-cca-secure-kem)，而本章后面的 FDH 归约展示了使用它的证明。全定义域哈希移除的是消息层面的同态，而不是幂运算的乘性。真实部署的 RSA 签名方案使用诸如 RSA-PSS（概率签名方案）的标准化编码，而非字面的哈希再幂运算构造。

## <a id="euf-cma-as-a-game"></a>作为游戏的 EUF-CMA

第 5 章的结尾一节把本章的游戏与 IND-CCA2 并列：相同骨架，不同方式排除平凡胜利，不同目标。目标改变了优势所度量的东西。在第 5 章，获胜意味着比随机猜测略好地猜中一个比特，因此优势是与二分之一的距离。这里，获胜是对签名者从未被要求签名的消息产生有效签名，这是一个几乎不应发生的事件，因此优势是一个概率。

数字签名方案是一个三元组 $(\mathrm{Gen}, \mathrm{Sign}, \mathrm{Verify})$。`Gen()` 采样一个密钥对 $(\mathrm{pk}, \mathrm{sk})$。`Sign(sk, m)` 输出签名 $\sigma$。`Verify(pk, m, sigma)` 返回接受或拒绝。若 `Sign` 产生的签名总能通过验证，则方案是正确的：对每个密钥对和每条消息，`Verify(pk, m, Sign(sk, m)) = 1` 在 `Gen` 和 `Sign` 的随机性下以概率一成立。安全游戏确定了 `Verify` 拒绝伪造意味着什么。

针对签名方案 $\Pi$ 的 EUF-CMA 游戏如下运行（Goldwasser et al., 1988）。挑战者生成 $(\mathrm{pk}, \mathrm{sk}) \gets \mathrm{Gen}()$ 并把 $\mathrm{pk}$ 交给对手 $\mathcal{A}$。$\mathcal{A}$ 可以对其任意选择的消息 $m$ 查询签名预言机。预言机返回 $\sigma = \mathrm{Sign}(\mathrm{sk}, m)$。在任何时刻 $\mathcal{A}$ 输出伪造尝试 $(m^{\ast}, \sigma^{\ast})$。若 $\mathrm{Verify}(\mathrm{pk}, m^{\ast}, \sigma^{\ast}) = 1$ 且 $m^{\ast}$ 从未被查询给签名预言机，则对手获胜。优势为

$$
\mathrm{Adv}^{\text{EUF-CMA}}_{\Pi}(\mathcal{A}) = \Pr[\mathrm{Forge}^{\mathcal{A}}_{\Pi} = 1].
$$

若每个多项式时间对手的优势在安全参数下可忽略，则签名方案是 EUF-CMA 安全的（Boneh &amp; Shoup, 2023）。

![EUF-CMA 游戏流程](../figures/ch06-fig1.svg)

*图 6.1。EUF-CMA。挑战者持有密钥对；对手查询 `Sign` 并对一条它从未查询过的消息伪造。该图是安全游戏，不是部署协议：真实系统中的 `Sign` 不是公开预言机。*

把目标（对新消息的存在性伪造）与攻击模型（对手能看到什么）分开是有用的。该游戏允许两种弱化和一种值得命名的强化。每个模型都把公钥交给对手。它们的不同在于对手还能看到什么，以及什么算作胜利。

| 概念 | 还能获得 | 以什么获胜 |
| --- | --- | --- |
| 仅密钥 | 无 | 任何有效的 $(m^{\ast}, \sigma^{\ast})$ |
| EUF-KMA | 对*挑战者*所选消息的签名对 | 有效的 $(m^{\ast}, \sigma^{\ast})$，且 $m^{\ast}$ 在该集合之外 |
| EUF-CMA | 对*对手*所选消息的签名预言机 | 有效的 $(m^{\ast}, \sigma^{\ast})$，且 $m^{\ast}$ 从未被查询 |
| sEUF-CMA | 与 EUF-CMA 相同 | 任何新的有效对，包括对被查询 $m$ 的第二个 $\sigma$ |

仅密钥和已知消息（EUF-KMA，已知消息攻击下存在性不可伪造）是两种弱化。在 EUF-CMA 中失败的方案仍可能通过其中任何一种，这就是两者都不足以作为安全目标的原因。强化是 sEUF-CMA（强存在性不可伪造），它甚至不允许对手对预言机已经签过的消息产生新签名。本书构建的两个标准位于该分界的两侧：FIPS 205 针对 EUF-CMA 陈述 SLH-DSA 参数集的安全类别（National Institute of Standards and Technology, 2024b），而 FIPS 204 为更强的概念设计 ML-DSA，并将其写作 SUF-CMA（National Institute of Standards and Technology, 2024a）。

全定义域哈希 RSA 构造把教科书式 RSA 变成随机预言机模型中 EUF-CMA 安全的签名方案（Bellare &amp; Rogaway, 1993, 1996）。构造很直接。`Sign(sk, m)` 输出 $\sigma = H(m)^d \bmod n$，其中 $H$ 是输出范围覆盖 $\mathbb{Z}/n\mathbb{Z}$ 的哈希函数。若 $\sigma^e \equiv H(m) \pmod{n}$，则 `Verify(pk, m, sigma)` 接受。

RSA 假设称，给定 $n$、$e$ 和 $\mathbb{Z}/n\mathbb{Z}$ 中均匀随机的 $y$，没有高效算法能找出满足 $x^e \equiv y \pmod{n}$ 的 $x$，除非以可忽略概率（Boneh &amp; Shoup, 2023, sec. 10.3）。分解 $n$ 会攻破它，因为因子给出 $d$。

安全证明通过自行回答对手的哈希查询，把 EUF-CMA 归约到 RSA 假设。它把 RSA 挑战植入为某一次被猜中的查询的答案。其他每个查询得到一个值，该值的 $e$ 次根是归约预先选定因而已知的，这正是它能按需为这些消息签名的原因。每个这样的答案是某个全新均匀 $x$ 的 $x^e \bmod n$，而 $x \mapsto x^e$ 置换 $\mathbb{Z}/n\mathbb{Z}$，因为提升到 $d$ 次幂会对每个 $x$ 撤销它（第 4 章）。因此答案像植入的挑战、也像随机预言机的回答一样均匀。若伪造建立在被猜中的查询上，归约直接从它读出 RSA 逆，而 EUF-CMA 保证该消息从未被送到签名预言机。教科书式处理见 Boneh-Shoup（Boneh &amp; Shoup, 2023）。

> **注意 — 从 RSA 出发的 FDH 归约并不紧致**
>
> 精确安全性处理见 Bellare-Rogaway 1996 年的论文，该文还把 PSS 作为更紧致的替代方案引入（Bellare &amp; Rogaway, 1996）。他们的归约损失了伪造者总查询数（哈希查询加签名查询）的一个因子。Coron 后来通过以调校后的概率把挑战包含在许多哈希答案中，而不是把它植入一次被猜中的查询，将其锐化到大致只与签名查询数有关（Coron, 2000）。两个归约都不曾持有私钥指数；它持有的只是自己选择的 $e$ 次根。签名查询通常远少于哈希查询，因此界得到改善，但损失仍在：即使在 Coron 之后，从 RSA 假设出发的归约也不紧致。Kakvi 和 Kiltz 后来在随机预言机模型中，从称为 $\Phi$-Hiding 的更强假设出发，为 RSA-FDH 给出了紧致归约（Kakvi &amp; Kiltz, 2012 第 1.1 和 1.3 节）。人们相信该假设对小公开指数（如 $e = 3$ 和 $e = 2^{16} + 1$）成立（Kakvi &amp; Kiltz, 2012, sec. 1.3）。

基于格的签名走另一条路线，本章只命名它，第 12 章会构建。ML-DSA 是一种带中止的 Fiat-Shamir 构造，FIPS 204 把其 SUF-CMA 安全性建立在环 $R_q$ 上的 MLWE（Module-LWE）以及称为 SelfTargetMSIS 的 MSIS（Module-SIS）非标准变体之上，在随机预言机模型中（National Institute of Standards and Technology, 2024a）。第 9 章定义 $R_q$ 和 Module-LWE，第 12 章定义 Module-SIS。签名者一侧的拒绝采样防止签名分布泄露秘密。

## <a id="nonce-reuse-recovers-the-key"></a>nonce 复用可恢复密钥

ECDSA 签名使用每条消息的秘密数 $k$，即 nonce，它随机生成，或从消息和私钥确定性导出。签名者输出对 $(r, s)$ 并销毁 $k$，因此 nonce 从不随签名传输（National Institute of Standards and Technology, 2023 第 6.3 和 6.4.1 节）。如果同一私钥曾用同一个 $k$ 对两条哈希在标量阶 $N$ 下不同的消息签名，攻击者仅凭这两个签名就能恢复密钥。推导是初等的，且依赖 $N$ 为素数这一事实。

回忆第 4 章的 ECDSA 签名方程。给定私钥 $d$、对标量阶 $N$ 取模的消息哈希 $z$，以及 nonce $k \in [1, N-1]$，签名者计算 $R = kG$ 并取 $r = R_x \bmod N$。签名为 $s = k^{-1}(z + rd) \bmod N$。

假设签名者在同一 $k$ 下产生对 $z_1$ 的签名 $(r, s_1)$ 和对 $z_2$ 的签名 $(r, s_2)$。因为 $k$ 固定，两个签名中的 $r$ 相同，因此重复的 $r$ 正是攻击者留意的信号。两个签名方程为

$$
s_1 = k^{-1}(z_1 + rd) \bmod N, \qquad s_2 = k^{-1}(z_2 + rd) \bmod N.
$$

用第一式减去第二式。$rd$ 项相消：

$$
s_1 - s_2 \equiv k^{-1}(z_1 - z_2) \pmod{N}.
$$

乘以 $k$ 并除以 $s_1 - s_2$ 以恢复 nonce：

$$
k \equiv (z_1 - z_2)(s_1 - s_2)^{-1} \pmod{N}.
$$

由于 $N$ 为素数，求逆有定义当且仅当 $s_1 \not\equiv s_2 \pmod{N}$，而这又成立当且仅当 $z_1 \not\equiv z_2 \pmod{N}$。把 $k$ 代回第一式并解出 $d$：

$$
d \equiv (s_1 k - z_1) r^{-1} \pmod{N}.
$$

这一步还假设 $r \not\equiv 0 \pmod{N}$。真实 ECDSA 拒绝 $r = 0$ 或 $s = 0$ 的签名，因此正确实现的签名者从不输出这样的签名。它改而做什么取决于 nonce 如何产生。FIPS 186-5 让随机化签名者回去抽取新的 $k$，并让确定性签名者输出失败，因为从同一密钥和消息重新导出 $k$ 会复现相同的 $r$ 和 $s$（National Institute of Standards and Technology, 2023）。恢复公式本身只使用两个签名、两个消息哈希和群阶 $N$；它不使用生成元 $G$ 或公钥 $Q = dG$。真实攻击者仍会用公钥来识别哪些签名属于同一签名者；一旦该配对已知，上面的公式就不再需要它。

因此 FIPS 186-5 要求每个签名使用新的每条消息秘密数 $k$，随机生成，或从消息哈希和私钥确定性导出，并防止未经授权的泄露（National Institute of Standards and Technology, 2023, sec. 6.3）。确定性生成把每条消息映射到一个签名（National Institute of Standards and Technology, 2023, sec. 6.3.2），因此对同一输入签名两次会复现相同的 $k$、相同的 $z$ 和相同的签名，不会给攻击者第二个方程。上述推导使之致命的，是在同一私钥下把同一个 $k$ 用于两个满足 $z_1 \not\equiv z_2 \pmod{N}$ 的哈希。

> **注意 — 重复的 $r$ 是信号，不是证明**
>
> $r$ 是 $kG$ 的 $x$ 坐标对 $N$ 取模的结果，而 $(N-k)G$ 是 $kG$ 关于 $x$ 轴的反射，因此 $k$ 和 $N-k$ 总是产生相同的 $r$（National Institute of Standards and Technology, 2023）。共享的 $r$ 至少与 $k$ 和 $N-k$ 相容，很少与更多值相容。模 $N$ 的归约可能把两个不同的曲线 $x$ 坐标折叠到一个 $r$ 上。在 secp256k1 上这发生在 $r = 2$，那里有四个 nonce 共享该值。取负的情形同样致命，代数相同而一个符号翻转：$k \equiv (z_1 - z_2)(s_1 + s_2)^{-1} \pmod{N}$。无论哪种情形，攻击者都以同样廉价的方式确定它，即用公钥检查恢复的 $d$。下面的玩具群在其上还有自己的碰撞，因为它归约的是群元素而非 $x$ 坐标。在那里，$k = 6$ 和 $k = 9$ 都给出 $r = 2$。

在一个玩具素数阶群上，该攻击是机械的。下面的代码片段使用由 $g = 4$ 生成的 $(\mathbb{Z}/23\mathbb{Z})^\times$ 的 $11$ 阶子群、私钥 $d = 7$，以及对两条不同消息哈希 $z_1 = 3$ 和 $z_2 = 5$ 使用同一 nonce $k = 6$。群幂运算代替标量乘法，$r$ 是整数 $R$ 对 $N$ 取模的结果。在真实 ECDSA 中，$R = kG$ 是椭圆曲线点，$r$ 是其 $x$ 坐标对 $N$ 取模的结果。玩具把它压缩为 `R mod N`，因为乘法群元素没有坐标对。该攻击对 $r$ 如何导出不敏感，因此玩具代数和 secp256k1 代数完全相同。

```python
# Toy ECDSA nonce-reuse attack on the order-11 subgroup of (Z/23)^*.
# g = 4 has order 11 modulo 23 (check: 4 = 2^2, and (Z/23)^* has order 22).
# The attacker sees two signatures (r, s1) and (r, s2) under the same nonce k
# and recovers the private key d from the two signatures alone.
p = 23
N = 11
g = 4


# Confirm that g has order N in (Z/p)^*.
assert pow(g, N, p) == 1


# Signer's keypair.
d = 7
y = pow(g, d, p)  # y = g^d mod p is the public "point"


# Two signatures under the SAME nonce on different message hashes.
k = 6
z1 = 3
z2 = 5


R = pow(g, k, p)          # "scalar multiplication" kG in the subgroup
r = R % N
s1 = (pow(k, -1, N) * (z1 + r * d)) % N
s2 = (pow(k, -1, N) * (z2 + r * d)) % N


# Real ECDSA rejects r = 0 and the recovery needs s1 != s2.
assert r != 0
assert s1 != s2


# Attacker sees (r, s1, z1) and (r, s2, z2). Recover k, then d.
k_rec = ((z1 - z2) * pow(s1 - s2, -1, N)) % N
d_rec = ((s1 * k_rec - z1) * pow(r, -1, N)) % N


print(d, d_rec, d == d_rec)
# ==> 7 7 True
```

如标记所示，恢复的 $d$ 与原始值相符。代数修复很直接：按 FIPS 186-5 的规定随机或确定性地生成 $k$（National Institute of Standards and Technology, 2023, sec. 6.3），并且绝不让同一个 $k$ 在同一私钥下为两个满足 $z_1 \not\equiv z_2 \pmod{N}$ 的哈希签名。工程修复仍需谨慎：nonce 路径必须防止随机数生成器（RNG）故障、侧信道和故障注入，因为其中任何一项都可能泄露 $k$，或在签名者未察觉的情况下强制重复。

该攻击已在真实环境中被实施。Sony 的 PS3 代码签名密钥于 2010 年失守，此前 fail0verflow 表明该主机的 ECDSA 签名者用固定值代替了逐签名 nonce（fail0verflow, 2010）。在 Bitcoin 链上，同样的错误可以被度量：Bos 及其同事发现 158 个公钥曾在同一 nonce 下多次签名（Bos et al., 2014）。有一个地址似乎在 2013 年 3 月至 10 月间从其中十个公钥收集了超过 59 个比特币。两起案例都是按攻击者在这里发现它们的方式——通过重复的 $r$——被发现的。

## <a id="why-textbook-shortcuts-fail-euf-cma"></a>教科书式捷径为何无法满足 EUF-CMA

- **教科书式 RSA**。开篇代码片段中的乘法伪造表明，获得任意两个签名的 EUF-CMA 对手可以对它们的乘积伪造第三个签名。修复是全定义域哈希 RSA：签名 $H(m)^d$ 而非 $m^d$，这移除了攻击者所利用的消息层面关系，即便 RSA 幂运算本身仍保持乘性。
- **nonce 生成有缺陷的 ECDSA**。上述 nonce 复用推导能从同一 $k$ 下对满足 $z_1 \not\equiv z_2 \pmod{N}$ 的哈希的两个签名中恢复私钥。修复是严格的逐消息 nonce 纪律：要么用拒绝采样均匀生成 $k$（丢弃 $[1, N-1]$ 之外的任何候选），要么通过经批准的确定性程序（如 RFC 6979）从私钥和消息哈希确定性导出 $k$（National Institute of Standards and Technology, 2023）。确定性生成消除了对每个签名所需全新随机性的依赖；它并未消除侧信道和故障注入加固的要求，因为无论哪条路线，运行时都必须对 $k$ 保密。
- **部分比特已知的 nonce**。即使没有复用，只要攻击者了解到每个 nonce 的少数最高位或最低位（例如通过侧信道），并在拥有足够多的签名和计算量时，就能通过对隐藏数问题的格攻击恢复密钥（Nguyen &amp; Shparlinski, 2003, sec. 4）。当攻击者拥有更多签名和更多计算量时，已证明的攻击所需的每个 nonce 泄露位数更少，在给定无穷范数下最近向量问题预言机的情况下可低至两位，该范数用向量各坐标中最大的绝对值来度量向量（Nguyen &amp; Shparlinski, 2003, sec. 4）。Nguyen 和 Shparlinski 得出结论：nonce 必须来自密码学安全且无偏的生成器；而如果时序或功耗攻击让攻击者能够挑选小 nonce 的签名，那么即使这样的生成器也无济于事（Nguyen &amp; Shparlinski, 2003, sec. 5）。修复是上一项的 nonce 纪律，包括侧信道加固。

  隐藏数问题及其格解法来自 Boneh 和 Venkatesan 关于计算 Diffie-Hellman 秘密最高有效位有多困难的工作（Boneh &amp; Venkatesan, 1996）。González Vasco 和 Shparlinski 后来更正了其中一些针对 Diffie-Hellman 及相关方案的结果（Nguyen &amp; Shparlinski, 2003, sec. 1.5）。

EUF-CMA 比保持私钥机密更严格。若任何计算出的量给对手提供了伪造途径，签名者就输掉游戏。签名的乘积会在完全不泄露 $d$ 的情况下做到这一点。复用的 nonce，或攻击者部分知晓的 nonce，则以另一种方式做到这一点：让对手从已公布的签名中计算出 $d$，即便签名者从未传输过它。

## <a id="tradeoffs-across-post-quantum-signature-families"></a>后量子签名各家族间的权衡

本书中的后量子签名方案至少针对 EUF-CMA 游戏，并在密钥大小、签名大小和验证代价上做出不同权衡。

| 家族 | 方案（NIST 级别） | 验证密钥 | 签名 |
| --- | --- | --- | --- |
| 格 | ML-DSA-44 (2) | 1,312 B | 2,420 B |
| 哈希 | SLH-DSA-128s (1) | 32 B | 7,856 B |
| 哈希 | SLH-DSA-256f (5) | 64 B | 49,856 B |
| 同源 | SQIsign (1) | 83 B | 200 B |

尺寸来自 FIPS 204（National Institute of Standards and Technology, 2024a）、FIPS 205（National Institute of Standards and Technology, 2024b）以及 SQIsign 第 3 轮规范（The SQIsign Team, 2026）。两行 SLH-DSA 是它的极端情形：验证密钥随安全级别升高为 32、48 或 64 字节，且没有参数集的签名长度超过 SLH-DSA-256f。

- **基于格**。ML-DSA（FIPS 204）是 NIST 标准化的通用基于格签名方案。第 12 章针对 FIPS 204 测试向量从零构建它，第五部分部署它。FN-DSA（Fast-Fourier lattice-based digital signature algorithm）源自标准化前的构造 Falcon，是签名更小的格替代方案，代价是签名者更精细。截至 2026 年 10 月 19 日，它正作为 FIPS 206 制定中（Perlner, 2025）。本版讨论它但不构建它。
- **基于哈希**。SLH-DSA（FIPS 205）在表中签名最大。其安全性依赖于哈希函数、可扩展输出函数（XOF）和伪随机函数（PRF）假设，而非诸如分解、离散对数或结构化格之类的代数假设。FIPS 205 在每对密钥至多签名 $2^{64}$ 条消息的界下分配其 EUF-CMA 安全类别（National Institute of Standards and Technology, 2024b）。第 17 章构建 SLH-DSA。
- **基于同源**。SQIsign 于 2026 年 5 月进入 NIST 附加数字签名流程的第 3 轮（National Institute of Standards and Technology, 2026），且截至 2026 年 10 月 19 日尚不是 FIPS 标准。其尺寸优势在于异常小的公钥加签名合计占用。严格来说它不是入选候选中最小的单独签名（UOV 的第 3 轮规范列出更短的 level-I 签名（Beullens et al., 2026 表 1）），但它是合计尺寸最小的。代价是实现复杂度更高、性能更慢，不如 ML-DSA 或 FN-DSA。第 23 章构建 SQIsign。

三者都不把原始消息当作被签名的代数对象。每个都在检查方案特定的签名关系之前，把消息哈希或编码成一个摘要、一个 Fiat-Shamir 挑战或一个转录，并且每个都针对 EUF-CMA 或更强的 sEUF-CMA，而非更弱的不可伪造游戏。

基于哈希的签名完全位于分解和离散对数家族之外。其安全性依赖于第 3 章作为量子攻击目标处理的工作层面哈希函数假设，没有代数陷门。历史上的问题在于最早的基于哈希构造是有状态的：签名者必须跟踪哪些一次性密钥已被使用。这使备份、恢复和多机签名变得危险，除非状态得到协调以确保一次性密钥永不重用。NIST 在 SP 800-208 中标准化的有状态方案 XMSS 和 LMS 仍存在于状态管理可行的受限环境中（Cooper et al., 2020）。无状态基于哈希的标准是 FIPS 205 的 SLH-DSA，它以更大的签名为代价消除了状态（National Institute of Standards and Technology, 2024b）。第 14 章构建 Lamport 的一次性签名以及把它变为多次签名方案的默克尔树，第 15 章构建 XMSS 家族，第 17 章构建 SLH-DSA。

## <a id="where-part-i-ends-and-part-ii-picks-up"></a>第一部分到此为止，第二部分接续

第一部分是对什么会失效以及为什么的概览。第 1 章设定时间线，第 2 章和第 3 章给出代数与困难问题，第 4 章给出 Shor 算法攻破的两个经典方案，第 5 章讲替代方案的密钥建立一侧。本章收尾另一侧：本书中每个签名方案所针对的安全定义，以及方案可能未达到它的两种方式。教科书式 RSA 让对手从未学习私钥就能伪造。nonce 重复的 ECDSA 更糟，仅凭已公布的签名就交出密钥。

第二部分从头构建第一个替代家族。第 7 章介绍格，第 8 章介绍 LWE 问题，第 9 章介绍其环与模变体。第 10 章组装 Regev 加密，第 11 章针对 FIPS 203 测试向量组装 ML-KEM。第 12 章构建 ML-DSA，上面命名的带中止 Fiat-Shamir 构造和 SelfTargetMSIS 假设在此变成代码。第 13 章以攻击者攻破其中任何一项所需的代价收尾本部分。

第二部分依赖第一部分所铺设的基础。第 7 章通过对比第 2 章域上的基来定义格基。第 8 章在模 $q$ 下运算，并复用第 2 章有限域上的高斯消元，第 9 章则在其商环 $\mathbb{Z}_q[x]/(x^n + 1)$ 上构建。第 3 章陈述最短向量问题和最近向量问题以及 LWE，第 7 章和第 8 章展开它们，第 13 章对照第 1 章的安全类别为对其的攻击定价。第 10 章在第 5 章的 IND-CPA 游戏中证明 Regev 加密安全。第 11 章借助第 5 章的 Fujisaki-Okamoto 变换达到 IND-CCA2，第 12 章为 ML-DSA 主张本章的 EUF-CMA，两者都在第 5 章定义的随机预言机模型中。

## <a id="exercises"></a>练习

1. **手工在教科书式 RSA 下伪造**。使用开篇代码片段中的 64 位模数，选取两个 64 位整数 $m_1$ 和 $m_2$，并用数值验证 $(s_1 s_2) \bmod n$ 等于 $(m_1 m_2)^d \bmod n$。然后用一句话说明，在随机预言机模型中，FDH-RSA 对手为何无法高效找到一条新消息 $m^{\ast}$，使其全定义域哈希满足 $H(m^{\ast}) \equiv H(m_1) H(m_2) \pmod{n}$。
2. **从 nonce 复用恢复 $d$**。以 nonce 复用代码片段为模板，选取不同的私钥 $d \in [1, 10]$ 和不同的 nonce $k \in [1, 10]$。对两条在模 $N$ 下不同的消息哈希产生两个签名并运行恢复公式。确认恢复的 $d$ 与原始值相符。然后令 $z_1 = z_2$，用一句话解释为什么两条消息哈希相等时攻击失败。
3. **用你自己的话陈述 EUF-CMA**。写一段四句话的 EUF-CMA 游戏陈述，使另一名学生能据此查阅原始论文。陈述必须命名挑战者、签名预言机、伪造的获胜条件以及优势函数。
4. **用反例说明有状态与无状态**。用两句话解释为什么有状态基于哈希的签名方案在没有协调的情况下无法安全地跨两台机器备份。说出一个 NIST 批准的有状态基于哈希方案（来自 SP 800-208）和一个 NIST 无状态基于哈希标准（来自 FIPS 205）。
5. **长期密钥暴露下 `secp256k1` 上的 Schnorr**。在验证密钥 $\mathrm{pk}$ 于年份 $Y_\text{first}$ 公布在公共账本上且从未轮换的部署场景中，重述本章针对 `secp256k1` 上 Schnorr（Wuille, Nick, &amp; Ruffing, 2020）的 EUF-CMA 游戏。对手在 $Y_\text{first}$ 从账本读取 $\mathrm{pk}$ 并等待。到年份 $Y_\text{CRQC}$，一台密码学相关量子计算机变得可用。对手对 $\mathrm{pk}$ 运行 Shor 算法（Shor, 1994）并恢复秘密标量 $d$。陈述对手现在对一条新消息 $m^{\ast}$ 所满足的 EUF-CMA 获胜条件。然后推出密钥暴露窗口长度作为 $Y_\text{first}$ 和 $Y_\text{CRQC}$ 的函数。在 $Y_\text{first} = 2021$ 和 $Y_\text{CRQC} = 2031$ 处求值。前者是 Taproot 时代的 P2TR 输出，其中 BIP-341 把公钥直接放在输出脚本中（Wuille, Nick, &amp; Towns, 2020）。后者是 CNSSP 15 的 CNSA 2.0 截止期限，它是迁移目标，而非 CRQC 到来的预测。

这些练习的完整解答和编辑说明见[附录 D，第 6 章](../appendix-d-solutions/ch06)。另有一条用于重建而非阅读的独立轨道：包 `exercises/ch06-signature-attacks` 把本章教授的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch06`，以证明参考实现的套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-bellarerogaway1993"></a>Bellare, M., &amp; Rogaway, P. (1993). Random oracles are practical: A paradigm for designing efficient protocols. *Proceedings of the 1st ACM Conference on Computer and Communications Security (CCS 1993)*, 62–73. [https://doi.org/10.1145/168588.168596](https://doi.org/10.1145/168588.168596)
- <a id="bib-bellarerogaway1996"></a>Bellare, M., &amp; Rogaway, P. (1996). The exact security of digital signatures: How to sign with RSA and Rabin. *Advances in Cryptology – EUROCRYPT 1996*, *1070*, 399–416. [https://doi.org/10.1007/3-540-68339-9\_34](https://doi.org/10.1007/3-540-68339-9_34)
- <a id="bib-uovnistround3"></a>Beullens, W., Chen, M.-S., Ding, J., Gong, B., Kannwischer, M. J., Patarin, J., Peng, B.-Y., Schmidt, D., Shih, C.-J., Tao, C., &amp; Yang, B.-Y. (2026). *UOV: Unbalanced Oil and Vinegar — Algorithm Specifications and Supporting Documentation, Version 3.0*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://csrc.nist.gov/csrc/media/Projects/pqc-dig-sig/documents/UOV\_Specification\_R3.pdf](https://csrc.nist.gov/csrc/media/Projects/pqc-dig-sig/documents/UOV_Specification_R3.pdf)
- <a id="bib-bonehshoup2023"></a>Boneh, D., &amp; Shoup, V. (2023). *A Graduate Course in Applied Cryptography* (v0.6). Free online textbook. [https://toc.cryptobook.us/](https://toc.cryptobook.us/)
- <a id="bib-bonehvenkatesan1996"></a>Boneh, D., &amp; Venkatesan, R. (1996). Hardness of computing the most significant bits of secret keys in Diffie-Hellman and related schemes. *Advances in Cryptology – CRYPTO 1996*, *1109*, 129–142. [https://doi.org/10.1007/3-540-68697-5\_11](https://doi.org/10.1007/3-540-68697-5_11)
- <a id="bib-boshaldermanheningeretal2014"></a>Bos, J. W., Halderman, J. A., Heninger, N., Moore, J., Naehrig, M., &amp; Wustrow, E. (2014). Elliptic Curve Cryptography in Practice. *Financial Cryptography and Data Security (FC 2014)*, *8437*. [https://doi.org/10.1007/978-3-662-45472-5\_11](https://doi.org/10.1007/978-3-662-45472-5_11)
- <a id="bib-nist_sp800_208"></a>Cooper, D., Apon, D., Dang, Q., Davidson, M., Dworkin, M., &amp; Miller, C. (2020). *Recommendation for Stateful Hash-Based Signature Schemes*. NIST Special Publication 800-208. [https://doi.org/10.6028/nist.sp.800-208](https://doi.org/10.6028/nist.sp.800-208)
- <a id="bib-coron2000"></a>Coron, J.-S. (2000). On the exact security of full domain hash. *Advances in Cryptology – CRYPTO 2000*, *1880*, 229–235. [https://doi.org/10.1007/3-540-44598-6\_14](https://doi.org/10.1007/3-540-44598-6_14)
- <a id="bib-failoverflow2010"></a>fail0verflow. (2010). *Console Hacking 2010: PS3 Epic Fail*. 27th Chaos Communication Congress (27C3), Berlin. [https://media.ccc.de/v/27c3-4087-en-console\_hacking\_2010](https://media.ccc.de/v/27c3-4087-en-console_hacking_2010)
- <a id="bib-goldwassermicalirivest1988"></a>Goldwasser, S., Micali, S., &amp; Rivest, R. L. (1988). A digital signature scheme secure against adaptive chosen-message attacks. *SIAM Journal on Computing*, *17*(2), 281–308. [https://doi.org/10.1137/0217017](https://doi.org/10.1137/0217017)
- <a id="bib-kakvikiltz2012"></a>Kakvi, S. A., &amp; Kiltz, E. (2012). Optimal security proofs for full domain hash, revisited. *Advances in Cryptology – EUROCRYPT 2012*, *7237*, 537–553. [https://doi.org/10.1007/978-3-642-29011-4\_32](https://doi.org/10.1007/978-3-642-29011-4_32)
- <a id="bib-nistfips186_5"></a>National Institute of Standards and Technology. (2023). *Digital Signature Standard (DSS)*. FIPS Publication 186-5. [https://doi.org/10.6028/NIST.FIPS.186-5](https://doi.org/10.6028/NIST.FIPS.186-5)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_ir_8610"></a>National Institute of Standards and Technology. (2026). *Status Report on the Second Round of the Additional Digital Signature Schemes for the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8610). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8610](https://doi.org/10.6028/NIST.IR.8610)
- <a id="bib-nguyenshparlinski2003"></a>Nguyen, P. Q., &amp; Shparlinski, I. E. (2003). The insecurity of the elliptic curve digital signature algorithm with partially known nonces. *Designs, Codes and Cryptography*, *30*(2), 201–217. [https://doi.org/10.1023/A:1025436905711](https://doi.org/10.1023/A:1025436905711)
- <a id="bib-nist_fips206_status_2025"></a>Perlner, R. (2025). *FIPS 206 Status Update: Fast-Fourier Lattice-Based Digital Signature Standard (FN-DSA, Falcon)*. NIST Computer Security Resource Center status presentation. [https://csrc.nist.gov/presentations/2025/fips-206-fn-dsa-falcon](https://csrc.nist.gov/presentations/2025/fips-206-fn-dsa-falcon)
- <a id="bib-rivestshamiradleman1978"></a>Rivest, R. L., Shamir, A., &amp; Adleman, L. (1978). A method for obtaining digital signatures and public-key cryptosystems. *Communications of the ACM*, *21*(2), 120–126. [https://doi.org/10.1145/359340.359342](https://doi.org/10.1145/359340.359342)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-sqisignr3"></a>The SQIsign Team. (2026). *SQIsign: Algorithm Specifications and Supporting Documentation (Version 3.0)*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://sqisign.org/spec/sqisign-20260901.pdf](https://sqisign.org/spec/sqisign-20260901.pdf)
- <a id="bib-bip340"></a>Wuille, P., Nick, J., &amp; Ruffing, T. (2020). *BIP-340: Schnorr Signatures for secp256k1*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki)
- <a id="bib-bip341"></a>Wuille, P., Nick, J., &amp; Towns, A. (2020). *BIP-341: Taproot: SegWit version 1 spending rules*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki)

---

**← 上一页：** [第 5 章：KEM、密钥协商与公钥加密](ch05-kem-vs-key-agreement-vs-pke) ｜ **下一页：** [第 7 章：面向程序员的格](../part-2-lattices/ch07-lattices-for-programmers) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
