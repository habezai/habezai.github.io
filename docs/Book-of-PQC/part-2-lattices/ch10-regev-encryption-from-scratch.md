---
title: Chapter-10-Regev-Encryption-from-Scratch
parent: Part-2-Lattices
---

# <a id="_top"></a>第 10 章：从零实现 Regev 加密

[首页](../index) › [第二部分：基于格的密码学](index) › 第 10 章：从零实现 Regev 加密

## 本页目录

- [隐藏在 LWE 噪声中的比特](#a-bit-hidden-in-lwe-noise)
- [噪声预算与对称代表元](#noise-budget-and-symmetric-representatives)
- [密钥生成、加密、解密](#key-generation-encryption-decryption)
- [由判定性 LWE 得到 IND-CPA](#ind-cpa-from-decisional-lwe)
- [第二部分内部的权衡](#tradeoffs-inside-part-ii)
- [练习](#exercises)
- [参考文献](#references)

Regev 加密把消息比特隐藏在 LWE 噪声之中。公钥是一个 LWE 样本 $(A, b = A s + e)$。密文是该样本各行的一个随机 $\\{0, 1\\}$-线性组合。发送方向第二个坐标加上 $\lfloor q/2 \rfloor \mu$ 以承载比特 $\mu$。解密在模 $q$ 下计算 $c_2 - c_1^\top s$，这会消去秘密并留下 $\lfloor q/2 \rfloor \mu + e^\top r$。只要噪声停留在解码器所容忍的窗口之内，把结果舍入到 $0$ 或 $\lfloor q/2 \rfloor$ 中较近者即可恢复 $\mu$。

对于正确性，噪声预算是全部关键所在。安全性又多出两部分：在判定性 LWE 下公钥与均匀分布的不可区分性，以及对联合哈希 $r \mapsto [A \,\|\, u]^\top r$ 应用剩余哈希引理。

## <a id="a-bit-hidden-in-lwe-noise"></a>隐藏在 LWE 噪声中的比特

玩具参数为 $(n, q, m, B) = (4, 97, 8, 1)$，与第 8 章一致。密钥生成从 $\mathbb{Z}_{97}^4$ 中均匀抽取秘密 $s$，从 $\mathbb{Z}_{97}^{8 \times 4}$ 中均匀抽取矩阵 $A$。它还从 $\\{-1, 0, 1\\}^8$ 中抽取误差向量 $e$，并在 $\mathbb{Z}_{97}^8$ 中令 $b = A s + e$。公钥是 LWE 样本 $(A, b)$，秘密密钥是 $s$（Regev, 2009）。

把 numpy 的默认生成器播种为 $0$ 会固定一个具体实例。秘密为 $s = (82, 61, 49, 26)$。以对称代表元表示的误差为 $e = (-1, -1, 0, 0, 0, -1, -1, -1)$。$e$ 的每个坐标的绝对值至多为 $1$。

为加密比特 $\mu = 1$，发送方抽取随机 $r \in \\{0, 1\\}^8$。密文为 $(c_1, c_2) = (A^\top r, b^\top r + 48) \bmod 97$。偏移 $48 = \lfloor 97 / 2 \rfloor$ 是比特 $1$ 的编码。在相同种子下抽取结果为 $r = (0, 1, 1, 1, 0, 1, 1, 0)$，密文为 $c_1 = (44, 50, 54, 74)$ 与 $c_2 = 21$。

解密使用秘密 $s$ 计算 $c_2 - c_1^\top s \bmod 97$。结果为 $45$。在对称代表元中，它与 $48$ 的距离为 $3$，因此舍入到 $48$ 并解码为比特 $1$。噪声没有翻转解码比特，因为 $|e^\top r| = 3$，而在这些参数下解码器容忍任何不超过 $23$ 的 $|e^\top r|$。

对同样的 $r$ 取比特 $\mu = 0$ 时，$c_2 = 70$ 而非 $21$，因为编码偏移从 $48$ 降到了 $0$。解密值为 $c_2 - c_1^\top s = 94 \bmod 97$，在对称代表元中即 $-3$。它舍入到 $0$ 并解码为 $0$。$-3$ 到 $0$ 的距离与 $45$ 到 $48$ 的距离是同一个量 $|e^\top r| = 3$。

一个 numpy 代码块端到端地复现了这一演算。

```python
import numpy as np


n, q, m, B = 4, 97, 8, 1
rng = np.random.default_rng(seed=0)
s = rng.integers(0, q, size=n, dtype=np.int64)
A = rng.integers(0, q, size=(m, n), dtype=np.int64)
e = rng.integers(-B, B + 1, size=m, dtype=np.int64)
b = (A @ s + e) % q
r = rng.integers(0, 2, size=m, dtype=np.int64)
half_q = q // 2


c1 = (A.T @ r) % q
c2_one = (int(b @ r) + half_q * 1) % q
c2_zero = (int(b @ r) + half_q * 0) % q
v_one = (c2_one - int(c1 @ s)) % q
v_zero = (c2_zero - int(c1 @ s)) % q


print("s =", s.tolist())
print("r =", r.tolist())
print("c1 =", c1.tolist())
print("c2 for mu=1:", c2_one, "c2 for mu=0:", c2_zero)
print("v for mu=1:", v_one, "v for mu=0:", v_zero)
# ==> s = [82, 61, 49, 26]
# ==> r = [0, 1, 1, 1, 0, 1, 1, 0]
# ==> c1 = [44, 50, 54, 74]
# ==> c2 for mu=1: 21 c2 for mu=0: 70
# ==> v for mu=1: 45 v for mu=0: 94
```

本章打印的每个 Python 代码块在配套仓库中也是一个独立文件，位于 `chapter-code/ch10/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式及其运行环境。

## <a id="noise-budget-and-symmetric-representatives"></a>噪声预算与对称代表元

有两个记号约定贯穿本章余下部分。第一个是 $\mathbb{Z}_q$ 上的对称代表元：每个剩余类 $v \in \\{0, 1, \ldots, q - 1\\}$ 都被映射到半开区间 $(-q/2, q/2]$ 中与它同一剩余类的带符号整数。对于奇 $q$，这就是最接近 $0$ 的那个整数。对于 $q = 97$，值 $0, 1, \ldots, 48$ 映射到自身，值 $49, 50, \ldots, 96$ 映射到 $-48, -47, \ldots, -1$。$94$ 的对称代表元是 $-3$；$45$ 的对称代表元是 $45$。

第二个约定是针对两种编码 $0$ 与 $\lfloor q/2 \rfloor$ 的最近码字解码器。给定 $v \in \mathbb{Z}_q$，解码器询问 $0$ 与 $\lfloor q/2 \rfloor$ 中哪一个在环 $\mathbb{Z}_q$ 上更接近 $v$。整数表达式 $\lfloor (2 v + \lfloor q/2 \rfloor) / q \rfloor \bmod 2$ 无需任何浮点运算就给出相同答案。对于 $q = 97$，解码器在 $49$ 个剩余类 $\\{0, \ldots, 24\\} \cup \\{73, \ldots, 96\\}$ 上返回 $0$，在 $48$ 个剩余类 $\\{25, \ldots, 72\\}$ 上返回 $1$。由于 $q$ 为奇数，两个区域宽度不同，解码器在中点处将平局判给比特 $0$。当且仅当解密值 $v = c_2 - c_1^\top s \bmod q$ 落在包含其编码值的区域之内时，密文才能正确解码。

![Z\_97 上的 Regev 噪声预算。](../figures/ch10-fig1.svg)

*图 10.1. 以对称代表元表示的 $\mathbb{Z}_{97}$ 上的 Regev 噪声预算。比特 0 的解码区域（蓝色，49 个剩余类）围绕 0；比特 1 的区域（琥珀色，48 个剩余类）围绕 48 并在环上环绕。两个诚实密文分别落在各自的区域内：$v = -3$ 解码为 0，$v = 45$ 解码为 1。*

> **提示——交互式演示**
>
> 此图的交互版本位于 [Regev 噪声预算演示](../demos/ch10-regev-noise-budget.html)。拖动误差上界 $B$ 与样本数 $m$，擦洗噪声内积 $e^\top r$，并在 $q = 97$ 与 $q = 13$ 之间切换。只要预算 $2 m B < \lfloor q/2 \rfloor$ 成立，就没有诚实密文会解码错误。一旦越过它，保证便不复存在，足够大的实际 $e^\top r$ 会把解码点带过边界并翻转比特。

初等噪声界为

$$
|e^\top r| \leq \sum_{i \,:\, r_i = 1} |e_i| \leq m \cdot B,
$$

其中 $r \in \\{0, 1\\}^m$、$\|e\|_\infty \leq B$。当 $r$ 的每个坐标都为 $1$ 且 $e$ 的每个坐标都为 $\pm B$ 时达到最坏情况。

第 8 章“哪种误差分布”的注释把玩具的有界均匀误差与 $\bar\Psi_\alpha$ 并列，后者是 Regev 定理所用的、宽度约为 $\alpha q$ 的舍入高斯分布，并说明了为什么二者在归约中不可互换（Regev, 2009）。本章补充了一个正确性上的差异。对于满足 $|e_i| \leq B$ 的有界均匀误差，典型的 $|e^\top r|$ 依据次高斯集中性按 $O(B \sqrt{m})$ 缩放；对于 Regev 的高斯形误差分布，相应的尺度是 $O(\alpha q \sqrt{m})$。

有界均匀分布的典型大小比确定性最坏情况 $m B$ 低一个 $\sqrt{m}$ 的因子。高斯误差根本没有确定性界，这就是 Regev 的正确性陈述是概率性的而非一个不等式的原因。均匀分布的最坏情况界 $m B$ 正是演算代码所用的，并且它在玩具参数下足以保证解密正确性。

## <a id="key-generation-encryption-decryption"></a>密钥生成、加密、解密

密钥生成、加密与解密都生活在 $\mathbb{Z}_q$ 之中。它们只使用矩阵-向量乘法、模归约，以及针对两种编码 $0$ 与 $\lfloor q/2 \rfloor$ 的最近码字解码器。下面的代码块把参数 $(n, q, m, B)$ 作为松散整数传递，以便每个代码块都能独立运行。`solutions/ch10-regev-pke` 下的 `regev_pke` 包则把它们装在 `RegevParams` 数据类中，并把噪声预算作为它的一个方法暴露出来。

**密钥生成。** KeyGen 接收参数 $(n, q, m, B)$，返回公钥 $\text{pk} = (A, b)$ 连同秘密密钥 $\text{sk} = s$。秘密 $s$ 从 $\mathbb{Z}_q^n$ 中均匀抽取。矩阵 $A$ 从 $\mathbb{Z}_q^{m \times n}$ 中均匀抽取。误差 $e$ 从 $\\{-B, \ldots, B\\}^m$ 中均匀抽取。公开向量为 $\mathbb{Z}_q^m$ 中的 $b = A s + e$。公钥是 LWE 样本 $(A, b)$，对于同一误差分布 $\chi$，它在第 8 章的判定性 LWE 下与均匀分布计算不可区分（Regev, 2009）。

```python
import numpy as np


def keygen(n, q, m, B, rng):
    s = rng.integers(0, q, size=n, dtype=np.int64)
    A = rng.integers(0, q, size=(m, n), dtype=np.int64)
    e = rng.integers(-B, B + 1, size=m, dtype=np.int64)
    b = (A @ s + e) % q
    return (A, b), s


rng = np.random.default_rng(seed=0)
(A, b), s = keygen(4, 97, 8, 1, rng)


# Recompute A @ s with an explicit Python loop and verify that
# b - A s lives in the symmetric interval [-1, 1], which is the
# noise bound B = 1 set by the parameters.
As_loop = [sum(int(A[i, j]) * int(s[j]) for j in range(4)) % 97
           for i in range(8)]
residual = [(int(b[i]) - As_loop[i]) % 97 for i in range(8)]
e_sym = [v - 97 if v > 48 else v for v in residual]
print("s =", s.tolist())
print("b - A s (symmetric) =", e_sym)
# ==> s = [82, 61, 49, 26]
# ==> b - A s (symmetric) = [-1, -1, 0, 0, 0, -1, -1, -1]
```

**加密。** Encrypt 接收公钥 $(A, b)$ 与消息比特 $\mu \in \\{0, 1\\}$，返回密文 $(c_1, c_2)$。发送方抽取随机 $r \in \\{0, 1\\}^m$。第一个坐标为 $c_1 = A^\top r \bmod q$。第二个坐标为 $c_2 = b^\top r + \lfloor q/2 \rfloor \mu \bmod q$。密文生活在 $\mathbb{Z}_q^n \times \mathbb{Z}_q$ 中。

```python
import numpy as np


def encrypt(A, b, bit, q, rng):
    m = b.shape[0]
    r = rng.integers(0, 2, size=m, dtype=np.int64)
    half_q = q // 2
    c1 = (A.T @ r) % q
    c2 = (int(b @ r) + half_q * bit) % q
    return c1, int(c2)


# Replay the seeded keygen so this block is self-contained.
rng = np.random.default_rng(seed=0)
n, q, m, B = 4, 97, 8, 1
s = rng.integers(0, q, size=n, dtype=np.int64)
A = rng.integers(0, q, size=(m, n), dtype=np.int64)
e = rng.integers(-B, B + 1, size=m, dtype=np.int64)
b = (A @ s + e) % q


c1_one, c2_one = encrypt(A, b, 1, q, rng)
print("mu = 1: c1 =", c1_one.tolist(), "c2 =", c2_one)
# ==> mu = 1: c1 = [44, 50, 54, 74] c2 = 21
```

**解密。** Decrypt 接收秘密密钥 $s$ 与密文 $(c_1, c_2)$，返回解码比特。它计算 $v = (c_2 - c_1^\top s) \bmod q$，并返回 $\lfloor (2 v + \lfloor q/2 \rfloor) / q \rfloor \bmod 2$。该表达式是对 $v$ 应用针对 $\\{0, \lfloor q/2 \rfloor\\}$ 的最近码字解码器。

```python
import numpy as np


def decrypt(s, c1, c2, q):
    v = (int(c2) - int(c1 @ s)) % q
    half_q = q // 2
    return ((2 * v + half_q) // q) % 2


# Replay keygen and produce ciphertexts for both message bits with
# the same random r, so the only difference is the encoding shift.
rng = np.random.default_rng(seed=0)
n, q, m, B = 4, 97, 8, 1
s = rng.integers(0, q, size=n, dtype=np.int64)
A = rng.integers(0, q, size=(m, n), dtype=np.int64)
e = rng.integers(-B, B + 1, size=m, dtype=np.int64)
b = (A @ s + e) % q
r = rng.integers(0, 2, size=m, dtype=np.int64)
c1 = (A.T @ r) % q
c2_one = (int(b @ r) + (q // 2) * 1) % q
c2_zero = (int(b @ r) + (q // 2) * 0) % q


print("decrypt mu = 1 ->", decrypt(s, c1, c2_one, q))
print("decrypt mu = 0 ->", decrypt(s, c1, c2_zero, q))
# ==> decrypt mu = 1 -> 1
# ==> decrypt mu = 0 -> 0
```

**秘密消去恒等式。** 从定义 $c_1 = A^\top r \bmod q$ 与 $c_2 = b^\top r + \lfloor q/2 \rfloor \mu \bmod q$ 出发。代入 $b = A s + e$ 并展开得到

$$
c_2 - c_1^\top s = (A s + e)^\top r + \lfloor q/2 \rfloor \mu - (A^\top r)^\top s.
$$

展开 $(A s + e)^\top r = (A s)^\top r + e^\top r = r^\top A s + e^\top r$ 使用了分配律与矩阵转置恒等式。被减去的项 $(A^\top r)^\top s$ 由同一恒等式等于 $r^\top A s$。消去两个 $r^\top A s$ 加项后剩下

$$
c_2 - c_1^\top s \equiv \lfloor q/2 \rfloor \mu + e^\top r \pmod q.
$$

因此解密输入就是编码比特加上一个小噪声项，在模 $q$ 下看待。$q$ 的倍数会在解码器运行之前在 $\mathbb{Z}_q$ 中消失。

**噪声预算。** 只要 $\lfloor q/2 \rfloor \mu + e^\top r$ 落在目标码字的解码区域之内，解码器就能正确返回 $\mu$。两个区域在环上相隔 $\lfloor q/2 \rfloor$，且由于 $q$ 为奇数，它们并不完全对称。对于 $q \equiv 1 \pmod 4$（如 $97$ 与 $13$），比特 $0$ 区域包含 $\lceil q/2 \rceil$ 个剩余类，比特 $1$ 区域包含 $\lfloor q/2 \rfloor$ 个；对于 $q \equiv 3 \pmod 4$，计数互换。一个对两种消息比特和两种噪声符号都成立的、干净的对称充分条件为

$$
2 \, |e^\top r| < \lfloor q/2 \rfloor.
$$

对于大 $q$，右侧本质上就是 $q/2$，该条件常以渐近形式写作 $|e^\top r| < q/4$。对于 $q = 97$，对称形式给出 $|e^\top r| \leq 23$。实际解码器边界会依据噪声符号与消息比特最多相差一个剩余类。对称形式是本章余下部分所采用的最坏情况正确性条件。

初等界在 $r \in \\{0, 1\\}^m$、$\|e\|_\infty \leq B$ 时给出 $|e^\top r| \leq m \cdot B$。将两个不等式结合，产生有界均匀正确性预算

$$
2 \, m B < \lfloor q/2 \rfloor,
$$

它足以让每次诚实加密都正确解密。Regev 的原始论文通过误差和 $\chi^{\ast k}$ 的分布以概率方式陈述正确性，而非通过确定性最坏情况界（Regev, 2009）。上面的确定形式是本章玩具代码所用的有界均匀对应版本。

在玩具参数 $(n, q, m, B) = (4, 97, 8, 1)$ 下，左侧为 $16$，右侧为 $48$，因此预算有三倍的裕度。在参数 $(n, q, m, B) = (4, 13, 8, 1)$ 下，左侧仍为 $16$，但右侧为 $6$，因此预算被违反。这些参数下 $e^\top r$ 的精确分布预测失败率约为 $5\%$。下面的代码块在 $200$ 个种子、每个种子加密两种消息比特的情况下显示出约 $6.75\%$ 的经验比率。对于 $5\%$ 比率的事件，$200$ 个种子是小样本，因此经验比率与解析比率在典型样本量方差范围内存在差异。

```python
import numpy as np


def keygen(n, q, m, B, rng):
    s = rng.integers(0, q, size=n, dtype=np.int64)
    A = rng.integers(0, q, size=(m, n), dtype=np.int64)
    e = rng.integers(-B, B + 1, size=m, dtype=np.int64)
    return (A, (A @ s + e) % q), s


def encrypt(A, b, bit, q, rng):
    m = b.shape[0]
    r = rng.integers(0, 2, size=m, dtype=np.int64)
    half_q = q // 2
    return (A.T @ r) % q, (int(b @ r) + half_q * bit) % q


def decrypt(s, c1, c2, q):
    v = (int(c2) - int(c1 @ s)) % q
    half_q = q // 2
    return ((2 * v + half_q) // q) % 2


def failure_rate(n, q, m, B, num_seeds):
    failures = 0
    for seed in range(num_seeds):
        rng = np.random.default_rng(seed=seed)
        (A, b), s = keygen(n, q, m, B, rng)
        for bit in (0, 1):
            c1, c2 = encrypt(A, b, bit, q, rng)
            if decrypt(s, c1, c2, q) != bit:
                failures += 1
    return failures / (2 * num_seeds)


print("feasible   (n=4, q=97, m=8, B=1):", failure_rate(4, 97, 8, 1, 200))
print("infeasible (n=4, q=13, m=8, B=1):", failure_rate(4, 13, 8, 1, 200))
# ==> feasible   (n=4, q=97, m=8, B=1): 0.0
# ==> infeasible (n=4, q=13, m=8, B=1): 0.0675
```

**Ring-LWE / LPR 风格的后继方案。** 把扁平 LWE 样本 $(A, b)$ 换成 $R_q \times R_q$ 中的 Ring-LWE 样本 $(a, b)$，保留了相同的消去思想，但改变了密文的形状。该构造不再是严格意义上的 Regev。它不再用许多扁平 LWE 样本的随机 $\\{0, 1\\}$-子集和，而是在 $R_q$ 上工作，使用短多项式秘密，并加入新鲜的加密误差 $e_1, e_2 \in R_q$。

公钥是单个多项式 $a \in R_q$ 连同 $R_q$ 中的 $b = a \cdot s + e$。加密抽取一个随机短多项式 $r$ 与两个新鲜短误差 $e_1, e_2$。密文为 $(c_1, c_2) = (a \cdot r + e_1, b \cdot r + e_2 + \lfloor q/2 \rfloor \mathbf{m})$。消息多项式 $\mathbf{m} \in R_q$ 把至多 $n$ 个比特编码为 $\\{0, 1\\}$ 中的系数。解密计算 $c_2 - c_1 \cdot s = \lfloor q/2 \rfloor \mathbf{m} + e \cdot r + e_2 - e_1 \cdot s$，噪声项现在是两个小的多项式乘积加上新鲜误差 $e_2$。这个双元素方案正是 Ring-LWE 论文期刊版所呈现的。会议版的示例密码系统是对偶风格方案，每个密文约含 $\log q + 1$ 个环元素（Lyubashevsky et al., 2013, sec. 1）。第 11 章将走过 ML-KEM 所用的 Module-LWE 细化，以及 FIPS 203 应用于其组件 PKE 的 Fujisaki-Okamoto 变换，得到一个 §3.2 声称被认为满足 IND-CCA2 安全性的 KEM（National Institute of Standards and Technology, 2024）。

## <a id="ind-cpa-from-decisional-lwe"></a>由判定性 LWE 得到 IND-CPA

在 IND-CPA 游戏中，对手收到公钥，提交两条自选的等长消息 $\mu_0$ 与 $\mu_1$，收到对均匀随机比特 $\beta$ 对应消息 $\mu_\beta$ 的加密，并必须猜出 $\beta$。如果每个多项式时间对手猜对的概率至多为 $1/2 + \text{negl}(\lambda)$（其中 $\lambda$ 为安全参数），则该方案是 IND-CPA 安全的（Boneh &amp; Shoup, 2023）。对于 Regev PKE，两条消息是比特 $0$ 与比特 $1$，因此游戏归结为：给定 $(A, b)$ 与一个随机比特 $\mu$ 的加密，猜出 $\mu$。

安全性通过三个混合游戏上的混合论证归约到判定性 LWE（DLWE），每个混合游戏只改变对手视野中的一件事。记 $\text{Adv}_i$ 为对手在混合 $i$ 中的优势。

| 混合 | 公钥 | 挑战密文 | 达到方式 |
| --- | --- | --- | --- |
| 0 | $b = A s + e$ | $(A^\top r,\ b^\top r + \lfloor q/2 \rfloor \mu)$ | 真实方案 |
| 1 | $u$ 在 $\mathbb{Z}_q^m$ 中均匀 | $(A^\top r,\ u^\top r + \lfloor q/2 \rfloor \mu)$ | 判定性 LWE |
| 2 | $u$ 在 $\mathbb{Z}_q^m$ 中均匀 | 在 $\mathbb{Z}_q^n \times \mathbb{Z}_q$ 中均匀 | 剩余哈希引理 |

**混合 0 到混合 1。** 针对两个混合游戏的区分器 $D$ 给出一个 DLWE 区分器。在输入 $(A, y)$（其中 $y$ 要么是 $A s + e$，要么是 $\mathbb{Z}_q^m$ 中均匀）时，$D$ 把 $(A, y)$ 装为公钥。随后它自行采样 IND-CPA 挑战比特 $\beta$，用 $y$ 构造挑战密文（加密不需要秘密），把密文交给对手，并当且仅当对手的最终猜测等于 $\beta$ 时输出 $1$。若 $y = A s + e$，模拟恰好是混合 0；若 $y$ 均匀，则是混合 1。因此两个混合游戏之间对手成功概率的任何不可忽略差距都给出一个具有相同优势的 DLWE 区分器，而第 8 章假设它是可忽略的（Regev, 2009）。

**混合 1 到混合 2。** 对手在混合 2 中的优势恰好为零，因为独立于 $\mu$ 均匀抽取的挑战密文不携带任何关于 $\mu$ 的信息。对手在混合 1 中的视野为 $(A, u, c_1, c_2) = (A, u, A^\top r, u^\top r + \lfloor q/2 \rfloor \mu)$，其中 $r$ 在 $\\{0, 1\\}^m$ 中均匀。对联合哈希 $r \mapsto [A \,\|\, u]^\top r \in \mathbb{Z}_q^{n+1}$ 应用剩余哈希引理。对于均匀的 $A \in \mathbb{Z}_q^{m \times n}$ 与均匀的 $u \in \mathbb{Z}_q^m$，当 $m \geq (n + 1) \log_2 q + 2 \log_2 (1/\epsilon)$ 时，联合输出在 $\mathbb{Z}_q^{n+1}$ 上 $\epsilon$-接近均匀（Boneh &amp; Shoup, 2023; Regev, 2009）。偏移 $\lfloor q/2 \rfloor \mu$ 保持均匀性，因此混合 1 的视野 $\epsilon$-接近混合 2 的视野，优势差距 $|\text{Adv}_1 - \text{Adv}_2|$ 至多为 $\epsilon$。

串联混合 0 到混合 1 再到混合 2 的转换，可界住真实世界中的优势：$\text{Adv}_0 \leq \text{Adv}_\text{DLWE} + \epsilon_\text{LHL}$，其中 $\text{Adv}_\text{DLWE}$ 是对判定性 LWE 的区分优势，$\epsilon_\text{LHL}$ 是剩余哈希引理的统计距离。在标准 Regev 参数化下二者关于 $\lambda$ 都是可忽略的，因此该方案是 IND-CPA 安全的（Boneh &amp; Shoup, 2023; Regev, 2009）。

> **注意——玩具参数并不安全**
>
> $(n, q, m) = (4, 97, 8)$ 不满足剩余哈希引理的界：$(n + 1) \log_2 q \approx 33$，远高于 $m = 8$。保留玩具如此之小只是为了让演算能放进一页。渐近安全性陈述要求 $m$ 随 $n \log q$ 增长。

**恢复加密随机性。** 在 $m = 8$ 时，随机性 $r$ 只取 $2^8 = 256$ 个值，因此持有公钥的窃听者可以全部尝试。它对每个候选计算 $A^\top r$，并在像中寻找 $c_1$。当只有一个候选匹配时，它就是发送方的 $r$，于是 $c_2 - b^\top r \equiv \lfloor q/2 \rfloor \mu \pmod q$，不残留任何噪声。无需秘密、无需解密预言机、也无需解决 LWE，比特便浮现出来。下面的代码块在上文失败率代码块于 $q = 97$ 时所用的 $200$ 个带种子密钥上运行该攻击，每个密钥都加密两种比特。

```python
import itertools
import numpy as np


def keygen(n, q, m, B, rng):
    s = rng.integers(0, q, size=n, dtype=np.int64)
    A = rng.integers(0, q, size=(m, n), dtype=np.int64)
    e = rng.integers(-B, B + 1, size=m, dtype=np.int64)
    return (A, (A @ s + e) % q), s


def encrypt(A, b, bit, q, rng):
    m = b.shape[0]
    r = rng.integers(0, 2, size=m, dtype=np.int64)
    half_q = q // 2
    return (A.T @ r) % q, (int(b @ r) + half_q * bit) % q


# The eavesdropper holds the public key (A, b) and a ciphertext
# (c1, c2), never s. It tabulates A^T r for all 2^m choices of r.
n, q, m, B = 4, 97, 8, 1
cube = np.array(list(itertools.product((0, 1), repeat=m)), dtype=np.int64)
one_to_one, recovered, shifts = 0, 0, set()
for seed in range(200):
    rng = np.random.default_rng(seed=seed)
    (A, b), _ = keygen(n, q, m, B, rng)
    table = {tuple(((A.T @ r) % q).tolist()): r for r in cube}
    one_to_one += len(table) == len(cube)
    for bit in (0, 1):
        c1, c2 = encrypt(A, b, bit, q, rng)
        r = table[tuple(c1.tolist())]
        shift = (c2 - int(b @ r)) % q
        shifts.add(shift)
        recovered += int(shift == q // 2) == bit


print("keys where r -> A^T r is one to one:", one_to_one, "of 200")
print("values of c2 - b^T r:", sorted(shifts))
print("bits recovered without s:", recovered, "of 400")
# ==> keys where r -> A^T r is one to one: 200 of 200
# ==> values of c2 - b^T r: [0, 48]
# ==> bits recovered without s: 400 of 400
```

在这些密钥中的每一个里，映射 $r \mapsto A^\top r$ 在 $\\{0, 1\\}^8$ 上都是一一对应的，因此匹配唯一，每个比特都能还原。这是关于这 $200$ 个矩阵的事实，而不是关于每个矩阵的事实：$A$ 中的一个零行就已经会让两个 $r$ 取值得到相同的像。对于固定的 $r$ 与均匀的 $A$，另一个 $r' \in \\{0, 1\\}^8$ 具有相同像，恰好当 $A^\top (r - r') = 0$。该事件发生的概率为 $97^{-4}$，因为 $r - r'$ 有一个 $\pm 1$ 分量，这使得 $A^\top (r - r')$ 均匀。对另外 $255$ 个选项取并集界，可得它们中某个与发送方的像相同的概率至多为 $255/97^4 \approx 2.9 \times 10^{-6}$。这也就是一个密文上的匹配不唯一的概率。

该攻击是玩具的失败所在，其 $2^m$ 次试验的代价很小仅仅是因为 $m$ 很小。剩余哈希引理条件中的 $(n + 1) \log_2 q$ 项有其独立的原因，即一个计数。从混合 1 到混合 2 的步骤需要联合输出 $[A \,\|\, u]^\top r$ 在 $\mathbb{Z}_q^{n+1}$ 上接近均匀，而对于固定的 $[A \,\|\, u]$，该输出至多取 $2^m$ 个值。

两个分布之间的统计距离是它们赋予某一结果集合的概率之差的最大值。均匀分布把至少 $1 - 2^m/q^{n+1}$ 的概率放在输出从不取到的点上，因此二者之间的距离至少为 $1 - 2^m/q^{n+1} = 1 - 2^{m - (n + 1) \log_2 q}$。在 $m$ 超过 $(n + 1) \log_2 q - 1$ 之前，这一直至少为 $1/2$。在玩具处它为 $1 - 256/97^5 \approx 1 - 3.0 \times 10^{-8}$：八个随机比特无法铺满约 $33$ 比特的空间。

引理的条件 $m \geq (n + 1) \log_2 q + 2 \log_2(1/\epsilon)$ 在 $(n + 1) \log_2 q$ 项之上再加上 $2 \log_2(1/\epsilon)$ 以达到精度 $\epsilon$。它是 $\epsilon$-接近的充分条件，而非一个被违反就会产生攻击的阈值。该计数表明证明的最后一步在 $m = 8$ 时界不住任何东西，而枚举才是击破玩具的东西。

**用一次查询解密挑战。** 该证明只确立了 IND-CPA 安全性。IND-CCA2 对手获得一个额外的解密预言机，它可以对除挑战外的任何密文查询，而对 Regev 方案，一次查询就足以学到挑战比特。给定挑战 $(c_1, c_2)$，对手请求解密 $(c_1, c_2 + \lfloor q/2 \rfloor \bmod q)$。该密文在第二个坐标上不同于挑战，因此预言机会回答它。

令 $E = e^\top r$ 为挑战的噪声，解密值从 $v \equiv \lfloor q/2 \rfloor \mu + E$ 变为 $v + \lfloor q/2 \rfloor \equiv \lfloor q/2 \rfloor (\mu + 1) + E \pmod q$。在玩具处，当 $\mu = 0$ 时它为 $48 + E$，当 $\mu = 1$ 时它为 $96 + E \equiv E - 1 \pmod{97}$。玩具的诚实密文满足 $\lvert E \rvert \leq m B = 8$，因此前者落入比特 $1$ 区域，后者落入比特 $0$ 区域，预言机返回 $1 - \mu$。

```python
import numpy as np


def keygen(n, q, m, B, rng):
    s = rng.integers(0, q, size=n, dtype=np.int64)
    A = rng.integers(0, q, size=(m, n), dtype=np.int64)
    e = rng.integers(-B, B + 1, size=m, dtype=np.int64)
    return (A, (A @ s + e) % q), s


def encrypt(A, b, bit, q, rng):
    m = b.shape[0]
    r = rng.integers(0, 2, size=m, dtype=np.int64)
    half_q = q // 2
    return (A.T @ r) % q, (int(b @ r) + half_q * bit) % q


def decode(v, q):
    half_q = q // 2
    return ((2 * (v % q) + half_q) // q) % 2


def decrypt(s, c1, c2, q):
    return decode(int(c2) - int(c1 @ s), q)


# The challenger holds s and decrypts any ciphertext except the
# challenge. The adversary sends one query and flips the answer.
n, q, m, B = 4, 97, 8, 1
half_q = q // 2
wins = 0
for seed in range(200):
    rng = np.random.default_rng(seed=seed)
    (A, b), s = keygen(n, q, m, B, rng)
    for bit in (0, 1):
        c1, c2 = encrypt(A, b, bit, q, rng)
        answer = decrypt(s, c1, (c2 + half_q) % q, q)
        wins += (1 - answer) == bit
print("challenge bits found with one query:", wins, "of 400")


# Every honest noise value E = e^T r has |E| <= m B = 8.
flips = sum(decode(half_q * bit + E + half_q, q) == 1 - bit
            for bit in (0, 1) for E in range(-m * B, m * B + 1))
stuck = [v for v in range(q) if decode(v + half_q, q) == decode(v, q)]
print("pairs (bit, E) where the shift flips the bit:", flips, "of 34")
print("decrypted values the shift does not flip:", stuck)
# ==> challenge bits found with one query: 400 of 400
# ==> pairs (bit, E) where the shift flips the bit: 34 of 34
# ==> decrypted values the shift does not flip: [73]
```

该翻转对所有 $34$ 个满足 $\lvert E \rvert \leq 8$ 的比特与 $E$ 组合都成立。它不是 $\mathbb{Z}_{97}$ 上的恒等式。那里比特 $0$ 区域有 $49$ 个剩余类，比特 $1$ 区域有 $48$ 个，因此没有哪个偏移能把每个比特 $0$ 值带进比特 $1$ 区域。被留下的一个是 $73$，其偏移 $121 \equiv 24$ 也解码为 $0$。值 $73$ 并非诚实的值，因为诚实解密值位于 $0$ 或 $48$ 的 $8$ 范围之内。

对手从不使用 $s$，代码块持有它只是为了扮演预言机。与枚举不同，该查询不依赖于小的 $m$：在 $c_2$ 上加 $\lfloor q/2 \rfloor$ 会在每个密钥下给解密值加上 $\lfloor q/2 \rfloor$。因此原始 Regev 方案不是 IND-CCA2 安全的，畸形密文也可能泄露秘密本身。第 13 章的[解码器边界密钥恢复](ch13-lattice-cryptanalysis#decoder-boundary-key-recovery-in-the-small-secret-toy)在 $2n$ 次解密查询中恢复了该方案一个小秘密变体的完整秘密。

第 11 章从 PKE 转向 KEM，并加入 ML-KEM 所用的 Fujisaki-Okamoto 风格变换：解封装先解密该密文，从解密得到的消息再次导出加密随机性，重新加密，并把重算的密文与收到的密文比较。一旦不匹配，ML-KEM 执行隐式拒绝，返回一个从存储的秘密导出的伪随机回退密钥，而不是显式的失败符号。得到的 KEM 被认为在所述模格假设以及 FO 风格随机预言机 / 量子随机预言机建模假设下满足 IND-CCA2。第 11 章将走过该构造，并陈述 Hofheinz-Hövelmanns-Kiltz 定理的假设。他们针对隐式拒绝变换的随机预言机归约正是 FIPS 203 所引用的，它建立在原始的 Fujisaki-Okamoto 变换之上（Fujisaki &amp; Okamoto, 1999; Hofheinz et al., 2017, sec. 3; National Institute of Standards and Technology, 2024, sec. 3.2）。第 11 章还会说明他们针对 KEM 的量子随机预言机定理覆盖了什么。

## <a id="tradeoffs-inside-part-ii"></a>第二部分内部的权衡

Regev 的原始扁平构造只使用 $\mathbb{Z}_q$ 上的矩阵-向量算术，这正是本章的噪声预算推导与 IND-CPA 证明都能放进一页的原因（Regev, 2009）。来自第 9 章的 Ring-LWE 框架通过用 $R_q$ 中环元素的结构化乘法替代无结构的扁平 LWE 线性代数，改进了公钥大小与摊销带宽。单个环元素 $a \in R_q$ 充当一个负循环卷积算子，因此整个 $n \times n$ 结构化线性映射都由单个多项式承载。

严格的单比特比较更接近于 $n + 1$ 个域元素（针对一个比特的扁平 Regev）对 $2 n$ 个域元素（双元素 Ring-LWE 密文）（Lyubashevsky et al., 2013, sec. 1）。结构上的收益来自公钥压缩、更快的多项式算术，以及每个密文至多 $n$ 个比特的消息打包。代价是一个限制到理想格的安全假设（Lyubashevsky et al., 2010）。

第 11 章使用 Module-LWE，其中秘密是 $R_q$ 中 $k$ 个环元素组成的向量。在 $k = 1$ 时这是 Ring-LWE；在环维数 $n = 1$ 时这是扁平 LWE。ML-KEM 选择 $k$ 与 $n$ 以匹配目标带宽与安全级别（National Institute of Standards and Technology, 2024）。第 13 章将走过针对此类方案密钥材料所暴露的公开 LWE 样本的原始与对偶格攻击，并在给定的攻击与代价模型下估计其代价。它把这些估计与已发布的类别评估相对照来解读，而不是为任意判定性 LWE 参数推导安全级别。

第 11 章是紧接着的下一步：它在 Module-LWE 上重建密钥生成、加密与解密，然后加入 Fujisaki-Okamoto 变换，把像本章这样的 IND-CPA 方案转为被认为满足 IND-CCA2 的 KEM（Hofheinz et al., 2017），并标准化为 ML-KEM（National Institute of Standards and Technology, 2024）。

## <a id="exercises"></a>练习

1. 修改 `RegevParams` 以接受 $(n = 4, q = 13, m = 8, B = 1)$，并在 $1000$ 个种子、两种消息比特的情况下测量解密失败率。把观测比率与根据这些参数下 $e^\top r$ 的精确分布计算出的解析失败率相比较。
2. 通过在相同公钥下运行 $k$ 个独立密文，把单比特方案扩展为加密 $k$ 比特明文。报告以每个明文比特对应的 $\mathbb{Z}_q$ 项数表示的密文扩展因子。
3. 针对从 $\\{-1, 0, 1\\}^m$ 而非 $\\{0, 1\\}^m$ 均匀抽取的 $r$，重新推导噪声预算。证明最坏情况界仍为 $|e^\top r| \leq m B$，而典型大小增大了某个常数因子，因为三值 $r$ 以概率 $2/3$ 而非 $1/2$ 非零。符号使和对称，但当误差分布已然对称时，符号本身并不会增大方差。
4. 用两句话解释为什么把编码偏移 $\lfloor q/2 \rfloor$ 换成 $\lfloor q/3 \rfloor$ 会破坏现有针对 $\\{0, \lfloor q/2 \rfloor\\}$ 的最近码字解码器。陈述使重新设计的、针对 $\\{0, \lfloor q/3 \rfloor\\}$ 的最近码字解码器能够工作的新噪声界。证明它收紧到大约 $|e^\top r| < q/6$。

这些练习的完整解答与编者注在 [附录 D 第 10 章](../appendix-d-solutions/ch10)中。另有一条独立的轨道，面向重建而非阅读：`exercises/ch10-regev-pke` 包把本章讲授的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch10`，用那套证明参考实现通过的测试套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-bonehshoup2023"></a>Boneh, D., &amp; Shoup, V. (2023). *A Graduate Course in Applied Cryptography* (v0.6). Free online textbook. [https://toc.cryptobook.us/](https://toc.cryptobook.us/)
- <a id="bib-fujisakiokamoto1999"></a>Fujisaki, E., &amp; Okamoto, T. (1999). Secure integration of asymmetric and symmetric encryption schemes. *Advances in Cryptology – CRYPTO 1999*, *1666*, 537–554. [https://doi.org/10.1007/3-540-48405-1\_34](https://doi.org/10.1007/3-540-48405-1_34)
- <a id="bib-hofheinzhovelmannskiltz2017"></a>Hofheinz, D., Hövelmanns, K., &amp; Kiltz, E. (2017). A modular analysis of the Fujisaki-Okamoto transformation. *Theory of Cryptography – TCC 2017, Part I*, *10677*, 341–371. [https://doi.org/10.1007/978-3-319-70500-2\_12](https://doi.org/10.1007/978-3-319-70500-2_12)
- <a id="bib-lyubashevskypeikertregev2010"></a>Lyubashevsky, V., Peikert, C., &amp; Regev, O. (2010). On ideal lattices and learning with errors over rings. In H. Gilbert (Ed.), *Advances in Cryptology – EUROCRYPT 2010* (Vol. 6110, pp. 1–23). Springer. [https://doi.org/10.1007/978-3-642-13190-5\_1](https://doi.org/10.1007/978-3-642-13190-5_1)
- <a id="bib-lyubashevskypeikertregev2013"></a>Lyubashevsky, V., Peikert, C., &amp; Regev, O. (2013). On ideal lattices and learning with errors over rings. *Journal of the ACM*, *60*(6), 43:1-43:35. [https://doi.org/10.1145/2535925](https://doi.org/10.1145/2535925)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-regev2009"></a>Regev, O. (2009). On lattices, learning with errors, random linear codes, and cryptography. *Journal of the ACM*, *56*(6), 34:1-34:40. [https://doi.org/10.1145/1568318.1568324](https://doi.org/10.1145/1568318.1568324)

---

**← 上一页：** [第 9 章：Ring-LWE 与 Module-LWE](ch09-ring-lwe-and-module-lwe) ｜ **下一页：** [第 11 章：从零实现 ML-KEM（FIPS 203）](ch11-mlkem-from-scratch) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
