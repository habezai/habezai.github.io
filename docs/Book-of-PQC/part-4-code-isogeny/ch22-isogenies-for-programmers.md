---
title: Chapter-22-Isogenies-for-Programmers
parent: Part-4-Code-Based-and-Isogeny-Based-Cryptography
---

# <a id="_top"></a>第 22 章：写给程序员的同源

[首页](../index) › [第四部分：基于编码与基于同源的密码学](index) › 第 22 章：写给程序员的同源

## 本页目录

- [第一个同源](#a-first-isogeny)
- [同源的数学](#the-mathematics-of-isogenies)
  - [同源与核](#isogenies-and-kernels)
  - [次数与对偶](#degree-and-the-dual)
  - [j 不变量](#the-j-invariant)
  - [Velu 公式](#velus-formulas)
  - [超奇异曲线及其图](#supersingular-curves-and-their-graph)
  - [为什么是 Fp2？](#why-fp2mathbbf_p2fp2)
  - [自同态环（预览）](#endomorphism-rings-preview)
- [从零构建 SIDH](#building-sidh-from-scratch)
  - [Fp2 上的椭圆曲线算术](#elliptic-curve-arithmetic-over-fp2mathbbf_p2fp2)
  - [Fp2 上的 Velu 公式](#velus-formulas-over-fp2mathbbf_p2fp2)
  - [SIDH 协议](#the-sidh-protocol)
  - [遍历同源链](#walking-the-isogeny-chain)
- [2022 年的攻破](#the-2022-break)
  - [SIDH 泄漏了什么](#what-sidh-leaks)
  - [Castryck-Decru 攻击](#the-castryck-decru-attack)
  - [什么未被攻破](#what-does-not-break)
  - [时间线](#timeline)
- [权衡：同源、格与编码](#tradeoffs-isogenies-lattices-and-codes)
- [练习](#exercises)
- [参考文献](#references)

第 19 到 21 章用 $\text{GF}(2)$ 上的线性码构建密码系统。McEliece 1978 年的方案将结构化码隐藏在一个看似随机的生成矩阵之后；HQC 保留一个看似随机的码，但赋予其准循环结构，于是一行就能描述整个循环块。两者都依赖译码问题，但不是同一个问题：McEliece 依赖针对其自身 Goppa 导出密钥的译码（第 20 章），HQC 依赖判定型准循环伴随式译码（第 21 章）。

本章转向另一种数学对象：椭圆曲线之间的映射。同源是从一条椭圆曲线到另一条椭圆曲线的群同态，同时也是一个有理映射。给定曲线 $E$ 的一个有限子群 $H$，存在唯一的同源 $\phi: E \to E/H$，其核为 $H$。计算 $\phi$ 是高效的（Velu 在 1971 年给出了显式公式）。在密码学参数下的超奇异图中，在没有关于连接核的辅助信息的情况下，恢复两条给定曲线之间的低次同源路径被认为是困难的。

SIDH（Supersingular Isogeny Diffie-Hellman）于 2011 年在这一困难假设上构建了密钥交换（De Feo et al., 2014）。2022 年 7 月，Castryck 和 Decru 利用协议公布的辅助信息将其攻破：当起始曲线的自同态环已知时，攻击以启发式多项式时间运行，而 SIKE 的起始曲线满足这一条件（Castryck &amp; Decru, 2023）。这次攻破使 SIKE 不再是可行的 NIST 候选。SIKE 团队最终的后记声明 SIKE 和 SIDH 不安全，不应使用（Jao et al., 2022）。该攻击不适用于 CSIDH 或 SQIsign（第 23 章）：它们不是 SIDH 式协议，不公布秘密同源的辅助挠点像，而那是 Castryck-Decru 所利用的数据。这使它们与 SIDH 的攻破区分开来；这并不是对它们安全性的普遍证明。

本章在 $p = 431$ 下从零构建一个玩具 SIDH，然后解释这次攻破为何奏效。

## <a id="a-first-isogeny"></a>第一个同源

$\mathbb{F}_{431}$ 上的曲线 $E_0: y^2 = x^3 + x$ 有 $432 = 2^4 \cdot 3^3$ 个有理点。点 $T = (0, 0)$ 满足 $2T = \mathcal{O}$（它是一个 2-挠点，因为 $y_T = 0$ 迫使切线垂直）。核为 $H = \\{\mathcal{O}, T\\}$，因此 Velu 求和只有一个非平凡项。

该公式等价于 Velu 的原始公式（Vélu, 1971）。另见（Silverman, 2009 注记 III.4.13.3）。对于核 $S$ 和一个点 $Q \notin S$，

$$
x(\phi(Q)) = x(Q) + \sum_{R \in S \setminus \{\mathcal{O}\}} \bigl[x(Q + R) - x(R)\bigr]
$$

$$
y(\phi(Q)) = y(Q) + \sum_{R \in S \setminus \{\mathcal{O}\}} \bigl[y(Q + R) - y(R)\bigr]
$$

这仅需要源曲线上的点加法。

```python
p = 431
a, b = 1, 0  # E_0: y^2 = x^3 + x


def point_add(P, Q, a, p):
    if P is None: return Q
    if Q is None: return P
    x1, y1 = P; x2, y2 = Q
    if x1 == x2:
        if (y1 + y2) % p == 0: return None
        lam = (3*x1*x1 + a) * pow(2*y1, -1, p) % p
    else:
        lam = (y2 - y1) * pow(x2 - x1, -1, p) % p
    x3 = (lam*lam - x1 - x2) % p
    y3 = (lam*(x1 - x3) - y1) % p
    return (x3, y3)


def scalar_mul(k, P, a, p):
    R = None
    while k:
        if k & 1: R = point_add(R, P, a, p)
        P = point_add(P, P, a, p)
        k >>= 1
    return R


# The 2-torsion point T = (0, 0): 2T = O since y_T = 0.
T = (0, 0)
print(scalar_mul(2, T, a, p))
# ==> None


# Velu evaluation formula with kernel {O, T}.
G = (13, 290)  # generator of E_0(F_431), order 432
GpT = point_add(G, T, a, p)
phi_G = ((G[0] + GpT[0] - T[0]) % p,
         (G[1] + GpT[1] - T[1]) % p)
print(phi_G)
# ==> (212, 426)


# A second image to recover the codomain y^2 = x^3 + a'x + b'.
P2 = scalar_mul(5, G, a, p)
P2pT = point_add(P2, T, a, p)
phi_P2 = ((P2[0] + P2pT[0] - T[0]) % p,
          (P2[1] + P2pT[1] - T[1]) % p)


# Two points on the codomain give two equations:
#   y_i^2 - x_i^3 = a'*x_i + b'
# Subtract to solve for a'.
x1, y1 = phi_G
x2, y2 = phi_P2
lhs1 = (y1*y1 - x1**3) % p
lhs2 = (y2*y2 - x2**3) % p
a_new = (lhs1 - lhs2) * pow(x1 - x2, -1, p) % p
b_new = (lhs1 - a_new*x1) % p


def j_inv(a, b, p):
    num = 4 * pow(a, 3, p) % p
    denom = (num + 27 * pow(b, 2, p)) % p
    return 1728 * num * pow(denom, -1, p) % p


# j = 1728 * 4a^3 / (4a^3 + 27b^2). Over F_431, 1728 mod 431 = 4.
print(f"j(E_0) = {j_inv(1, 0, p)}")
# ==> j(E_0) = 4
print(f"j(E_0/<T>) = {j_inv(a_new, b_new, p)}")
# ==> j(E_0/<T>) = 4
```

本章打印的每个 Python 代码块，在配套仓库中也各是一个独立文件，位于 `chapter-code/ch22/` 下，每个块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式和它们运行的环境。

j 不变量没有改变：$j(E_0) = j(E_0/\langle T \rangle) = 1728 \equiv 4 \pmod{431}$。这不是缺陷。曲线 $y^2 = x^3 + x$ 的 $j = 1728$，它容许额外的自同构（映射 $(x,y) \mapsto (-x, iy)$ 是 $\mathbb{F}_{p^2}$ 上的自同构，其中 $i^2 = -1$）。以这个特定核进行的 2 次同源产生一条与原曲线同构的曲线。3 次同源则移动到不同的 j 不变量：

```python
p = 431
a, b = 1, 0


def point_add(P, Q, a, p):
    if P is None: return Q
    if Q is None: return P
    x1, y1 = P; x2, y2 = Q
    if x1 == x2:
        if (y1 + y2) % p == 0: return None
        lam = (3*x1*x1 + a) * pow(2*y1, -1, p) % p
    else:
        lam = (y2 - y1) * pow(x2 - x1, -1, p) % p
    x3 = (lam*lam - x1 - x2) % p
    y3 = (lam*(x1 - x3) - y1) % p
    return (x3, y3)


def scalar_mul(k, P, a, p):
    R = None
    while k:
        if k & 1: R = point_add(R, P, a, p)
        P = point_add(P, P, a, p)
        k >>= 1
    return R


def j_inv(a, b, p):
    num = 4 * pow(a, 3, p) % p
    denom = (num + 27 * pow(b, 2, p)) % p
    return 1728 * num * pow(denom, -1, p) % p


G = (13, 290)


# 3-torsion point: 144*G has order 3 (since 432/3 = 144).
P3 = scalar_mul(144, G, a, p)
print(f"P3 = {P3}")
# ==> P3 = (261, 309)
print(f"3*P3 = {scalar_mul(3, P3, a, p)}")
# ==> 3*P3 = None


# Degree-3 isogeny via the Velu evaluation formula.
kernel_3 = [None, P3, scalar_mul(2, P3, a, p)]
x_new, y_new = G[0], G[1]
for R in kernel_3:
    if R is None: continue
    GpR = point_add(G, R, a, p)
    x_new = (x_new + GpR[0] - R[0]) % p
    y_new = (y_new + GpR[1] - R[1]) % p
phi3_G = (x_new, y_new)
print(f"phi_3(G) = {phi3_G}")
# ==> phi_3(G) = (412, 94)


# Recover the codomain's j-invariant.
P2 = scalar_mul(7, G, a, p)
x2n, y2n = P2[0], P2[1]
for R in kernel_3:
    if R is None: continue
    P2R = point_add(P2, R, a, p)
    x2n = (x2n + P2R[0] - R[0]) % p
    y2n = (y2n + P2R[1] - R[1]) % p
x1, y1 = phi3_G; x2, y2 = x2n, y2n
lhs1 = (y1*y1 - x1**3) % p
lhs2 = (y2*y2 - x2**3) % p
a3 = (lhs1 - lhs2) * pow(x1 - x2, -1, p) % p
b3 = (lhs1 - a3*x1) % p
print(f"j(E_0/<P3>) = {j_inv(a3, b3, p)}")
# ==> j(E_0/<P3>) = 319
```

3 次同源将 $j \equiv 4$ 送到 $j = 319$。在 $p = 431$ 处，超奇异同源图有 37 个顶点。这次计算遍历了一条边。

## <a id="the-mathematics-of-isogenies"></a>同源的数学

### <a id="isogenies-and-kernels"></a>同源与核

同源 $\phi: E_1 \to E_2$ 是椭圆曲线之间的非常值有理映射，且把单位元送到单位元。由于它是满足 $\phi(\mathcal{O}) = \mathcal{O}$ 的有理映射，它自动是群同态：对所有 $P, Q \in E_1$ 有 $\phi(P + Q) = \phi(P) + \phi(Q)$（Silverman, 2009 定理 III.4.8）。

核 $\ker(\phi) = \\{P \in E_1 : \phi(P) = \mathcal{O}\\}$ 是 $E_1$ 的有限子群。逆命题成立：对每个有限子群 $H \subseteq E$，存在唯一的（在目标曲线同构意义下）可分同源 $\phi: E \to E/H$，满足 $\ker(\phi) = H$（Silverman, 2009 命题 III.4.12）。子群决定了同源。

### <a id="degree-and-the-dual"></a>次数与对偶

可分同源的次数等于其核的大小：$\deg(\phi) = |\ker(\phi)|$（Silverman, 2009 定理 III.4.10c）。对每个次数为 $d$ 的同源 $\phi: E_1 \to E_2$，存在唯一的对偶同源 $\hat{\phi}: E_2 \to E_1$，满足 $\hat{\phi} \circ \phi = [d]$，即 $E_1$ 上的乘以 $d$ 映射（Silverman, 2009 定理 III.6.1）。对偶同源具有相同的次数：$\deg(\hat{\phi}) = d$。

### <a id="the-j-invariant"></a>j 不变量

代数闭域上的两条椭圆曲线同构，当且仅当它们具有相同的 j 不变量（Silverman, 2009 命题 III.1.4b）。对于短 Weierstrass 曲线 $y^2 = x^3 + ax + b$，j 不变量为

$$
j = 1728 \cdot \frac{4a^3}{4a^3 + 27b^2}
$$

j 不变量在代数闭域上把曲线分类到同构。具有不同 j 不变量的两条曲线不同构。具有相同 j 不变量的两条曲线在过渡到代数闭包后变得同构。在有限基域上，它们可能仍是互不同构的扭（Silverman, 2009 命题 X.5.4）。

### <a id="velus-formulas"></a>Velu 公式

Velu 1971 年的论文（Vélu, 1971）给出了显式有理公式，用于在给定有限子群 $H$ 时计算 $E \to E/H$。一个等价的求值公式通过对每个核元素求和修正项，来计算点 $Q \notin H$ 的像（Vélu, 1971）：

$$
\phi(Q) = \Bigl(x_Q + \sum_{R \in H^*} [x_{Q+R} - x_R],\; y_Q + \sum_{R \in H^*} [y_{Q+R} - y_R]\Bigr)
$$

其中 $H^{\ast} = H \setminus \\{\mathcal{O}\\}$。这需要在源曲线上进行 $|H| - 1$ 次点加法。对于阶为 $\ell$ 的核，代价是 $O(\ell)$ 次域运算。

### <a id="supersingular-curves-and-their-graph"></a>超奇异曲线及其图

当 $p > 3$ 时，$\mathbb{F}_p$ 上的椭圆曲线 $E$ 是超奇异的，当且仅当 Frobenius 迹为零，等价地 $\#E(\mathbb{F}_p) = p + 1$（Silverman, 2009 练习 V.5.10a 和 V.5.10b）（见第 3 章）。本章在 $p = 431 > 3$ 下工作，因此该判据直接适用。

在 $\mathbb{F}_{p^2}$ 上，超奇异 j 不变量的数量为 $\lfloor p/12 \rfloor + \varepsilon$，其中 $\varepsilon \in \\{0, 1, 2\\}$ 取决于 $p \bmod 12$（Silverman, 2009 定理 V.4.1c）。对于 $p = 431 \equiv 11 \pmod{12}$，$\lfloor 431/12 \rfloor = 35$ 且 $\varepsilon = 2$，总数为 37。

固定一个素数 $\ell \neq p$。$\ell$-同源图以 $\mathbb{F}_{p^2}$ 上的超奇异 j 不变量为顶点、以 $\ell$-同源为边。挠子群 $E[\ell] \cong (\mathbb{Z}/\ell\mathbb{Z})^2$ 恰好有 $\ell + 1$ 个阶为 $\ell$ 的循环子群（每个对应 $\mathbb{P}^1(\mathbb{F}_\ell)$ 的一个点），因此每个顶点有 $\ell + 1$ 条出边（Silverman, 2009 推论 III.6.4）。对于 $\ell = 2$，该图是 3-正则的；对于 $\ell = 3$，它是 4-正则的。

图 22.1 画出了本章起始顶点 $j = 1728 \equiv 4 \pmod{431}$ 处的局部 2-同源结构。这个顶点不是一般的。曲线 $E_0: y^2 = x^3 + x$ 具有额外自同构，因此它的三个阶为 2 的核并不能到达三个不同的邻居。核 $\langle(0,0)\rangle$ 返回一条与 $E_0$ 同构的曲线，即在 $j = 4$ 处的自环。$\mathbb{F}_{431^2}$ 上的两个核 $\langle(\pm i,0)\rangle$ 都到达 $j = 19$，形成一条双重点。

![p = 431 处特殊顶点 j = 1728（4 mod 431）的局部 2-同源结构。](../figures/ch22-fig1.svg)

*图 22.1。本章起始顶点 $j = 1728 \equiv 4 \pmod{431}$ 处的局部 2-同源结构，直接计算得出。核 $\langle(0,0)\rangle$ 产生一条与 $E_0: y^2 = x^3 + x$ 同构的曲线，画作自环；$\mathbb{F}_{431^2}$ 上的两个核 $\langle(\pm i,0)\rangle$ 都产生 $j = 19$，画作双重点。这个顶点不是一般的：$j = 1728$ 具有额外自同构，因此只有在按重数计边时，超奇异 2-同源图才是 3-正则的。一般顶点有三个不同的邻居。$p = 431$ 处的完整图有 37 个顶点，是一个 Ramanujan 扩张图（Voight, 2021 注记 41.2.14）。*

因此，超奇异 $\ell$-同源图只有在按重数计边时才是正则的。具有额外自同构的顶点，如 $j = 0$ 和 $j = 1728$，可能产生自环或平行边。一般顶点有三个不同的邻居。这种退化并不限于次数 2。同一个顶点有四个阶为 3 的核，却只到达两个不同的邻居，因此从这里开始的广度优先搜索的扩展速度比分支因子为四所预测的要慢（附录 D 练习 3）。

按重数计算时，该图的邻接矩阵是四元数代数的 Brandt 矩阵（Voight, 2021, sec. 42.3）。Brandt 图是 Ramanujan 图（Voight, 2021 注记 41.2.14）：除 $\pm(\ell + 1)$ 外的每个特征值的绝对值至多为 $2\sqrt{\ell}$，这是渐近最优的界。Pizer 对他的 Ramanujan 图也是这样陈述该界的（Pizer, 1990 定理 1），那些图来自其他四元数序，且没有带额外自同构的顶点（Pizer, 1990, sec. 2）。

超奇异 $\ell$-同源图还是连通的且非二部（Florit &amp; Smith, 2021, sec. 4.2），因此其上的随机游走迅速混合到平稳分布（Florit &amp; Smith, 2021 定理 4.9）。该分布在有额外自同构的顶点上除外是均匀的。对于均匀选取 $\ell + 1$ 个核之一的自然游走，一个顶点的平稳权重正比于其出度除以其约化自同构群的阶，因此 $j = 1728$ 携带一般顶点权重的一半，$j = 0$ 携带三分之一（Florit &amp; Smith, 2021 定理 4.9）。两个例外顶点都存在于 $p = 431$，因此“在所有 $j$ 不变量上均匀”是关于一般顶点的陈述。

遍历该图是高效的。仅给定起点和终点顶点，找出某人走过的路径被认为是困难的，找出两条给定曲线之间的任何同源也是如此。在 2026 年 7 月之前，第二个问题的最佳经典算法的运行时间为 $p^{1/2} (\log p)^{O(1)}$，后来的工作只改进了对数因子（Wesolowski, 2026, sec. 1）。中间相遇搜索在该时间内找到路径，但存储同样多；而 Delfs 和 Galbraith 的启发式算法需要很少内存，通常返回一个不是 $\ell$-同源路径的同源（Delfs &amp; Galbraith, 2016）。2026 年 7 月达到 $p^{1/3+o(1)}$ 的启发式算法以 $p^{1/3+o(1)}$ 的内存为代价，在 $\log p$ 中仍是指数级的（Wesolowski, 2026）。

### <a id="why-fp2mathbbf_p2fp2"></a>为什么是 $\mathbb{F}_{p^2}$？

曲线 $E_0: y^2 = x^3 + x$ 在 $\mathbb{F}_{431}$ 上有 $432 = 2^4 \cdot 3^3$ 个点。但完整的 $2^4$-挠子群 $E_0[16] \cong (\mathbb{Z}/16\mathbb{Z})^2$ 有 $256$ 个元素，其中大多数位于扩域 $\mathbb{F}_{431^2}$ 上。仅看在 $\mathbb{F}_{431}$ 上，2-挠是 ${% raw %}\\{{\mathcal{O}, (0,0)}\\}{% endraw %}$，阶为 2 的循环群（因为 $x^2 + 1$ 在模 431 下没有根，这是由于 $431 \equiv 3 \pmod{4}$）。

SIDH 需要完整的 $\ell^e$-挠的独立生成元来定义密钥交换。这迫使算术进入 $\mathbb{F}_{p^2}$。我们将 $\mathbb{F}_{p^2} = \mathbb{F}_p[i]/(i^2+1)$ 表示为元素对 $(a, b)$，意为 $a + bi$。

```python
p = 431


def fp2_mul(x, y, p):
    return ((x[0]*y[0] - x[1]*y[1]) % p,
            (x[0]*y[1] + x[1]*y[0]) % p)


def fp2_inv(x, p):
    norm = (x[0]*x[0] + x[1]*x[1]) % p
    inv_n = pow(norm, -1, p)
    return ((x[0]*inv_n) % p, ((-x[1])*inv_n) % p)


# Verify: i^2 = -1 in F_{431^2}.
i = (0, 1)
print(fp2_mul(i, i, p))
# ==> (430, 0)


# Verify: (3 + 5i)*(3 + 5i)^{-1} = 1.
z = (3, 5)
z_inv = fp2_inv(z, p)
print(fp2_mul(z, z_inv, p))
# ==> (1, 0)
```

结果 $(430, 0)$ 是 $-1 \bmod 431$，证实了 $i^2 = -1$。

### <a id="endomorphism-rings-preview"></a>自同态环（预览）

$\mathbb{F}_{p^2}$ 上超奇异曲线的自同态环是四元数代数 $B_{p,\infty}$ 中的一个极大序，该代数在 $p$ 和 $\infty$ 处分歧。Deuring 定理使反方向精确：$B_{p,\infty}$ 中极大序的共轭类对应于按 Galois 共轭取的超奇异 $j$ 不变量，即对应于数对 $\\{j, j^p\\}$，而非单个 $j$ 不变量（Deuring, 1941; Voight, 2021 引理 42.4.1）。第 23 章以 SQIsign 所需的形式陈述该定理，并在其上构建密钥生成与签名。

## <a id="building-sidh-from-scratch"></a>从零构建 SIDH

### <a id="elliptic-curve-arithmetic-over-fp2mathbbf_p2fp2"></a>$\mathbb{F}_{p^2}$ 上的椭圆曲线算术

第 4 章为 secp256k1（256 位素数域上的 $y^2 = x^3 + 7$）实现了点加法。该算术可推广到任意短 Weierstrass 曲线 $y^2 = x^3 + ax + b$，坐标位于 $\mathbb{F}_{p^2}$ 中。

```python
p = 431


def fp2_add(x, y, p):
    return ((x[0]+y[0]) % p, (x[1]+y[1]) % p)
def fp2_sub(x, y, p):
    return ((x[0]-y[0]) % p, (x[1]-y[1]) % p)
def fp2_mul(x, y, p):
    return ((x[0]*y[0]-x[1]*y[1]) % p, (x[0]*y[1]+x[1]*y[0]) % p)
def fp2_inv(x, p):
    norm = (x[0]*x[0]+x[1]*x[1]) % p
    return ((x[0]*pow(norm,-1,p)) % p, ((-x[1])*pow(norm,-1,p)) % p)
def fp2_neg(x, p):
    return ((-x[0]) % p, (-x[1]) % p)
def fp2_sqr(x, p):
    return ((x[0]*x[0]-x[1]*x[1]) % p, (2*x[0]*x[1]) % p)


def ec_add(P, Q, a, p):
    if P is None: return Q
    if Q is None: return P
    x1, y1 = P; x2, y2 = Q
    if x1[0]%p == x2[0]%p and x1[1]%p == x2[1]%p:
        ny2 = fp2_neg(y2, p)
        if y1[0]%p == ny2[0]%p and y1[1]%p == ny2[1]%p:
            return None
        num = fp2_add(fp2_mul((3,0), fp2_sqr(x1,p), p), a, p)
        den = fp2_mul((2,0), y1, p)
        lam = fp2_mul(num, fp2_inv(den,p), p)
    else:
        lam = fp2_mul(fp2_sub(y2,y1,p), fp2_inv(fp2_sub(x2,x1,p),p), p)
    x3 = fp2_sub(fp2_sub(fp2_sqr(lam,p), x1, p), x2, p)
    y3 = fp2_sub(fp2_mul(lam, fp2_sub(x1,x3,p), p), y1, p)
    return (x3, y3)


def ec_mul(k, P, a, p):
    R = None
    while k:
        if k & 1: R = ec_add(R, P, a, p)
        P = ec_add(P, P, a, p)
        k >>= 1
    return R


# E_0: y^2 = x^3 + x, with a = (1,0), b = (0,0) in F_{p^2}.
a0 = (1, 0)
G = ((13, 0), (290, 0))
print(ec_mul(432, G, a0, p))
# ==> None
```

### <a id="velus-formulas-over-fp2mathbbf_p2fp2"></a>$\mathbb{F}_{p^2}$ 上的 Velu 公式

Velu 的求值公式与域无关：处处替换为 $\mathbb{F}_{p^2}$ 运算即可。

```python
p = 431


def fp2_add(x, y, p):
    return ((x[0]+y[0]) % p, (x[1]+y[1]) % p)
def fp2_sub(x, y, p):
    return ((x[0]-y[0]) % p, (x[1]-y[1]) % p)
def fp2_mul(x, y, p):
    return ((x[0]*y[0]-x[1]*y[1]) % p, (x[0]*y[1]+x[1]*y[0]) % p)
def fp2_inv(x, p):
    norm = (x[0]*x[0]+x[1]*x[1]) % p
    return ((x[0]*pow(norm,-1,p)) % p, ((-x[1])*pow(norm,-1,p)) % p)
def fp2_neg(x, p):
    return ((-x[0]) % p, (-x[1]) % p)
def fp2_sqr(x, p):
    return ((x[0]*x[0]-x[1]*x[1]) % p, (2*x[0]*x[1]) % p)


def ec_add(P, Q, a, p):
    if P is None: return Q
    if Q is None: return P
    x1, y1 = P; x2, y2 = Q
    if x1[0]%p == x2[0]%p and x1[1]%p == x2[1]%p:
        ny2 = fp2_neg(y2, p)
        if y1[0]%p == ny2[0]%p and y1[1]%p == ny2[1]%p:
            return None
        num = fp2_add(fp2_mul((3,0), fp2_sqr(x1,p), p), a, p)
        den = fp2_mul((2,0), y1, p)
        lam = fp2_mul(num, fp2_inv(den,p), p)
    else:
        lam = fp2_mul(fp2_sub(y2,y1,p), fp2_inv(fp2_sub(x2,x1,p),p), p)
    x3 = fp2_sub(fp2_sub(fp2_sqr(lam,p), x1, p), x2, p)
    y3 = fp2_sub(fp2_mul(lam, fp2_sub(x1,x3,p), p), y1, p)
    return (x3, y3)


def ec_mul(k, P, a, p):
    R = None
    while k:
        if k & 1: R = ec_add(R, P, a, p)
        P = ec_add(P, P, a, p)
        k >>= 1
    return R


def velu_eval(Q, kernel, a, p):
    if Q is None: return None
    xQ, yQ = Q
    x_new, y_new = xQ, yQ
    for R in kernel:
        if R is None: continue
        xR, yR = R
        if xQ[0]%p == xR[0]%p and xQ[1]%p == xR[1]%p:
            return None
        QpR = ec_add(Q, R, a, p)
        if QpR is None: return None
        x_new = fp2_add(x_new, fp2_sub(QpR[0], xR, p), p)
        y_new = fp2_add(y_new, fp2_sub(QpR[1], yR, p), p)
    return (x_new, y_new)


a0 = (1, 0)
G = ((13, 0), (290, 0))
P3 = ec_mul(144, G, a0, p)   # order 3
P3_2 = ec_mul(2, P3, a0, p)
kernel_3 = [None, P3, P3_2]


phi_G = velu_eval(G, kernel_3, a0, p)
print(phi_G)
# ==> ((412, 0), (94, 0))


print(velu_eval(P3, kernel_3, a0, p))
# ==> None
```

### <a id="the-sidh-protocol"></a>SIDH 协议

SIDH（De Feo et al., 2014）是超奇异同源图上的一种 Diffie-Hellman 式密钥交换。设置如下：

- 固定一个素数 $p = f \cdot 2^{e_A} \cdot 3^{e_B} - 1$，通常带一个小余因子 $f$（本章的玩具中 $f = 1$，因此 $p = 2^4 \cdot 3^3 - 1 = 431$），以及 $\mathbb{F}_{p^2}$ 上的一条超奇异曲线 $E_0$。
- 固定分别生成 $E_0[2^{e_A}]$ 和 $E_0[3^{e_B}]$ 的挠基 $\\{P_A, Q_A\\}$ 与 $\\{P_B, Q_B\\}$。

Alice 选取秘密 $\alpha \in \\{0, \ldots, 2^{e_A}-1\\}$ 并计算：

1. 核生成元 $R_A = P_A + \alpha \cdot Q_A$（阶为 $2^{e_A}$）。
2. 同源 $\phi_A: E_0 \to E_A = E_0/\langle R_A \rangle$。
3. $E_A$ 上的挠像 $\phi_A(P_B)$ 与 $\phi_A(Q_B)$。

Alice 公布 $(E_A, \phi_A(P_B), \phi_A(Q_B))$。

Bob 选取秘密 $\beta$，对 3 的幂次挠做同样的操作，并公布

$$
(E_B, \phi_B(P_A), \phi_B(Q_A)).
$$

为推导共享秘密，Alice 利用 Bob 公布的数据计算 $j(E_B / \langle \phi_B(P_A) + \alpha \cdot \phi_B(Q_A) \rangle)$。Bob 计算 $j(E_A / \langle \phi_A(P_B) + \beta \cdot \phi_A(Q_B) \rangle)$。双方到达相同的 j 不变量。记 $R_A = P_A + \alpha Q_A$、$R_B = P_B + \beta Q_B$，则 Alice 的陪域为

$$
E_B / \langle \phi_B(R_A) \rangle \;\cong\; (E_0/\langle R_B \rangle) / \langle \phi_B(R_A) \rangle \;\cong\; E_0 / \langle R_A, R_B \rangle,
$$

而 Bob 的陪域同构于同一个 $E_0 / \langle R_A, R_B \rangle$。共享的商与两个核被取商的顺序无关（De Feo et al., 2014），这正是 Diffie-Hellman 类比成立的原因。

### <a id="walking-the-isogeny-chain"></a>遍历同源链

次数为 $\ell^e$ 的同源一步计算太昂贵（Velu 公式的代价为 $O(\ell^e)$）。取而代之，将其分解为 $e$ 个次数为 $\ell$ 的步骤。对于 Alice 的次数 $2^4 = 16$ 的同源：

1. 从阶为 16 的核生成元 $R_A$ 开始。
2. 第 0 步：计算 $8 \cdot R_A$（阶为 2）。以该核应用次数为 2 的 Velu 同源。将 $R_A$ 和挠点推过去。
3. 第 1 步：推送后的 $R_A$ 现在阶为 8。计算 $4 \cdot R_A$（阶为 2）。应用次数为 2 的 Velu。将所有内容推过去。
4. 第 2 步和第 3 步：重复。

经过 4 步后，累积的同源次数为 $2^4 = 16$。

```python
p = 431


def fp2_add(x, y, p):
    return ((x[0]+y[0]) % p, (x[1]+y[1]) % p)


def fp2_sub(x, y, p):
    return ((x[0]-y[0]) % p, (x[1]-y[1]) % p)


def fp2_mul(x, y, p):
    return ((x[0]*y[0]-x[1]*y[1]) % p, (x[0]*y[1]+x[1]*y[0]) % p)


def fp2_inv(x, p):
    norm = (x[0]*x[0]+x[1]*x[1]) % p
    inv_n = pow(norm, -1, p)
    return ((x[0]*inv_n) % p, ((-x[1])*inv_n) % p)


def fp2_neg(x, p):
    return ((-x[0]) % p, (-x[1]) % p)


def fp2_sqr(x, p):
    return ((x[0]*x[0]-x[1]*x[1]) % p, (2*x[0]*x[1]) % p)


def ec_add(P, Q, a, p):
    if P is None: return Q
    if Q is None: return P
    x1, y1 = P
    x2, y2 = Q
    if x1[0]%p == x2[0]%p and x1[1]%p == x2[1]%p:
        ny2 = fp2_neg(y2, p)
        if y1[0]%p == ny2[0]%p and y1[1]%p == ny2[1]%p:
            return None
        num = fp2_add(fp2_mul((3, 0), fp2_sqr(x1, p), p), a, p)
        den = fp2_mul((2, 0), y1, p)
        lam = fp2_mul(num, fp2_inv(den, p), p)
    else:
        num = fp2_sub(y2, y1, p)
        den = fp2_sub(x2, x1, p)
        lam = fp2_mul(num, fp2_inv(den, p), p)
    x3 = fp2_sub(fp2_sub(fp2_sqr(lam, p), x1, p), x2, p)
    y3 = fp2_sub(fp2_mul(lam, fp2_sub(x1, x3, p), p), y1, p)
    return (x3, y3)


def ec_mul(k, P, a, p):
    R = None
    while k:
        if k & 1: R = ec_add(R, P, a, p)
        P = ec_add(P, P, a, p)
        k >>= 1
    return R


def velu_eval(Q, kernel, a, p):
    if Q is None:
        return None
    xQ, yQ = Q
    x_new, y_new = xQ, yQ
    for R in kernel:
        if R is None:
            continue
        xR, yR = R
        if (xQ[0]%p == xR[0]%p and xQ[1]%p == xR[1]%p):
            return None
        QpR = ec_add(Q, R, a, p)
        if QpR is None:
            return None
        x_new = fp2_add(x_new, fp2_sub(QpR[0], xR, p), p)
        y_new = fp2_add(y_new, fp2_sub(QpR[1], yR, p), p)
    return (x_new, y_new)


def compute_kernel(gen, order, a, p):
    pts = [None]
    cur = gen
    for _ in range(1, order):
        pts.append(cur)
        cur = ec_add(cur, gen, a, p)
    return pts


def recover_curve(img1, img2, p):
    """Recover a', b' from two points on y^2 = x^3 + a'x + b'."""
    x1, y1 = img1
    x2, y2 = img2
    lhs1 = fp2_sub(fp2_sqr(y1, p), fp2_mul(fp2_sqr(x1, p), x1, p), p)
    lhs2 = fp2_sub(fp2_sqr(y2, p), fp2_mul(fp2_sqr(x2, p), x2, p), p)
    num = fp2_sub(lhs1, lhs2, p)
    den = fp2_sub(x1, x2, p)
    a_new = fp2_mul(num, fp2_inv(den, p), p)
    b_new = fp2_sub(lhs1, fp2_mul(a_new, x1, p), p)
    return a_new, b_new


def velu_step(kernel_gen, l, a, b, p, aux):
    kernel = compute_kernel(kernel_gen, l, a, p)
    pushed = [velu_eval(pt, kernel, a, p) for pt in aux]
    probes = [img for img in pushed if img is not None]
    # Need two points with distinct x-coords for curve recovery.
    # Remove duplicates by x-coordinate.
    unique = []
    seen_x = set()
    for pr in probes:
        key = (pr[0][0] % p, pr[0][1] % p)
        if key not in seen_x:
            seen_x.add(key)
            unique.append(pr)
    probes = unique
    if len(probes) < 2:
        for x_int in range(2, p):
            x = (x_int, 0)
            x3 = fp2_mul(fp2_sqr(x, p), x, p)
            rhs = fp2_add(fp2_add(x3, fp2_mul(a, x, p), p), b, p)
            if rhs[1] != 0: continue
            if rhs[0] == 0: continue
            if pow(rhs[0], (p-1)//2, p) != 1: continue
            y_int = pow(rhs[0], (p+1)//4, p)
            probe = ((x_int, 0), (y_int, 0))
            img = velu_eval(probe, kernel, a, p)
            if img is None: continue
            key = (img[0][0] % p, img[0][1] % p)
            if key in seen_x: continue
            seen_x.add(key)
            probes.append(img)
            if len(probes) >= 2: break
    a_new, b_new = recover_curve(probes[0], probes[1], p)
    return a_new, b_new, pushed


def walk_chain(kernel_gen, l, e, a, b, p, aux, probes=None):
    """Walk an l^e isogeny as e steps of degree l.


    *probes* are extra points pushed through for curve recovery only;
    they are not returned.
    """
    gen = kernel_gen
    a_cur, b_cur = a, b
    cur_aux = list(aux)
    if probes is None:
        probes = []
    cur_probes = list(probes)
    for step in range(e):
        remaining = e - step
        step_gen = ec_mul(l**(remaining-1), gen, a_cur, p)
        push = [gen] + cur_aux + cur_probes
        a_new, b_new, pushed = velu_step(
            step_gen, l, a_cur, b_cur, p, push)
        gen = pushed[0]
        cur_aux = pushed[1:1+len(cur_aux)]
        cur_probes = pushed[1+len(cur_aux):]
        a_cur, b_cur = a_new, b_new
    return a_cur, b_cur, cur_aux


# --- SIDH at p = 431 = 2^4 * 3^3 - 1 ---
a0 = (1, 0)
b0 = (0, 0)


# Torsion bases (precomputed, verified in test suite).
PA = ((372, 0), (48, 0))    # order 16
QA = ((178, 168), (190, 428))  # order 16, independent of PA
PB = ((123, 0), (396, 0))   # order 27
QB = ((128, 133), (47, 6))  # order 27, independent of PB


# Alice: alpha = 3.
alpha = 3
RA = ec_add(PA, ec_mul(alpha, QA, a0, p), a0, p)
a_A, b_A, aux_A = walk_chain(RA, 2, 4, a0, b0, p, [PB, QB])
phiA_PB, phiA_QB = aux_A


# Bob: beta = 5.
beta = 5
RB = ec_add(PB, ec_mul(beta, QB, a0, p), a0, p)
a_B, b_B, aux_B = walk_chain(RB, 3, 3, a0, b0, p, [PA, QA])
phiB_PA, phiB_QA = aux_B


# Alice derives the shared secret.
# Pass torsion images as probes for curve recovery.
kernel_alice = ec_add(
    phiB_PA, ec_mul(alpha, phiB_QA, a_B, p), a_B, p)
a_AB_a, b_AB_a, _ = walk_chain(
    kernel_alice, 2, 4, a_B, b_B, p, [],
    probes=[phiB_PA, phiB_QA])


def j_inv_fp2(a, b, p):
    a3 = fp2_mul(fp2_sqr(a, p), a, p)
    four_a3 = fp2_mul((4, 0), a3, p)
    b2 = fp2_sqr(b, p)
    denom = fp2_add(four_a3, fp2_mul((27, 0), b2, p), p)
    return fp2_mul(fp2_mul((1728, 0), four_a3, p), fp2_inv(denom, p), p)


j_alice = j_inv_fp2(a_AB_a, b_AB_a, p)


# Bob derives the shared secret.
kernel_bob = ec_add(
    phiA_PB, ec_mul(beta, phiA_QB, a_A, p), a_A, p)
a_AB_b, b_AB_b, _ = walk_chain(
    kernel_bob, 3, 3, a_A, b_A, p, [],
    probes=[phiA_PB, phiA_QB])
j_bob = j_inv_fp2(a_AB_b, b_AB_b, p)


print(f"j_alice = {j_alice}")
# ==> j_alice = (315, 132)
print(f"j_bob   = {j_bob}")
# ==> j_bob   = (315, 132)
print(f"Match: {j_alice == j_bob}")
# ==> Match: True
```

Alice 和 Bob 到达相同的 j 不变量 $(315, 132) \in \mathbb{F}_{431^2}$。共享秘密就是这个 j 不变量。

各方发送的公开数据是一条曲线（两个 $\mathbb{F}_{p^2}$ 元素 $a, b$）和两个挠像（四个 $\mathbb{F}_{p^2}$ 元素）。秘密是一个整数（$\alpha$ 或 $\beta$）。在真实的 SIKE 参数下（SIKEp434，NIST 级别 1），公钥为 330 字节（Jao et al., 2022）。

> **注意——实现说明**
>
> 这段代码用于学习，而非部署。它使用仿射坐标，每次点加法都带变时间模逆，存在数据相关分支，且没有公钥验证。生产用同源代码使用射影坐标或 Montgomery $x$-only 坐标，将求逆推迟到协议末尾，使用常数时间域算术、经过验证的公钥和优化的同源策略。玩具在畸形输入上会大声崩溃，这是有意设计的。对教学代码而言这是正确行为，但不能替代真实实现所需的验证。

## <a id="the-2022-break"></a>2022 年的攻破

### <a id="what-sidh-leaks"></a>SIDH 泄漏了什么

SIDH 公布的不仅是目标曲线 $E_A$。它还公布 $\phi_A(P_B)$ 和 $\phi_A(Q_B)$：Bob 的挠基在 Alice 秘密同源下的像。这一辅助数据对协议是必要的（Bob 需要它来计算共享秘密），但它冗余地编码了 Alice 的秘密。

Alice 的秘密是 $R_A = P_A + \alpha \cdot Q_A$ 中的系数 $\alpha$。一旦攻击者知道 $\alpha$，他们就能重构 $R_A$ 并计算共享秘密。公布的挠像 $\phi_A(P_B)$ 和 $\phi_A(Q_B)$ 编码了 $\phi_A$ 如何作用于 $3^{e_B}$-挠。由于 $\phi_A$ 由其核 $\langle R_A \rangle$ 决定，而核由 $\alpha$ 决定，挠像是 $\alpha$ 在公开的 $3^{e_B}$-挠群上的函数。

### <a id="the-castryck-decru-attack"></a>Castryck-Decru 攻击

2022 年 7 月，Castryck 和 Decru 证明，当起始曲线的自同态环已知时，这一辅助数据可在启发式多项式时间内实现密钥恢复，只差几个仅依赖系统参数的整数的因式分解（Castryck &amp; Decru, 2023）。随后 Robert 去掉了起始曲线条件和启发式：他的攻击仅凭挠像和已分解的光滑次数，就在多项式时间内运行（Robert, 2022）。该攻击使用三个要素：

**Kani 定理。** 阿贝尔曲面是椭圆曲线的二维类比（椭圆曲线是一维阿贝尔簇）。取椭圆曲线 $E_1, E_2$ 和一个反转 Weil 配对同构 $\psi: E_1[N] \to E_2[N]$。将乘积曲面 $E_1 \times E_2$ 对 $\psi$ 的图取商，得到一个到主极化曲面的 $(N, N)$-同源，该曲面要么是亏格 2 曲线的 Jacobi 簇，要么又是椭圆曲线的乘积（Kani, 1997, sec. 1）。Kani 判据用 $E_1$ 与 $E_2$ 之间的同源来说明是哪一种（Kani, 1997 定理 2.6）。

**Richelot 同源。** 阿贝尔曲面（亏格 2 曲线或椭圆曲线的乘积）之间的同源可以显式计算。Richelot 同源是 Velu 公式的亏格 2 类比。

**分解。** Castryck 和 Decru 攻击 Bob 的密钥。Bob 公布的 Alice 的 $2^{e_A}$-挠基像，使攻击者能对密钥的猜测部分构建 $N = 2^{e_A}$ 的 $\psi$。随后该 $(N, N)$-同源以压倒性的概率是一步粘合后接一串 Richelot 同源，攻击者检查其最后一步是否分裂为椭圆曲线的乘积（Castryck &amp; Decru, 2023）。错误的猜测几乎从不如此，因此攻击者逐次猜测恢复密钥。Alice 的 $\alpha$ 可以用同样的方式恢复，使用 $(3, 3)$-同源链（Castryck &amp; Decru, 2023）。

在任一种分析下，攻击都在 $\log p$ 的多项式时间内运行。它不需要量子计算。

挠像相当于在 Bob 的 $3^{e_B}$-挠子群的两个独立生成元处求值 Alice 的秘密同源。它们合起来比单纯的同源问题更紧地确定了核。通过上述 Frey-Kani 粘合，它们让攻击者可以检验对 $\alpha$ 的猜测，从而在多项式时间内恢复它。

### <a id="what-does-not-break"></a>什么未被攻破

Castryck-Decru 攻击针对的是 SIDH 的协议设计。它不适用于省略挠像公开的同源问题。

**CSIDH**（Castryck et al., 2018）使用已经定义在 $\mathbb{F}_p$ 上的超奇异曲线。每条这样的曲线有一个 $\mathbb{F}_p$-有理自同态序，该序的类群是交换群，作用于共享它的曲线的 $\mathbb{F}_p$-同构类（Castryck et al., 2018, sec. 3）。公钥是单条曲线。不公布任何挠像。该攻击不适用。

**SQIsign**（第 23 章）是签名方案，不是密钥交换。签名本身就是同源，而不是在秘密同源下取得的一对挠像。第 2 轮的 SQIsign 确实公布挠点像，但只公布公开响应同源 $\phi_{\mathsf{rsp}}$ 的像，以便验证者可以求值它（The SQIsign Team, 2025, sec. 1.3）。它从不公布秘密同源在挠基上的作用，而这正是 Castryck-Decru 攻击所需的数据，因此该攻击在这里没有输入（第 23 章给出了完整的第 2 轮协议几何）。SQIsign 的安全性建立在超奇异曲线的自同态环问题上，是给对手提供提示的变体（The SQIsign Team, 2025, sec. 1.1）。

不含辅助挠数据的超奇异同源问题仍然困难。对于一般超奇异图，已知最佳经典算法在 2026 年之前所需时间为 $p^{1/2} (\log p)^{O(1)}$（Wesolowski, 2026, sec. 1）。2026 年 7 月，Wesolowski 给出了一个在 $p^{1/3+o(1)}$ 时间和内存下的启发式算法，在 $\log p$ 中仍是指数级的，SQIsign 团队的第 3 轮规范为其自身参数计入了该算法（The SQIsign Team, 2026, sec. 8.2; Wesolowski, 2026）。2026 年 9 月和 10 月的预印本在无需启发式的情况下达到同样的界（Delgado, 2026; Ouyang et al., 2026）。定义在 $\mathbb{F}_p$ 上的曲线容许更快的、利用结构的游走，同样是指数级的（Delfs &amp; Galbraith, 2016）。

在广义 Riemann 假设下，Biasse、Jao 和 Sankar 的量子算法对一般问题的复杂度为 $\tilde{O}(p^{1/4})$，这把经典 $p^{1/2}$ 界的指数减半，在 $\log p$ 中仍是指数级的（Biasse et al., 2014 定理 1）。第 3 轮规范仍将其视为既定的量子攻击（The SQIsign Team, 2026, sec. 8.2.1）。截至 2026 年 10 月 19 日，尚不知道多项式时间（Shor 式）的量子算法。

### <a id="timeline"></a>时间线

- **1997：** Couveignes 首次提出基于同源的密码系统（Castryck et al., 2018, sec. 1; Couveignes, 1997）。该手稿私下流传，直到 2006 年才张贴在 ePrint 上。
- **2004：** Rostovtsev 和 Stolbunov 在 Stolbunov 的硕士论文中各自独立地在普通曲线上重新发现了群作用方法（Castryck et al., 2018, sec. 1）。他们的联合论文于 2006 年出现在 ePrint 上（Rostovtsev &amp; Stolbunov, 2006）。Castryck 等人后来将其改编到超奇异曲线上，成为 CSIDH（Castryck et al., 2018）。
- **2011：** Jao 和 De Feo 提出 SIDH，这是第一个高效的基于同源的密钥交换（2014 年与 Plût 一起以期刊形式发表）（De Feo et al., 2014）。
- **2017：** 基于 SIDH 的 SIKE（Supersingular Isogeny Key Encapsulation）被提交到 NIST 的 PQC 标准化流程。
- **2022 年 7 月至 8 月：** Castryck 和 Decru 发表对 SIDH 的密钥恢复攻击，当起始曲线的自同态环已知时为启发式多项式时间（Castryck &amp; Decru, 2023）。Maino 和 Martindale 独立地发现了一种对起始曲线没有条件的次指数攻击（Maino &amp; Martindale, 2022）。Robert 给出了对任意起始曲线的多项式时间攻击，且证明不依赖启发式（Robert, 2022）。
- **2022 年 9 月：** SIKE 团队提交了日期为 2022 年 9 月 15 日的第四轮提案，其唯一改动是一段后记，声明 SIKE 和 SIDH 不安全，不应使用（Jao et al., 2022）。团队给出的提交而非撤回的理由是，收尾记录应当把这次攻破放在不知情用户会看到的地方。SIKE 不再是一个可行的标准化候选。
- **2025 年 3 月：** NIST IR 8545 结束第四轮：HQC 被选中标准化，作为基于编码的后备 KEM；SIKE 作为唯一的基于同源的第四轮候选，未被选中（National Institute of Standards and Technology, 2025）。

SIDH 的发表与 Castryck-Decru 攻击之间相隔十一年。SIKE 在攻击到来之前已经历了五年的 NIST 评估。

## <a id="tradeoffs-isogenies-lattices-and-codes"></a>权衡：同源、格与编码

| 属性 | SIDH/SIKE | SQIsign（级别 1） | ML-KEM-512 | HQC-1 |
| --- | --- | --- | --- | --- |
| 类型 | KEM | 签名 | KEM | KEM |
| NIST 状态 | 已攻破（2022） | 附加签名第 3 轮候选 | FIPS 203 | 已入选（2025） |
| 公钥 | 330 B | 83 B | 800 B | 2,241 B |
| 密文/签名 | 346 B | 200 B | 768 B | 4,433 B |
| pk + ct/签名 | 676 B | 283 B | 1,568 B | 6,674 B |
| 假设 | SIDH 挠点辅助同源（已攻破） | EndRing（带提示变体） | Module-LWE | QCSD |
| 首次提出 | 2011 | 2020 | 2017（作为 Kyber） | 2016 |
| 量子状态 | 已被经典攻击攻破（2022） | 无已知多项式时间量子攻击 | 无已知多项式时间量子攻击 | 无已知多项式时间量子攻击 |

来源：SIDH/SIKE（Jao et al., 2022）、SQIsign（The SQIsign Team, 2026 表 1）、ML-KEM（National Institute of Standards and Technology, 2024）、HQC（Gaborit et al., 2026）。ML-KEM 一列的首次提出日期是 CRYSTALS-Kyber 的日期，来自原始论文（Bos et al., 2018）。FIPS 203 §1.1 只记录 ML-KEM 源自第三轮 Kyber 提交，未给出日期。HQC 的首次提出日期是引入该方案的论文的日期，该论文于 2016 年 12 月 16 日张贴（Aguilar et al., 2016）。

基于同源的设计可以产生非常小的公钥和签名。在当前的 NIST 附加签名候选中，SQIsign 具有最小的公钥加签名合计大小：级别 1 为 283 字节，比任何基于格或基于编码的签名替代方案都小。权衡在于假设的成熟度：基于同源的密码学在主要的 PQC 家族中密码学记录最短，而 SIDH 的攻破表明，协议特定的辅助数据可以使一个原本看似合理的困难假设失效。CSIDH 仍然成立，但尚未提交给 NIST。SQIsign 是 NIST 附加签名评估轨道中的第 3 轮候选（National Institute of Standards and Technology, 2026）。

这里的 SQIsign 大小和计时来自第 3 轮规范，即 2026 年 9 月 1 日的 3.0 版（The SQIsign Team, 2026）。2025 年 7 月的第 2 轮规范具有 65 字节的密钥和 148 字节的签名（The SQIsign Team, 2025）。增加主要来自更大的素数，这是为上述 $p^{1/3+o(1)}$ 算法付出的代价，部分来自响应同源的新分布，它为签名增加了 16 字节（The SQIsign Team, 2026, sec. 1.4 和 5.2）。SQIsign 的安全性建立在自同态环问题上，是其 EUF-CMA 证明所归约到的带提示变体。第 23 章展开细节。

签名延迟是第二个权衡：第 3 轮 SQIsign 规范报告，优化后的 64 位 Intel 实现在 Intel Core i7-13700K 上以 3.4 GHz 标称时钟运行，每次签名约 28 ms，每次验证约 3.6 ms（The SQIsign Team, 2026 表 2）。在高吞吐量的一层区块链上，逐笔交易签名以微秒量级运行，因此 28 ms 使 SQIsign 对高吞吐量逐笔交易签名缺乏吸引力，但并未断然排除它：钱包的签名需求、其并行性以及验证者的工作量是不同的约束，第 23 章划了同样的界线。第 23 章讨论延迟可接受的治理密钥场景。

第 23 章从零构建 SQIsign，使用本章的同源图连同四元数代数。它接续了密码分析一节留下的两条线索。Deuring 对应——上文预览为极大序的共轭类与超奇异 $j$ 不变量的 Galois 共轭对之间的双射——成为让签名者连接两条曲线、同时既不泄漏秘密曲线也不泄漏其自同态环的机械。而让 SQIsign 在 Castryck-Decru 攻击下幸存的区别——公布公开响应同源的点像，但从不公布秘密同源的像——成为验证者检查的承诺-挑战-响应方阵。

## <a id="exercises"></a>练习

**练习 1.** 找出 $\mathbb{F}_{431}$ 上 $E_0: y^2 = x^3 + x$ 的所有 2 阶点。（提示：2-挠点满足 $y = 0$，因此解 $x^3 + x = 0 \bmod 431$。）$E_0$ 在 $\mathbb{F}_{431^2}$ 上有多少个 2-挠点？

**练习 2.** 从 $E_0$ 出发，沿 3-同源图走 4 步。每一步在当前曲线上选择一个 3-挠点，计算次数为 3 的 Velu 同源，并记录目标的 j 不变量。这次游走在 4 步内是否会重访任何 j 不变量？

**练习 3.** 使用公式 $\lfloor p/12 \rfloor + \varepsilon$ 计算 $\mathbb{F}_{431^2}$ 上超奇异 j 不变量的数量。修正项 $\varepsilon$ 取决于 $p \bmod 12$：当 $p \equiv 1$ 时为 0，当 $p \equiv 5$ 或 $7$ 时为 1，当 $p \equiv 11 \pmod{12}$ 时为 2。通过枚举从 $j = 1728$ 出发经反复 3-同源可达的所有 j 不变量来验证。

**练习 4.** 用两句话解释为什么 Castryck-Decru 攻击不适用于 CSIDH。

**练习 5.**（较难）验证 $p' = 2^5 \cdot 3^3 - 1 = 863$ 是素数。$\mathbb{F}_{863}$ 上的曲线 $E_0: y^2 = x^3 + x$ 有 $864 = 2^5 \cdot 3^3$ 个点。在这个素数下，Alice 的同源链有多少步？Bob 有多少步？

这些练习的完整解答与编辑注记见[附录 D 第 22 章](../appendix-d-solutions/ch22)。另一条轨道用于重建而非阅读：包 `exercises/ch22-isogenies` 将本章教授的每个函数替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch22`，将你的版本对照证明参考实现的那套测试进行评分。

## <a id="references"></a>参考文献

- <a id="bib-aguilarblazydeneuvilleetal2016"></a>Aguilar, C., Blazy, O., Deneuville, J.-C., Gaborit, P., &amp; Zémor, G. (2016). *Efficient Encryption from Random Quasi-Cyclic Codes*. arXiv:1612.05572v1 &#91;cs.CR&#93;. [https://arxiv.org/abs/1612.05572v1](https://arxiv.org/abs/1612.05572v1)
- <a id="bib-biassejaosankar2014"></a>Biasse, J.-F., Jao, D., &amp; Sankar, A. (2014). A quantum algorithm for computing isogenies between supersingular elliptic curves. *Progress in Cryptology – INDOCRYPT 2014*, *8885*, 428–442. [https://doi.org/10.1007/978-3-319-13039-2\_25](https://doi.org/10.1007/978-3-319-13039-2_25)
- <a id="bib-kyberoriginal2018"></a>Bos, J., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schanck, J. M., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2018). CRYSTALS-Kyber: A CCA-Secure Module-Lattice-Based KEM. *2018 IEEE European Symposium on Security and Privacy (EuroS&amp;P)*, 353–367. [https://doi.org/10.1109/EuroSP.2018.00032](https://doi.org/10.1109/EuroSP.2018.00032)
- <a id="bib-castryckdecru2023"></a>Castryck, W., &amp; Decru, T. (2023). An efficient key recovery attack on SIDH. *Advances in Cryptology – EUROCRYPT 2023, Part V*, *14008*, 423–447. [https://doi.org/10.1007/978-3-031-30589-4\_15](https://doi.org/10.1007/978-3-031-30589-4_15)
- <a id="bib-csidh2018"></a>Castryck, W., Lange, T., Martindale, C., Panny, L., &amp; Renes, J. (2018). CSIDH: An efficient post-quantum commutative group action. *Advances in Cryptology – ASIACRYPT 2018, Part III*, *11274*, 395–427. [https://doi.org/10.1007/978-3-030-03332-3\_15](https://doi.org/10.1007/978-3-030-03332-3_15)
- <a id="bib-couveignes1997"></a>Couveignes, J.-M. (1997). *Hard homogeneous spaces*. Cryptology ePrint Archive, Paper 2006/291. [https://eprint.iacr.org/2006/291](https://eprint.iacr.org/2006/291)
- <a id="bib-defeojaoplut2014"></a>De Feo, L., Jao, D., &amp; Plût, J. (2014). Towards quantum-resistant cryptosystems from supersingular elliptic curve isogenies. *Journal of Mathematical Cryptology*, *8*(3), 209–247. [https://doi.org/10.1515/jmc-2012-0015](https://doi.org/10.1515/jmc-2012-0015)
- <a id="bib-delfsgalbraith2016"></a>Delfs, C., &amp; Galbraith, S. D. (2016). Computing isogenies between supersingular elliptic curves over 𝔽<sub>p</sub>. *Designs, Codes and Cryptography*, *78*(2), 425–440. [https://doi.org/10.1007/s10623-014-0010-1](https://doi.org/10.1007/s10623-014-0010-1)
- <a id="bib-delgado2026"></a>Delgado, J. L. (2026). *The Supersingular Isogeny Problem in Time and Memory p<sup>1/3+o(1)</sup>, Unconditionally*. arXiv:2609.22018. [https://arxiv.org/abs/2609.22018](https://arxiv.org/abs/2609.22018)
- <a id="bib-deuring1941"></a>Deuring, M. (1941). Die Typen der Multiplikatorenringe elliptischer Funk\\-tion\\-enkörper. *Abhandlungen Aus Dem Mathematischen Seminar Der Universität Hamburg*, *14*, 197–272. [https://doi.org/10.1007/BF02940746](https://doi.org/10.1007/BF02940746)
- <a id="bib-floritsmith2021"></a>Florit, E., &amp; Smith, B. (2021). *Automorphisms and isogeny graphs of abelian varieties, with applications to the superspecial Richelot isogeny graph*. arXiv 2101.00919v3. [https://arxiv.org/abs/2101.00919v3](https://arxiv.org/abs/2101.00919v3)
- <a id="bib-hqcspec2026"></a>Gaborit, P., Aguilar-Melchor, C., Aragon, N., Bettaieb, S., Bidoux, L., Blazy, O., Deneuville, J.-C., Persichetti, E., Zémor, G., Bos, J., Dion, A., Lacan, J., Robert, J.-M., Véron, P., Barreto, P. S. L. M., Ghosh, S., Gueron, S., Güneysu, T., Misoczki, R., … Vasseur, V. (2026). *HQC: Hamming Quasi-Cyclic*. [https://pqc-hqc.org/doc/hqc\_specifications\_2026\_10\_12.pdf](https://pqc-hqc.org/doc/hqc_specifications_2026_10_12.pdf)
- <a id="bib-sikespec2020"></a>Jao, D., Azarderakhsh, R., Campagna, M., Costello, C., De Feo, L., Hess, B., Hutchinson, A., Jalali, A., Karabina, K., Koziel, B., LaMacchia, B., Longa, P., Naehrig, M., Pereira, G., Renes, J., Soukharev, V., &amp; Urbanik, D. (2022). *Supersingular Isogeny Key Encapsulation*. NIST PQC Round 4 final submission, 15 September 2022. [https://sike.org/files/SIDH-spec.pdf](https://sike.org/files/SIDH-spec.pdf)
- <a id="bib-kani1997"></a>Kani, E. (1997). The number of curves of genus two with elliptic differentials. *Journal Für Die Reine Und Angewandte Mathematik*, *485*, 93–121. [https://doi.org/10.1515/crll.1997.485.93](https://doi.org/10.1515/crll.1997.485.93)
- <a id="bib-mainomartindale2022"></a>Maino, L., &amp; Martindale, C. (2022). *An attack on SIDH with arbitrary starting curve*. Cryptology ePrint Archive, Paper 2022/1026. [https://eprint.iacr.org/2022/1026](https://eprint.iacr.org/2022/1026)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_ir_8545"></a>National Institute of Standards and Technology. (2025). *Status Report on the Fourth Round of the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8545). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8545](https://doi.org/10.6028/NIST.IR.8545)
- <a id="bib-nist_ir_8610"></a>National Institute of Standards and Technology. (2026). *Status Report on the Second Round of the Additional Digital Signature Schemes for the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8610). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8610](https://doi.org/10.6028/NIST.IR.8610)
- <a id="bib-ouyangweixu2026"></a>Ouyang, Y., Wei, W., &amp; Xu, Z. (2026). *Smoothness of Shortest Isogenies to Frobenius Conjugates*. arXiv:2610.21488. [https://arxiv.org/abs/2610.21488](https://arxiv.org/abs/2610.21488)
- <a id="bib-pizer1990"></a>Pizer, A. K. (1990). Ramanujan graphs and Hecke operators. *Bulletin of the American Mathematical Society*, *23*(1), 127–137. [https://doi.org/10.1090/S0273-0979-1990-15918-X](https://doi.org/10.1090/S0273-0979-1990-15918-X)
- <a id="bib-robert2022"></a>Robert, D. (2022). *Breaking SIDH in polynomial time*. Cryptology ePrint Archive, Paper 2022/1038. [https://eprint.iacr.org/2022/1038](https://eprint.iacr.org/2022/1038)
- <a id="bib-rostovtsevstolbunov2006"></a>Rostovtsev, A., &amp; Stolbunov, A. (2006). *Public-key cryptosystem based on isogenies*. Cryptology ePrint Archive, Paper 2006/145. [https://eprint.iacr.org/2006/145](https://eprint.iacr.org/2006/145)
- <a id="bib-silverman2009"></a>Silverman, J. H. (2009). *The Arithmetic of Elliptic Curves* (2nd ed., Vol. 106). Springer. [https://doi.org/10.1007/978-0-387-09494-6](https://doi.org/10.1007/978-0-387-09494-6)
- <a id="bib-sqisignr2"></a>The SQIsign Team. (2025). *SQIsign: Algorithm Specifications and Supporting Documentation (Version 2.0.1)*. NIST Post-Quantum Cryptography Additional Signatures, Round 2 submission. [https://sqisign.org/spec/sqisign-20250707.pdf](https://sqisign.org/spec/sqisign-20250707.pdf)
- <a id="bib-sqisignr3"></a>The SQIsign Team. (2026). *SQIsign: Algorithm Specifications and Supporting Documentation (Version 3.0)*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://sqisign.org/spec/sqisign-20260901.pdf](https://sqisign.org/spec/sqisign-20260901.pdf)
- <a id="bib-velu1971"></a>Vélu, J. (1971). Isogénies entre courbes elliptiques. *Comptes Rendus de l’Académie Des Sciences, Série A*, *273*, 238–241. [https://gallica.bnf.fr/ark:/12148/bpt6k56191248/f52](https://gallica.bnf.fr/ark:/12148/bpt6k56191248/f52)
- <a id="bib-voight2021"></a>Voight, J. (2021). *Quaternion Algebras* (Vol. 288). Springer. [https://doi.org/10.1007/978-3-030-56694-4](https://doi.org/10.1007/978-3-030-56694-4)
- <a id="bib-wesolowski2026"></a>Wesolowski, B. (2026). *The supersingular isogeny problem in time and memory p<sup>1/3+o(1)</sup>*. Cryptology ePrint Archive, Paper 2026/1486. [https://eprint.iacr.org/2026/1486](https://eprint.iacr.org/2026/1486)

---

**← 上一页：** [第 21 章：HQC，一个教学用实现](ch21-hqc-from-scratch) ｜ **下一页：** [第 23 章：玩具设定下的 SQIsign](ch23-sqisign-from-scratch) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
