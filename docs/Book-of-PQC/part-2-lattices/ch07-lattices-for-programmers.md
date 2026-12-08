---
title: Chapter-7-Lattices-for-Programmers
parent: Part-2-Lattices
---

# <a id="_top"></a>第 7 章：为程序员准备的格

[首页](../index) › [第二部分：基于格的密码学](index) › 第 7 章：为程序员准备的格

## 本页目录

- [格的两种视角](#a-lattice-two-ways)
- [代数](#the-algebra)
  - [$\mathbb{Z}$ 上的基](#basis-over-zmathbbzz)
  - [幺模基变换](#unimodular-change-of-basis)
  - [行列式与基本平行多面体](#the-determinant-and-the-fundamental-parallelepiped)
  - [对偶格](#the-dual-lattice)
  - [逐次极小值与 Minkowski 界](#successive-minima-and-minkowskis-bound)
- [用 Python 构建格](#building-a-lattice-in-python)
- [SVP、CVP 以及攻击的模样](#svp-cvp-and-what-the-attacks-look-like)
- [第二部分内部的权衡](#tradeoffs-inside-part-ii)
- [练习](#exercises)
- [参考文献](#references)

格（lattice）是一个基的整数组合所构成的集合。在 $\mathbb{R}^n$ 中固定 $n$ 个线性无关的向量 $b_1, \ldots, b_n$，则格 $L(B)$ 就是所有和 $c_1 b_1 + \cdots + c_n b_n$ 的集合，其中系数 $c_i \in \mathbb{Z}$ 为整数。基 $B$ 是格的一种表示；格才是这种表示所指的对象。在维数至少为二时，同一个格有无穷多个不同的基；在一维时，$a\mathbb{Z}$ 只有 $a$ 与 $-a$ 两种基。

第二部分中每一个基于格的方案，都建立在关于格这一对象本身的某个论断之上。要么是最短非零向量难以找到，要么是最近向量的含噪版本难以找到，要么是这个格带有足够多的结构，使得存在一种快速变换。本章中的几何量——行列式、对偶、逐次极小值、SVP 与 CVP——都是格本身的性质，而不是某个特定基的性质（Micciancio &amp; Goldwasser, 2002）。密码学实例仍然带有表示：公开基可能难以使用，陷门基可能使采样或译码变得容易，而第 9 章的环表示或模表示则暴露出 ML-KEM 等方案所用的快速算术。第 7 章构建代数框架，使与基无关的那一面变得精确：$\mathbb{Z}$ 上的基、基变换、行列式、对偶格，以及关于最短向量能有多短的 Minkowski 界。

## <a id="a-lattice-two-ways"></a>格的两种视角

考虑二维格 $L \subset \mathbb{R}^2$，其基向量为 $b_1 = (3, 1)$ 与 $b_2 = (1, 2)$。把它们写成 2×2 整数矩阵的列，得到基

$$
B_1 = \begin{pmatrix} 3 & 1 \\ 1 & 2 \end{pmatrix}.
$$

$L(B_1)$ 中的每个点都具有 $B_1 x$ 的形式，其中 $x \in \mathbb{Z}^2$ 为某个整数向量。整数组合 $(3, 1)$、$(1, 2)$、$(4, 3) = b_1 + b_2$ 与 $(2, -1) = b_1 - b_2$ 都落在 $L$ 中。而向量 $(1, 0)$ 不在其中：求解 $B_1 x = (1, 0)$ 得到 $x_1 = 2/5$ 与 $x_2 = -1/5$，二者都不是整数。

现在固定第二个基

$$
B_2 = \begin{pmatrix} 3 & 4 \\ 1 & 3 \end{pmatrix}
$$

其列为 $b'_1 = (3, 1)$ 与 $b'_2 = (4, 3)$。论断是 $L(B_1)$ 与 $L(B_2)$ 是同一个格。快速的论证是：$(4, 3) = 1 \cdot b_1 + 1 \cdot b_2$ 落在 $L(B_1)$ 中，而 $(1, 2) = 1 \cdot b'_2 - 1 \cdot b'_1$ 落在 $L(B_2)$ 中。两侧的每个基向量都是另一侧基向量的整数组合，因此这两个格共享生成集，是相等的。

读者可以在 Python 中验证这一点：

```python
import numpy as np


# A lattice in Z^2, stored as its basis B with columns b_1, b_2.
B1 = np.array([[3, 1], [1, 2]], dtype=np.int64)
B2 = np.array([[3, 4], [1, 3]], dtype=np.int64)


def lattice_point(B, x):
    return tuple(int(a) for a in B @ np.asarray(x, dtype=np.int64))


print("b_1  =", lattice_point(B1, [1, 0]))
# ==> b_1  = (3, 1)
print("b_2  =", lattice_point(B1, [0, 1]))
# ==> b_2  = (1, 2)
print("b'_2 =", lattice_point(B2, [0, 1]))
# ==> b'_2 = (4, 3)
print("b_1 + b_2 (in L(B1)) =", lattice_point(B1, [1, 1]))
# ==> b_1 + b_2 (in L(B1)) = (4, 3)
```

本章打印的每个 Python 代码块，也都在配套仓库中作为独立文件存在，位于 `chapter-code/ch07/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了如何克隆仓库以及这些代码所运行的环境。

这两个基生成同一个集合。下一节将命名支撑这一等式成立的代数结构。满足 $B_2 = B_1 U$ 的矩阵 $U$ 是一个行列式为 $\pm 1$ 的整数矩阵，称为幺模矩阵；同一个格的任意两个基之间都通过某个这样的 $U$ 相联系。

## <a id="the-algebra"></a>代数

### <a id="basis-over-zmathbbzz"></a>$\mathbb{Z}$ 上的基

满秩格 $L \subset \mathbb{R}^n$ 的一个基，是 $\mathbb{R}^n$ 中 $n$ 个线性无关的向量 $b_1, \ldots, b_n$ 的集合，使得 $L$ 中的每个元素都是这些 $b_i$ 的唯一整数组合。这个定义的骨架与第 2 章中域 $\mathbb{F}_p$ 上的基相符：$n$ 个无关向量恰好一次地张成结构中的每个元素。重要的区别在于系数来自 $\mathbb{Z}$，而不是来自某个域（Micciancio &amp; Goldwasser, 2002）。

$\mathbb{Z}$ 是一个含幺交换环，但不是域，因此“$\mathbb{Z}$ 上的基”的含义严格比“$\mathbb{Q}$ 或 $\mathbb{R}$ 上的基”更受限。只要读者尝试重新缩放一个基向量，这种限制就显现出来。在 $\mathbb{R}$ 上，$b_1$ 的任何非零倍数都生成同一条直线；在 $\mathbb{Z}$ 上，只有 $\pm b_1$ 才能做到这一点。向量 $2 b_1$ 生成由偶系数组合构成的真子格，并在原格中的指数为 2（Micciancio &amp; Goldwasser, 2002）。这正是第 2 章预先指向的那种更狭义的基。

### <a id="unimodular-change-of-basis"></a>幺模基变换

一个 $n$×$n$ 整数矩阵 $U$ 在行列式为 $\pm 1$ 时称为**幺模**（unimodular）。等价地，当 $U$ 与 $U^{-1}$ 都是整数矩阵时 $U$ 是幺模的；这一点可由伴随公式 $U^{-1} = \mathrm{adj}(U) / \det(U)$ 应用于整数 $U$ 推出（Micciancio &amp; Goldwasser, 2002）。幺模矩阵构成的群记作 $\mathrm{GL}_n(\mathbb{Z})$。

本节的核心定理是：两个基生成同一个格，当且仅当它们之间通过一个幺模基变换相联系。

**定理（基等价）。** 设 $B_1, B_2 \in \mathbb{R}^{n \times n}$ 是两个满秩矩阵。那么 $L(B_1) = L(B_2)$ 当且仅当存在幺模矩阵 $U \in \mathrm{GL}_n(\mathbb{Z})$ 使得 $B_2 = B_1 U$（Micciancio &amp; Goldwasser, 2002）。

证明只需两段。首先假设 $B_2 = B_1 U$，其中 $U$ 是某个幺模矩阵。那么 $B_2$ 的每一列都是 $B_1$ 各列的整数组合（系数是 $U$ 的各列，它们都是整数），所以 $L(B_2) \subseteq L(B_1)$。反向包含则通过写出 $B_1 = B_2 U^{-1}$ 并注意到 $U^{-1}$ 也是整数矩阵而得到，因为 $U$ 是幺模的。

反之，假设 $L(B_1) = L(B_2)$。$B_2$ 的每一列都落在 $L(B_1)$ 中，因此存在整数矩阵 $U$ 使得 $B_2 = B_1 U$。交换 $B_1$ 与 $B_2$ 的角色运行同样的论证，可得到整数矩阵 $V$ 使得 $B_1 = B_2 V$，于是 $B_1 = B_1 U V$，$U V = I$。对 $U V = I$ 取行列式得到 $\det U \cdot \det V = 1$。两个因子都是整数，所以各自为 $\pm 1$。因此 $U$ 是幺模的。

具体地，上面两个基之间的基变换矩阵是

$$
U = B_1^{-1} B_2 = \begin{pmatrix} 1 & 1 \\ 0 & 1 \end{pmatrix},
$$

其 $\det U = 1$。因此 $U$ 是幺模的，而 $B_1$ 与 $B_2$ 生成同一个格的论断在形式上是正确的。

### <a id="the-determinant-and-the-fundamental-parallelepiped"></a>行列式与基本平行多面体

满秩格 $L$ 的**行列式**定义为 $\det(L) = |\det B|$，其中 $B$ 是 $L$ 的任意一个基。与基无关这一点由等价定理推出：若 $B_2 = B_1 U$ 且 $U$ 幺模，则 $\det B_2 = \det B_1 \cdot \det U = \pm \det B_1$，取绝对值得到 $|\det B_2| = |\det B_1|$。因此 $\det(L)$ 只属于 $L$ 本身，而与基的选择无关（Micciancio &amp; Goldwasser, 2002）。

行列式有几何解释。基 $B$ 的**基本平行多面体**（fundamental parallelepiped）是半开区域

$$
\mathcal{P}(B) = \{B x : 0 \leq x_i < 1 \text{ for all } i\}.
$$

它的 $n$ 维体积等于 $\int_{[0,1]^n} |\det B| \, dx = |\det B|$，这是由线性映射 $x \mapsto B x$ 的 Jacobian 得出的，因此 $\det(L)$ 是任意一个基的基本平行多面体的体积（Micciancio &amp; Goldwasser, 2002）。还有一种等价的理解方式：$\det(L)$ 是每个格点所占的 $\mathbb{R}^n$ 体积。行列式小的格是稠密的，行列式大的格是稀疏的。

运行示例中 $\det B_1 = 3 \cdot 2 - 1 \cdot 1 = 5$，所以 $\det(L) = 5$。$L$ 的每个基本平行多面体的面积都是 $5$，无论读者用哪个基来画它。

图 7.1 展示了 $L$，其中 $b_1$ 与 $b_2$ 画成箭头，基本平行多面体加了阴影。

![带有基向量与基本平行多面体的二维格](../figures/ch07-fig1.svg)

*图 7.1. 二维格 $L$，其基为 $b_1 = (3, 1)$ 与 $b_2 = (1, 2)$。格点是基的整数组合。阴影平行四边形是面积为 $\det(L) = 5$ 的基本平行多面体 $\mathcal{P}(B)$。$\mathcal{P}(B)$ 按格向量作半开平移可铺满平面，且这种铺砌每个铺块恰好包含一个格点。*

基本平行多面体的内部不包含任何格点。$\mathcal{P}(B)$ 按格向量的半开平移铺满平面，每个铺块恰好有一个格点。若把平行四边形的每一边都闭合，则会重复计算边界点。

### <a id="the-dual-lattice"></a>对偶格

给定满秩格 $L \subset \mathbb{R}^n$，其**对偶格**（dual lattice）是

$$
L^* = \{y \in \mathbb{R}^n : \langle y, x \rangle \in \mathbb{Z} \text{ for all } x \in L\}.
$$

对于基为 $B$ 的格，对偶本身也是一个满秩格，它的一个基由 $B^{-T} = (B^{-1})^T$ 给出（Micciancio &amp; Goldwasser, 2002）。推导只需两行。向量 $y$ 落在 $L^{\ast}$ 中，当且仅当对每个 $k \in \mathbb{Z}^n$，$\langle y, B k \rangle = (B^T y)^T k$ 都是整数。在 $k = e_1, \ldots, e_n$ 处求值，可看出 $B^T y$ 的每个分量都是整数，因此 $B^T y \in \mathbb{Z}^n$，这等价于对 $z = B^T y \in \mathbb{Z}^n$ 有 $y = B^{-T} z$。

关于对偶的两条事实在第二部分其余部分中很重要。第一，对偶的对偶恒等式 $(B^{-T})^{-T} = B$ 给出 $L^{\ast\ast} = L$。双重对偶返回原格。第二，当 $B$ 是整数矩阵时，对偶基 $B^{-T}$ 一般是理性的而非整数，因此即使 $L \subseteq \mathbb{Z}^n$，$L^{\ast}$ 也未必落在 $\mathbb{Z}^n$ 之内。特殊情况 $L = \mathbb{Z}^n$ 是自对偶的，而其他每个满秩的 $L \subseteq \mathbb{Z}^n$ 都会产生分数对偶向量：$L \subseteq \mathbb{Z}^n$ 迫使 $\mathbb{Z}^n \subseteq L^{\ast}$，而 $\det(L^{\ast}) = 1/\det(L) < 1$ 排除了 $L^{\ast} \subseteq \mathbb{Z}^n$。对偶与 $L$ 处于同样的实张成空间中，但尺度不同。第 8 章用对偶来联系 LWE 实例的两个 $q$ 元格，第 13 章的对偶攻击则在缩放后的对偶格中寻找短向量；第 7 章只给出定义与计算恒等式，别的不作展开。Pontryagin 对偶与代数对偶 $\mathrm{Hom}(L, \mathbb{Z})$ 不在讨论范围内。

### <a id="successive-minima-and-minkowskis-bound"></a>逐次极小值与 Minkowski 界

满秩格 $L$ 的**逐次极小值**（successive minima）是一列实数

$$
\lambda_1(L) \leq \lambda_2(L) \leq \cdots \leq \lambda_n(L).
$$

$\lambda_i(L)$ 是使 $L$ 包含 $i$ 个欧几里得范数至多为 $r$ 的线性无关向量的最小实数 $r$。因此 $\lambda_1(L)$ 是 $L$ 中最短非零向量的长度，而 $\lambda_n(L)$ 是能容纳 $n$ 个线性无关格向量的最小半径（Micciancio &amp; Goldwasser, 2002）。

**Minkowski 定理（第一界）。** 对每个满秩格 $L \subset \mathbb{R}^n$，

$$
\lambda_1(L) \leq \sqrt{n} \cdot \det(L)^{1/n}.
$$

这是本书所用的 Minkowski 界形式（Micciancio &amp; Goldwasser, 2002）。证明把 Minkowski 凸体定理应用于一个适当缩放的、中心对称的凸体（例如一个立方体），再把得到的坐标界转换为欧几里得范数界。完整论证超出本书范围。Micciancio 与 Goldwasser 给出了完整证明（Micciancio &amp; Goldwasser, 2002）。后文真正重要的是这个界所留下的算法间隙，第 13 章会讨论它。

Minkowski 界是一个**存在性**陈述：它保证 $L$ 中存在一个短向量，但并不指出是哪一个。寻找最短向量，或寻找一个与 $\lambda_1(L)$ 相差因子 $\gamma$ 以内的向量，就是最短向量问题及其近似变体，本章后文会陈述它们。

运行示例的四个最短非零格向量是 $\pm b_2 = \pm(1, 2)$ 与 $\pm(2, -1) = \pm(b_1 - b_2)$，长度均为 $\sqrt{5}$，没有更短的格向量。论证是对 Gram 矩阵

$$
B_1^T B_1 = \begin{pmatrix} 10 & 5 \\ 5 & 5 \end{pmatrix},
$$

的一次有限情形检查，它给出 $\|i\,b_1 + j\,b_2\|^2 = 10 i^2 + 10 i j + 5 j^2$。在 $|i|, |j| \leq 1$ 上的九个取值中，最小非零值 $5$ 恰好在 $(i, j) \in \\{(0, \pm 1), \pm(1, -1)\\}$ 处取到。只要 $|i| \geq 2$ 或 $|j| \geq 2$，该二次型至少为 $10$，所以没有格向量短于 $\sqrt{5}$。于是 $\lambda_1(L) = \sqrt{5}$，远低于 Minkowski 界 $\sqrt{10} \approx 3.162$（Micciancio &amp; Goldwasser, 2002）。

## <a id="building-a-lattice-in-python"></a>用 Python 构建格

带 pytest 测试套件的完整实现位于 `solutions/ch07-lattices/`。下面的片段用 numpy 展示每种操作的核心思想。

> **注意 — 浮点运算在本节只是玩具规模的便利手段**
>
> 这些片段使用浮点线性代数（`np.linalg.solve`、`np.linalg.det`、`np.linalg.inv`），因为矩阵是 2×2 且元素为个位数，四舍五入回整数不会有歧义。格成员判定、行列式与幺模性都是精确的整数或有理数问题，因此一旦示例超出玩具规模，教学测试就应使用精确算术（`fractions.Fraction`、`sympy.Matrix` 或整数伴随公式）。具体的 ML-KEM 代码又有所不同：它在 $R_q = \mathbb{Z}_q[x]/(x^n + 1)$ 中做模多项式算术，而不是对大型实矩阵求浮点逆。

从格本身开始。维数为 $n$ 的满秩格存储为一个 $n \times n$ 整数基矩阵，其列即为基向量；一个格点就是某个整数向量 $x$ 的矩阵-向量乘积 $B x$：

```python
import numpy as np


# The basis B_1 from the start of the chapter, columns are b_1 and b_2.
B1 = np.array([[3, 1], [1, 2]], dtype=np.int64)


def lattice_point(B, x):
    return tuple(int(a) for a in B @ np.asarray(x, dtype=np.int64))


# A handful of lattice points in L(B_1).
print(lattice_point(B1, [ 0,  0]))
# ==> (0, 0)
print(lattice_point(B1, [ 1,  1]))
# ==> (4, 3)
print(lattice_point(B1, [ 2, -1]))
# ==> (5, 0)
print(lattice_point(B1, [-1,  2]))
# ==> (-1, 3)
```

基变换检查归结为求解整数线性方程组 $B_2 = B_1 U$，并检验 $U$ 是否幺模：

```python
import numpy as np


B1 = np.array([[3, 1], [1, 2]], dtype=np.int64)
B2 = np.array([[3, 4], [1, 3]], dtype=np.int64)


# Solve B_1 U = B_2 for U over the rationals; unimodular iff integer and det +/-1.
U = np.linalg.solve(B1.astype(float), B2.astype(float))
U_int = np.round(U).astype(np.int64)


print("U =", U_int.tolist())
# ==> U = [[1, 1], [0, 1]]
print("U is integer?", bool(np.allclose(U, U_int)))
# ==> U is integer? True
print("det U =", int(round(np.linalg.det(U_int.astype(float)))))
# ==> det U = 1
```

格的行列式是任意一个基的行列式的绝对值，等价定理保证它在幺模基变换下不变：

```python
import numpy as np


B1 = np.array([[3, 1], [1, 2]], dtype=np.int64)
U  = np.array([[1, 1], [0, 1]], dtype=np.int64)
B2 = B1 @ U


det_B1 = abs(int(round(np.linalg.det(B1.astype(float)))))
det_B2 = abs(int(round(np.linalg.det(B2.astype(float)))))
print("|det B1| =", det_B1)
# ==> |det B1| = 5
print("|det B2| =", det_B2)
# ==> |det B2| = 5
```

对偶基是 $B^{-T}$，通过 `numpy.linalg.inv` 加一次转置计算：

```python
import numpy as np


B = np.array([[3, 1], [1, 2]], dtype=float)
D = np.linalg.inv(B).T


# The dual basis is rational; displaying 5 * D shows it as a small integer matrix.
print("5 * D =", np.round(5 * D).astype(np.int64).tolist())
# ==> 5 * D = [[2, -1], [-1, 3]]


# B^T @ D should equal I: every (dual, primal) pair has the right inner product.
identity = B.T @ D
print("B^T @ D rounded =", np.round(identity, 9).tolist())
# ==> B^T @ D rounded = [[1.0, 0.0], [0.0, 1.0]]
```

对偶的对偶恒等式 $(B^{-T})^{-T} = B$ 值得明确看一下：

```python
import numpy as np


B = np.array([[3, 1], [1, 2]], dtype=float)
D  = np.linalg.inv(B).T
DD = np.linalg.inv(D).T
print("dual-of-dual equals B?", bool(np.allclose(DD, B)))
# ==> dual-of-dual equals B? True
```

最后，运行示例的 Minkowski 界是 $\sqrt{2} \cdot 5^{1/2} \approx 3.16$。对小整数系数作穷举搜索，可以找到一个满足该界（事实上远低于该界）的显式格向量：

```python
import math
import numpy as np


B = np.array([[3, 1], [1, 2]], dtype=np.int64)
n = B.shape[1]
det_L = abs(int(round(np.linalg.det(B.astype(float)))))
bound = math.sqrt(n) * (det_L ** (1.0 / n))
print("det(L) =", det_L)
# ==> det(L) = 5
print("Minkowski bound =", round(bound, 4))
# ==> Minkowski bound = 3.1623


best_len = float("inf")
best_coef = None
for i in range(-3, 4):
    for j in range(-3, 4):
        if (i, j) == (0, 0):
            continue
        v = B @ np.array([i, j], dtype=np.int64)
        length = float(np.linalg.norm(v))
        if length < best_len:
            best_len = length
            best_coef = (i, j)


v = B @ np.array(best_coef, dtype=np.int64)
print("shortest coefficients:", best_coef)
# ==> shortest coefficients: (-1, 1)
print("shortest vector:", tuple(int(x) for x in v))
# ==> shortest vector: (-2, 1)
print("length =", round(best_len, 4))
# ==> length = 2.2361
```

最短向量的长度为 $\sqrt{5} \approx 2.236$，稳稳低于 Minkowski 界 $\sqrt{10} \approx 3.162$。本章位于 `tests/ch07/` 的 pytest 套件会在更大的二维与三维示例上运行同样的检查，并确认该界在每一个示例上都成立。

## <a id="svp-cvp-and-what-the-attacks-look-like"></a>SVP、CVP 以及攻击的模样

第二部分关心的两个算法问题，直接用逐次极小值来陈述。第一个要求给出最短向量，第二个要求给出离目标点最近的格向量。

**最短向量问题（SVP）。** 输入是满秩格 $L \subset \mathbb{R}^n$ 的一个基 $B$。输出是一个非零向量 $v \in L$，满足 $\|v\|_2 = \lambda_1(L)$（Micciancio &amp; Goldwasser, 2002）。

**最近向量问题（CVP）。** 输入是满秩格 $L \subset \mathbb{R}^n$ 的一个基 $B$，以及一个目标点 $t \in \mathbb{R}^n$。输出是一个使 $\|v - t\|_2$ 最小的向量 $v \in L$（Micciancio &amp; Goldwasser, 2002）。

两个问题都有**近似**变体与**间隙**变体。固定一个松弛因子 $\gamma \geq 1$。

- 近似最短向量问题 $\mathrm{SVP}_\gamma$ 要求一个非零的 $v \in L$，满足 $\|v\|_2 \leq \gamma \lambda_1(L)$（Micciancio &amp; Goldwasser, 2002）。
- 间隙最短向量问题 $\mathrm{GapSVP}_\gamma$ 是一个承诺判定问题：给定 $B$ 与阈值 $d$，判定是 $\lambda_1(L) \leq d$ 还是 $\lambda_1(L) > \gamma d$，并承诺其中之一成立（Micciancio &amp; Goldwasser, 2002）。
- 近似最近向量问题 $\mathrm{CVP}_\gamma$ 要求 $v \in L$ 满足 $\|v - t\|_2 \leq \gamma \cdot \mathrm{dist}(t, L)$。
- 间隙最近向量问题 $\mathrm{GapCVP}_\gamma$ 是对应的承诺判定问题：判定是 $\mathrm{dist}(t, L) \leq d$ 还是 $\mathrm{dist}(t, L) > \gamma d$。
- 最短独立向量问题 $\mathrm{SIVP}_\gamma$ 要求 $n$ 个线性无关的格向量，其最大范数至多为 $\gamma \cdot \lambda_n(L)$（Micciancio &amp; Regev, 2009, sec. 2）。

这些近似与间隙问题是 worst-case 到 average-case 归约所用的语言。Regev 2009 的结果大致是说：针对合适 LWE 实例的高效算法，会给出求解最坏情况格问题（如 $\mathrm{GapSVP}$ 与 $\mathrm{SIVP}$）的量子算法，近似因子为 $\tilde{O}(n/\alpha)$，它随维数 $n$ 与 LWE 噪声率 $\alpha$ 的倒数增长。精确陈述取决于模数与误差率。第 8 章给出参数化版本，而不是把 $\gamma$ 当作未指定的常数（Regev, 2009）。

Minkowski 界是 $\lambda_1$ 的上界，而 $\lambda_1$ 是 SVP 的输出范数。该界表明短向量存在，但不说明如何找到它。弥合“由 Minkowski 可知短向量存在”与“这里有一个能产出它的算法”之间的差距，正是格密码分析的主题。如果存在高效算法能在部署方案所用的近似因子与结构化实例上弥合这一差距，那么第二部分背后的标准困难性假设就会受到严重削弱。第 13 章讲解 BKZ 及其衍生算法，说明具体的攻击估计如何依赖于块大小参数，并展示 ML-KEM 的参数是如何对照这些估计进行评估的（Albrecht et al., 2024; Avanzi et al., 2021; National Institute of Standards and Technology, 2024）。

最后一点观察为本节收尾。二维的 SVP 是容易的。基向量的少量整数组合可以用暴力法检查，而二维归约算法（Lagrange 方法，即 Lenstra-Lenstra-Lovász（LLL）算法的前身）可在多项式时间内找到最短向量。ML-KEM-512 固定一个次数为 $n$ 的多项式环，$n = 256$，模块秩 $k = 2$，在 $\mathbb{Z}_q$ 上有 $k \cdot n = 512$ 个系数，其中 $q = 3329$（National Institute of Standards and Technology, 2024）。具体的攻击并不简单地是“维数 512 的 SVP”。它们把 Module-LWE 实例归约为 $q$ 元格问题，其攻击维数与代价取决于所选的原始攻击、对偶攻击或混合攻击模型。第 13 章解释 BKZ 风格的估计如何把这些结构化的 Module-LWE 实例转化为具体的安全估计。

## <a id="tradeoffs-inside-part-ii"></a>第二部分内部的权衡

格、基、行列式与对偶格，是第二部分后续每一章所依赖的背景对象。

| 章 | 它为此处构建的对象增加了什么 |
| --- | --- |
| 8 | 带误差学习（LWE），一个与 $q$ 元格相关联的计算假设 |
| 9 | Ring-LWE 与 Module-LWE：从普通整数格走向结构化模块 |
| 10 | Regev 加密，最简洁的格公钥加密方案 |
| 11 | ML-KEM，由 Module-LWE 加上第 5 章的 Fujisaki-Okamoto 变换构成 |
| 12 | ML-DSA，把 Module-SIS 加入 Module-LWE，并以带中止的 Fiat-Shamir 签名 |
| 13 | 格密码分析：BKZ、归约，以及确定 ML-KEM 参数的估计 |

表中的行有两行容易被误读。把 LWE 读作模 $q$ 的含噪线性代数。从几何上看，一批 LWE 样本是一个有界距离译码（BDD）式或有噪 CVP 式的实例：观测向量落在某个结构化的 $q$ 元格点附近，而对手必须或者恢复秘密（搜索 LWE），或者把含噪样本与均匀样本区分开（判定 LWE）（Regev, 2009）。第 9 章所使用的环 $R_q = \mathbb{Z}_q[x]/(x^n + 1)$ 本身并不是格；它是用来描述 Ring-LWE 与 Module-LWE 实例的模算术层，而这些实例的底层困难性则通过结构化的 $q$ 元格来分析。

第 8 章就是紧接着的下一步：它把这里构建的对象转化为 LWE 困难性假设。

## <a id="exercises"></a>练习

**练习 1. 验证一个幺模基变换。** 取本章开头的 $B_1$ 与 $B_2$。手工计算 $U = B_1^{-1} B_2$，检查每个元素都是整数，并计算 $\det U$。然后换一种方式构造 $U$：直接把 $B_2$ 的每一列表示成 $B_1$ 各列的整数组合，并把系数收集成一个矩阵。两种构造必须一致。

**练习 2. 三维格上的对偶的对偶。** 固定基

$$
B = \begin{pmatrix} 2 & 0 & 1 \\ 1 & 3 & 0 \\ 0 & 1 & 4 \end{pmatrix}.
$$

用 Python 中的 `numpy.linalg.inv` 与转置计算对偶基 $D = B^{-T}$。用同样的方法计算 $D$ 的对偶，记为 $D^{(2)}$，并验证 $D^{(2)}$ 在浮点误差范围内等于 $B$。用一句话解释为什么 $D$ 的元素一般是有理数而不是整数。

**练习 3. 对角格上的 Minkowski 界。** 取 $B = \mathrm{diag}(2, 3, 5, 7)$ 作为满秩格 $L \subset \mathbb{Z}^4$ 的基。用 Python 计算 $\det(L)$ 与 Minkowski 界 $\sqrt{4} \cdot \det(L)^{1/4}$。然后找出一个欧几里得范数低于该界的显式非零格向量，并报告它在给定基下的整数系数。

**练习 4. 凭记忆陈述 SVP 与 CVP。** 不要看上文，写出最短向量问题与最近向量问题，含其输入与输出。然后陈述近似版本 $\mathrm{SVP}_\gamma$ 与 $\mathrm{CVP}_\gamma$，以及承诺判定版本 $\mathrm{GapSVP}_\gamma$ 与 $\mathrm{GapCVP}_\gamma$。把你的陈述与 Micciancio-Goldwasser 2002（Micciancio &amp; Goldwasser, 2002）及 Regev 2009（Regev, 2009）中的定义对照，并记下任何差异。

这些练习的完整解答与编者注在[附录 D 第 7 章](../appendix-d-solutions/ch07)。另有一条重建而非阅读的路线：包 `exercises/ch07-lattices` 把本章讲授的每个函数都替换成了桩函数。运行 `PQC_IMPL=exercises pytest tests/ch07`，即可让测试套件为你的版本评分，而同一套件也用于验证参考实现。

## <a id="references"></a>参考文献

- <a id="bib-latticeestimator"></a>Albrecht, M. R., et al. (2024). *Lattice Estimator*. Open-source tool, github.com/malb/lattice-estimator. [https://github.com/malb/lattice-estimator](https://github.com/malb/lattice-estimator)
- <a id="bib-kyberround3spec"></a>Avanzi, R., Bos, J., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schanck, J. M., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2021). *CRYSTALS-Kyber Algorithm Specifications and Supporting Documentation (Version 3.02)*. NIST Post-Quantum Cryptography Project, Round 3 submission package. [https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf](https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf)
- <a id="bib-miccianciogoldwasser2002"></a>Micciancio, D., &amp; Goldwasser, S. (2002). *Complexity of Lattice Problems: A Cryptographic Perspective* (Vol. 671). Kluwer Academic Publishers. [https://link.springer.com/book/10.1007/978-1-4615-0897-7](https://link.springer.com/book/10.1007/978-1-4615-0897-7)
- <a id="bib-micciancioregev2009"></a>Micciancio, D., &amp; Regev, O. (2009). Lattice-based cryptography. In D. J. Bernstein, J. Buchmann, &amp; E. Dahmen (Eds.), *Post-Quantum Cryptography* (pp. 147–191). Springer. [https://doi.org/10.1007/978-3-540-88702-7\_5](https://doi.org/10.1007/978-3-540-88702-7_5)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-regev2009"></a>Regev, O. (2009). On lattices, learning with errors, random linear codes, and cryptography. *Journal of the ACM*, *56*(6), 34:1-34:40. [https://doi.org/10.1145/1568318.1568324](https://doi.org/10.1145/1568318.1568324)

---

**← 上一页：** [第 6 章：重新审视数字签名](../part-1-foundations/ch06-digital-signatures-reconsidered) ｜ **下一页：** [第 8 章：LWE 问题](ch08-the-lwe-problem) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 13, 2026*
