---
title: Chapter-24-Multivariate-Signature-Schemes
parent: Part-4-Code-Based-and-Isogeny-Based-Cryptography
---

# <a id="_top"></a>第 24 章：多变量签名方案

[首页](../index) › [第四部分：基于编码与基于同源的密码学](index) › 第 24 章：多变量签名方案

## 本页目录

- [GF(7) 上的 Oil-Vinegar 完整演算](#a-worked-oil-vinegar-at-gf7)
- [MQ 问题与 Oil-Vinegar 陷门](#the-mq-problem-and-the-oil-vinegar-trapdoor)
- [(n,m,q)=(5,2,7) 的玩具 UOV](#toy-uov-at-nmq527n-m-q--5-2-7nmq527)
- [三个多变量候选方案：UOV、MAYO 与 SNOVA](#three-multivariate-candidates-uov-mayo-and-snova)
- [密码分析：MinRank、Grobner 基与量子图景](#cryptanalysis-minrank-grobner-bases-and-the-quantum-picture)
- [权衡：低端的四个方案族](#tradeoffs-four-families-at-the-low-end)
- [第四部分在哪里结束，第五部分从哪里接续](#where-part-iv-ends-and-part-v-picks-up)
- [练习](#exercises)
- [参考文献](#references)

第二至第四部分从零构建了四个方案族：基于格的（LWE、Ring-LWE、ML-KEM）、基于哈希的（Lamport、WOTS+、FORS、SLH-DSA）、基于编码的（McEliece、HQC）以及基于同源的（SIDH、SQIsign）。尚有一族未涉及。多变量签名建立在一个不同的困难问题之上：给定有限域上的一个随机二次方程组，求一个公共解。第 1 章把本章定位为综述而非从零构造。UOV、MAYO、QR-UOV 和 SNOVA 于 2026 年 5 月进入 NIST 附加数字签名流程的第三轮（National Institute of Standards and Technology, 2026）。下文的多变量尺寸数据来自它们 2026 年 8 月的第 3 轮规范，而 SNOVA 的尺寸在其 9 月的 3.1 版中保持不变（Beullens, Campos, et al., 2026; Beullens, Chen, et al., 2026; Furue et al., 2026; Wang et al., 2026a, 2026b）。在任何内容被标准化之前，这些数字仍可能变化，因为最近的密码分析已影响了若干参数集。

这里的教学目标更为狭窄。读者读毕本章时，应当能够描述 Oil-Vinegar 陷门，并解释为何针对平衡方案的 Kipnis-Shamir 不变子空间攻击不能原样照搬到非平衡变体上（Kipnis &amp; Shamir, 1998）。读者还应能说明该处扩展攻击的代价（Sections 3 and 4 in Kipnis et al., 1999）。最后，读者应能就密钥与签名尺寸比较 UOV、MAYO 和 SNOVA，并在一个具体的决策表中把多变量方案与其他三个签名族并列。

## <a id="a-worked-oil-vinegar-at-gf7"></a>GF(7) 上的 Oil-Vinegar 完整演算

Oil-Vinegar 技巧是结构性的。把变量分成两组。在每个二次方程中，每一项要么是两个“醋”变量的乘积，要么是一个醋变量与一个“油”变量的乘积。没有任何项是两个油变量的乘积。签名者知道这种划分。验证者不知道，因为公开映射是一个隐藏了该划分的线性混合。

固定醋变量的值。每个二次方程都坍缩为仅含油变量的仿射表达式。签名者求解一个小线性方程组以找到命中目标的油值，然后把醋-油组合向量作为签名报告。验证者只看到混合后的公开方程，无法执行同样的坍缩。

下面的玩具在 $\mathrm{GF}(7)$ 上使用一个醋变量 $v$ 和两个油变量 $o_1, o_2$，并有两个二次方程。中心映射 $F$ 不含 $o_1^2$、$o_1 o_2$ 或 $o_2^2$ 项。这些单项式构成油-油块，而 Oil-Vinegar 强制该块为零。

```python
Q = 7


def F_1(v, o1, o2): return (v*v + v*o1 + 2*v*o2 + 3) % Q
def F_2(v, o1, o2): return (4*v*v + 2*v*o1 + v*o2 + 5) % Q


target = [2, 5]


# Signer picks a vinegar value.
v = 3


# With v fixed, each F_i is linear in (o1, o2). Build the 2x2 coefficient matrix
# and the right-hand side, then solve over GF(7) by Cramer's rule.
A = [[v, 2*v], [2*v, v]]
c = [(v*v + 3) % Q, (4*v*v + 5) % Q]
b = [(target[i] - c[i]) % Q for i in range(2)]


det = (A[0][0]*A[1][1] - A[0][1]*A[1][0]) % Q
assert det != 0, f"singular system for v={v}; pick a different vinegar value"
det_inv = pow(det, Q - 2, Q)   # Fermat inversion: x^(Q-2) == x^(-1) in GF(Q)
o1 = (A[1][1]*b[0] - A[0][1]*b[1]) * det_inv % Q
o2 = (-A[1][0]*b[0] + A[0][0]*b[1]) * det_inv % Q


print("vinegar v =", v)
print("oil (o1, o2) =", (o1, o2))
print("F(v, o1, o2) =", [F_1(v, o1, o2), F_2(v, o1, o2)])
print("target       =", target)
# ==> vinegar v = 3
# ==> oil (o1, o2) = (4, 1)
# ==> F(v, o1, o2) = [2, 5]
# ==> target       = [2, 5]
```

本章打印的每个 Python 代码块，在配套仓库中也作为独立文件位于 `chapter-code/ch24/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式和它们运行的环境。

只有当油-油块确实为零时，该陷门才有用，而验证者无法检查这一点，因为公开映射隐藏了代数结构。

## <a id="the-mq-problem-and-the-oil-vinegar-trapdoor"></a>MQ 问题与 Oil-Vinegar 陷门

多变量二次（MQ）问题如下。给定有限域 $\mathrm{GF}(q)$ 上 $n$ 个变量中的 $m$ 个二次多项式 $p_1, \ldots, p_m$ 以及目标向量 $t \in \mathrm{GF}(q)^m$，求 $x \in \mathrm{GF}(q)^n$，使得对每个 $i$ 都有 $p_i(x) = t_i$。判定版本询问这样的 $x$ 是否存在。判定-MQ 在每个有限域上都是 $\mathsf{NP}$-完全的。在 $\mathrm{GF}(2)$ 上，它就是 Garey 与 Johnson 问题 AN9 的二次情形，他们将其列为 $\mathsf{NP}$-完全，即便没有任何项涉及多于两个变量（Problem AN9 in Garey &amp; Johnson, 1979, p. 251）。

对任何有限域，经由从 3-SAT 的直接归约，同样结论成立。每个布尔变量 $x$ 得到方程 $x^2 - x = 0$，在域中这迫使 $x$ 取 $0$ 或 $1$，分别读作假或真。文字则写成 $x$ 或 $1 - x$。每个含文字 $L_1, L_2, L_3$ 的子句得到一个新变量 $u$ 和两个方程，$u = (1 - L_1)(1 - L_2)$ 与 $u(1 - L_3) = 0$。第一个方程恰在 $L_1$ 与 $L_2$ 都为假时使 $u = 1$，第二个随后迫使 $L_3$ 为真。因此，该系统有解当且仅当该公式可满足。每个方程都是二次的，且系统规模随公式线性增长。一个声称的解通过求值这些多项式来核验，这使该问题属于 $\mathsf{NP}$。

$\mathsf{NP}$-完全性是针对最坏情况的陈述，它并不直接说明随机系统或签名方案所公开的结构化系统的情况。对于这类方案所公开的欠定系统（变量多于方程），已知最优的经典算法（F5、XL、crossbred、hybrid）所需时间关于方程数而非变量数呈指数增长。第 2 轮 UOV 规范的最新估计说明了原因：一次 Thomae-Wolf 归约把系统化为 $m - 1$ 个变量中的 $m - 1$ 个方程，随后由混合 Wiedemann-XL 求解（Beullens, Chen, et al., 2025, sec. 4.2）。

Oil-Vinegar 在此问题之上使用一个陷门。固定有限域 $\mathrm{GF}(q)$、方程数 $m$、油变量数 $n_o = m$，以及醋变量数 $n_v$，其中 $n = n_v + n_o$。秘密中心映射 $F$ 是 $m$ 个二次型 $F_i : \mathrm{GF}(q)^n \to \mathrm{GF}(q)$ 的集合，其中每个 $F_i$ 在所有两个油变量相乘的单项式上系数都为零。将 $y = (y_1, \ldots, y_{n_v}, y_{n_v+1}, \ldots, y_n)$ 划分为醋变量 $y_v = (y_1, \ldots, y_{n_v})$ 与油变量 $y_o = (y_{n_v+1}, \ldots, y_n)$ 后，每个 $F_i(y)$ 都是 $y_v$ 中的二次式再加上一个把 $y_v$ 与 $y_o$ 耦合的双线性项。不出现纯油-油二次项。

秘密变换 $T \in \mathrm{GF}(q)^{n \times n}$ 是一个均匀随机的可逆矩阵。公开映射为 $P(x) = F(T x)$。用二次型记号，若 $F_i$ 由（未必对称的）矩阵 $F_i^{(M)}$ 表示，使 $F_i(y) = y^\top F_i^{(M)} y$，则 $P_i^{(M)} = T^\top F_i^{(M)} T$，而该矩阵一般每个块都非零。上述使坍缩得以进行的油-油结构已不再可见。下文的不变子空间分析针对极形式 $F_i^{(M)} + (F_i^{(M)})^\top$ 而非 $F_i^{(M)}$ 本身，且在任意特征下进行：一个油-油块为零的上三角系数矩阵有 $m$ 个零行，因而绝不可逆，而极形式一般是可逆的，并且只要 $F_i^{(M)}$ 的油-油块为零，其油-油块就为零。在特征 2 域上（即 $q = 16$ 和 $q = 256$ 时的 UOV 情形），极形式是交错的，因此它丢弃对角线，只有当 $n$ 为偶数时才可逆。无论何种表示，陷门结构都得以保留。

签名把复合反过来。给定目标 $t = H(\text{message})$，签名者均匀随机选取醋值 $y_v$。它求值每个 $F_i$ 中仅含醋变量的部分以得到常数 $c_i$，并提取关于油变量双线性的系数以构成矩阵 $L \in \mathrm{GF}(q)^{m \times m}$。求解 $L \cdot y_o = t - c$ 得到油值。若 $L$ 奇异，签名者重新采样醋值并重试。否则计算 $x = T^{-1} y$ 并返回 $x$ 作为签名。

验证求值 $P(x)$，并逐分量检查其与 $t$ 是否相等。验证者从不见到 $F$、$T$ 或醋-油划分。该结构被吸收进不透明的公开映射之中。

图 24.1 从签名者与验证者两个视角展示了 Oil-Vinegar 陷门结构：左侧签名者持有油-油块被置零的中心映射 $F$；右侧验证者看到的是施加秘密变换 $T$ 之后变得稠密的公开映射 $P$。

![Oil-Vinegar 陷门的形状，在变换 T 之前与之后](../figures/ch24-fig1.svg)

*图 24.1. 秘密变换 T 之前与之后的 Oil-Vinegar 陷门。签名者在油-油块为零的坐标中工作。固定醋变量把 F 坍缩为油变量中的仿射函数，通过高斯消元求解。验证者在没有任何块为零的坐标中工作。没有 T，油-油结构不可见。*

**平衡**选择 $n = 2m$，即 $n_v = n_o$，是 Patarin 1997 年的原始方案。Kipnis 与 Shamir 于 1998 年证明，平衡 Oil-Vinegar 允许一种多项式时间攻击，它通过在公开二次型束上进行不变子空间搜索来恢复油子空间（Kipnis &amp; Shamir, 1998）。Kipnis、Patarin 和 Goubin 于 1999 年以**非平衡**方案 $n > 2m$（也称为 UOV）作出回应，并指出将 $n$ 取得充分大于 $m$ 会把攻击代价提高到关于 $n - 2m$ 的指数级（Kipnis et al., 1999）。UOV-Is 是一个 NIST 1 级参数集，取 $n = 160$、$m = 64$（Table 1 in Beullens, Chen, et al., 2026）。其比值仅为 $2.5$，抵御该攻击的裕度来自间隔 $n - 2m = 32$，在此间隔中攻击代价是指数级的。

不使用陷门而直接求解公开系统是另一类主要攻击。F4 和 F5 等 Grobner 基算法把 $n$ 个变量中的 $m$ 个随机二次式约化为一个三角基，时间为 $\binom{n + d_{\text{reg}}}{d_{\text{reg}}}^\omega$，其中 $d_{\text{reg}}$ 是正则次数，$\omega$ 是矩阵乘法指数。该公式并非无条件成立。它在半正则启发式下为 $d_{\text{reg}}$ 定价，而半正则启发式是关于系统的一个建模假设，而非关于稠密系统的定理。它是否合理取决于方程与变量的比值、所在的域，以及事先施加的任何预处理。UOV 公开系统是结构化的，这本身并不能证明该启发式对它们失效。它的含义是，该结构没有给出任何依据来假定通用估计适用。无论哪种情况，半正则 Grobner 估计都只是启发式指引，而非证明或普适下界。

参数反而是对照已知最优攻击设定的，每种攻击各有其代价模型，而约束条件取其中代价最低者。第 3 轮规范为 UOV-Is 列出了五种（Table 5 in Beullens, Chen, et al., 2026）：

| 攻击 | 类型 | 代价（比特） | MEM-2D 下新增（比特） |
| --- | --- | --- | --- |
| 碰撞 | 伪造 | 143 | 未分配 |
| 直接 | 伪造 | 162 | 8 |
| Kipnis-Shamir | 密钥恢复 | 153 | 未分配 |
| 交集 | 密钥恢复 | 176 | 24 |
| 楔 | 密钥恢复 | 158 | 22 |

碰撞攻击在 143 比特处形成约束，而这正是那道门槛。NIST 的征集书把 1 级定为 $2^{143}$ 个经典门，即 AES-128 密钥搜索的代价，3 级和 5 级则分别为 $2^{207}$ 和 $2^{272}$（Beullens, Campos, et al., 2025, sec. 5; Wang et al., 2025）。这个 143 并非 RAM 模型计数。规范公式在 RAM 模型下给出 142.7，而表中印出 143，是因为该攻击需要大量内存，其代价规范并未量化，同时还排除了可能带来 $\sqrt{q}$ 加速的若干技巧（§4.1 in Beullens, Chen, et al., 2026）。第 2 轮曾列出四种攻击，其中直接攻击为 165 比特，Kipnis-Shamir 为 154（Table 5 in Beullens, Chen, et al., 2025）。第 3 轮增加了下文所述的楔攻击，以及一种计算直接攻击代价的新方式。

最后一列计算的是内存访问的代价。除碰撞那一行外，代价列统计的是通常 RAM 模型下的二进制门数，该模型对访问内存不额外收费。规范增加了一个它称为 MEM-2D 的模型，并为此引用 Ding、Guo 和 Yang 的 ePrint 2026/1819（Beullens, Chen, et al., 2026, sec. 4.7）。在 MEM-2D 中，一次对 $M$ 比特内存的随机访问代价为 $2^{-5}\sqrt{M}$，规范报告了运行并行化 Wiedemann XL 求解器的三种攻击的额外代价（§4.7 in Beullens, Chen, et al., 2026）。它保留 RAM 数字作为其“主要度量”，并称 MEM-2D“依赖模型，并非 RAM 的替代物，也非下界”。碰撞与 Kipnis-Shamir 两行没有条目，因为这两种攻击都不运行该求解器。

## <a id="toy-uov-at-nmq527n-m-q--5-2-7nmq527"></a>$(n, m, q) = (5, 2, 7)$ 的玩具 UOV

下面的玩具把该动机示例扩展到矩阵形式，在 $\mathrm{GF}(7)$ 上取 $n_v = 3$ 个醋变量和 $n_o = m = 2$ 个油变量。该代码块是自包含的：它采样秘密变换 $T$ 与中心映射 $F$，构造公开映射 $P = T^\top F T$，然后对一个玩具目标签名并验证该签名。每个 $F_i$ 的油-油块被强制为零；而 $P_i$ 的油-油块一般不为零。

真实 UOV-Is 在 $q = 16$ 下使用 $n = 160$ 个总变量，其中 $n_v = 96$ 个醋变量、$n_o = m = 64$ 个油变量，并有 $m = 64$ 个方程（Beullens, Chen, et al., 2026）。该玩具比抵御 MinRank 或 Grobner 攻击所需小了若干个数量级，并非一个密码学方案。该玩具还取 $q = 7$ 为素数，因此域求逆是 Fermat 幂 `pow(x, Q - 2, Q)`。真实 UOV 参数集在诸如 $\mathrm{GF}(16)$ 或 $\mathrm{GF}(256)$ 的扩域上工作，其中元素是多项式，求逆需要扩域运算，而非模域大小的整数运算。

```python
import random


Q, N, M, N_V = 7, 5, 2, 3   # field, total vars, equations, vinegar vars


def matmul(A, B):
    n, k, m = len(A), len(A[0]), len(B[0])
    return [[sum(A[i][t] * B[t][j] for t in range(k)) % Q for j in range(m)] for i in range(n)]


def transpose(A):
    return [list(row) for row in zip(*A)]


def mat_vec(A, v):
    return [sum(A[i][k] * v[k] for k in range(len(v))) % Q for i in range(len(A))]


def quadratic_eval(Mat, x):
    return sum(Mat[i][j] * x[i] * x[j] for i in range(len(x)) for j in range(len(x))) % Q


def is_invertible(A):
    n = len(A); mat = [row[:] for row in A]
    for c in range(n):
        p = next((r for r in range(c, n) if mat[r][c] != 0), None)
        if p is None: return False
        mat[c], mat[p] = mat[p], mat[c]
        inv = pow(mat[c][c], Q - 2, Q)
        for r in range(c + 1, n):
            if mat[r][c]:
                f = mat[r][c] * inv % Q
                for k in range(c, n):
                    mat[r][k] = (mat[r][k] - f * mat[c][k]) % Q
    return True


def invert_mat(A):
    n = len(A)
    mat = [row[:] + [1 if j == i else 0 for j in range(n)] for i, row in enumerate(A)]
    for c in range(n):
        p = next((r for r in range(c, n) if mat[r][c] != 0), None)
        assert p is not None, "matrix is singular over GF(Q); inversion undefined"
        mat[c], mat[p] = mat[p], mat[c]
        inv = pow(mat[c][c], Q - 2, Q)
        for k in range(2 * n): mat[c][k] = mat[c][k] * inv % Q
        for r in range(n):
            if r != c and mat[r][c]:
                f = mat[r][c]
                for k in range(2 * n):
                    mat[r][k] = (mat[r][k] - f * mat[c][k]) % Q
    return [row[n:] for row in mat]


def solve_linear(A, b):
    m = len(A); aug = [A[i][:] + [b[i]] for i in range(m)]
    for c in range(m):
        p = next((r for r in range(c, m) if aug[r][c] != 0), None)
        if p is None: return None
        aug[c], aug[p] = aug[p], aug[c]
        inv = pow(aug[c][c], Q - 2, Q)
        for k in range(m + 1): aug[c][k] = aug[c][k] * inv % Q
        for r in range(m):
            if r != c and aug[r][c]:
                f = aug[r][c]
                for k in range(m + 1):
                    aug[r][k] = (aug[r][k] - f * aug[c][k]) % Q
    return [aug[i][m] for i in range(m)]


# KeyGen. Sample T invertible; sample F with oil-oil block zero; build P.
rng = random.Random(0)
while True:
    T = [[rng.randrange(Q) for _ in range(N)] for _ in range(N)]
    if is_invertible(T): break


F = []
for _ in range(M):
    F_i = [[rng.randrange(Q) for _ in range(N)] for _ in range(N)]
    for r in range(N_V, N):
        for c in range(N_V, N):
            F_i[r][c] = 0
    F.append(F_i)


P = [matmul(matmul(transpose(T), F_i), T) for F_i in F]


# Sign. Target = toy hash. Fix vinegar; solve linear system in oil.
target = [3, 5]
rng2 = random.Random(1)
while True:
    vinegar = [rng2.randrange(Q) for _ in range(N_V)]
    L, rhs = [], []
    for i, F_i in enumerate(F):
        c_i = sum(F_i[j][k] * vinegar[j] * vinegar[k]
                  for j in range(N_V) for k in range(N_V)) % Q
        row = [sum((F_i[j][N_V + l] + F_i[N_V + l][j]) * vinegar[j]
                   for j in range(N_V)) % Q
               for l in range(M)]
        L.append(row); rhs.append((target[i] - c_i) % Q)
    oil = solve_linear(L, rhs)
    if oil is not None: break


y = vinegar + oil
signature = mat_vec(invert_mat(T), y)


# Verify. Evaluate P on the signature and check componentwise against target.
p_eval = [quadratic_eval(P_i, signature) for P_i in P]


print("target:   ", target)
print("signature:", signature)
print("P(sig):   ", p_eval)
print("verify:   ", p_eval == target)
# ==> target:    [3, 5]
# ==> signature: [4, 4, 4, 2, 3]
# ==> P(sig):    [3, 5]
# ==> verify:    True
```

该代码块运行完整的密钥生成、签名与验证循环。签名者使用 $F$，一旦三个醋分量被固定，就把两个二次约束坍缩成一个 $2 \times 2$ 线性方程组。验证者只需要 $P$ 和签名，就精确匹配了两个目标坐标。

## <a id="three-multivariate-candidates-uov-mayo-and-snova"></a>三个多变量候选方案：UOV、MAYO 与 SNOVA

UOV、MAYO 和 SNOVA 共享 Oil-Vinegar 陷门，区别在于公开映射如何被压缩或膨胀。UOV 直接使用中心映射。MAYO 通过一个公开乳化映射（emulsifier）乘以一个更小的中心映射。SNOVA 把标量提升为 $\ell \times \ell$ 矩阵。三者都是 NIST 附加数字签名流程中的候选方案，该流程是 NIST 于 2022 年 9 月开放的签名入口，与原标准化流程不同，Rainbow 曾参与的是后者 2017 至 2022 年的前三轮。NIST IR 8610（2026 年 5 月）把 UOV、MAYO 和 SNOVA 连同 SQIsign 以及其他五个方案推进到该入口的第三轮（National Institute of Standards and Technology, 2026）。下文引用的参数集来自三个团队 2026 年 8 月的第 3 轮规范。

**UOV。**（Kipnis et al., 1999）的直接后裔。其第 3 轮规范在 NIST 安全级别 1、3 和 5 上列出四个参数集（Table 1 in Beullens, Chen, et al., 2026）。1 级参数集 UOV-Is 与第 2 轮相同：它使用 $q = 16$、$n_v = 96$ 个醋变量和 $n_o = m = 64$ 个油变量（因此 $n = 160$）。在这些参数下，尺寸为：展开公钥 412,160 B，展开秘密密钥 348,704 B（仅种子形式为 32 B），签名 96 字节（160 个打包的 $\mathrm{GF}(16)$ 半字节加一个 16 字节盐值）。签名之所以小，是因为每个域元素只占半个字节。公钥之所以大，是因为它存储 $n$ 个变量中 $m$ 个二次型的系数，其规模按 $m \cdot \binom{n+1}{2}$ 个半字节条目增长。

提交包为每个参数集提供三个版本，而实际有意义的尺寸取决于部署的是哪一个。`classic` 版本存储展开密钥。`pkc` 版本改为存储紧凑公钥，在 UOV-Is 下为 66,576 B，并在验证过程中展开它。`pkc+skc` 版本还压缩秘密密钥（Table 1 in Beullens, Chen, et al., 2026）。本章通篇引用的 412 kB 数字是 `classic` 版本，即 NIST 在把 UOV 的代价描述为“展开形式下超过 200 千字节的公钥”时所指的展开形式（National Institute of Standards and Technology, 2026, sec. 3.11）。

**MAYO。** 由 Beullens 于 2021 年提出的 UOV 变体（Beullens, 2022b）。MAYO 取一个对 UOV 而言故意过小的油空间，即 $o < m$。这使恢复油空间更加困难，因而其他参数可以缩小，但它也破坏了签名：求解 $P(v + o) = t$ 变成仅含 $o$ 个未知量的 $m$ 个线性方程，通常无解（Beullens, Campos, et al., 2025, sec. 1）。

解决办法是*鞭打*该映射。一组公开的固定矩阵 $E_{ij}$ 把小映射的 $k$ 次求值 $P(x_i)$ 与每对输入之间的交叉项 $P'(x_i, x_j)$ 组合起来。结果是在 $k n$ 个变量上的一个更大的映射 $P^{\ast}$，其选取使得 $P^{\ast}$ 在一个维数为 $k o$ 的空间上为零。这里 $P'(x, y) = P(x + y) - P(x) - P(y)$ 是 $P$ 的微分（Beullens, Campos, et al., 2026, sec. 1）。其第 $i$ 个分量为 $x^\top (P_i^{(M)} + (P_i^{(M)})^\top) y$，即陷门一节所用的极形式。参数被设定为 $k o \geq m$，即油变量至少与方程一样多，从而恢复出一个足以求解的油空间（§1 and §2.1.1 in Beullens, Campos, et al., 2026）。MAYO1 取等号情形，$10 \times 8 = 80$。签名者与验证者都要对 $P^{\ast}$ 求值，因此双方都为这次膨胀付出代价。

规范把参数集命名为 MAYO1、MAYO2、MAYO3 和 MAYO5，分别对应 NIST 安全级别 1、1、3 和 5。在 2026 年 8 月 31 日的第 3 轮规范中，MAYO1 取 $n = 88$ 个变量和 $o = 8$，对应 $m = 80$ 个方程，鞭打参数 $k = 10$，并报告 1,456 字节公钥和 464 字节签名（Table 2.1 in Beullens, Campos, et al., 2026）。第 2 轮为 $n = 86$ 和 $m = 78$，1,420 字节与 454 字节（Table 2.1 in Beullens, Campos, et al., 2025）。团队称这一改动以尺寸增加百分之二换取了对抗直接攻击的安全性略有提升（change log in Beullens, Campos, et al., 2026）。

第 3 轮还改动了 MAYO2 与鞭打构造。MAYO2 被重新参数化为 $(n, m, o, k) = (86, 64, 13, 5)$，为 2,928 字节和 239 字节，以提高下文所述楔攻击之后密钥恢复的代价（change log and Table 2.1 in Beullens, Campos, et al., 2026）。其 $n$ 取 86 而非原计划的 82，是为了把 Merz 和 Ran 在提交截止前几天私下报告的一种密钥恢复攻击的代价推到 $2^{143}$ 以上（change log in Beullens, Campos, et al., 2026）。鞭打调度变为一个 MDS 矩阵，因为第 2 轮对 $E_{ij}$ 的排序使鞭打调度含有秩异常低的子矩阵，可被利用来轻微加速碰撞攻击（change log in Beullens, Campos, et al., 2026）。

验证方程还增加了一个线性项，$P^{\ast}(s) + L(s) = t$，其中 $L$ 的系数由消息与盐值的哈希导出（change log in Beullens, Campos, et al., 2026）。该线性项是 1999 年原始 UOV 论文中一个想法的复兴（change log in Beullens, Campos, et al., 2026; Kipnis et al., 1999, sec. 8），用以回应 2026 年 8 月向团队报告的改进爪查找攻击，密码分析一节中的表格列出了这些攻击（§5.4 in Beullens, Campos, et al., 2026）。

**SNOVA。** 一种定义在非交换矩阵环而非有限域上的 Oil-Vinegar 变体（Wang et al., 2026a）。二次型中的系数是 $\mathrm{GF}(q)$ 上的 $\ell \times \ell$ 矩阵，因此 UOV 中的每次标量乘法在 SNOVA 中都变成矩阵乘积。设计者把公钥之小归因于该矩阵环，连同密钥随机性对齐（它把随机性从私钥移到公钥）以及其余部分的种子化重建（Wang et al., 2025, sec. 1.4）。第 2 轮在矩阵环上计算 SNOVA 的方程数。其参数集 SNOVA-$(24, 5, 16, 4)$ 以醋变量数 $v$、油变量数 $o$、域大小 $q$ 和矩阵维数 $\ell$ 命名，在 $\mathrm{Mat}_{4 \times 4}(\mathrm{GF}(16))$ 上有 $m = o = 5$ 个方程，即 80 个标量方程，而 UOV-Is 为 64 个（Wang et al., 2025, sec. 1.3）。第 3 轮改在 $\mathrm{GF}(q)$ 上计数，记为 $m_2$：三个 1 级参数集分别为 96、96 和 80（Table 5 in Wang et al., 2026a）。

2026 年 8 月的第 3 轮规范推荐九个参数集，每个安全级别三个，全部在 $\mathrm{GF}(16)$ 上，秘密密钥 96 字节。它把它们分别标注为更小的公钥、均衡或更小的签名（Table 5 in Wang et al., 2026a）。在 1 级，公钥与签名从 376 B 和 528 B 一直到 1,016 B 和 272 B。这些签名中的每一个都比 UOV-Is 的 96 字节更长（Table 1 in Beullens, Chen, et al., 2026），因此节省只体现在密钥一侧。更小签名的参数集保留第 2 轮的 1,016 字节公钥，但它是另一个参数集，有 27 个醋变量而非 24 个，并以七个参数而非四个参数来描述。

本章的 SNOVA 参数与代价表来自 3.0 版，即 NIST 第 3 轮页面在 2026 年 10 月 19 日仍在提供的版本（Wang et al., 2026a）。下文所述的团队 3.1 版并未改变它们：其变更日志列出了修正的笔误、更新的参考文献，以及一种为奇特征备选参数集采样醋值的新方式（p. 2 in Wang et al., 2026b）。

第 2 轮参数集已成历史：下文讨论的楔积变体攻破了其中大多数。NIST 2026 年 5 月的报告描述了团队提出的一项修改，在奇特征域上使用对称二次型，针对一个公钥与签名都小于 Falcon 的类别 1 参数集（National Institute of Standards and Technology, 2026）。第 3 轮没有采纳它。其推荐参数集与备选参数集全部使用非对称公开矩阵，备选集也在奇特征域上，并且它把对称的保留为“实验性，直到它们经历了足够广泛而成熟的密码分析”（§6.2 in Wang et al., 2026a）。SNOVA 在此有所描述，但被排除在结尾的权衡表之外，因为 NIST 5 月的报告并不认为它已达到稳定形态。

在 3.0 版中，奇特征备选集是败在签名过程而非代数上。3.0 版的签名者通过把均匀字节对 $q$ 的幂取模来采样醋值，而 Beullens 与 Hess 证明，由此产生的偏置会泄漏全部六个此类参数集的秘密密钥信息。九个推荐参数集使用 $q = 16$，不受影响（Beullens &amp; Hess, 2026）。密码分析一节中的表格给出了该攻击的代价。Beullens 与 Hess 指出，均匀采样醋值即可阻止该攻击（Beullens &amp; Hess, 2026）。团队的 3.1 版正是这样做的：对于奇 $q$，其签名者使用拒绝采样，使醋值在 $\mathrm{GF}(q)$ 上均匀分布（Wang et al., 2026b, p. 24）。团队于 2026 年 9 月 28 日发布公告，写道其提交给 NIST 的第 3 轮提交保持不变，因为推荐参数集均不受影响（SNOVA Team, 2026）。

## <a id="cryptanalysis-minrank-grobner-bases-and-the-quantum-picture"></a>密码分析：MinRank、Grobner 基与量子图景

没有任何单一攻击为第 3 轮参数集设定了下限。下面的段落依次讨论四个攻击族，并说明每一族对 Oil-Vinegar 密钥的作用：不变子空间攻击、直接求解、楔攻击和 MinRank。随后是量子图景与 Rainbow 的历史，然后是一张截至 2026 年 10 月 19 日主要结果的表格，以及这些结果之后仍然成立的内容。

**针对平衡 Oil-Vinegar 的不变子空间攻击。** Kipnis 与 Shamir 观察到一种攻击者仅凭公开矩阵即可利用的结构性质。对于 $n = 2m$ 的平衡 Oil-Vinegar，油子空间 $O \subset \mathrm{GF}(q)^n$ 的原像 $T^{-1}(O)$ 是束映射 $M_{ij} = (P_j^{(M)})^{-1} \cdot P_i^{(M)}$ 的公共不变子空间（只要 $P_j^{(M)}$ 可逆），其中每个 $P^{(M)}$ 都是公开矩阵的极形式，如陷门一节所设定（Kipnis &amp; Shamir, 1998）。在本书的列向量约定 $P(x) = F(Tx)$ 下，顺序很重要：乘积 $P_i^{(M)} (P_j^{(M)})^{-1}$ 反而保持 $T^{-1}(O)$ 的零化子。颠倒后的乘积只在行向量约定下才是正确的，在该约定中秘密映射作用于右侧，非平衡论文正是这样写的（Section 3 in Kipnis et al., 1999）。Kipnis 与 Shamir 本人写的是列向量与逆在前的束。攻击者看到 $\\{P_i^{(M)}\\}$，计算该束，并寻找公共不变子空间。当 $n = 2m$ 时，该原像是每个束映射的公共不变子空间，Kipnis 与 Shamir 从这些映射的不变子空间中在多项式时间内恢复它。恢复油子空间后，攻击者通过选取该子空间的一组基和任意一组补基，就能构造一个等价的签名密钥。

对于非平衡选择 $n > 2m$，油空间的原像不再在束映射下不变，攻击变成一次搜索，其代价按 $q^{n - 2m}$ 增长。规范具体给出了该机制：找到油子空间的一个向量，平均需要 $q^{n - 2m}$ 次在 $n \times n$ 矩阵上的特征多项式计算，之后其余基向量更易到达（Beullens, Chen, et al., 2026, sec. 4.3）。该指数就是期望的试验次数。它不是一个候选子空间族的维数，这里也没有主张这样的族。文献中的数字（针对 $n$ 为偶数或 $q$ 为奇数给出）为 $O(q^{n-2m} n^4)$。规范对其加以细化，并为 UOV-Is 列出 153 比特，而仅搜索因子一项就有 $q^{n-2m} = 16^{32} = 2^{128}$（Table 5 in Beullens, Chen, et al., 2026）。

**通过 Grobner 基直接求解。** 公开系统是 $n$ 个变量中的 $m$ 个二次多项式。F4 和 F5 计算它们所生成理想的 Grobner 基。代价主要取决于一个 Macaulay 矩阵上的线性代数，其规模取决于正则次数 $d_{\text{reg}}$。把系统建模为半正则，则在方程数与变量数相当的区间内，$d_{\text{reg}}$ 大致关于 $n$ 线性增长，这使总代价关于 $n$ 呈指数。UOV 公开系统的结构并不能为假定该通用估计适用于它提供依据，因此该估计是启发式的。

第 3 轮规范以两种方式计算直接攻击的代价。一种把欠定系统约化为 $m - 1$ 个变量中的 $m - 1$ 个方程，然后在由幂级数展开读出的求解次数上应用混合 Wiedemann-XL。另一种是 Hashimoto 针对欠定系统的方法，规范取两种代价中较小者（Beullens, Chen, et al., 2026, sec. 4.2）。参数由已知最优的直接伪造与密钥恢复攻击设定，而非仅由半正则估计设定。MAYO 与 SNOVA 的第 2 轮论证包含类似的 Macaulay 矩阵代价估计（Beullens, Campos, et al., 2025; Wang et al., 2025）。

自 NIST 2026 年 5 月的报告以来，针对 MAYO 的直接攻击变得更便宜，这归因于两篇各自独立扩展 Hashimoto 算法的论文（§1.2 in Asanuma et al., 2026）。Asanuma、Chen、Furue、Sakata 和 Takagi 把变量分成比 Hashimoto 的三个更多的组（Asanuma et al., 2026）。Ostuzzi 在一篇被 ASIACRYPT 2026 接收的论文中，计算出更丰富的伪油结构，并把代数工作分散到两个以上的 Grobner 基步骤中（Ostuzzi, 2026b）。Asanuma 等人把 UOV 排除在评估之外，因为其系统欠定程度太低，其方法预计无法奏效（§1.1 in Asanuma et al., 2026）。下表给出每篇论文对第 2 轮所定义的 MAYO1 的作用。

**楔攻击。** Ran 于 2025 年提出它，针对特征 2 的域（§4.6 in Beullens, Chen, et al., 2026）。它利用中心映射的形状。每个 $F_i$ 的每个单项式都含有一个醋变量，因此每个公开多项式都属于由 $n - m$ 个隐藏线性形式所生成的理想，这些形式的公共零点就是油空间 $T^{-1}(O)$。在特征 2 中，每个极形式都是交错的，即外代数中的一个 2-向量，其乘积就是楔积。在同一代数中，隐藏形式的张成由一个可分解的 $(n - m)$-向量表示，即一组基的楔积。在该代数而非多项式环中工作，攻击使“公开形式在油空间上为零”这一条件关于该向量的坐标为线性。随后线性代数恢复隐藏形式，从而恢复油空间（Beullens, Chen, et al., 2026, sec. 4.6; Merz &amp; Ran, 2026, sec. 1）。

该攻击是 XL 算法的一个变体，在一个巨大的矩阵上做线性代数（§5.4 in Beullens, Campos, et al., 2026）。它需要足够大的油空间（§5.4 in Beullens, Campos, et al., 2026）：它仅在参数所确定的一个阈值处适用，否则完全不适用（Merz &amp; Ran, 2026）。后续工作把它推广到奇特征，在那里其效率仍然较低（§5.4 in Beullens, Campos, et al., 2026），并把它与截断多项式环中的交集攻击结合（§4.6 in Beullens, Chen, et al., 2026）。这些变体的代价估计建立在启发式猜想之上，而反例表明这些猜想并非总是成立（§4.6 in Beullens, Chen, et al., 2026）。Merz 与 Ran 于 2026 年 9 月给出的扩展去掉了阈值并覆盖奇特征，其依据是一个他们猜想并通过实验检验的 Hilbert 级数（Merz &amp; Ran, 2026）。下表给出其适用范围。

**MinRank。** MinRank 问题询问：给定 $\mathrm{GF}(q)$ 上的矩阵 $M_1, \ldots, M_K$ 和一个界 $r$，求 $\mathrm{GF}(q)$ 中不全为零的系数 $x_1, \ldots, x_K$，使得 $\operatorname{rank}(x_1 M_1 + \cdots + x_K M_K) \le r$。一次 MinRank 攻击从公开映射构造一个矩阵族，并寻找其中一个低秩成员。

在 UOV 中，秘密保证了一个低秩成员。取 $\lceil (n - m + 1)/m \rceil$ 个油向量 $o$，并构造行 $o^\top P_i^{(M)}$，每个向量对应每个 $m$ 个公开形式各一行，其中每个 $P_i^{(M)}$ 同样是极形式。每一行都在整个油空间上为零，因为 $o^\top P_i^{(M)} o' = P_i(o + o') - P_i(o) - P_i(o')$ 且 $P_i$ 在那里为零。因此这些行（至少有 $n - m + 1$ 行）至多张成 $n - m$ 维。

规范针对 UOV 的 MinRank 攻击寻找导致该降秩的油向量。它把每个油向量的最后 $m$ 个坐标分别设为单位矩阵的不同列，从而保持它们线性无关，而这些固定坐标在组合中加上一个固定矩阵，这正是规范陈述 MinRank 的形式。找到这些向量即可恢复密钥，其代价在其四个参数集上都远大于其他攻击（§4.5 in Beullens, Chen, et al., 2026）。

MinRank 不仅能密钥恢复，也能伪造。SNOVA 基于 MinRank 的伪造先使一个由公开映射构造的矩阵降秩，这是一个广义 MinRank 问题，然后求解一个更小的 MQ 系统（Wang et al., 2026a, sec. 5.2.2）。

**量子图景。** 下文来源所描述的量子攻击，都是把 Grover 算法应用于其搜索步骤的经典攻击。Grover 算法把对 $\mathrm{GF}(q)^n$ 的暴力搜索约化为大约 $q^{n/2}$ 次预言机查询。第 3 轮规范指出，已知针对 UOV 的量子攻击把 Grover 算法应用于经典攻击的穷举搜索部分，并且没有任何一个能比经典攻击提供超过二次的加速（Beullens, Chen, et al., 2026, sec. 4.8）。对于 MAYO、QR-UOV 和 SNOVA，May、Ostuzzi 与 Ressler 把伪造转化为一次可由 Grover 算法加速的穷举搜索（May et al., 2026），下表给出他们对 MAYO1 的估计。MAYO 的第 3 轮规范引用了他们，但仍把每个已知针对 MAYO 的量子攻击视为至多获得平方根加速的经典攻击（§5.4 in Beullens, Campos, et al., 2026）。

**历史背景。** Rainbow 是一个多层 Oil-Vinegar 变体，曾提交给 2017 至 2022 年运行的 NIST 标准化流程第三轮。Beullens 于 2022 年发表了一种直接密钥恢复攻击，给出 Rainbow 第 2 轮 1 级参数在笔记本上约 53 小时的密钥恢复代价，第 3 轮参数集估计还需再乘 $2^8$（Beullens, 2022a）。NIST 的第三轮状态报告记录了该攻击，并且没有选择 Rainbow 进行标准化（Sections 2.3 and 4.5.3 in Alagic et al., 2022）。Rainbow 攻击利用的是*分层*中心映射结构，而非单层 Oil-Vinegar 结构。它不能直接推广到单层 UOV 设定，也不能推广到此处讨论的 UOV 派生候选方案。HFE 和 GeMSS 是更早的多变量设计，此处不作讨论。

**近期密码分析。** Rainbow 的攻破并不意味着幸存的多变量候选方案已经尘埃落定。在第二轮期间，NIST 记录了影响 UOV、MAYO 和 SNOVA 若干参数集的新攻击（National Institute of Standards and Technology, 2026）。下面的结果表列出主要攻击及其截至 2026 年 10 月 19 日的主要后续结果，每项按首次出现的时间标注年份。每个数字都是其来源在其代价模型下的估计，其中若干针对的是第 3 轮已替换的第 2 轮参数集。

| 年份与工作 | 攻击 | 参数集 | 结果 |
| --- | --- | --- | --- |
| 2025，Ran | 楔（§4.6 in Beullens, Chen, et al., 2026） | UOV 与 MAYO，第 2 轮 | UOV 四个参数集中的三个损失从几个比特（类别 1）到约 20 比特（类别 5），MAYO2 低于其目标约 30 比特（National Institute of Standards and Technology, 2026, sec. 3.11 and 3.12） |
| 2025，May、Ostuzzi 与 Ressler（May et al., 2026） | 量子伪造，一次由 Grover 算法加速的穷举搜索 | MAYO、QR-UOV 与 SNOVA，第 2 轮 | 第 2 轮 MAYO1 的量子估计降至 $2^{90}$，而 Hashimoto 算法为 $2^{114}$（Table 3 in May et al., 2026） |
| 2026，Furue 与 Ikematsu | 楔，结合截断多项式环中的交集攻击（§4.6 in Beullens, Chen, et al., 2026） | UOV，第 2 轮 | 与 Ran 的攻击一起，使 UOV-Ip、UOV-III 和 UOV-V 低于其目标（National Institute of Standards and Technology, 2026, sec. 3.11） |
| 2026，Bros 等（Bros et al., 2026） | 楔，利用 SNOVA 的块环结构 | SNOVA，第 2 轮 | 攻破 11 个参数集中的 6 个，并在另外 2 个上改进了已知最优结果 |
| 2026，Asanuma 等（Asanuma et al., 2026） | 直接 | 第 2 轮 MAYO1 | $2^{145}$，而在其代价模型下 Hashimoto 算法为 $2^{156}$（Table 3 in Asanuma et al., 2026） |
| 2026，Ostuzzi（Ostuzzi, 2026b） | 直接 | 第 2 轮 MAYO1，以及 GF(7) 上的一个 QR-UOV 参数集 | MAYO1 为 $2^{146}$，而在常数内存访问模型下 Hashimoto 算法为 $2^{153}$；该 QR-UOV 参数集为 $2^{172}$ 对 $2^{180}$（Tables 1 and 2 in Ostuzzi, 2026b） |
| 2026 年 8 月，三个团队，各自独立（§5.4 in Beullens, Campos, et al., 2026） | 爪查找，均“使用 AI 密码分析” | MAYO1、MAYO2、MAYO3 与 MAYO5，不含线性项 | 分别比先前的爪查找攻击快至多 $2^{20}$、$2^{8}$、$2^{22}$ 与 $2^{24}$，团队称这使攻击略微低于目标 |
| 2026 年 9 月，Beullens 与 Hess（Beullens &amp; Hess, 2026） | 由 3.0 版有偏醋采样导致的密钥恢复 | SNOVA 的六个奇特征备选参数集 | 朴素攻击需要 $2^{90}$ 至 $2^{130}$ 次小域运算，而声称的是 170 至 331 比特。一种改进攻击在实践中从 900 万至 1.8 亿个签名中恢复了四个密钥，在单台 16 核服务器上耗时 22 秒到略超 16 分钟 |
| 2026 年 9 月，Merz 与 Ran（Merz &amp; Ran, 2026） | 楔，用除幂与 Schur-Macaulay 矩阵扩展 | 除一个之外，UOV、MAYO、SNOVA 与 QR-UOV 的所有第 2 轮参数集 | 使 SNOVA 11 个参数集中的 7 个低于其声称级别，并使 QR-UOV 的参数集保持在其级别之上，1 级为 191 至 229 比特（Table 10 in Merz &amp; Ran, 2026） |
| 2026 年 9 月 30 日，Ostuzzi（Ostuzzi, 2026a） | 针对鞭打映射的结构性伪造，使用伪油技术 | 第 3 轮 MAYO | MAYO2 从 $2^{144}$（预印本给出的通用伪造代价）降至 $2^{140}$，低于 $2^{143}$ 的目标。MAYO1 从 $2^{153}$ 降至 $2^{147}$（Table 2 in Ostuzzi, 2026a） |

哪些参数集被攻破值得精确说明，因为下面的权衡表引用了一个 UOV 参数集和一个 MAYO 参数集。在 Ran 以及 Furue 与 Ikematsu 的攻击之后，**UOV-Is 是 UOV 四个参数集中仍然达到目标的那个**（National Institute of Standards and Technology, 2026, sec. 3.11）。第 3 轮扩大了其余三个，并让 UOV-Is 保持原样（change log in Beullens, Chen, et al., 2026）。

对于 MAYO，楔攻击作用于 **MAYO2**（一个类别 1 参数集），而不作用于 MAYO 其他三个提出参数集中的任何一个（§5.4 in Beullens, Campos, et al., 2026）。第 3 轮规范据此重新参数化了 MAYO2，正如上文 MAYO 段落所记录。NIST 引用 Ran 对该攻击的分析，认为它打击 MAYO 比打击类别 1 的 UOV 更重，原因在于二次型数量与秘密子空间余维之间的平衡，而非鞭打结构（National Institute of Standards and Technology, 2026, sec. 3.12）。该判断针对的是楔攻击。Ostuzzi 9 月 30 日的预印本（结果表的最后一行）打击的是鞭打结构本身（Ostuzzi, 2026a）。

因此，下文权衡表中的两个多变量列是幸存的参数集，而非随意挑选：UOV-Is，以及第 3 轮重新定义的 MAYO1。第 3 轮为使 MAYO1 获得对抗直接攻击的裕度，将其增加了两个方程和两个变量，并像每个第 3 轮 MAYO 参数集一样，赋予它阻止 8 月爪查找攻击的线性项（change log and §5.4 in Beullens, Campos, et al., 2026）。上面结果表中的爪查找倍数衡量的是相对旧攻击的加速，而非相对目标的差距，后者规范并未量化。

SNOVA 表现最差：一个楔积变体“攻破了 SNOVA 提出参数集的大多数，且往往幅度很大”（National Institute of Standards and Technology, 2026）。该变体就是 NIST IR 8610 自己的参考文献 10，即结果表中 Bros 等人的论文。

NIST 把 UOV、MAYO、QR-UOV 和 SNOVA 推进到第三轮，是因为每个方案都保留了未被攻破的参数集，而且该族贡献了小签名、缩减的公钥和算法多样性。在 5 月的评估中，QR-UOV 是四者中唯一没有任何提出参数集被攻破的，NIST 记录其能抵御楔攻击及其变体。NIST 还预计在任何多变量方案被标准化之前会有更长的时间线（National Institute of Standards and Technology, 2026），并表示并不认为 SNOVA 已达到稳定形态。

QR-UOV 通过在商环上工作来缩小 UOV 的公钥（National Institute of Standards and Technology, 2026），但它在第 3 轮同样改变了参数。其 2026 年 8 月 31 日的规范把主要参数集保留在 $\mathrm{GF}(127)$ 上并取 $\ell = 3$，增加了 $\ell = 10$ 的参数集，用更小的公钥换取更长的签名，并把其余参数集移到附录。在 1 级，$\ell = 3$ 时公钥与签名为 24,256 B 和 200 B，而 $\ell = 10$ 时为 11,041 B 和 541 B（Table 4 in Furue et al., 2026）。

第 3 轮还改变了 QR-UOV 的签名。它现在输出 $s$ 与 $-s$ 中字典序较小者，并由验证检查。这堵住了一种针对强不可伪造性的平凡伪造，因为 $-s$ 是对一条已签名消息的第二个有效签名，而非对一条新消息的签名。签名中增加的秩阈值是一项性能改动，用以限制其重试次数。规范还报告了新的分析，使每个提出参数集在面对楔攻击和另外两种近期密钥恢复攻击时都保持在其声称级别（change log in Furue et al., 2026）。

在每份第 3 轮规范所定价的攻击中，UOV-Is 最便宜的是碰撞攻击，而 UOV 其余三个参数集最便宜的是楔攻击（Table 5 in Beullens, Chen, et al., 2026）。对每个 MAYO 参数集而言都是直接攻击，其中 MAYO2 为 $2^{145}$（Table 5.1 in Beullens, Campos, et al., 2026）。对 SNOVA 的九个推荐参数集而言，则是直接攻击、碰撞攻击或基于 MinRank 的伪造，具体取决于参数集（Tables 9 to 11 in Wang et al., 2026a）。曾经迫使采用非平衡形态的 Kipnis-Shamir 不变子空间攻击，在三个方案的任何参数集上都不是最便宜的。MAYO 的表格未列入 Merz 与 Ran 的攻击，团队称 $n = 86$ 使 MAYO2 的该攻击代价高于 $2^{143}$（change log in Beullens, Campos, et al., 2026）。该规范也早于 Ostuzzi 9 月 30 日的预印本，后者称第 3 轮的线性项阻止了其多目标步骤，并且该线性项与新的鞭打调度削弱了其结构性步骤（§7.2 in Ostuzzi, 2026a）。

结果表中的两篇直接攻击论文所定价的 MAYO1 都是第 2 轮所定义的版本，即 $m = 78$，而非权衡表中的第 3 轮参数集（Table 2.1 in Beullens, Campos, et al., 2025）。MAYO 的第 3 轮规范引用了这两篇，并用 Asanuma 等人的方法为直接攻击定价：新的 MAYO1 为 $2^{150}$，是该规范针对该参数集列出的最便宜攻击（§5.4 and Table 5.1 in Beullens, Campos, et al., 2026）。第 2 轮用 Hashimoto 自己的算法为旧参数集定价为 $2^{156}$（Table 5.1 in Beullens, Campos, et al., 2025），因此两份规范的数字在方法和参数集上都有差异。Ostuzzi 所定价的 QR-UOV 参数集 $(q, v, m, \ell) = (7, 740, 100, 10)$，是 QR-UOV 列为补充而非推荐的一个，第 3 轮在其附录中保持不变（Table 16 in Furue et al., 2026）。

两篇论文的直接攻击数字都没有攻破任何参数集。Ostuzzi 的 ASIACRYPT 论文称其归约“不会立即威胁 MAYO 或 QR-UOV 的安全性”（Ostuzzi, 2026b, sec. 7），而规范对第 3 轮 MAYO1 的 $2^{150}$ 高于其团队设定的 1 级目标 $2^{143}$（§5.4 in Beullens, Campos, et al., 2026）。在结果表的 MAYO 结果中，只有其 9 月 30 日的结构性伪造声称按第 3 轮规范定义的一个参数集低于目标，且其 MAYO1 数字也低于那个 $2^{150}$。两篇论文的攻击都是直接攻击，因而 NIST 针对 QR-UOV 的楔发现对它们而言仍然成立。该发现也经受了确实作用于 QR-UOV 的楔族攻击，即 Merz 与 Ran 的攻击，后者使每个第 2 轮 QR-UOV 参数集都高于其目标。权衡表中的尺寸不受影响：它引用的是密钥与签名，而非安全裕度。

## <a id="tradeoffs-four-families-at-the-low-end"></a>权衡：低端的四个方案族

下表在章 23 的三族比较（SQIsign、ML-DSA、SLH-DSA）基础上增加了两个多变量列。它比较每个方案族中与尺寸相关的最小参数集。安全类别并未完全对齐。SLH-DSA-128s、UOV-Is、MAYO1 和 SQIsign-I 针对 NIST 类别 1，而 ML-DSA-44 属于 FIPS 204 安全类别 2（Table 1 in National Institute of Standards and Technology, 2024a）。因此 ML-DSA-44 列是一个低端尺寸点，而非严格同类别比较。数字来自 FIPS 标准以及第 3 轮 SQIsign、UOV 与 MAYO 规范。

| 属性 | SQIsign-I | ML-DSA-44 | SLH-DSA-128s | UOV-Is | MAYO1 |
| --- | --- | --- | --- | --- | --- |
| 方案族 | 同源 | 格 | 哈希 | 多变量 | 多变量 |
| NIST 类别 | 1 | 2 | 1 | 1 | 1 |
| 公钥 | 83 B | 1,312 B | 32 B | 412 kB | 1,456 B |
| 签名 | 200 B | 2,420 B | 7,856 B | 96 B | 464 B |
| 公钥 + 签名 | 283 B | 3,732 B | 7,888 B | 412 kB | 1,920 B |
| 困难问题 | 超奇异 EndRing | Module-LWE + Module-SIS | 哈希函数假设 | MQ + Oil-Vinegar | 鞭打 MQ + Oil-Vinegar |
| NIST 状态 | 附加签名，第 3 轮 | FIPS 204 | FIPS 205 | 附加签名，第 3 轮 | 附加签名，第 3 轮 |
| 首次提出 | 2020 | 2017（作为 Dilithium） | 2015（作为 SPHINCS） | 1999 | 2021 |

来源：SQIsign-I 数字来自第 3 轮规范（Table 1 in The SQIsign Team, 2026），与第 23 章的表一致；ML-DSA-44 来自（Tables 1 and 2 in National Institute of Standards and Technology, 2024a）；SLH-DSA-128s 来自（Table 2 in National Institute of Standards and Technology, 2024b）；UOV-Is 来自（Table 1 in Beullens, Chen, et al., 2026）；MAYO1 来自（Table 2.1 in Beullens, Campos, et al., 2026）；NIST 轮次状态来自（National Institute of Standards and Technology, 2026）。首次提出一行给出每个设计的原始发表年份，分别注明来源：SQIsign（De Feo et al., 2020）、Dilithium（Ducas et al., 2018）、SPHINCS（Bernstein et al., 2015）、UOV（Kipnis et al., 1999）以及 MAYO（Beullens, 2022b）。FIPS 204 只记载 ML-DSA 源自 CRYSTALS-DILITHIUM，FIPS 205 只记载 SLH-DSA 基于 SPHINCS+，后者的前身是 2015 年的 SPHINCS 论文。两项标准都没有给出日期。

关于两个多变量公钥需要说明一点，因为它们并非同一类型的数字。UOV-Is 的 412 kB 是 `classic` 版本的展开密钥。同一参数集的 `pkc` 版本存储 66,576 B，并在验证过程中展开。MAYO1 的 1,456 B 已经是一个紧凑密钥，即一个 16 字节种子加一个块，`MAYO.ExpandPK` 会在验证前把它展开为 156,640 B，即规范所说的 153 KB（§2.1.1 and Table 2.1 in Beullens, Campos, et al., 2026）。按同类比较，MAYO1 的紧凑形式比 UOV-Is 小约 46 倍，展开形式小约 2.6 倍，而非该行所暗示的 280 倍差距。MAYO 相对于 UOV 的公钥优势在每种表示下都真实存在；其幅度并不像直接阅读该行所得出的那样。

多变量列继承了 MQ 假设，并增加了 Oil-Vinegar 陷门。UOV-Is 产生表中最小签名（96 B，小于 SQIsign-I 的 200 B）和最大公钥（412 kB，约为 SQIsign-I 公钥的五千倍）。MAYO1 用其中的大部分签名尺寸优势换取了 1,456 B 的公钥，处于格的范围。更小的密钥来自小油空间与鞭打构造，后者让存储的密钥可以是一个种子加一个块。

两者之间的选择取决于哪一种成本会重复发生。当公钥获取一次并缓存、而签名主导每条消息的成本时，UOV-Is 的 96 字节签名胜过 SQIsign-I 的 200 字节。MAYO1 的 464 字节签名大于 SQIsign-I，但仍远低于 ML-DSA-44 和 SLH-DSA。当公钥必须分发给每个客户端或存储在受限位置时，UOV-Is 在 412 kB 下不可行，即便在其 66,576 字节的紧凑尺寸下也很勉强。下面的图 24.2 是一个更狭窄的路由器：它依据标准化状态、是否要求仅哈希假设，以及公钥是否小于 2 kB 来分支。哪一种字节成本会重复发生并不在它的问题之列，该比较位于上文权衡表中。

第一层交易与每区块负载携带一个随全局节点数增长的紧张字节预算。UOV-Is 每个公钥 412 kB（Beullens, Chen, et al., 2026），对于当前 L1 设计中的逐交易公钥发布并不现实。它只适用于密钥很少发布、被积极缓存或保持在热交易路径之外的情形。MAYO1 每个公钥 1,456 B（Beullens, Campos, et al., 2026）足够小，适用于密钥发布一次并缓存的慢轮换缓存密钥面。第 23 章指出治理密钥与资金多签共享这种慢路径特征。其 464 B 签名约为 ML-DSA-44 的 2,420 B 的五分之一（Table 2 in National Institute of Standards and Technology, 2024a），后者是最小的 ML-DSA 参数集。

这些都不意味着多变量方案今天就可部署。截至 2026 年 10 月 19 日，ML-DSA 和 SLH-DSA 已是 FIPS 标准；UOV、MAYO 和 SNOVA 是 NIST 附加数字签名流程中的第 3 轮候选方案，尚无标准草案，且 NIST 预计近期攻击会拉长时间线。NIST 表示“不太可能在没有进一步一轮评估的情况下将它们标准化”（National Institute of Standards and Technology, 2026）。第 39 章讨论共识与验证者签名面；第 41 章讨论治理面，其中委员会对资金提案、参数变更和协议升级签名。

格与基于哈希的假设已积累了大约十年专门的 NIST 流程密码分析（2016 年至今），以及其底层问题更长的历史。SQIsign 是建立在同源自同态环问题上的签名，源于 2020 年。SIDH 于 2022 年被攻破（见第 22 章），而 SQIsign 的第 3 轮尺寸增长，主要是因为更大的素数为 2026 年 7 月的一个自同态环算法定价（见第 23 章）。

MQ 加 Oil-Vinegar 的假设基础对 UOV 而言可追溯到 1999 年，但参数集是近期的。MAYO 还依赖第二个更新的假设，即多目标鞭打 MQ 问题，其规范称之为“为 MAYO 签名方案量身定制”（§5.1 in Beullens, Campos, et al., 2026）。上文 9 月 30 日的预印本直接攻击该鞭打结构（Ostuzzi, 2026a）。在 NIST 记录的第二轮攻击之后，第 3 轮改变了 UOV 四个参数集中的三个（change log in Beullens, Chen, et al., 2026）和 MAYO 四个中的两个（change log in Beullens, Campos, et al., 2026），并替换了 SNOVA 的全部（change log in Wang et al., 2026a）。Rainbow 是一个分层 Oil-Vinegar 变体，于 2022 年被攻破（Beullens, 2022a）。

![后量子签名选择的四族决策树](../figures/ch24-fig2.svg)

*图 24.2. 从部署约束到方案族的三问题路由器。该树仅涵盖标准化状态、安全假设类型和公钥尺寸。完整数值比较请查阅权衡表。*

## <a id="where-part-iv-ends-and-part-v-picks-up"></a>第四部分在哪里结束，第五部分从哪里接续

第四部分用六章讨论了既非格也非哈希的假设。第 19 章建立了编码理论与译码问题。第 20 章构建了 McEliece，其二进制 Goppa 路线自 1978 年以来在合适参数下未曾被任何实用攻击攻破，其公钥达 261 kB。第 20 章的密码分析一节报告了截至 2026 年 10 月要求对提交参数进行重新评估的结构性分析。第 21 章构建了 HQC，NIST 于 2025 年 3 月将其选为附加的基于编码的 KEM，其标准到 2026 年 10 月 19 日尚未发布。

第 22 和 23 章转向同源并构建了 SQIsign，其 283 字节的公钥加签名是上表中最小的合计足迹。本章综述了多变量族，它占据了该表的两端：UOV-Is 的 96 字节签名是其中最短的，而其 412 kB 公钥是最大的。

现在到了交接中令人不安的部分。第五部分并没有部署其中任何一个。McEliece、HQC、SQIsign、UOV、MAYO 或 SNOVA 均未在第五、六、七部分部署：第 30 章回顾 SQIsign，而第 41 章提及全部六个只是为了记录没有任何章节提出它们。在那里被盘点、协商和推广的方案是 ML-KEM、ML-DSA 和 SLH-DSA，即第二与第三部分构建并由 FIPS 标准化的三个方案，外加第 29 章用于固件的带状态 LMS 和 XMSS。第 25 章在一个应用之上构建 CycloneDX 清单。第 26 章是替换算法而不围绕其重构代码的架构纪律。第 27 章讨论混合方案，第 28 章讨论 X25519MLKEM768 上的 TLS 1.3 推广，第 29 章讨论基于 Ed25519 加 ML-DSA-65 的 PKI 与代码签名迁移，第 30 章讨论在外部截止日期下运行这一切的项目。

这一差距正是阅读第四部分的理由，而非反对它的论据。这里的每个方案之所以存在，是因为标准化三方案中的某一个可能无法存活，而必须回答“如果 ML-DSA 倒下了怎么办”的读者，需要了解这些替代方案及其代价。较窄的线索确实会重新出现：第 26 章的敏捷性工作正是使采用这些方案成为配置变更而非重写的关键，而第 33 章讨论量子随机预言机模型中的 Fiat-Shamir 变换，即第 23 章 SQIsign 所依赖的变换。多变量线索本身到此为止，它之所以停止，是因为该族中尚无任何内容被标准化。

## <a id="exercises"></a>练习

**练习 1.** UOV-Is 的公开映射是齐次二次的：每个形式存储为 $\mathrm{GF}(16)$ 上的一个上三角系数矩阵，每个 2 次单项式 $x_i x_j$（$i \le j$）一个系数，且没有线性项或常数项。对称矩阵表示在此处是错误的模型：$\mathrm{GF}(16)$ 的特征为 2，因此极形式是交错的，对角线系数无法从中恢复，这就是第 2 轮规范使用上三角形式的原因（Beullens, Chen, et al., 2025, sec. 3.2）。计算一个 $n \times n$ 矩阵的上三角条目数（$n$ 个对角条目加上 $\binom{n}{2}$ 个严格上三角条目）。对 $n = 5$（玩具）和 $n = 160$（UOV-Is）求值该计数。计算 UOV-Is 在 $m = 64$ 个形式、每字节打包两个 $\mathrm{GF}(16)$ 元素时的公钥总字节数，并验证你得到权衡表中所引的 412 kB。

**练习 2.** 在密钥生成代码块中，每个秘密二次型 $F_i$ 的油-油块都被置零。修改该代码块，对 $i \in \\{0, 1\\}$ 打印 $j, k \in \\{N_V, N_V + 1, \ldots, N - 1\\}$ 的四个矩阵条目 $F_i[j][k]$，并确认全部八个条目均为零。然后对公开映射 $P_i$ 打印同样的块，观察这些条目一般非零。

**练习 3.** 平衡 Oil-Vinegar 取 $n = 2m$。Kipnis-Shamir 1998 通过寻找由公开矩阵的极形式构造的束映射 $M_{ij} = (P_j^{(M)})^{-1} \cdot P_i^{(M)}$ 的公共不变子空间，在多项式时间内为平衡参数恢复油子空间。用一句话说明当 $n = 2m$ 时油空间的原像 $T^{-1}(O)$ 对束映射而言是什么，以及当 $n > 2m$ 时它不再是什么。再用一句话解释为何非平衡情形把攻击代价提高到 $q^{n - 2m}$，并说明该指数计数的是哪一类数。

**练习 4.** 考虑两个部署场景。(a) 一个签名消息协议在每个数据包内携带一个签名，每个数据包的签名带宽预算为 500 字节。公钥获取一次并缓存。(b) 一个代码签名方案在安装时向每个客户端分发公钥，并为每个软件版本产生一个签名。客户端没有内联带宽限制，但在低功耗硬件上验证。为每个场景从权衡表中挑选一个方案，用表中的具体数字论证你的选择，并指出该选择继承了哪一个缺点。

这些练习的完整解答与编辑说明见[附录 D，第 24 章](../appendix-d-solutions/ch24)。另有一条用于重建而非阅读的独立轨道。第 24 章打印了它的整个玩具，因此 `exercises/ch24-multivariate` 包把本章打印的每个函数都交给你，只为它讲解但未打印的六个函数提供存根：油-油块抽取、非平衡谓词、两项公钥尺寸计算，以及两个 Kipnis-Shamir 代价模型。用 `PQC_IMPL=exercises pytest tests/ch24` 对照那套证明参考实现正确的测试套件为你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-nist_ir_8413"></a>Alagic, G., Apon, D., Cooper, D., Dang, Q., Dang, T., Kelsey, J., Lichtinger, J., Miller, C., Moody, D., Peralta, R., Perlner, R., Robinson, A., Smith-Tone, D., &amp; Liu, Y.-K. (2022). *Status Report on the Third Round of the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8413 (updated 2022-09-26)). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8413-upd1](https://doi.org/10.6028/NIST.IR.8413-upd1)
- <a id="bib-asanumachenfuruesakatatakagi2026"></a>Asanuma, H., Chen, Y., Furue, H., Sakata, K., &amp; Takagi, T. (2026). *Improved Complexity Estimates for Underdetermined MQ Systems via Generalized Variable Partitioning*. IACR Cryptology ePrint Archive, Paper 2026/1054. [https://eprint.iacr.org/2026/1054](https://eprint.iacr.org/2026/1054)
- <a id="bib-bernsteinhopwoodhulsingetal2015"></a>Bernstein, D. J., Hopwood, D., Hülsing, A., Lange, T., Niederhagen, R., Papachristodoulou, L., Schneider, M., Schwabe, P., &amp; Wilcox-O’Hearn, Z. (2015). SPHINCS: Practical Stateless Hash-Based Signatures. *Advances in Cryptology – EUROCRYPT 2015*, *9056*, 368–397. [https://doi.org/10.1007/978-3-662-46800-5\_15](https://doi.org/10.1007/978-3-662-46800-5_15)
- <a id="bib-beullens2022rainbow"></a>Beullens, W. (2022a). Breaking Rainbow Takes a Weekend on a Laptop. In Y. Dodis &amp; T. Shrimpton (Eds.), *Advances in Cryptology – CRYPTO 2022* (Vol. 13508, pp. 464–479). Springer. [https://doi.org/10.1007/978-3-031-15979-4\_16](https://doi.org/10.1007/978-3-031-15979-4_16)
- <a id="bib-beullens2022"></a>Beullens, W. (2022b). MAYO: Practical Post-Quantum Signatures from Oil-and-Vinegar Maps. In R. AlTawy &amp; A. Hülsing (Eds.), *Selected Areas in Cryptography – SAC 2021* (Vol. 13203, pp. 355–376). Springer. [https://doi.org/10.1007/978-3-030-99277-4\_17](https://doi.org/10.1007/978-3-030-99277-4_17)
- <a id="bib-mayonistround2"></a>Beullens, W., Campos, F., Celi, S., Hess, B., &amp; Kannwischer, M. J. (2025). *MAYO: Algorithm Specifications and Supporting Documentation*. NIST Post-Quantum Cryptography Additional Signatures, Round 2 submission. [https://pqmayo.org](https://pqmayo.org)
- <a id="bib-mayonistround3"></a>Beullens, W., Campos, F., Celi, S., Hess, B., &amp; Kannwischer, M. J. (2026). *MAYO: Algorithm Specifications and Supporting Documentation, Round 3 Version*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://pqmayo.org/assets/specs/mayo-round3.pdf](https://pqmayo.org/assets/specs/mayo-round3.pdf)
- <a id="bib-uovnistround2"></a>Beullens, W., Chen, M.-S., Ding, J., Gong, B., Kannwischer, M. J., Patarin, J., Peng, B.-Y., Schmidt, D., Shih, C.-J., Tao, C., &amp; Yang, B.-Y. (2025). *UOV: Unbalanced Oil and Vinegar — Algorithm Specifications and Supporting Documentation*. NIST Post-Quantum Cryptography Additional Signatures, Round 2 submission. [https://www.uovsig.org](https://www.uovsig.org)
- <a id="bib-uovnistround3"></a>Beullens, W., Chen, M.-S., Ding, J., Gong, B., Kannwischer, M. J., Patarin, J., Peng, B.-Y., Schmidt, D., Shih, C.-J., Tao, C., &amp; Yang, B.-Y. (2026). *UOV: Unbalanced Oil and Vinegar — Algorithm Specifications and Supporting Documentation, Version 3.0*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://csrc.nist.gov/csrc/media/Projects/pqc-dig-sig/documents/UOV\_Specification\_R3.pdf](https://csrc.nist.gov/csrc/media/Projects/pqc-dig-sig/documents/UOV_Specification_R3.pdf)
- <a id="bib-beullenshess2026"></a>Beullens, W., &amp; Hess, B. (2026). *Recovering SNOVA Secret Keys from Biased Vinegar Sampling*. IACR Cryptology ePrint Archive, Paper 2026/2154. [https://eprint.iacr.org/2026/2154](https://eprint.iacr.org/2026/2154)
- <a id="bib-broslelichtingerminaudperlnersmithtonevalenzuela2026"></a>Bros, M., Le, T. H., Lichtinger, J., Minaud, B., Perlner, R., Smith-Tone, D., &amp; Valenzuela, C. (2026). *Exploiting SNOVA’s Structure in the Wedge Product Attack*. IACR Cryptology ePrint Archive, Paper 2026/237. [https://eprint.iacr.org/2026/237](https://eprint.iacr.org/2026/237)
- <a id="bib-sqisignspec"></a>De Feo, L., Kohel, D., Leroux, A., Petit, C., &amp; Wesolowski, B. (2020). SQIsign: Compact Post-Quantum Signatures from Quaternions and Isogenies. *Advances in Cryptology – ASIACRYPT 2020, Part I*, *12491*, 64–93. [https://doi.org/10.1007/978-3-030-64837-4\_3](https://doi.org/10.1007/978-3-030-64837-4_3)
- <a id="bib-ducaskiltzlepointetal2018"></a>Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2018). CRYSTALS-Dilithium: A Lattice-Based Digital Signature Scheme. *IACR Transactions on Cryptographic Hardware and Embedded Systems*, *2018*(1), 238–268. [https://doi.org/10.13154/tches.v2018.i1.238-268](https://doi.org/10.13154/tches.v2018.i1.238-268)
- <a id="bib-qruovnistround3"></a>Furue, H., Ikematsu, Y., Hoshino, F., Takagi, T., Sugai, R., Amagasa, H., Homma, N., Ueno, R., Sakata, K., Kosuge, H., Yamakoshi, K., Kinjo, K., Akiyama, R., Nakamura, S., Orihara, S., &amp; Kawahara, Y. (2026). *QR-UOV*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://csrc.nist.gov/csrc/media/Projects/pqc-dig-sig/documents/qruov\_specifications.pdf](https://csrc.nist.gov/csrc/media/Projects/pqc-dig-sig/documents/qruov_specifications.pdf)
- <a id="bib-gareyjohnson1979"></a>Garey, M. R., &amp; Johnson, D. S. (1979). *Computers and Intractability: A Guide to the Theory of NP-Completeness*. W. H. Freeman. [https://books.google.com/books?id=fjxGAQAAIAAJ](https://books.google.com/books?id=fjxGAQAAIAAJ)
- <a id="bib-kipnispataringoubin1999"></a>Kipnis, A., Patarin, J., &amp; Goubin, L. (1999). Unbalanced Oil and Vinegar Signature Schemes. In J. Stern (Ed.), *Advances in Cryptology – EUROCRYPT ’99* (Vol. 1592, pp. 206–222). Springer. [https://doi.org/10.1007/3-540-48910-X\_15](https://doi.org/10.1007/3-540-48910-X_15)
- <a id="bib-kipnisshamir1998"></a>Kipnis, A., &amp; Shamir, A. (1998). Cryptanalysis of the Oil and Vinegar Signature Scheme. In H. Krawczyk (Ed.), *Advances in Cryptology – CRYPTO ’98* (Vol. 1462, pp. 257–266). Springer. [https://doi.org/10.1007/BFb0055733](https://doi.org/10.1007/BFb0055733)
- <a id="bib-mayostuzziressler2026"></a>May, A., Ostuzzi, M., &amp; Ressler, H. (2026). Just Guess: Improved (Quantum) Algorithm for the Underdetermined MQ Problem. *Advances in Cryptology — EUROCRYPT 2026*, *16545*, 334–362. [https://eprint.iacr.org/2025/1788](https://eprint.iacr.org/2025/1788)
- <a id="bib-merzran2026"></a>Merz, S.-P., &amp; Ran, L. (2026). *Attacking UOV-based Signatures with Schur–Macaulay Matrices*. IACR Cryptology ePrint Archive, Paper 2026/2181. [https://eprint.iacr.org/2026/2181](https://eprint.iacr.org/2026/2181)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_ir_8610"></a>National Institute of Standards and Technology. (2026). *Status Report on the Second Round of the Additional Digital Signature Schemes for the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8610). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8610](https://doi.org/10.6028/NIST.IR.8610)
- <a id="bib-ostuzzi2026forgeries"></a>Ostuzzi, M. (2026a). *Geometric Forgeries: Structural Cryptanalysis of MAYO*. IACR Cryptology ePrint Archive, Paper 2026/2247. [https://eprint.iacr.org/2026/2247](https://eprint.iacr.org/2026/2247)
- <a id="bib-ostuzzi2026"></a>Ostuzzi, M. (2026b). *Pseudo-Oil Subspaces and the Geometry of Underdetermined MQ Problems*. IACR Cryptology ePrint Archive, Paper 2026/1122. [https://eprint.iacr.org/2026/1122](https://eprint.iacr.org/2026/1122)
- <a id="bib-snovateam2026v31"></a>SNOVA Team. (2026). *Announcement of SNOVA Version 3.1, posted by Po-En Tseng to the NIST pqc-forum*. NIST pqc-forum, thread “Round 3 (Additional Signatures) OFFICIAL COMMENT: SNOVA”, 28 September 2026. [https://groups.google.com/a/list.nist.gov/g/pqc-forum/c/cb-JmKUKRSY/m/BNXbecEZBQAJ](https://groups.google.com/a/list.nist.gov/g/pqc-forum/c/cb-JmKUKRSY/m/BNXbecEZBQAJ)
- <a id="bib-sqisignr3"></a>The SQIsign Team. (2026). *SQIsign: Algorithm Specifications and Supporting Documentation (Version 3.0)*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://sqisign.org/spec/sqisign-20260901.pdf](https://sqisign.org/spec/sqisign-20260901.pdf)
- <a id="bib-snovanistround3"></a>Wang, L.-C., Chou, C.-Y., Ding, J., Guo, H., Kuan, Y.-L., Leegwater, J. A., Li, M.-S., Li, P., Tseng, B.-S., Tseng, P.-E., &amp; Wang, C.-C. (2026a). *SNOVA: Proposal for NIST PQC: Additional Digital Signature Schemes, Version 3.0*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://csrc.nist.gov/csrc/media/Projects/pqc-dig-sig/documents/SNOVA\_specifications.pdf](https://csrc.nist.gov/csrc/media/Projects/pqc-dig-sig/documents/SNOVA_specifications.pdf)
- <a id="bib-snovanistround3v31"></a>Wang, L.-C., Chou, C.-Y., Ding, J., Guo, H., Kuan, Y.-L., Leegwater, J. A., Li, M.-S., Li, P., Tseng, B.-S., Tseng, P.-E., &amp; Wang, C.-C. (2026b). *SNOVA: Proposal for NIST PQC: Additional Digital Signature Schemes, Version 3.1*. GitHub repository PQCLAB-SNOVA/SNOVA, commit 1c23d27. [https://github.com/PQCLAB-SNOVA/SNOVA/blob/1c23d277fa224d303acbcd07673a99cd2d4d14e4/Supporting\_Documentation/SNOVA\_v3.1.pdf](https://github.com/PQCLAB-SNOVA/SNOVA/blob/1c23d277fa224d303acbcd07673a99cd2d4d14e4/Supporting_Documentation/SNOVA_v3.1.pdf)
- <a id="bib-snovanistround2"></a>Wang, L.-C., Chou, C.-Y., Ding, J., Kuan, Y.-L., Leegwater, J. A., Li, M.-S., Tseng, B.-S., Tseng, P.-E., &amp; Wang, C.-C. (2025). *SNOVA: Algorithm Specifications and Supporting Documentation*. NIST Post-Quantum Cryptography Additional Signatures, Round 2 submission. [https://snova.pqclab.org](https://snova.pqclab.org)

---

**← 上一页：** [第 23 章：玩具环境下的 SQIsign](ch23-sqisign-from-scratch) ｜ **下一页：** [第 25 章：先做盘点：CBOM](../part-5-migration-deployment/ch25-inventory-first-cbom) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
