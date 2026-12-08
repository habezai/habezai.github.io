---
title: Chapter-9-Ring-LWE-and-Module-LWE
parent: Part-2-Lattices
---

# <a id="_top"></a>第 9 章：Ring-LWE 与 Module-LWE

[首页](../index) › [第二部分：基于格的密码学](index) › 第 9 章：Ring-LWE 与 Module-LWE

## 本页目录

- [环 Rq 及其负循环乘法](#the-ring-rqr_qrq-and-its-negacyclic-multiplication)
- [Ring-LWE 与 Module-LWE](#ring-lwe-and-module-lwe)
- [数论变换](#the-number-theoretic-transform)
- [用 Python 采样 Ring-LWE 与 Module-LWE](#sampling-ring-lwe-and-module-lwe-in-python)
- [最坏情况归约与结构攻击](#worst-case-reductions-and-structural-attacks)
- [第二部分内部的权衡](#tradeoffs-inside-part-ii)
- [练习](#exercises)
- [参考文献](#references)

Ring-LWE 是 LWE 的环结构化类比。秘密、公开元素与误差都是环 $R_q = \mathbb{Z}_q[x]/(x^n + 1)$ 中的多项式，其中 $n$ 是 2 的幂。一个 Ring-LWE 样本是一对环元素 $(a, b)$，满足 $b = a \cdot s + e$。秘密 $s$ 是从 $R_q$ 均匀抽取的多项式，误差 $e$ 的系数很小，来自一个短分布（Lyubashevsky et al., 2010）。同维数的扁平 LWE 实例存储一个 $m \times n$ 的域元素矩阵。Ring-LWE 则只存储一个多项式 $a$。乘以 $a$ 所实现的隐含 $n \times n$ 负循环循环矩阵，从不被写出来。

Module-LWE 是同一思想在秩 $k$ 下的版本。秘密是 $R_q^k$ 中的向量，公开数据是 $m \times k$ 的环元素矩阵，误差是 $R_q^m$ 中的向量。当 $k = 1$ 时，Module-LWE 与 Ring-LWE 相同。当 $n = 1$ 时，环退化为 $\mathbb{Z}_q$，Module-LWE 与扁平 LWE 相同。ML-KEM 在单个环 $\mathbb{Z}_{3329}[x]/(x^{256} + 1)$ 上使用模块秩 $k \in \\{2, 3, 4\\}$ 的 Module-LWE 来实现其三个安全级别（National Institute of Standards and Technology, 2024）。只要 $q$ 满足一个简单算术条件，在实际方案所选的参数下，数论变换就能使 $R_q$ 中的多项式乘法以 $\Theta(n \log n)$ 时间运行。

## <a id="the-ring-rqr_qrq-and-its-negacyclic-multiplication"></a>环 $R_q$ 及其负循环乘法

固定一个素数 $q$ 与一个为 2 的幂的整数 $n$。环

$$
R_q = \mathbb{Z}_q[x] / (x^n + 1)
$$

由 $\mathbb{Z}_q[x]$ 中多项式模多项式 $x^n + 1$ 的等价类构成（Lang, 2002）。规范代表元是次数严格小于 $n$ 的多项式。我们把它写成长度为 $n$ 的系数向量 $(f_0, f_1, \ldots, f_{n-1})$，其中 $f_i \in \mathbb{Z}_q$。加法是按模 $q$ 逐系数相加：$(f + g)_i = f_i + g_i \bmod q$。乘法从 $\mathbb{Z}[x]$ 开始，然后使用两次约化。多项式乘积 $f \cdot g$ 的次数至多为 $2n - 2$。位于 $n + j$（$j \geq 0$）的每个系数被移到位置 $j$ 并翻转符号。符号翻转来自 $R_q$ 中的 $x^n + 1 \equiv 0$，它重排为 $x^n \equiv -1$。折叠之后，每个系数都模 $q$ 约化。下面代码块中的教科书循环对 $n^2$ 个乘积 $f_i g_j$ 各形成一次，折叠只是对已形成的乘积做加减，因此该方法用 $n^2$ 次系数乘法计算 $R_q$ 中两个元素的乘积。这里计的是系数上的算术运算，而不是位运算。

符号翻转是 $R_q$ 与循环环 $\mathbb{Z}_q[x]/(x^n - 1)$ 之间的区别。循环模数 $x^n - 1$ 总带有可见的根 $x = 1$，因为 $x^n - 1 = (x - 1)(x^{n-1} + \cdots + 1)$。攻击者可以利用这个根。在 $x = 1$ 处求值把循环环映到 $\mathbb{Z}_q$ 上，并保持加法与乘法。因此该环上的 Ring-LWE 样本 $b = a \cdot s + e$ 给出 $b(1) = a(1)\,s(1) + e(1)$，这是一个关于单个未知量 $s(1)$、带小误差的方程。针对这类方程尝试 $s(1)$ 的所有 $q$ 个取值，就能区分样本与均匀样本，下面采样一节会运行该攻击。

负循环模数 $x^n + 1$ 避免了因子 $x - 1$。它仍可能在 $\mathbb{Z}_q$ 上分解，而当 $2n \mid q - 1$ 时，它完全分裂为 $n$ 个不同的线性因子。NTT 所利用的正是这种完全分解，详见下文“数论变换”一节。

一个手算例子可以固定其中的机制。取 $n = 4$、$q = 17$、$f = 1 + 2x + 3x^2 + 4x^3$、$g = 5 + 6x$。$\mathbb{Z}[x]$ 中的乘积为

$$
f \cdot g = 5 + 16 x + 27 x^2 + 38 x^3 + 24 x^4 \in \mathbb{Z}[x].
$$

次数高于 $n - 1 = 3$ 的唯一项是 $24 x^4$。应用 $x^4 \equiv -1$，从常数项中减去 $24$，而更高次项保持不变。折叠后的多项式是 $(-19) + 16 x + 27 x^2 + 38 x^3$。对每个系数模 $17$ 约化，得到 $R_{17}$ 中的最终答案：

$$
f \cdot g \equiv 15 + 16 x + 10 x^2 + 4 x^3 \pmod{x^4 + 1, 17}.
$$

常数项是 $-19 \equiv 15 \pmod{17}$。另外三个是 $16$、$27 - 17 = 10$ 与 $38 - 34 = 4$。下面的内联代码块用 numpy 实现教科书式负循环乘法。它打印出与手算相同的四个系数。

```python
import numpy as np


def ring_mul_naive(f, g, q):
    n = len(f)
    h = np.zeros(n, dtype=np.int64)
    for i in range(n):
        for j in range(n):
            k = i + j
            if k < n:
                h[k] += f[i] * g[j]
            else:
                # x^n = -1 wraps the tail into the head with a sign flip
                h[k - n] -= f[i] * g[j]
    return h % q


f = np.array([1, 2, 3, 4], dtype=np.int64)
g = np.array([5, 6, 0, 0], dtype=np.int64)
h = ring_mul_naive(f, g, 17)
print("f * g in R_17 =", h.tolist())
# ==> f * g in R_17 = [15, 16, 10, 4]
```

本章打印的每个 Python 代码块，也都在配套仓库中作为独立文件存在，位于 `chapter-code/ch09/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了如何克隆仓库以及这些代码所运行的环境。

`solutions/ch09-ring-lwe/` 下的包在 `ring_lwe.ring` 中提供同样的函数 `ring_mul_naive`。它还提供一个向量加法辅助函数、用于 $\Theta(n \log n)$ 路径的 NTT 例程，以及 Ring-LWE 与 Module-LWE 采样。`tests/ch09/` 下的测试验证上面的手算例子、单项输入上的负循环回绕，以及随机种子上的交换律、结合律与分配律。

## <a id="ring-lwe-and-module-lwe"></a>Ring-LWE 与 Module-LWE

一个 Ring-LWE 实例由参数元组 $(n, q, m, \chi_R)$ 指定。这里 $n$ 是环次数，$q$ 是素数模数，$m$ 是样本数，$\chi_R$ 是环元素上的短误差分布（Lyubashevsky et al., 2010）。在下面的玩具代码中，“短”指逐系数地小：$\chi_R$ 把每个系数从 $\\{-B, -B+1, \ldots, B\\}$ 均匀抽取，其中噪声界 $B$ 为非负整数。ML-KEM 通过中心二项分布 $D_\eta(R_q)$ 指定其小环元素，该分布由整数 $\eta \in \\{2, 3\\}$ 参数化（National Institute of Standards and Technology, 2024）。第 8 章“哪一种误差分布”一注把两者与高斯分布（Regev 归约中的误差）并列，并说明为什么在归约中三者不可互换。在环上还有一点不同：这些归约以不同于本章计算所用系数的坐标来衡量误差，下文困难性一节会解释。

**搜索 Ring-LWE**。固定 $(n, q, m, \chi_R)$，在 $R_q$ 中均匀抽取 $a$，在 $R_q$ 中均匀抽取 $s$，并从 $\chi_R$ 抽取 $e$。在 $R_q$ 中令 $b = a \cdot s + e$。搜索问题给求解者 $m$ 个独立样本 $(a_i, b_i)$，它们共享同一个秘密 $s$。任务是恢复 $s$（Lyubashevsky et al., 2010）。求解者看到 $m$ 个对与参数。秘密与误差是隐藏的。当 $m = 1$ 时，优势是从一个样本恢复 $s$ 的概率。当 $m$ 更大时，求解者获得关于同一秘密的独立代数关系。

**判定 Ring-LWE**。判定问题呈现 $m$ 个以相等概率抽自两个分布之一的样本 $(a_i, b_i)$。在 Ring-LWE 一侧，每个 $b_i = a_i \cdot s + e_i$，其中秘密 $s$ 固定，$e_i$ 独立抽自 $\chi_R$。在均匀一侧，每个 $b_i$ 从 $R_q$ 独立均匀抽取。求解者必须判定是哪一种（Lyubashevsky et al., 2010）。判定 Ring-LWE 是 Ring-LWE 方案 IND-CPA 证明所依赖的区分博弈：像第 10 章对 Regev 方案那样的证明，会把击败 IND-CPA 博弈的对手转化为底层问题的区分器。当 $q$ 为素数、受 $n$ 的多项式所界且 $q \equiv 1 \pmod{2n}$ 时，对于归约所针对的误差族，搜索与判定 Ring-LWE 在多项式因子内等价。下文困难性一节给出这两个条件（Lyubashevsky et al., 2010, sec. 4）。

上面的定义使用均匀秘密 $s \in R_q$，这是最干净的教科书形式。包括 ML-KEM 在内的许多实际方案同时使用小秘密与小误差（National Institute of Standards and Technology, 2024），而这些小秘密变体的证明与参数估计故事并不等同于均匀秘密版本。第 11 章在组装 ML-KEM 时会采用小秘密形式。

从扁平 LWE 到 Ring-LWE 的压缩可以表述为一个结构恒等式。固定 $n$，考虑一个样本 $(a, b) \in R_q \times R_q$，满足 $b = a \cdot s + e$。把 $a$ 的系数写成 $(a_0, \ldots, a_{n-1})$，把 $s$ 的系数写成列向量 $\mathbf{s} \in \mathbb{Z}_q^n$。环乘积 $a \cdot s$ 的系数就是矩阵-向量乘积 $M_a \mathbf{s}$ 的各分量，其中 $M_a \in \mathbb{Z}_q^{n \times n}$ 是由 $a$ 确定的负循环循环矩阵。

矩阵 $M_a$ 逐列构建。第一列是 $(a_0, a_1, \ldots, a_{n-1})^\top$，即 $a$ 的系数向量。之后每一列都是前一列向下旋转一位，并把从底部绕出的元素翻转符号后从顶部重新引入。符号翻转编码了 $x^n \equiv -1$：当一个系数从底部移出、越过次数 $n - 1$ 时，它取负后从顶部回来。最后一列是 $(-a_1, -a_2, \ldots, -a_{n-1}, a_0)^\top$。

矩阵 $M_a$ 有 $n^2$ 个元素，但其中只有 $n$ 个是自由的。其余 $n^2 - n$ 个由第一列决定。因此扁平 LWE 表述中的整个 $n \times n$ 矩阵，被一个元素 $a \in R_q$ 所取代。

压缩因子随 $n$ 增长。秘密维数为 $n$、样本数为 $m$ 的扁平 LWE 存储一个 $m \times n$ 矩阵，即 $mn$ 个公开数据域元素。同样 $n$ 与 $m$ 下的 Ring-LWE 存储 $m$ 个环元素，也是 $mn$ 个域元素。节省出现在与每个样本的代数产出相比较时。每个环元素 $a_i \in R_q$ 携带关于 $s$ 各系数的 $n$ 个线性方程。因此一个 Ring-LWE 样本可媲美扁平 LWE 矩阵的 $n$ 行。每个线性方程对应的公开数据，从扁平 LWE 的 $n$ 个域元素降为 Ring-LWE 的 $1$ 个域元素。这个 $n$ 倍压缩正是环形式在实践中的吸引力。

压缩的代价是结构：来自一个 Ring-LWE 样本的 $n$ 个关系并不是独立的扁平 LWE 行，而是通过 $M_a$ 的负循环循环矩阵形式相互关联。Ring-LWE 是限制在特殊代数矩阵族上的扁平 LWE，而不是字节更少的扁平 LWE。压缩使矩阵描述起来很短，但 ML-KEM 的封装密钥根本不携带矩阵。它携带一个 32 字节种子，矩阵由该种子重新生成，此外还有两、三或四个各 $384$ 字节的环元素（$256$ 个 12 位系数）。这使得 ML-KEM-512 为 $800$ 字节，ML-KEM-768 为 $1184$ 字节，ML-KEM-1024 为 $1568$ 字节（National Institute of Standards and Technology, 2024）。

Module-LWE 把 Ring-LWE 从一个环元素推广到秩 $k$ 向量。Module-LWE 实例由参数元组 $(n, q, k, m, \chi_R)$ 指定，其中 $k$ 是模块秩。均匀抽取 $\mathbf{A} \in R_q^{m \times k}$，均匀抽取 $\mathbf{s} \in R_q^k$，并令 $\mathbf{e} \in R_q^m$ 的每个分量来自 $\chi_R$。在 $R_q^m$ 中令 $\mathbf{b} = \mathbf{A} \mathbf{s} + \mathbf{e}$。搜索问题是从 $(\mathbf{A}, \mathbf{b})$ 恢复 $\mathbf{s}$。判定版本把 $(\mathbf{A}, \mathbf{b})$ 与 $(\mathbf{A}, \mathbf{u})$ 区分开，其中 $\mathbf{u}$ 在 $R_q^m$ 中均匀（Langlois &amp; Stehlé, 2015）。

两个坍缩恒等式把 Module-LWE 置于两个端点之间。当 $k = 1$ 时，矩阵 $\mathbf{A}$ 退化为一列环元素。此时每一行都是一个共享同一秘密 $s \in R_q$ 的 Ring-LWE 样本。当 $n = 1$ 时，环 $R_q$ 通过显式同构 $\mathbb{Z}_q[x]/(x + 1) \cong \mathbb{Z}_q$ 退化为 $\mathbb{Z}_q$。模 $x + 1$ 的剩余类由它在 $x = -1$ 处的值决定，而这是一个域元素。$n = 1$ 时的 Module-LWE 就是秘密维数为 $k$ 的扁平 LWE。在两个端点之间，$k \geq 2$ 且 $n \geq 2$ 的 Module-LWE 同时带有环结构与模块结构。

三种家族在公开数据大小、秘密形状与底层困难性上的紧凑比较如下：

| 家族 | $\mathbf{A}$ 中的系数 | 秘密 | 最坏情况困难性来源 |
| --- | --- | --- | --- |
| 扁平 LWE | $m n$ 个域元素 | $\mathbb{Z}_q^n$ | 一般格上的 GapSVP 与 SIVP（Regev, 2009） |
| Ring-LWE | $m n$ 个域元素 | $R_q$ 中的一个多项式 | $\mathbb{Z}[\zeta_{2n}]$ 中的理想格问题（Lyubashevsky et al., 2010） |
| Module-LWE | $m k n$ 个域元素 | $R_q^k$ | 秩 $k$ 的 Mod-SIVP 等模格问题（Langlois &amp; Stehlé, 2015） |

这些数字只计 $\mathbf{A}$ 的系数，不计完整公开样本 $(\mathbf{A}, \mathbf{b})$。加上 $\mathbf{b}$ 后，扁平 LWE 为 $m(n+1)$ 个域元素，$m$ 个样本的 Ring-LWE 为 $2 m n$ 个，Module-LWE 为 $m(k+1)n$ 个。各家族之间的差距不在字节，而在每个样本的代数产出。每个扁平 LWE 行是关于秘密的一个线性关系。每个 Ring-LWE 样本是 $n$ 个线性关系，环乘积的每个系数一个。在相同 $\mathbf{A}$ 存储下，约束数是 $n$ 倍。在相同*总*公开存储下，比例反而是 $(n+1)/2$，因为 Ring-LWE 有一半字节花在 $\mathbf{b}$ 上，而扁平 LWE 只花 $n+1$ 中的一份。Module-LWE 介于两者之间：$\mathbf{A}$ 的每一行与 $\mathbf{b}$ 的一个分量配对，给出 $n$ 个标量关系，而这 $n$ 个关系耦合全部 $k$ 个环值秘密分量，而不是分别约束它们中的每一个。

## <a id="the-number-theoretic-transform"></a>数论变换

$R_q$ 中的教科书乘法每次环乘积花费 $\Theta(n^2)$ 次整数乘法。在玩具参数下这看不出来。在 ML-KEM 的 $n = 256$，以及在模块-矩阵算术内部的众多环乘积中，这正是 NTT 成为设计一部分、而不是装饰性优化的原因（National Institute of Standards and Technology, 2024）。数论变换用三次 $\Theta(n \log n)$ 变换与一次 $\Theta(n)$ 逐点乘法取代 $\Theta(n^2)$ 卷积。只要关于 $q$ 的一个算术条件成立，这种替换就成立。

该条件是 $\mathbb{Z}_q$ 包含一个本原 $2n$ 次单位根 $\psi$。本原 $2n$ 次根是一个乘法阶恰好为 $2n$ 的域元素。也就是说：$\psi^{2n} \equiv 1 \pmod q$，且对 $2n$ 的每个真因子 $d$ 都有 $\psi^d \not\equiv 1 \pmod q$。乘法群 $\mathbb{Z}_q^\times$ 是阶为 $q - 1$ 的循环群。存在阶为 $2n$ 的元素，当且仅当 $2n$ 整除 $q - 1$。在 $(n, q) = (4, 17)$ 时成立，因为 $q - 1 = 16 = 2 \cdot 2n$。在 ML-KEM 的 $(n, q) = (256, 3329)$ 时条件不成立：$q - 1 = 3328 = 256 \cdot 13$，而 $2n = 512$ 不整除 $3328$。ML-KEM 使用第 11 章展开的部分 NTT。它通过使用一个本原 $256$ 次根并提前一层停止分解来绕过这一失败。

**负循环分解**。当 $2n \mid q - 1$ 时，多项式 $x^{2n} - 1$ 在 $\mathbb{Z}_q$ 上分裂为 $2n$ 个不同的线性因子：

$$
x^{2n} - 1 = \prod_{i=0}^{2n - 1} (x - \psi^i).
$$

因子 $x^n - 1$ 携带偶次幂：$x^n - 1 = \prod_{i=0}^{n-1}(x - \psi^{2i})$。因子 $x^n + 1$ 携带奇次幂：

$$
x^n + 1 = \prod_{i=0}^{n-1} \left( x - \psi^{2i+1} \right).
$$

这是环 $R_q$ 的定义性恒等式。模数 $x^n + 1$ 是 $\mathbb{Z}_q$ 上 $n$ 个不同线性因子的乘积。中国剩余定理随后给出环同构

$$
R_q \;\cong\; \prod_{i=0}^{n-1} \mathbb{Z}_q[x] / (x - \psi^{2i+1}) \;\cong\; \mathbb{Z}_q^n.
$$

左边每个因子都是一个 $\mathbb{Z}_q$ 的副本。识别方式是：把 $\mathbb{Z}_q[x]$ 模线性多项式 $x - c$ 约化，就是在 $x = c$ 处求值（Lyubashevsky et al., 2010）。从左到右的显式映射是在 $\psi$ 的 $n$ 个奇次幂处求值。多项式 $f(x) \in R_q$ 映为元组 $(f(\psi), f(\psi^3), \ldots, f(\psi^{2n-1}))$。该映射是环同态。左边的环乘法变成右边的逐坐标乘法。

**NTT 作为求值映射**。负循环数论变换就是这个 CRT 同构写成矩阵的形式。固定 $n$、$q$ 与本原 $2n$ 次根 $\psi$。系数向量 $(f_0, \ldots, f_{n-1})$ 的 NTT 是由下式定义的长度 $n$ 向量 $(\hat{f}_0, \ldots, \hat{f}_{n-1})$：

$$
\hat{f}_k = \sum_{i=0}^{n-1} f_i \cdot \psi^{i(2k+1)} \pmod q,
$$

其中 $k = 0, 1, \ldots, n-1$。第 $k$ 个分量恰好是 $f(\psi^{2k+1})$。因为同构是环同态，$R_q$ 中的乘积 $f \cdot g$ 满足 $\widehat{f \cdot g}_k = \hat{f}_k \cdot \hat{g}_k$，对 $k$ 逐点成立。

**逆变换**。CRT 同构有一个来自正交关系的显式逆。固定 $\\{0, 1, \ldots, n-1\\}$ 中的 $i$ 与 $j$，计算

$$
\sum_{k=0}^{n-1} \psi^{(i - j)(2k + 1)}.
$$

把 $\psi^{(i - j)}$ 因子提到求和之外。剩下的是 $\sum_{k=0}^{n-1} \omega^{(i-j) k}$，其中 $\omega = \psi^2$ 是本原 $n$ 次单位根。单位根的等比级数恒等式在 $i \equiv j \pmod n$ 时给出 $n$，否则给出 $0$。对 $0 \leq i, j < n$，这坍缩为 $n \cdot [i = j]$。于是原求和在 $i = j$ 时为 $n$，否则为 $0$。重排后，逆 NTT 为

$$
f_j = n^{-1} \sum_{k=0}^{n-1} \hat{f}_k \cdot \psi^{-j(2k+1)} \pmod q,
$$

其中 $j = 0, 1, \ldots, n-1$。逆变换使用与前向变换相同的求和结构。它用 $\psi^{-1}$ 代替 $\psi$，并在最后乘以 $n^{-1}$。由于 $q$ 为素数，$\psi^{-1}$ 与 $n^{-1}$ 都在 $\mathbb{Z}_q$ 中存在。

在 $(n, q) = (4, 17)$ 时，本原 $8$ 次单位根是 $\psi = 2$。验证是一连串指数运算。我们有 $2^1 = 2$、$2^2 = 4$、$2^4 = 16 \equiv -1$、$2^8 = (-1)^2 = 1$。所以 $\psi = 2$ 的阶恰好为 $8$。在 $(n, q) = (8, 17)$ 时，本原 $16$ 次根是 $\psi = 3$。检验是 $3^8 \equiv -1 \pmod{17}$，由此 $3^{16} \equiv 1$，且 $16$ 的任何更小因子都不给出 $1$。包辅助函数 `primitive_2n_root(n, q)` 搜索 $\psi \in \\{2, 3, \ldots, q-1\\}$，直到找到阶为 $2n$ 的元素。它按 $(n, q)$ 缓存结果。

图 9.1 展示 $n = 4$、$q = 17$ 时的负循环分解。多项式 $x^4 + 1$ 在 $\mathbb{Z}_{17}$ 上分解为四个不同的线性因子 $(x - \psi)(x - \psi^3)(x - \psi^5)(x - \psi^7)$，其中 $\psi = 2$ 是本原 $8$ 次单位根。NTT 在四个点上对多项式 $f \in R_{17}$ 求值。它给出元组 $(f(\psi), f(\psi^3), f(\psi^5), f(\psi^7))$，作为 $f$ 在 $\mathbb{Z}_{17}^4$ 中的像。$\mathbb{Z}_{17}^4$ 中的逐点乘法对应 $R_{17}$ 中的乘法。逆 NTT 从这些求值恢复系数向量。

![ \$x^4 + 1\$ 在 \$\\mathbb{Z}\_{17}\$ 上的负循环分解](../figures/ch09-fig1.svg)

*图 9.1. $x^4 + 1$ 在 $\mathbb{Z}_{17}$ 上分解为本原 $8$ 次单位根 $\psi = 2$ 的奇次幂处的四个线性因子。$(n, q) = (4, 17)$ 处的 NTT 就是中国剩余定理同构 $R_{17} \cong \mathbb{Z}_{17}^4$，通过在 $\\{2, 8, 15, 9\\}$ 处对多项式求值来实现。*

**一个微型的端到端 NTT**。下面的内联代码块在 $(n, q, \psi) = (4, 17, 2)$ 处按直接定义实现负循环 NTT。它变换 $f = 1 + 2x + 3x^2 + 4x^3$ 与 $g = 5 + 6x$，逐点相乘，逆变换，并打印结果。输出与前面手工计算的教科书乘积 $15 + 16x + 10x^2 + 4x^3$ 一致。

```python
import numpy as np


n, q, psi = 4, 17, 2
psi_inv = pow(psi, -1, q)
n_inv = pow(n, -1, q)


def ntt_forward(f):
    fhat = np.zeros(n, dtype=np.int64)
    for k in range(n):
        acc = 0
        for i in range(n):
            acc += int(f[i]) * pow(psi, i * (2 * k + 1), q)
        fhat[k] = acc % q
    return fhat


def ntt_inverse(fhat):
    f = np.zeros(n, dtype=np.int64)
    for j in range(n):
        acc = 0
        for k in range(n):
            acc += int(fhat[k]) * pow(psi_inv, j * (2 * k + 1), q)
        f[j] = (n_inv * acc) % q
    return f


f = np.array([1, 2, 3, 4], dtype=np.int64)
g = np.array([5, 6, 0, 0], dtype=np.int64)
fhat = ntt_forward(f)
ghat = ntt_forward(g)
hhat = (fhat * ghat) % q
h = ntt_inverse(hhat)
print("fhat =", fhat.tolist())
# ==> fhat = [15, 13, 11, 16]
print("ghat =", ghat.tolist())
# ==> ghat = [0, 2, 10, 8]
print("f * g in R_17 via NTT =", h.tolist())
# ==> f * g in R_17 via NTT = [15, 16, 10, 4]
```

> **提示 — 交互式演示**
>
> 该变换的交互式版本位于[负循环 NTT 蝶形演示](../demos/ch09-ntt-butterfly.html)。在 $(n, q, \psi) = (4, 17, 2)$ 处逐步执行预扭与 Cooley-Tukey 蝶形阶段。观察系数槽与当前蝶形对更新，然后看逐点乘积与逆 NTT 重建出教科书乘积 $[15, 16, 10, 4]$。

直接定义形式以 $\Theta(n^2)$ 次运算运行，与教科书卷积相同。渐近加速来自迭代式 Cooley-Tukey 分解与负循环预扭的叠加。在每一层，$n$ 点变换分裂为两个 $n/2$ 点变换外加一个线性组合。输入在离散傅里叶变换层之前先乘以适当的 $\psi$ 的幂。预扭使最终求值点成为 $\psi$ 的奇次幂而非偶次幂。对于允许这种变换的模数（即满足 $q \equiv 1 \pmod{2n}$ 的模数），存在该完整变换的快速实现。Seiler 的向量化实现（针对 NewHope 的 $q = 12289$ 与 Kyber 早期的 $q = 7681$）省去单独的预扭，直接分裂 $x^n + 1$（Seiler, 2018 第 2 与 2.1 节）。Longa 与 Naehrig 的实现也是如此：其蝶形吸收 $\psi$ 的幂，并为这种特殊形式的素数加入更快的模约化（Longa &amp; Naehrig, 2016）。ML-KEM 的 $q = 3329$ 不允许完整变换。由于 $3328 = 2^8 \cdot 13$，$\mathbb{Z}_{3329}$ 没有本原 $512$ 次单位根，ML-KEM 的变换停在 $128$ 个二次因子处（National Institute of Standards and Technology, 2024, sec. 4.3）。Kyber 团队的参考实现与 AVX2 实现使用 Montgomery 与 Barrett 约化，以避免模约化中的时序泄漏（Avanzi et al., 2021, sec. 4.5.2）。第 11 章在组装 KEM 时会以 ML-KEM 规模讲解该变换。

`ring_mul_ntt` 与 `ring_mul_naive` 之间的一致是一个代数恒等式，`tests/ch09/test_ntt.py` 中的测试套件所展示的只是它的一个样本。在 $(n, q) = (4, 17)$ 与 $(n, q) = (8, 17)$ 处，它抽取 30 对多项式，用两种方式相乘，并检查结果一致。每个参数集对所有 30 次抽取使用一个固定种子，分别为 2 与 3，因此这是 60 个抽样乘积，而非穷尽检查。

## <a id="sampling-ring-lwe-and-module-lwe-in-python"></a>用 Python 采样 Ring-LWE 与 Module-LWE

固定玩具参数 $(n, q, B) = (4, 17, 1)$。环次数为 $n = 4$，模数为素数 $q = 17$，噪声界为 $B = 1$。因此每个误差系数在模 $q$ 约化前都位于 $\\{-1, 0, 1\\}$ 中。下面的代码块抽取一个 Ring-LWE 样本。它用第一节的教科书乘法，验证 $R_q$ 中的定义恒等式 $b = a \cdot s + e$。

```python
import numpy as np


n, q, B = 4, 17, 1
rng = np.random.default_rng(seed=0)


def ring_mul_naive(f, g, q):
    n = len(f)
    h = np.zeros(n, dtype=np.int64)
    for i in range(n):
        for j in range(n):
            k = i + j
            if k < n:
                h[k] += f[i] * g[j]
            else:
                h[k - n] -= f[i] * g[j]
    return h % q


a = rng.integers(low=0, high=q, size=n, dtype=np.int64)
s = rng.integers(low=0, high=q, size=n, dtype=np.int64)
raw_e = rng.integers(low=-B, high=B + 1, size=n, dtype=np.int64)
e = raw_e % q
b = (ring_mul_naive(a, s, q) + e) % q


print("a =", a.tolist())
# ==> a = [14, 10, 8, 4]
print("s =", s.tolist())
# ==> s = [5, 0, 1, 0]
print("raw e =", raw_e.tolist())
# ==> raw e = [-1, 1, 0, 1]
print("b =", b.tolist())
# ==> b = [10, 13, 3, 14]


# Independent identity check. Compute the Z[x] product via numpy.convolve
# and fold the tail into the head with a sign flip (x^n = -1), yielding
# a second path to a * s in R_q that does not call ring_mul_naive.
raw_prod = np.convolve(a, s).astype(np.int64)  # length 2n - 1 = 7
folded = raw_prod[:n].copy()
# raw_prod[n:] has n-1 entries at positions n..2n-2; each subtracts into
# folded[0..n-2] under x^n = -1. The head term at position n-1 (degree
# x^{n-1}) does not wrap and stays in folded[n-1] untouched.
folded[:n - 1] -= raw_prod[n:]
expected_b = (folded + e) % q
print("independent expected b =", expected_b.tolist())
# ==> independent expected b = [10, 13, 3, 14]
print("b == expected :", (b == expected_b).all())
# ==> b == expected : True
```

秘密 $s$ 有四个从 $\mathbb{Z}_{17}$ 均匀抽取的系数。环元素 $a$ 形状相同。误差 $e$ 有四个从 $\\{-1, 0, 1\\}$ 抽取的系数，对这个种子而言有一个零分量。最后的打印确认返回的 $b$ 与用于构建它的公式一致。`solutions/` 下 `ch09-ring-lwe` 包中的函数 `sample_ring_lwe` 返回完整元组 $(a, s, e, b)$。这样测试就可以直接验证该恒等式。

**攻击循环环的根**。第一节指出循环模数 $x^n - 1$ 有根 $x = 1$。在 $1$ 处对多项式求值就是对它的系数求和。在循环环中，该求值保持加法与乘法，因为把乘积模 $x^n - 1$ 约化只会改变一个 $x^n - 1$ 的倍数，而它在 $x = 1$ 处为 $0$。因此在该环中构建的样本 $b = a \cdot s + e$ 在 $\mathbb{Z}_q$ 中满足 $b(1) = a(1)\,s(1) + e(1)$，且 $|e(1)| \leq nB$，因为 $e(1)$ 对 $n$ 个绝对值至多为 $B$ 的系数求和。攻击者尝试 $s(1)$ 的 $q$ 个取值 $t$，当对每个样本都有 $b_i(1) - a_i(1)\,t$ 与 $0$ 的距离在 $nB$ 以内时保留 $t$。真实的 $s(1)$ 总能通过。

在 $R_q$ 中，约化模 $x^n + 1$，它在 $x = 1$ 处为 $2$，所以 $1$ 处求值不保持乘法：在 $R_q$ 中 $x^{n-1} \cdot x = x^n = -1$，而每个因子求值为 $1$。下面的代码块在玩具参数下、在两个环上、用 $m = 16$ 个样本运行该测试。

```python
import numpy as np


n, q, B, m = 4, 17, 1, 16
rng = np.random.default_rng(seed=0)


def ring_mul(f, g, q, wrap):
    # wrap = +1: the cyclic ring, x^n = 1. wrap = -1: R_q, x^n = -1.
    n = len(f)
    h = np.zeros(n, dtype=np.int64)
    for i in range(n):
        for j in range(n):
            if i + j < n:
                h[i + j] += f[i] * g[j]
            else:
                h[i + j - n] += wrap * f[i] * g[j]
    return h % q


def draw(wrap, uniform):
    # The sampler knows s. The attacker sees only the m pairs (a, b).
    s = rng.integers(low=0, high=q, size=n, dtype=np.int64)
    pairs = []
    for _ in range(m):
        a = rng.integers(low=0, high=q, size=n, dtype=np.int64)
        if uniform:
            b = rng.integers(low=0, high=q, size=n, dtype=np.int64)
        else:
            e = rng.integers(low=-B, high=B + 1, size=n, dtype=np.int64)
            b = (ring_mul(a, s, q, wrap) + e) % q
        pairs.append((a, b))
    return pairs, int(s.sum()) % q


def survivors(pairs):
    # Evaluating at x = 1 sums coefficients. Keep each guess t for s(1)
    # whose residual b(1) - a(1) t lies within n * B of 0 on every pair.
    def short(r):
        r %= q
        return min(r, q - r) <= n * B
    return [t for t in range(q)
            if all(short(int(b.sum()) - int(a.sum()) * t)
                   for a, b in pairs)]


pairs, s1 = draw(wrap=+1, uniform=False)
print("cyclic, Ring-LWE:", survivors(pairs), "and s(1) =", s1)
# ==> cyclic, Ring-LWE: [2] and s(1) = 2
pairs, _ = draw(wrap=+1, uniform=True)
print("cyclic, uniform:", survivors(pairs))
# ==> cyclic, uniform: []
pairs, s1 = draw(wrap=-1, uniform=False)
print("R_q, Ring-LWE:", survivors(pairs), "and s(1) =", s1)
# ==> R_q, Ring-LWE: [] and s(1) = 1
```

在循环环上有一个猜测存活，正是 $s(1)$。在均匀样本上没有猜测存活，因此只要某个猜测存活就接受，便能区分两类样本。这在这些参数下攻破了循环环上的判定 Ring-LWE，尽管该攻击只学到 $s(1)$，即秘密的一个线性函数，而不是 $s$ 本身。

这种分离来自代数，而不是种子。均匀的 $b_i$ 使每个残差在 $\mathbb{Z}_q$ 中均匀，因此固定猜测通过一个样本的概率为 $(2nB + 1)/q = 9/17$。对 $q$ 个猜测求和，某个猜测通过全部 $m$ 个样本的概率至多为 $q\,((2nB + 1)/q)^m$：在 $m = 16$ 时约为 $6.5 \times 10^{-4}$，在 $m = 8$ 时为 $0.105$。在 $x^n + 1$ 上，该次运行没有保留任何猜测，真实的 $s(1)$ 也包括在内。这只说明该恒等式在那里失效，并不能说明负循环玩具是安全的：在 $n = 4$、$q = 17$ 时，尝试全部 $17^4$ 个秘密就能攻破它。

**秩 $k = 2$ 的 Module-LWE**。ML-KEM-512 在其 $n = 256$ 的环上使用秩 $k = 2$ 的 Module-LWE。$(n, q, k, m, B) = (4, 17, 2, 4, 1)$ 处的玩具版本在远小的环上具有相同形状。下面的代码块采样一个四行两列的环元素矩阵 $\mathbf{A}$。它还采样两个环元素组成的秘密 $\mathbf{s}$、四个环元素组成的误差向量 $\mathbf{e}$，以及目标 $\mathbf{b} = \mathbf{A} \mathbf{s} + \mathbf{e}$。

```python
import numpy as np


n, q, k, m, B = 4, 17, 2, 4, 1


def ring_mul_naive(f, g, q):
    n = len(f)
    h = np.zeros(n, dtype=np.int64)
    for i in range(n):
        for j in range(n):
            kk = i + j
            if kk < n:
                h[kk] += f[i] * g[j]
            else:
                h[kk - n] -= f[i] * g[j]
    return h % q


rng = np.random.default_rng(seed=0)
A = rng.integers(low=0, high=q, size=(m, k, n), dtype=np.int64)
s = rng.integers(low=0, high=q, size=(k, n), dtype=np.int64)
raw_e = rng.integers(low=-B, high=B + 1, size=(m, n), dtype=np.int64)
e = raw_e % q


b = np.zeros((m, n), dtype=np.int64)
for i in range(m):
    row = np.zeros(n, dtype=np.int64)
    for j in range(k):
        row = (row + ring_mul_naive(A[i, j], s[j], q)) % q
    b[i] = (row + e[i]) % q


print("A shape =", A.shape)
# ==> A shape = (4, 2, 4)
print("s shape =", s.shape)
# ==> s shape = (2, 4)
print("b shape =", b.shape)
# ==> b shape = (4, 4)
print("b[0] =", b[0].tolist())
# ==> b[0] = [1, 15, 16, 9]
```

矩阵-向量乘积的每一行对两个环乘积与一个误差向量求和。当 $k = 1$ 时，内层循环运行一次，Module-LWE 退化为具有 $m$ 个共享同一秘密的独立对的 Ring-LWE。当 $k = 2$ 时，每一行是两个环乘积之和。在 ML-KEM-768 的 $k = 3$ 时，内层循环运行三次。在 ML-KEM-1024 的 $k = 4$ 时，它运行四次。内层环乘法的次数为 $m k$。在上面的玩具参数下，组装 $\mathbf{b}$ 需要 $4 \cdot 2 = 8$ 次环乘法。

在 ML-KEM-512 中，公开矩阵 $\mathbf{A}$ 的形状为 $k \times k$，$k = 2$，展开后是 $k \cdot k \cdot n = 2 \cdot 2 \cdot 256 = 1024$ 个环系数。封装密钥并不直接传输这些系数：它存储 NTT 域中的目标 $\hat{\mathbf{t}}$ 以及一个 $32$ 字节种子 $\rho$。封装方从封装密钥中取出 $\rho$，并用 ML-KEM 的 XOF / SampleNTT 过程重新生成 $\hat{\mathbf{A}}$（National Institute of Standards and Technology, 2024）。秘密是 $k = 2$ 个环元素组成的向量，即 $2 \cdot 256 = 512$ 个整数。Module-LWE 形式用稍大的展开矩阵换来了一个仅 $k$ 个环元素的秘密。这种取舍给设计者多了一个旋钮，可以通过改变 $k$ 来调节安全性与速度之间的平衡（National Institute of Standards and Technology, 2024）。

## <a id="worst-case-reductions-and-structural-attacks"></a>最坏情况归约与结构攻击

**关于分圆框架的说明**。Ring-LWE 归约所用的代数框架与前面各节的 $R_q$ 略有不同。令 $\zeta_{2n}$ 表示 $\mathbb{C}$ 中的本原 $2n$ 次单位根。当 $n$ 为 2 的幂时，$\zeta_{2n}$ 在 $\mathbb{Q}$ 上的极小多项式是分圆多项式 $\Phi_{2n}(x) = x^n + 1$。因此分圆域 $\mathbb{Q}(\zeta_{2n})$ 的整数环是 $\mathbb{Z}[\zeta_{2n}]$（Washington, 1997 定理 2.5 与 2.6），而该环作为 $\mathbb{Z}$-代数同构于我们一直在其中计算的多项式环 $\mathbb{Z}[x]/(x^n + 1)$。在该同构下，多项式 $f \in \mathbb{Z}[x]/(x^n+1)$ 对应代数整数 $f(\zeta_{2n}) \in \mathbb{Z}[\zeta_{2n}]$。

$\mathbb{Z}[\zeta_{2n}]$ 中的一个*理想格*（ideal lattice）是一个非零理想 $I \subseteq \mathbb{Z}[\zeta_{2n}]$，把它视为 $\mathbb{Z}[\zeta_{2n}]$ 的秩 $n$ 子格，等价地也视为 $\mathbb{Z}^n$ 通过系数表示的秩 $n$ 子格（Lyubashevsky et al., 2010）。对于本章所用的 2 的幂分圆环，系数表示表现良好，并支撑上面的玩具算术例子。

把这个整数环记作 $R = \mathbb{Z}[\zeta_{2n}]$。$R^k$ 中秩为 $k$ 的*模格*（module lattice）是 $R^k$ 的一个有限生成的满秩 $R$-子模，即包含 $k$ 个 $R$-线性无关向量（Langlois &amp; Stehlé, 2015 第 2.1 节），并通过系数表示视为 $\mathbb{Z}^{kn}$ 的秩 $kn$ 子格。当 $k = 1$ 时，模格特化为理想格。

**这些归约给出了什么**。两个困难性结果都是量子归约，把这些格上的最坏情况问题归约到同一环上的平均情况问题，针对高斯误差。Lyubashevsky-Peikert-Regev（LPR）2010 年的定理把 $R$ 中理想格上的近似 SVP 归约到搜索 Ring-LWE（Lyubashevsky et al., 2010, sec. 1.1）。Langlois-Stehlé 2015 年的定理是秩 $k$ 模格与秩 $k$ Module-LWE 的相应陈述，且在 $k = 1$ 时就是 Ring-LWE 定理（Langlois &amp; Stehlé, 2015, sec. 4.1）。因此，一个针对 Ring-LWE 或 Module-LWE 随机实例的高效算法，将给出求解每个理想格或模格上那些近似格问题的有效量子算法，而不只限于随机实例。两个定理都对模数、误差宽度以及衡量误差所用的坐标带有假设，下面的注加以陈述。

> **注 — 定理假设了什么**
>
> 两个归约都自然地在 $\mathbb{Q}(\zeta_{2n})$ 的规范嵌入中陈述，而不是本章计算所用的系数表示中。其精确的高斯宽度与对偶理想都在该嵌入中陈述（Lyubashevsky et al., 2010）。在 Ring-LWE 与 Module-LWE 中，对偶性通常在模 $q$ 约化之前、在数域及其整数环中表述（Langlois &amp; Stehlé, 2015, sec. 4.1; Lyubashevsky et al., 2010, sec. 2.3）。整数环的对偶是对偶理想 $R^\vee$，它是一个分式理想，也称余差分（codifferent）（Lyubashevsky et al., 2010, sec. 2.2）。在规范嵌入下，任何分式理想的对偶都嵌入为该理想对偶格的复共轭，正如第 7 章所定义（Lyubashevsky et al., 2010, sec. 2.2）。原始 Ring-LWE 归约是针对规范嵌入中的连续高斯误差陈述的，并按模对偶理想 $R^\vee$ 相加（Lyubashevsky et al., 2010, sec. 2.3），从那里过渡到离散的逐系数误差则是另外一次转换。
>
> 对 Ring-LWE，固定分圆环 $R = \mathbb{Z}[\zeta_{2n}]$，$n$ 为 2 的幂。固定 $\alpha \in (0, 1)$ 与模数 $q \geq 2$，满足 $\alpha q \geq \omega(\sqrt{\log n})$，并要求一个对族 $\Psi_{\leq \alpha}$ 中每个误差分布都有效的求解器，其中 $\Psi_{\leq \alpha}$ 是规范嵌入中的椭圆高斯，其沿每一轴的宽度至多为 $\alpha$。Lyubashevsky-Peikert-Regev 定理随后给出一个多项式时间量子归约，从 $R$ 中最坏情况理想格上的近似最短向量问题归约到 $R / qR$ 上具有该误差族的平均情况搜索 Ring-LWE。其近似因子随 $1/\alpha$ 增长，当 $1/\alpha$ 为多项式时它是 $n$ 的多项式（Lyubashevsky et al., 2010, sec. 3.1）。该定理并非针对单个固定球面高斯陈述。论文指出，针对单个固定球面高斯的困难性需要付出稍超多项式的近似因子、模数与归约运行时间（Lyubashevsky et al., 2010, sec. 1.1）。证明使用规范嵌入、中国剩余定理与理想格的对偶基理论（这些工具在任何数域中都有效），以及 Regev 扁平 LWE 论文中的迭代量子归约（Lyubashevsky et al., 2010, sec. 1.1 and 3.1; Regev, 2009）。分圆结构在下文搜索到判定一步中进入（Lyubashevsky et al., 2010, sec. 1.4）。
>
> 对 Module-LWE，固定相同的环 $R$、模块秩 $k \geq 1$、$\alpha \in (0, 1)$，以及一个因数分解已知的模数 $q \geq 2$，满足 $\alpha q > 2\sqrt{k} \cdot \omega(\sqrt{\log n})$。以非正式形式，Langlois 与 Stehlé 的定理 4.7 给出一个量子多项式时间归约，从近似模格问题（尤其是 Mod-SIVP）归约到 $R_q^k$ 上具有上述同一误差族 $\Psi_{\leq \alpha}$ 的平均情况搜索 Module-LWE，近似因子为 $k \sqrt{8 n} \cdot \omega(\sqrt{\log n}) / \alpha$，当 $1/\alpha$ 为多项式时它是 $kn$ 的多项式。当 $q$ 为素数、受 $kn$ 的多项式所界且 $q \equiv 1 \pmod{2n}$ 时，判定形式由直接的搜索到判定步骤得到；对其他任何形状的模数，则通过其定理 4.8 得到，这是一个把噪声按所述因子放大的模数切换步骤（Langlois &amp; Stehlé, 2015, sec. 4.1）。

LPR 结果的搜索到判定一侧，正是对 $q$ 的算术条件出现之处。该归约针对一个受 $n$ 的多项式所界、且在 $\mathbb{Z}[\zeta_{2n}]$ 中完全分裂的素数 $q$ 陈述，而完全分裂恰好发生在 $q \equiv 1 \pmod{2n}$ 时（Lyubashevsky et al., 2010）。上文归约到搜索 Ring-LWE 的最坏情况归约并不要求这三者中的任何一个。

分裂条件与 $2n \mid q - 1$ 是同一个条件，后者正是上文“数论变换”一节中使负循环 NTT 可用的条件。这种巧合并非偶然：在整数环中完全分裂，就是 $x^n + 1 = \prod_{i=0}^{n-1}(x - \psi^{2i+1})$ 在 $\mathbb{Z}_q$ 上的分解的代数内容。因此，完全分裂条件既是简单完整负循环 NTT 的条件，也是分圆 Ring-LWE 的 LPR 搜索到判定归约中的标准代数条件之一。问题变体与噪声分布仍然重要，所以这还不是整个定理。

ML-KEM 是一个有用的对照：$q = 3329$ 允许本原 $256$ 次根但不允许本原 $512$ 次根，因此 $x^{256} + 1$ 分解为 $128$ 个二次小块而非 $256$ 个线性小块，第 11 章的部分 NTT 正反映了这种不完全分裂（National Institute of Standards and Technology, 2024）。

Module-LWE 在暴露的代数结构量上介于扁平 LWE 与 Ring-LWE 之间。随着 $k$ 增大，结构不那么集中于单个理想格分量，底层的模格问题看起来更接近一般格问题（Langlois &amp; Stehlé, 2015）。

实际方案选择 Module-LWE 是为了灵活性。环 $R_q = \mathbb{Z}_{3329}[x]/(x^{256}+1)$ 通过把模块秩 $k$ 从 $2$ 变到 $4$ 来支持三个 ML-KEM 安全级别，而不是在三个不同 $n$ 值下使用三个不同的环（National Institute of Standards and Technology, 2024）。

**结构攻击**。理想格与模格是比扁平 LWE 归约所覆盖的一般格族更窄的一类格。更窄的类给利用环代数结构的攻击留下了空间。这里值得标记两个结构攻击族，每一族只在其自身的参数范围内奏效。

第一个攻击针对特殊选择的非分圆数域上的 Ring-LWE，这些数域的误差相对该域而言太窄。Elias、Lauter、Ozman 与 Stange 用形如 $x^n + ax + b$ 的定义多项式构造了此类实例，并用 $20$ 个样本求解其判定问题，成功率为 $10$ 到 $80$ 个百分点（Castryck et al., 2016, p. 149）。Castryck、Iliashenko 与 Vercauteren 在他们报告的每个参数集的每次运行中，都用至多 $7$ 个样本恢复了秘密本身（Castryck et al., 2016, sec. 4.2）。误差具有 Ring-LWE 定义所用的形状，即规范嵌入中的高斯分布，这里是球面的。通过这些特殊数域拉回到多项式系数后，它变成一个非常不均匀的椭球，其最窄的坐标会舍入为零，这使每个样本的对应坐标变成关于秘密的精确线性方程（Castryck et al., 2016, sec. 4）。同样的观察也适用于这些域上的对偶 Ring-LWE。这些都不与 LPR 的困难性定理矛盾，因为攻击所需的误差宽度远低于该定理所要求的宽度（Castryck et al., 2016, sec. 5）。

第二个攻击族针对带有小型真子域的分圆环。子域攻击利用分圆极小多项式在那些子域上的分解，把高维环问题归约为子域上的低维问题，而在子域上格归约更便宜。Albrecht、Bai 与 Ducas 2016 给出了针对过度拉伸 NTRU 及相关基于环实例的典型子域攻击（Albrecht et al., 2016）。这些攻击在过度拉伸范围内变得高效：在该范围内，模数 $q$ 随 $n$ 超多项式增长，而向下到真子域（对 2 的幂分圆环而言，包括最大实子域）的范数映射会产生严格更便宜的格问题（Albrecht et al., 2016）。2 的幂分圆环在原则上并非免疫：其子域塔足够丰富，足以支持范数映射。

ML-KEM 不是 NTRU 实例，无论是否过度拉伸。子域攻击会对 NTRU 公钥（两个短环元素之比）取范数并下降到子域（Albrecht et al., 2016）。ML-KEM 公布的是 Module-LWE 样本，而 Kyber 团队指出，NTRU 格的几何会导致一些对 Ring-LWE 或 Module-LWE 方案并不存在的攻击（Avanzi et al., 2021, sec. 6.4.4）。该团队自己的分析把 Module-LWE 实例当作普通 LWE 处理，因为 2021 年已知的最佳攻击没有利用格中的结构，并对其计算原始攻击与对偶攻击的代价（Avanzi et al., 2021, sec. 5.1）。2026 年发表的混合攻击确实利用了环，第 13 章给出它们在 ML-KEM 参数下的收益，按作者们的总结约为一个比特（Hou et al., 2026）。

教训是：结构攻击仍然高度依赖于参数与假设。第 13 章讲解密码学参数下理想格与模格上最佳已知的原始攻击与对偶攻击。它陈述代价模型，并把 FIPS 203 §8 的三个 ML-KEM 参数集（National Institute of Standards and Technology, 2024）放在所得曲线上。

## <a id="tradeoffs-inside-part-ii"></a>第二部分内部的权衡

扁平 LWE（第 8 章）是格困难性的来源，带有从最坏情况一般格问题出发的量子归约（Regev, 2009）。Ring-LWE 把公开数据按每个代数关系压缩 $n$ 倍，并加入快速乘法算法，代价是限制在结构化格上（Lyubashevsky et al., 2010）。Module-LWE 通过改变模块秩 $k$ 在两者之间插值（Langlois &amp; Stehlé, 2015）。第 10 章在扁平 LWE 上构建 Regev 式公钥加密，然后展示 Ring-LWE 后代，它用环样本 $(a, b)$ 取代扁平样本 $(A, b)$。第 11 章把 $\mathbb{Z}_q$ 秘密换成 Module-LWE 秘密，加入第 5 章的 Fujisaki-Okamoto 变换，最终落到 ML-KEM（National Institute of Standards and Technology, 2024）。第 13 章讲解理想格与模格上的原始攻击与对偶攻击族。它把 FIPS 203 §8 的三个参数集 ML-KEM-512、ML-KEM-768 与 ML-KEM-1024（National Institute of Standards and Technology, 2024）放在最佳已知代价曲线上。

第 14 章与第 15 章的基于哈希的签名依赖原像抗性与碰撞抗性。这些是关于具体哈希函数的假设，而不是最坏情况格问题。第 20 章（Classic McEliece）与第 21 章（HQC）的基于编码的 KEM 依赖伴随式译码。有界重量伴随式译码判定问题是 NP 完全的（Berlekamp et al., 1978）。那是一个最坏情况定理。这些方案所依赖的具体实例需要一个平均情况困难性假设，而没有任何从最坏情况出发的归约能提供它，第 3 章将其陈述为一个工作猜想。第 23 章（SQIsign）的基于同源的签名依赖超奇异椭圆曲线上的自同态环问题。其密码分析面仍在探索中。格家族拥有从一个研究成熟的几何问题出发的最坏情况到平均情况归约，即上文陈述的那些归约（Langlois &amp; Stehlé, 2015; Lyubashevsky et al., 2010）。在这里所综述的第二部分到第四部分的家族中，它是唯一具有这种归约的。

## <a id="exercises"></a>练习

**练习 1. $n = 8$ 时的负循环回绕。** 使用包中的 `ring_mul_naive` 或第一个代码块中的内联定义，在 $R_{17} = \mathbb{Z}_{17}[x]/(x^8 + 1)$ 中把 $f = x^5$ 乘以 $g = x^4$。手工计算，$\mathbb{Z}[x]$ 中的乘积是 $x^9$。用 $x^8 \equiv -1$ 约化得到 $-x$，再模 $17$ 约化得到 $16 x$。运行该函数并验证它打印 $[0, 16, 0, 0, 0, 0, 0, 0]$。现在把 $g$ 换成 $x^3$。$\mathbb{Z}[x]$ 中的乘积是 $x^8$，它约化为 $-1 = 16$。验证函数打印 $[16, 0, 0, 0, 0, 0, 0, 0]$。

**练习 2. $f = x$ 的前向 NTT。** 在 $(n, q, \psi) = (4, 17, 2)$ 处，手工计算 $f = x$ 的前向 NTT。系数向量是 $[0, 1, 0, 0]$。结果为 $\hat{f}_k = \psi^{2k+1}$，$k = 0, 1, 2, 3$。也就是 $(\psi, \psi^3, \psi^5, \psi^7) = (2, 8, 32, 128) \pmod{17}$，约化为 $(2, 8, 15, 9)$。运行包中的 `ntt_forward([0, 1, 0, 0])`，验证它返回相同的四个值。

**练习 3. 秩 $k = 3$ 的 Module-LWE。** 使用包中的 `sample_module_lwe`，在 $(n, q, k, m, B) = (4, 17, 3, 4, 1)$ 处抽取一个 Module-LWE 实例。用 `ring_mul_naive` 对每一项重算 $\mathbf{b}[i] = \sum_{j=0}^{2} \mathbf{A}[i, j] \cdot \mathbf{s}[j] + \mathbf{e}[i]$，以验证定义恒等式。逐项与返回的 $\mathbf{b}$ 比较。测试文件 `tests/ch09/test_module_collapses_to_ring.py` 对 $k = 1, 2, 3$ 做了这一检查。练习要求你自己写出验证。

**练习 4. $n = 8$ 时允许 NTT 的素数。** $n = 8$ 处的负循环 NTT 需要一个满足 $16 \mid q - 1$ 的素数 $q$。写一个简短的 Python 循环，找出所有满足该条件的素数 $q < 200$。任选一个这样的 $q$，使用包中的 `primitive_2n_root(8, q)` 找到本原 $16$ 次单位根 $\psi$。手工验证 $\psi$ 的阶为 $16$：$\psi^{16} \equiv 1 \pmod q$ 且 $\psi^8 \not\equiv 1 \pmod q$。对一个随机多项式运行 `ntt_forward` 与 `ntt_inverse`，验证往返一致。

**练习 5. 为什么不用另一个根？** 攻击循环环的代码块在每一个残差与 $0$ 的距离都在 $nB$ 以内时保留对 $s(1)$ 的一个猜测，$nB$ 是 $|e(1)|$ 可能取到的最大值。图 9.1 显示 $x^4 + 1$ 在 $\mathbb{Z}_{17}$ 中有根 $2$。因此在 $x = 2$ 处求值保持 $R_{17} = \mathbb{Z}_{17}[x]/(x^4 + 1)$ 中的加法与乘法，且 $R_{17}$ 上的每个 Ring-LWE 样本都满足 $b(2) = a(2)\,s(2) + e(2)$。在玩具参数 $(n, q, B) = (4, 17, 1)$ 处，预测 $|e(2)|$ 可能取到的最大值。然后预测：如果测试在 $2$ 处求值并把窗口放宽到该值，它在 Ring-LWE 样本上与均匀样本上各会保留什么。最后，解释是什么使 $x = 1$ 对攻击者有用。

这些练习的完整解答与编者注在[附录 D 第 9 章](../appendix-d-solutions/ch09)。另有一条重建而非阅读的路线：包 `exercises/ch09-ring-lwe` 把本章讲授的每个函数都替换成了桩函数。运行 `PQC_IMPL=exercises pytest tests/ch09`，即可让测试套件为你的版本评分，而同一套件也用于验证参考实现。

## <a id="references"></a>参考文献

- <a id="bib-albrechtbaiducas2016"></a>Albrecht, M. R., Bai, S., &amp; Ducas, L. (2016). A subfield lattice attack on overstretched NTRU assumptions: Cryptanalysis of some FHE and graded encoding schemes. *Advances in Cryptology – CRYPTO 2016*, *9814*, 153–178. [https://doi.org/10.1007/978-3-662-53018-4\_6](https://doi.org/10.1007/978-3-662-53018-4_6)
- <a id="bib-kyberround3spec"></a>Avanzi, R., Bos, J., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schanck, J. M., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2021). *CRYSTALS-Kyber Algorithm Specifications and Supporting Documentation (Version 3.02)*. NIST Post-Quantum Cryptography Project, Round 3 submission package. [https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf](https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf)
- <a id="bib-berlekampmceliecevantilborg1978"></a>Berlekamp, E. R., McEliece, R. J., &amp; van Tilborg, H. C. A. (1978). On the inherent intractability of certain coding problems. *IEEE Transactions on Information Theory*, *24*(3), 384–386. [https://doi.org/10.1109/TIT.1978.1055873](https://doi.org/10.1109/TIT.1978.1055873)
- <a id="bib-castryckiliashenkovercauteren2016"></a>Castryck, W., Iliashenko, I., &amp; Vercauteren, F. (2016). Provably weak instances of Ring-LWE revisited. In M. Fischlin &amp; J.-S. Coron (Eds.), *Advances in Cryptology – EUROCRYPT 2016* (Vol. 9665, pp. 147–167). Springer. [https://doi.org/10.1007/978-3-662-49890-3\_6](https://doi.org/10.1007/978-3-662-49890-3_6)
- <a id="bib-houjiangogilvie2026"></a>Hou, J., Jiang, H., &amp; Ogilvie, T. (2026). Careful with the Ring! Concrete Hardness Gaps Between LWE and MLWE. *Advances in Cryptology – CRYPTO 2026*. [https://doi.org/10.1007/978-3-032-35377-1\_15](https://doi.org/10.1007/978-3-032-35377-1_15)
- <a id="bib-lang2002"></a>Lang, S. (2002). *Algebra* (Revised 3rd, Vol. 211). Springer. [https://link.springer.com/book/10.1007/978-1-4613-0041-0](https://link.springer.com/book/10.1007/978-1-4613-0041-0)
- <a id="bib-langloisstehle2015"></a>Langlois, A., &amp; Stehlé, D. (2015). Worst-case to average-case reductions for module lattices. *Designs, Codes and Cryptography*, *75*(3), 565–599. [https://doi.org/10.1007/s10623-014-9938-4](https://doi.org/10.1007/s10623-014-9938-4)
- <a id="bib-longanaehrig2016"></a>Longa, P., &amp; Naehrig, M. (2016). Speeding up the number theoretic transform for faster ideal lattice-based cryptography. In S. Foresti &amp; G. Persiano (Eds.), *Cryptology and Network Security – CANS 2016* (Vol. 10052, pp. 124–139). Springer. [https://doi.org/10.1007/978-3-319-48965-0\_8](https://doi.org/10.1007/978-3-319-48965-0_8)
- <a id="bib-lyubashevskypeikertregev2010"></a>Lyubashevsky, V., Peikert, C., &amp; Regev, O. (2010). On ideal lattices and learning with errors over rings. In H. Gilbert (Ed.), *Advances in Cryptology – EUROCRYPT 2010* (Vol. 6110, pp. 1–23). Springer. [https://doi.org/10.1007/978-3-642-13190-5\_1](https://doi.org/10.1007/978-3-642-13190-5_1)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-regev2009"></a>Regev, O. (2009). On lattices, learning with errors, random linear codes, and cryptography. *Journal of the ACM*, *56*(6), 34:1-34:40. [https://doi.org/10.1145/1568318.1568324](https://doi.org/10.1145/1568318.1568324)
- <a id="bib-seiler2018"></a>Seiler, G. (2018). Faster AVX2 optimized NTT multiplication for Ring-LWE lattice cryptography. *IACR Cryptology ePrint Archive*. [https://eprint.iacr.org/2018/039](https://eprint.iacr.org/2018/039)
- <a id="bib-washington1997"></a>Washington, L. C. (1997). *Introduction to Cyclotomic Fields* (2nd ed., Vol. 83). Springer. [https://doi.org/10.1007/978-1-4612-1934-7](https://doi.org/10.1007/978-1-4612-1934-7)

---

**← 上一页：** [第 8 章：LWE 问题](ch08-the-lwe-problem) ｜ **下一页：** [第 10 章：从零实现 Regev 加密](ch10-regev-encryption-from-scratch) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
