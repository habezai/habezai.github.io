---
title: Chapter-4-From-Classical-to-Post-Quantum
parent: Part-1-Foundations
---

# <a id="_top"></a>第 4 章：从经典到后量子

[首页](../index) › [第一部分：基础](index) › 第 4 章：从经典到后量子

## 本页目录

- [一个可以手工分解的玩具 RSA](#a-toy-rsa-we-can-factor-by-hand)
- [所需的代数](#the-algebra-we-need)
- [构建教科书式 RSA](#building-textbook-rsa)
- [在 secp256k1 上构建 ECDSA](#building-ecdsa-on-secp256k1)
- [Shor 算法对其做了什么](#what-shor-does-to-this)
- [与后量子各家族的权衡](#tradeoffs-against-the-post-quantum-families)
- [第 4 章到此为止，第 5 章接续](#where-chapter-4-ends-and-chapter-5-picks-up)
- [练习](#exercises)
- [参考文献](#references)

RSA 的安全性依赖于生成难以恢复其分解的模数。给定分解后，私钥指数只需一次扩展欧几里得调用即可得到。ECDSA 的安全性依赖于椭圆曲线离散对数的困难性。运行 Shor 算法的容错量子计算机能在多项式时间内分解 RSA 模数并求解离散对数（Nielsen &amp; Chuang, 2010 第 5.3 和 5.4 节；Shor, 1994），因此两种方案会一起失效。第 4 章用 Python 从零构建它们，然后完整走一遍经典后处理步骤：一旦周期查找返回一个有用的偶数阶，该步骤便完成一次成功的 RSA 分解尝试。本章的一切都是玩具代码：由两个 32 位素数构造的 RSA 模数、由读者显式提供的 ECDSA nonce、无填充、RSA 签名不做哈希，并且 secp256k1 实现没有任何常数时间或侧信道加固。完整包及其 pytest 测试套件位于 `solutions/ch04-classical-to-pq/`。

## <a id="a-toy-rsa-we-can-factor-by-hand"></a>一个可以手工分解的玩具 RSA

本章最小的有用 RSA 示例使用 32 位素数和一个 64 位模数。完整包从调用者传入的任意伪随机数生成器（PRNG）生成素数，因此固定种子可以复现这两个素数。这里我们把它们硬编码，好让密钥材料直接呈现在页面上：

```python
# In the full package this is classical.rsa.keygen. Called as
# keygen(bits=64, rng=random.Random(42)) it uses Miller-Rabin to
# generate these two distinct 32-bit primes. It returns the pair
# (public_key, private_key), with p and q stored on the private key.
p = 3184935163
q = 3199286161
n = p * q
print(n)
# ==> 10189518990668179243
```

本章打印输出的每个 Python 代码块，在配套仓库中也是 `chapter-code/ch04/` 下的一个独立文件，每块一个文件，但 ECDSA 签名草稿除外，它并非设计为独立运行。[附录 C](../appendices/appendix-c-environment-setup) 介绍了如何克隆仓库以及它们运行的环境。

模数 `n` 宽 64 位。第 1 章引用了 Gidney 和 Ekerå 2021 年对分解 2048 位 RSA 模数的表面码估算：在约 2000 万个含噪量子比特上运行大约 8 小时（Gidney &amp; Ekerå, 2021）。后续工作以更长的运行时间换取了更少的量子比特数：Gidney 2025 年的后续研究将含噪量子比特数降到不足一百万，运行时间不到一周（Gidney, 2025）。应把 2021 年的数字当作参照点，而不是固定阈值。

64 位模数远未达到那条线。笔记本电脑使用标准的整数分解例程（如 Pollard rho）即可瞬间分解它。朴素的试除容易理解，但对于一个因子接近 $\sqrt{n}$ 的 64 位半素数，最坏情况下它仍要扫描数十亿量级的候选除数，是错误的工具。这里使用 64 位的意义不在安全性，而在于每个中间值都能放在页面上。

取公开指数 `e = 65537`，计算欧拉函数 `phi(n) = (p-1)(q-1)`，再对 `e` 关于 `phi(n)` 求逆，得到私钥指数 `d`。下一节解释为何这三步能重建加密映射的逆。

```python
p = 3184935163
q = 3199286161
n = p * q
e = 65537
phi = (p - 1) * (q - 1)
d = pow(e, -1, phi)
print(d)
# ==> 6603433942666100993
```

加密和解密就是原始的 `pow` 运算 `m -> m^e mod n` 和 `c -> c^d mod n`，其中明文 $m$ 是 $[0, n - 1]$ 中的整数。取消息 `m = 0xDEADBEEF`（远小于我们的 64 位模数），往返运算会返回原始消息：

```python
p = 3184935163
q = 3199286161
n = p * q
e = 65537
d = pow(e, -1, (p - 1) * (q - 1))
m = 0xDEADBEEF
c = pow(m, e, n)
back = pow(c, d, n)
print(c)
print(hex(back))
# ==> 2094384833718895087
# ==> 0xdeadbeef
```

以上作为计算就是教科书式 RSA 的全部内容。本章其余部分都是围绕这三行代码的机制：如何选取素数、如何证明往返成立、如何签名和验证，以及量子攻击对模数做了什么。

## <a id="the-algebra-we-need"></a>所需的代数

本章借鉴第 2 章的三项结果：借助 Python 内置 `pow` 的模幂运算、用于模逆的扩展欧几里得算法，以及用于 RSA 正确性的欧拉定理。

欧拉定理指出，如果 `gcd(a, n) = 1`，则

$$
a^{\varphi(n)} \equiv 1 \pmod{n},
$$

其中 $\varphi(n)$ 是欧拉函数，计算 $[1, n]$ 中与 $n$ 互素的整数个数。对于 $n = pq$，其中 $p$ 和 $q$ 为不同素数，有 $\varphi(n) = (p-1)(q-1)$。第 2 章陈述了欧拉定理并引用 Shoup，而非给出证明（Shoup, 2009）。证明只有两行：乘法群 $(\mathbb{Z}/n\mathbb{Z})^{\times}$ 的阶为 $\varphi(n)$，根据拉格朗日定理，由 $a$ 生成的循环子群的阶整除 $\varphi(n)$，因此 $a^{\varphi(n)} = 1$。

RSA 的正确性再用两行即可推出。选取与 $\varphi(n)$ 互素的 $e$，并令 $d = e^{-1} \bmod \varphi(n)$，于是对某个整数 $k \geq 0$ 有 $ed = 1 + k\varphi(n)$。对任意与 $n$ 互素的消息 $m$，

$$
m^{ed} = m^{1 + k\varphi(n)} = m \cdot (m^{\varphi(n)})^{k} \equiv m \cdot 1^{k} = m \pmod{n}.
$$

$\gcd(m, n) > 1$ 的边界情形由中国剩余定理处理。由于 $\varphi(n) = (p - 1)(q - 1)$，指数 $k\varphi(n)$ 是 $p - 1$ 的倍数。这意味着 $m^{ed} = m \cdot (m^{p-1})^{k(q-1)}$。若 $p \nmid m$，费马小定理给出 $m^{p-1} \equiv 1 \pmod{p}$，因此 $m^{ed} \equiv m \pmod{p}$。反之若 $p \mid m$，则两边均为 $0 \pmod{p}$。对 $q$ 施加同样的论证可得 $m^{ed} \equiv m \pmod{q}$，而 CRT 将这两个同余式拼回单一的模 $n$ 同余式（Shoup, 2009）。第 2 章详细阐述了 CRT 和费马小定理。

> **注意 — 标准化 RSA 为何在模 lcm(p-1, q-1) 下求逆**
>
> FIPS 186-5 和 PKCS #1 v2.2 都把求逆条件表述为关于 $\lambda(n) = \mathrm{lcm}(p - 1, q - 1)$ 而非 $\varphi(n)$（Moriarty et al., 2016; National Institute of Standards and Technology, 2023），并且在模 $\lambda(n)$ 下选取最小正代表元可以得到更小的等价私钥指数。本章的教科书式构造使用 $\varphi(n)$，以便与欧拉定理保持对称。

椭圆曲线密码学需要不同的代数。素域 $\mathbb{F}_p$ 上、$p = 2^{256} - 2^{32} - 977$ 的曲线 $y^2 = x^3 + 7$ 称为 `secp256k1`（Certicom Research, 2010）。它的点连同无穷远点一起，在弦-切线构造下构成一个阿贝尔群。要相加两个不同点 $P_1$ 和 $P_2$，作过它们的直线，找到与曲线的第三个交点，并将其关于 $x$ 轴反射。要倍点 $P$，用 $P$ 处的切线代替弦。该群具有接近 $2^{256}$ 的素数阶 $N$ 和标准中固定的典范生成元 $G$。`secp256k1` 正是 Bitcoin 使用的曲线，也是第 1 章引用的 2026 年 Google 量子资源估算的目标（Babbush et al., 2026）。

Miller 提出椭圆曲线密码学的论文收录于 1985 年 8 月 CRYPTO 会议的论文集，于 1986 年出版（Miller, 1986）。Koblitz 也于 1985 年独立提出：他的论文称 Miller “独立地得出了某些类似的想法”，该论文于 1985 年 10 月被 *Mathematics of Computation* 接收，发表于该刊 1987 年 1 月号（Koblitz, 1987）。

ECDSA 的公钥和私钥分别是一个标量和一个点：私钥是随机整数 $d \in [1, N-1]$，公钥是点 $Q = dG$。下一节在此基础上构建签名和验证映射。

## <a id="building-textbook-rsa"></a>构建教科书式 RSA

密钥生成是昂贵的一步。选取两个随机的 32 位素数需要素性测试。试除法判定单个 32 位候选数是否素性，大致需要 $2^{16}$ 次运算，对一次测试尚可，但每次调用要采样数十个候选数时就显得浪费。完整包使用确定性 Miller-Rabin，见证集为 $\\{2, 3, 5, 7, 11, 13\\}$。对于严格小于 $3{,}474{,}749{,}660{,}383$ 的每个奇合数 $n$，这六个基中至少有一个是 Miller-Rabin 见证，因此在通常的小素数处理下，它们在整个 32 位范围内给出确定性测试。该界来自 Jaeschke（Jaeschke, 1993），也记录为 OEIS A014233。这个边界值本身是对全部六个基的强伪素数。下面的代码片段展示了在单个候选数上进行 Miller-Rabin 测试的核心。完整的素性例程还处理小素数以及写 `n-1` 的分解。

```python
def miller_rabin_once(n, a):
    if n < 2:
        return False          # without this, n = 1 loops forever below
    if n % 2 == 0:
        return n == 2
    d = n - 1
    s = 0
    while d % 2 == 0:
        d //= 2
        s += 1
    x = pow(a, d, n)
    if x == 1 or x == n - 1:
        return True
    for _ in range(s - 1):
        x = pow(x, 2, n)
        if x == n - 1:
            return True
    return False


# 3184935163 is prime; 3184935164 is not; 1 is neither.
print(miller_rabin_once(3184935163, 2))
print(miller_rabin_once(3184935164, 2))
print(miller_rabin_once(1, 2))
# ==> True
# ==> False
# ==> False
```

给定两个素数 $p \neq q$，密钥生成按开篇示例计算 $\varphi(n) = (p-1)(q-1)$ 和 $d = e^{-1} \bmod \varphi(n)$，并返回公开指数、私钥指数以及模数：

```python
p = 3184935163
q = 3199286161
n = p * q
e = 65537
phi = (p - 1) * (q - 1)
# If 65537 divides phi, retry with new primes. For these two it does not.
assert phi % e != 0
d = pow(e, -1, phi)
public_key = (n, e)
private_key = (n, d)
print(public_key[0].bit_length(), "bit modulus")
print("public exponent", public_key[1])
# ==> 64 bit modulus
# ==> public exponent 65537
```

加密和解密就是前面展示的原始模幂运算：`c = pow(m, e, n)` 和 `m = pow(c, d, n)`。签名直接对消息本身复用私钥指数，不做哈希：

```python
p = 3184935163
q = 3199286161
n = p * q
e = 65537
d = pow(e, -1, (p - 1) * (q - 1))
m = 0xCAFEBABE
s = pow(m, d, n)            # textbook RSA signing
ok = pow(s, e, n) == m       # textbook RSA verification
print(s)
print(ok)
# ==> 8817286230336697963
# ==> True
```

上面代码块中的两个捷径在生产环境中都是错误的。教科书式加密是确定性的，因此重复的消息会产生重复的密文。生产环境的修复方法是用最优非对称加密填充（OAEP）编码消息，它由 Bellare 和 Rogaway 于 1994 年提出（Bellare &amp; Rogaway, 1994），并在 PKCS #1 v2.2 中标准化为 RSAES-OAEP（Moriarty et al., 2016）。教科书式签名具有乘法可延展性：从 $m_1$ 和 $m_2$ 的有效签名出发，攻击者可以构造 $s_1 s_2 \bmod n$，这是 $m_1 m_2 \bmod n$ 的有效签名。对消息先做哈希本身并不能修复这一点。生产环境的 RSA 签名使用诸如 RSASSA-PSS 的结构化编码（Moriarty et al., 2016）。Fujisaki-Okamoto 变换在本书后面的 KEM 场景中出现：ML-KEM 从 Module-LWE 构建一个公钥加密组件，并使用 FO 风格的变换将其转换为 IND-CCA2 安全的密钥封装机制（National Institute of Standards and Technology, 2024a）。第 5 章讲解 KEM 构造；第 6 章讲解哈希消息签名。

`solutions/` 下 `ch04-classical-to-pq` 包的 RSA 模块封装了五个函数：`keygen`、`encrypt`、`decrypt`、`sign` 和 `verify`。其位于 `tests/ch04/test_rsa.py` 的 pytest 套件检查用 `bits=64` 生成的随机密钥上的往返、检查翻转签名的某一位会破坏验证，以及检查 `e = 65537`。

## <a id="building-ecdsa-on-secp256k1"></a>在 secp256k1 上构建 ECDSA

第一部分是仿射群律。取 $y^2 = x^3 + 7$ 上的两个点 $P_1 = (x_1, y_1)$ 和 $P_2 = (x_2, y_2)$，并假设 $P_1 \neq -P_2$。它们的和 $(x_3, y_3)$ 由斜率 $\lambda$ 给出。对于 $P_1 \neq P_2$，$\lambda$ 是弦斜率；对于 $P_1 = P_2$，它是切线斜率：

$$
\lambda = \begin{cases}
(y_2 - y_1)(x_2 - x_1)^{-1} \bmod p, & P_1 \neq P_2, \\
(3 x_1^2)(2 y_1)^{-1} \bmod p, & P_1 = P_2.
\end{cases}
$$

于是 $x_3$ 和 $y_3$ 来自标准的 Vieta 风格公式：

$$
x_3 = \lambda^2 - x_1 - x_2 \bmod p, \qquad
y_3 = \lambda(x_1 - x_3) - y_1 \bmod p.
$$

两种情形出自同一论证。把弦或切线参数化为 $y = \lambda x + \beta$，代入 $y^2 = x^3 + 7$，得到关于 $x$ 的首一三次多项式，其根为 $x_1$、$x_2$ 和 $x_3$。Vieta 公式给出 $x_1 + x_2 + x_3 = \lambda^2$，故 $x_3 = \lambda^2 - x_1 - x_2$。点 $-P_3$ 在该直线上，因此 $y_3 = -(\lambda x_3 + \beta) = \lambda(x_1 - x_3) - y_1$，其中第二个等号利用了 $(x_1, y_1)$ 位于同一直线上这一事实。完整公式（包括无穷远点和竖直线情形）是 `solutions/` 下 `ch04-classical-to-pq` 包中的 `point_add`。下面的教学片段为两个不同的非竖直点定义了 `point_add`，并在一个玩具域上手选的例子上演示：

```python
# Toy curve y^2 = x^3 + 7 over F_97.
P = 97


def point_add(x1, y1, x2, y2):
    lam = (y2 - y1) * pow(x2 - x1, -1, P) % P
    x3 = (lam * lam - x1 - x2) % P
    y3 = (lam * (x1 - x3) - y1) % P
    return (x3, y3)


# Two points on y^2 = x^3 + 7 mod 97: (1, 28) and (5, 36).
# Check they are on the curve.
for (x, y) in [(1, 28), (5, 36)]:
    assert (y * y - x * x * x - 7) % P == 0


x3, y3 = point_add(1, 28, 5, 36)
print(x3, y3)
print((y3 * y3 - x3 * x3 * x3 - 7) % P)
# ==> 95 75
# ==> 0
```

标量乘法 $kP$ 使用倍加算法，它是平方-乘算法的加法类比。对 `secp256k1` 和玩具曲线适用同一算法。完整包在 `classical.curve` 中将其实现为 `scalar_mul`。有了群律，ECDSA 变成三个方程。对于私钥 $d$、转换为整数 $z$ 的消息哈希，以及 nonce $k \in [1, N-1]$，签名为

$$
R = kG, \qquad
r = R_x \bmod N, \qquad
s = k^{-1}(z + r d) \bmod N.
$$

验证使用公钥 $Q = dG$ 和 $s$ 关于 $N$ 的逆：

$$
\begin{aligned}
w &= s^{-1} \bmod N, \qquad u_1 = zw \bmod N, \qquad u_2 = rw \bmod N, \\
X &= u_1 G + u_2 Q, \qquad \text{accept iff } X_x \bmod N = r.
\end{aligned}
$$

验证恒等式是机械的。代入 $Q = dG$ 和 $s = k^{-1}(z + rd)$ 可得 $u_1 G + u_2 Q = s^{-1}(z + rd) G = kG = R$。因此 $X_x \bmod N = R_x \bmod N = r$，验证接受。

FIPS 186-5（National Institute of Standards and Technology, 2023）规定了真实过程的每一步。ECDSA 的算法规则（密钥生成、签名、验证、哈希到整数的转换、零值边界情形处理）来自 FIPS 186-5。`secp256k1` 的域参数来自 SEC 2（Certicom Research, 2010），而 NIST SP 800-186 将 `secp256k1` 列为允许用于区块链相关应用（Chen et al., 2023），与经典的 NIST P 曲线分开列出。FIPS 186-5 下的哈希到整数转换比“哈希 $\bmod N$”更谨慎：摘要被读作整数，并在需要时截断到最左边的 $\lceil \log_2 N \rceil$ 位。对于 `secp256k1`，SHA-256 的摘要长度已经与群阶的比特长度匹配，因此截断是空操作，但该规则对其他曲线仍然适用。标准还拒绝 $r$ 或 $s$ 为零的边界情形，要求验证者拒绝 $r$ 或 $s$ 落在 $[1, N-1]$ 之外的签名，并拒绝畸形的公钥。

在玩具代码中，我们把 SHA-256 的输出读作大端整数并对 $N$ 取模以保持紧凑，这是一种简化：FIPS 186-5 直接使用截断后的摘要而不对其取模。下面展示的草稿也省略了若为零则拒绝的分支，不过完整包实现了它们。`solutions/` 下 `ch04-classical-to-pq` 包 ECDSA 模块中的 `sign` 还将 nonce `k` 作为显式参数，以便签名在多次测试运行间可复现：

```python
# Sketch of the signing step; the full version lives in the package.
# scalar_mul, G, N come from classical.curve.
def ecdsa_sign(d, z, k):
    R = scalar_mul(k, G)
    r = R.x % N
    s = (pow(k, -1, N) * (z + r * d)) % N
    return (r, s)
```

真实 ECDSA 要求每条消息使用新的秘密数 $k \in [1, N-1]$，它可以均匀生成，也可以按 FIPS 186-5 从消息和私钥确定性导出（National Institute of Standards and Technology, 2023）。在两条消息代表元不同（$z_1 \not\equiv z_2 \pmod N$）的签名中复用同一个 $k$ 是灾难性的：两式相减即可恢复 $k$，进而由任一方程恢复 $d$。第 6 章会走一遍该推导。对同一输入进行确定性的重新签名不属于这种情况，按构造是安全的，因为它会复现相同的 $k$、相同的 $z$，从而产生相同的签名。

本章的玩具把 $k$ 作为显式参数，以便测试可复现。这不是生产环境的确定性 ECDSA：真正的确定性 ECDSA 按 RFC 6979（Pornin, 2013）或 FIPS 186-5 的确定性方法（National Institute of Standards and Technology, 2023）从私钥和消息摘要导出 $k$，而不是从调用者提供的整数导出。固定 $k$ 的捷径还能让读者直接看到练习 4 中 nonce 复用妥协的样子。

位于 `tests/ch04/test_ecdsa.py` 的 pytest 套件检查完整往返、检查生成元在曲线上、检查 $NG$ 是无穷远点，并检查验证会拒绝被篡改的消息以及来自错误密钥的签名。

## <a id="what-shor-does-to-this"></a>Shor 算法对其做了什么

Shor 算法在容错量子计算机上于多项式时间内求解两个问题：整数模 $n$ 的求阶问题，以及任意循环群中的离散对数问题，后者的元素可由多项式规模的可逆电路相乘和求逆，且其生成元的阶已知或能由同一求阶例程求出（Shor, 1994, sec. 6）。整数分解归约为 $(\mathbb{Z}/n\mathbb{Z})^{\times}$ 中的求阶。`secp256k1` 上的椭圆曲线离散对数归约为 256 位阶的循环群中的离散对数。两种攻击具有相同的战略形态：量子子例程从目标群中提取隐藏的周期或线性结构，然后一段简短的经典计算把该信息转化为秘密。RSA 情形以 `gcd` 运算收尾；ECDLP 情形以从傅里叶采样输出进行模线性恢复收尾。本节完整走一遍 RSA 情形，并在末尾概述 ECDLP 情形。

![Shor 算法分为量子步骤与经典步骤，分别用于整数分解和离散对数](../figures/ch04-fig1.svg)

*图 4.1。在分解和离散对数两种情形下，Shor 算法都是一个量子子例程后接一个经典子例程。左侧方框是量子部分：小实例可以经典模拟，但通用模拟的内存开销随量子比特数指数增长，而密码学尺度需要容错硬件，这就是本书没有任何一章运行它们的原因。右侧方框是普通算术：对 RSA 而言是下文构建的一对 gcd 调用，对椭圆曲线情形而言则是本章仅作概述的模线性求解。*

Nielsen 和 Chuang 第 5 章表明，求阶子例程借助量子傅里叶变换在量子计算机上以 $O((\log n)^3)$ 时间运行（Nielsen &amp; Chuang, 2010）。NC §5.3 讲解了把 QFT 测量转化为与 $a$ 模 $n$ 的阶相关的候选分母的连分数后处理步骤。单次采样以常数概率落在 $1/r$ 的某个倍数附近，但只有当采样到的分子与 $r$ 互素时才能恢复完整的阶。否则连分数返回 $r$ 的一个真因子，调用者需重新采样、合并分母或测试小倍数。此后 $r$ 指经该经典验证后的阶。经典后处理则是初等的。选取一个与 $n$ 互素的随机基 $a$，令 $r$ 为 $a$ 模 $n$ 的乘法阶，于是 $a^r \equiv 1 \pmod{n}$，且没有更小的正指数满足此式。若 $r$ 为奇数，换一个新的 $a$ 重新调用周期查找。若 $r$ 为偶数，令 $x = a^{r/2} \bmod n$，并注意到

$$
x^2 \equiv 1 \pmod{n},
$$

因此 $x$ 是 $1$ 模 $n$ 的平方根。平凡平方根是 $\pm 1$。$x = 1$ 的情形对真正的阶不可能出现：它会迫使 $a^{r/2} \equiv 1$，与 $r$ 的最小性矛盾。$x \equiv -1 \pmod{n}$ 的情形确实会出现且无收益：$n$ 整除 $x + 1$，故 $\gcd(x - 1, n) = 1$、$\gcd(x + 1, n) = n$，两者都平凡，我们换一个新的 $a$ 重试。否则 $x$ 是非平凡的 $1$ 的平方根，于是

$$
(x - 1)(x + 1) \equiv 0 \pmod{n},
$$

因此 $n$ 整除乘积 $(x-1)(x+1)$，但不整除其中任何一个因子。这意味着 $\gcd(x - 1, n)$ 和 $\gcd(x + 1, n)$ 都是 $n$ 的真因子，其中非平凡的那个就是一个因子。

值得手算的具体例子是 $n = 323 = 17 \cdot 19$、$a = 2$。$2$ 模 $323$ 的阶为 $72$。于是 $r/2 = 36$，$x = 2^{36} \bmod 323 = 305$，两个 `gcd` 计算给出

$$
\gcd(304, 323) = 19, \qquad \gcd(306, 323) = 17,
$$

因此两个候选都恢复出一个素因子。用 Python 表示：

```python
from math import gcd


n = 323
a = 2
r = 72
x = pow(a, r // 2, n)
factor = gcd(x - 1, n)
factor2 = gcd(x + 1, n)
print(x, factor, factor2)
# ==> 305 19 17
```

包中完整的 `classical.shor_postprocess.recover_factor` 在 $r$ 为奇数、$x = n - 1$ 或两个 `gcd` 候选都不在 $(1, n)$ 内时抛出 `ValueError`。最后一个分支是防御性的兜底：它覆盖 $x = 1$ 的情形，这种情况出现在调用者传入真实阶的倍数而非阶本身的时候。在经典 Shor 循环中，失败时读者的任务是采样新的基 $a$ 并再次调用量子周期查找子例程。`tests/ch04/test_shor_postprocess.py` 中的 pytest 用例 `test_worked_example_n323` 运行同一个完整示例，对 `recover_factor` 返回的第一个非平凡 GCD 候选进行断言。

本章和包中都缺少的是量子周期查找步骤本身。Shor 的复杂度界依赖于量子傅里叶变换。小实例可以在笔记本电脑上模拟，但通用的状态向量模拟内存开销随量子比特数指数增长，因此这条路无法达到密码学尺度。要达到它需要容错量子硬件，而截至 2026 年 10 月 19 日，该尺度上的硬件尚不存在。教学运行仍然需要诸如 Qiskit 或 Cirq 之类的量子电路模拟器，而引入它们会破坏附录 C 中的环境约定。本章的教学片段是经典后处理，分解真正完成的地方正在于此。它的每一行都能在笔记本电脑上运行。

ECDLP 版本的攻击结局不同。给定 `secp256k1` 上的公钥 $Q = dG$ 和生成元 $G$，量子步骤是在 $(\mathbb{Z}/N\mathbb{Z})^2$ 上的隐藏子群过程：一次量子傅里叶变换和一次测量产生关于 $d$ 的模线性信息。经典步骤求解所得的同余式。Nielsen 和 Chuang 针对模固定整数的离散对数（§5.4.2）以及任意有限阿贝尔群（§5.4.3）推导了这一步骤（Nielsen &amp; Chuang, 2010）。Roetteler 等人写出了椭圆曲线群的双寄存器电路（Roetteler et al., 2017 第 2.2 节）。

第 1 章引用了 2026 年 Google 针对攻破单个 `secp256k1` 公钥的资源估算：少于 500,000 个物理量子比特，运行时间为分钟量级（Babbush et al., 2026）。这些数字假设超导架构和特定的表面码开销。它们并不是声称任何现有量子计算机都能执行该攻击。一旦 $d$ 被恢复，攻击者就能用上面同样的玩具 ECDSA 代码在受害者的密钥下签名任意消息。

## <a id="tradeoffs-against-the-post-quantum-families"></a>与后量子各家族的权衡

RSA 和 ECDSA 换来的是小密钥、快速签名和三十年的密码分析历史。2048 位 RSA 模数在编码开销之前是 256 字节。常规公开指数 65537 = $0\mathtt{x}010001$ 作为最小无符号整数需要三个字节，而真实的 DER/SPKI 编码还会在其上增加额外的结构开销。一个 `secp256k1` 压缩公钥是 33 字节。签名和验证都只是少量大整数运算。两种方案在 Shor 算法下都会失去一切。区块链协议锚定于那个字节预算：BIP 340 使用 64 字节的 Schnorr 签名和 32 字节的 x-only 公钥（Wuille et al., 2020）。标准化的后量子签名根据参数集不同，比那对 96 字节的密钥大数十到数百倍：ML-DSA-44 的公钥加签名合计 3,732 字节（National Institute of Standards and Technology, 2024b），SLH-DSA-SHAKE-256f 合计 49,920 字节（National Institute of Standards and Technology, 2024c）。并非所有候选都处于这个水平。SQIsign 的 level-1 参数合计 283 字节，其签名代价第 23 章会量化（The SQIsign Team, 2026）。第七部分（第 37 章）首先把 L1 签名迁移当作吞吐量和存储问题来处理。

本书其余部分的后量子替代方案用尺寸换取抗量子性。以上述 256 字节的 RSA 模数和 33 字节的 `secp256k1` 公钥为基准：

| 家族 | 产物大小 | 本书在何处构建 |
| --- | --- | --- |
| 格 KEM（ML-KEM-512） | 800 字节封装密钥，768 字节密文（National Institute of Standards and Technology, 2024a） | 第 11 章，基于第 7 至 10 章的格原语 |
| 格签名（ML-DSA-44） | 2,420 字节签名（National Institute of Standards and Technology, 2024b） | 第 12 章 |
| 基于哈希的签名（SLH-DSA） | 从 SHA2-128s 的 7,856 字节到 SHAKE-256f 的 49,856 字节（National Institute of Standards and Technology, 2024c） | 第 17 章，基于第 14 至 16 章的一次性签名原语 |
| 基于编码的 KEM（Classic McEliece、HQC） | 公钥远大于格 KEM | 第 20 章和第 21 章，作为原始 McEliece 公钥加密方案和 HQC IND-CPA 核心的教学构建，每章都记录了其与提交版本的差距 |
| 基于同源的签名（SQIsign） | 远小于格签名，但签名显著更慢 | 第 23 章，量化了相对第 3 轮参考包的硬件相关基准比率（The SQIsign Team, 2026） |

> **注意 — 截至 2026 年 10 月 19 日的标准化状态**
>
> ML-KEM、ML-DSA 和 SLH-DSA 是最终的 FIPS 标准。NIST 于 2025 年 3 月选择 HQC 作为 ML-KEM 的非格备份，且未选择 Classic McEliece。HQC 标准尚未发布（National Institute of Standards and Technology, 2025a, 2025b）。SQIsign 于 2026 年 5 月进入 NIST 附加数字签名流程的第三轮，尚不是 FIPS 标准（National Institute of Standards and Technology, 2026）。

后量子家族中没有任何一个在每个维度上都能直接替换 RSA 或 ECDSA。每种部署都要选择在何处付出代价：更大的签名换来带宽开销，更慢的签名或验证换来 CPU 时间，更大的密钥换来存储，或者对更新的安全假设的信心。第 24 章在尺寸范围的低端比较各签名家族与真实部署约束（如 layer-1 字节预算）。

## <a id="where-chapter-4-ends-and-chapter-5-picks-up"></a>第 4 章到此为止，第 5 章接续

本章从零构建了两个已部署方案，然后走完了攻破它们的攻击的经典一半。它还两次指出了教科书式捷径：教科书式 RSA 加密是确定性的，因此重复的消息会重复其密文；教科书式 RSA 签名具有乘法可延展性。两者都只被点名为缺陷，便搁置在那里。本章顺带提到 IND-CCA2，但从未说明它的含义，这正是接下来两章要填补的空白。

第 5 章为加密填补这一空白。它把公钥加密与密钥封装、密钥协商区分开来，陈述选择密文安全性对每一种的要求，并说明为什么教科书式 RSA 和朴素构建的 RSA-KEM 都无法达到那个标准。这正是后量子 KEM 所依据的规范词汇：ML-KEM 是一个带有 IND-CCA2 声明的密钥封装机制，而不是本页上 `pow(m, e, n)` 的直接替代品。第 6 章对签名做同样的事，并接续本章留作练习 4 的 nonce 复用恢复。

## <a id="exercises"></a>练习

1. **统计密钥生成的工作量。** `classical.rsa` 中的 RSA 密钥生成在两个素数相撞或 `65537` 整除 $\varphi(n)$ 时重试。对 `classical.rsa._random_prime` 加插桩，统计在若干不同 PRNG 种子下全新调用 `keygen(bits=64)` 时 Miller-Rabin 的调用次数。平均而言，它在命中一个 32 位素数前采样多少个候选？与素数计数定理比较：如果采样器测试任意 32 位整数，预期每个素数约 $\ln(2^{32}) = 32 \ln 2 \approx 22.18$ 个候选；如果强制候选为奇数（通常实现），预期约为其一半，即每个素数约 $11.09$ 个候选，这还是在任何小素数过滤之前。`classical.rsa._random_prime` 中的实现属于哪种情形？
2. **在新的周期上运行后处理。** $a = 10$ 模 $n = 3233 = 53 \cdot 61$ 的乘法阶为 $r = 780$。运行 `classical.shor_postprocess.recover_factor(3233, 10, 780)` 并确认它返回 $53$ 或 $61$。然后把基换成 $a = 2$，$n$ 不变，手算 $2^{390} \bmod 3233$。你会发现它等于 $n - 1$，因此 `recover_factor(3233, 2, 780)` 抛出 `ValueError`。为什么这个特定的重试分支会触发，经典 Shor 循环接下来做什么？
3. **验证来自该包的 ECDSA 签名。** 在 Python REPL 中，用 `classical.ecdsa_secp256k1.keygen()` 生成一对新的 `secp256k1` 密钥，用你选择的 nonce 对字节串 `b"chapter 4"` 签名，并对所得签名调用 `verify`。确认翻转消息的第一个字节会破坏验证。
4. **从复用的 nonce 恢复私钥。** 假设某个 ECDSA 签名者对两条不同消息哈希 $z_1$ 和 $z_2$ 用同一 nonce $k$ 产生两个签名 $(r, s_1)$ 和 $(r, s_2)$。证明 $k$ 可由 $s_1 - s_2 \equiv k^{-1}(z_1 - z_2) \pmod N$ 解出，然后证明如何从 $s_1 \equiv k^{-1}(z_1 + r d) \pmod N$ 恢复私钥 $d$。该推导要求 $s_1 \not\equiv s_2 \pmod N$ 且 $r \not\equiv 0 \pmod N$，以使逆 $(s_1 - s_2)^{-1}$ 和 $r^{-1}$ 存在。真实 ECDSA 直接拒绝 $r = 0$ 或 $s = 0$ 的签名。在同一 nonce 下，$z_1 \not\equiv z_2 \pmod N$ 迫使 $s_1 \not\equiv s_2 \pmod N$，因为乘以 $k^{-1}$ 在模素数阶 $N$ 下是单射。本章展示的草稿省略了两个若为零则拒绝的检查；完整包实现了它们。第 6 章会走完整的推导。

这些练习的完整解答和编辑说明见[附录 D，第 4 章](../appendix-d-solutions/ch04)。另有一条用于重建而非阅读的独立轨道：包 `exercises/ch04-classical-to-pq` 把本章教授的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch04`，以证明参考实现的套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-babbush2026"></a>Babbush, R., Zalcman, A., Gidney, C., Broughton, M., Khattar, T., Neven, H., Bergamaschi, T., Drake, J., &amp; Boneh, D. (2026). Securing Elliptic Curve Cryptocurrencies against Quantum Vulnerabilities: Resource Estimates and Mitigations. *PRX Quantum*, *7*(3), 031001. [https://doi.org/10.1103/j3xf-bw18](https://doi.org/10.1103/j3xf-bw18)
- <a id="bib-bellarerogaway1994"></a>Bellare, M., &amp; Rogaway, P. (1994). Optimal asymmetric encryption. *Advances in Cryptology – EUROCRYPT 1994*, *950*, 92–111. [https://doi.org/10.1007/BFb0053428](https://doi.org/10.1007/BFb0053428)
- <a id="bib-sec2v2"></a>Certicom Research. (2010). *SEC 2: Recommended Elliptic Curve Domain Parameters* (Version 2.0). Standards for Efficient Cryptography Group. [https://www.secg.org/sec2-v2.pdf](https://www.secg.org/sec2-v2.pdf)
- <a id="bib-nist_sp_800_186"></a>Chen, L., Moody, D., Regenscheid, A., Robinson, A., &amp; Randall, K. (2023). *Recommendations for Discrete Logarithm-Based Cryptography: Elliptic Curve Domain Parameters*. NIST SP 800-186. [https://doi.org/10.6028/NIST.SP.800-186](https://doi.org/10.6028/NIST.SP.800-186)
- <a id="bib-gidney2025"></a>Gidney, C. (2025). *How to factor 2048 bit RSA integers with less than a million noisy qubits*. arXiv:2505.15917. [https://arxiv.org/abs/2505.15917](https://arxiv.org/abs/2505.15917)
- <a id="bib-gidneyekera2021"></a>Gidney, C., &amp; Ekerå, M. (2021). How to factor 2048 bit RSA integers in 8 hours using 20 million noisy qubits. *Quantum*, *5*, 433. [https://doi.org/10.22331/q-2021-04-15-433](https://doi.org/10.22331/q-2021-04-15-433)
- <a id="bib-jaeschke1993"></a>Jaeschke, G. (1993). On Strong Pseudoprimes to Several Bases. *Mathematics of Computation*, *61*(204), 915–926. [https://doi.org/10.1090/S0025-5718-1993-1192971-8](https://doi.org/10.1090/S0025-5718-1993-1192971-8)
- <a id="bib-koblitz1987"></a>Koblitz, N. (1987). Elliptic curve cryptosystems. *Mathematics of Computation*, *48*(177), 203–209. [https://doi.org/10.1090/S0025-5718-1987-0866109-5](https://doi.org/10.1090/S0025-5718-1987-0866109-5)
- <a id="bib-miller1985"></a>Miller, V. S. (1986). Use of elliptic curves in cryptography. *Advances in Cryptology – CRYPTO 1985*, *218*, 417–426. [https://doi.org/10.1007/3-540-39799-X\_31](https://doi.org/10.1007/3-540-39799-X_31)
- <a id="bib-rfc8017"></a>Moriarty, K., Kaliski, B., Jonsson, J., &amp; Rusch, A. (2016). *PKCS #1: RSA Cryptography Specifications Version 2.2*. RFC 8017. [https://doi.org/10.17487/RFC8017](https://doi.org/10.17487/RFC8017)
- <a id="bib-nistfips186_5"></a>National Institute of Standards and Technology. (2023). *Digital Signature Standard (DSS)*. FIPS Publication 186-5. [https://doi.org/10.6028/NIST.FIPS.186-5](https://doi.org/10.6028/NIST.FIPS.186-5)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024a). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024b). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024c). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_ir_8545"></a>National Institute of Standards and Technology. (2025a). *Status Report on the Fourth Round of the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8545). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8545](https://doi.org/10.6028/NIST.IR.8545)
- <a id="bib-nist_hqc_selection_2025"></a>National Institute of Standards and Technology. (2025b). *NIST Selects HQC as Fifth Algorithm for Post-Quantum Encryption*. NIST news release. [https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption](https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption)
- <a id="bib-nist_ir_8610"></a>National Institute of Standards and Technology. (2026). *Status Report on the Second Round of the Additional Digital Signature Schemes for the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8610). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8610](https://doi.org/10.6028/NIST.IR.8610)
- <a id="bib-nielsenchuang2010"></a>Nielsen, M. A., &amp; Chuang, I. L. (2010). *Quantum Computation and Quantum Information: 10th Anniversary Edition*. Cambridge University Press. [https://www.cambridge.org/highereducation/books/quantum-computation-and-quantum-information/01E10196D0A682A6AEFFEA52D53BE9AE](https://www.cambridge.org/highereducation/books/quantum-computation-and-quantum-information/01E10196D0A682A6AEFFEA52D53BE9AE)
- <a id="bib-rfc6979"></a>Pornin, T. (2013). *Deterministic Usage of the Digital Signature Algorithm (DSA) and Elliptic Curve Digital Signature Algorithm (ECDSA)*. RFC 6979. [https://doi.org/10.17487/RFC6979](https://doi.org/10.17487/RFC6979)
- <a id="bib-roetteler2017"></a>Roetteler, M., Naehrig, M., Svore, K. M., &amp; Lauter, K. (2017). Quantum resource estimates for computing elliptic curve discrete logarithms. *Advances in Cryptology – ASIACRYPT 2017*, 241–270. [https://doi.org/10.1007/978-3-319-70697-9\_9](https://doi.org/10.1007/978-3-319-70697-9_9)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-shoup2009"></a>Shoup, V. (2009). *A Computational Introduction to Number Theory and Algebra* (2nd ed.). Cambridge University Press. [https://doi.org/10.1017/cbo9780511814549](https://doi.org/10.1017/cbo9780511814549)
- <a id="bib-sqisignr3"></a>The SQIsign Team. (2026). *SQIsign: Algorithm Specifications and Supporting Documentation (Version 3.0)*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://sqisign.org/spec/sqisign-20260901.pdf](https://sqisign.org/spec/sqisign-20260901.pdf)
- <a id="bib-bip340"></a>Wuille, P., Nick, J., &amp; Ruffing, T. (2020). *BIP-340: Schnorr Signatures for secp256k1*. Bitcoin Improvement Proposal. [https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki](https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki)

---

**← 上一页：** [第 3 章：困难问题概览](ch03-hard-problems-at-a-glance) ｜ **下一页：** [第 5 章：KEM、密钥协商与公钥加密](ch05-kem-vs-key-agreement-vs-pke) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
