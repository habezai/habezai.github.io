---
title: Chapter-13-Lattice-Cryptanalysis
parent: Part-2-Lattices
---

# <a id="_top"></a>第 13 章：格密码分析

[首页](../index) › [第二部分：基于格的密码学](index) › 第 13 章：格密码分析

## 本页目录

- [一个真正能运行的玩具原始攻击](#a-toy-primal-attack-that-actually-runs)
- [四个问题与两种工具](#the-four-problems-and-the-two-tools)
- [ML-KEM 的逐步密码分析](#step-by-step-cryptanalysis-of-ml-kem)
  - [原始嵌入](#the-primal-embedding)
  - [对偶区分器](#the-dual-distinguisher)
  - [Python 中的核心-SVP 估计器](#a-core-svp-estimator-in-python)
  - [从块大小到 NIST 安全类别](#from-block-size-to-nist-security-category)
- [同一估计器用于 ML-DSA](#the-same-estimator-against-ml-dsa)
- [估计器如何过度简化](#how-the-estimator-oversimplifies)
- [小秘密玩具中的译码器边界密钥恢复](#decoder-boundary-key-recovery-in-the-small-secret-toy)
- [第二部分内部的取舍](#tradeoffs-inside-part-ii)
- [第二部分在哪里结束，第三部分从哪里接续](#where-part-ii-ends-and-part-iii-picks-up)
- [练习](#exercises)
- [参考文献](#references)

格归约寻找短向量。具体的 LWE 安全性是关于该搜索的陈述：原始攻击（primal attack）从 LWE 样本构建一个格，其中秘密和误差构成一个短向量，参数的设定使得格归约无法在攻击者的时间预算内到达它。Regev 的归约是该问题族所依赖的最坏情况基础，它不给出具体代价（Regev, 2009）。Kyber 第三轮提交的安全性表（表 4）为 ML-KEM 参数集下的 Module-LWE 把这一具体声明精确化。FIPS 203 标准化 ML-KEM 参数集，并陈述 ML-KEM-512、ML-KEM-768 和 ML-KEM-1024 的类别声明（Avanzi et al., 2021; National Institute of Standards and Technology, 2024a）。`solutions/ch13-lattice-cryptanalysis/` 处的重新实现在五个块大小以内复现 Kyber 第三轮提交表 4 中全部三个参数集的块大小。它只使用该提交的等式 9、Chen 2013 的根-Hermite 因子、Becker、Ducas、Gama 和 Laarhoven 2016 的经典筛法指数，以及 Laarhoven 2015 年学位论文中的量子指数。

## <a id="a-toy-primal-attack-that-actually-runs"></a>一个真正能运行的玩具原始攻击

格归约获胜的参数区间极其微小。一个 $n = 4$ 个未知数、$q = 97$、$m = 8$ 个样本的扁平 LWE 实例能装入一个十三维格，LLL 在毫秒内恢复秘密。同一构造放大到 ML-KEM-768 参数集，得到的格维数为 $d = 1419$。在该格上，核心-SVP 模型给出约 $2^{182}$ 次经典运算的保守估计；Kyber 第三轮表 4 的核心-SVP 数字是 $2^{183}$（Avanzi et al., 2021）。

固定一个具体实例。从一个带种子的 numpy 生成器采样矩阵 $A \in \mathbb{Z}_{97}^{8 \times 4}$、秘密 $\mathbf{s} \in \\{-1, 0, 1\\}^4$ 和误差 $\mathbf{e} \in \\{-1, 0, 1\\}^8$，并令 $\mathbf{b} = A \mathbf{s} + \mathbf{e} \bmod 97$。秘密分布是 ML-KEM 所用居中二项分布的最简单的可能小秘密类比（National Institute of Standards and Technology, 2024a）。下面的嵌入依赖这一选择：它植入的向量把 $-\mathbf{s}$ 与 $\mathbf{e}$ 并排放置，因此该向量只有在秘密和误差都短时才短。下一节中 LWE 的 BDD 形式只需要误差短。误差分布与第 8 章的玩具实例一致。具体的秘密和误差从 numpy 种子中得出：秘密是 $\mathbf{s} = (-1, 1, -1, 0)$，误差是 $\mathbf{e} = (-1, -1, 0, 0, 0, -1, -1, -1)$。

原始嵌入把 LWE 样本提升到一个格中，该格以 $(\mathbf{e}, -\mathbf{s}, 1)$ 为其向量之一，这正是 Kyber 第三轮提交的原始攻击所构建的唯一-SVP 实例（Avanzi et al., 2021, sec. 5.1.2）。构造如下：在一个 $(m + n + 1) \times (m + n + 1)$ 整数矩阵中堆叠三个块行。其行是基向量，如同第 8 章的 $\Lambda_q^\perp(A)$ 块，只是第 7 章把它们放在列中。顶部 $m$ 行是 $q$ 倍的单位矩阵，强制前 $m$ 个坐标位于 $q \mathbb{Z}^m$ 中。中间 $n$ 行把 $A^{\top}$（在前 $m$ 列）与 $I_n$（在接下来的 $n$ 列）配对，告诉格秘密坐标的任何整数组合都会把相应的 $A$ 列组合贡献到第一个块。底部行把 $\mathbf{b}$ 放在前 $m$ 列，并把单个 $1$ 放在最后一列，从而植入目标。

形如 $(\mathbf{e}, -\mathbf{s}, 1)$ 的向量按构造总在格中。取一份底部行。对每个 $j$，减去 $s_j$ 份第 $j$ 个中间行。加上每个顶部行的正确倍数。第一个块变成 $\mathbf{b} - A \mathbf{s} = \mathbf{e}$。中间块变成 $-\mathbf{s}$。最后一个坐标是 $1$。在带种子的实例上，范数为 $\sqrt{\|\mathbf{e}\|^2 + \|\mathbf{s}\|^2 + 1} = \sqrt{5 + 3 + 1} = 3$。同维数 $d = 13$、行列式 $V = q^8$ 的随机格，在高斯启发式下的最短向量范数约为 $\sqrt{d / (2 \pi e)} \cdot V^{1/d} \approx 14.6$（Gama &amp; Nguyen, 2008）。所以 $(\mathbf{e}, -\mathbf{s}, 1)$ 比一般期望短得多，这使其有可能被 LLL 返回。LLL 的保证并不承诺这一点：在 $d = 13$ 时，它只把第一个归约向量界定在最短向量的因子 $2^{(d-1)/2} = 64$ 以内（Lenstra et al., 1982 中的命题 1.11）。下面带种子的运行所展示的是：在这个实例上，植入向量被精确地、至多差一个符号地找回。

下面的代码块定义了一个玩具 LLL（1982 年 Lenstra-Lenstra-Lovász 论文中在标准参数 $\delta = 3/4$ 下的交换与尺寸归约循环），并在 Kannan 嵌入上运行它。

```python
import numpy as np




def lll(basis, delta=0.75):
    """Toy educational LLL: the standard size-reduce / swap loop at parameter delta."""
    B = basis.astype(float).copy()
    dim = B.shape[0]


    def gso():
        Q = np.zeros_like(B)
        mu = np.zeros((dim, dim))
        for i in range(dim):
            Q[i] = B[i].copy()
            for j in range(i):
                mu[i, j] = B[i] @ Q[j] / (Q[j] @ Q[j])
                Q[i] = Q[i] - mu[i, j] * Q[j]
        return Q, mu


    k = 1
    while k < dim:
        Q, mu = gso()
        for j in range(k - 1, -1, -1):
            if abs(mu[k, j]) > 0.5:
                B[k] = B[k] - round(mu[k, j]) * B[j]
                Q, mu = gso()
        if Q[k] @ Q[k] >= (delta - mu[k, k - 1] ** 2) * (Q[k - 1] @ Q[k - 1]):
            k += 1
        else:
            B[[k, k - 1]] = B[[k - 1, k]]
            k = max(k - 1, 1)
    return B.astype(int)




rng = np.random.default_rng(0)
n, m, q = 4, 8, 97
A = rng.integers(0, q, size=(m, n))
s = rng.integers(-1, 2, size=n)
e = rng.integers(-1, 2, size=m)
b = (A @ s + e) % q


# Kannan primal embedding of dimension m + n + 1 = 13.
d = m + n + 1
basis = np.zeros((d, d), dtype=int)
basis[:m, :m] = q * np.eye(m, dtype=int)
basis[m:m + n, :m] = A.T
basis[m:m + n, m:m + n] = np.eye(n, dtype=int)
basis[m + n, :m] = b
basis[m + n, m + n] = 1


planted = np.concatenate([e, -s, [1]])
print(f"planted secret s = {s.tolist()}")
# ==> planted secret s = [-1, 1, -1, 0]
print(f"planted error  e = {e.tolist()}")
# ==> planted error  e = [-1, -1, 0, 0, 0, -1, -1, -1]
print(f"planted (e || -s || 1) norm = {float(np.linalg.norm(planted)):.4f}")
# ==> planted (e || -s || 1) norm = 3.0000


reduced = lll(basis)
shortest = reduced[0]
print(f"LLL shortest row norm      = {float(np.linalg.norm(shortest)):.4f}")
# ==> LLL shortest row norm      = 3.0000
print(f"equals planted vector ?    {np.array_equal(shortest, planted) or np.array_equal(shortest, -planted)}")
# ==> equals planted vector ?    True
```

本章打印的每个 Python 代码块在配套仓库中也是一个独立文件，位于 `chapter-code/ch13/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆与环境配置。

LLL 在第一个归约行上恢复植入向量。恢复的中间块是 $-\mathbf{s}$，恢复的第一个块是 $\mathbf{e}$。用最后一个坐标归一化可恢复符号，因为 LLL 可能返回取负的植入向量。攻击在十三维终止。

实例的放大令人不快。ML-KEM-768 在次数为 $256$ 的多项式环上有 $k = 3$ 个模块行，给出有效 LWE 维数 $kn = 768$（National Institute of Standards and Technology, 2024a）。在已发布的最优样本数下，Kannan 嵌入的维数为 $d = 1419$（Avanzi et al., 2021）。仅靠 LLL 无法处理维数 1419。本章其余部分量化“LLL 在 $d = 13$ 有效”与“核心-SVP 模型在 $d = 1419$ 给出约 $2^{182}$ 次经典运算的保守估计”之间的差距。

## <a id="the-four-problems-and-the-two-tools"></a>四个问题与两种工具

第 7 章精确陈述了 SVP、CVP 和 $\mathrm{GapSVP}_\gamma$（Micciancio &amp; Goldwasser, 2002）。Module-LWE 的攻击分析还依赖这些问题的两个松弛。有界距离译码（BDD）是 CVP 的承诺版本，其中目标被保证接近格。唯一-SVP 是 SVP 的承诺版本，其中最短向量比每个与它线性无关的格向量都短得多。原则上两个松弛都比完整问题更容易。它们都是 LWE 在实践中归约到的对象。

**有界距离译码（BDD）。** BDD 的输入是一个格 $L \subset \mathbb{R}^d$ 的基 $B$、一个目标 $\mathbf{t} \in \mathbb{R}^d$，以及一个承诺：对某个松弛因子 $\gamma \geq 1$，$\mathrm{dist}(\mathbf{t}, L) < \lambda_1(L) / (2 \gamma)$。输出是最接近 $\mathbf{t}$ 的格点，在 Lyubashevsky-Micciancio 记号中记为 $\mathrm{BDD}_{1/(2\gamma)}$（Lyubashevsky &amp; Micciancio, 2009 中的定义 2）。目标严格位于最小距离一半以内的承诺保证了唯一性。只要归约基足够好，Babai 的最近平面算法就在多项式时间内求解 BDD（Babai, 1986），而针对 LWE 的 Lindner-Peikert 译码攻击是在 LWE 格的 BKZ 归约基上进行的加宽最近平面搜索（Lindner &amp; Peikert, 2011, sec. 4）。LWE 就是一个 BDD 实例。公开的 LWE 样本 $(A, \mathbf{b})$ 对应于一个接近由 $A$ 的列在模 $q$ 下张成的格的目标 $\mathbf{b}$。误差 $\mathbf{e}$ 就是目标接近的承诺。

**唯一-SVP。** uSVP 的输入是一个格 $L$ 的基 $B$，以及一个承诺 $\lambda_2(L) > \gamma \lambda_1(L)$。输出是一个最短非零向量（Lyubashevsky &amp; Micciancio, 2009 中的定义 1）。承诺就是一个间隙。这里 $\lambda_2$ 是第 7 章的第二逐次最小值，因此该承诺说每个不是最短向量倍数的格向量都比它长 $\gamma$ 倍以上。最短向量自身的倍数不计入。间隙越大，实例越容易。上一节的 Kannan 嵌入把 LWE 样本转化为唯一-SVP 实例。原始攻击通过以足够大的块大小 $\beta$ 运行 BKZ 来求解该实例，使得最短向量在归约基最后 $\beta$ 个 Gram-Schmidt 向量（接下来定义）上的投影比其中第一个更短。

**Gram-Schmidt 正交化。** LLL 的测试、BKZ 输出的形状以及原始攻击的成功条件，都以基的 Gram-Schmidt 正交化（GSO）来陈述。按顺序取基向量。第一个 Gram-Schmidt 向量就是第一个基向量。后面每个都是其基向量在所有更早基向量上的正交投影，通过从该基向量中减去它在每个更早 Gram-Schmidt 向量上的投影得到，因此 Gram-Schmidt 向量两两正交（Lenstra et al., 1982, p. 516）。它们的长度相乘等于格的行列式（Lenstra et al., 1982, p. 517）。它们一般不是格向量，因为这些投影的系数是分数。上面的玩具 LLL 在其 `gso` 辅助函数中计算它们，即 `Q` 的各行，系数在 `mu` 中，其交换测试比较相邻长度。

原始攻击的代价估计依赖两部分：一个函数 $\delta(\beta)$，说明在给定块大小下 BKZ 输出向量有多短；以及一个代价模型，为块大小 $\beta$ 下一次 SVP 预言机调用定价。

**LLL。** 1982 年的 Lenstra-Lenstra-Lovász 算法是多项式时间基线（Lenstra et al., 1982）。给定秩为 $d$ 的格 $L$ 的基 $B$，标准参数 $\delta = 3/4$ 下的 LLL 输出一个归约基，其第一个向量满足 $\|b_1\| \leq 2^{(d - 1)/2} \cdot \lambda_1(L)$（Lenstra et al., 1982）。更一般地，近似因子是 $\alpha^{(d-1)/2}$，其中 $\alpha = 1/(\delta - 1/4)$，对 $d$ 呈指数，这是这里唯一需要的点。运行时间是 $d$ 和输入位长的多项式。LLL 强到足以求解上一节的玩具问题。它又弱到直接对抗 ML-KEM 毫无用处。近似因子随 $d$ 指数增长。在 $d \approx 1419$ 时，因子 $2^{(d-1)/2}$ 约为 $2^{709}$。这比原始攻击必须看到的 ML-KEM-768 唯一-SVP 间隙大许多个数量级，因此该保证在这个维数上不承诺任何东西。最坏情况界也无法表明 LLL 失败：在 $d = 13$ 时它允许因子 $64$，而带种子的运行精确地至多差一个符号地返回植入向量。使 ML-KEM 超出 LLL 触及范围的是下一节的代价分析，其成功条件在 ML-KEM-768 需要接近 $625$ 的 BKZ 块大小，而 LLL 就是块大小为 $2$ 的 BKZ。

**BKZ。** 块 Korkine-Zolotarev 算法用块大小 $\beta$ 来参数化格归约（Schnorr &amp; Euchner, 1994）。当 $\beta = 2$，BKZ 退化为 LLL。当 $\beta = d$，BKZ 退化为在整个格上的一次精确 SVP 预言机调用。对于中间 $\beta$，BKZ 在秩为 $\beta$ 的子基上迭代 SVP 预言机，直到整个基被归约。输出质量由根-Hermite 因子 $\delta(\beta)$ 量化，闭式近似

$$
\delta(\beta) = \left( \frac{(\pi \beta)^{1/\beta} \cdot \beta}{2 \pi e} \right)^{\!1 / (2 (\beta - 1))}
$$

对 $\beta \gtrsim 50$ 有效，是 Kyber 第三轮提交使用的那一个，并引用 Chen 2013 学位论文以及 Albrecht-Player-Scott 估计器（Albrecht et al., 2015; Avanzi et al., 2021; Chen, 2013）。使 BKZ 能在这些块大小下运行的实践改进，其中包括提前中止和剪枝枚举，来自 BKZ 2.0（Chen &amp; Nguyen, 2011）。在 $\beta = 100$ 时，$\delta \approx 1.0093$。在 $\beta = 500$ 时，$\delta \approx 1.0034$。在小 $\beta$ 时，渐近公式不是有用的根-Hermite 因子，在密码学感兴趣的维数中于 LLL 归约基上观察到的经验值约为 $\delta \approx 1.0219$（Gama &amp; Nguyen, 2008）。

BKZ 在维数 $d$、行列式 $V$ 的格上的第一个 Gram-Schmidt 向量范数约为 $\delta(\beta)^{d - 1} \cdot V^{1/d}$。几何级数假设（GSA）是启发式：后续 Gram-Schmidt 长度从那里按几何级数下降，每个约为前一个的 $\delta(\beta)^{-2}$ 倍（Avanzi et al., 2021, sec. 5.1.2）。从一计数，第 $i$ 个的长度约为 $\delta(\beta)^{d - 2i + 1} \cdot V^{1/d}$，原始攻击的成功条件就是这样得出的。Kyber 规范从零计数，所以其指数写作 $d - 2i - 1$，其索引比本章低一。

**核心-SVP 代价。** 核心-SVP 模型（Kyber 从 NewHope 密钥交换的安全性分析中采用）把攻击的位安全性报告为在攻击成功的块大小下对 BKZ 的 SVP 预言机一次调用的代价（Alkim et al., 2016, sec. 6.1; Avanzi et al., 2021, sec. 5.1.1）。它把该预言机定价为筛法（已知最佳经典算法），启发式地记为 $2^{0.292 \beta}$，当在其内部应用 Laarhoven 的量子搜索时，去掉低阶项后记为 $2^{0.265 \beta}$（Becker et al., 2016; Laarhoven, 2015, sec. 14.2.10）。

本章其余部分计算的每个块大小 $\beta$，都通过这两个启发式指数转换为 $0.292 \beta$ 个经典和 $0.265 \beta$ 个量子核心-SVP 位。

> **注 — 核心-SVP 不计算什么**
>
> **低阶项。** 筛法的经典代价是一个启发式、渐近的估计，即 $(3/2)^{\beta/2 + o(\beta)} \approx 2^{0.292 \beta + o(\beta)}$ 次运算，它假设筛法的向量表现得如同在球面上均匀分布（Becker et al., 2016, sec. 7）。该方法学有意忽略 $o(\beta)$ 次指数因子以及 BKZ 所做的 SVP 预言机调用次数（一个多项式因子）。Kyber 团队自己对被省略项的说法是：在“免费维数”技术之前的实验中，隐藏其中的代价是正的；并且这种次指数加速使得总 $o(\beta)$ 项在渐近上和具体上究竟是正还是负并不清楚（Avanzi et al., 2021, sec. 5.2）。被省略的因子可以把估计推向任一方向。结果是攻击者工作量的保守基线，而不是形式下界。
>
> **内存。** 经典估计按 RAM 模型计数，其中即使对指数级大的内存的访问也是免费的（Avanzi et al., 2021, sec. 5.1.1）。Laarhoven 的学位论文把量子搜索应用于筛法的最近邻步骤，将估计降低到 $(13/9)^{\beta/2 + o(\beta)} \approx 2^{0.265 \beta + o(\beta)}$，同样是启发式和渐近的（Laarhoven, 2015, sec. 14.2.10）。该数字也假设了一种内存模型：量子搜索通过类似 RAM、可量子寻址的内存读取筛法的经典列表，学位论文指出这样的内存“看起来尤其具有挑战性，特别是对于第一代量子计算机”（Laarhoven, 2015, sec. 14.1）。Laarhoven、Mosca 和 van de Pol 更早的量子搜索筛法最多达到 $2^{0.268 \beta + o(\beta)}$，同样是启发式且在相同内存假设下（Laarhoven et al., 2015 中的定理 4 和 §1.5）。
>
> **门。** 核心-SVP 数字不是门计数。Kyber 规范把它记为 $2^{0.292 \beta}$ 个 CPU 周期，并保留在表 4 自己的行中（$118$、$183$ 和 $256$ 个经典位），与它报告为 $\log_2$ 门的精细估计（$151.5$、$215.1$ 和 $287.3$）分开；后者把筛法定价为显式电路，加入渐进筛法开销和免费维数节省，是规范用来对照 AES 的数字（Avanzi et al., 2021 中的表 4，§4.4，代价核算在 §5.2 和 §5.2.1）。下面“从块大小到 NIST 安全类别”中的 NIST 类别下限是源自 AES 的门计数参考代价（National Institute of Standards and Technology, 2016）。把核心-SVP 数字对照它们，是把代理位与门进行比较，规范说核心-SVP 估计对于经典攻击小于 AES 门计数（Avanzi et al., 2021, sec. 4.4）。定量比较需要电路代价模型，而精细那一行提供了它。

## <a id="step-by-step-cryptanalysis-of-ml-kem"></a>ML-KEM 的逐步密码分析

### <a id="the-primal-embedding"></a>原始嵌入

Kyber 第三轮提交把原始攻击的成功条件陈述为 5.1.2 节的等式 9（Avanzi et al., 2021）。从模块秩 $k$、多项式次数 $n$、模数 $q$、秘密-误差系数标准差 $\sigma$ 的 Module-LWE 实例开始。攻击者选择样本数 $m \in [1, (k + 1) n]$，构建维数 $d = m + kn + 1$、体积 $q^m$ 的格，并运行 BKZ-$\beta$。攻击成功当且仅当植入短向量在最后 $\beta$ 个 Gram-Schmidt 向量上的投影比那 $\beta$ 个中的第一个（即 BKZ-$\beta$ 基的第 $(d - \beta + 1)$ 个 Gram-Schmidt 向量）更短。植入向量在 $\beta$ 维子空间上的投影的期望范数为 $\sigma \sqrt{\beta}$。在几何级数假设下，那个 Gram-Schmidt 向量的长度为 $\delta(\beta)^{2 \beta - d - 1} \cdot q^{m / d}$。

结合两者得到等式 9：

$$
\sigma \sqrt{\beta} \; \leq \; \delta(\beta)^{2 \beta - d - 1} \cdot q^{m / d}.
$$

攻击者选择使某个 $m$ 满足不等式的最小 $\beta$。更大的 $m$ 给出更多样本和更大的格维数。更大的 $d$ 把指数 $2 \beta - d - 1$ 下移，这对攻击者不利。更大的 $d$ 也让 $q^{m/d}$ 吸收更多模数，这对攻击者有利。两种效应相互权衡，存在一个唯一的估计器所搜索的最优点。Kyber 第三轮提交在特定的 $m$ 值（三个参数集分别为 $m = 486, 650, 860$）报告其最小 $\beta$。下面的估计器为 ML-KEM-768 和 ML-KEM-1024 选择了略有不同的 $m$，这是下面估计器小节中复现差距故事的一部分（Avanzi et al., 2021）。

对 ML-KEM，秘密-误差系数标准差是 $\sigma = \sqrt{\eta_1 / 2}$，其中 $\eta_1$ 是密钥生成噪声的居中二项参数（National Institute of Standards and Technology, 2024a）。在 ML-KEM-768，$\eta_1 = 2$，所以 $\sigma = 1$。

```python
import math




def delta_beta(beta):
    """Chen 2013 root-Hermite factor approximation."""
    numerator = ((math.pi * beta) ** (1.0 / beta)) * beta
    return (numerator / (2.0 * math.pi * math.e)) ** (1.0 / (2.0 * (beta - 1)))




def primal_succeeds(beta, d, q, m, sigma):
    """Kyber Round 3 submission equation 9."""
    log_lhs = math.log(sigma * math.sqrt(beta))
    log_rhs = (2 * beta - d - 1) * math.log(delta_beta(beta)) + (m / d) * math.log(q)
    return log_lhs <= log_rhs




# ML-KEM-768: k = 3, n = 256, q = 3329, eta_1 = 2, sigma = 1.
k, n, q, sigma = 3, 256, 3329, 1.0
# Try the attack at the published optimal number of samples m = 650 (d = 1419).
m = 650
d = m + k * n + 1
print(f"ML-KEM-768 lattice dimension d = {d}")
# ==> ML-KEM-768 lattice dimension d = 1419
print(f"primal succeeds at beta = 500 ? {primal_succeeds(500, d, q, m, sigma)}")
# ==> primal succeeds at beta = 500 ? False
print(f"primal succeeds at beta = 700 ? {primal_succeeds(700, d, q, m, sigma)}")
# ==> primal succeeds at beta = 700 ? True
```

不等式在 $\beta = 500$ 时失败，在 $\beta = 700$ 时成立。实际阈值位于这两个块大小之间。下一小节通过线性搜索找到它。

### <a id="the-dual-distinguisher"></a>对偶区分器

对偶攻击在扩展对偶格中工作（第 7 章定义了对偶格）。该攻击的朴素 LWE 形式在 LWE 格的缩放对偶中找到短向量，并用它们来区分（Albrecht et al., 2015, sec. 5.3）。从 Module-LWE 样本 $(A, \mathbf{b})$ 开始，其中 $A \in \mathbb{Z}_q^{m \times k n}$ 且 $\mathbf{b} = A \mathbf{s} + \mathbf{e} \bmod q$。Kyber 第三轮提交使用整数对格 $\Lambda' = \\{(\mathbf{x}, \mathbf{y}) \in \mathbb{Z}^m \times \mathbb{Z}^{kn} : A^{\top} \mathbf{x} \equiv \mathbf{y} \bmod q\\}$，其维数 $d = m + kn$、体积 $q^{kn}$（Avanzi et al., 2021, sec. 5.1.3）。攻击者在 $\Lambda'$ 上运行 BKZ，找到一个长度为 $\ell = \|\mathbf{w}\|$ 的短向量 $\mathbf{w} = (\mathbf{x}, \mathbf{y})$，然后对每个新样本计算 $\mathbf{x}^{\top} \mathbf{b} \bmod q$。

如果 $\mathbf{b}$ 均匀随机，则 $\mathbf{x}^{\top} \mathbf{b}$ 在 $\mathbb{Z}_q$ 上均匀。如果 $\mathbf{b}$ 是 LWE 样本，则由于 $A^{\top} \mathbf{x} \equiv \mathbf{y}$，有 $\mathbf{x}^{\top} \mathbf{b} = \mathbf{y}^{\top} \mathbf{s} + \mathbf{x}^{\top} \mathbf{e} \bmod q$。由于 $(\mathbf{x}, \mathbf{y})$ 是短格向量且 $\mathbf{s}, \mathbf{e}$ 系数很小，$\mathbf{y}^{\top} \mathbf{s}$ 和 $\mathbf{x}^{\top} \mathbf{e}$ 都很小。所以 $\mathbf{x}^{\top} \mathbf{b}$ 近似分布为标准差为 $\ell \sigma$ 的居中高斯，其中 $\sigma$ 是秘密-误差系数标准差。区分器看到的就是该高斯与 $\mathbb{Z}_q$ 上均匀分布之间的差异。

Kyber 第三轮提交从上方界定区分优势（5.1.3 节）：内积的 LWE 分布与均匀分布的最大变差距离至多为（Albrecht et al., 2015; Avanzi et al., 2021）

$$
\varepsilon \;\leq\; 4 \exp\!\left( -2 \pi^2 \tau^2 \right), \qquad \tau = \frac{\|\mathbf{w}\| \sigma}{q}.
$$

这里 $\mathbf{x}$ 和 $\mathbf{b}$ 是整数向量。内积 $\mathbf{x}^{\top} \mathbf{b}$ 在 $\mathbb{Z}$ 上计算，然后模 $q$ 归约。更短的 $\mathbf{w}$ 意味着更大的界，该界随 $\tau^2$ 指数坍缩。在块大小 $\beta$ 下的 BKZ 在 $\Lambda'$（$d = m + kn$）上产生一个长度约为 $\ell \approx \delta(\beta)^{d - 1} \cdot q^{kn/d}$ 的向量（GSA 下）。这是对偶格首向量长度估计，与原始嵌入不同的成功条件，后者改为比较植入向量在最后 $\beta$ 个 Gram-Schmidt 向量上的投影与其中第一个。对偶攻击的代价则是在使对偶向量驱动 $\tau$ 足够小、从而使优势可用的块大小下运行 BKZ 的代价。就核心-SVP 目的而言，对于 Kyber 尺度参数，该 $\beta$ 与原始攻击大致相同（Avanzi et al., 2021）。

```python
import math




def dual_advantage(w_norm, sigma, q):
    """Kyber Round 3 submission, Section 5.1.3 distinguishing bound."""
    tau = (w_norm * sigma) / q
    return 4.0 * math.exp(-2.0 * math.pi * math.pi * tau * tau)




# At ML-KEM-768 parameters (sigma = 1) the bound depends only on the
# ratio of the dual vector norm to the modulus q = 3329. The bound is
# meaningful only when below 1; a much shorter vector saturates it.
print(f"w norm 1000: advantage <= {dual_advantage(1000, 1.0, 3329):.4f}")
# ==> w norm 1000: advantage <= 0.6738
print(f"w norm 1500: advantage <= {dual_advantage(1500, 1.0, 3329):.6f}")
# ==> w norm 1500: advantage <= 0.072708
print(f"w norm q = 3329: advantage <= {dual_advantage(3329, 1.0, 3329):.3e}")
# ==> w norm q = 3329: advantage <= 1.070e-08
```

在模数长度处的对偶向量把界驱动到约 $10^{-8}$，可以忽略。当 $\|\mathbf{w}\| \sigma$ 只是 $q$ 的一小部分时，原始表达式超过 $1$。优势随后被截断到 $1$，该界不再是有效的定量估计。估计的有用区间是表达式低于 $1$ 但不极小的时候。因为 KEM 对协商密钥做哈希，每个样本的小 $\varepsilon$ 不能直接利用。攻击者通过收集许多短对偶向量并组合它们的区分信号来放大它（Albrecht et al., 2015; Avanzi et al., 2021）。第三轮提交的分析把对偶 $\beta$ 放在每个 Kyber 参数集原始 $\beta$ 的几个块大小之内（Avanzi et al., 2021）。

在 Kyber 第三轮精细门计数分析中，对偶攻击对 Kyber 的代价显著高于原始攻击。对偶分析假设指数级多个等长短筛法向量，这与原始攻击利用的免费维数技术不相容（Avanzi et al., 2021）。后来的精细对偶攻击改变了 RAM 模型图景，如下面的精细回顾所述。本章在逐步分析的其余部分使用原始攻击作为规范的那个。

### <a id="a-core-svp-estimator-in-python"></a>Python 中的核心-SVP 估计器

成功条件加上核心-SVP 代价模型再加上对 $\beta$ 的线性搜索，就是整个估计器。实现只是在之前的 `delta_beta` 和 `primal_succeeds` 之上的几行代码。核心-SVP 一侧完全不需要 numpy。下面的代码块搜索某个有效 $m$ 下的最小 $\beta$，并打印三行 ML-KEM 表。

```python
import math




def delta_beta(beta):
    numerator = ((math.pi * beta) ** (1.0 / beta)) * beta
    return (numerator / (2.0 * math.pi * math.e)) ** (1.0 / (2.0 * (beta - 1)))




def primal_succeeds(beta, d, q, m, sigma):
    log_lhs = math.log(sigma * math.sqrt(beta))
    log_rhs = (2 * beta - d - 1) * math.log(delta_beta(beta)) + (m / d) * math.log(q)
    return log_lhs <= log_rhs




def core_svp_beta(k, n, q, sigma):
    for beta in range(50, 1200):
        for m in range(1, (k + 1) * n + 1):
            d = m + k * n + 1
            if primal_succeeds(beta, d, q, m, sigma):
                return beta
    raise AssertionError("no beta in range")




parameter_sets = [
    ("ML-KEM-512",  2, 256, 3329, 3),
    ("ML-KEM-768",  3, 256, 3329, 2),
    ("ML-KEM-1024", 4, 256, 3329, 2),
]


print(f"{'name':<12} {'beta':>5} {'classical':>10} {'quantum':>8}")
# ==> name          beta  classical  quantum
for name, k, n, q, eta_1 in parameter_sets:
    sigma = math.sqrt(eta_1 / 2.0)
    beta = core_svp_beta(k, n, q, sigma)
    print(f"{name:<12} {beta:>5} {int(0.292 * beta):>10} {int(0.265 * beta):>8}")
# ==> ML-KEM-512     406        118      107
# ==> ML-KEM-768     624        182      165
# ==> ML-KEM-1024    874        255      231
```

> **提示 — 交互式演示**
>
> 该估计器的交互式版本位于 [核心-SVP 估计器演示](../demos/ch13-core-svp.html)。选择一个 ML-KEM 参数集，滑动块大小 $\beta$，并拖动样本数 $m$。原始成功不等式 $\sigma\sqrt{\beta} \le \delta(\beta)^{2\beta-d-1}\cdot q^{m/d}$ 在对数空间中求值，并在最优样本数下，当 $\beta$ 达到估计器报告的阈值 $\beta^{\ast}$ 时标志从红变绿。在任何其他 $m$ 处，该 $m$ 下的不等式起决定作用。

与 CRYSTALS-Kyber 第三轮提交第 21 页表 4 比较（Avanzi et al., 2021）。对核心-SVP 方法学下的原始攻击，表 4 在格攻击维数 $d = 999$、$1419$ 和 $1885$ 报告块大小 $\beta = 406$、$626$ 和 $878$。估计器的自由搜索返回 $406$、$624$ 和 $874$，差异恰好分解为两个原因。

| 参数集 | 已发布 $\beta$ | 已发布 $(m, d)$ | 估计器 $\beta$ | 估计器 $(m, d)$ | 来自 $m$ | 来自形状 |
| --- | --- | --- | --- | --- | --- | --- |
| ML-KEM-512 | 406 | (486, 999) | 406 | (486, 999) | 0 | 0 |
| ML-KEM-768 | 626 | (650, 1419) | 624 | (658, 1427) | 1 | 1 |
| ML-KEM-1024 | 878 | (860, 1885) | 874 | (842, 1867) | 0 | 4 |

第一个原因是估计器对样本数 $m$ 的自由搜索。Kyber 团队为每个参数集固定 $m$；估计器不固定。在 ML-KEM-768，它找到 $m = 658$，在相同的成功条件下比已发布的 $m = 650$ 多换来一个块大小。在 ML-KEM-1024，它选择比已发布更小的 $m$，却落在相同的 $\beta$ 上，因此自由搜索在那里什么也没换来。

第二个原因是基的形状，而且它并不是看起来那样的 $\delta(\beta)$ 近似。在已发布的 $(m, d)$ 对上运行本章自己的成功条件，ML-KEM-768 给出 $\beta = 625$，ML-KEM-1024 给出 $874$，留下 $1$ 和 $4$ 个块大小无法解释。Kyber 团队的安全脚本从与本章相同的闭式计算 $\delta(\beta)$，因此残差不是该公式中的错误（Avanzi et al., 2021）。不同的是两个模型所归约的基。等式 9 在整个基上铺一条几何级数线。脚本反而构建嵌入实际具有的 $q$ 元形状：在 $\log q$ 处一个平坦块，仅中间是几何级数斜率，在 $0$ 处一个平坦块，然后滑动该形状直到其体积匹配。在已发布的 $(m, d)$ 对上运行，脚本返回 $406$、$626$ 和 $878$，这正是整个残差。

ML-KEM-1024 处的四个块差距在取整前折算为 $0.292 \times 4 \approx 1.2$ 个经典位，这位于粗略核心-SVP 估计与精细 Kyber 估计之间的差距内，下面“估计器如何过度简化”一节会走过。另一个一位效应是筛法指数的取整。本章使用提交为其首轮核心-SVP 分析陈述的主要数字 $0.292$ 和 $0.265$。对未取整的 $\log_2 \sqrt{3/2} \approx 0.29248$ 和 $\log_2 \sqrt{13/9} \approx 0.26526$ 取整，在 ML-KEM-768 复现表 4 的经典 $183$ 和量子 $166$，比本章的 $182$ / $165$ 高一位（Avanzi et al., 2021; Becker et al., 2016; Laarhoven, 2015, sec. 14.2.10）。该复现并不识别提交自己的算术。把主要乘积四舍五入到最近也得到同一对，因为 $0.292 \times 626 = 182.79$ 且 $0.265 \times 626 = 165.89$，而提交陈述这些指数时没有说明表中的整数是如何从它们得出的。

`solutions/` 下的 `ch13-lattice-cryptanalysis` 包把相同逻辑分解为 `core_svp`、`primal` 和 `dual` 模块，外加一个 `estimator` 入口点，为每个参数集返回一个冻结的 dataclass 记录。该包的 `primal_success` 交换了内联 `primal_succeeds` 的参数顺序，并从 $k$ 和 $n$ 内部计算 $d$。两者在数值上等价。`tests/ch13/` 处的 pytest 套件断言对每个 ML-KEM 参数集复现差距至多五个块大小，这是该包所承诺的契约。

### <a id="from-block-size-to-nist-security-category"></a>从块大小到 NIST 安全类别

FIPS 203 声明 ML-KEM-512、ML-KEM-768 和 ML-KEM-1024 分别声称位于 NIST 安全类别 1、3 和 5（National Institute of Standards and Technology, 2024a）。NIST 提案征集将类别 1 定义为针对 AES-128 的密钥恢复的经典与量子代价，类别 3 为 AES-192 版本，类别 5 为 AES-256 版本（National Institute of Standards and Technology, 2016）。4.A.5 节随后直接为这些参考攻击定价，经典列与量子列的行为不同。经典代价是固定数字：AES-128 为 $2^{143}$ 门，AES-192 为 $2^{207}$，AES-256 为 $2^{272}$。量子代价则不是，因为征集把量子攻击限制在固定电路深度 MAXDEPTH，并将其记为 $2^{170} / \mathrm{MAXDEPTH}$、$2^{233} / \mathrm{MAXDEPTH}$ 和 $2^{298} / \mathrm{MAXDEPTH}$ 门。因此是经典列给出下限：$143$、$207$ 和 $272$ 位（National Institute of Standards and Technology, 2016）。把核心-SVP 位计数对照它，是把代理对照门计数，正如“四个问题与两种工具”中的注“核心-SVP 不计算什么”所说。下面的比较是 Kyber 团队自己的：粗略基线与下限并置，精细门计数才是越过它的数字。

上面的 ML-KEM 估计器数字在核心-SVP 模型下低于这些下限：ML-KEM-512 为 $118$ 个经典位，ML-KEM-768 为 $182$，ML-KEM-1024 为 $255$。这个差距是有意的。核心-SVP 模型是刻意粗略的基线。Kyber 团队用于最终参数选择的精细门计数模型给出更大的计数：三组分别为 $151.5$、$215.1$ 和 $287.3$ 个经典位（Avanzi et al., 2021）。这些分别以 $8$、$8$ 和 $15$ 位超过 NIST 下限 $143$、$207$ 和 $272$。该裕度不是无条件的。Guo-Johansson 2021 和 MATZOV 小组 2022 的精细对偶攻击降低了 RAM 模型估计（Guo &amp; Johansson, 2021; MATZOV, 2022）。NIST 第三轮状态报告得出结论：当不计算内存访问代价时，所有三个 Kyber 参数集都略低于其类别目标。在计算大内存访问代价的现实代价模型中，它们预期会达到目标（Alagic et al., 2022）。

```python
import math




def core_svp_classical(beta):
    return int(0.292 * beta)




def core_svp_quantum(beta):
    return int(0.265 * beta)




rows = [
    ("ML-KEM-512",  406, 1),
    ("ML-KEM-768",  624, 3),
    ("ML-KEM-1024", 874, 5),
]
nist_floor_classical = {1: 143, 3: 207, 5: 272}


print(f"{'name':<12} {'beta':>5} {'classical':>10} {'NIST cat':>9} {'floor':>6}")
# ==> name          beta  classical  NIST cat  floor
for name, beta, cat in rows:
    classical = core_svp_classical(beta)
    floor = nist_floor_classical[cat]
    print(f"{name:<12} {beta:>5} {classical:>10} {cat:>9} {floor:>6}")
# ==> ML-KEM-512     406        118         1    143
# ==> ML-KEM-768     624        182         3    207
# ==> ML-KEM-1024    874        255         5    272
```

对每个类别，经典核心-SVP 代价都低于 NIST 下限。该差距是刻意粗略的核心-SVP 估计与精细 Kyber 估计之间的距离，而不是单个校准的裕度。下面“估计器如何过度简化”一节描述这些精细化和 FIPS 203 参数越过 NIST 类别下限的条件。

![原始攻击格与核心-SVP 代价曲线](../figures/ch13-fig1.svg)

*图 13.1。右图绘制核心-SVP 代价（经典 0.292 beta，量子 0.265 beta）对块大小 beta。水平虚线标出 143、207 和 272 个经典位处的 NIST 类别下限。ML-KEM-512 位于 beta 406，ML-KEM-768 位于 beta 626，ML-KEM-1024 位于 beta 878。表 4 的经典核心-SVP 代价是 118、183 和 256 位。本章的估计器在 beta 406、624 和 874 复现这些块大小（在取整的 0.292 常数下经典为 118、182、255）。下限是门计数，曲线是核心-SVP 代理位，因此点与线之间的距离不是任一种单位下的裕度。使之越出下限的是 151.5、215.1 和 287.3 的精细门计数。运营决策是哪个参数集满足哪个 NIST 类别，以及格归约对手必须运行到多大的块大小 beta 才能攻破它。*

## <a id="the-same-estimator-against-ml-dsa"></a>同一估计器用于 ML-DSA

第二部分构建了两个旗舰方案，上面的所有内容只为其中一个定价。ML-DSA（第 12 章）也依赖 Module-LWE，因此已经写好的估计器无需新的成功条件即可适用于它（National Institute of Standards and Technology, 2024b）。关于该实例有两件事不同，两者都改变算术而非模型。

模块不是方阵。ML-KEM 的公钥是 $\mathbf{A} \in R_q^{k \times k}$，因此未知数和样本都随 $k$ 缩放。ML-DSA 发布 $\mathbf{t} = \mathbf{A}\mathbf{s}_1 + \mathbf{s}_2$，其中 $\mathbf{A} \in R_q^{k \times \ell}$，且在三个参数集中的两个里 $k \neq \ell$。未知数是 $\mathbf{s}_1$，即 $\ell$ 个环元素；样本是 $\mathbf{t}$ 的 $k$ 行，因此嵌入维数为 $m + \ell n + 1$，其中 $m$ 以 $kn$ 为上界而非 $(k+1)n$。

秘密是均匀的而非居中二项的。FIPS 204 从 $[-\eta, \eta]$ 均匀抽取 $\mathbf{s}_1$ 和 $\mathbf{s}_2$ 的每个系数（National Institute of Standards and Technology, 2024b）。该范围上的均匀系数方差为 $\eta(\eta+1)/3$，因此 $\sigma = \sqrt{\eta(\eta+1)/3}$ 取代 ML-KEM 的 $\sqrt{\eta_1 / 2}$。在 ML-DSA-65，$\eta = 4$ 给出 $\sigma \approx 2.58$，远高于任何 ML-KEM 值。这一点以及大得多的模数 $q = 8380417$ 本身都不是困难性比较。在上面的成功条件中，$q$ 以 $q^{m/d}$ 进入右侧，因此在固定维数和噪声下提高它会使条件更容易满足而非更难。模数、模块维数和噪声分布共同决定估计代价，下面的块大小就是估计器为标准化参数集返回的结果。

```python
import math




def delta_beta(beta):
    numerator = ((math.pi * beta) ** (1.0 / beta)) * beta
    return (numerator / (2.0 * math.pi * math.e)) ** (1.0 / (2.0 * (beta - 1)))




def primal_succeeds(beta, d, q, m, sigma):
    log_lhs = math.log(sigma * math.sqrt(beta))
    log_rhs = (2 * beta - d - 1) * math.log(delta_beta(beta)) + (m / d) * math.log(q)
    return log_lhs <= log_rhs




def mldsa_beta(k, ell, n, q, eta):
    # The unknowns are s_1, which is ell ring elements. The samples are
    # the k rows of t = A s_1 + s_2. A coefficient uniform on
    # [-eta, eta] has variance eta (eta + 1) / 3.
    sigma = math.sqrt(eta * (eta + 1) / 3.0)
    for beta in range(50, 1200):
        for m in range(1, k * n + 1):
            if primal_succeeds(beta, m + ell * n + 1, q, m, sigma):
                return beta
    raise AssertionError("no beta in range")




# ML-DSA parameter sets from FIPS 204 Table 1; q = 2**23 - 2**13 + 1.
q_dsa = 8380417
parameter_sets = [
    ("ML-DSA-44", 4, 4, 2, 2),
    ("ML-DSA-65", 6, 5, 4, 3),
    ("ML-DSA-87", 8, 7, 2, 5),
]


print(f"{'name':<11} {'beta':>5} {'classical':>10} {'quantum':>8} {'cat':>4}")
# ==> name         beta  classical  quantum  cat
for name, k, ell, eta, cat in parameter_sets:
    beta = mldsa_beta(k, ell, 256, q_dsa, eta)
    print(f"{name:<11} {beta:>5} {int(0.292 * beta):>10} {int(0.265 * beta):>8} {cat:>4}")
# ==> ML-DSA-44     424        123      112    2
# ==> ML-DSA-65     624        182      165    3
# ==> ML-DSA-87     863        251      228    5
```

Dilithium 第三轮提交的安全性表在标为“BKZ block-size $b$ (GSA)”的行上报告其 Module-LWE 块大小：$423$、$624$ 和 $863$，经典核心-SVP 代价为 $123$、$182$ 和 $252$（Bai et al., 2021）。估计器在全部三个上落在一个块大小以内，并在其中两个上精确命中。这比 ML-KEM 一侧做到的复现更紧，而原因正是这个标签。Dilithium 团队发布纯几何级数行，即等式 9 陈述的模型；Kyber 团队发布其安全脚本产生的行，即上面“Python 中的核心-SVP 估计器”一节的基形状模型。同类相比消除了残差。

ML-DSA-65 落在 $\beta = 624$，与 ML-KEM-768 相同的块大小。两个具有不同环、不同模数、不同秘密分布和不同任务的方案被校准到相同的格归约努力，因为两者都瞄准 NIST 类别 3。估计器正是让这一点可见的东西。

不过，类别下限并非原样通用。ML-DSA-44 声称类别 2，而类别 2 和 4 是哈希碰撞参考问题而非 AES 密钥搜索：提案征集把 SHA3-256 碰撞定价为 $2^{146}$ 个经典门，而非 $2^{143}$（National Institute of Standards and Technology, 2016）。无论如何，ML-KEM 表的模式重现。核心-SVP 把三组都放在其下限之下，分别为 $123$、$182$ 和 $251$，对照 $146$、$207$ 和 $272$，而 Dilithium 团队的精细门计数 $159$、$217$ 和 $285$ 才是越过它们的东西（Bai et al., 2021）。

> **注 — 本节不为哪部分定价**
>
> ML-DSA 依赖两个假设，而这是其中之一。密钥恢复是 Module-LWE，正是上面的估计器所攻击的。伪造依赖 Module-SIS，即 FIPS 204 命名的 SelfTargetMSIS 变体，那需要不同的成功条件：不是植入 Kannan 嵌入的唯一短向量，而是任何低于给定范数界的格向量。Dilithium 提交自己的 Module-SIS 核心-SVP 行读作 $423$、$638$ 和 $909$，对照 Module-LWE 行的 $423$、$624$ 和 $863$（Bai et al., 2021）。因此在每个 ML-DSA 参数集上 Module-LWE 都是约束性限制，或在 ML-DSA-44 处并列，上面的数字正是设定参数的那些。这就是为什么该省略是可存活的，而不是为什么它不重要。

## <a id="how-the-estimator-oversimplifies"></a>估计器如何过度简化

**净平衡。** FIPS 203 最终参数使三个 ML-KEM 变体的精细门计数估计为 $151.5$、$215.1$ 和 $287.3$ 个经典位，高于 NIST 类别下限 $143$、$207$ 和 $272$（Avanzi et al., 2021）。2021 和 2022 年的精细对偶攻击把 RAM 模型估计拉低到：当内存访问被视为免费时，NIST 第三轮报告把三组都放在其目标略下方（Alagic et al., 2022; Guo &amp; Johansson, 2021; MATZOV, 2022）。下面注中经同行评审的 2025 年编码对偶攻击，在没有争议性独立性假设的情况下达到同一位置，为 $139.5$、$195.1$ 和 $259.7$ 位（Carrier et al., 2025）。

在计算大内存访问代价的现实代价模型中，三组仍预期会达到目标（Alagic et al., 2022）。这类唯一的具具体定价是 Jaques 的，位于下面“内存代价”下，它在其自己的内存模型下把原始攻击定价为 $154.5$、$223.6$ 和 $310.2$ 位（Jaques, 2024）。它没有重新定价编码对偶攻击，也没有重新定价利用环的混合攻击，后者在“第二部分内部的取舍”中描述。因此，内存代价恢复裕度的期望是从一个攻击的重新定价中推出的推断，而提高一个攻击的代价并不能界定最便宜的那个。ML-KEM-768 的核心-SVP $182$ 位是粗略基线数字；$215.1$ 是门计数估计；现实内存的告诫正是裕度被预期成立而非被证明的原因。

核心-SVP 是刻意粗略的基线。三项精细化把估计推高，两项把估计推低。

**免费维数。** Ducas 2018 通过只在其与前 $f$ 个基向量正交的投影（一个维数 $\beta - f$ 的格）中筛法，来求解维数 $\beta$ 的格中的 SVP。然后它用 Babai 的最近平面算法提升筛法返回的每个向量，从而恢复最短向量的前 $f$ 个坐标（Babai, 1986; Ducas, 2018, sec. 3.1）。提升的一个充分条件是这些前 $f$ 个 Gram-Schmidt 向量中的每一个至少是格的高斯启发式长度的两倍。论文称该条件远非紧，并说它在实践中不应是严重问题。即使在强归约基上，这些长度也不会远低于高斯启发式长度，而方向随机的最短向量预期与它们的内积很小，除非以超多项式小的概率（Ducas, 2018, sec. 3.1）。$f$ 能有多大是一个启发式预测，在基接近 HKZ 归约的假设下作出。论文两个闭式中乐观的那个是 $f(\beta) = \beta \cdot \ln(4/3) / \ln(\beta / (2 \pi e))$（Ducas, 2018, sec. 3.4）。在 ML-KEM-768 的 $\beta \approx 624$，这约为 $50$，会把经典筛法指数从 $0.292 \beta$ 降到约 $0.292 (\beta - 50) \approx 168$ 位。Kyber 提交的精细估计对 BKZ 内的每次 SVP 调用应用相同的计数，在其块大小 $413$、$637$ 和 $894$ 处分别为 $38$、$51$ 和 $65$ 维（Avanzi et al., 2021 中的表 4 和 §5.2.1）。这项精细化朝攻击者有利的方向移动。

**渐进 BKZ。** 实际的 BKZ 实现按递增的块大小运行，而非一个固定的 $\beta$。Kyber 第三轮精细估计把累积代价建模为 $C \cdot (n - b)$ 乘以维数 $b$ 中最终筛法的代价（Avanzi et al., 2021）。这里 $C = 1 / (1 - 2^{-0.292}) \approx 5.46$，$n$ 是完整格维数。对 Kyber512（$n = 1025$，$b = 413$）该开销约为最终 SVP 代价的 $3340$ 倍。这项精细化朝防御者有利的方向移动，且在该完整估计中与免费维数的节省处于同一数量级，并非可忽略。

**精细对偶攻击。** Guo 和 Johansson 2021（Guo &amp; Johansson, 2021）以及 MATZOV 小组 2022（MATZOV, 2022）发表了精细对偶攻击，通过利用模数切换和居中二项噪声的具体结构，削减了对 Kyber 的对偶区分器代价。这些精细化促使 NIST 在 2022 年重新评审。NIST 第三轮状态报告得出结论：这些改进把 RAM 模型估计降低到：当忽略内存访问代价时，所有三个 Kyber 集都略低于其目标类别。在计算大内存访问代价的现实代价模型中，它们仍预期会达到这些类别（Alagic et al., 2022）。这项精细化朝攻击者有利的方向移动。

> **注 — 2022 年的结论受到质疑，随后又被重新确立**
>
> Ducas 和 Pulles 表明，两项精细化所依赖的独立性启发式，在可检验的区间内与已有结果相矛盾（Ducas &amp; Pulles, 2023）。NIST 2023 年 12 月的 Kyber-512 FAQ 记录了随后的立场：MATZOV 的结果曾受到质疑，且没有证明对它有任何挽救（National Institute of Standards and Technology, 2023）。Carrier、Meyer-Hilfiger、Shen 和 Tillich 后来提供了这样一种挽救。他们的编码对偶攻击用建立在 $\mathbb{Z}_q$ 上广义化的极化码之上的译码器替换模数切换，去掉有争议的独立性假设，并有实验支持。它把 Kyber-512、Kyber-768 和 Kyber-1024 定价为 $139.5$、$195.1$ 和 $259.7$ 个经典位，对照下限 $143$、$207$ 和 $272$（Carrier et al., 2025）。这些数字与 Kyber 提交和 MATZOV 处于相同的最近邻电路模型，内存访问不计费，门级核算更粗。该结果确认了 MATZOV 的大致量级而非超过它：在 Kyber-512，其 $139.5$ 略高于 MATZOV 声称的 $139.2$。改变的是基础，不是数字。

**舍入噪声（Module-LWER）。** ML-KEM 内部的实际噪声分布不是纯 Module-LWE。密文压缩引入额外的舍入误差，第 11 章在噪声预算层面走过了它（National Institute of Standards and Technology, 2024a）。出于分析目的，Kyber 团队定义了 Module-LWER，即舍入误差变体，而所涉及的六个核心-SVP 位朝读者不会猜到的方向运行。用较小密文噪声参数 $\eta_2$ 下的 Module-LWE 来界定 Module-LWER，会把 ML-KEM-512 放在 $112$ 个经典核心-SVP 位而非 $118$，把精细门计数从 $151.5$ 降到约 $145$。Kyber 团队拒绝该界，因为它丢弃了压缩误差，其每系数方差把总量推高到密钥生成噪声的 $\eta_1 / 2 = 3/2$ 之上。因此他们把 ML-KEM-512 视为至少和 $\eta_1$ 下的 Module-LWE 一样难，这正是已发布数字的假设（Avanzi et al., 2021）。这项精细化朝防御者有利的方向移动，而六个位是忽略它的代价，而非计算它的增益。

**内存代价。** 核心-SVP 假设攻击者有足够 RAM 在内存中保存 $2^{0.208 \beta}$ 个格向量。在 ML-KEM-768 这约为 $2^{130}$ 个向量，超出任何物理上可实现的存储。RAM 模型是一个慷慨的假设。真实筛法实际付出什么取决于物理模型和算法。Jaques 让处理器、内存和连线保持恒定比例，对它们之间的路由收费，并修改筛法来摊销该路由。渐近地，对于布局在两个空间维度中的计算机，面积-时间代价为 $2^{0.3113 d + o(d)}$，而在三个或更多维度中回到 RAM 模型的 $2^{0.2925 d + o(d)}$，这正是论文标题（Jaques, 2024）。具体定价取二维情形并带固定内存访问常数，只改变原始攻击核心-SVP 子程序内的筛法步骤，让攻击的其他每个方面保持 Kyber 提交的样子。在这些假设下，已发布的表 1 把针对三个 ML-KEM 参数集的原始攻击放在 $154.5$、$223.6$ 和 $310.2$ 位，即比已携带 MATZOV 精细化的 RAM 模型估计高 $10.1$、$15.9$ 和 $30.6$，比提交自己的门计数高 $3.0$、$8.5$ 和 $22.9$，因为 MATZOV 的节省和内存费用在 ML-KEM-512 几乎相互抵消（Jaques, 2024）。2024 年 4 月的 ePrint 修订版对前两组给出 $158.7$ 和 $229.9$，期刊版本修订了它们。作者把该结果解读为筛法中内存开销的上界而非定论代价，它是在一种内存模型下对一个原始攻击的定价，而不是对编码对偶攻击或任何其他攻击。ML-KEM-512 的数字位于 NIST 围绕其自身约 $2^{160}$ 的估计给出的 $2^{140}$ 到 $2^{180}$ 范围内（National Institute of Standards and Technology, 2023）。Zhao、Ding 和 Yang 指出算法方面的一半：围绕流式内存访问组织的 BGJ 筛法，其桶在每个过滤层按数量级缩小，只需要 $2^{0.2075 n + o(n)}$ 次非随机主存访问，因此运行哪种筛法以及它如何接触内存，都是任何内存代价声明的一部分（Zhao et al., 2025）。这项精细化朝防御者有利的方向移动。

## <a id="decoder-boundary-key-recovery-in-the-small-secret-toy"></a>小秘密玩具中的译码器边界密钥恢复

第 11 章承诺了一个 Fujisaki-Okamoto 包装器所封堵的具体解密预言机攻击。考虑第 10 章扁平 Regev PKE 的一个小秘密变体，位于第 10 章的玩具参数 $(n, q, m) = (4, 97, 8)$。第 10 章从 $\mathbb{Z}_q^n$ 均匀抽取 $\mathbf{s}$。这里改为从 $\\{-1, 0, 1\\}^n$ 抽取，这是 ML-KEM 居中二项秘密的玩具类比，也是本章开头原始攻击实例所做的同样改动。误差为 $\mathbf{e} \in \\{-1, 0, 1\\}^m$，在 $B = 1$ 时噪声预算不等式是 $2 m B < \lfloor q / 2 \rfloor$。在新鲜随机性 $\mathbf{r} \in \\{0, 1\\}^m$ 下，对消息位 $\mu$ 的加密产生密文 $(\mathbf{c}_1, c_2) = (A^{\top} \mathbf{r}, \mathbf{b}^{\top} \mathbf{r} + \lfloor q / 2 \rfloor \mu)$。解密计算 $c_2 - \mathbf{c}_1^{\top} \mathbf{s}$ 并舍入到 $0$ 或 $\lfloor q / 2 \rfloor$ 中较近者。

Fluhrer 表明，当一方重用其密钥份额时，若干带误差协调的 Ring-LWE 密钥交换可被攻破。被允许在每次交换后对共享秘密作一次猜测的攻击者，把协调步骤变成符号预言机，逐系数恢复被重用的秘密。Fluhrer 估计在环维数 $1024$、标准差约 $3$ 的离散高斯秘密下，大约需要 $4000$ 次查询（Fluhrer, 2016, sec. 4）。下面内容是本书对该攻击背后译码器边界思想的自行说明，而非 Fluhrer 的构造。它给攻击者一个更强的预言机：对上面三元秘密玩具，返回其提交的任何密文的解密明文字位。选一个索引 $j \in \\{1, \ldots, n\\}$ 和一个小正标量 $\tau \in \mathbb{Z}_q$。令 $\mathbf{c}_1 = \tau \cdot \mathbf{u}_j$，其中 $\mathbf{u}_j \in \mathbb{Z}_q^n$ 是第 $j$ 个标准基向量，并令 $c_2 = \lfloor q / 4 \rfloor$。解密值为

$$
v = c_2 - \mathbf{c}_1^{\top} \mathbf{s} = \lfloor q / 4 \rfloor - \tau s_j \bmod q.
$$

译码器在 $v \in [-\lfloor q/4 \rfloor, \lfloor q/4 \rfloor]$ 时将 $v$ 舍入为位 $0$，否则为位 $1$。在 $q = 3329$，FIPS 203 的 `Compress_1` 规则给出 `dec(832) = 0` 和 `dec(833) = 1`，因此 $832$ 是最后一个位-$0$ 值，$833$ 是第一个位-$1$ 值（National Institute of Standards and Technology, 2024a）。第 10 章的 `decrypt` 公式 `((2 * v + half_q) // q) % 2` 产生与这里所用的相同的中点归向位 $0$ 的打破平局规则，与第 11 章的 K-PKE.Decrypt 玩具代码块一致。在 $s_j = -1$，$v = \lfloor q/4 \rfloor + \tau$，跨入位-$1$ 分支。在 $s_j = 0$，$v = \lfloor q/4 \rfloor$，位于包含式边界上并解码为位-$0$。在 $s_j = +1$，$v = \lfloor q/4 \rfloor - \tau$，保持在位-$0$ 区域内。因此，用 $\mathbf{c}_1 = \tau \mathbf{u}_j$ 的单个查询区分 $s_j = -1$（位-$1$）与 $s_j \in \\{0, +1\\}$（位-$0$），但它无法区分 $0$ 和 $+1$。用 $\mathbf{c}_1 = -\tau \mathbf{u}_j$（相同 $c_2$）的第二个查询翻转 $\tau s_j$ 项的符号，现在区分 $s_j = +1$ 与 $s_j \in \\{0, -1\\}$。这一对响应在每坐标两次查询中唯一确定 $s_j \in \\{-1, 0, +1\\}$。

该攻击每两次预言机调用恢复一个三元坐标，因此这个小秘密玩具（条目在 $\\{-1, 0, 1\\}$ 中）的完整秘密在 $2 n$ 次调用中泄露。ML-KEM 的 K-PKE 没有三元秘密：其密钥生成秘密从支撑为 $[-\eta_1, \eta_1]$（$\eta_1 = 2$ 或 $3$）的居中二项 $\mathrm{CBD}_{\eta_1}$ 采样，因此每个坐标需要多于两次阈值查询才能确定。FIPS 203 只把 K-PKE 规定为一个内部组件，不得作为独立解密预言机暴露（National Institute of Standards and Technology, 2024a）。攻击者从不运行 BKZ。只要原始 K-PKE 解密可达，解密预言机博弈就比原始攻击容易几个数量级，而这正是下面的包装器所阻止的。

第 11 章的 Fujisaki-Okamoto 包装器封堵了该预言机。每个被篡改的密文 $c \neq c'$ 都返回伪随机拒绝值 $J(z \mathbin\Vert c)$（Hofheinz et al., 2017; National Institute of Standards and Technology, 2024a）。该值依赖每密钥拒绝种子 $z$ 和密文字节 $c$，但与 $\mathbf{s}$ 没有代数依赖关系。提交译码器边界查询的攻击者拿回 $c$ 的一个随机函数，学不到关于 $\mathbf{s}$ 任何坐标的任何东西。Hofheinz-Hövelmanns-Kiltz 定理形式化了该论证。从一个 OW-CPA、$\delta$-正确的 K-PKE 出发，用 $G$ 对其去随机化，使结果刚性（解密后的密文重新加密为自身或被拒绝），FO 变换在随机预言机模型中产生一个具有具体安全界的 IND-CCA2 KEM（Hofheinz et al., 2017）。QROM 界更松，由超出本章范围的后续工作确立。包装器正是上述译码器边界攻击不触及 ML-KEM 的原因。

## <a id="tradeoffs-inside-part-ii"></a>第二部分内部的取舍

在 $\mathbb{Z}_{3329}[x]/(x^{256}+1)$ 上秩为 $k$ 的 Module-LWE 位于格族的什么位置？

- Module-LWE 与子域攻击族（Albrecht、Bai 和 Ducas 2016）。子域攻击把过度拉伸的 NTRU 实例归约为二的幂分圆域某个子域中的低维问题（Albrecht et al., 2016）。它是对过度拉伸 NTRU 的攻击，而不是对 ML-KEM 的 Module-LWE 实例的攻击。Ducas-van Woerden 2021 的三元 NTRU 疲劳点 $q \approx 0.004 \, n^{2.484}$ 是关于 NTRU 密钥分布的陈述，而非 ML-KEM 的 Module-LWE 公钥，因此其数值阈值不应跨用（Ducas &amp; van Woerden, 2021）。在 $n = 256$，该点接近 $q \approx 3800$，接近 ML-KEM 的 $q = 3329$，这正说明交叉比较为何脆弱。更狭窄的安全结论是：已知的过度拉伸 NTRU 子域攻击和疲劳攻击，不是对 $\mathbb{Z}_{3329}[x]/(x^{256}+1)$ 上 ML-KEM 的 Module-LWE 实例的直接攻击。Langlois-Stehlé 2015 的最坏情况到平均情况归约是本章从第 9 章继承的 Module-LWE 族的基础，有其自身假设：规范嵌入中的椭圆高斯误差族，以及（对于直接的搜索到判定路线）在环中完全分裂的素模数。其定理 4.8 通过模数切换在放大的高斯噪声下达到其他模数。ML-KEM 的居中二项噪声在两条路线上都不属于该族，因此该归约证明的是问题族而非这个实例（Langlois &amp; Stehlé, 2015, sec. 4.1）。其作者预期其范数映射所需的大模数会把攻击限制在 NTRU 设定中（Albrecht et al., 2016, sec. 1），并把 Ring-LWE 计入它不直接影响的假设之一（Albrecht et al., 2016, sec. 6）。使它与 ML-KEM 保持距离的是 Module-LWE 公钥，其格缺乏赋予 NTRU 过度拉伸攻击的几何（Avanzi et al., 2021, sec. 6.4.4）。二的幂分圆域并没有使它保持距离，因为论文自己的子域实验就在其中一个中进行（Albrecht et al., 2016 中的表 2，§5.2）。
- Module-LWE 与第 10 章的扁平 LWE Regev。在匹配 Kyber 的安全级别上，直接的 Regev 式非结构化 LWE 构造会把公钥推到兆字节量级，因为如第 10 章那样，扁平公钥携带 $\mathbb{Z}_q$ 上的 $m \times n$ 矩阵。秘密密钥是 $n$ 条目向量 $\mathbf{s}$，为一两个千字节。更适于密钥交换的非结构化 LWE 设计把公钥和密文各自降到约 $11$ KB，仍比 Kyber 尺度的 Module-LWE 大约大十倍且慢十倍（Avanzi et al., 2021）。ML-KEM 的 $1184$ 字节公钥用一个 $32$ 字节种子代替矩阵，外加三个 $384$ 字节的环元素，而播种不需要环。原始攻击在每种情形下都以同样方式分析：展平实例，并对所得格运行原始嵌入。变化的是防御者通过线上发送的字节数，加上展平漏掉的一小项修正。Hou、Jiang 和 Ogilvie 表明，$\mathbb{Z}_{3329}[x]/(x^{256}+1)$ 中的负循环旋转让混合攻击者能在许多旋转后的秘密上重用一个昂贵预处理，已发表论文的表 9 在其“MLWE vs. LWE contribution”列中把这一项定价为：ML-KEM-512 为 $0.0$ 到 $0.5$ 位，ML-KEM-768 为 $0.3$ 到 $0.9$，ML-KEM-1024 为 $0.5$ 到 $1.3$，每组三个值是其核心-SVP、经典电路和经典查询代价模型，论文自己的总结中约一位（Hou et al., 2026）。该表相对先前估计器的总差距更大，为 $0.1$ 到 $2.8$ 位，因为它还包括对猜测次数的修正搜索，而那部分不是环效应。Hou 和 Jiang 的合并论文一半，即增强混合译码攻击，在 ML-KEM 的非稀疏秘密上相对原始攻击没有任何增益，在那里朴素 uSVP 估计仍占主导。大效应出现在同态加密所用的稀疏秘密上，比相应的扁平 LWE 估计最多低 $14.2$ 位。
- Module-LWE 与第 9 章 $k = 1$ 的 Ring-LWE。秩为一的 Ring-LWE 在相同安全级别下给出比秩 $k \geq 2$ 的 Module-LWE 更小的公钥，但以更困难的参数缩放故事为代价。缩放 Ring-LWE 的安全性意味着改变 $n$，这会改变环、NTT 和结构性攻击面。缩放 Module-LWE 的安全性意味着改变 $k$，它保持环固定，只增加矩阵行。三个 ML-KEM 参数集使用相同的环 $\mathbb{Z}_{3329}[x]/(x^{256}+1)$ 和相同的 NTT。它们在模块秩 $k$、密钥生成噪声参数 $\eta_1$（ML-KEM-512 为 $3$，ML-KEM-768 和 ML-KEM-1024 为 $2$）以及（对 ML-KEM-1024）密文压缩参数 $(d_u, d_v) = (11, 5)$ 对 $(10, 4)$ 上不同（National Institute of Standards and Technology, 2024a）。

## <a id="where-part-ii-ends-and-part-iii-picks-up"></a>第二部分在哪里结束，第三部分从哪里接续

第二部分到此已从零构建了两个方案，并为两者底下的假设定了价。ML-KEM（第 11 章）和 ML-DSA（第 12 章）共享一个环族和用于密钥恢复的单一困难性假设，本章展示了该假设让攻击者付出什么：对两个类别 3 集任一个的 BKZ 运行在 $\beta = 624$，核心-SVP 模型把它定价为 $2^{182}$ 次经典运算。ML-DSA 的伪造一侧依赖 Module-SIS，上面的注把其已发布核心-SVP 行放在每个参数集下等于或高于 Module-LWE 行。本部分的一切都建立在那种格归约缓慢改进之上。

这也是本部分的弱点，正是本书不在此止步的原因。单一族意味着单点失败。第三和第四部分用不同的数学构建替代方案。第三部分使用基于哈希的签名，其安全性依赖哈希函数的原像抗性及少数相关性质，而不是任何代数结构。第四部分使用基于编码的加密和同源，其中困难问题是伴随式译码和在同源图中寻找路径。两个族都不受本章用其篇幅讨论的格归约影响。

这之后的三个部分改变了问题。第五部分是迁移与部署，那里的约束不再是困难性，而变成密码资产盘点、协议协商以及握手必须携带的证书大小。第六部分是与后量子零知识，本部分的格假设在那里以不同角色重新出现。第七部分把这一切应用到区块链，那里的密钥暴露按构造是公开的，且没有任何单一权威能强制每个参与者迁移，这正是第 41 章把分布式协调作为其自身主题的原因。

第 14 章从一次性签名开始基于哈希的轨道，一次性签名完全不需要代数结构。

## <a id="exercises"></a>练习

1. **块大小扫描下的核心-SVP 位代价。** 对 $\beta \in \\{100, 200, 400, 600, 800, 1000\\}$ 计算 $0.292 \beta$ 和 $0.265 \beta$，并制表所得的经典与量子位计数。验证 Kyber 第三轮提交所依赖的单调性，并在你的表格两行之间定位 ML-KEM-768 表 4 块大小 $\beta = 626$（Avanzi et al., 2021）。
2. **估计器从哪里开始有话可说。** 固定 $q = 3329$ 和 $\sigma = 1$，让未知数 $n$ 扫过 $\\{50, 100, 200, 300, 400, 512, 640, 768\\}$，允许最多 $2n$ 个样本。对每个 $n$，找到满足上面 `primal_succeeds` 的最小 $\beta$，像 `core_svp_beta` 一样从 $\beta = 50$ 向上搜索。把 $\beta$ 对 $n$ 制表，并确认最后一行复现 ML-KEM-768 的 $\beta = 624$。有两行结果相同。解释这告诉了你关于估计器而非那两个实例的什么，并说明为什么在 $\beta = 50$ 以下搜索无法解决它。
3. **过度拉伸分圆域上的子域攻击草图。** Albrecht、Bai 和 Ducas 把他们对过度拉伸 NTRU 的攻击的子域步骤，从次数为 $\varphi(512) = 256$ 的二的幂分圆域（ML-KEM 使用的次数）下到其次数为 $64$ 的子域。它在略高于 $2^{40}$ 的素 $q$ 下成功（Albrecht et al., 2016 中的表 2，§5.2）。用一段话解释为什么该攻击不应被解读为对 ML-KEM 的 Module-LWE 实例的直接攻击，讨论 ML-KEM 小得多的模数，以及更重要的是不同的公钥分布。然后说明 Langlois-Stehlé 2015 归约对该实例证明与不证明什么（Langlois &amp; Stehlé, 2015）。
4. **扁平 Regev 上的译码器边界预言机。** 实现上面走过的译码器边界攻击，即本书对 Fluhrer 密钥重用攻击背后思想的明文字位预言机说明（Fluhrer, 2016）。以第 10 章的扁平 Regev PKE 为目标，参数 $(n, q, m) = (4, 97, 8)$，并把其密钥生成改为从 $\\{-1, 0, 1\\}^n$ 抽取秘密，如演练中那样。对每个秘密坐标构造两次查询：一次用 $\mathbf{c}_1 = \tau \mathbf{u}_j$，一次用 $\mathbf{c}_1 = -\tau \mathbf{u}_j$，都在 $c_2 = \lfloor q/4 \rfloor$ 和小正 $\tau$。验证这对译码器响应唯一标识 $s_j \in \\{-1, 0, +1\\}$，并计数恢复完整秘密所需的 $2 n$ 次总预言机调用。

这些练习的详细解答和编辑说明见 [附录 D，第 13 章](../appendix-d-solutions/ch13)。另有一条轨道，面向重建而非阅读：`exercises/ch13-lattice-cryptanalysis` 包将本章教授的每个函数都替换为桩。运行 `PQC_IMPL=exercises pytest tests/ch13`，对照证明参考实现的测试套件给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-nist_ir_8413"></a>Alagic, G., Apon, D., Cooper, D., Dang, Q., Dang, T., Kelsey, J., Lichtinger, J., Miller, C., Moody, D., Peralta, R., Perlner, R., Robinson, A., Smith-Tone, D., &amp; Liu, Y.-K. (2022). *Status Report on the Third Round of the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8413 (updated 2022-09-26)). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8413-upd1](https://doi.org/10.6028/NIST.IR.8413-upd1)
- <a id="bib-albrechtbaiducas2016full"></a>Albrecht, M. R., Bai, S., &amp; Ducas, L. (2016). *A subfield lattice attack on overstretched NTRU assumptions: Cryptanalysis of some FHE and graded encoding schemes*. IACR Cryptology ePrint Archive, Report 2016/127, full version of the CRYPTO 2016 paper. [https://eprint.iacr.org/2016/127](https://eprint.iacr.org/2016/127)
- <a id="bib-albrechtplayerscott2015"></a>Albrecht, M. R., Player, R., &amp; Scott, S. (2015). On the concrete hardness of Learning with Errors. *Journal of Mathematical Cryptology*, *9*(3), 169–203. [https://doi.org/10.1515/jmc-2015-0016](https://doi.org/10.1515/jmc-2015-0016)
- <a id="bib-alkimducaspoppelmannschwabe2016"></a>Alkim, E., Ducas, L., Pöppelmann, T., &amp; Schwabe, P. (2016). Post-quantum key exchange – a new hope. *Proceedings of the 25th USENIX Security Symposium*, 327–343. [https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/alkim](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/alkim)
- <a id="bib-kyberround3spec"></a>Avanzi, R., Bos, J., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schanck, J. M., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2021). *CRYSTALS-Kyber Algorithm Specifications and Supporting Documentation (Version 3.02)*. NIST Post-Quantum Cryptography Project, Round 3 submission package. [https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf](https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf)
- <a id="bib-babai1986"></a>Babai, L. (1986). On Lovász’ lattice reduction and the nearest lattice point problem. *Combinatorica*, *6*(1), 1–13. [https://doi.org/10.1007/BF02579403](https://doi.org/10.1007/BF02579403)
- <a id="bib-dilithiumround3spec"></a>Bai, S., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2021). *CRYSTALS-Dilithium Algorithm Specifications and Supporting Documentation (Version 3.1)*. NIST Post-Quantum Cryptography Project, Round 3 submission package. [https://pq-crystals.org/dilithium/data/dilithium-specification-round3-20210208.pdf](https://pq-crystals.org/dilithium/data/dilithium-specification-round3-20210208.pdf)
- <a id="bib-beckerducasgamalaarhoven2016"></a>Becker, A., Ducas, L., Gama, N., &amp; Laarhoven, T. (2016). New directions in nearest neighbor searching with applications to lattice sieving. *Proceedings of the 27th Annual ACM-SIAM Symposium on Discrete Algorithms (SODA)*, 10–24. [https://doi.org/10.1137/1.9781611974331.ch2](https://doi.org/10.1137/1.9781611974331.ch2)
- <a id="bib-carriermeyerhilfigershentillich2025"></a>Carrier, K., Meyer-Hilfiger, C., Shen, Y., &amp; Tillich, J.-P. (2025). Assessing the Impact of a Variant of MATZOV’s Dual Attack on Kyber. *Advances in Cryptology – CRYPTO 2025*. [https://doi.org/10.1007/978-3-032-01855-7\_15](https://doi.org/10.1007/978-3-032-01855-7_15)
- <a id="bib-chen2013"></a>Chen, Y. (2013). *Lattice reduction and concrete security of fully homomorphic encryption* &#91;Phdthesis, Université Paris Diderot&#93;. [https://theses.fr/2013PA077242](https://theses.fr/2013PA077242)
- <a id="bib-chennguyen2011"></a>Chen, Y., &amp; Nguyen, P. Q. (2011). BKZ 2.0: better lattice security estimates. In D. H. Lee &amp; X. Wang (Eds.), *Advances in Cryptology – ASIACRYPT 2011* (Vol. 7073, pp. 1–20). Springer. [https://doi.org/10.1007/978-3-642-25385-0\_1](https://doi.org/10.1007/978-3-642-25385-0_1)
- <a id="bib-ducas2018"></a>Ducas, L. (2018). Shortest vector from lattice sieving: a few dimensions for free. In J. B. Nielsen &amp; V. Rijmen (Eds.), *Advances in Cryptology – EUROCRYPT 2018* (Vol. 10820, pp. 125–145). Springer. [https://doi.org/10.1007/978-3-319-78381-9\_5](https://doi.org/10.1007/978-3-319-78381-9_5)
- <a id="bib-ducaspulles2023"></a>Ducas, L., &amp; Pulles, L. N. (2023). Does the Dual-Sieve Attack on Learning with Errors Even Work? *Advances in Cryptology – CRYPTO 2023*, *14083*, 37–69. [https://doi.org/10.1007/978-3-031-38548-3\_2](https://doi.org/10.1007/978-3-031-38548-3_2)
- <a id="bib-ducasvanwoerden2021"></a>Ducas, L., &amp; van Woerden, W. (2021). *NTRU Fatigue: How Stretched is Overstretched?* Advances in Cryptology – ASIACRYPT 2021; IACR ePrint 2021/999. [https://eprint.iacr.org/2021/999](https://eprint.iacr.org/2021/999)
- <a id="bib-fluhrer2016"></a>Fluhrer, S. (2016). *Cryptanalysis of ring-LWE based key exchange with key share reuse*. IACR Cryptology ePrint Archive, Report 2016/085. [https://eprint.iacr.org/2016/085](https://eprint.iacr.org/2016/085)
- <a id="bib-gamanguyen2008"></a>Gama, N., &amp; Nguyen, P. Q. (2008). Predicting lattice reduction. In N. P. Smart (Ed.), *Advances in Cryptology – EUROCRYPT 2008* (Vol. 4965, pp. 31–51). Springer. [https://doi.org/10.1007/978-3-540-78967-3\_3](https://doi.org/10.1007/978-3-540-78967-3_3)
- <a id="bib-guojohansson2021"></a>Guo, Q., &amp; Johansson, T. (2021). Faster dual lattice attacks for solving LWE with applications to CRYSTALS. In M. Tibouchi &amp; H. Wang (Eds.), *Advances in Cryptology – ASIACRYPT 2021* (Vol. 13093, pp. 33–62). Springer. [https://doi.org/10.1007/978-3-030-92068-5\_2](https://doi.org/10.1007/978-3-030-92068-5_2)
- <a id="bib-hofheinzhovelmannskiltz2017"></a>Hofheinz, D., Hövelmanns, K., &amp; Kiltz, E. (2017). A modular analysis of the Fujisaki-Okamoto transformation. *Theory of Cryptography – TCC 2017, Part I*, *10677*, 341–371. [https://doi.org/10.1007/978-3-319-70500-2\_12](https://doi.org/10.1007/978-3-319-70500-2_12)
- <a id="bib-houjiangogilvie2026"></a>Hou, J., Jiang, H., &amp; Ogilvie, T. (2026). Careful with the Ring! Concrete Hardness Gaps Between LWE and MLWE. *Advances in Cryptology – CRYPTO 2026*. [https://doi.org/10.1007/978-3-032-35377-1\_15](https://doi.org/10.1007/978-3-032-35377-1_15)
- <a id="bib-jaques2024"></a>Jaques, S. (2024). Memory Adds No Cost to Lattice Sieving for Computers in 3 or More Spatial Dimensions. *IACR Communications in Cryptology*, *1*(3). [https://doi.org/10.62056/ay4fbn2hd](https://doi.org/10.62056/ay4fbn2hd)
- <a id="bib-laarhoven2015thesis"></a>Laarhoven, T. (2015). *Search Problems in Cryptography: From Fingerprinting to Lattice Sieving* &#91;Phdthesis, Eindhoven University of Technology&#93;. [https://research.tue.nl/en/publications/search-problems-in-cryptography-from-fingerprinting-to-lattice-si/](https://research.tue.nl/en/publications/search-problems-in-cryptography-from-fingerprinting-to-lattice-si/)
- <a id="bib-laarhovenmoscavandepol2015"></a>Laarhoven, T., Mosca, M., &amp; van de Pol, J. (2015). Finding Shortest Lattice Vectors Faster Using Quantum Search. *Designs, Codes and Cryptography*, *77*(2), 375–400. [https://doi.org/10.1007/s10623-015-0067-5](https://doi.org/10.1007/s10623-015-0067-5)
- <a id="bib-langloisstehle2015"></a>Langlois, A., &amp; Stehlé, D. (2015). Worst-case to average-case reductions for module lattices. *Designs, Codes and Cryptography*, *75*(3), 565–599. [https://doi.org/10.1007/s10623-014-9938-4](https://doi.org/10.1007/s10623-014-9938-4)
- <a id="bib-lll1982"></a>Lenstra, A. K., H. W. Lenstra, Jr., &amp; Lovász, L. (1982). Factoring polynomials with rational coefficients. *Mathematische Annalen*, *261*(4), 515–534. [https://doi.org/10.1007/BF01457454](https://doi.org/10.1007/BF01457454)
- <a id="bib-lindnerpeikert2011"></a>Lindner, R., &amp; Peikert, C. (2011). Better key sizes (and attacks) for LWE-based encryption. In A. Kiayias (Ed.), *Topics in Cryptology – CT-RSA 2011* (Vol. 6558, pp. 319–339). Springer. [https://doi.org/10.1007/978-3-642-19074-2\_21](https://doi.org/10.1007/978-3-642-19074-2_21)
- <a id="bib-lyubashevskymicciancio2009"></a>Lyubashevsky, V., &amp; Micciancio, D. (2009). On bounded distance decoding, unique shortest vectors, and the minimum distance problem. In S. Halevi (Ed.), *Advances in Cryptology – CRYPTO 2009* (Vol. 5677, pp. 577–594). Springer. [https://doi.org/10.1007/978-3-642-03356-8\_34](https://doi.org/10.1007/978-3-642-03356-8_34)
- <a id="bib-matzov2022"></a>MATZOV. (2022). *Report on the Security of LWE: Improved Dual Lattice Attack*. Zenodo. [https://doi.org/10.5281/zenodo.6412486](https://doi.org/10.5281/zenodo.6412486)
- <a id="bib-miccianciogoldwasser2002"></a>Micciancio, D., &amp; Goldwasser, S. (2002). *Complexity of Lattice Problems: A Cryptographic Perspective* (Vol. 671). Kluwer Academic Publishers. [https://link.springer.com/book/10.1007/978-1-4615-0897-7](https://link.springer.com/book/10.1007/978-1-4615-0897-7)
- <a id="bib-nist_pqc_criteria"></a>National Institute of Standards and Technology. (2016). *Submission Requirements and Evaluation Criteria for the Post-Quantum Cryptography Standardization Process*. Call for Proposals, Section 4.A.5 (Security Strength Categories). [https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf](https://csrc.nist.gov/CSRC/media/Projects/Post-Quantum-Cryptography/documents/call-for-proposals-final-dec-2016.pdf)
- <a id="bib-nist_kyber512_faq"></a>National Institute of Standards and Technology. (2023). *FAQ on Kyber512*. NIST Post-Quantum Cryptography Project. [https://csrc.nist.gov/csrc/media/Projects/post-quantum-cryptography/documents/faq/Kyber-512-FAQ.pdf](https://csrc.nist.gov/csrc/media/Projects/post-quantum-cryptography/documents/faq/Kyber-512-FAQ.pdf)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024a). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024b). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-regev2009"></a>Regev, O. (2009). On lattices, learning with errors, random linear codes, and cryptography. *Journal of the ACM*, *56*(6), 34:1-34:40. [https://doi.org/10.1145/1568318.1568324](https://doi.org/10.1145/1568318.1568324)
- <a id="bib-schnorreuchner1994"></a>Schnorr, C. P., &amp; Euchner, M. (1994). Lattice basis reduction: improved practical algorithms and solving subset sum problems. *Mathematical Programming*, *66*, 181–199. [https://doi.org/10.1007/BF01581144](https://doi.org/10.1007/BF01581144)
- <a id="bib-zhaodingyang2025"></a>Zhao, Z., Ding, J., &amp; Yang, B.-Y. (2025). Sieving with Streaming Memory Access. *IACR Transactions on Cryptographic Hardware and Embedded Systems*, *2025*(2), 362–384. [https://doi.org/10.46586/tches.v2025.i2.362-384](https://doi.org/10.46586/tches.v2025.i2.362-384)

---

**← 上一页：** [第 12 章：从零实现 ML-DSA（FIPS 204）](ch12-mldsa-from-scratch) ｜ **下一页：** [第 14 章：基于哈希函数的一次性签名](../part-3-hash-based/ch14-one-time-signatures-from-hash) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
