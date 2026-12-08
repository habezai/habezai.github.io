---
title: Chapter-8-The-LWE-Problem
parent: Part-2-Lattices
---

# <a id="_top"></a>第 8 章：LWE 问题

[首页](../index) › [第二部分：基于格的密码学](index) › 第 8 章：LWE 问题

## 本页目录

- [一个简单的线性方程组，但有个陷阱](#a-simple-linear-system-with-a-catch)
- [搜索 LWE 与判定 LWE](#search-lwe-and-decisional-lwe)
- [用 Python 采样 LWE 实例](#sampling-lwe-instances-in-python)
- [噪声为何使其困难](#why-noise-makes-it-hard)
- [格上的 LWE](#lwe-on-a-lattice)
- [第二部分内部的权衡](#tradeoffs-inside-part-ii)
- [练习](#exercises)
- [参考文献](#references)

带误差学习问题，即 LWE，是 $\mathbb{Z}_q$ 上的一个线性方程组，但有一个陷阱。求解者给定一个矩阵 $A$ 以及向量 $b = A s + e$，其中 $s$ 是未知秘密，$e$ 是小的随机扰动。没有扰动时，高斯消元可在 $O(m n^2)$ 次域运算内恢复 $s$，问题不过是第一周的线性代数练习。有了扰动，同样的算法在几乎每个输入上都会明显地失败。噪声是 LWE 族困难性的来源。ML-KEM 建立在相关的结构化 Module-LWE 问题之上：其 K-PKE 分量在 $R_q^k$ 上公布形如 $(A, A s + e)$ 的含噪模块方程，秘密与误差都很小，采自中心二项分布（National Institute of Standards and Technology, 2024a; Regev, 2009）。

## <a id="a-simple-linear-system-with-a-catch"></a>一个简单的线性方程组，但有个陷阱

固定 $q = 17$、秘密 $s = (4, 7) \in \mathbb{Z}_{17}^2$ 以及样本矩阵

$$
A = \begin{pmatrix} 3 & 5 \\ 2 & 1 \\ 7 & 4 \end{pmatrix}.
$$

在普通整数算术下计算 $A s$ 得到 $(47, 15, 56)$，模 $17$ 约化后为 $b_{\text{clean}} = (13, 15, 5)$。看到对 $(A, b_{\text{clean}})$ 的对手，只要选取 $A$ 中任意两行使所得的 $2 \times 2$ 子矩阵在模 $17$ 下可逆，然后对该块求逆，就能恢复 $s$。前两行给出子矩阵

$$
\begin{pmatrix} 3 & 5 \\ 2 & 1 \end{pmatrix}
$$

其行列式为 $3 \cdot 1 - 5 \cdot 2 = -7 \equiv 10 \pmod{17}$，逆行列式为 $10^{-1} = 12 \pmod{17}$（因为 $10 \cdot 12 = 120 = 7 \cdot 17 + 1$）。对 $b_{\text{clean}}$ 的前两个分量应用 $2 \times 2$ 伴随矩阵，即可精确恢复秘密，而方程组的第三行作为冗余校验成立。

```python
import numpy as np


q = 17
A = np.array([[3, 5], [2, 1], [7, 4]], dtype=np.int64)
s_true = np.array([4, 7], dtype=np.int64)
b_clean = (A @ s_true) % q


def solve_2x2_mod_q(A_top, b_top, q):
    a, b, c, d = (
        int(A_top[0, 0]), int(A_top[0, 1]),
        int(A_top[1, 0]), int(A_top[1, 1]),
    )
    det = (a * d - b * c) % q
    det_inv = pow(det, -1, q)
    adj = np.array([[d, -b], [-c, a]], dtype=np.int64)
    return (det_inv * (adj @ b_top)) % q


s_recovered = solve_2x2_mod_q(A[:2], b_clean[:2], q)
row3_residual = int((A[2] @ s_recovered - b_clean[2]) % q)


print("b_clean =", b_clean.tolist())
# ==> b_clean = [13, 15, 5]
print("s_recovered (clean) =", s_recovered.tolist())
# ==> s_recovered (clean) = [4, 7]
print("row 3 residual =", row3_residual)
# ==> row 3 residual = 0
```

本章打印的每个 Python 代码块，也都在配套仓库中作为独立文件存在，位于 `chapter-code/ch08/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了如何克隆仓库以及这些代码所运行的环境。

现在引入陷阱。把 $b_{\text{clean}}$ 换成 $b = b_{\text{clean}} + e$，其中 $e = (1, 0, -2)$ 是一个小误差向量。修改后的右端为 $b = (14, 15, 3)$，按对称代表元看，每个分量与干净值至多相差两个单位。不知道 $e$ 的对手对前两行运行同样的 $2 \times 2$ 求逆过程。除输入的一个分量外，算术完全相同，输出的是 $\mathbb{Z}_{17}^2$ 中的一个向量。恢复出的秘密是 $(16, 0)$，而不是 $(4, 7)$，第三行的残差也不再为零。

```python
import numpy as np


q = 17
A = np.array([[3, 5], [2, 1], [7, 4]], dtype=np.int64)
s_true = np.array([4, 7], dtype=np.int64)
b_clean = (A @ s_true) % q
e = np.array([1, 0, -2], dtype=np.int64)
b_noisy = (b_clean + e) % q


def solve_2x2_mod_q(A_top, b_top, q):
    a, b, c, d = (
        int(A_top[0, 0]), int(A_top[0, 1]),
        int(A_top[1, 0]), int(A_top[1, 1]),
    )
    det = (a * d - b * c) % q
    det_inv = pow(det, -1, q)
    adj = np.array([[d, -b], [-c, a]], dtype=np.int64)
    return (det_inv * (adj @ b_top)) % q


s_recovered = solve_2x2_mod_q(A[:2], b_noisy[:2], q)
row3_residual = int((A[2] @ s_recovered - b_noisy[2]) % q)


print("b_noisy =", b_noisy.tolist())
# ==> b_noisy = [14, 15, 3]
print("s_recovered (noisy) =", s_recovered.tolist())
# ==> s_recovered (noisy) = [16, 0]
print("row 3 residual =", row3_residual)
# ==> row 3 residual = 7
```

关于这种失效模式，有两点可以推广到一般问题。第一，恢复出的秘密并不接近真实秘密：$(16, 0)$ 与 $(4, 7)$ 两个坐标都不一致。求解器返回的是 $s$ 加上“对误差的前两个分量作用 $A$ 的左上 $2 \times 2$ 块之逆”所得的结果，而这个逆把 $(1, 0)$ 映到 $(12, 10) \equiv (-5, -7) \pmod{17}$。偏移量是误差的线性函数，但乘以逆并不保证小误差仍然小，这里就不是。第二，第三行的残差不再被迫为零。误差通过 $2 \times 2$ 求逆传播，形成一个被打乱的投影，它没有任何结构性理由消失；在更大的随机实例上，对这类线性求解器而言，残差的行为就像误差的一个无结构投影。这两点正是 $m > n$ 的 LWE 无法仅靠线性代数求解的原因。

## <a id="search-lwe-and-decisional-lwe"></a>搜索 LWE 与判定 LWE

一个 LWE 实例由参数元组 $(n, q, m, \chi)$ 决定。整数 $n \geq 1$ 是秘密维数，$q \geq 2$ 是模数，$m \geq n$ 是样本数，$\chi$ 是 $\mathbb{Z}$ 上的一个分布，其样本是称为误差（error）或噪声（noise）的小整数。本章中，$\chi$ 是 $\\{-B, -B+1, \ldots, B\\}$ 上的均匀分布，其中噪声界 $B$ 为非负整数。

**搜索 LWE**。固定参数元组 $(n, q, m, \chi)$ 并独立抽取三样东西：$A \in \mathbb{Z}_q^{m \times n}$ 均匀，$s \in \mathbb{Z}_q^n$ 均匀，以及 $e \in \mathbb{Z}_q^m$，其每个分量抽自 $\chi$ 并模 $q$ 约化。令 $b = A s + e \pmod q$。搜索 LWE 问题就是在仅给定 $(A, b)$ 的情况下恢复 $s$（Regev, 2009）。

对手的输入是 $(A, b)$ 以及参数；秘密 $s$ 与误差 $e$ 是隐藏的。求解者的优势是它输出真实 $s$ 的概率，随机性取自 $A$、$s$ 与 $e$ 的随机选择。当 $m$ 与 $q$ 都是 $n$ 的多项式时，面对第 13 章所述的最佳已知经典与量子攻击，该问题被认为困难。噪声 $\chi$ 必须足够宽以挫败线性代数，同时又足够窄，使得建立在 LWE 之上的方案中诚实解密者仍能恢复秘密消息（Regev, 2009）。

> **注 — 为什么本章固定样本数**
>
> 限制 $m \geq n$ 并非 LWE 每个抽象定义的一部分，后者常被表述为 $m$ 无界的样本预言机问题。本章固定一个有限的超定样本矩阵，是因为下文“格上的 LWE”一节中的 $q$ 元格 $\Lambda_q(A)$ 直接由 $A$ 构造。

**判定 LWE**。给定相同的参数元组，判定 LWE 问题向求解者呈现一个以相等概率抽自两个分布之一的对 $(A, b)$。在 LWE 一侧，$b = A s + e \pmod q$，其中 $A$、$s$、$e$ 按搜索 LWE 抽取。在均匀一侧，$b$ 是 $\mathbb{Z}_q^m$ 中与 $A$ 独立的均匀随机元素。求解者必须判定是哪一种（Regev, 2009）。

判定 LWE 是密码学安全核心的区分博弈。建立在 LWE 上的 IND-CPA 安全加密方案，在区分博弈中至多只能泄露可忽略的优势。当方案像第 10 章对 Regev 方案那样带有安全性证明时，对方案的任何区分攻击都意味着对底层问题的区分攻击。当 $q$ 为素数且为 $n$ 的多项式时，这两种表述被证明等价，归约见下文“噪声为何使其困难”一节（Regev, 2009）。

> **注 — 哪一种误差分布**
>
> LWE 文献中反复出现三种误差分布，三者扮演相同的概念角色：它们产生小误差。
>
> | 误差分布 | 出现之处 |
> | --- | --- |
> | $\bar\Psi_\alpha$，环面上连续高斯分布按模 $q$ 离散化 | Regev 的原始构造，以及本章稍后陈述的最坏情况归约（Regev, 2009） |
> | 中心二项分布 | ML-KEM，规定于 FIPS 203，且可在常数时间内高效采样（Avanzi et al., 2021, sec. 1.5）；第 11 章构建该采样器（National Institute of Standards and Technology, 2024a） |
> | $\\{-B, \ldots, B\\}$ 上的均匀分布 | 本章的玩具代码，其小支撑集使每个误差都能用眼读出 |
>
> 它们在定理层面并不能互换。Regev 的最坏情况归约是针对由高斯导出的误差分布陈述的（Regev, 2009, sec. 1），而 ML-KEM 的 IND-CPA 论证使用中心二项分布（Avanzi et al., 2021, sec. 4.3）。具体攻击估计与形式化归约各自带有与分布相关的常数。

关于误差分布有一个细节对本章余下部分很重要。当误差 $e$ 按模 $q$ 约化到规范区间 $[0, q)$ 后，$\chi$ 中一个很小的分量在原始数值上可能看起来很大。例如 $q = 97$、噪声界 $B = 1$ 时，分量 $e_i = -1$ 在规范代表元中存为 $96$。当 $q$ 为奇数时，求解者可以转到对称代表元 $\\{-(q-1)/2, \ldots, (q-1)/2\\}$ 来恢复短形式；更一般地，任何长度为 $q$ 的中心区间都可以。下文每一处“误差是短的”的说法，指的都是对称代表元。

## <a id="sampling-lwe-instances-in-python"></a>用 Python 采样 LWE 实例

固定玩具参数 $(n, q, m, B) = (4, 97, 8, 1)$。模数为素数，使得 $\mathbb{Z}_q$ 中每个非零元素都可逆。维数 $n$ 与 $m$ 足够小，使每个操作都在微秒内完成。噪声界 $B = 1$ 把误差分布限制在三个值 $\\{-1, 0, 1\\}$ 上，读者可以手工跟踪。完整包位于 `solutions/ch08-lwe/`。下面的片段用 numpy 展示每种采样操作的核心思想，除随机数生成器的签名外与包一致。

秘密是 $\mathbb{Z}_q^n$ 中的一个均匀向量：

```python
import numpy as np


n, q = 4, 97
rng = np.random.default_rng(seed=0)
s = rng.integers(low=0, high=q, size=n, dtype=np.int64)
print("s =", s.tolist())
# ==> s = [82, 61, 49, 26]
```

误差向量的每个坐标抽自 $\\{-B, -B + 1, \ldots, B\\}$ 上的均匀分布。模 $q$ 约化把各分量放入规范区间 $[0, q)$。$B = 1$ 时，约化后的分量位于 $\\{0, 1, q - 1\\} = \\{0, 1, 96\\}$，读者可以通过寻找 $1$ 或 $96$ 来定位误差坐标：

```python
import numpy as np


q, m, B = 97, 8, 1
rng = np.random.default_rng(seed=1)
raw = rng.integers(low=-B, high=B + 1, size=m, dtype=np.int64)
e = raw % q
print("raw error       =", raw.tolist())
# ==> raw error       = [0, 0, 1, 1, -1, -1, 1, 1]
print("reduced mod q =", e.tolist())
# ==> reduced mod q = [0, 0, 1, 1, 96, 96, 1, 1]
```

完整的 LWE 实例把两者结合起来。样本矩阵 $A$ 是 $\mathbb{Z}_q^{m \times n}$ 上的均匀矩阵，观测向量为 $b = A s + e \pmod q$。下面一个代码块设定种子、抽取所有内容并打印结果：

```python
import numpy as np


n, q, m, B = 4, 97, 8, 1
rng = np.random.default_rng(seed=0)


s = rng.integers(low=0, high=q, size=n, dtype=np.int64)
A = rng.integers(low=0, high=q, size=(m, n), dtype=np.int64)
e = rng.integers(low=-B, high=B + 1, size=m, dtype=np.int64)
b = (A @ s + e) % q


print("s =", s.tolist())
# ==> s = [82, 61, 49, 26]
print("e =", e.tolist())
# ==> e = [-1, -1, 0, 0, 0, -1, -1, -1]
print("b =", b.tolist())
# ==> b = [19, 31, 29, 65, 48, 86, 53, 87]
```

区分博弈的判定一侧抽取一个与 $A$ 独立的均匀随机 $u \in \mathbb{Z}_q^m$，因此对手的输入是形状与搜索实例相同的 $(A, u)$。在数值上，搜索实例与均匀实例用眼几乎无法区分：每个分量都在 $[0, q)$ 中，每个值出现的频率大致相同，各坐标均值也很接近：

```python
import numpy as np


n, q, m, B = 4, 97, 8, 1


# Search instance with secret s and small error e.
rng = np.random.default_rng(seed=0)
s = rng.integers(low=0, high=q, size=n, dtype=np.int64)
A = rng.integers(low=0, high=q, size=(m, n), dtype=np.int64)
e = rng.integers(low=-B, high=B + 1, size=m, dtype=np.int64)
b_lwe = (A @ s + e) % q


# Decisional "uniform" side: same A, random u.
rng2 = np.random.default_rng(seed=7)
u_rand = rng2.integers(low=0, high=q, size=m, dtype=np.int64)


print("b_lwe  =", b_lwe.tolist())
# ==> b_lwe  = [19, 31, 29, 65, 48, 86, 53, 87]
print("u_rand =", u_rand.tolist())
# ==> u_rand = [91, 60, 66, 87, 56, 75, 80, 21]
```

要把它们区分开，需要或者利用短误差 $e$，或者暴力搜索秘密。对于秘密均匀的普通 LWE，暴力代价为 $q^n$。ML-KEM 并不是这个确切的问题：其 K-PKE 分量是 $R_q^k$ 上的 Module-LWE，模数 $q = 3329$、环次数 $256$，三个 NIST 类别对应的模块秩分别为 $k \in \\{2, 3, 4\\}$，秘密是小的中心二项分布样本（National Institute of Standards and Technology, 2024a）。扁平 LWE 的攻击维数为 $k \cdot 256$（因此 ML-KEM-512 为 $512$），实际攻击使用格归约而非穷举搜索。第 13 章展开代价曲线。下一节说明为何廉价攻击——高斯消元——能解无噪声系统，而一旦加入噪声就会失败，练习 2 则给出暴力搜索的代价。

## <a id="why-noise-makes-it-hard"></a>噪声为何使其困难

无噪声的 LWE 实例 $(A, A s)$ 在 $m \geq n$ 且 $A$ 列满秩时就是 $\mathbb{Z}_q$ 上的一个超定线性方程组。在 $O(m n^2)$ 次域运算内，高斯消元可精确恢复 $s$。该算法与求解实值线性方程组所用的算法相同，只有一处替换：实值版本除以主元，$\mathbb{Z}_q$ 版本则乘以模逆，当 $q$ 为素数时每个非零元素都有模逆。前向消元逐行把增广矩阵 $[A \mid b]$ 的前 $n$ 列消零。回代则从约化形式中读出 $s$。

下面的代码块用纯 numpy 实现了正是这一算法。它是 `solutions/` 下 `ch08-lwe` 包中 `gaussian_eliminate_mod_q` 的教学切片，去掉了错误处理与断言。接口接受 $A$、$b$、$q$，返回恢复的 $s$ 或 `None`。`None` 表示约化系统第 $n-1$ 行以下存在非零右端。这种情况在无噪声情形从不出现，而在含噪情形几乎总会出现：

```python
import numpy as np


def solve_mod_q(A, b, q):
    A = np.array(A, dtype=np.int64) % q
    b = np.array(b, dtype=np.int64) % q
    m, n = A.shape
    for c in range(n):
        pivot = next((r for r in range(c, m) if A[r, c] != 0), None)
        assert pivot is not None, "rank deficient"
        A[[c, pivot]] = A[[pivot, c]]
        b[c], b[pivot] = int(b[pivot]), int(b[c])
        inv = pow(int(A[c, c]), -1, q)
        A[c] = (A[c] * inv) % q
        b[c] = (int(b[c]) * inv) % q
        for r in range(m):
            if r != c and A[r, c] != 0:
                f = int(A[r, c])
                A[r] = (A[r] - f * A[c]) % q
                b[r] = (int(b[r]) - f * int(b[c])) % q
    for r in range(n, m):
        if int(b[r]) % q != 0:
            return None
    return b[:n].copy()


n, q, m, B = 4, 97, 8, 1
rng = np.random.default_rng(seed=0)
s_true = rng.integers(0, q, size=n, dtype=np.int64)
A = rng.integers(0, q, size=(m, n), dtype=np.int64)
e = rng.integers(-B, B + 1, size=m, dtype=np.int64)
b_clean = (A @ s_true) % q
b_noisy = (A @ s_true + e) % q


s_clean = solve_mod_q(A, b_clean, q)
s_noisy = solve_mod_q(A, b_noisy, q)


print("s_true          =", s_true.tolist())
# ==> s_true          = [82, 61, 49, 26]
print("recovered clean =", s_clean.tolist())
# ==> recovered clean = [82, 61, 49, 26]
print("recovered noisy =", s_noisy)
# ==> recovered noisy = None
```

在无噪声输入上，算法精确恢复 $s$，没有残差。在含噪输入上，它返回 `None`，这是函数发出的信号：约化系统最后 $m - n$ 行上的前向消元残差非零。具体地说：约化系统的前 $n$ 行确定一个候选 $s'$，其余 $m - n$ 行必须与该候选一致，输出才有效。在干净情形中，候选等于真实 $s$，其余每一行都是恒等式 $0 = 0$。在含噪情形中，候选是一个被打乱的向量，其余各行通过前向消元把误差投影出去，几乎从不留下零残差。

`None` 这条路径依赖于样本数严格多于未知数：当 $m = n$ 时没有一致性行，求解器会返回一个看似合理但错误的秘密而不发出失败信号。玩具实例取 $m = 8 > n = 4$，所以检查会触发。第 13 章把这种失败发展为原始 LWE 攻击的具体密码分析代价模型。

**无噪声情形的复杂度**。无噪声 LWE 恢复由前向消元主导，它对 $m \times (n + 1)$ 增广矩阵的每个元素在每个主元列上接触常数次。有 $n$ 个主元列与 $m$ 行消元，总计数为 $O(m n^2)$ 次 $\mathbb{Z}_q$ 运算。对于本章使用的小模数，每次运算都是一个机器字步骤。渐近地，位复杂度还要额外乘上 $\log q$ 因子。对玩具参数 $n = 4$、$m = 8$、$q = 97$，这是数百次乘法。2024 年前后的笔记本电脑可在微秒内完成。

ML-KEM-512 使用环 $\mathbb{Z}_{3329}[x]/(x^{256} + 1)$ 上模块秩为 $2$ 的 Module-LWE，看起来像一个有效维数为 $512$ 的扁平 LWE 实例（National Institute of Standards and Technology, 2024a）。若当作扁平 LWE，在无噪声情况下同样的高斯消元只需不到一秒的一小部分即可运行完。正是噪声使基于 LWE 的安全性论证得以成立。

**Regev 的搜索到判定归约**。当 $q$ 为素数且为 $n$ 的多项式时，LWE 的两种表述等价。任何具有不可忽略优势的判定 LWE 区分器，都能以多项式开销得到搜索 LWE 求解器（Regev, 2009）。该归约通过重新随机化一个新鲜 LWE 样本来逐个坐标恢复秘密。为了确定 $s_i$，求解者遍历候选 $k \in \mathbb{Z}_q$。每次迭代抽取一个新鲜 LWE 样本 $(a, c)$ 与一个均匀的 $r \in \mathbb{Z}_q$，然后构造 $(a', c') = (a + r \cdot e_i, c + k \cdot r)$。每次迭代都抽取新鲜样本，确保区分器在每次猜测时看到独立输入。

算术给出 $c' = a' \cdot s + x + r (k - s_i)$，其中 $x$ 是原误差。当 $k = s_i$ 时，修正项 $r(k - s_i)$ 消失，该对分布等同于具有同一秘密的新鲜 LWE 样本。当 $k \neq s_i$ 时，由于 $q$ 为素数且 $k - s_i$ 是单位，量 $r(k - s_i)$ 在 $\mathbb{Z}_q$ 上均匀，因此 $(a', c')$ 在 $\mathbb{Z}_q^n \times \mathbb{Z}_q$ 上统计均匀。于是正确候选保持 LWE 分布，错误候选把它映为均匀，所以经过标准优势放大步骤后，区分器的接受概率能区分这两种情形。

对每个 $k$ 与每个坐标运行该过程，可在 $O(n q)$ 次对放大后区分器的调用中确定 $s$；当 $q$ 为 $n$ 的多项式时这是多项式。完整归约首先把区分器从不可忽略优势放大到高概率，代价是对原区分器的进一步多项式次调用。Regev 2009 §4 给出细节（Regev, 2009）。

反方向，即判定 LWE 归约到搜索 LWE，在这一层面上是直接的：对输入运行搜索求解器得到一个候选 $s$，然后在对称代表元中检查 $b - A s$ 是否短。在真实 LWE 样本上，残差以求解器的成功概率为短；在均匀样本上，对通常参数而言残差仅为短的概率可忽略。因此两种表述在所述参数范围内同存同亡。

## <a id="lwe-on-a-lattice"></a>格上的 LWE

上面的“噪声使其困难”演示把 LWE 当作线性代数问题。下一点观察把 LWE 重新表述为格问题。正是这种重新表述，使 Regev 的最坏情况到平均情况归约得以运作，也是 LWE 相对于缺乏最坏情况保证的假设（如伴随式译码）具有安全优势的根源。每个 LWE 实例 $(A, b)$ 都自然地落在两个由样本矩阵 $A$ 构造的伴随 $q$ 元格上，而搜索 LWE 变成其中一个格上的有界距离译码（BDD）实例。

**$q$ 元格 $\Lambda_q^\perp(A)$**。给定 $A \in \mathbb{Z}_q^{m \times n}$ 且 $m \geq n$，定义

$$
\Lambda_q^\perp(A) = \{x \in \mathbb{Z}^m : A^\top x \equiv 0 \pmod q\}.
$$

这是一个 $m$ 维整数格：它包含整个子格 $q \mathbb{Z}^m$（因为对每个 $x \in \mathbb{Z}^m$ 有 $A^\top (q x) = q (A^\top x) \equiv 0 \pmod q$），而 $q \mathbb{Z}^m$ 已经具有秩 $m$。当 $A$ 在模 $q$ 下列满秩时，在 $\mathbb{Z}_q$ 上作标准秩-零化度计数可得 $\Lambda_q^\perp(A)$ 的行列式为 $q^n$。$\Lambda_q^\perp(A)$ 在 $\mathbb{Z}^m$ 中的指数等于映射 $x \mapsto A^\top x \pmod q$（$\mathbb{Z}^m \to \mathbb{Z}_q^n$）像的阶；当该映射满射时，这个阶为 $q^n$（Micciancio &amp; Regev, 2009, sec. 3）。

下面的代码块在一个 $m = 3$、$n = 1$、$q = 11$ 的极小实例上为 $\Lambda_q^\perp(A)$ 构造一个基。它把基向量存为矩阵的行（第 7 章则把它们放在列中），并验证行列式恒等式以及定义条件：每个基向量都模 $q$ 消去 $A^\top$：

```python
import numpy as np


q = 11
A = np.array([[3], [5], [2]], dtype=np.int64)
m, n = A.shape


# With n = 1, A is a column vector and A[0] = 3 is a unit mod 11.
# Use row 0 as the pivot and construct a basis directly.
inv = pow(int(A[0, 0]), -1, q)
B = np.array([
    [q,                                 0, 0],
    [(-int(A[1, 0]) * inv) % q,         1, 0],
    [(-int(A[2, 0]) * inv) % q,         0, 1],
], dtype=np.int64)


print("basis B =")
# ==> basis B =
print(B)
# ==> [[11  0  0]
# ==>  [ 2  1  0]
# ==>  [ 3  0  1]]


det_B = int(round(np.linalg.det(B.astype(float))))
print("|det B| =", abs(det_B))
# ==> |det B| = 11
print("q^n     =", q ** n)
# ==> q^n     = 11


for i, row in enumerate(B):
    r = (A.T @ row) % q
    print(f"A^T @ B[{i}] mod q = {int(r[0])}")
# ==> A^T @ B[0] mod q = 0
# ==> A^T @ B[1] mod q = 0
# ==> A^T @ B[2] mod q = 0
```

该基有三行（对应 $m = 3$），绝对行列式等于 $q^n = 11$，且每一行都模 $q$ 消去 $A^\top$。`solutions/` 下 `ch08-lwe` 包中的函数 `qary_lattice_basis` 对任意 $A$ 实现同样的构造：当前 $n$ 行尚未构成可逆集合时，它从 $A$ 中选取一个可逆的 $n$ 行集合（等价地，$A^\top$ 的 $n$ 个主元列）。

**原始伴随格 $\Lambda_q(A)$**。由 $A$ 构造的第二个格是

$$
\Lambda_q(A) = \{y \in \mathbb{Z}^m : y \equiv A s \pmod q \text{ for some } s \in \mathbb{Z}^n\} = A \mathbb{Z}^n + q \mathbb{Z}^m.
$$

它也是 $m$ 维满秩整数格，当 $A$ 在模 $q$ 下列满秩时其行列式为 $q^{m - n}$。两个格通过缩放 $q$ 的对偶性相联系：$\Lambda_q(A)$ 的几何对偶是 $\Lambda_q(A)^{\ast} = (1/q) \cdot \Lambda_q^\perp(A)$，等价地 $\Lambda_q^\perp(A) = q \cdot \Lambda_q(A)^{\ast}$（Micciancio &amp; Regev, 2009, sec. 2）。直接验证：向量 $y = x/q$（$x \in \mathbb{Z}^m$）满足 $\langle y, A s\rangle = (1/q) (A^\top x)^\top s$。该内积对每个 $s \in \mathbb{Z}^n$ 都落在 $\mathbb{Z}$ 中，当且仅当 $A^\top x \equiv 0 \pmod q$，当且仅当 $x \in \Lambda_q^\perp(A)$。行列式满足 $\det \Lambda_q(A) \cdot \det \Lambda_q^\perp(A) = q^{m - n} \cdot q^n = q^m$，与 $q \mathbb{Z}^m$ 在 $\mathbb{Z}^m$ 中的指数一致。

**搜索 LWE 是 $\Lambda_q(A)$ 上的 BDD**。对任意在 $\mathbb{Z}^m$ 中计算的干净 LWE 向量 $A s$（不做模 $q$ 约化），由定义它是 $\Lambda_q(A)$ 的元素。观测 $b$ 是 $A s + e$ 的模 $q$ 约化。作为整数向量，存在某个 $k \in \mathbb{Z}^m$ 使 $b = A s + e + q k$，其中 $k$ 收集把 $A s + e$ 带入 $[0, q)^m$ 的逐坐标回绕。由于 $\Lambda_q(A)$ 包含 $q \mathbb{Z}^m$，点 $A s + q k$ 本身就是一个格向量，而 $b$ 与它的欧几里得位移为 $\|e\|$。$\\{-B, \ldots, B\\}$ 上的均匀噪声给出 $\|e\| \leq \sqrt{m} \cdot B$。

现在假设噪声界 $B$ 足够小，使 $\Lambda_q(A)$ 的最小距离超过 $2 \sqrt{m} \cdot B$。那么离 $b$ 最近的格向量唯一。任何求解 $\Lambda_q(A)$ 上最近向量问题的算法都能恢复 $A s \bmod q$，恢复出的 $s$ 则通过对 $A$ 模 $q$ 求逆得到（列满秩的 $A$ 在 $\mathbb{Z}_q^n$ 中有唯一原像）（Regev, 2009）。这就是有界距离译码：CVP 的一个特例，其中承诺目标位于最小距离的某个分数之内（Lyubashevsky &amp; Micciancio, 2009, sec. 1）。该承诺使 BDD 不比 CVP 更难，而 Regev 论文为 LWE（即该格上的 BDD）所综述的算法运行时间为 $2^{O(n)}$（Regev, 2009, sec. 1）。第 13 章讲解 $q$ 元格上最佳已知的 BDD 算法，并把 FIPS 203 §8 的三个 ML-KEM 参数集（National Institute of Standards and Technology, 2024a）放在所得代价曲线上。

图 8.1 展示了搜索 LWE 作为 $q$ 元格上 BDD 的几何图景。格 $\Lambda_q(A)$ 画成二维，其点位于规则网格上。干净的格向量 $A s$ 被突出显示。含噪观测 $b = A s + e$ 略微偏离格，一个小箭头表示误差 $e$。$A s$ 周围的阴影圆是半径为 $\sqrt{m} \cdot B$ 的球，包含给定噪声界 $B$ 下所有可能的含噪观测。任何能在该球内找到任意目标最近格向量的有界距离译码器，都能求解搜索 LWE。

![搜索 LWE 作为 q 元格上的有界距离译码](../figures/ch08-fig1.svg)

*图 8.1. 搜索 LWE 作为 $\Lambda_q(A)$ 上的有界距离译码。干净的格向量 $A s$（大琥珀色点）位于 $q$ 元格中。含噪观测 $b = A s + e$（较小的点）被短误差 $e$ 位移到周围半径为 $\sqrt{m} \cdot B$ 的球中（淡琥珀色圆盘）。*

图 8.1 把两条事实压缩到一张图里。第一条事实是，LWE 方程定义了一个几何位移：观测 $b$ 字面上就是格向量 $A s$ 加上一个短整数扰动。第二条事实是，BDD 球正是使最近向量唯一的承诺。具体地，只要 $2 \sqrt{m} \cdot B$ 严格小于 $\Lambda_q(A)$ 的最小距离，格点 $A s$ 就是整个格中离 $b$ 唯一的最近向量。密码学家的任务是选取足够窄的 $B$，使方案的合法解密者成功，同时又足够宽，使任何 BDD 求解器都无法在多项式时间内运行。ML-KEM 的参数集反映了每个 NIST 安全类别下的这种权衡：维数与噪声足以抵抗已知的原始攻击与对偶攻击，同时又保持足够高效与正确以便部署（National Institute of Standards and Technology, 2024a）。

**对 $\Lambda_q^\perp(A)$ 的对偶攻击**。伴随格 $\Lambda_q^\perp(A)$ 是把 LWE 与均匀区分的天然对象。短向量 $w \in \Lambda_q^\perp(A)$ 满足 $A^\top w \equiv 0 \pmod q$，因此对真实 LWE 对 $(A, b)$（$b = A s + e$）有

$$
w^\top b = w^\top (A s + e) = (A^\top w)^\top s + w^\top e \equiv w^\top e \pmod q,
$$

当 $\|w\|$ 乘以误差标准差相对于 $q$ 很小时，其分布范围远小于模 $q$ 下的均匀分布。对均匀对 $(A, u)$ 及任意 $w \not\equiv 0 \pmod q$，内积 $w^\top u$ 模 $q$ 均匀。非零模 $q$ 的条件很重要：像 $q e_i$ 这样的向量落在 $\Lambda_q^\perp(A)$ 中，无论 $u$ 如何都迫使 $w^\top u \equiv 0$。因此，一个足够短的、非零模 $q$ 的向量 $w$ 就给出判定 LWE 区分器。寻找这样的短 $w$ 就是 $\Lambda_q^\perp(A)$ 上的最短向量问题，也是对偶攻击族的驱动力。第 13 章给出 ML-KEM-512、ML-KEM-768、ML-KEM-1024 面对最佳已知对偶攻击的代价，其中答案取决于是否对内存访问计费。

**Regev 的最坏情况归约**。承重的困难性结果是 Regev 2009 年的定理。固定模数 $q$、$n$ 的多项式 $m$，以及宽度约为 $\alpha q$ 的由高斯导出的 LWE 误差分布，其中 $\alpha q > 2 \sqrt{n}$。在这些参数下，针对平均情况 LWE 的高效算法会给出求解任意 $n$ 维格上离散高斯采样问题的有效量子算法。随后标准归约蕴含：在约为 $n/\alpha$ 量级的因子内（受表述相关的对数因子影响）近似 $\mathrm{SIVP}$ 与 $\mathrm{GapSVP}$ 的量子最坏情况算法（Regev, 2009）。

该定理并不要求模数为素数，这一点值得说明，因为上一节的归约确实需要素数。Regev 仅在判定到搜索引理中假设模数为素数，并记录在其他所有地方（包括主定理）模数可以是任意整数（Regev, 2009）。因此，素性属于搜索到判定等价性，这也正是该陈述如何转移到判定 LWE 的原因。

有两点后果塑造了第二部分的其余部分。第一，LWE 族具有最坏情况到平均情况的基础：普通 LWE 通过上文 Regev 的定理，结构化变体 Ring-LWE 与 Module-LWE 则通过相关的环格与模格假设。这一基础支撑第二部分所构建的方案，从第 10 章的 Regev 加密到第 11 章的 ML-KEM。具体安全性仍取决于确切的结构化参数集与攻击模型。第二，Regev 的原始归约是量子的。因此该定理把 LWE 的困难性建立在最坏情况格问题对量子算法困难这一假设之上，而不是给出纯经典的最坏情况基础。重要参数范围的经典归约后来由 Brakerski、Langlois、Peikert、Regev 与 Stehlé 发展（Brakerski et al., 2013）。第 13 章不会重新证明任一归约。它接受困难性假设，给出最佳已知具体攻击的代价，并把 BKZ 的块大小放在所得代价曲线上。

## <a id="tradeoffs-inside-part-ii"></a>第二部分内部的权衡

第 9 章把 LWE 从 $\mathbb{Z}_q^n$ 提升到多项式环 $\mathbb{Z}_q[x] / (x^n + 1)$，结构化变体 Ring-LWE 与 Module-LWE 就生活在这里。结构化形式用一个少数的环元素或模块元素，取代大型无结构标量矩阵。每个环元素打包 $n$ 个标量系数，乘法则用数论变换高效实现。

第 10 章由 LWE 样本构建 Regev 加密，并在判定 LWE 下证明 IND-CPA 安全：把一个比特隐藏在含噪内积中，方法是在内积上加上约为 $\lfloor q/2 \rceil$ 乘以该比特的量，解密则向模数的较近一半取整。第 11 章把 $\mathbb{Z}_q$ 秘密换成 Module-LWE 秘密，加入第 5 章的 Fujisaki-Okamoto 变换，得到 ML-KEM（National Institute of Standards and Technology, 2024a）。第 13 章在此引入的 $q$ 元格上讲解原始攻击与对偶攻击族，并把 FIPS 203 §8 的三个 ML-KEM 参数集（National Institute of Standards and Technology, 2024a）定位在当前最佳代价曲线上。

最坏情况归约正是把格家族与本书其他假设家族区分开的东西。每个家族依赖不同种类的证据。

| 家族 | 底层假设 | 证据种类 |
| --- | --- | --- |
| 格（第二部分） | LWE / Module-LWE、SIS / Module-SIS | 从研究成熟的格问题出发的最坏情况到平均情况归约 |
| 基于哈希的签名（第 17 章） | 原像抗性及相关哈希函数性质，在第 18 章开头逐函数列出 | 由密码分析支持的哈希函数安全性，没有格式的最坏情况归约 |
| 基于编码的 KEM（第 21 章，HQC） | 准循环伴随式译码 | 一个 NP 完全的母问题，但没有从最坏情况出发的平均情况归约 |
| 基于同源的签名（第 23 章，SQIsign） | 超奇异椭圆曲线上的自同态环问题 | 足够新，其密码分析面仍在探索中 |

NIST 标准化了一个基于格的 KEM（ML-KEM，FIPS 203）、一个基于格的签名（ML-DSA，FIPS 204）以及基于哈希的签名 SLH-DSA（FIPS 205）（National Institute of Standards and Technology, 2024a, 2024b, 2024c）。这里的定位来自发布公告而非标准本身，标准对此未作说明。NIST 把两个格方案呈现为通用加密与签名的主标准。SLH-DSA 是备份，依托一种不同的数学方法，以防 ML-DSA 被证明存在弱点（National Institute of Standards and Technology, 2024d）。最坏情况归约只是格方案安全论证中明确陈述的一部分，另外还有性能、可实现性与攻击面方面的论证，第 13 章会详细讲解。

第 9 章就是紧接着的下一步：它保留这里构建的含噪线性方程 $b = A s + e$，只改变各项所生活的代数。

## <a id="exercises"></a>练习

**练习 1. 加宽噪声，看失败是否渐变。** 修改上面的 $(n, q, m, B) = (4, 97, 8, 1)$ 实例，使噪声界为 $B = 3$、$B = 10$ 或 $B = 30$。在每个宽度下对含噪实例运行 `solve_mod_q`，并报告它返回 `None`、返回错误秘密、以及（偶然）返回真实秘密的种子比例。说明加宽 $B$ 是否改变失败行为，并描述随着噪声加宽，最后 $m - n$ 行上的残差分布如何变化。然后做第二个实验，保持 $B = 1$ 并令 $m = n$，去掉一致性行，说明两种改动中哪一种会产生一致但错误的秘密。解释为什么这个一致性检查本身并不是 LWE 攻击。

**练习 2. 暴力判定区分器。** 实现一个判定 LWE 区分器：给定对 $(A, b)$，遍历每个 $s \in \mathbb{Z}_q^n$，报告使 $\|A s - b\|_\infty$（在对称代表元中）最小的 $s$。若最小值至多为噪声界 $B$，输出“LWE”；否则输出“uniform”。在玩具参数 $(n, q, m, B) = (4, 97, 8, 1)$ 的搜索实例与均匀实例上运行它，并报告运行时间作为 $q^n$ 的函数。解释为什么当 $n$ 固定时该攻击是 $q$ 的多项式，而当 $q$ 固定时它是 $n$ 的指数。

**练习 3. $q$ 元正交性检查。** 取种子为零的随机 $A \in \mathbb{Z}_{97}^{8 \times 4}$，调用 `solutions/` 下 `ch08-lwe` 包中的 `qary_lattice_basis(A, 97)`，并验证返回基 $B \in \mathbb{Z}^{8 \times 8}$ 的两个性质。第一，绝对行列式等于 $97^4 = 88\,529\,281$。第二，$B$ 的每一行 $v$ 都满足 $A^\top v \equiv 0 \pmod{97}$。为每一行打印残差向量。每个分量都必须为零。用一句话解释该构造依赖于 $A$ 的什么性质（模 $q$ 列满秩）。

这些练习的完整解答与编者注在[附录 D 第 8 章](../appendix-d-solutions/ch08)。另有一条重建而非阅读的路线：包 `exercises/ch08-lwe` 把本章讲授的每个函数都替换成了桩函数。运行 `PQC_IMPL=exercises pytest tests/ch08`，即可让测试套件为你的版本评分，而同一套件也用于验证参考实现。

## <a id="references"></a>参考文献

- <a id="bib-kyberround3spec"></a>Avanzi, R., Bos, J., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schanck, J. M., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2021). *CRYSTALS-Kyber Algorithm Specifications and Supporting Documentation (Version 3.02)*. NIST Post-Quantum Cryptography Project, Round 3 submission package. [https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf](https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf)
- <a id="bib-brakerskilangloispeikertregevstehle2013"></a>Brakerski, Z., Langlois, A., Peikert, C., Regev, O., &amp; Stehlé, D. (2013). Classical hardness of learning with errors. *Proceedings of the 45th Annual ACM Symposium on Theory of Computing (STOC)*, 575–584. [https://doi.org/10.1145/2488608.2488680](https://doi.org/10.1145/2488608.2488680)
- <a id="bib-lyubashevskymicciancio2009"></a>Lyubashevsky, V., &amp; Micciancio, D. (2009). On bounded distance decoding, unique shortest vectors, and the minimum distance problem. In S. Halevi (Ed.), *Advances in Cryptology – CRYPTO 2009* (Vol. 5677, pp. 577–594). Springer. [https://doi.org/10.1007/978-3-642-03356-8\_34](https://doi.org/10.1007/978-3-642-03356-8_34)
- <a id="bib-micciancioregev2009"></a>Micciancio, D., &amp; Regev, O. (2009). Lattice-based cryptography. In D. J. Bernstein, J. Buchmann, &amp; E. Dahmen (Eds.), *Post-Quantum Cryptography* (pp. 147–191). Springer. [https://doi.org/10.1007/978-3-540-88702-7\_5](https://doi.org/10.1007/978-3-540-88702-7_5)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024a). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024b). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024c). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_pqc_release_2024"></a>National Institute of Standards and Technology. (2024d). *NIST Releases First 3 Finalized Post-Quantum Encryption Standards*. NIST news release. [https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards)
- <a id="bib-regev2009"></a>Regev, O. (2009). On lattices, learning with errors, random linear codes, and cryptography. *Journal of the ACM*, *56*(6), 34:1-34:40. [https://doi.org/10.1145/1568318.1568324](https://doi.org/10.1145/1568318.1568324)

---

**← 上一页：** [第 7 章：为程序员准备的格](ch07-lattices-for-programmers) ｜ **下一页：** [第 9 章：Ring-LWE 与 Module-LWE](ch09-ring-lwe-and-module-lwe) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 13, 2026*
