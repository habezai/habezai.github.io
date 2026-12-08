---
title: Chapter-23-SQIsign-in-a-Toy-Setting
parent: Part-4-Code-Based-and-Isogeny-Based-Cryptography
---

# <a id="_top"></a>第 23 章：玩具环境下的 SQIsign

[首页](../index) › [第四部分：基于编码与基于同源的密码学](index) › 第 23 章：玩具环境下的 SQIsign

## 本页目录

- [使用秘密路径签名](#signing-with-secret-paths)
- [在同源图中寻找路径](#finding-a-path-in-the-isogeny-graph)
- [四元数代数与 Deuring 对应](#quaternion-algebras-and-the-deuring-correspondence)
  - [代数 Bp,∞](#the-algebra-bpb_pinftybp)
  - [极大序](#maximal-orders)
  - [Deuring 对应](#deurings-correspondence)
  - [KLPT，以及第 2 轮用什么取代了它](#klpt-and-what-round-2-replaced-it-with)
- [从零构建 SQIsign](#building-sqisign-from-scratch)
  - [四元数运算](#quaternion-arithmetic)
  - [极大序 O0](#the-maximal-order-o0mathcalo_0o0)
  - [E0 的自同态](#the-endomorphisms-of-e0e_0e0)
  - [在同源图上进行 BFS](#bfs-over-the-isogeny-graph)
  - [玩具 SQIsign：密钥生成](#toy-sqisign-keygen)
  - [玩具 SQIsign：签名](#toy-sqisign-sign)
  - [玩具 SQIsign：验证](#toy-sqisign-verify)
  - [往返演示](#round-trip-demonstration)
  - [再次说明各项简化](#simplifications-restated)
- [困难假设与已知攻击](#hardness-assumptions-and-known-attacks)
  - [自同态环问题](#the-endomorphism-ring-problem)
  - [为什么 Castryck-Decru 攻击不适用](#why-castryck-decru-does-not-apply)
  - [响应泄漏与零知识](#response-leakage-and-zero-knowledge)
  - [针对交互式变体的自适应攻击](#adaptive-attacks-on-the-interactive-variant)
- [权衡：SQIsign、ML-DSA 与 SLH-DSA](#tradeoffs-sqisign-ml-dsa-and-slh-dsa)
  - [应用：治理密钥](#applications-governance-keys)
- [练习](#exercises)
- [参考文献](#references)

第 22 章把同源构建为图上的游走：每个顶点是 $\mathbb{F}_{p^2}$ 中的一个超奇异 $j$-不变量，每条边是一次次数为 $\ell$ 的同源，而 Velu 公式负责计算陪域。SIDH 用这张图做密钥交换，并在 2022 年被攻破，因为它公开了挠点像。

本章构建 SQIsign，这是一种基于同源的签名方案，它之所以能经受住 Castryck-Decru 攻击，是因为它从不公开秘密同源下的挠点像。它提供的是尺寸优势：在 NIST 1 级安全水平下，其公钥与签名合计仅占 283 字节，而下文权衡一节给出的 ML-DSA-44——最小的 ML-DSA 参数集（类别 2）——则需要 3,732 字节。签名本身就是一次同源。秘密密钥是四元数代数中的一个极大序。曲线与序之间的联系就是 Deuring 对应，第 22 章曾作预览，本章将详细展开。

SQIsign 尚未成为 FIPS 标准：它于 2026 年 5 月进入 NIST 附加数字签名流程的第三轮（National Institute of Standards and Technology, 2026）。除非文中明确标注某个数字来自第 2 轮，否则本章中所有 SQIsign 数据均来自其第 3 轮规范（The SQIsign Team, 2026）。

本章附带一个 $p = 431$ 的玩具实现，用以演示密钥生成—签名—验证流程。该玩具以暴力广度优先搜索，替代真实方案在四元数一侧用来寻找连接同源的机制。每一处替换都在相关位置作出了标注。

> **注意——不符合参考实现**
>
> 该玩具运行于 $p = 431$，而非第 3 轮 1 级素数 $p = 3 \cdot 2^{324} - 1$，并且它直接在诸同源图上搜索，而不是在四元数一侧工作。它并不试图与 NIST 附加签名版 SQIsign 提交实现逐字节兼容。`tests/ch23` 中的测试套件覆盖往返正确性与四元数运算，而不覆盖参考 KAT 合规性。`solutions/ch23-sqisign` 包的 README 说明了完整的合规性差距。

## <a id="signing-with-secret-paths"></a>使用秘密路径签名

ECDSA 和 ML-DSA 都从代数对象（一个离散对数或一个短向量）生成签名。SQIsign 则从一次同源生成签名。

图 23.1 展示了在本章的玩具参数下构成一次 SQIsign 签名的三段游走。密钥生成游走是秘密的。挑战游走由消息哈希导出，因而公开，并终止于挑战曲线 $E_{\mathsf{chal}}$。从 $E_{\mathsf{chal}}$ 到公钥曲线 $E_{\mathsf{pk}}$ 的连接同源就是签名。

![SQIsign 的签名游走。](../figures/ch23-fig1.svg)

*图 23.1. 构成一次 SQIsign 签名的三段游走。从 $E_0$ 到 $E_{\mathsf{pk}}$ 的密钥生成游走是签名者的秘密（紫色虚线）。从 $E_0$ 到 $E_{\mathsf{chal}}$ 的挑战游走由消息与公钥的哈希导出。任何人都可以复现它（蓝色实线）。签名 $\sigma$ 是一次从 $E_{\mathsf{chal}}$ 到 $E_{\mathsf{pk}}$ 的同源（琥珀色实线），也是签名者所传输的内容。本图仅展示本章简化后的玩具流程（$\sigma: E_{\mathsf{chal}} \to E_{\mathsf{pk}}$，仅凭公开数据在 $p = 431$ 处通过 BFS 找到，这使得任何能运行该搜索的人都可以伪造该玩具，因此它仅供教学使用）。真实 SQIsign 具有不同的承诺—挑战—响应几何结构：响应同源从 $E_{\mathsf{com}}$ 运行到 $E_{\mathsf{chl}}$，并在四元数一侧从不会泄漏秘密的分布中抽取。*

该玩具把消息与公钥直接哈希到 $E_{\mathsf{chal}}$，然后通过广度优先搜索找到连接同源 $\sigma: E_{\mathsf{chal}} \to E_{\mathsf{pk}}$。玩具验证者从消息与公钥重新计算 $E_{\mathsf{chal}}$，从 $E_{\mathsf{chal}}$ 出发沿 $\sigma$ 游走，并检查所得曲线是否与 $E_{\mathsf{pk}}$ 具有相同的 $j$-不变量。该玩具演示的是密钥生成—签名—验证的数据流，而非安全性构造。它没有承诺，也没有这样一个响应：签名者能从秘密的四元数一侧数据高效计算它、且其分布正确，而缺少这些数据时计算它被假定为困难。这两项都属于真实协议，接下来的段落将对此加以定义。

真实 SQIsign 是一个三步识别协议的 Fiat-Shamir 变换（De Feo et al., 2020, sec. 3; The SQIsign Team, 2025, sec. 1.2）。签名者的秘密密钥是一个生成某项理想的元素，该理想连接 $\mathcal{O}_0$——下文“四元数代数与 Deuring 对应”一节所定义的标准极大序——与四元数代数 $B_{p,\infty}$ 中的秘密极大序 $\mathcal{O}_{\mathsf{sec}}$。公钥则是经由 Deuring 对应与 $\mathcal{O}_{\mathsf{sec}}$ 相关联的超奇异椭圆曲线 $E_{\mathsf{sec}}$。

签名者首先计算一次指向随机曲线的承诺同源 $\phi_{\mathsf{com}}: E_0 \to E_{\mathsf{com}}$。对公钥、承诺曲线 $E_{\mathsf{com}}$ 和消息进行哈希，得到一项挑战，它定义了从公钥曲线出发的同源 $\phi_{\mathsf{chl}}: E_{\mathsf{sec}} \to E_{\mathsf{chl}}$。响应则是从秘密的四元数一侧数据计算出的同源 $\phi_{\mathsf{rsp}}: E_{\mathsf{com}} \to E_{\mathsf{chl}}$。签名者从承诺中得知 $\mathrm{End}(E_{\mathsf{com}})$，又因为知道 $\mathrm{End}(E_{\mathsf{sec}})$ 而得知 $\mathrm{End}(E_{\mathsf{chl}})$。因此，它能在不泄漏 $\mathcal{O}_{\mathsf{sec}}$ 的情况下把 $E_{\mathsf{com}}$ 连接到 $E_{\mathsf{chl}}$。

签名传输挑战以及对 $\phi_{\mathsf{rsp}}$ 的紧凑描述。验证则检查 $\phi_{\mathsf{rsp}}$ 以正确的次数从 $E_{\mathsf{com}}$ 运行到 $E_{\mathsf{chl}}$，从而闭合承诺—挑战—响应的方框。其中有一个条件在该检查中起着实质作用：$\phi_{\mathsf{chl}}$ 不能是 $\phi_{\mathsf{rsp}}$ 的子同源。若没有这一条件，一个从不知道 $\mathrm{End}(E_{\mathsf{com}})$ 的证明者可以从 $E_{\mathsf{sec}}$ 出发经由随机同源做出承诺，再用该同源的对偶与挑战的复合来作答（The SQIsign Team, 2025, sec. 1.2 and 10.1）。第 33 章将完整展开 sigma 协议与 Fiat-Shamir 机制。

在真实方案中，签名者相对于攻击者的优势就在于这个秘密序。知道 $\mathcal{O}_{\mathsf{sec}}$ 会把搜索从曲线移到四元数一侧，在那里可以高效地找到一个连接理想，并将其翻译回一次同源（The SQIsign Team, 2025, sec. 3.2 and 4.4）。没有这个秘密，寻找连接同源就需要求解超奇异同源路径问题，而该问题被猜想为困难（Delfs &amp; Galbraith, 2016）。

## <a id="finding-a-path-in-the-isogeny-graph"></a>在同源图中寻找路径

先谈计算问题，再谈代数。在 $p = 431$ 时，超奇异图有 37 个顶点（$\mathbb{F}_{431^2}$ 中的 $j$-不变量）。每个顶点至多有三个 2 次邻居和至多四个 3 次邻居。对每个 $\ell$，$\ell$-同源图是连通的，这是 $B_{p,\infty}$ 中强逼近的一个经典推论（Main Theorem 28.5.3 in Voight, 2021）。每张图还是 Ramanujan 图（Remark 41.2.14 in Voight, 2021），因此任意两个 $j$-不变量之间都由长度为 $O(\log p)$ 的 $\ell$-同源链相连（Florit &amp; Smith, 2021, sec. 4.3）。

要找到从 $E_0: y^2 = x^3 + x$ 到目标曲线的一条路径，就枚举当前曲线上小次数同源的核，对每个核应用 Velu 公式，然后运行广度优先搜索。

```python
from collections import deque


p = 431


def fp2_add(x, y, p):
    return ((x[0]+y[0]) % p, (x[1]+y[1]) % p)
def fp2_sub(x, y, p):
    return ((x[0]-y[0]) % p, (x[1]-y[1]) % p)
def fp2_mul(x, y, p):
    return ((x[0]*y[0]-x[1]*y[1]) % p, (x[0]*y[1]+x[1]*y[0]) % p)
def fp2_inv(x, p):
    n = (x[0]*x[0]+x[1]*x[1]) % p
    inv = pow(n, -1, p)
    return ((x[0]*inv) % p, ((-x[1])*inv) % p)
def fp2_sqr(x, p):
    return ((x[0]*x[0]-x[1]*x[1]) % p, (2*x[0]*x[1]) % p)
def fp2_neg(x, p):
    return ((-x[0]) % p, (-x[1]) % p)


# 2-torsion: roots of x^3 + ax + b = 0 in F_{p^2}.
def two_torsion(a, b, p):
    pts = []
    for x_re in range(p):
        x = (x_re, 0)
        x3 = fp2_mul(fp2_sqr(x, p), x, p)
        rhs = fp2_add(fp2_add(x3, fp2_mul(a, x, p), p), b, p)
        if rhs == (0, 0):
            pts.append((x, (0, 0)))
    if len(pts) < 3:
        for x_re in range(p):
            for x_im in range(1, p):
                x = (x_re, x_im)
                x3 = fp2_mul(fp2_sqr(x, p), x, p)
                rhs = fp2_add(fp2_add(x3, fp2_mul(a, x, p), p), b, p)
                if rhs == (0, 0):
                    pts.append((x, (0, 0)))
                    if len(pts) >= 3:
                        break
            if len(pts) >= 3:
                break
    return pts


a0, b0 = (1, 0), (0, 0)
print(len(two_torsion(a0, b0, p)))
# ==> 3
```

本章打印的每个 Python 代码块，在配套仓库中也作为独立文件位于 `chapter-code/ch23/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式和它们运行的环境。

基曲线 $E_0: y^2 = x^3 + x$ 在 $\mathbb{F}_{431^2}$ 中有三个非恒等的 2-挠点，分别位于 $x = 0$、$x = i$ 和 $x = -i$。该三次式分解为 $x(x^2+1)$，且由于 $p \equiv 3 \pmod 4$，$\sqrt{-1}$ 存在于 $\mathbb{F}_{p^2}$ 中。每个点都生成一个不同 2 次同源的核，同样的枚举也适用于游走沿途的每一条曲线，只需代入其自身的系数 $(a, b)$。

完整的 BFS 会生成一条连接任意两个 $j$-不变量的 2 次与 3 次同源链。

## <a id="quaternion-algebras-and-the-deuring-correspondence"></a>四元数代数与 Deuring 对应

### <a id="the-algebra-bpb_pinftybp"></a>代数 $B_{p,\infty}$

对于素数 $p \equiv 3 \pmod 4$，四元数代数 $B_{p,\infty}$ 的一个便利表示是以 $\\{1, i, j, k\\}$ 为基的四维 $\mathbb{Q}$-代数，其乘法规则为

$$
i^2 = -1, \quad j^2 = -p, \quad k = ij = -ji.
$$

利用 $ji = -ij$ 使因子反交换，得到 $k^2 = (ij)(ij) = i(ji)j = -i(ij)j = -i^2 j^2 = -(-1)(-p) = -p$。同样的反交换关系确定了两个不同基单位的其余全部乘积（Voight, 2021）：

| 乘积 | 值 | 乘积 | 值 |
| --- | --- | --- | --- |
| $ij$ | $k$ | $ji$ | $-k$ |
| $ik$ | $-j$ | $ki$ | $j$ |
| $jk$ | $p \cdot i$ | $kj$ | $-p \cdot i$ |

逐行横向阅读即可看出这里非交换性的全部内容：交换两个不同的基单位会翻转一个符号，其余不变。

一般元素为 $\alpha = a + bi + cj + dk$，其中 $a, b, c, d \in \mathbb{Q}$。共轭为 $\overline{\alpha} = a - bi - cj - dk$。约化迹与约化范数为

$$
\mathrm{trd}(\alpha) = \alpha + \overline{\alpha} = 2a, \qquad
\mathrm{nrd}(\alpha) = \alpha \overline{\alpha} = a^2 + b^2 + p c^2 + p d^2.
$$

约化范数是乘性的：$\mathrm{nrd}(\alpha \beta) = \mathrm{nrd}(\alpha)\mathrm{nrd}(\beta)$（Voight, 2021, sec. 3.3）。“在 $p$ 与 $\infty$ 处分歧”这一说法意味着 $B_{p,\infty}$ 不在 $p$-进数 $\mathbb{Q}_p$ 或实数 $\mathbb{R}$ 上分裂。在同构意义下，$B_{p,\infty}$ 是 $\mathbb{Q}$ 上具有此分歧集的唯一四元数代数（Theorem 14.6.1 in Voight, 2021）。

### <a id="maximal-orders"></a>极大序

$B_{p,\infty}$ 中的一个序是一个秩为 4 的 $\mathbb{Z}$-格，同时也是包含 $1$ 的子环。若没有序真包含它，则该序是极大的。每个极大序的约化判别式都为 $p$，与代数的判别式相匹配（Theorem 15.5.5 in Voight, 2021）。

对于 $p \equiv 3 \pmod 4$，标准极大序为

$$
\mathcal{O}_0 = \mathbb{Z} \,+\, \mathbb{Z} i \,+\, \mathbb{Z}\,\frac{i+j}{2} \,+\, \mathbb{Z}\,\frac{1+k}{2}.
$$

这就是 SQIsign 规范所使用的序（The SQIsign Team, 2026, sec. 2.2）。乘法的封闭性依赖于 $p \equiv 3 \pmod 4$。直接展开可得 $\big(\frac{i+j}{2}\big)^2 = -\frac{1+p}{4}$ 以及 $\big(\frac{1+k}{2}\big)^2 = \frac{1-p}{4} + \frac{k}{2} = -\frac{1+p}{4} + \frac{1+k}{2}$，而本章的基坐标检验在 $(1+p)/4 \in \mathbb{Z}$ 时、即当 $4 \mid p+1$ 时确认其属于 $\mathcal{O}_0$。该序之所以极大，是因为它的约化判别式为 $p$，与 Voight 写出的序 $\mathbb{Z}\langle 1, i, (1+j)/2, (i+k)/2 \rangle$ 完全一样，后者通过 $1 + i$ 与此序共轭（Example 15.5.7 and Theorem 15.5.5 in Voight, 2021）。交叉乘积为 $\big(\frac{i+j}{2}\big)\big(\frac{1+k}{2}\big) = \frac{1+p}{4}\, i$ 以及 $\big(\frac{1+k}{2}\big)\big(\frac{i+j}{2}\big) = -\frac{1+p}{4}\, i + \frac{i+j}{2}$。在同一同余条件下，两者都落入 $\mathcal{O}_0$。在 $p = 431$ 时，$(1+p)/4 = 108$。

左 $\mathcal{O}_0$-理想是一个秩为 4 的 $\mathbb{Z}$-格，且对左乘 $\mathcal{O}_0$ 封闭。由 $\alpha \in B_{p,\infty}^\times$ 生成的主左理想为 $\mathcal{O}_0 \alpha$，其约化范数等于 $\mathrm{nrd}(\alpha)$（Voight, 2021, sec. 16.3）。

### <a id="deurings-correspondence"></a>Deuring 对应

第 22 章曾把 Deuring 定理作为预览陈述。此处重述：

> **定理**（Deuring 1941 (Deuring, 1941)）。映射 $E \mapsto \mathrm{End}(E)$ 在 $\overline{\mathbb{F}_p}$ 上按 Galois 共轭等价取定的超奇异 $j$-不变量（即数对 $\\{j, j^p\\}$）与 $B_{p,\infty}$ 中极大序的共轭类之间，诱导出一个双射。

第 22 章预览了这一形式。它遗漏的两件事在此处很重要。第一，这种配对会退化。当 $j \in \mathbb{F}_p$ 时，Frobenius 数对坍缩为单个元素，因此该共轭类对应一条曲线而非两条。这恰好在约化范数为 $p$ 的唯一双边理想为主理想时发生（Lemma 42.4.1 in Voight, 2021）。第二，SQIsign 使用的是依赖于基点的可操作形式。固定 $E_0$，使 $\mathrm{End}(E_0) \cong \mathcal{O}_0$。此时超奇异曲线的同构类对应于 $\mathcal{O}_0$ 的左理想类（Corollary 42.3.7 in Voight, 2021）。左 $\mathcal{O}_0$-理想对应于从 $E_0$ 出发的同源，而理想右序则是目标曲线的自同态环（Proposition 2.1.2 in Leroux, 2022）。

因此，任何超奇异曲线的自同态环都是一个极大序。对于特殊曲线 $E_0: y^2 = x^3 + x$，当 $p \equiv 3 \pmod 4$ 时，四个自同态

$$
\mathrm{id},\quad \iota: (x, y) \mapsto (-x, iy),\quad \pi: (x, y) \mapsto (x^p, y^p),\quad \iota \pi
$$

张成 $\mathrm{End}(E_0)$ 中指数为 4 的子序 $\mathbb{Z}\langle 1, \iota, \pi, \iota\pi \rangle$。这里 $\iota$ 是由 $\mathbb{Z}[i]$ 诱导的 CM 自同态，而 $\pi$ 是 $p$ 次幂 Frobenius。完整的自同态环需要半整数组合 $(\iota+\pi)/2$ 和 $(1+\iota\pi)/2$，它们虽然形式坐标带有分母 2，却作为整映射作用。判断哪些半整数存在的检验就是 2-挠：一个自同态能被 2 整除，当且仅当它消去 $E_0[2] = \\{\infty, (0,0), (i,0), (-i,0)\\}$，因为此时它会经由 $[2]$ 分解。由于 $p \equiv 3 \pmod 4$ 时 $i^p = -i$，$\pi$ 和 $\iota$ 都把 $(i,0)$ 与 $(-i,0)$ 交换，因此 $\iota+\pi$ 和 $1+\iota\pi$ 把每个 2-挠点都送到 $\infty$，而 $(1+\pi)(i,0) = (i,0) + (-i,0) = (0,0)$，所以 $(1+\pi)/2$ 不是此模型的自同态。关系式

$$
\iota^2 = [-1], \qquad \pi^2 = [-p], \qquad \iota \pi = -\pi \iota
$$

在 $\iota \mapsto i$、$\pi \mapsto j$、$\iota \pi \mapsto k$ 下与 $B_{p,\infty}$ 的关系式相匹配（Theorem V.3.1 and Exercise III.3.18c in Silverman, 2009）。

关系式 $\pi^2 = [-p]$ 在自同态层面成立。在迹为零的超奇异曲线上，$p$ 次幂 Frobenius 的特征多项式为 $T^2 + p$，这给出 $\overline{\mathbb{F}_p}$ 上的 $\pi^2 + [p] = 0$（Theorem V.2.3.1 in Silverman, 2009）。下文构建一节在 $p = 431$ 处逐点检验了这一关系。

在同构 $\mathrm{End}(E_0) \otimes \mathbb{Q} \cong B_{p,\infty}$ 下，格 $\mathbb{Z}\langle 1, \iota, (\iota+\pi)/2, (1+\iota\pi)/2 \rangle$ 映射到 $\mathcal{O}_0$。因此，Deuring 对应在 $E_0$ 处的构造性方向是显式的（Voight, 2021, sec. 42.2）。

### <a id="klpt-and-what-round-2-replaced-it-with"></a>KLPT，以及第 2 轮用什么取代了它

KLPT（Kohel, Lauter, Petit, Tignol, 2014 (Kohel et al., 2014)）解决四元数代数中的一个特定问题。给定一个右序为 $\mathcal{O}_2$ 的左 $\mathcal{O}_1$-理想 $I$ 和一个小素数 $\ell$，该算法输出一个等价左理想 $J = I \cdot \beta$，满足 $\mathrm{nrd}(J) = \ell^e$（Theorem 7 in Kohel et al., 2014）。在论文中，指数并不是输入：其最后的强逼近步骤从右奇偶性所允许的最小指数出发，逐步提高，直到出现解（Kohel et al., 2014, sec. 4.4）。KLPT 为某个特殊极大序而构建，并通过一次以更大指数为代价的归约来达到任何其他极大序（Kohel et al., 2014, sec. 4.6），另有一个变体则输出幂光滑的范数（Kohel et al., 2014, sec. 4.7）。在算法化 Deuring 对应下（Leroux, 2022, sec. 2.2），$J$ 对应于曲线 $E_1$ 与 $E_2$ 之间一次次数为 $\ell^e$ 的同源，其中 $\mathrm{End}(E_i) = \mathcal{O}_i$。

KLPT 是一种概率算法：在关于相关二次型所表示素数的分布的标准启发式假设下，其期望运行时间为 $\log p$ 的多项式，它结合了 Cornacchia 式的二平方分解与 $B_{p,\infty}$ 中的强逼近（Kohel et al., 2014）。这两个要素都完全在四元数一侧工作；KLPT 从不接触曲线本身。

第 1 轮 SQIsign 预先固定了指数。其密钥生成以固定的目标范数运行 KLPT（Algorithm 14 in Chavez-Saab et al., 2023），并使用一个变体 SigningKLPT 来签名，从而每个响应理想的范数都是同一规定的 $2^e$（Algorithm 17 in Chavez-Saab et al., 2023）。第 2 轮不再这样签名，规范直接删除了 KLPT 相关内容，而不是对其加以修订。

规定光滑范数正是第 1 轮响应显得别扭的原因：由此产生的分布以一种难以分析的临时方式采样，而且它迫使 $\phi_{\mathsf{rsp}}$ 的次数高到足以主导签名成本。第 2 轮转而从格 $I_{\mathsf{com}} \cap I_{\mathsf{sk}} I_{\mathsf{chl}}$ 中抽取一个有界范数的四元数。这相当于在次数界以下从同源 $E_{\mathsf{com}} \to E_{\mathsf{chl}}$ 中均匀抽取，其结果作为插值数据携带，而不是作为光滑路径。要把该理想翻译成其同源，需要阿贝尔曲面之间的同源，即椭圆曲线的二维类比（The SQIsign Team, 2025, sec. 1.3 and 4.4）。

两个版本都在四元数一侧完成工作，而这正是玩具实现所放弃的。对于 $p = 431$ 的玩具，超奇异图有 37 个顶点，而在图本身上进行广度优先搜索能在 $O(p)$ 时间内求解同一个连接同源问题。

## <a id="building-sqisign-from-scratch"></a>从零构建 SQIsign

### <a id="quaternion-arithmetic"></a>四元数运算

$B_{p,\infty}$ 的元素是有理数的 4 元组。构造只需要整系数四元数；极大序需要半整数，下文用 Python 的 `Fraction` 处理。

```python
from fractions import Fraction


p = 431


def quat(a, b, c, d):
    return (Fraction(a), Fraction(b), Fraction(c), Fraction(d))


def quat_add(x, y):
    return (x[0]+y[0], x[1]+y[1], x[2]+y[2], x[3]+y[3])


def quat_neg(x):
    return (-x[0], -x[1], -x[2], -x[3])


def quat_mul(x, y, p):
    a, b, c, d = x
    e, f, g, h = y
    r0 = a*e - b*f - p*c*g - p*d*h
    r1 = a*f + b*e + p*c*h - p*d*g
    r2 = a*g + c*e - b*h + d*f
    r3 = a*h + d*e + b*g - c*f
    return (r0, r1, r2, r3)


def quat_conj(x):
    return (x[0], -x[1], -x[2], -x[3])


def quat_norm(x, p):
    a, b, c, d = x
    return a*a + b*b + p*c*c + p*d*d


i = quat(0, 1, 0, 0)
j = quat(0, 0, 1, 0)
k = quat(0, 0, 0, 1)


print(quat_mul(i, i, p)[0])
# ==> -1
print(quat_mul(j, j, p)[0])
# ==> -431
print(quat_mul(i, j, p))
# ==> (Fraction(0, 1), Fraction(0, 1), Fraction(0, 1), Fraction(1, 1))
print(quat_mul(j, i, p))
# ==> (Fraction(0, 1), Fraction(0, 1), Fraction(0, 1), Fraction(-1, 1))
print(quat_norm(quat(2, 3, 1, 0), p))
# ==> 444
```

基关系 $i^2 = -1$、$j^2 = -p$、$ij = k$、$ji = -k$ 均由直接求值验证。$\alpha = 2 + 3i + j$ 的范数为 $4 + 9 + 431 = 444$，与公式 $a^2 + b^2 + pc^2 + pd^2$ 一致。

### <a id="the-maximal-order-o0mathcalo_0o0"></a>极大序 $\mathcal{O}_0$

对于 $p \equiv 3 \pmod 4$，基 $\\{1,\, i,\, (i+j)/2,\, (1+k)/2\\}$ 生成 $\mathcal{O}_0$。成员判定可归结为坐标检查：$\alpha = a + bi + cj + dk$ 属于 $\mathcal{O}_0$，当且仅当 $2c$、$2d$、$b-c$ 和 $a-d$ 都是整数。

```python
from fractions import Fraction


def in_O0(x):
    a, b, c, d = x
    u0 = a - d
    u1 = b - c
    u2 = 2 * c
    u3 = 2 * d
    return all(u.denominator == 1 for u in (u0, u1, u2, u3))


# (i + j) / 2 lies in O_0; j/2 alone does not.
half_i_plus_j = (Fraction(0), Fraction(1, 2), Fraction(1, 2), Fraction(0))
half_j = (Fraction(0), Fraction(0), Fraction(1, 2), Fraction(0))
print(in_O0(half_i_plus_j))
# ==> True
print(in_O0(half_j))
# ==> False


# i and j are also in O_0 (j = 2*(i+j)/2 - i).
print(in_O0((Fraction(0), Fraction(1), Fraction(0), Fraction(0))))
# ==> True
print(in_O0((Fraction(0), Fraction(0), Fraction(1), Fraction(0))))
# ==> True
```

格 $\mathcal{O}_0$ 包含指数为 4 的子序 $\mathbb{Z}\langle 1, i, j, k\rangle$。半整数组合 $(i+j)/2$ 和 $(1+k)/2$ 把该子序扩大为极大序。判别式确认了这一指数：$\mathbb{Z}\langle 1, i, j, k\rangle$ 的判别式为 $16p^2$，而 $\mathcal{O}_0$ 的判别式为 $p^2$，且 $\mathrm{disc}(\mathrm{sub}) = [\mathcal{O}_0 : \mathrm{sub}]^2 \cdot \mathrm{disc}(\mathcal{O}_0)$ 给出 $16 = 4^2$（Voight, 2021, sec. 15.5）。

### <a id="the-endomorphisms-of-e0e_0e0"></a>$E_0$ 的自同态

CM 自同态 $\iota$ 利用 $\mathbb{Z}[i]$ 到 $\mathrm{End}(E_0)$ 的嵌入。在 $\mathbb{F}_{p^2} = \mathbb{F}_p[i]/(i^2+1)$ 中，域元素 $i$ 就是数对 $(0, 1)$。该自同态为

$$
\iota(x, y) = (-x, i \cdot y), \qquad \iota(\mathcal{O}) = \mathcal{O}.
$$

关系 $\iota^2 = [-1]$ 逐点成立：$\iota(\iota(x, y)) = \iota(-x, iy) = (x, i \cdot iy) = (x, -y) = -(x, y)$。

```python
p = 431


def fp2_add(x, y, p):
    return ((x[0]+y[0]) % p, (x[1]+y[1]) % p)
def fp2_sub(x, y, p):
    return ((x[0]-y[0]) % p, (x[1]-y[1]) % p)
def fp2_mul(x, y, p):
    return ((x[0]*y[0]-x[1]*y[1]) % p, (x[0]*y[1]+x[1]*y[0]) % p)
def fp2_neg(x, p):
    return ((-x[0]) % p, (-x[1]) % p)
def fp2_pow(x, n, p):
    if n == 0: return (1, 0)
    r = (1, 0)
    base = x
    while n:
        if n & 1: r = fp2_mul(r, base, p)
        base = fp2_mul(base, base, p)
        n >>= 1
    return r


def iota(P, p):
    if P is None: return None
    x, y = P
    return (fp2_neg(x, p), fp2_mul((0, 1), y, p))


def pi_frob(P, p):
    if P is None: return None
    x, y = P
    return (fp2_pow(x, p, p), fp2_pow(y, p, p))


# A point on E_0: y^2 = x^3 + x at p = 431.
G = ((13, 0), (290, 0))


# Verify iota^2 = [-1] on G.
once = iota(G, p)
twice = iota(once, p)
print(twice == (G[0], fp2_neg(G[1], p)))
# ==> True


# Verify that iota and pi anticommute on G: iota(pi(G)) = -pi(iota(G)).
left = iota(pi_frob(G, p), p)
right = pi_frob(iota(G, p), p)
neg_right = (right[0], fp2_neg(right[1], p))
print(left == neg_right)
# ==> True
```

关系 $\pi^2 = [-p]$ 可以在 $\mathbb{F}_{p^2}$-有理点上逐点检验。群 $E_0(\mathbb{F}_{p^2})$ 的阶为 $(p+1)^2 = 432^2$，同构于 $(\mathbb{Z}/(p+1)\mathbb{Z})^2$，因此每个 $\mathbb{F}_{p^2}$-有理点的阶都整除 $p+1$。于是 $\pi^2$ 表现为恒等，因为 $\mathbb{F}_{p^2}$ 中 $x^{p^2} = x$；而 $[-p]$ 表现为乘以 $-p \bmod (p+1) = 1$，同样是恒等。两边在每个 $\mathbb{F}_{p^2}$-有理点上都一致。

> **注——逐点检验无法确立什么**
>
> 在 $\mathbb{F}_{p^2}$-有理点上一致，弱于在 $\mathrm{End}(E_0)$ 中相等，其原因值得一看：两边在那里都坍缩为恒等，所以该检验确认的是一次巧合，而非该关系本身。要把两者区分开，需要阶与 $p+1$ 互素的点，而这些点存在于更高的扩域中。该关系本身来自迹为零的超奇异曲线上 Frobenius 的特征多项式 $T^2 + p$（Theorem V.2.3.1 in Silverman, 2009）。

在映射 $\iota \mapsto i,\; \pi \mapsto j,\; \iota \pi \mapsto k$ 下，$\mathrm{End}(E_0) \otimes \mathbb{Q}$ 内的格 $\mathbb{Z}\langle 1, \iota, (\iota+\pi)/2, (1 + \iota \pi)/2 \rangle$ 对应于 $\mathcal{O}_0$。该构造在任意满足 $p \equiv 3 \pmod 4$ 的素数处都成立。

### <a id="bfs-over-the-isogeny-graph"></a>在同源图上进行 BFS

通过 2 次与 3 次同源进行的广度优先搜索，能在 $j$-不变量之间找到连接路径。在 $p = 431$ 时，超奇异图的直径为 4：任意两个 $j$-不变量之间至多由四次 2 次或 3 次同源相连。

```python
from collections import deque


p = 431


def fp2_add(x, y, p):
    return ((x[0]+y[0]) % p, (x[1]+y[1]) % p)
def fp2_sub(x, y, p):
    return ((x[0]-y[0]) % p, (x[1]-y[1]) % p)
def fp2_mul(x, y, p):
    return ((x[0]*y[0]-x[1]*y[1]) % p, (x[0]*y[1]+x[1]*y[0]) % p)
def fp2_inv(x, p):
    n = (x[0]*x[0]+x[1]*x[1]) % p
    inv = pow(n, -1, p)
    return ((x[0]*inv) % p, ((-x[1])*inv) % p)
def fp2_sqr(x, p):
    return ((x[0]*x[0]-x[1]*x[1]) % p, (2*x[0]*x[1]) % p)
def fp2_neg(x, p):
    return ((-x[0]) % p, (-x[1]) % p)


def j_invariant(a, b, p):
    a3 = fp2_mul(fp2_sqr(a, p), a, p)
    four_a3 = ((4*a3[0]) % p, (4*a3[1]) % p)
    b2 = fp2_sqr(b, p)
    den = fp2_add(four_a3, ((27*b2[0]) % p, (27*b2[1]) % p), p)
    return fp2_mul(((1728*four_a3[0]) % p, (1728*four_a3[1]) % p), fp2_inv(den, p), p)


a0, b0 = (1, 0), (0, 0)
print(j_invariant(a0, b0, p))
# ==> (4, 0)
```

基曲线 $E_0: y^2 = x^3 + x$ 在实部常量分量上满足 $j(E_0) = 1728 \bmod 431 = 4$，虚部为零。完整的 BFS 使用 Velu 公式计算每个候选同源的陪域，然后从新顶点继续搜索。独立实现是 `solutions/` 下 `ch23-sqisign` 包中的 `find_path`。

### <a id="toy-sqisign-keygen"></a>玩具 SQIsign：密钥生成

秘密密钥是一条从 $E_0$ 出发的游走，编码为 (次数, 核索引) 对的列表。该游走由种子确定性地导出，因此玩具是可复现的。

```python
import hashlib


# Stand-in for the standalone package's keygen.
# The chapter shows the structure; the full keygen lives in
# the ch23-sqisign package under solutions/.


SECRET_WALK_LENGTH = 4


def derive_walk(seed, length):
    h = hashlib.sha256(seed).digest()
    while len(h) < length:
        h = h + hashlib.sha256(h).digest()
    walk = []
    for i in range(length):
        byte = h[i]
        degree = 2 if (byte & 0x80) == 0 else 3
        kernel_index = byte & 0x7F
        walk.append((degree, kernel_index))
    return walk


walk = derive_walk(b"alice", SECRET_WALK_LENGTH)
print(walk)
# ==> [(2, 43), (3, 88), (2, 6), (3, 73)]
```

种子 `b"alice"` 的四步游走选择了两个 2 次步和两个 3 次步，核的选择是确定性的。从 $E_0$ 出发沿此游走即可得到公钥曲线。在 $p = 431$ 时，由于图的直径为 4，广度优先搜索到深度 4 就能到达每个超奇异 $j$-不变量。该玩具固定长度的确定性密钥生成游走，是穿过这张图的一条可复现路径，而不是从超奇异集合中的随机采样。真实 SQIsign 把游走选择打包进一个秘密序代表元；玩具则使用显式游走。

每一步都从 $\ell + 1$ 个核中均匀选取一个的随机游走，其行为有所不同。经过 $n$ 步后，每个顶点的概率与其极限之差在 $\sqrt{3}\,(2\sqrt{\ell}/(\ell + 1))^n$ 以内（Theorem 4.9 in Florit &amp; Smith, 2021），因为 $\ell$-同源图是 Ramanujan 图（Remark 41.2.14 in Voight, 2021）且非二部（Florit &amp; Smith, 2021, sec. 4.2）。因此，与 $\log p$ 成正比的步数能使每个概率与极限之差进入 $1/p$ 的任意固定幂以内。该极限并非均匀：在 $p = 431$ 时，它给每个一般顶点 $6/215$，$j = 1728$ 得到 $3/215$，$j = 0$ 得到 $2/215$，而不是各 $1/37$（Chapter 22）（Theorem 4.9 in Florit &amp; Smith, 2021）。

### <a id="toy-sqisign-sign"></a>玩具 SQIsign：签名

签名从消息与公钥导出一条确定性游走，从 $E_0$ 出发沿其游走以得到挑战曲线 $E_{\mathsf{chal}}$，然后运行 BFS 寻找从 $E_{\mathsf{chal}}$ 到公钥曲线的连接同源。签名就是由此得到的路径。

```python
# Pedagogical sketch of the signing routine.
# The runnable sign lives in the ch23-sqisign package under solutions/
# and is exercised by tests/ch23/test_sqisign_roundtrip.py.


import hashlib


CHALLENGE_WALK_LENGTH = 3


def hash_to_walk(message, pk_a, pk_b, length):
    h = hashlib.sha256()
    h.update(message)
    for fp2 in (pk_a, pk_b):
        h.update(fp2[0].to_bytes(2, "big"))
        h.update(fp2[1].to_bytes(2, "big"))
    digest = h.digest()
    while len(digest) < length:
        digest = digest + hashlib.sha256(digest).digest()
    out = []
    for i in range(length):
        byte = digest[i]
        degree = 2 if (byte & 0x80) == 0 else 3
        out.append((degree, byte & 0x7F))
    return out


# Use the actual public-key coefficients (a, b) for the alice keypair
# computed by sqisign.keygen(b"alice"): a = (137, 0), b = (0, 375).
# The j-invariant of this curve is (143, 0).
walk = hash_to_walk(b"hello", (137, 0), (0, 375), CHALLENGE_WALK_LENGTH)
print(walk)
# ==> [(3, 60), (2, 60), (3, 30)]
```

挑战导出对消息与公钥系数使用 SHA-256。每个输出字节选择一个同源步。挑战游走具有固定长度，以便验证者确定性地复现 $E_{\mathsf{chal}}$。随后的连接同源才是依赖于秘密的部分。真实 SQIsign 从一种经过选择的分布中抽取它，使其形式不会泄漏秘密序。玩具仅凭公开数据使用 BFS，因此任何能复现该搜索的人都能在不持有秘密的情况下生成有效签名。这属于不可伪造性的失效，而不是说明秘密游走本身被恢复。

### <a id="toy-sqisign-verify"></a>玩具 SQIsign：验证

验证者从消息与公钥重新计算 $E_{\mathsf{chal}}$，从 $E_{\mathsf{chal}}$ 出发沿签名路径游走，并将结果与公钥进行核对。

```python
# Verification structure: walk the signature from the challenge curve,
# compare j-invariants. The runnable verify is in
# the ch23-sqisign package under solutions/.


p = 431


def check_match(j_walked, j_pk, p):
    return j_walked[0] % p == j_pk[0] % p and j_walked[1] % p == j_pk[1] % p


# After walking, suppose the path lands at j = (143, 0).
j_walked = (143, 0)
j_pk = (143, 0)
print(check_match(j_walked, j_pk, p))
# ==> True


# A path that lands elsewhere is rejected.
print(check_match((19, 0), j_pk, p))
# ==> False
```

该检查有意保持简单：签名有效，当且仅当其游走落在一条与公钥同构的曲线上。

### <a id="round-trip-demonstration"></a>往返演示

完整的密钥生成—签名—验证循环会用到每一层：确定性密钥导出、哈希到挑战、BFS 连接同源、签名验证。

```python
# Run the standalone toy. Imports use the package layout, but the
# inline blocks above re-derive every helper from standard library
# primitives so each block is self-contained.


import sys, pathlib
PKG = pathlib.Path("solutions/ch23-sqisign/src").resolve()
sys.path.insert(0, str(PKG))


from sqisign.sqisign import keygen, sign, verify


sk = keygen(b"alice")
print(sk.pk.j())
# ==> (143, 0)


sig = sign(b"the quick brown fox", sk)
print(verify(b"the quick brown fox", sig, sk.pk))
# ==> True
print(verify(b"different message", sig, sk.pk))
# ==> False
```

签名是 (次数, 核生成元) 对的列表。在 $p = 431$ 时，路径至多 4 步，即超奇异图的直径。在密码学素数下，真实签名把响应同源编码为紧凑的插值数据：几次挠点在该同源下的像，随一条辅助曲线一起以基变换矩阵的形式携带，而不是作为显式路径。在 NIST 1 级安全水平下，所有这些仅占 200 字节（Table 1 and Chapter 6 in The SQIsign Team, 2026）。

### <a id="simplifications-restated"></a>再次说明各项简化

该玩具在三个地方偏离真实 SQIsign，每一处都在上文出现的位置作出了标注。

第一，超奇异图上的 BFS 取代了方案在四元数一侧的理想搜索。BFS 运行时间为 $O(p)$，对于密码学素数不可行。真实搜索在启发式假设下以 $\log p$ 的多项式期望时间运行，并且在把所选理想翻译回来之前从不接触曲线（The SQIsign Team, 2025, sec. 3.2 and 4.4）。

第二，签名是显式核生成元的列表。真实的第 2 轮 SQIsign 则用紧凑的插值数据（点像编码为基变换矩阵）表示响应同源，其次数是有界的而非规定的，且不必光滑（The SQIsign Team, 2025, sec. 1.3 and 10.2）。

第三，该玩具没有零知识结构。SQIsign 由 sigma 协议经 Fiat-Shamir 非交互化而构建（第 33 章形式化），并且签名过程不得通过响应同源泄漏秘密序（The SQIsign Team, 2025, sec. 10.1）。

## <a id="hardness-assumptions-and-known-attacks"></a>困难假设与已知攻击

SQIsign 的安全性基于计算超奇异曲线自同态环（的一个提示增强变体）被假定的困难性，以及签名协议的零知识与 Fiat-Shamir 分析（The SQIsign Team, 2025, sec. 10.1）。

### <a id="the-endomorphism-ring-problem"></a>自同态环问题

**EndRing**：给定 $\mathbb{F}_{p^2}$ 上的一条超奇异椭圆曲线 $E$，计算（$\mathrm{End}(E)$ 的一组 $\mathbb{Z}$-基）。在概率多项式时间归约下、且无需任何未证明的假设，它等价于 OneEnd 问题，即恢复任意一个非标量自同态（Theorem 1.1 in Page &amp; Wesolowski, 2024）。SQIsign 的可靠性依赖于 OneEnd 而非直接依赖于该环（Lemma 8.1.2 in The SQIsign Team, 2026, sec. 8.1）。

在 2026 年 7 月之前，针对“寻找两条给定曲线之间的同源”这一相关问题的经典最优算法耗时为 $p^{1/2} (\log p)^{O(1)}$（Wesolowski, 2026, sec. 1）。在超奇异同源图上做中间相遇能在该时间内找到一条路径，但需要同样大的存储；而 Delfs 与 Galbraith 的启发式算法所需内存很少，且通常返回一个并非 $\ell$-同源路径的同源（Delfs &amp; Galbraith, 2016）。2026 年 7 月，Wesolowski 给出了一个在 $p^{1/3+o(1)}$ 时间与内存内运行的启发式算法，它相对于 $\log p$ 仍是指数的；第 3 轮 SQIsign 规范将其安全估计建立在该算法之上，通过其指数级内存所迫使的时间—内存权衡 $t^2 w = \widetilde{O}(p)$ 来定价，并相应提高了每个参数集（The SQIsign Team, 2026, sec. 8.2; Wesolowski, 2026）。目前尚不知任何次指数经典算法。

在量子方面，Biasse、Jao 和 Sankar 通过对定义在 $\mathbb{F}_p$ 上的曲线进行短同源游走上的 Grover 搜索，再用该曲线 $\mathbb{F}_p$-自同态环中的类群计算（在广义 Riemann 假设下是次指数的），达到 $\widetilde{O}(p^{1/4})$：相对于经典中间相遇界是一个二次加速（Biasse et al., 2014）。目前尚不知任何多项式时间量子算法。

Wesolowski 证明，超奇异 $\ell$-同源路径问题（给定 $E_1, E_2$ 和固定的小素数 $\ell$，在 $\ell$-同源图中寻找从 $E_1$ 到 $E_2$ 的路径）与 EndRing 在 $\mathbb{F}_{p^2}$ 上超奇异曲线的期望多项式时间归约下等价，前提是广义 Riemann 假设成立（Wesolowski, 2022）。SQIsign 的困难性就建立在这一等价之上，并将其推广到以高效表示形式出现的任意次数同源。该表示的大小关于次数与域大小的对数均为多项式，且存在多项式时间算法可由它求值该同源（Definition 1 in Herlédan Le Merdy &amp; Wesolowski, 2025, sec. 2.4）。一个能找到连接同源的伪造者就能计算自同态环，这一方向自 2024 年起已无条件成立（Theorem 8.6 in Page &amp; Wesolowski, 2024）。反方向在 2025 年之前需要广义 Riemann 假设（Proposition 8.5 in Page &amp; Wesolowski, 2024），到 2025 年则不再需要（Theorem 1 in Herlédan Le Merdy &amp; Wesolowski, 2025）。

### <a id="why-castryck-decru-does-not-apply"></a>为什么 Castryck-Decru 攻击不适用

2022 年针对 SIDH 的攻击利用一方公开的挠点像，通过 Kani 定理重建该方的秘密核（第 22 章）。Castryck-Decru 论文针对自同态环已知的起始曲线给出了一个启发式多项式时间攻击（Castryck &amp; Decru, 2023）。Robert 随后仅凭挠点像和分解后的光滑次数，就在多项式时间内去掉了该条件与启发式（Robert, 2022）。

第 2 轮 SQIsign 确实公开挠点像，但只是公开响应同源 $\phi_{\mathsf{rsp}}$ 的像，以便验证者可以对其求值（The SQIsign Team, 2025, sec. 1.3）。它从不公开秘密同源在挠基上的作用。公钥是曲线 $E_{\mathsf{sec}}$ 外加一个单字节提示，该提示可加速重建任何本就能独立计算的挠基，且完全不包含点像（The SQIsign Team, 2025, sec. 4.3 and 4.6）。SIDH 的攻破需要秘密同源下挠基的像。既然没有与秘密相关联的此类数据，Frey-Kani 粘合构造就没有输入。

SQIsign 规范在问题层面得出了相同结论。作为 SQIsign 基础的自同态环问题不受 SIDH 攻击影响：SIDH 依赖的是基本同源问题中一个更简单的变体（The SQIsign Team, 2025, sec. 1.1 footnote 2）。

### <a id="response-leakage-and-zero-knowledge"></a>响应泄漏与零知识

签名携带响应同源 $\phi_{\mathsf{rsp}}: E_{\mathsf{com}} \to E_{\mathsf{chl}}$，而签名者从秘密一侧的数据计算它，因此问题在于其分布是否会泄漏 $\mathcal{O}_{\mathsf{sec}}$。2020 年的原始 SQIsign 论文分两步作答，以下按其 ePrint 完整版的小节编号叙述。其第 7.2 节命题 10 精确刻画了 SigningKLPT 的输出集合。其第 7.3 节随后陈述假设 2，即相应的理想类在统计上接近均匀，以及问题 2，即一个计算假设，在该假设下响应与同次数的均匀同源不可区分。第二个假设正是第 2 轮修订着手移除的临时步骤（De Feo et al., 2020, sec. 7.2 and 7.3; The SQIsign Team, 2025, sec. 1.3）。

第 2 轮以不同方式回答该问题。响应是在次数界以下从同源 $E_{\mathsf{com}} \to E_{\mathsf{chl}}$ 中的均匀抽取，而证明在一个带提示的 Fiat-Shamir 框架中进行，其中模拟器被交给额外的同源作为提示（The SQIsign Team, 2025, sec. 10.1）。

该框架只是转移了假设，而非消除它。零知识现在依赖于区分两个提示分布的困难性：一个均匀采样远端曲线，另一个则把它采样为某个有界次数同源的陪域。在给定相同陪域的条件下两者完全相同，因此攻击必须转而区分陪域分布。高于 $p^2$ 的次数界会使它们在统计上接近，而第 2 轮的界是 $O(\sqrt{p})$，所以规范只声称计算不可区分性（The SQIsign Team, 2025, sec. 10.2.4）。不可伪造性随后归约为在给定这些提示的情况下找到一个非标量自同态，而在均匀提示分布下，该问题具有从最坏情况到平均情况的自归约（The SQIsign Team, 2025, sec. 10.1）。密钥恢复与自同态环问题本身一样困难，而针对提示变体的已知最优攻击会丢弃提示，其代价与求解普通问题相当（The SQIsign Team, 2025, sec. 10.2.2 and 10.2.3）。

第 3 轮规范使用同一框架，并假定两个提示分布计算不可区分，而非证明它（The SQIsign Team, 2026, sec. 8.1）。这些模拟器一侧的提示与加速重建挠基的基提示无关（The SQIsign Team, 2026, sec. 8.1）。

### <a id="adaptive-attacks-on-the-interactive-variant"></a>针对交互式变体的自适应攻击

在识别协议的交互式运行中，验证者选择每一项挑战，因此不诚实的验证者可以在多次运行中自适应地选择它们。Galbraith、Petit、Shani 和 Ti 的自适应攻击属于另一种设定，即静态密钥的 SIDH 加密与密钥交换（Galbraith et al., 2016）。在该设定中，不诚实方发送经过改动的辅助挠点，并从一个返回共享秘密或确认其猜测的预言机中恢复静态密钥（Galbraith et al., 2016, sec. 3）。它并未表明 SQIsign 的识别协议不安全。

SQIsign sigma 协议的可靠性与零知识性质在（The SQIsign Team, 2025, sec. 10.1）中分析。Fiat-Shamir 变换封闭了交互式协议中选择挑战的接口：挑战由公钥、承诺曲线和消息的哈希确定性导出，因此攻击者无法自适应地选择协议挑战。签名层面的安全性随后建立在随机预言机模型下的 Fiat-Shamir 分析，以及底层 sigma 协议的可靠性与零知识之上（The SQIsign Team, 2025, sec. 10.1）。选择消息安全性是另一个模型。此处的要点仅在于，交互式的选择挑战面被消除了。

## <a id="tradeoffs-sqisign-ml-dsa-and-slh-dsa"></a>权衡：SQIsign、ML-DSA 与 SLH-DSA

SQIsign 用签名速度和假设成熟度换取尺寸优势。自同态环问题在其自同态环形式上可追溯到 Kohel 1996，在四元数序形式上可追溯到 Cervino 2004（Cerviño, 2004; Kohel, 1996）。第 2 轮 SQIsign 在该问题的提示增强变体下证明了 EUF-CMA 安全性，即第 6 章中的游戏。第 2 轮修订还移除了第 1 轮零知识论证所需的临时假设（The SQIsign Team, 2025, sec. 1.1 and 1.3）。

第 3 轮 SQIsign 规范于 2026 年 9 月 1 日发布 3.0 版，在 NIST 1 级安全水平下具有 83 字节公钥和 200 字节签名（Table 1 in The SQIsign Team, 2026）。2025 年 7 月的第 2 轮规范为 65 和 148 字节（Table 1 in The SQIsign Team, 2025），第 1 轮提交版本列出的是 64 和 177（Table 1 in Chavez-Saab et al., 2023）。相较于第 2 轮的增长主要来自更大的素数，以应对 2026 年 7 月提出的 $p^{1/3+o(1)}$ 算法，部分来自响应同源的新分布，后者为签名增加了 16 字节（The SQIsign Team, 2026, sec. 1.4 and 5.2）。

下面的比较使用低端参数集：SQIsign 1 级针对 NIST 安全类别 1，SLH-DSA-128s 属于类别 1，而 ML-DSA-44 属于类别 2，因此这是实际尺寸比较，而非严格同类别比较。ML-DSA-44 是最小的 ML-DSA 参数集，SLH-DSA-128s 是签名最小的 SLH-DSA 参数集。SQIsign 合计 283 字节，比 3,732 B 的 ML-DSA-44 小约 $13\times$，比 7,888 B 的 SLH-DSA-128s 小 $28\times$。两项比较都是公钥加签名，而非仅签名。尺寸数据来自 FIPS 规范与第 3 轮 SQIsign 规范，计时各行的来源在表下方注明。

| 属性 | SQIsign（1 级） | ML-DSA-44 | SLH-DSA-128s |
| --- | --- | --- | --- |
| 公钥 | 83 B | 1,312 B | 32 B |
| 签名 | 200 B | 2,420 B | 7,856 B |
| 公钥 + 签名 | 283 B | 3,732 B | 7,888 B |
| NIST 类别 | 1 | 2 | 1 |
| 困难问题 | 超奇异 EndRing | Module-LWE + Module-SIS | 哈希函数假设 |
| NIST 状态 | 附加签名，第 3 轮 | FIPS 204 | FIPS 205 |
| 签名时间 | ~28 ms | ~0.1 ms | ~208 ms |
| 验证时间 | ~3.6 ms | ~0.05 ms | ~0.3 ms |

来源：SQIsign 尺寸来自第 3 轮规范（Table 1 in The SQIsign Team, 2026）；ML-DSA 类别与尺寸来自（Tables 1 and 2 in National Institute of Standards and Technology, 2024a）；SLH-DSA 尺寸与类别来自（Table 2 in National Institute of Standards and Technology, 2024b）；NIST 轮次状态来自（National Institute of Standards and Technology, 2026）。三列计时来自三台不同的机器，因此应将其视为数量级比较，而非基准测试。SQIsign 是运行在 Intel Core i7-13700K、标称时钟 3.4 GHz 上的优化 64 位 Intel 实现，签名需 93.9M 周期，验证需 12.1M 周期（Table 2 in The SQIsign Team, 2026）。第 2 轮的代码验证需 5.1M 周期（Table 2 in The SQIsign Team, 2025），而第 3 轮的参数增大对验证的代价最大（The SQIsign Team, 2026, sec. 1.4）。

SLH-DSA-128s 各单元格所载的是其前身的测量值。它是第 3 轮 SPHINCS+-SHA-256-128s-simple 实例，使用 AVX2 代码，运行在 3.1 GHz Intel Xeon E3-1220 的单核上，签名需 645M 周期，验证需 0.86M 周期（Aumasson et al., 2020）。FIPS 205 将该实例的参数作为 SLH-DSA-SHA2-128s 收录，但并未收录其算法。FIPS 205 附录 A 所列的改动包括两种新的地址类型、把 `PK.seed` 加入为 PRF 的输入，以及改变从消息摘要中提取 FORS 索引的方法，其中没有一项局限于更高类别（Appendix A in National Institute of Standards and Technology, 2024b）。该数字也完全没有说明 SHAKE 实例化的情况。

ML-DSA-44 各单元格所载的同样是其前身的测量值。它是针对 NIST 类别 2 的第 3 轮 Dilithium 参数集，使用 AVX2 代码，运行在 Skylake CPU 上，签名周期中位数为 259,172，验证为 118,412（Table 1 in Bai et al., 2021）。规范的计时机器是一台基础时钟 2.6 GHz 的 Intel Core i7-6600U 笔记本，各单元格按该时钟换算周期数（Section 5.8 in Bai et al., 2021）。如（Table 2 in Bai et al., 2021）与（Table 1 in National Institute of Standards and Technology, 2024a）所示，这些参数与 ML-DSA-44 相同。FIPS 204 仍改变了围绕它们的算法：它默认对签名随机性进行对冲，加长公钥哈希并加入域分离（Appendix D in National Institute of Standards and Technology, 2024a）。因此该数字并不是最终算法的测量值。FIPS 204 未规定计时，而本书在其他地方引用的基准测试套件 SUPERCOP 20260831 仅以第 3 轮名称 dilithium2 列出该方案（Bernstein &amp; Lange, 2026）。

283 字节的合计尺寸降低了那些随每条消息内联携带签名的协议中的每签名带宽，例如 TLS 证书链和 DNSSEC 响应。以每个签名约 28 ms 计，单个 CPU 核心每秒约产生三十五个签名，这限定了实时签名的吞吐量。SLH-DSA 具有最保守的假设（哈希函数安全性），但其签名近乎大 40 倍。

SQIsign 并非表中签名最慢的方案。SLH-DSA-128s 一列背后的 SPHINCS+ 实例每个签名约耗 208 ms，约为 SQIsign 28 ms 的七倍，因为签名要在每个超树层以及每棵 FORS 树上重建默克尔子树，以提取其认证路径（Aumasson et al., 2020）。小签名参数集为此付出的代价最大。验证则相反：其验证约需 0.3 ms，而 SQIsign 为 3.6 ms，因此两种方案在相反的两端较慢。

### <a id="applications-governance-keys"></a>应用：治理密钥

第一层区块链上的治理密钥以数周到数年的量级轮换，以数天到数月的量级签名。k-of-n 授权下的资金多签也具有同样的慢路径特征。共识密钥则不然：验证者按槽位或按轮次周期签名（第 36 章）。治理公钥每位签名者仅获取一次，并由每个全节点缓存，因此其字节成本会在多次验证中分摊。签名字节成本仍按每次已签署的治理操作支付。上文权衡表中的尺寸数字显示，SQIsign-I 在 NIST 1 级安全水平下合计占用 283 字节。

第 3 轮 SQIsign 优化的 64 位 Intel 实现约 28 ms 的签名时间（The SQIsign Team, 2026）远慢于钱包所依赖的微秒级 ECDSA 与 Schnorr 签名。这使得 SQIsign 对高吞吐的逐交易签名缺乏吸引力，尽管它并未在类别上排除这种用途。治理密钥可从容容忍数十毫秒的签名延迟；高吞吐的逐交易路径则不能。第 41 章讨论治理面（资金提案、硬分叉协调），在该场景中此延迟可以接受。第 39 章讨论共识与质押签名面，它们并非慢路径面。

第 24 章以第二至第四部分都未曾从零构建的唯一一族来结束本部分，并在上表基础上增加两个多变量列。该比较并不能原样成立。UOV-Is 签名仅需 96 字节，而 SQIsign 需 200 字节，因此 SQIsign 所保持的正是最小的*合计*公钥加签名：UOV 以 412 kB 的公钥来换取更短的签名，这约为 SQIsign 83 字节的五千倍。上文关于缓存密钥的论证正是区分两者的关键维度。

## <a id="exercises"></a>练习

**练习 1.** 在 $B_{431,\infty}$ 中手工计算乘积 $(2 + 3i + j) \cdot (1 - i + k)$ 与 $(1 - i + k) \cdot (2 + 3i + j)$。验证两个乘积具有相同的标量系数（迹分量必须相同），但在 $i$、$j$ 和 $k$ 分量上不同，从而确认非交换性。使用本章的 `quat_mul` 函数复现这两个乘积。

**练习 2.** 判断下列各元素中哪些属于 $p = 431$ 处的标准极大序 $\mathcal{O}_0$：

(a) $(2 + j)/3$，(b) $(1 + i + j + k)/2$，(c) $i + (1 + k)/2$，(d) $j/2$。

对每一个，要么给出其在 $\mathcal{O}_0$ 基下的整数坐标，要么解释它为何不满足成员条件。

**练习 3.** 在 $p = 83$（同样 $\equiv 3 \pmod 4$）时，超奇异图有 8 个 $j$-不变量。改造 BFS 代码以枚举该图：从 $\mathbb{F}_{83^2}$ 上的 $E_0: y^2 = x^3 + x$ 出发，遍历所有 2 次与 3 次边，并列出每个可达的 $j$-不变量。确认计数。

**练习 4.** 修改 `solutions/` 下的 `ch23-sqisign` 包，使签名导出一条长度为 5 而非 3 的挑战游走。签名与验证读取同一游走长度：`sign(message, sk)` 返回在该长度下导出的 `Signature`，而 `verify(message, signature, pk)` 在同一长度下重新计算挑战游走并返回布尔值。只有当两者读取同一长度时，往返才成立。重新运行测试 `test_sqisign_roundtrip.py`。报告签名长度是否改变，以及验证是否仍然成功。

**练习 5.** SQIsign 的 83 字节公钥比 ML-DSA-44 的 1,312 字节公钥小约 $16\times$。用两句话解释公钥在两种方案中分别代表什么，以及为什么基于同源的公钥可以比基于格的公钥小这么多。引用（The SQIsign Team, 2026）与（Table 2 in National Institute of Standards and Technology, 2024a）中的参数集，并指出 ML-DSA-44 属于 NIST 类别 2，而 SQIsign 1 级针对类别 1，因此该比较跨越了不同安全类别。

这些练习的完整解答与编辑说明见[附录 D，第 23 章](../appendix-d-solutions/ch23)。另有一条用于重建而非阅读的独立轨道：`exercises/ch23-sqisign` 包把本章讲授的每个函数都替换为存根。运行 `PQC_IMPL=exercises pytest tests/ch23`，即可让你的版本对照那套证明参考实现正确的测试套件接受评分。

## <a id="references"></a>参考文献

- <a id="bib-bernsteinhulsingkolbletal2019"></a>Aumasson, J.-P., Bernstein, D. J., Beullens, W., Dobraunig, C., Eichlseder, M., Fluhrer, S., Gazdag, S.-L., Hülsing, A., Kampanakis, P., Kölbl, S., Lange, T., Lauridsen, M. M., Mendel, F., Niederhagen, R., Rechberger, C., Rijneveld, J., Schwabe, P., &amp; Westerbaan, B. (2020). *SPHINCS+: Submission to the NIST Post-Quantum Cryptography Standardization Process*. NIST PQC Round 3 submission; SPHINCS+ specification v3, 1 October 2020. [https://sphincs.org/data/sphincs+-round3-specification.pdf](https://sphincs.org/data/sphincs+-round3-specification.pdf)
- <a id="bib-dilithiumround3spec"></a>Bai, S., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2021). *CRYSTALS-Dilithium Algorithm Specifications and Supporting Documentation (Version 3.1)*. NIST Post-Quantum Cryptography Project, Round 3 submission package. [https://pq-crystals.org/dilithium/data/dilithium-specification-round3-20210208.pdf](https://pq-crystals.org/dilithium/data/dilithium-specification-round3-20210208.pdf)
- <a id="bib-supercop_amd64hertz_2026"></a>Bernstein, D. J., &amp; Lange, T. (2026). *eBACS: ECRYPT Benchmarking of Cryptographic Systems, SUPERCOP results for amd64-hertz (AMD Ryzen 7 7700, Zen 4)*. eBACS amd64-hertz results, sign, kem and dh pages; supercop-20260831, read 14 September 2026. [https://bench.cr.yp.to/results-sign/amd64-hertz.html](https://bench.cr.yp.to/results-sign/amd64-hertz.html)
- <a id="bib-biassejaosankar2014"></a>Biasse, J.-F., Jao, D., &amp; Sankar, A. (2014). A quantum algorithm for computing isogenies between supersingular elliptic curves. *Progress in Cryptology – INDOCRYPT 2014*, *8885*, 428–442. [https://doi.org/10.1007/978-3-319-13039-2\_25](https://doi.org/10.1007/978-3-319-13039-2_25)
- <a id="bib-castryckdecru2023"></a>Castryck, W., &amp; Decru, T. (2023). An efficient key recovery attack on SIDH. *Advances in Cryptology – EUROCRYPT 2023, Part V*, *14008*, 423–447. [https://doi.org/10.1007/978-3-031-30589-4\_15](https://doi.org/10.1007/978-3-031-30589-4_15)
- <a id="bib-cervino2004"></a>Cerviño, J. M. (2004). Supersingular elliptic curves and maximal quaternionic orders. In Y. Tschinkel (Ed.), *Mathematisches Institut, Georg-August-Universität Göttingen: Seminars Summer Term 2004* (pp. 53–60). Universitätsdrucke Göttingen. [https://doi.org/10.17875/gup2004-46](https://doi.org/10.17875/gup2004-46)
- <a id="bib-sqisignnist"></a>Chavez-Saab, J., Corte-Real Santos, M., De Feo, L., Komada Eriksen, J., Hess, B., Kohel, D., Leroux, A., Longa, P., Meyer, M., Panny, L., Patranabis, S., Petit, C., Rodríguez Henríquez, F., Schaeffler, S., &amp; Wesolowski, B. (2023). *SQIsign: Algorithm Specifications and Supporting Documentation (Version 1.0)*. NIST Post-Quantum Cryptography Additional Signatures, Round 1 submission. [https://sqisign.org/spec/sqisign-20230601.pdf](https://sqisign.org/spec/sqisign-20230601.pdf)
- <a id="bib-sqisignspec"></a>De Feo, L., Kohel, D., Leroux, A., Petit, C., &amp; Wesolowski, B. (2020). SQIsign: Compact Post-Quantum Signatures from Quaternions and Isogenies. *Advances in Cryptology – ASIACRYPT 2020, Part I*, *12491*, 64–93. [https://doi.org/10.1007/978-3-030-64837-4\_3](https://doi.org/10.1007/978-3-030-64837-4_3)
- <a id="bib-delfsgalbraith2016"></a>Delfs, C., &amp; Galbraith, S. D. (2016). Computing isogenies between supersingular elliptic curves over 𝔽<sub>p</sub>. *Designs, Codes and Cryptography*, *78*(2), 425–440. [https://doi.org/10.1007/s10623-014-0010-1](https://doi.org/10.1007/s10623-014-0010-1)
- <a id="bib-deuring1941"></a>Deuring, M. (1941). Die Typen der Multiplikatorenringe elliptischer Funk\\-tion\\-enkörper. *Abhandlungen Aus Dem Mathematischen Seminar Der Universität Hamburg*, *14*, 197–272. [https://doi.org/10.1007/BF02940746](https://doi.org/10.1007/BF02940746)
- <a id="bib-floritsmith2021"></a>Florit, E., &amp; Smith, B. (2021). *Automorphisms and isogeny graphs of abelian varieties, with applications to the superspecial Richelot isogeny graph*. arXiv 2101.00919v3. [https://arxiv.org/abs/2101.00919v3](https://arxiv.org/abs/2101.00919v3)
- <a id="bib-gpst2016"></a>Galbraith, S. D., Petit, C., Shani, B., &amp; Ti, Y. B. (2016). On the Security of Supersingular Isogeny Cryptosystems. *Advances in Cryptology – ASIACRYPT 2016, Part I*, *10031*, 63–91. [https://doi.org/10.1007/978-3-662-53887-6\_3](https://doi.org/10.1007/978-3-662-53887-6_3)
- <a id="bib-herledanlemerdywesolowski2025"></a>Herlédan Le Merdy, A., &amp; Wesolowski, B. (2025). *Unconditional foundations for supersingular isogeny-based cryptography*. Cryptology ePrint Archive, Paper 2025/271. [https://eprint.iacr.org/2025/271](https://eprint.iacr.org/2025/271)
- <a id="bib-kohel1996"></a>Kohel, D. (1996). *Endomorphism rings of elliptic curves over finite fields* &#91;Phdthesis, University of California, Berkeley&#93;. [https://math.berkeley.edu/publications/endomorphism-rings-elliptic-curves-over-finite-fields](https://math.berkeley.edu/publications/endomorphism-rings-elliptic-curves-over-finite-fields)
- <a id="bib-klpt2014"></a>Kohel, D., Lauter, K., Petit, C., &amp; Tignol, J.-P. (2014). On the quaternion ℓ-isogeny path problem. *LMS Journal of Computation and Mathematics*, *17*(A), 418–432. [https://doi.org/10.1112/S1461157014000151](https://doi.org/10.1112/S1461157014000151)
- <a id="bib-leroux2022"></a>Leroux, A. (2022). *Quaternion Algebras and Isogeny-Based Cryptography* &#91;Phdthesis, École Polytechnique&#93;. [https://www.lix.polytechnique.fr/page/index.php?path=manuscrit\_these.pdf&amp;username=aleroux](https://www.lix.polytechnique.fr/page/index.php?path=manuscrit_these.pdf&username=aleroux)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-nist_ir_8610"></a>National Institute of Standards and Technology. (2026). *Status Report on the Second Round of the Additional Digital Signature Schemes for the NIST Post-Quantum Cryptography Standardization Process* (Internal Report NIST IR 8610). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8610](https://doi.org/10.6028/NIST.IR.8610)
- <a id="bib-pagewesolowski2024"></a>Page, A., &amp; Wesolowski, B. (2024). The Supersingular Endomorphism Ring and One Endomorphism Problems are Equivalent. In M. Joye &amp; G. Leander (Eds.), *Advances in Cryptology – EUROCRYPT 2024, Part VI* (Vol. 14656, pp. 388–417). Springer, Cham. [https://doi.org/10.1007/978-3-031-58751-1\_14](https://doi.org/10.1007/978-3-031-58751-1_14)
- <a id="bib-robert2022"></a>Robert, D. (2022). *Breaking SIDH in polynomial time*. Cryptology ePrint Archive, Paper 2022/1038. [https://eprint.iacr.org/2022/1038](https://eprint.iacr.org/2022/1038)
- <a id="bib-silverman2009"></a>Silverman, J. H. (2009). *The Arithmetic of Elliptic Curves* (2nd ed., Vol. 106). Springer. [https://doi.org/10.1007/978-0-387-09494-6](https://doi.org/10.1007/978-0-387-09494-6)
- <a id="bib-sqisignr2"></a>The SQIsign Team. (2025). *SQIsign: Algorithm Specifications and Supporting Documentation (Version 2.0.1)*. NIST Post-Quantum Cryptography Additional Signatures, Round 2 submission. [https://sqisign.org/spec/sqisign-20250707.pdf](https://sqisign.org/spec/sqisign-20250707.pdf)
- <a id="bib-sqisignr3"></a>The SQIsign Team. (2026). *SQIsign: Algorithm Specifications and Supporting Documentation (Version 3.0)*. NIST Post-Quantum Cryptography Additional Signatures, Round 3 submission. [https://sqisign.org/spec/sqisign-20260901.pdf](https://sqisign.org/spec/sqisign-20260901.pdf)
- <a id="bib-voight2021"></a>Voight, J. (2021). *Quaternion Algebras* (Vol. 288). Springer. [https://doi.org/10.1007/978-3-030-56694-4](https://doi.org/10.1007/978-3-030-56694-4)
- <a id="bib-wesolowski2022"></a>Wesolowski, B. (2022). The Supersingular Isogeny Path and Endomorphism Ring Problems are Equivalent. *62nd IEEE Annual Symposium on Foundations of Computer Science, FOCS 2021*, 1100–1111. [https://doi.org/10.1109/FOCS52979.2021.00109](https://doi.org/10.1109/FOCS52979.2021.00109)
- <a id="bib-wesolowski2026"></a>Wesolowski, B. (2026). *The supersingular isogeny problem in time and memory p<sup>1/3+o(1)</sup>*. Cryptology ePrint Archive, Paper 2026/1486. [https://eprint.iacr.org/2026/1486](https://eprint.iacr.org/2026/1486)

---

**← 上一页：** [第 22 章：面向程序员的同源](ch22-isogenies-for-programmers) ｜ **下一页：** [第 24 章：多变量签名方案](ch24-the-other-families) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
