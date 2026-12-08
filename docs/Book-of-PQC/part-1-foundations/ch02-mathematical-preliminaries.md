---
title: Chapter-2-Mathematical-Preliminaries
parent: Part-1-Foundations
---

# <a id="_top"></a>第 2 章：数学预备知识 

[首页](../index) › [第一部分：基础](index) › 第 2 章：数学预备知识

## 本页目录

- [一个反复出现的计算](#a-calculation-that-reappears)
- [模 n 的整数](#integers-modulo-n)
  - [模幂运算](#modular-exponentiation)
  - [扩展欧几里得算法](#the-extended-euclidean-algorithm)
- [有限域](#finite-fields)
- [多项式环与商环](#polynomial-rings-and-quotient-rings)
  - [有限域上的多项式](#polynomials-over-a-finite-field)
  - [多项式约简](#polynomial-reduction)
- [向量、矩阵与基](#vectors-matrices-and-bases)
  - [有限域上的高斯消元](#gaussian-elimination-over-a-finite-field)
- [何时使用哪种工具](#when-to-reach-for-which-tool)
- [第 2 章在哪里结束，第 3 章从哪里接续](#where-chapter-2-ends-and-chapter-3-picks-up)
- [练习](#exercises)
- [参考文献](#references)

本书中后量子密码学里代数内容较多的部分反复使用四类代数对象：模 $n$ 的整数、有限域、多项式商环，以及这些环上的向量或矩阵。基于格的方案（第二部分）、基于编码的方案（第四部分）以及后量子零知识层（第六部分）都会用到这套工具箱。基于哈希的签名（第三部分）不会。它们构建在哈希函数和默克尔树之上，第 14 章会按自身的语境引入它们所需的一小部分原语。第 2 章定义每一类代数对象，陈述后文会引用的那一两个定理，并用 Python 实现基本运算。希望验证自己具备假定背景的读者应参阅[预备知识](../prerequisites)。

本章每个代码块都是自包含的，可独立运行：本章的代码块验证器在一个全新的 Python 命名空间中运行每个代码块，因此每个依赖先前辅助函数的代码块都会在顶部重新陈述该函数。将单个代码块复制到文件中的读者会得到一个无需任何外部导入即可运行的脚本。末尾的 `# ==>` 标记是由 `tools/verify_code_blocks.py` 检查的预期输出断言。任何辅助函数都没有错误处理。给定错误输入的辅助函数会大声崩溃，这是玩具实现所期望的行为。断言被用作对前置条件的叙述，而非错误恢复。

## <a id="a-calculation-that-reappears"></a>一个反复出现的计算

有一种计算主导了后续章节对整数的操作：将一个底数提升到大幂次，并对结果取模。下面是出现的最小实例。取素数 13 和底数 7，计算 $7^{200} \bmod 13$。

Python 内置的 `pow` 通过反复平方在对指数对数级的时间内完成这一点：

```python
direct = pow(7, 200, 13)
print(direct)
# ==> 3
```

本章打印的每个 Python 代码块也是配套仓库 `chapter-code/ch02/` 下的独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式和它们运行的环境。

费马小定理给出一个捷径（Shoup, 2009）。对于任意素数 $p$ 和任意不被 $p$ 整除的整数 $a$，$a^{p-1} \equiv 1 \pmod{p}$。对于 $p = 13$ 和 $a = 7$，这意味着 $7^{12} \equiv 1 \pmod{13}$。由于 $200 = 16 \cdot 12 + 8$，指数 $200$ 模 12 塌缩为 8，因此 $7^{200} \equiv 7^{8} \pmod{13}$：

```python
by_fermat = pow(7, 8, 13)
print(by_fermat)
# ==> 3
```

两条路径返回 $\mathbb{Z}/13\mathbb{Z}$ 中的同一个元素，因为它们通过不同路径计算同一件事。本章余下的一切都是在更丰富的代数环境中小心进行这类计算的机制。模 $n$ 的整数是第一个环境。有限域、多项式商环以及这些环上的矩阵是清单的其余部分。

## <a id="integers-modulo-n"></a>模 n 的整数

固定一个正整数 $n$。两个整数 $a$ 与 $b$ 模 $n$ 同余，记作 $a \equiv b \pmod{n}$，当且仅当 $n$ 整除 $a - b$。同余下的等价类集合是 $\mathbb{Z}/n\mathbb{Z}$，即模 $n$ 的整数。加法与乘法无需修改即可传递到等价类，因此 $\mathbb{Z}/n\mathbb{Z}$ 是一个带单位的交换环（Shoup, 2009）。

$\mathbb{Z}/n\mathbb{Z}$ 中的元素 $a$ 是单位（具有乘法逆元），当且仅当 $\gcd(a, n) = 1$。扩展欧几里得算法计算 $\gcd(a, n)$，并给出满足 $a x + n y = \gcd(a, n)$ 的整数 $x$ 与 $y$。当 $\gcd(a, n) = 1$ 时，将系数 $x$ 模 $n$ 约简即为 $a$ 的逆元（Shoup, 2009）。下面的代码实现了这一点。

数论章节中会出现两个关于幂的定理。费马小定理指出，对于素数 $p$ 和不被 $p$ 整除的整数 $a$，$a^{p-1} \equiv 1 \pmod{p}$（Shoup, 2009）。欧拉推广指出，对于 $n \geq 2$ 和任意满足 $\gcd(a, n) = 1$ 的 $a$，$a^{\varphi(n)} \equiv 1 \pmod{n}$（Shoup, 2009）。函数 $\varphi(n)$ 是满足 $1 \leq a \leq n$ 且 $\gcd(a, n) = 1$ 的整数 $a$ 的个数。对于素数 $p$，计数 $\varphi(p)$ 等于 $p - 1$，欧拉定理便退化为费马小定理。

中国剩余定理一次处理多个模数。设 $n_1, n_2, \ldots, n_k$ 两两互素，令 $n$ 为它们的乘积。将 $a$ 映到元组 $(a \bmod n_1, \ldots, a \bmod n_k)$ 的映射 $\mathbb{Z}/n\mathbb{Z} \to (\mathbb{Z}/n_1\mathbb{Z}) \times \cdots \times (\mathbb{Z}/n_k\mathbb{Z})$ 是一个环同构（Shoup, 2009）。具体而言，$\mathbb{Z}/n\mathbb{Z}$ 中的算术变成各个因子 $\mathbb{Z}/n_i\mathbb{Z}$ 中并行的算术，而反向映射则从各因子中的像重新组装出 $\mathbb{Z}/n\mathbb{Z}$ 中的结果。

快速幂（反复平方）通过从低位到高位遍历指数的二进制表示，在 $O(\log k)$ 次模乘内计算 $a^k \bmod n$（Shoup, 2009）。第 4 章用它构建玩具 RSA，第 9 章用它把本原单位根提升到数论变换所需的各次幂。

### <a id="modular-exponentiation"></a>模幂运算

通过反复平方，将一个底数提升到非负指数并模 $n$。循环从低位到高位遍历指数，每一步对运行的底数求平方，并在当前位为 1 时将其乘入结果。

```python
def mod_pow(base, exponent, modulus):
    assert exponent >= 0, "exponent must be non-negative"
    assert modulus >= 1, "modulus must be at least 1"
    result = 1 % modulus
    base = base % modulus
    while exponent > 0:
        if exponent % 2 == 1:
            result = (result * base) % modulus
        base = (base * base) % modulus
        exponent //= 2
    return result


# 7^200 mod 13, matching the opening calculation.
print(mod_pow(7, 200, 13))
# ==> 3
```

Python 内置的 `pow(base, exponent, modulus)` 以更细致的 C 实现完成同样的计算，后续章节凡在速度重要之处都使用它。此处显式的版本旨在展示内置实现内部在做什么。

### <a id="the-extended-euclidean-algorithm"></a>扩展欧几里得算法

给定非负整数 $a$ 与 $b$，求它们的最大公因数 $g$，以及满足 $a x + b y = g$ 的系数 $x$ 与 $y$。当 $b = 0$ 时，gcd 为 $a$，平凡的系数 $(1, 0)$ 即可；否则，对 $(b, a \bmod b)$ 递归求解，并通过通常的替换重新组合系数。非负性是真正的前置条件，而非形式要求：在负数参数上，递归可能以负值触底并返回负的 $g$。`mod_inv` 不受影响，因为它在调用前会将参数模 $n$ 约简。

```python
def ext_gcd(a, b):
    if b == 0:
        return a, 1, 0
    g, x1, y1 = ext_gcd(b, a % b)
    return g, y1, x1 - (a // b) * y1


def mod_inv(a, modulus):
    assert modulus > 1, "modulus must be greater than 1"
    g, x, _ = ext_gcd(a % modulus, modulus)
    assert g == 1, "inverse does not exist: a and modulus share a factor"
    return x % modulus


# Compute 17^-1 modulo 43 and verify the inverse.
inverse = mod_inv(17, 43)
product = (17 * inverse) % 43
print(inverse)
print(product)
# ==> 38
# ==> 1
```

`assert` 是叙述，而非错误处理。它为玩具读者标记一个前置条件。生产实现会抛出特定异常，但一个在无效输入上悄悄返回垃圾的玩具辅助函数会教出错误的教训。

## <a id="finite-fields"></a>有限域

当 $n$ 是素数 $p$ 时，$\mathbb{Z}/p\mathbb{Z}$ 的每个非零元素都有乘法逆元，因此 $\mathbb{Z}/p\mathbb{Z}$ 是一个域。将其视为域时写作 $\mathbb{F}_p$，并用 $\mathbb{F}_p^{\ast}$ 表示其非零元素在乘法下的集合。

$\mathbb{F}_p^{\ast}$ 是一个阶为 $p - 1$ 的循环群（Lidl &amp; Niederreiter, 1997 中的定理 2.8）。循环意味着存在一个元素 $g$，使得 $\mathbb{F}_p$ 的每个非零元素都等于某个整数 $i \in \\{0, 1, \ldots, p - 2\\}$ 对应的 $g^i$。这样的 $g$ 称为 $\mathbb{F}_p^{\ast}$ 的一个本原元或生成元。对于本书使用的具体素数，生成元可通过试算找到，练习 2 为 $p = 17$ 演示了这一过程。

> **注记——Artin 猜想，以及没有它时已知什么**
>
> Artin 猜想预测，固定的整数 $g$ 对正密度的素数、从而对无穷多个素数，是原根。它适用于任何既不是 $-1$ 也不是完全平方数的 $g$，其中包括 $g = 2$。这两个排除都是必然的：$-1$ 的阶为 2，而完全平方数是二次剩余，因此其阶整除 $(p - 1)/2$。Hooley 在广义黎曼假设下证明了该猜想（Hooley, 1967）。无条件地看，情况要弱得多。Gupta 与 Murty 证明，由三个素数构造出的十三个数组成的集合中，必有一个数在无穷多个素数模下是原根（Gupta &amp; Murty, 1984）。Heath-Brown 将数量从十三个收紧到三个：$2$、$3$ 或 $5$ 中至少有一个成立。该证明并未指明是哪一个（Heath-Brown, 1986）。目前，没有任何单个显式底数——包括 $g = 2$——被无条件地已知在无穷多个素数模下是原根（Fan &amp; Pollack, 2025; Moree, 2012）。

素域 $\mathbb{F}_p$ 是第二部分从零构建的唯一有限域。第 11 章的部分数论变换在 $\mathbb{Z}_q$ 的二次扩张中进行计算，该章在需要之处引入它们。形如 $\mathbb{F}_{2^m}$ 的有限域也存在，并出现在第 20 章的 Classic McEliece 讨论中。它们被构造为 $\mathbb{F}_2[x] / (f(x))$，其中 $f$ 是次数为 $m$ 的不可约多项式，这是下一小节中多项式商构造的一个实例（Lidl &amp; Niederreiter, 1997 中的定理 1.61 与推论 2.11）。第 20 章将该域写作 $\mathrm{GF}(2^m)$，其中 $m$ 是扩张次数，该域有 $2^m$ 个元素。Goppa 码的维数参数 $k$ 是一个独立的量，位于码的层面，而非域的层面。

## <a id="polynomial-rings-and-quotient-rings"></a>多项式环与商环

固定一个素数 $p$。多项式环 $\mathbb{F}_p[x]$ 是系数在 $\mathbb{F}_p$ 中的一元多项式集合，按通常的多项式加法与乘法运算。$\mathbb{F}_p[x]$ 是一个欧几里得整环：对于 $\mathbb{F}_p[x]$ 中任意 $f, g$ 且 $g$ 非零，存在唯一的 $q, r \in \mathbb{F}_p[x]$，满足 $\deg(r) < \deg(g)$ 且 $f = q g + r$（Lang, 2002; Shoup, 2009）。按约定，零多项式的次数为 $-\infty$，这正是使零余数满足该界的原因。求 $q$ 与 $r$ 就是多项式长除法，下面的代码实现了它。

当 $q$ 是素数时，符号 $\mathbb{Z}_q$、$\mathbb{Z}/q\mathbb{Z}$ 和 $\mathbb{F}_q$ 都指同一个域。本书遵循 NIST 格规范中使用的约定：当模数是某个方案参数集所用的整数 $q$ 时写作 $\mathbb{Z}_q$，当素数 $p$ 是泛指时写作 $\mathbb{F}_p$。

给定 $\mathbb{F}_p[x]$ 中次数为 $k$ 的多项式 $f$，商环 $\mathbb{F}_p[x] / (f(x))$ 由模 $f$ 的多项式等价类组成。每个类的典范代表元是通过对 $f$ 做长除法取余得到的次数严格小于 $k$ 的多项式。商中的加法与乘法在 $\mathbb{F}_p[x]$ 中执行，然后模 $f$ 约简（Lang, 2002）。

当 $f$ 在 $\mathbb{F}_p$ 上不可约时，$\mathbb{F}_p[x] / (f(x))$ 的每个非零元素都有乘法逆元，商是一个有 $p^k$ 个元素的域（Lidl &amp; Niederreiter, 1997 中的定理 1.61）。有限域 $\mathbb{F}_{p^k}$ 就是这样构造的。当 $f$ 非恒定且可约时，商仍然是一个带单位的交换环，但它不是域，且有零因子。它仍可用于算术。

第二部分的基于格方案在形如 $\mathbb{Z}_q[x] / (x^n + 1)$ 的商环中工作，其中 $q$ 是素数，$n$ 是 2 的幂。当 $n$ 是 2 的幂时，$x^n + 1$ 是分圆多项式 $\Phi_{2n}(x)$，商是次数小于 $n$ 的多项式的负循环环，其中 $x^n$ 被等同于 $-1$。然后选择参数 $q$，使该环中的乘法允许高效的数论变换。

ML-KEM 使用 $q = 3329$ 和 $n = 256$（National Institute of Standards and Technology, 2024）。素数 3329 满足 $q - 1 = 2^8 \cdot 13$。因此 $\mathbb{Z}_q$ 含有一个本原的 $256$ 次单位根，但不含本原的 $512$ 次单位根。多项式 $x^{256} + 1$ 在 $\mathbb{Z}_q$ 上分解为 128 个二次不可约多项式，而不是 256 个线性因子（FIPS 203 §4.3，等式 4.10）（National Institute of Standards and Technology, 2024）。第 9 章推导这种部分分裂背后的条件，第 11 章构建相应的变换。

对第 2 章而言，知道 $\mathbb{F}_p[x] / (f(x))$ 是一个环、其元素是有界次数的多项式、乘法是先做普通多项式乘法再模 $f$ 约简，就足够了。图 2.1 展示了 $n = 4$ 时负循环情形下的这种约简。

![模 x^4 + 1 的约简](../figures/ch02-fig1.svg)

*图 2.1。模 $x^4 + 1$ 的约简。两个三次多项式的乘积占据七个系数槽。越过次数 3 的三个槽以翻转的符号折回到次数 0、1 和 2，这正是该环具有负循环性质的原因。*

### <a id="polynomials-over-a-finite-field"></a>有限域上的多项式

将多项式表示为按升幂排列的系数列表，因此列表 `[2, 1, 3]` 表示 $2 + x + 3 x^2$。乘法是教科书式的 $O(n^2)$ 双重循环。结果次数至多为 $\deg(f) + \deg(g)$，每一项在累加时都模 $p$ 约简。第 9 章针对 ML-KEM 使用的特定环用数论变换取代它，但此处的朴素版本才是第二部分其余论述假定读者心中所想的。

```python
def poly_mul(f, g, p):
    result = [0] * (len(f) + len(g) - 1)
    for i, a in enumerate(f):
        for j, b in enumerate(g):
            result[i + j] = (result[i + j] + a * b) % p
    return result


# Multiply (2 + x) by (3 + x^2) in F_5[x].
f = [2, 1]
g = [3, 0, 1]
print(poly_mul(f, g, 5))
# ==> [1, 3, 2, 1]
```

常数项为 $2 \cdot 3 \equiv 1 \pmod{5}$。$x$ 的系数为 $2 \cdot 0 + 1 \cdot 3 = 3$。$x^2$ 的系数为 $2 \cdot 1 + 1 \cdot 0 = 2$。$x^3$ 的系数为 $1 \cdot 1 = 1$。将列表读回多项式，得到 $\mathbb{F}_5[x]$ 中的 $1 + 3 x + 2 x^2 + x^3$。

### <a id="polynomial-reduction"></a>多项式约简

在 $\mathbb{F}_p$ 上用首一多项式 $f$ 对多项式 $a$ 做长除法，产生一个满足 $\deg(r) < \deg(f)$ 的余数 $r$。反复剥去 $a$ 的最高系数，从尾部减去 $f$ 的适当倍数，并丢弃现在为零的最高系数。为简单起见，该辅助函数假设 $f$ 是首一的；生产辅助函数会先除以首项系数以处理一般情形。第一行将每个传入系数模 $p$ 约简，因此传入未约简整数的调用者会得到落在 $\\{0, \ldots, p-1\\}$ 中的系数。这与典范代表元并不相同，因为末尾的零系数仍然留在原位。

```python
def poly_mul(f, g, p):
    result = [0] * (len(f) + len(g) - 1)
    for i, a in enumerate(f):
        for j, b in enumerate(g):
            result[i + j] = (result[i + j] + a * b) % p
    return result


def poly_mod(a, f, p):
    assert f[-1] == 1, "poly_mod requires f to be monic"
    a = [c % p for c in a]
    deg_f = len(f) - 1
    while len(a) - 1 >= deg_f:
        lead = a[-1]
        if lead != 0:
            for i in range(deg_f + 1):
                a[-1 - i] = (a[-1 - i] - lead * f[deg_f - i]) % p
        a.pop()
    return a


# In F_7[x], reduce (1 + x + x^3) * (2 + x^2) modulo x^3 + x + 1.
# Any multiple of the modulus reduces to the zero polynomial.
f_mod = [1, 1, 0, 1]
g = [2, 0, 1]
product = poly_mul(f_mod, g, 7)
print(poly_mod(product, f_mod, 7))
# ==> [0, 0, 0]
```

按构造，模数是乘积的因子，因此余数为零多项式。`poly_mod` 不会裁剪末尾的零系数，因此零多项式返回为 `[0, 0, 0]`，而不是更短的 `[0]` 或 `[]`。想要最短表示的调用者必须自行裁剪结果。

## <a id="vectors-matrices-and-bases"></a>向量、矩阵与基

$\mathbb{F}_p^n$ 中的向量是来自 $\mathbb{F}_p$ 的 $n$ 个元素的有序元组。$\mathbb{F}_p$ 上的 $m$ 乘 $n$ 矩阵是一个由 $\mathbb{F}_p$ 元素组成的矩形阵列，有 $m$ 行 $n$ 列。加法按分量进行；标量乘法将每一项乘以 $\mathbb{F}_p$ 中一个固定元素；矩阵乘法是通常的行乘列规则。这些运算使 $\mathbb{F}_p^n$ 成为 $\mathbb{F}_p$ 上的向量空间（Dummit &amp; Foote, 2004）。

线性代数中的两个概念会带入后续章节。第一个是秩。矩阵 $A$ 的秩是其行空间的维数。等价地，它是其列空间的维数。这两个维数相等，即使当 $A$ 是矩形时行空间与列空间位于不同的环境向量空间中。通过行变换进行的高斯消元将 $A$ 化为简化行阶梯形而不改变其秩。秩是化简后非零行的数目（Dummit &amp; Foote, 2004）。下面的代码实现了该算法。

第二个是基。$\mathbb{F}_p^n$ 的一个基是一组 $n$ 个向量，它们张成 $\mathbb{F}_p^n$ 且线性无关。在域上，每个张成集都包含一个基，每个线性无关集都可扩张为一个基（Dummit &amp; Foote, 2004）。在不是域的 $\mathbb{Z}$ 上，“基”一词有一个更窄的含义，与整数格的结构相关。第 7 章完整地展开那个更窄的含义；对于本章，“$\mathbb{F}_p$ 上的基”是唯一在范围内的版本。

$\mathbb{F}_p$ 上的标准点积定义了一个对称双线性型，编码理论通常称之为内积，并且它在算法中被使用（例如在线性码的伴随式计算中）。它不是正定的：有限域没有相容的序关系，非零向量可以自正交。在 $\mathbb{F}_2$ 上，非零向量 $(1, 1)$ 的自内积为 $1 \cdot 1 + 1 \cdot 1 = 0$。真正保留下来的是编码理论所需的部分。正交性与正交补仍然有定义，这正是校验矩阵所依赖的。第 19 章在建立线性码时会回到 $\mathbb{F}_2$ 上的这个型。

### <a id="gaussian-elimination-over-a-finite-field"></a>有限域上的高斯消元

通过一次处理一列，将 $\mathbb{F}_p$ 上的矩阵化为简化行阶梯形。矩阵的秩是算法放置的主元数目。在域上这很直接，因为每个非零标量都可逆。在不是域的环上，算法会以有启发性的方式失效。格与基于编码的章节都会以更精细的形式回到行约简。在主元归一化步骤中，此代码块使用 `pow(a, p - 2, p)` 作为模逆，因为模数是素数，费马小定理一行就给出逆元。这等价于前一个代码块中扩展欧几里得式的 `mod_inv`。当已知模数为素数时，费马形式只是更短。

```python
def gauss_eliminate(matrix, p):
    assert p > 1, "p must be prime; this helper does not test primality"
    m = [row[:] for row in matrix]
    rows = len(m)
    cols = len(m[0]) if m else 0
    rank = 0
    for col in range(cols):
        pivot = None
        for r in range(rank, rows):
            if m[r][col] % p != 0:
                pivot = r
                break
        if pivot is None:
            continue
        m[rank], m[pivot] = m[pivot], m[rank]
        # Fermat: for prime p, the inverse of a nonzero element is a^(p-2).
        inv = pow(m[rank][col], p - 2, p)
        m[rank] = [(x * inv) % p for x in m[rank]]
        for r in range(rows):
            if r != rank and m[r][col] % p != 0:
                factor = m[r][col]
                m[r] = [(m[r][c] - factor * m[rank][c]) % p for c in range(cols)]
        rank += 1
    return m, rank


matrix = [
    [1, 2, 3],
    [0, 1, 4],
    [2, 0, 0],
]
reduced, rank = gauss_eliminate(matrix, 5)
for row in reduced:
    print(row)
print("rank =", rank)
# ==> [1, 0, 0]
# ==> [0, 1, 4]
# ==> [0, 0, 0]
# ==> rank = 2
```

输入的第三行是第一行加第二行的两倍，全部在 $\mathbb{F}_5$ 中：$2 \cdot [1, 2, 3] + [0, 1, 4] = [2, 5, 10] \equiv [2, 0, 0] \pmod{5}$。因此这三行张成一个二维子空间，算法正确地报告秩为 2，第三行约简为零。

## <a id="when-to-reach-for-which-tool"></a>何时使用哪种工具

本章的四类代数对象各自在本书后面的部分中有其归宿。

| 对象 | 适用场景 | 章节 |
| --- | --- | --- |
| 模 $n$ 的整数 | 经典 RSA 与经典 Diffie-Hellman | 第 4 章（玩具 RSA）和第 5 章（玩具 Diffie-Hellman），两者都是随后后量子章节的对照物 |
| 有限域与多项式商环 | 基于格的方案：ML-KEM 工作所在的环 $\mathbb{Z}_q[x] / (x^n + 1)$，其中数论变换给出快速的乘法算法 | 第 9 章 |
| $\mathbb{F}_2$ 上的矩阵 | 基于编码的方案：作为 $\mathbb{F}_2^n$ 子空间的线性码、Classic McEliece 中在扩张域 $\mathbb{F}_{2^m}$ 上的二进制 Goppa 码，以及 HQC——其安全性依赖于准循环伴随式译码，即同一译码问题的结构化变体 | 第 19 章（线性码）、第 20 章（Classic McEliece）、第 21 章（HQC） |
| $\mathbb{Z}$ 上的线性代数 | 格章节：将格视为 $\mathbb{R}^n$ 中一组基的整数组合，然后是基归约 | 第 7 章（构建格）、第 13 章（基归约） |

第三部分中基于哈希的签名完全在这个地图之外：它们需要哈希函数和默克尔树，而不是环或矩阵。

## <a id="where-chapter-2-ends-and-chapter-3-picks-up"></a>第 2 章在哪里结束，第 3 章从哪里接续

本章回答了“对象是什么，如何在其上进行计算”。它没有说明为什么有人要在其上构建密码系统。第 3 章提出另一个问题：给定这些对象，它们之上的哪些计算问题被认为困难，尤其是对量子对手而言困难。

从本章到第 3 章的映射是部分的。第 3 章四个家族中的两个直接建立在上述代数之上：格中的短向量与近向量，以及随机线性码的伴随式译码。第三个建立在超奇异椭圆曲线上的同源与自同态环问题之上，这些问题并非由此处定义的任何内容构建。第 3 章就地定义它所需的词汇，并将完整结构留到第 22 章。第四个完全不需要本章的代数，而是建立在哈希函数的原像与碰撞性质之上。

## <a id="exercises"></a>练习

1. 使用本章的 `mod_pow` 辅助函数计算 $7^{200} \bmod 13$。通过计算 $7^{8} \bmod 13$ 来验证答案（费马小定理指出 $7^{12} \equiv 1 \pmod{13}$，且 $200 = 16 \cdot 12 + 8$，因此指数模 12 约简为 8）。确认两个答案一致，并说明共同的答案是什么。
2. 求 $\mathbb{F}_{17}^{\ast}$ 的一个生成元。先试 $g = 2$：计算 $2^1, 2^2, \ldots, 2^{16}$ 模 17，并检查该序列是否恰好一次命中 $\mathbb{F}_{17}$ 的每个非零元素。如果 $g = 2$ 不行，试 $g = 3$，再试 $g = 5$，依此类推。为你找到的第一个生成元写出完整的幂序列。
3. 编写一个 Python 函数，返回 $\mathbb{F}_p[x]$ 中多项式在 $\mathbb{F}_p$ 中的所有根，方法是在 $\mathbb{F}_p$ 的每个元素上依次求值。将该函数应用于 $\mathbb{F}_7$ 上的 $f(x) = x^3 + x + 1$。列出 $f(0), f(1), \ldots, f(6)$ 模 7 的值。域上次数为 2 或 3 的多项式不可约，当且仅当它在域中没有根。（此类多项式的任何真因式分解都会包含一个线性因子，而线性因子对应根。）说明 $f$ 是否不可约，并根据这些值论证答案。该等价关系不延伸到次数 4 及以上：$\mathbb{F}_3$ 上的 $(x^2 + 1)^2$ 可约，但在 $\mathbb{F}_3$ 中没有根。
4. 将本章的 `gauss_eliminate` 辅助函数应用于 4 乘 4 矩阵

   ```plaintext
   [[1, 2, 3, 4],
    [2, 3, 4, 5],
    [3, 4, 5, 6],
    [4, 5, 6, 7]]
   ```

   在 $\mathbb{F}_7$ 上。说明该矩阵的秩，并用一句话根据原矩阵各行之间的线性依赖关系解释秩为什么是这样。提示：这些行构成一个等差数列。

这些练习的详解与编辑说明见 [附录 D 第 2 章](../appendix-d-solutions/ch02)。另有一条重建而非阅读的赛道：包 `exercises/ch02-algebra` 将本章讲授的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch02`，将你的版本与证明参考实现正确的测试套件进行评分。

## <a id="references"></a>参考文献

- <a id="bib-dummitfoote2004"></a>Dummit, D. S., &amp; Foote, R. M. (2004). *Abstract Algebra* (3rd ed.). Wiley. [https://www.wiley.com/en-us/Abstract+Algebra,+3rd+Edition-p-9780471433347](https://www.wiley.com/en-us/Abstract+Algebra,+3rd+Edition-p-9780471433347)
- <a id="bib-fanpollack2025"></a>Fan, K. (Steve), &amp; Pollack, P. (2025). Counting primes with a given primitive root, uniformly. *Mathematika*, *71*(4), e70055. [https://doi.org/10.1112/mtk.70055](https://doi.org/10.1112/mtk.70055)
- <a id="bib-guptamurty1984"></a>Gupta, R., &amp; Murty, M. R. (1984). A remark on Artin’s conjecture. *Inventiones Mathematicae*, *78*, 127–130. [https://doi.org/10.1007/BF01388719](https://doi.org/10.1007/BF01388719)
- <a id="bib-heathbrown1986"></a>Heath-Brown, D. R. (1986). Artin’s conjecture for primitive roots. *Quarterly Journal of Mathematics*, *37*(1), 27–38. [https://doi.org/10.1093/qmath/37.1.27](https://doi.org/10.1093/qmath/37.1.27)
- <a id="bib-hooley1967"></a>Hooley, C. (1967). On Artin’s conjecture. *Journal Für Die Reine Und Angewandte Mathematik*, *225*, 209–220. [https://doi.org/10.1515/crll.1967.225.209](https://doi.org/10.1515/crll.1967.225.209)
- <a id="bib-lang2002"></a>Lang, S. (2002). *Algebra* (Revised 3rd, Vol. 211). Springer. [https://link.springer.com/book/10.1007/978-1-4613-0041-0](https://link.springer.com/book/10.1007/978-1-4613-0041-0)
- <a id="bib-lidlniederreiter1997"></a>Lidl, R., &amp; Niederreiter, H. (1997). *Finite Fields* (2nd ed., Vol. 20). Cambridge University Press. [https://www.cambridge.org/core/books/finite-fields/75BDAA74ABAE713196E718392B9E5E72](https://www.cambridge.org/core/books/finite-fields/75BDAA74ABAE713196E718392B9E5E72)
- <a id="bib-moree2012"></a>Moree, P. (2012). Artin’s primitive root conjecture: a survey. *Integers*, *12*(6), 1305–1416. [https://doi.org/10.1515/integers-2012-0043](https://doi.org/10.1515/integers-2012-0043)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-shoup2009"></a>Shoup, V. (2009). *A Computational Introduction to Number Theory and Algebra* (2nd ed.). Cambridge University Press. [https://doi.org/10.1017/cbo9780511814549](https://doi.org/10.1017/cbo9780511814549)

---

**← 上一页：** [第 1 章：量子威胁](ch01-the-quantum-threat) ｜ **下一页：** [第 3 章：困难问题一览](ch03-hard-problems-at-a-glance) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：Aug 29, 2026*
