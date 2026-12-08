---
title: Chapter-5-KEM,-Key-Agreement,-and-PKE-Contrasted
parent: Part-1-Foundations
---

# <a id="_top"></a>第 5 章：KEM、密钥协商与公钥加密

[首页](../index) › [第一部分：基础](index) › 第 5 章：KEM、密钥协商与公钥加密

## 本页目录

- [无需预共享秘密的共享密钥](#a-shared-key-without-a-pre-shared-secret)
- [三种接口](#three-interfaces)
- [正确不等于安全](#correct-is-not-secure)
- [把安全性表述为游戏](#security-as-a-game)
- [Fujisaki-Okamoto 变换：从 PKE 组件到 CCA 安全的 KEM](#the-fujisaki-okamoto-transform-from-pke-component-to-cca-secure-kem)
- [另外两个失败及其修复](#two-more-failures-and-their-fixes)
- [后量子部署中的权衡](#tradeoffs-across-post-quantum-deployments)
- [第 5 章到此为止，第 6 章接续](#where-chapter-5-ends-and-chapter-6-picks-up)
- [练习](#exercises)
- [参考文献](#references)

KEM、密钥协商和公钥加密解决三个不同的问题。诸如 Diffie-Hellman 的密钥协商协议让两个不共享秘密的参与方从窃听者可读的消息中导出一个秘密，且双方都为其贡献随机性。公钥加密（PKE）方案让发送方传递一条特定消息，例如发送方自己已经选好的密钥，而只有私钥持有者能读取它。密钥封装机制（KEM）的接口不同。其封装算法接收接收方的公钥，输出一个共享密钥和一个密文。与加密不同，它不接收来自调用者的消息。接收方用私钥从密文中恢复同一密钥。后量子密钥建立正是以这第三种形式标准化的：NIST 直接以 KEM 形式发布了 ML-KEM（National Institute of Standards and Technology, 2025b）。

本章的第二个问题是后两者的安全性来自何处，而正确解密并不是答案。教科书式 RSA 能正确解密每一个密文，但攻击者仅凭公钥就能测试其对明文的猜测。用本章自己的 Diffie-Hellman 构建的随机化方案能抵抗这一测试，却仍会把明文泄露给另一类攻击者。区分这两类攻击者的，是它们能做什么。窃听者只读取密文。主动攻击者还能把自己的密文发送给接收方，并从结果中学到信息，而这样一次查询就能攻破基于 Diffie-Hellman 的方案，而在真实参数规模下，已知的经典窃听攻击无法攻破该方案。

本章把两类攻击者都写成安全定义，然后为第二类构建标准修复，即 Fujisaki-Okamoto 变换。它接收一个能抵抗窃听者的加密方案，通过让接收方检测出任何并非诚实发送方针对其自身明文所会产生的密文，生成一个也能抵抗主动攻击者的 KEM。ML-KEM 正是这样构建的，而第 11 章会构建 ML-KEM。

## <a id="a-shared-key-without-a-pre-shared-secret"></a>无需预共享秘密的共享密钥

经典的动机场景是两方从未谋面，却想要一个全新的对称密钥，比如用于会话余下部分的 256 位密钥。Alice 和 Bob 可以通过认证信道看到彼此的公开值，但不共享任何先前的秘密。Diffie 和 Hellman 1976 年的论文给出了该问题最早的已发表解决方案（Diffie &amp; Hellman, 1976）。固定一个素数 $p$ 和乘法群 $(\mathbb{Z}/p\mathbb{Z})^\times$ 的生成元 $g$。Alice 选取随机指数 $a$ 并发送 $A = g^a \bmod p$。Bob 选取随机指数 $b$ 并发送 $B = g^b \bmod p$。每一方随后从对方的公开值计算共享值：

$$
K_A = B^a \bmod p, \qquad K_B = A^b \bmod p.
$$

代入 $A = g^a$ 和 $B = g^b$ 得 $K_A = g^{ab} = K_B$，因此双方导出群中的同一元素。整个交换在一个玩具素数上只需几行 Python：

```python
# Toy Diffie-Hellman in (Z/pZ)^* with p = 23 and g = 5.
# g is a primitive root mod 23, so ord(g) = phi(23) = 22.
p = 23
g = 5


# Alice picks a secret exponent and publishes A.
a = 6
A = pow(g, a, p)


# Bob picks a secret exponent and publishes B.
b = 15
B = pow(g, b, p)


# Each party computes the shared value from the other's public value.
alice_shared = pow(B, a, p)
bob_shared = pow(A, b, p)
print(A, B)
print(alice_shared == bob_shared, alice_shared)
# ==> 8 19
# ==> True 2
```

本章打印输出的每个 Python 代码块，在配套仓库中也是 `chapter-code/ch05/` 下的一个独立文件，每块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了如何克隆仓库以及它们运行的环境。

共享值 $2$ 还不是可用的 AES 密钥，因为群元素不是均匀的字节串，所以真实部署会把它输入密钥派生函数（例如使用 SHA-256 的 HKDF-Extract-then-Expand）来生成对称密钥。

现在换个问题。假设 Alice 已经有一个自己选定的 256 位密钥 $K$，想把它发送给 Bob。Diffie-Hellman 做不到这一点。Alice 没有办法强制共享输出等于她选定的特定 $K$。公钥加密可以。Alice 用 Bob 的公钥加密 $K$ 并发送密文。但如果 Alice 只是想让 Bob 最终得到某个 Alice 也知道的全新随机密钥，公钥加密就大材小用了。Alice 不需要选择 $K$；她只需要某个 Bob 能恢复的随机 $K$。这就是 KEM 问题，也是本章其余部分所展开的原语。

## <a id="three-interfaces"></a>三种接口

两方密钥协商协议是一对交互式算法 $(A, B)$。Alice 运行 $A$，Bob 运行 $B$。每一方发送一条或多条公开消息，最终双方输出某个固定比特长度 $\ell_K$ 的共享秘密 $K$。对于 Diffie-Hellman，两条消息是 $A = g^a$ 和 $B = g^b$，双方输出 $K = \mathrm{KDF}(g^{ab})$，其中 $\mathrm{KDF}$ 是密钥派生函数。安全性是针对一个能读取两条公开消息但不能主动干扰的对手来陈述的。没有认证信道时，该方案容易受到中间人攻击，后面的一节会讲到。

> **注意 — 共享秘密长度不等于安全级别**
>
> 符号 $\lambda$ 表示以比特计的目标经典安全级别，附录 B 概述了它在后续各部分中的范围。共享秘密长度 $\ell_K$ 在设计时与 $\lambda$ 匹配，但它是一个独立的量。ML-KEM 在每个参数集都输出 256 位共享秘密，包括面向更低 NIST 安全类别的 ML-KEM-512，因此仅凭 $\ell_K$ 并不能确定 $\lambda$。

这个故事的后量子版本并不直接替换 Diffie-Hellman 的数学。Shor 算法攻破 $(\mathbb{Z}/p\mathbb{Z})^\times$ 和椭圆曲线上的离散对数（Shor, 1994），因此所有适用于量子前 Diffie-Hellman 的群都失效了。已部署的后量子密码学用 KEM 取代经典 Diffie-Hellman，而不是另一种交互式密钥协商协议，尽管早期的格提案（NewHope、Frodo）确实从交互式框架出发。

公钥加密方案是一个三元组 $(\text{Gen}, \text{Enc}, \text{Dec})$。`Gen()` 采样一个密钥对。`Enc(pk, m)` 产生密文 $c$。`Dec(sk, c)` 返回明文 $m$ 或一个拒绝符号。正确性要求：解密对 $m$ 的诚实加密所得的结果返回 $m$，除非以很小的概率。第 4 章的教科书式 RSA 就是确定性函数 $m \mapsto m^e \bmod n$。

KEM 是一个三元组 $(\text{Gen}, \text{Encap}, \text{Decap})$。`Gen()` 采样一个密钥对 $(\text{pk}, \text{sk})$。`Encap(pk)` 使用全新随机性产生密文 $c$ 和共享密钥 $K \in \\{0, 1\\}^{\ell_K}$，并返回对 $(c, K)$。密文 $c$ 在网络上传输，双方把 $K$ 用作共享对称密钥。`Decap(sk, c)` 返回 $K$。对于它拒绝的密文返回什么，各方案不同，下面的 Fujisaki-Okamoto 一节会讨论。KEM 与 PKE 的概念区分正是这一点：`Encap` 的调用者不提供任何密钥，封装例程从全新随机性导出 $K$。在 PKE 中，发送方选择明文。Boneh 和 Shoup 给出了抽象的 KEM/DEM 分解及其安全游戏（Boneh &amp; Shoup, 2023）。

![KEM/DEM 流程](../figures/ch05-fig1.svg)

*图 5.1。KEM/DEM 流程。KEM 负责密钥建立：Alice 一侧的 `encap(pk)` 产生 `(ct, K)`，Bob 的 `decap(sk, ct)` 恢复同一个 `K`。NIST SP 800-227 指出，KEM 依其构造可被视为密钥传输或密钥协商，并把 ML-KEM 归入密钥协商的解读，因此“建立”是对整体图景更稳妥的说法（National Institute of Standards and Technology, 2025b）。DEM 使用 `K` 处理消息机密性。在直接的 KEM/DEM 构造中，DEM 是诸如 AES-GCM 或 ChaCha20-Poly1305 的带关联数据的认证加密（AEAD）构造，因此被篡改的对称密文无法通过完整性检查。在 TLS 1.3 等协议中没有独立的 DEM：`K` 输入密钥调度以派生 AEAD 流量密钥，而拒绝篡改的是 AEAD，而不是调度。*

KEM 正确性要求合法解封装几乎总是返回封装所生成的同一密钥。若

$$
\Pr_{\substack{(\text{pk},\, \text{sk}) \,\gets\, \text{Gen} \\ (c,\, K) \,\gets\, \text{Encap}(\text{pk})}}\bigl[\, \text{Decap}(\text{sk}, c) \neq K \,\bigr] \;\leq\; \varepsilon,
$$

则称该 KEM 是 $\varepsilon$-正确的，其中 $\varepsilon$ 是安全参数的可忽略函数。注意该概率覆盖哪些随机性：密钥生成以及封装。这比逐密钥保证更弱，而且是有意为之：公布的平均值并不蕴含对每个生成密钥对的界，因此对*每一个*诚实生成的密钥对量化会声称超出下文数字所能支持的范围。对于 ML-KEM 这类基于格的 KEM，误差 $\varepsilon$ 并非恰好为零，因为底层 LWE 解密可能在稀有噪声样本上失败。FIPS 203 报告的解封装失败估计约为：ML-KEM-512 为 $2^{-138.8}$，ML-KEM-768 为 $2^{-164.8}$，ML-KEM-1024 为 $2^{-174.8}$（National Institute of Standards and Technology, 2024）。第 11 章展开这些比率所出自的中心二项噪声预算，并直接采用同一 FIPS 203 分析中的精确数字，而不是重新推导它们。

## <a id="correct-is-not-secure"></a>正确不等于安全

教科书式 RSA 可以被包装成一个玩具 KEM。封装在 $[1, n - 1]$ 中采样随机 $K$，并令密文为 $c = K^e \bmod n$。解封装为 $K = c^d \bmod n$，与教科书式 RSA 解密是同一计算。下面的代码片段在第 4 章的 64 位模数上构建这个玩具 KEM，并验证一次往返：

```python
# Toy RSA-KEM built on the 64-bit textbook RSA from Chapter 4.
# Encap samples a random K in [1, n - 1] and encrypts it as K^e mod n.
# Decap runs raw RSA decryption to recover the same K.
# Demo only: random.Random is deterministic and NOT cryptographically secure.
# Real encapsulation uses secrets.SystemRandom and feeds the output through
# a KDF to produce a fixed-length symmetric key.
import random


p = 3184935163
q = 3199286161
n = p * q
e = 65537
d = pow(e, -1, (p - 1) * (q - 1))
public_key = (n, e)
private_key = (n, d)


def encap(pk, rng):
    mod, exp = pk
    K = rng.randint(1, mod - 1)
    c = pow(K, exp, mod)
    return (c, K)


def decap(sk, c):
    mod, dec_exp = sk
    return pow(c, dec_exp, mod)


rng = random.Random(7)  # fixed seed for reproducibility
c, K_alice = encap(public_key, rng)
K_bob = decap(private_key, c)
print(K_alice == K_bob)
print(0 < K_bob < n)
# ==> True
# ==> True
```

往返表明这个玩具是正确的：解封装恢复了封装所选的密钥。但它并不安全，攻破它只需要公钥。KEM 必须妥善回答的是一个真或随机的问题：给定密文 $c$ 和密钥 $K'$，外部观察者能否判断 $K'$ 是 $c$ 中的密钥还是一个无关的随机密钥？对这个玩具，它可以。它计算 $K'^e \bmod n$ 并与 $c$ 比较。当 $K'$ 是被封装的密钥时两者相符，而无关的随机密钥以约 $1/n$ 的概率相符。正确性只约束诚实方计算什么，对攻击者能学到什么只字未提。

这个玩具还会在一次解封装查询中泄露密钥。教科书式 RSA 是可延展的：对不同的密文 $c \cdot r^e \bmod n$ 解封装会返回 $rK \bmod n$，再乘以 $r^{-1} \bmod n$ 即可恢复 $K$。练习 7 会演练该攻击，包括选择 $r$ 时所需的谨慎，但上面的比较根本不需要任何查询。

ElGamal 加密是用 Diffie-Hellman 发送消息。Bob 的公钥是一个 Diffie-Hellman 份额 $h = g^x$。要加密群元素 $m$，Alice 生成新份额 $g^r$，并用共享值 $h^r$ 乘以 $m$，Bob 可以把该共享值重算为 $(g^r)^x$ 并除掉。下面的玩具在模 $p = 2063$ 的平方子群中运算，该子群的阶 $q = 1031$ 为素数。它的消息必须是平方数，因此 $9 = 3^2$ 符合条件。这么小的群没有安全性，因为笔记本电脑瞬间就能在其中计算离散对数。它只演示机制。

```python
# Toy ElGamal: Diffie-Hellman used to encrypt.
# p = 2063 = 2 * 1031 + 1, and g = 4 generates the subgroup of squares,
# which has prime order q = 1031. Messages are squares mod p, so 9 qualifies.
import random


p, q, g = 2063, 1031, 4
rng = random.Random(5)  # fixed seed for a reproducible page; keys come from secrets


x = rng.randrange(1, q)  # Bob's private key
h = pow(g, x, p)         # Bob's public key, a Diffie-Hellman share


def enc(h, m, r):
    # Alice's fresh share g^r, and m masked by the shared value h^r.
    return (pow(g, r, p), m * pow(h, r, p) % p)


def dec(x, c):
    c1, c2 = c
    shared = pow(c1, x, p)              # Bob recomputes h^r as c1^x
    return c2 * pow(shared, -1, p) % p


m = 9
c_first = enc(h, m, rng.randrange(1, q))
c_second = enc(h, m, rng.randrange(1, q))
print(c_first, c_second, dec(x, c_first) == dec(x, c_second) == m)


# The attacker holds a ciphertext c it cannot read, and can get any OTHER
# ciphertext decrypted. It multiplies the hidden message by 4 and asks.
c = enc(h, m, rng.randrange(1, q))
c_mauled = (c[0], c[1] * 4 % p)
reply = dec(x, c_mauled)                # one decryption of a different ciphertext
print(c_mauled != c, reply * pow(4, -1, p) % p == m)
# ==> (1664, 1910) (1803, 412) True
# ==> True True
```

第一行展示了教科书式 RSA 缺少什么。同一消息加密成两个不同的密文，因为每次加密都抽取新的 $r$，因此攻破教科书式 RSA 的测试——加密猜测并比较——在这里失效。击败一个测试并不能使方案安全。对于经典窃听者，ElGamal 的安全性依赖一个假设。在判定性 Diffie-Hellman（DDH）假设成立的群中，一个高效窃听者选定两条消息并看到其中一条的加密后，无法以明显优于猜测的方式判断是哪一条（Boneh &amp; Shoup, 2023 练习 11.5(a)）。Shor 算法在量子计算机上通过计算离散对数攻破该方案（第 4 章），本章没有任何内容改变这一点。

第二行展示了 ElGamal 仍然缺少什么。攻击者持有无法读取的密文 $c$。它不被允许解密 $c$ 本身，但 $(c_1, 4c_2)$ 是另一个密文，其解密结果是 $4m$。除以 4 即可恢复 $m$。

该攻击需要三样东西：Bob 的公钥、一个它想读取的密文，以及对另一个密文的一次解密。它从未触及私钥或离散对数。真实接收方泄露的信息少于一次解密，却仍被攻破。1998 年，Bleichenbacher 表明，只要能对自行选择的密文了解到一个比特——接收方是否认为填充有效——任何人都可以解密 RSA 加密的 SSL 3.0 密钥交换消息（Bleichenbacher, 1998）。他在自己实现的预言机上进行的实验需要 30 万到 200 万次查询。当时检查的三台 SSL 服务器中，有两台通过错误告警泄露了该比特。下一节把这些能力写成游戏。

## <a id="security-as-a-game"></a>把安全性表述为游戏

每个游戏在挑战者和攻击者之间进行。挑战者生成密钥对 $(\text{pk}, \text{sk})$ 并抛掷一个均匀比特 $b$，攻击者最终输出猜测 $b'$。两种攻击模型为游戏命名：选择明文攻击下的不可区分性（IND-CPA）和自适应选择密文攻击下的不可区分性（IND-CCA2），其中自适应意味着攻击者的查询可以在看到挑战之后继续。

| 游戏 | 攻击者获得什么 | 它必须做什么 |
| --- | --- | --- |
| IND-CPA, PKE | 公钥，以及对其选定的两条等长消息 $m_0, m_1$ 的 $c^{\ast} = \mathrm{Enc}(\mathrm{pk}, m_b)$ | 猜测 $b$ |
| IND-CCA2, PKE | 同上，外加在挑战前后对除 $c^{\ast}$ 以外任何密文的解密 | 猜测 $b$ |
| IND-CPA, KEM | 公钥、$c^{\ast}$，以及一个密钥 $K_b$，它是 $c^{\ast}$ 中封装的密钥（$b = 0$）或全新的均匀密钥（$b = 1$） | 猜测 $b$ |
| IND-CCA2, KEM | 同上，外加对除 $c^{\ast}$ 以外任何密文的解封装 | 猜测 $b$ |

窃听者的游戏被称为选择明文攻击，因为公钥已经让攻击者可以加密任何它选择的内容，所以它不需要预言机。解密预言机代表一个可以被诱导处理攻击者所提供密文的接收方：“主动对手可能能够说服诚实用户解封装对手所选的一些密文”（National Institute of Standards and Technology, 2025b, sec. 2.3）。预言机返回整个解密结果，因此能经受它的方案也能经受接收方从解密输出和公开信息计算出的任何答案，例如报告 $\perp$ 的错误消息。秘密中间值的泄露（例如通过时序）不在游戏范围内，下面 FIPS 203 的那段会回到这一点。

游戏唯一排除的查询是 $c^{\ast}$，因为回答它会让攻击者通过请求 $c^{\ast}$ 并比较而战胜所有方案（National Institute of Standards and Technology, 2025b, sec. 2.3）。其他任何密文都可以提交，包括由 $c^{\ast}$ 导出的密文，ElGamal 攻击提交的正是这种。方案对此类查询的回答可以是拒绝。真实接收方不维护禁止密文列表：排除只是为了避免游戏把一次平凡胜利计入。

两个 KEM 游戏不选择消息。攻击者得到 $c^{\ast}$ 以及一个密钥，它要么是 $c^{\ast}$ 内的密钥，要么是全新的随机密钥，必须说明是哪一种。对 KEM 的攻击就是对密钥的攻击。

在 PKE 的 IND-CCA2 游戏中，攻击者的优势为

$$
\mathrm{Adv}^{\text{IND-CCA2}}(\mathcal{A}) = \bigl| \Pr[b' = b] - 1/2 \bigr|.
$$

若每个多项式时间对手的优势在安全参数下可忽略，则公钥加密方案是 IND-CCA2 安全的（Boneh &amp; Shoup, 2023）。其他三行以同样方式定义各自的优势和概念。[前置知识页面](../prerequisites#before-chapter-2)说明了什么使安全参数的函数可忽略。

用游戏重述，上述攻击都是攻击者的胜利。对教科书式 RSA，它无需查询就赢得 PKE 的 IND-CPA 游戏：加密 $m_0$ 并与 $c^{\ast}$ 比较。无需查询的胜利也是 IND-CCA2 胜利，因为该游戏只是增加了一个攻击者不必使用的预言机。对玩具 RSA-KEM，它无需查询就赢得 KEM 游戏：计算 $K_b^e \bmod n$ 并与 $c^{\ast}$ 比较。玩具 ElGamal 是 PKE，加密并比较的测试对它失效，而一次解密查询就赢得 IND-CCA2 游戏。能经受第一种攻击模型却在第二种中失败的方案，正是密码学家说 IND-CPA 安全性弱于 IND-CCA2 安全性时的意思：弱在攻击者被允许做什么。密钥长度与此无关，ElGamal 攻击在任何规模下都有效。

## <a id="the-fujisaki-okamoto-transform-from-pke-component-to-cca-secure-kem"></a>Fujisaki-Okamoto 变换：从 PKE 组件到 CCA 安全的 KEM

Bob 无法通过检查 $(c_1, 4c_2)$ 的明文来发现它。每个群元素都是合法的 ElGamal 消息，因此 $4m$ 看起来和 $m$ 一样合法。他可以通过检查该密文是否是诚实发送方针对该明文所会产生的密文来发现它，但他无法重算该密文，因为发送方的 $r$ 从未到达他那里。Fujisaki-Okamoto 变换通过从消息导出随机性来消除这一障碍，$r = G(m)$，其中 $G$ 是哈希函数。此时密文是其明文和公钥的固定函数，因此 Bob 可以解密、重新加密并比较。

该变换还把消息哈希进共享密钥，因此相关的消息会产生无关的密钥。从 $m$ 导出 $r$ 使加密成为确定性，这会让攻击者能够测试对选定消息的猜测。在 KEM 中，消息是取自一个在真实参数下大到无法搜索的集合的全新随机值，因此猜测它是不可行的，这也是现代变换输出 KEM 的原因之一。

下面的玩具把该模式应用到上面的 ElGamal 上。封装抽取随机群元素 $m$，用随机性 $G(m)$ 加密它，并输出密钥 $H(m, c)$。解封装解密、用 $G(m')$ 重新加密并比较。不匹配时它不报告失败。它返回 $H(z, c)$，由 Bob 像抽取消息一样抽取并存放在私钥旁的秘密群元素 $z$ 计算，因此调用者无论如何都会收到一个密钥形状的值。

```python
# The same toy ElGamal, put through the Fujisaki-Okamoto pattern.
import hashlib
import random


p, q, g = 2063, 1031, 4
rng = random.Random(5)  # fixed seed for a reproducible page; keys come from secrets


x = rng.randrange(1, q)  # Bob's private key
h = pow(g, x, p)         # Bob's public key
z = pow(g, rng.randrange(q), p)  # Bob's rejection seed, a secret group element


def enc(h, m, r):
    return (pow(g, r, p), m * pow(h, r, p) % p)


def dec(x, c):
    c1, c2 = c
    return c2 * pow(pow(c1, x, p), -1, p) % p


def hash_to_int(tag, *parts):
    data = tag.encode() + b"|" + b"|".join(str(v).encode() for v in parts)
    return int.from_bytes(hashlib.sha256(data).digest(), "big")


def G(m):          # coins derived from the message
    return hash_to_int("G", m) % q


def H(*parts):     # the shared key, truncated to 32 bits for the page
    return hash_to_int("H", *parts) % 2**32


def encap(h):
    m = pow(g, rng.randrange(q), p)     # a random message, never sent in clear
    c = enc(h, m, G(m))                 # coins come from G(m), not from rng
    return c, H(m, c)


# No input checks: decap expects two subgroup elements, and c1 = 0 raises.
def decap(x, z, h, c):
    m_prime = dec(x, c)
    if enc(h, m_prime, G(m_prime)) == c:   # re-encrypt and compare
        return H(m_prime, c)
    return H(z, c)                          # implicit rejection


c, K = encap(h)
print(decap(x, z, h, c) == K)


# The mauling from before. Decryption gives 4m, but the coins G(4m) do not
# reproduce the first component, so the comparison fails.
c_mauled = (c[0], c[1] * 4 % p)
m_prime = dec(x, c_mauled)
print(enc(h, m_prime, G(m_prime)) == c_mauled)


# What the attacker receives: a value fixed by (z, c_mauled), not by K.
k1 = decap(x, z, h, c_mauled)
k2 = decap(x, z, h, c_mauled)
k3 = decap(x, z, h, (c[0], c[1] * 9 % p))
print(k1 == k2, k1 != K, k1 != k3)
# ==> True
# ==> False
# ==> True True True
```

第一行是诚实往返。第二行是检查拒绝被篡改的密文：它解密为 $4m$，而用随机性 $G(4m)$ 重新加密 $4m$ 会得到不同的第一分量，因为 $G(4m)$ 与 $G(m)$ 不同。该检查测试一致性，而不是发送方是否知道 $m$。当且仅当密文是其自身解密在导出随机性下的加密时，它才通过，因此一个两个指数恰好相符的被篡改密文也会通过。下面的定理对攻击者可能提交的一切（包括幸运查询）给出其优势的界。

第三行是攻击者实际收到的内容。对同一密文的每次查询该值都相同，因为它由 $z$ 和密文计算而来，不含任何随机成分。它与挑战密钥无关。由于密文是输入，不同的被拒密文得到的回退值表现得像独立的随机密钥，而不是一个共享常量，而像独立密钥一样它们可能碰撞。单一的固定回退值一旦被看到就会被识别。

这个玩具展示了机制，却不证明任何安全性。它的消息集有 1031 个元素，因此攻击者可以直接猜出 $m$，这就是下面定理中的 $q_{\mathrm{RO}}/|\mathcal{M}|$ 项。如果 $G$ 是理想随机函数，给定的被篡改密文会以 $1/1031$ 的概率通过检查，即 $G(4m)$ 等于 $G(m)$ 的机会。这里的 1031 计的是 $G$ 可输出的 $q$ 个值，而不是消息数，尽管在 ElGamal 中这两个数字相等。ML-KEM 的消息是 256 位字符串。

通过的密文是某个消息在 Bob 公钥下的诚实加密。任何持有该公钥的人都能通过运行封装生成一个，因此通过并不能说明是谁发送的。该变换不需要攻击者制造的每个密文都失败。它需要每个被接受的密文都产生一个源自该密文自身明文的密钥，从而使攻击者对挑战密钥一无所知。认证发送者是另一项工作，第 6 章把它交给签名。

Hofheinz、Hövelmanns 和 Kiltz（HHK）把该模式作为一族变体之一进行分析（Hofheinz et al., 2017, sec. 3）。在他们的记号中，玩具的模式是 $\mathrm{FO}^{\not\perp}$，采用隐式拒绝，而显式拒绝变体 $\mathrm{FO}^{\perp}$ 在检查失败时返回一个可区分的符号 $\perp$。

本章针对隐式拒绝变体陈述定理，因为 ML-KEM 依赖的正是这种形式，但不给出证明。

**定理（$\mathrm{FO}^{\not\perp}$，非形式化）。** 设 $\Pi = (\mathrm{Gen}, \mathrm{Enc}, \mathrm{Dec})$ 是一个消息空间为 $\mathcal{M}$ 的公钥加密方案。假设 $\Pi$ 是 IND-CPA 安全的且 $\delta$-正确的，其中 $\delta$ 界定了对密钥生成取期望的*最坏情况消息*解密失败概率，因此方案不能凭对 $m$ 的平均值就被称为 $\delta$-正确。设 $G$ 和 $H$ 是两个建模为随机预言机的哈希函数。如下定义 KEM $\mathrm{FO}^{\not\perp}(\Pi)$。密钥生成运行 $\Pi.\mathrm{Gen}$ 并采样均匀私钥种子 $z \gets \mathcal{M}$，取自该构造所封装的消息空间。封装采样随机 $m \in \mathcal{M}$，计算 $c = \mathrm{Enc}(\mathrm{pk}, m;\, G(m))$（加密随机性由 $G(m)$ 导出），并返回 $(c, K)$，其中 $K = H(m, c)$。解封装把 $c$ 解密为 $m'$，若 $\mathrm{Dec}$ 输出 $\perp$，或重新加密 $\mathrm{Enc}(\mathrm{pk}, m';\, G(m'))$ 与 $c$ 不同，则返回*隐式拒绝*回退值 $\bar{K} = H(z, c)$；否则返回 $K = H(m', c)$。两个失败条件都路由到回退值，省略 $\perp$ 情形会使该变换不可靠。于是 $\mathrm{FO}^{\not\perp}(\Pi)$ 在随机预言机模型中是 IND-CCA2 安全的，且有

$$
\mathrm{Adv}^{\text{IND-CCA2}} \;\leq\; q_{\mathrm{RO}}\, \delta \;+\; \frac{3\, q_{\mathrm{RO}}}{|\mathcal{M}|} \;+\; 3\, \mathrm{Adv}^{\text{IND-CPA}},
$$

其中 $q_{\mathrm{RO}} = q_G + q_H$ 计的是对手的随机预言机查询数（Hofheinz et al., 2017）。

> **注意 — “在随机预言机模型中”是什么意思**
>
> 在随机预言机模型（ROM）中，每个哈希函数被替换为一个理想随机函数，每一方（包括攻击者）都可以查询它。每个新输入得到独立的均匀随机输出，重复的输入再次得到相同输出。该模型中的证明界定了在这些理想函数就位、且满足定理其他假设的情况下，高效攻击者针对方案能取得什么。
>
> ML-KEM 的哈希函数是 SHA3 和 SHAKE 实例，把它们视为理想函数是进一步的启发式步骤：证明本身并不确立使用它们的方案的安全性。Boneh 和 Shoup 解释了该启发式确立了和未确立什么（Boneh &amp; Shoup, 2023, sec. 8.10.2）。量子攻击者还能在输入的叠加态上计算哈希函数，这是经典模型不允许的。因此后量子论证使用量子随机预言机模型（QROM），其中这些变换的证明不同。第 33 章展开两种模型。

关于该界有两点值得注意。$q_{\mathrm{RO}} / |\mathcal{M}|$ 项正是定理需要大消息空间的原因：能猜出 $m$ 的对手直接获胜，因此 $|\mathcal{M}|$ 必须大到使该项可忽略。而 $q_{\mathrm{RO}}\, \delta$ 项正是 $\delta$-正确性必须在消息的最坏情况而非平均意义上成立的原因：选择密文对手会选择把哪些消息推入失败分支。

> **注意 — 种子的定义域与界的紧致性**
>
> 种子的定义域是定理的一部分，而不是细节。猜测项以 $|\mathcal{M}|$ 为分母写出，因为对手的两条捷径——猜测挑战消息和猜测回退种子——随后位于同一空间。若改为从独立的 $\lambda$ 位空间采样 $z$，则种子猜测至多贡献 $q_H / 2^{\lambda}$，因此显示的界对任意 $\mathcal{M}$ 不再原样成立。查询计数属于该项：对手每次哈希查询获得一次尝试，这就是 HHK 把同一事件界定为 $q_H / |\mathcal{M}|$ 而非 $1 / |\mathcal{M}|$ 的原因。对 ML-KEM，这一区别消失了，因为它的消息和种子都是 32 字节字符串。
>
> 优势项带有常数因子 3，且没有 $q_{\mathrm{RO}}$ 因子，因此这条基于 IND-CPA 的路线是*紧致的*。人们称 FO 非紧致时所指的更松的归约，是从单向性而非不可区分性假设出发的归约，而 QROM 中的归约也非紧致。

返回 $H(z, c)$ 而非错误就是隐式拒绝。使它安全的并不是这一点。重新加密检查和哈希才使变换安全，而显式拒绝变体（返回可区分符号 $\perp$）在加密方案满足额外条件时也有随机预言机模型中的证明（Hofheinz et al., 2017）。隐式拒绝改变的是接口。无论如何调用者都会收到一个密钥形状的值，因此基于该 KEM 构建的协议没有可据以分支或泄露的拒绝信号，而 Bleichenbacher 的攻击读取的正是该信号。

ML-KEM 把该模式应用到 FIPS 203 称为 K-PKE 的加密方案上，后者基于 Module-LWE 构建：第 9 章展开该问题，第 11 章构建该方案。与玩具相比有三处细节不同。第一，成功路径的密钥和加密随机性来自同一个哈希，$(K, r) = G(m \,\|\, H(\mathrm{ek}))$，因此密钥依赖于消息和封装密钥，但不依赖于密文。

第二，检查失败时返回 $J(z \,\|\, c)$，即由存储在解封装密钥中的秘密种子 $z$ 和密文计算出的 32 字节。对于给定的密钥和密文，该值每次相同，调用者无论如何都会收到 32 字节，且没有标志。FIPS 203 把比较结果称为“隐式拒绝”标志，将其视为秘密中间数据，并声明“以任何形式将标志值作为输出返回都是不允许的”（National Institute of Standards and Technology, 2024, sec. 6.3）。实现仍必须在计算检查和条件赋值时不通过时序、缓存或其他侧信道泄露秘密拒绝标志。NIST 在 SP 800-227 而非 FIPS 203 中处理这一点：KEM 的密码模块“应设计有适当的侧信道攻击对策”，其中包括常数时间实现（National Institute of Standards and Technology, 2025b, sec. 3.3）。

第三，输入检查是先于上述一切运行的独立步骤。FIPS 203 §7.3 列出三项检查：密文具有该参数集的长度，解封装密钥具有其长度，且解封装密钥中嵌入的封装密钥的哈希与存储在其旁的值相符。ML-KEM.Decaps“不得”在未经检查的输入上运行。FIPS 203 未规定检查失败如何报告，因此调用者那时看到什么由实现选择。密文检查在每次调用时运行。密钥检查则不必，因为 FIPS 203 允许它们已完成的保证来自其他途径（National Institute of Standards and Technology, 2024, sec. 7.3）。输入检查会让任何长度正确的密文通过，无论由谁制造。一旦检查通过，重新加密失败的密文会产生隐式拒绝密钥。

> **注意 — 1999 年的构造及其更正**
>
> 该家族源自 Fujisaki 和 Okamoto 1999 年的一个构造，而它并不是 KEM。它把公钥方案和对称密码组合成混合加密，当非对称部分未通过重新加密检查时，解密会拒绝该密文（Fujisaki &amp; Okamoto, 1999, sec. 3）。其定理 12 声明，当公钥方案是密文分布良好（论文中的 $\gamma$-均匀性）的单向方案且密码是一次性安全时，该混合加密在随机预言机模型中是 IND-CCA2 安全的（Fujisaki &amp; Okamoto, 1999, sec. 5）。作者 2013 年的期刊版本对其作了更正：会议版定理在缺少会议论文未陈述的一个限制（对称密码必须是双射）时不成立，期刊版称该遗漏是“一个明显的缺陷”并给出反例。它证明了恢复双射性后的旧构造，并通过哈希对称密文而非消息来使新构造避开该限制（Fujisaki &amp; Okamoto, 2013, sec. 1.4）。KEM 没有对称部分，因此该更正不涉及它。

## <a id="two-more-failures-and-their-fixes"></a>另外两个失败及其修复

未经认证的教科书式 Diffie-Hellman 会被中间人攻破。面对纯被动窃听者，它站得住：看到 $A = g^a$ 和 $B = g^b$，该对手在计算 Diffie-Hellman（CDH）假设下无法计算 $g^{ab}$。据此断定*派生密钥* $\mathrm{KDF}(g^{ab})$ 对它来说也呈随机，是更强的陈述，需要更强的假设。该假设是哈希 Diffie-Hellman，当密钥派生函数建模为随机预言机时 CDH 蕴含它。DDH 加上合适的提取器是另一条标准路线（Boneh &amp; Shoup, 2023）。

主动对手无需触及任何假设就能击败该交换。Eve 截获两条消息，把 $A_E = g^{a_E}$ 冒充 Alice 的 $A$ 转发给 Bob，把 $B_E = g^{b_E}$ 冒充 Bob 的 $B$ 转发给 Alice。收到 $B_E$ 的 Alice 计算 $B_E^{\,a} = g^{a b_E}$，Eve 把它重算为 $A^{b_E}$。收到 $A_E$ 的 Bob 计算 $A_E^{\,b} = g^{a_E b}$，Eve 把它重算为 $B^{a_E}$。每个诚实方把自己的秘密指数与 Eve 的匹配公开值配对，从不与另一方的值配对，因此 Eve 最终持有两个无关的共享秘密，而 Alice 和 Bob 都相信自己和对方共享着一个。

防御方法是认证协议，可以通过对交换的签名（如 TLS 1.3），也可以通过预共享的长期公钥。第 28 章讲解 TLS 1.3 握手以及后量子密钥建立在其中的位置；第 29 章讲承载认证签名的证书链，针对团队自有的层级结构。

教科书式 RSA 加密有自己的修复。最优非对称加密填充（OAEP）在 RSA 函数看到输入之前先将其随机化（Bellare &amp; Rogaway, 1994），因此被篡改密文的解密结果是一个看似随机的块，几乎从不解析为有效的 OAEP 编码。真正的 RSA-KEM 是另一种构造，不是 OAEP。它用原始 RSA 加密一个随机整数 $z$，很像本章的玩具，并把共享秘密导出为 $\mathrm{KDF}(z)$ 而不是把 $z$ 用作密钥，因此不涉及填充，每个 $z$ 都可接受（Housley &amp; Turner, 2025）。此时测试候选密钥需要 $z$，而从密文恢复 $z$ 意味着反演 RSA，因此攻破玩具的那种比较不再有效。RSAES-OAEP 是用于加密选定消息的独立填充构造（Moriarty et al., 2016）。两者常被混为一谈，但不应该。

> **注意 — OAEP 的字节布局与证明历史**
>
> 令 $k$ 为以字节计的 RSA 模数长度，$h$ 为哈希函数的输出长度。OAEP 接收至多 $k - 2 h - 2$ 字节的消息 $m$ 和一个长度 $h$ 字节的新鲜随机种子 $r$。它构建长度为 $k - h - 1$ 字节的数据块 $\text{DB} = \text{lHash} \,\|\, \text{PS} \,\|\, \mathtt{0x01} \,\|\, m$。这里 $\text{lHash}$ 是可选标签（默认为空）的哈希，$\text{PS}$ 是一段零字节，而 $\mathtt{0x01}$ 字节在解析步骤中把 $\text{PS}$ 与 $m$ 分隔开。一个掩码生成函数 $\mathrm{MGF}$（本身由哈希函数构建）被应用两次，先掩码数据块，再掩码种子：
>
> $$
> \begin{aligned}
> \text{maskedDB} &= \text{DB} \oplus \mathrm{MGF}(r,\, k - h - 1), \\
> \text{maskedSeed} &= r \oplus \mathrm{MGF}(\text{maskedDB},\, h).
> \end{aligned}
> $$
>
> 编码后的消息为 $\mathtt{0x00} \,\|\, \text{maskedSeed} \,\|\, \text{maskedDB}$，共 $k$ 字节，并被送入原始 RSA。前导的 $\mathtt{0x00}$ 字节确保编码消息作为整数解释时位于 $n$ 以下的有效 RSA 消息代表范围内。解密撤销两个掩码，并把数据块解析回 $\text{lHash}$、$\text{PS}$、$\mathtt{0x01}$ 分隔符和 $m$。精确的字节布局在 PKCS #1 v2.2 中标准化（Moriarty et al., 2016）。
>
> OAEP 的证明历史比 1994 年原始论文所示更为微妙。Bellare 和 Rogaway 引入 OAEP，并在随机预言机模型中证明了明文感知风格的结果（Bellare &amp; Rogaway, 1994）。Shoup 后来表明该论证*并不能*为任意陷门单向置换确立 IND-CCA2 安全性（Shoup, 2001）。他提出了一个修改后的构造（OAEP+），可以为其证明通用 IND-CCA2。对于具体的 RSA 实例，Fujisaki、Okamoto、Pointcheval 和 Stern 证明了 RSA-OAEP 在 RSA 假设下于随机预言机模型中是 IND-CCA2 安全的，尽管归约非紧致（Fujisaki et al., 2001）。RFC 8017 引用该证明作为 RSAES-OAEP 的安全性依据（Moriarty et al., 2016）。本章其余部分把 RSA-OAEP 视为给定。

## <a id="tradeoffs-across-post-quantum-deployments"></a>后量子部署中的权衡

这三种原语在部署时不可互换。

| 原语 | 接收方最终得到什么 | 经典示例 | 后量子状态 |
| --- | --- | --- | --- |
| 密钥协商 | 双方都为其贡献随机性的共享秘密 | Diffie-Hellman | 第 9 章中的 Ring-LWE 变体尚未作为独立交互式协议广泛部署 |
| 公钥加密 | 发送方选定的特定消息 | RSA-OAEP | 后量子标准暴露 KEM API 而非直接 PKE API |
| KEM | 封装生成的随机对称密钥 | 上面的玩具 RSA-KEM | ML-KEM（第 11 章）是已定稿的标准；HQC（第 21 章）已入选但尚未发布 |

最后一列有两行需要限定。ML-KEM 和 HQC 等方案确实包含内部类似 PKE 的组件：ML-KEM 的 K-PKE，以及 HQC 内部的准循环基于编码的 PKE。这些组件在暴露给协议之前被包装成 KEM，因此部署从不针对 PKE API 编程。ML-KEM 的标准是 FIPS 203，已发布且为最终版（National Institute of Standards and Technology, 2024）。HQC 于 2025 年 3 月被选中，作为未来标准化的备用 KEM（National Institute of Standards and Technology, 2025a）。截至 2026 年 10 月 19 日尚未发布其标准草案，因此不应将其描述为已定稿的 FIPS 标准。

IETF 工作组正在为 TLS 1.3、SSH 以及用于建立 IPsec 的 Internet Key Exchange Protocol Version 2（IKEv2）定义 ML-KEM 密钥建立，这三份文件在状态和形态上都不同。TLS 那份最先完成：RFC 10024，Standards Track，规定混合 `NamedGroup`。SSH 那份紧随其后，于 2026 年 8 月 31 日发布：RFC 10042，Informational，改为规定混合密钥交换方法（Kampanakis et al., 2026; Kwiatkowski et al., 2026）。IKEv2 的 standards-track 草案最为宽松：它分配 ML-KEM 标识符，允许单独使用 ML-KEM，也允许与其他交换并用，由 RFC 9370 的通用多密钥交换框架承载（Kampanakis, 2026; Tjhai et al., 2023）。

部署跑在了发布之前而非紧随其后：Go 1.24 在 TLS 文档仍是草案时就于 `crypto/tls` 中默认启用 X25519MLKEM768（The Go Authors, 2025; Valsorda, 2024）。第 27 章和第 28 章详细讲解 TLS 1.3 的代码点和推广状态；两者都不涵盖 SSH 或 IKEv2，它们的文件在此引用，但本版不再展开。

后量子标准化工作的重心在 KEM，而不在 PKE 或交互式密钥协商。原因是每个曾经需要密钥协商或 PKE 原语的实用协议（TLS、SSH、IPsec、混合公钥加密栈）都可以改接为使用 KEM 并在其上叠加对称密码。一旦接收方的封装密钥可用，KEM 也能干净地适配混合加密和单程密钥传输。在 TLS、SSH 或 IKEv2 等交互式协议中，它们被组合进现有握手，而不是完全消除交互。因此“KEM 更便宜”是一个依赖语境的论断，并非普遍成立：例如 ML-KEM 的密文比 X25519 密钥份额更大。ML-KEM 是 NIST 标准化的首个后量子 KEM。其安全性依赖于第 9 章展开的 Module-LWE 假设以及上面的 Fujisaki-Okamoto 变换（Hofheinz et al., 2017; National Institute of Standards and Technology, 2024）。

## <a id="where-chapter-5-ends-and-chapter-6-picks-up"></a>第 5 章到此为止，第 6 章接续

本章区分了三种机密性原语，并为每一种背后放置了安全定义。公钥加密传递发送方选定的消息；密钥协商传递双方都为其贡献随机性的秘密；KEM 传递封装生成的随机密钥，而非发送方提供的密钥。IND-CCA2 是第一种和第三种的标准，本章展示了两种未达到它的方式。教科书式 RSA 败于一次乘以 $r^e$，而通过朴素包装一个仅 IND-CPA 安全的 PKE 所构建的 KEM 也不应被假定能跨过该标准。Fujisaki-Okamoto 变换正是填补该缺口的方法，第 11 章把它实例化到基于 Module-LWE 的 K-PKE 上以获得 ML-KEM。

教科书式 Diffie-Hellman 因不同原因失败，而这个原因正是通向第 6 章的接缝。攻破它的不是攻破玩具 KEM 的密文篡改攻击；而是缺乏认证。上面的中间人攻击没有攻破任何计算假设，它用 Eve 自己的公开值替换了 Alice 和 Bob 的值。认证是签名的职责，而签名有自己的安全定义和自己的教科书式失败。第 6 章把该定义陈述为 EUF-CMA 游戏，并利用本章用来篡改密文的同一乘法结构来伪造教科书式 RSA 签名。它还兑现了第 4 章的练习 4，从两条复用了 nonce 的签名中恢复 ECDSA 私钥。

两个游戏共享同一骨架。两者中，挑战者持有私钥，攻击者得到公钥以及一个可对任意选择输入运行私钥操作的预言机。两者都以不同方式排除平凡胜利：本章的游戏排除一次解封装查询 $c^{\ast}$，而第 6 章的游戏回答每次签名查询，且只有在其消息从未被提交签名时才把伪造计入。变化的是目标。本章的攻击者试图学到隐藏的东西，而第 6 章的攻击者试图产生新东西：对签名者从未被要求签名的消息的有效签名。

## <a id="exercises"></a>练习

1. **正确性不等于安全性。** 玩具 RSA-KEM 能正确解封装每个密文。在 KEM 游戏中，你收到公钥 $(n, e)$、密文 $c^{\ast}$ 和一个密钥 $K_b$，后者要么是被封装的密钥，要么是全新的随机密钥。在不请求任何解封装的情况下获胜。然后说明这对正确性和安全性意味着什么，并指出真正的 RSA-KEM 所做的、阻止你攻击的那个改变。
2. **预言机代表什么。** 在 IND-CCA2 游戏中，攻击者可以解封装除 $c^{\ast}$ 外的任何密文。(a) 说出该预言机所代表的真实接收方的两种行为。(b) 为什么游戏必须排除 $c^{\ast}$ 本身？(c) 为什么由 $c^{\ast}$ 导出的密文仍是一个公平的问题，这是对的？
3. **“更弱”是什么意思。** 攻击者针对教科书式 RSA 加密赢得 IND-CPA 游戏。同一攻击对玩具 ElGamal 失效，而一次解密查询就赢得针对它的 IND-CCA2 游戏。(a) 给出针对教科书式 RSA 的 IND-CPA 攻击，并说明它为何对 ElGamal 失效。(b) 给出针对 ElGamal 的 IND-CCA2 攻击。(c) 说明 IND-CPA 在什么意义上弱于 IND-CCA2，以及为什么更长的密钥不会把 IND-CPA 方案变成 IND-CCA2 方案。
4. **可复现随机性与回退值。** 修改 Fujisaki-Okamoto 一节的玩具，使检查失败时返回 `rng.getrandbits(32)` 而非 `H(z, c)`。运行之前，预测它的三行打印输出。然后回答两个问题。(a) 为什么加密随机性必须从消息导出，重新加密检查才有意义？(b) 为什么回退值由秘密 $z$ 和 $c$ 计算，而不是固定的哑密钥或每次调用时的全新随机字节？
5. **标准的接口，以及两个需要质疑的论断。** FIPS 203 要求 ML-KEM 密文长度为 $32(d_u k + d_v)$ 字节（National Institute of Standards and Technology, 2024, sec. 7.3），而 ML-KEM-768 有 $k = 3$、$d_u = 10$ 和 $d_v = 4$（National Institute of Standards and Technology, 2024 表 2）。一次 ML-KEM-768 解封装收到两个输入：一个 1,087 字节的密文，以及一个攻击者随机生成的 1,088 字节字符串。(a) FIPS 203 在每种情况下要求什么，调用者看到什么？(b) 一位同事说：“解封装返回了密钥，所以密文来自我们的伙伴，而且由于隐式拒绝，ML-KEM 是 CCA 安全的。”纠正这两半。(c) 说出部署与本章定理成立所处模型之间的一处差异。
6. **在更大的素数上运行玩具 DH。** 把 $p = 23$ 替换为素数 $p = 2{,}063$，保持 $g = 5$。选取你自己的秘密指数 $a$ 和 $b$，运行同样的基于 `pow` 的交换，并确认 `alice_shared == bob_shared`。另外计算 `pow(5, 1031, 2063)` 并报告结果是否为 $1$。$p$ 需要多大，离散对数在经典计算机上才变得困难？请依据 Logjam 分析（Adrian et al., 2015）和 NIST 的密钥管理指南（Barker, 2020）回答。
7. **对玩具 RSA-KEM 做往返与篡改。** 取上面的玩具 RSA-KEM 代码片段，运行 `encap` 和 `decap`，并确认往返。然后尝试篡改攻击。取 $r = 2$，计算 $c' = (c \cdot \mathrm{pow}(r, e, n)) \bmod n$，并运行 `decap(private_key, c_prime)`。检查结果是 $(r \cdot K) \bmod n$，然后把 $K$ 恢复为 $(\mathrm{decap\_output} \cdot \mathrm{pow}(r, -1, n)) \bmod n$。

   现在说明为什么“任意可逆的 $r \neq 1$”还不够。在 CCA 游戏中挑战密文被排除在预言机之外，因此攻击需要 $c' \neq c$，而可逆性并不保证这一点。取 $K = p$，按中国剩余定理选取满足 $r \equiv 2 \pmod p$ 且 $r \equiv 1 \pmod q$ 的 $r$。验证该 $r$ 可逆且不是 $1 \bmod n$，然后验证 $c' = c$ 恰好成立，因此该查询被禁止。接着说明 $r = 2$ 对*每个* $K$ 都能避开这一点，并且对每个有效的双素数 RSA 密钥而不仅是这一个成立。你的论证所需的性质，是 $e$ 在模 $(p-1)(q-1)$ 下可逆所强制的关于 $\gcd(e, p-1)$ 和 $\gcd(e, q-1)$ 的什么结论。
   
   最后，两个简短回答。说明在 PKE 游戏中同一攻击需要什么额外限制，那里由对手选择挑战明文而非封装采样 $K$。然后用两句话解释为什么该攻击对经过 $\mathrm{FO}^{\not\perp}$ 变换的 KEM（本章教授的隐式拒绝变换，ML-KEM 以修改形式使用它）失效。
8. **证明玩具 KEM 的正确性，并界定非互素比例。** 首先，证明对 `encap` 产生的*每个* `K` 都有 `decap(private_key, c) == K`。干净的论证用中国剩余定理。费马小定理给出 $K^{ed} \equiv K \pmod{p}$ 和 $K^{ed} \equiv K \pmod{q}$，当 $p \mid K$ 或 $q \mid K$ 时这是平凡的，CRT 把这一对提升为 $K^{ed} \equiv K \pmod{pq}$。第 4 章的欧拉定理只覆盖互素情形；CRT 补上了其余剩余类。

   其次，界定非互素比例。对 $[1, n-1]$ 中 $p$ 的倍数集合与 $q$ 的倍数集合使用容斥。证明均匀的 $K$ 与 $n = pq$ 共享一个因子的概率为 $(p + q - 2) / (pq - 1) < 1/p + 1/q$，对代码片段中的 32 位素数而言低于 $2^{-30}$。然后说明该比例*不*支配什么。它不是正确性界，因为第一部分表明 `decap` 在整个范围内都精确。它也不是篡改攻击的失败率：该攻击需要其致盲因子 $r$ 可逆，而不是 $K$，并且它是有意选择 $r$ 的。对于 RSA 模数，你会选哪个 $r$ 使选择平凡地安全？
9. **用你自己的话陈述 $\mathrm{FO}^{\not\perp}$ 定理。** 不要照抄本章，陈述输入、输出、私钥种子 $z$ 的作用、重新加密检查失败时解封装的行为、安全游戏以及关于随机预言机的假设。该练习不是证明定理；而是产生一个足够精确的陈述，使其他人能在（Hofheinz et al., 2017）中查到证明。

这些练习的完整解答和编辑说明见[附录 D，第 5 章](../appendix-d-solutions/ch05)。另有一条用于重建而非阅读的独立轨道：包 `exercises/ch05-kem-primitives` 把本章教授的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch05`，以证明参考实现的套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-adrianetal2015logjam"></a>Adrian, D., Bhargavan, K., Durumeric, Z., Gaudry, P., Green, M., Halderman, J. A., Heninger, N., Springall, D., Thomé, E., Valenta, L., VanderSloot, B., Wustrow, E., Zanella-Béguelin, S., &amp; Zimmermann, P. (2015). Imperfect Forward Secrecy: How Diffie-Hellman Fails in Practice. *Proceedings of the 22nd ACM SIGSAC Conference on Computer and Communications Security (CCS 2015)*, 5–17. [https://doi.org/10.1145/2810103.2813707](https://doi.org/10.1145/2810103.2813707)
- <a id="bib-nist_sp800_57"></a>Barker, E. (2020). *Recommendation for Key Management, Part 1: General Revision 5*. NIST Special Publication 800-57 Part 1 Revision 5. [https://doi.org/10.6028/NIST.SP.800-57pt1r5](https://doi.org/10.6028/NIST.SP.800-57pt1r5)
- <a id="bib-bellarerogaway1994"></a>Bellare, M., &amp; Rogaway, P. (1994). Optimal asymmetric encryption. *Advances in Cryptology – EUROCRYPT 1994*, *950*, 92–111. [https://doi.org/10.1007/BFb0053428](https://doi.org/10.1007/BFb0053428)
- <a id="bib-bleichenbacher1998"></a>Bleichenbacher, D. (1998). Chosen ciphertext attacks against protocols based on the RSA encryption standard PKCS #1. *Advances in Cryptology – CRYPTO ’98*, *1462*, 1–12. [https://doi.org/10.1007/BFb0055716](https://doi.org/10.1007/BFb0055716)
- <a id="bib-bonehshoup2023"></a>Boneh, D., &amp; Shoup, V. (2023). *A Graduate Course in Applied Cryptography* (v0.6). Free online textbook. [https://toc.cryptobook.us/](https://toc.cryptobook.us/)
- <a id="bib-diffiehellman1976"></a>Diffie, W., &amp; Hellman, M. E. (1976). New directions in cryptography. *IEEE Transactions on Information Theory*, *22*(6), 644–654. [https://doi.org/10.1109/TIT.1976.1055638](https://doi.org/10.1109/TIT.1976.1055638)
- <a id="bib-fujisakiokamoto1999"></a>Fujisaki, E., &amp; Okamoto, T. (1999). Secure integration of asymmetric and symmetric encryption schemes. *Advances in Cryptology – CRYPTO 1999*, *1666*, 537–554. [https://doi.org/10.1007/3-540-48405-1\_34](https://doi.org/10.1007/3-540-48405-1_34)
- <a id="bib-fujisakiokamoto2013"></a>Fujisaki, E., &amp; Okamoto, T. (2013). Secure integration of asymmetric and symmetric encryption schemes. *Journal of Cryptology*, *26*(1), 80–101. [https://doi.org/10.1007/s00145-011-9114-1](https://doi.org/10.1007/s00145-011-9114-1)
- <a id="bib-fujisakiokamotopointchevalstern2001"></a>Fujisaki, E., Okamoto, T., Pointcheval, D., &amp; Stern, J. (2001). RSA-OAEP is secure under the RSA assumption. *Advances in Cryptology – CRYPTO 2001*, *2139*, 260–274. [https://doi.org/10.1007/3-540-44647-8\_16](https://doi.org/10.1007/3-540-44647-8_16)
- <a id="bib-hofheinzhovelmannskiltz2017"></a>Hofheinz, D., Hövelmanns, K., &amp; Kiltz, E. (2017). A modular analysis of the Fujisaki-Okamoto transformation. *Theory of Cryptography – TCC 2017, Part I*, *10677*, 341–371. [https://doi.org/10.1007/978-3-319-70500-2\_12](https://doi.org/10.1007/978-3-319-70500-2_12)
- <a id="bib-rfc9690"></a>Housley, R., &amp; Turner, S. (2025). *Use of the RSA-KEM Algorithm in the Cryptographic Message Syntax (CMS)*. IETF RFC 9690. [https://doi.org/10.17487/RFC9690](https://doi.org/10.17487/RFC9690)
- <a id="bib-draftietfipsecmeikev2mlkem"></a>Kampanakis, P. (2026). *Post-quantum Key Exchange with ML-KEM in the Internet Key Exchange Protocol Version 2 (IKEv2)*. IETF Internet-Draft, draft-ietf-ipsecme-ikev2-mlkem-09. [https://datatracker.ietf.org/doc/draft-ietf-ipsecme-ikev2-mlkem/](https://datatracker.ietf.org/doc/draft-ietf-ipsecme-ikev2-mlkem/)
- <a id="bib-rfc10042"></a>Kampanakis, P., Stebila, D., &amp; Hansen, T. (2026). *Post-Quantum/Traditional Hybrid Key Exchange with the Module-Lattice-Based Key-Encapsulation Mechanism for Use in SSH*. RFC 10042, Informational. [https://www.rfc-editor.org/rfc/rfc10042.html](https://www.rfc-editor.org/rfc/rfc10042.html)
- <a id="bib-draftietftlsecdhemlkem"></a>Kwiatkowski, K., Kampanakis, P., Westerbaan, B., &amp; Stebila, D. (2026). *Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms for TLS 1.3*. RFC 10024. [https://doi.org/10.17487/RFC10024](https://doi.org/10.17487/RFC10024)
- <a id="bib-rfc8017"></a>Moriarty, K., Kaliski, B., Jonsson, J., &amp; Rusch, A. (2016). *PKCS #1: RSA Cryptography Specifications Version 2.2*. RFC 8017. [https://doi.org/10.17487/RFC8017](https://doi.org/10.17487/RFC8017)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_hqc_selection_2025"></a>National Institute of Standards and Technology. (2025a). *NIST Selects HQC as Fifth Algorithm for Post-Quantum Encryption*. NIST news release. [https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption](https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption)
- <a id="bib-nist_sp800_227"></a>National Institute of Standards and Technology. (2025b). *Recommendations for Key-Encapsulation Mechanisms*. NIST Special Publication 800-227. [https://doi.org/10.6028/NIST.SP.800-227](https://doi.org/10.6028/NIST.SP.800-227)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-shoup2001oaep"></a>Shoup, V. (2001). OAEP reconsidered. *Advances in Cryptology – CRYPTO 2001*, *2139*, 239–259. [https://doi.org/10.1007/3-540-44647-8\_15](https://doi.org/10.1007/3-540-44647-8_15)
- <a id="bib-go124releasenotes"></a>The Go Authors. (2025). *Go 1.24 Release Notes: crypto/tls*. go.dev/doc/go1.24. [https://go.dev/doc/go1.24](https://go.dev/doc/go1.24)
- <a id="bib-rfc9370"></a>Tjhai, C., Tomlinson, M., Bartlett, G., Fluhrer, S., Van Geest, D., Garcia-Morchon, O., &amp; Smyslov, V. (2023). *Multiple Key Exchanges in the Internet Key Exchange Protocol Version 2 (IKEv2)*. IETF RFC 9370. [https://doi.org/10.17487/RFC9370](https://doi.org/10.17487/RFC9370)
- <a id="bib-go124tlspq"></a>Valsorda, F. (2024). *crypto/tls: add X25519MLKEM768 and use by default; remove x25519Kyber768Draft00*. Go issue 69985. [https://go.dev/issue/69985](https://go.dev/issue/69985)

---

**← 上一页：** [第 4 章：从经典到后量子](ch04-from-classical-to-post-quantum) ｜ **下一页：** [第 6 章：重新审视数字签名](ch06-digital-signatures-reconsidered) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
