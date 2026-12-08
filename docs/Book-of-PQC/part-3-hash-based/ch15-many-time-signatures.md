---
title: Chapter-15-Many-Time-Signatures
parent: Part-3-Hash-Based-Signatures
---

# <a id="_top"></a>第 15 章：多次签名

[首页](../index) › [第三部分：基于哈希的签名](index) › 第 15 章：多次签名

## 本页目录

- [小参数下的 WOTS+](#wots-at-small-parameters)
- [以 w 为底的编码、校验和与链函数](#base-w-encoding-checksums-and-the-chain-function)
  - [以 w 为底的编码](#base-w-encoding)
  - [校验和](#the-checksum)
  - [链函数](#the-chain-function)
  - [参数小结](#parameter-summary)
- [构建 WOTS+ 与 XMSS](#building-wots-and-xmss)
  - [标准维度下的 WOTS+ 密钥生成、签名与验证](#wots-keygen-sign-and-verify-at-standard-dimensions)
  - [绕过校验和的伪造](#the-checksum-bypass-forgery)
  - [L-tree 压缩](#l-tree-compression)
  - [XMSS：默克尔树中的 WOTS+](#xmss-wots-in-a-merkle-tree)
  - [状态管理与叶子耗尽](#state-management-and-leaf-exhaustion)
- [密码分析与已知攻击](#cryptanalysis-and-known-attacks)
  - [绕过校验和的伪造](#checksum-bypass-forgery)
  - [叶子重用](#leaf-reuse)
  - [多目标原像](#multi-target-preimage)
- [第三部分内部的权衡](#tradeoffs-inside-part-iii)
- [练习](#exercises)
- [参考文献](#references)

Lamport 的签名是 8,192 字节，因为它独立处理 256 个摘要比特中的每一个：每个比特揭示一个秘密，每个比特做一次哈希检查。Winternitz 一次性签名（WOTS+）通过以 $w$ 为底而非以 2 为底编码摘要来压缩它（Hülsing, 2013）。在 $w = 16$ 时，256 位摘要变成 64 个十六进制数字。每个数字沿哈希链选择 16 个位置之一，签名就是每个数字一个链值：67 个值而非 256 个，总计 2,144 字节。这种压缩的代价是计算量（每条链最多 15 次哈希求值，而非 1 次），但尺寸缩小约 4 倍。

问题在于 WOTS+ 仍然是一次性的。第 14 章的默克尔树解决了这个问题：把 $2^h$ 个 WOTS+ 公钥作为高度为 $h$ 的树的叶子，只发布根，并对每条消息用一个叶子签名。XMSS（RFC 8391）就是这个构造，其公钥在根之外还携带一个公共种子和一个参数标识符（Hülsing et al., 2018）。签名者维护一个计数器，在每次签名后递增。这个计数器是该方案的核心运维负担：重用叶子会降低 WOTS+ 安全性，耗尽所有叶子则会使密钥彻底失效。NIST 在 SP 800-208 中批准了有状态方案 LMS/HSS 和 XMSS/XMSSMT（Cooper et al., 2020）。NIST 后来在 FIPS 205 中单独标准化了无状态的 SLH-DSA 方案（National Institute of Standards and Technology, 2024），它以更大的签名为代价消除了计数器。

## <a id="wots-at-small-parameters"></a>小参数下的 WOTS+

下面的演示使用一个远小于任何 FIPS 205 参数集的玩具，并且“链函数”一节的注释列出了其参数和链函数偏离标准之处。

在 $w = 4$、$n = 4$ 字节（截断的 SHA-256）下的 WOTS+ 密钥小到可以手工推演。WOTS+ 使用两个独立的种子：一个秘密种子，通过 PRF 派生链起始值；一个公共种子，用于对链函数做域分离。RFC 8391 让二者保持分离，任何实现也必须如此：验证者需要公共种子，因此由它可推导出的任何东西都不能包含秘密值（Hülsing et al., 2018）。链函数 $F$ 对公共种子、链地址、步索引和当前值的拼接做哈希：

$$
F(x, \text{seed}, \text{addr}, \text{step}) = H(\text{seed} \| \text{addr} \| \text{step} \| x)
$$

其中 $\text{seed}$ 是公共种子，$H$ 是截断到 $n$ 字节的 SHA-256。每条链有 $w - 1 = 3$ 步，因此秘密位于底部（位置 0），公钥位于顶部（位置 3），数字 $d$ 的签名揭示位置 $d$ 处的值。

```python
import hashlib


def chain_f(x, start, steps, pk_seed, addr, n=4):
    """Iterate the chain function F for *steps* from position *start*."""
    value = x
    for i in range(start, start + steps):
        value = hashlib.sha256(
            pk_seed + addr.to_bytes(4, "big") + i.to_bytes(4, "big") + value
        ).digest()[:n]
    return value


sk_seed = b"ch15-tiny-sk"   # secret: derives the chain start value
pk_seed = b"ch15-tiny-pk"   # public: domain-separates the chain
sk_0 = hashlib.sha256(sk_seed + b"sk" + (0).to_bytes(4, "big")).digest()[:4]
print(sk_0.hex())
# ==> 2c85517f


pk_0 = chain_f(sk_0, 0, 3, pk_seed, 0)
print(pk_0.hex())
# ==> 33b2bbda
```

本章打印的每个 Python 代码块同时也是配套仓库中的一个独立文件，位于 `chapter-code/ch15/` 下，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方式及其运行环境。

秘密 `2c85517f` 经三步哈希到达公钥端点 `33b2bbda`。这里以 `sk_seed` 为前缀的 SHA-256 是带密钥派生的玩具替代。在 FIPS 205 中，秘密种子 SK.seed 通过规定的 PRF 派生私有链值，而公共种子 PK.seed 馈入可调哈希函数（National Institute of Standards and Technology, 2024）。数字 $d = 1$ 的签名揭示位置 1 处的值：

```python
import hashlib


def chain_f(x, start, steps, pk_seed, addr, n=4):
    value = x
    for i in range(start, start + steps):
        value = hashlib.sha256(
            pk_seed + addr.to_bytes(4, "big") + i.to_bytes(4, "big") + value
        ).digest()[:n]
    return value


sk_seed = b"ch15-tiny-sk"
pk_seed = b"ch15-tiny-pk"
sk_0 = hashlib.sha256(sk_seed + b"sk" + (0).to_bytes(4, "big")).digest()[:4]


sig_0 = chain_f(sk_0, 0, 1, pk_seed, 0)
print(sig_0.hex())
# ==> 33fb9d07


# The verifier hashes forward w - 1 - d = 3 - 1 = 2 steps.
recomputed = chain_f(sig_0, 1, 2, pk_seed, 0)
pk_0 = chain_f(sk_0, 0, 3, pk_seed, 0)
print(recomputed == pk_0)
# ==> True
```

验证者不需要秘密。它取签名值，向前哈希剩余的 $w - 1 - d$ 步，检查是否到达公钥端点。如果链函数具有原像抗性，那么任何人在不知道秘密或位置 $\leq d$ 处值的情况下，都无法产生位置 $d$ 处的值。

下图展示 $w = 16$ 时的一条 WOTS+ 哈希链。秘密密钥值位于位置 0（底部）。每个箭头表示应用一次链函数 $F$。公钥端点位于位置 15（顶部）。数字 $d = 7$ 的签名揭示位置 7 处的链值（用青色标出）。验证者从位置 7 向前哈希 8 步到达位置 15，并与公钥比较。

![$w = 16$ 时的一条 WOTS+ 哈希链。](../figures/ch15-fig1.svg)

*图 15.1. $w = 16$ 时的一条 WOTS+ 哈希链。秘密值位于位置 0。每一步应用链函数 $F$。数字 $d = 7$ 的签名揭示位置 7 处的链值（青色）。验证者向前哈希 8 步以恢复位置 15 处的公钥端点。*

链有 $w = 16$ 个位置。数字 $d$ 的签名揭示位置 $d$。验证者向前哈希 $w - 1 - d = 15 - d$ 步并比较。较小的数字值揭示更靠近秘密的位置；较大的值揭示更靠近公钥的位置。校验和确保任何对手都无法在不把某个校验和数字同时移向秘密密钥端的情况下，把所有数字都移向各自链的公钥端。

## <a id="base-w-encoding-checksums-and-the-chain-function"></a>以 w 为底的编码、校验和与链函数

### <a id="base-w-encoding"></a>以 w 为底的编码

WOTS+ 签名将消息摘要编码为一串 $w$ 进制数字。对于 $n$ 字节的哈希输出，消息数字的个数为：

$$
\ell_1 = \left\lceil \frac{8n}{\log_2 w} \right\rceil
$$

每个数字取值于 $\\{0, 1, \ldots, w - 1\\}$。对于 $w = 16$ 和 $n = 32$：$\ell_1 = \lceil 256 / 4 \rceil = 64$。摘要的每个字节产生两个十六进制数字，按 MSB 优先提取。

```python
import hashlib


def base_w(data, w, out_len):
    """Encode *data* as *out_len* base-*w* digits (MSB-first per byte)."""
    lg_w = w.bit_length() - 1    # log2(w), since w is a power of two
    digits = []
    for byte in data:
        for shift in range(8 - lg_w, -1, -lg_w):
            digits.append((byte >> shift) & (w - 1))
            if len(digits) == out_len:
                return digits
    return digits[:out_len]


digest = hashlib.sha256(b"XMSS test message").digest()
msg_digits = base_w(digest, 16, 64)
print(msg_digits[:8])
# ==> [12, 1, 11, 7, 15, 0, 13, 3]
print(len(msg_digits))
# ==> 64
```

摘要的第一个字节是 `0xC1`（二进制 11000001），在 16 进制下为 `[12, 1]`。该编码是确定性的且可逆。

### <a id="the-checksum"></a>校验和

没有校验和时，看到签名的对手可以针对那些各分量数字都更大的消息伪造签名。如果位置 $i$ 处的原始数字是 $d_i = 7$，对手掌握位置 7 处的链值。向前哈希一步得到位置 8，它是对在该位置数字为 8 的消息的有效签名。对手只能向前哈希（增大数字），绝不能向后（减小数字）。

校验和堵住了这个缺口。定义：

$$
C = \sum_{i=0}^{\ell_1 - 1} (w - 1 - d_i)
$$

该和始终非负。对于 $w = 16$ 和 $\ell_1 = 64$，最大值为 $64 \times 15 = 960$。将 $C$ 以 $w$ 为底编码为 $\ell_2$ 个额外数字，其中：

$$
\ell_2 = \left\lceil \frac{\lfloor \log_2(\ell_1 \cdot (w-1)) \rfloor + 1}{\log_2 w} \right\rceil
$$

对于 $w = 16$、$\ell_1 = 64$：$\lfloor \log_2 960 \rfloor + 1 = 10$，因此 $\ell_2 = \lceil 10/4 \rceil = 3$。链的总数为 $\ell = \ell_1 + \ell_2 = 67$。

校验和防止通过增大数字来伪造：如果对手把任一消息数字 $d_i$ 增大 $\delta$，校验和 $C$ 就减小 $\delta$。要伪造校验和链，对手至少需要在一条校验和链上向后哈希（较小的 $C$ 至少有一个更小的 $w$ 进制数字），而这需要求逆哈希函数。

```python
import hashlib


def base_w(data, w, out_len):
    lg_w = w.bit_length() - 1
    digits = []
    for byte in data:
        for shift in range(8 - lg_w, -1, -lg_w):
            digits.append((byte >> shift) & (w - 1))
            if len(digits) == out_len:
                return digits
    return digits[:out_len]


w = 16
ell_1 = 64
digest = hashlib.sha256(b"XMSS test message").digest()
msg_digits = base_w(digest, w, ell_1)


c = sum(w - 1 - d for d in msg_digits)
print(c)
# ==> 481


# Left-shift c so the ell_2 digits fill the MSB of the byte encoding,
# matching RFC 8391 Section 3.1.5, Algorithm 5.
ell_2 = 3
lg_w = 4
total_bits = ell_2 * lg_w  # 12 bits
num_bytes = 2              # ceil(12 / 8)
shift = 8 * num_bytes - total_bits  # 4
c_shifted = c << shift
c_bytes = c_shifted.to_bytes(num_bytes, "big")
csum_digits = base_w(c_bytes, w, ell_2)
print(csum_digits)
# ==> [1, 14, 1]
```

若不进行左移，12 位校验和的低 4 位会从 16 位字节数组的末端掉出。`base_w` 例程从最高有效字节读取 3 个 16 进制数字，因此校验和需要占据高 12 位，而非低 12 位。移位把有效数字放在字节表示的最高有效位置上。

完整的数字串有 67 个条目：64 个消息数字后接 3 个校验和数字。每个数字索引 67 条哈希链之一的某个链位置。

### <a id="the-chain-function"></a>链函数

WOTS+ 使用随机化链函数，而非单纯的哈希迭代（Hülsing, 2013）。每一步都纳入一个公共种子（在该密钥内共享，可以安全发布）和一个地址（每条链与每一步唯一）：

$$
F(x) = H(\text{seed} \| \text{addr} \| \text{step} \| x)
$$

公共种子提供密钥级别的域分离。地址与步索引确保同一密钥内没有两次哈希调用共享相同的输入域。

> **注意——本章的链函数与参数在何处偏离 RFC 8391 和 FIPS 205**
>
> RFC 8391 使用 32 字节的 ADRS 结构，字段包括树层、树索引、OTS 地址、链地址和哈希地址，链函数在哈希前将输入与一个伪随机位掩码做 XOR（Hülsing et al., 2018）。本章的实现既简化了地址（两个 4 字节整数，而非 32 字节 ADRS），也简化了链构造（拼接而非 XOR 位掩码）。本质性质得以保留：每次调用 $H$ 的输入都各不相同。Hülsing（Hülsing, 2013）中的形式化安全归约是针对与该论文自身位掩码链式结构配合使用的带密钥函数族陈述的，其定理 1 要求该函数族具备三个性质：单向性、第二原像抗性和不可检测性。它并不只依赖裸哈希的原像抗性。
>
> FIPS 205（第 17 章）也为其链函数赋予 32 字节 ADRS，但不使用位掩码。其参数集固定 $w = 16$、$n \in \\{16, 24, 32\\}$ 字节，而本章开篇的玩具则为 $w = 4$、$n = 4$（National Institute of Standards and Technology, 2024）。

### <a id="parameter-summary"></a>参数小结

- $w = 16$，$n = 32$ 字节（SHA-256）
- $\ell_1 = 64$ 条消息链
- $\ell_2 = 3$ 条校验和链
- $\ell = 67$ 条链总计
- WOTS+ 签名大小：$67 \times 32 = 2{,}144$ 字节
- WOTS+ 公钥（原始）：$67 \times 32 = 2{,}144$ 字节
- 经 L-tree 压缩后的 XMSS 叶子：32 字节
- XMSS 公钥核心材料（根 + 公共种子）：$2 \times 32 = 64$ 字节

## <a id="building-wots-and-xmss"></a>构建 WOTS+ 与 XMSS

### <a id="wots-keygen-sign-and-verify-at-standard-dimensions"></a>标准维度下的 WOTS+ 密钥生成、签名与验证

密钥生成通过 PRF 从秘密种子派生 $\ell = 67$ 个秘密值，然后使用公共种子把每个秘密值向前链式推进 $w - 1 = 15$ 步到其公钥端点。维度（$w = 16$、$n = 32$、$\ell = 67$）与 RFC 8391 一致；链函数仍是上面的简化拼接形式，而非 RFC 8391 的 ADRS 加位掩码构造：

```python
import hashlib


def base_w(data, w, out_len):
    lg_w = w.bit_length() - 1
    digits = []
    for byte in data:
        for shift in range(8 - lg_w, -1, -lg_w):
            digits.append((byte >> shift) & (w - 1))
            if len(digits) == out_len:
                return digits
    return digits[:out_len]


def chain_f(x, start, steps, pk_seed, addr):
    value = x
    for i in range(start, start + steps):
        value = hashlib.sha256(
            pk_seed + addr.to_bytes(4, "big") + i.to_bytes(4, "big") + value
        ).digest()
    return value


sk_seed = b"ch15-full-sk"   # secret: derives the WOTS+ secret values
pk_seed = b"ch15-full-pk"   # public: domain-separates the chain
w, n = 16, 32
# Integer arithmetic only: FIPS 205 forbids floating point in SLH-DSA,
# whose WOTS+ derives the same counts (Chapter 16).
lg_w = w.bit_length() - 1
ell_1 = (8 * n + lg_w - 1) // lg_w                # ceil(8n / lg_w)
max_c = ell_1 * (w - 1)
ell_2 = (max_c.bit_length() + lg_w - 1) // lg_w   # bit_length() is floor(log2) + 1
ell = ell_1 + ell_2


sk = [hashlib.sha256(sk_seed + b"sk" + i.to_bytes(4, "big")).digest() for i in range(ell)]
pk = [chain_f(sk[i], 0, w - 1, pk_seed, i) for i in range(ell)]
print(ell)
# ==> 67
print(sk[0].hex()[:16])
# ==> 52c38cfc379ebaaf
print(pk[0].hex()[:16])
# ==> c4608f81e170d3b7
```

签名对消息做哈希，以 16 为底编码摘要，计算校验和，并按相应的数字值把每个秘密向前链式推进：

```python
import hashlib


def base_w(data, w, out_len):
    lg_w = w.bit_length() - 1
    digits = []
    for byte in data:
        for shift in range(8 - lg_w, -1, -lg_w):
            digits.append((byte >> shift) & (w - 1))
            if len(digits) == out_len:
                return digits
    return digits[:out_len]


def chain_f(x, start, steps, pk_seed, addr):
    value = x
    for i in range(start, start + steps):
        value = hashlib.sha256(
            pk_seed + addr.to_bytes(4, "big") + i.to_bytes(4, "big") + value
        ).digest()
    return value


sk_seed = b"ch15-full-sk"
pk_seed = b"ch15-full-pk"
w, n = 16, 32
lg_w = w.bit_length() - 1
ell_1 = (8 * n + lg_w - 1) // lg_w
max_c = ell_1 * (w - 1)
ell_2 = (max_c.bit_length() + lg_w - 1) // lg_w
ell = ell_1 + ell_2


sk = [hashlib.sha256(sk_seed + b"sk" + i.to_bytes(4, "big")).digest() for i in range(ell)]
pk = [chain_f(sk[i], 0, w - 1, pk_seed, i) for i in range(ell)]


message = b"XMSS test message"
digest = hashlib.sha256(message).digest()
msg_digits = base_w(digest, w, ell_1)
c = sum(w - 1 - d for d in msg_digits)
c_shifted = c << (8 * 2 - ell_2 * lg_w)
c_bytes = c_shifted.to_bytes(2, "big")
csum_digits = base_w(c_bytes, w, ell_2)
all_digits = msg_digits + csum_digits


sig = [chain_f(sk[i], 0, all_digits[i], pk_seed, i) for i in range(ell)]
print(sig[0].hex()[:16])
# ==> fcf28dd604c58b8f
```

验证重算数字，把每个签名值向前链式推进剩余步数，并与公钥比较：

```python
import hashlib


def base_w(data, w, out_len):
    lg_w = w.bit_length() - 1
    digits = []
    for byte in data:
        for shift in range(8 - lg_w, -1, -lg_w):
            digits.append((byte >> shift) & (w - 1))
            if len(digits) == out_len:
                return digits
    return digits[:out_len]


def chain_f(x, start, steps, pk_seed, addr):
    value = x
    for i in range(start, start + steps):
        value = hashlib.sha256(
            pk_seed + addr.to_bytes(4, "big") + i.to_bytes(4, "big") + value
        ).digest()
    return value


sk_seed = b"ch15-full-sk"
pk_seed = b"ch15-full-pk"
w, n = 16, 32
lg_w = w.bit_length() - 1
ell_1 = (8 * n + lg_w - 1) // lg_w
max_c = ell_1 * (w - 1)
ell_2 = (max_c.bit_length() + lg_w - 1) // lg_w
ell = ell_1 + ell_2


sk = [hashlib.sha256(sk_seed + b"sk" + i.to_bytes(4, "big")).digest() for i in range(ell)]
pk = [chain_f(sk[i], 0, w - 1, pk_seed, i) for i in range(ell)]


message = b"XMSS test message"
digest = hashlib.sha256(message).digest()
msg_digits = base_w(digest, w, ell_1)
c = sum(w - 1 - d for d in msg_digits)
c_shifted = c << (8 * 2 - ell_2 * lg_w)
c_bytes = c_shifted.to_bytes(2, "big")
csum_digits = base_w(c_bytes, w, ell_2)
all_digits = msg_digits + csum_digits


sig = [chain_f(sk[i], 0, all_digits[i], pk_seed, i) for i in range(ell)]


ok = all(
    chain_f(sig[i], all_digits[i], w - 1 - all_digits[i], pk_seed, i) == pk[i]
    for i in range(ell)
)
print(ok)
# ==> True
```

签名是 67 个各 32 字节的链值：总计 2,144 字节。$n = 256$ 的 Lamport 产生 256 个 32 字节的被揭示秘密：8,192 字节。约 4 倍的压缩（$8{,}192 / 2{,}144 \approx 3.8$）来自以 16 为底而非以 2 为底处理摘要，另有 3 条校验和链带来的少量开销。

### <a id="the-checksum-bypass-forgery"></a>绕过校验和的伪造

没有校验和时，看到有效签名的对手可以针对在任意位置具有更大数字值的消息伪造签名。该攻击之所以可行，是因为沿链向前哈希很容易，而向后哈希需要求逆 $H$。

假设原始消息在位置 0 的数字为 $d_0 = 7$。对手掌握位置 7 处的链值。向前哈希一步产生位置 8 处的值：

```python
import hashlib, math


def chain_f(x, start, steps, pk_seed, addr):
    value = x
    for i in range(start, start + steps):
        value = hashlib.sha256(
            pk_seed + addr.to_bytes(4, "big") + i.to_bytes(4, "big") + value
        ).digest()
    return value


sk_seed = b"ch15-forgery-sk"
pk_seed = b"ch15-forgery-pk"
w = 16
sk_0 = hashlib.sha256(sk_seed + b"sk" + (0).to_bytes(4, "big")).digest()


# Legitimate signature value at position d=7.
sig_at_7 = chain_f(sk_0, 0, 7, pk_seed, 0)


# Adversary hashes forward one step to get position 8.
forged_at_8 = chain_f(sig_at_7, 7, 1, pk_seed, 0)


# This matches what signing with digit 8 would produce.
expected_at_8 = chain_f(sk_0, 0, 8, pk_seed, 0)
print(forged_at_8 == expected_at_8)
# ==> True
```

由于链是确定性的，伪造值在位置 8 处能正确验证。没有校验和时，对手可以通过向前哈希来增大任意位置的任意数字。

有了校验和，这种攻击就会失败。把某个消息数字增大 1，会使校验和减小 1。要伪造校验和链，对手需要向后哈希 1 步，这需要计算 $F^{-1}$：

```python
import hashlib


w = 16
msg_digits = [7, 3, 15, 0, 10, 5, 12, 8]
c_original = sum(w - 1 - d for d in msg_digits)
print(c_original)
# ==> 60


# Increase digit 0 from 7 to 8.
modified = list(msg_digits)
modified[0] = 8
c_modified = sum(w - 1 - d for d in modified)
print(c_modified)
# ==> 59


print(c_original - c_modified)
# ==> 1
```

校验和从 60 降到 59。校验和的数字编码发生了变化，并且至少有一条校验和链的位置降低。对手掌握原始校验和位置处的链值，却需要更低位置处的值，而后者是它所持有值的一个原像。校验和把“向前哈希”攻击（容易）转变成了“向后哈希”攻击（困难）。

### <a id="l-tree-compression"></a>L-tree 压缩

一个 WOTS+ 公钥有 $\ell = 67$ 个链端点，每个 32 字节：总计 2,144 字节。XMSS 并不通过简单拼接来哈希它们，而是使用 L-tree：一棵覆盖这 $\ell$ 个端点的二叉树，把它们压缩成单个 32 字节叶子（Hülsing et al., 2018）。

当数量为奇数时，L-tree 通过把每一层的最后一个节点上提来处理非 2 的幂的数量。对于 $\ell = 67$：

| 层级 | 输入节点数 | 已哈希对数 | 上提 | 输出节点数 |
| --- | --- | --- | --- | --- |
| 0 | 67 | 33 | 1 | 34 |
| 1 | 34 | 17 | 0 | 17 |
| 2 | 17 | 8 | 1 | 9 |
| 3 | 9 | 4 | 1 | 5 |
| 4 | 5 | 2 | 1 | 3 |
| 5 | 3 | 1 | 1 | 2 |
| 6 | 2 | 1 | 0 | 1 |

“已哈希对数”一列之和为 66，因此在 $\ell = 67$ 时压缩一个 WOTS+ 公钥需要 66 次哈希求值。

```python
import hashlib


def ltree(pk_values, seed):
    """Compress a list of values into a single hash via an L-tree."""
    nodes = list(pk_values)
    level = 0
    while len(nodes) > 1:
        next_level = []
        i = 0
        pair_index = 0
        while i + 1 < len(nodes):
            combined = hashlib.sha256(
                seed
                + level.to_bytes(4, "big")
                + pair_index.to_bytes(4, "big")
                + nodes[i]
                + nodes[i + 1]
            ).digest()
            next_level.append(combined)
            i += 2
            pair_index += 1
        if i < len(nodes):
            next_level.append(nodes[i])
        nodes = next_level
        level += 1
    return nodes[0]


seed = b"ch15-ltree"
values = [hashlib.sha256(f"pk-{i}".encode()).digest() for i in range(67)]
root = ltree(values, seed)
print(root.hex()[:16])
# ==> 6df796321be29a7e
```

L-tree 把 2,144 字节的 WOTS+ 公钥压缩成单个 32 字节哈希。这个压缩哈希成为 XMSS 默克尔树的叶子。SLH-DSA（第 17 章）并不复用这个 L-tree。FIPS 205 用一次可调哈希调用压缩 WOTS+ 链端点，并把每棵树都构建在 2 的幂个叶子上，因此奇数节点上提是 RFC 8391 XMSS 特有的（National Institute of Standards and Technology, 2024）。

### <a id="xmss-wots-in-a-merkle-tree"></a>XMSS：默克尔树中的 WOTS+

XMSS 把 $2^h$ 个 WOTS+ 公钥作为高度为 $h$ 的默克尔树的叶子，并发布根和公共种子，外加参数标识符：RFC 8391 §4.1.7 给出公钥为 `OID || root || SEED`（Hülsing et al., 2018）。RFC 8391 用 $h$ 表示单棵 XMSS 树的高度。FIPS 205 则用 $h$ 表示 SLH-DSA 超树的总高度，即各层 XMSS 子树高度之和。本章沿用 RFC 8391 的约定，因为它构建的是单棵 XMSS 树。该构造与第 14 章的默克尔签名方案相同，只有两处变化：WOTS+ 取代 Lamport 作为叶子 OTS，L-tree 压缩取代直接对公钥做哈希。

下图展示 $h = 3$（8 个叶子）的 XMSS 树。每个叶子是一个 WOTS+ 公钥的 L-tree 压缩。叶子 $L_2$（最近消耗的叶子）被展开，以显示 L-tree 和馈入其中的 WOTS+ 链端点。状态计数器当前指向叶子 3（下一个要使用的叶子）。

![高度为 3、展开了一个 WOTS+ 叶子的 XMSS 树。](../figures/ch15-fig2.svg)

*图 15.2. 高度为 3 的 XMSS 树，叶子 `L2` 已展开。每个叶子是 67 个 WOTS+ 链端点的 L-tree 根。状态计数器 `next = 3`；叶子 `L0`、`L1` 和 `L2` 已被消耗（`L2` 是最近使用的叶子，以青色展开显示）；`L3` 是下一个。*

XMSS 树中的每个叶子都是 67 个 WOTS+ 公钥链端点的 L-tree 根。状态计数器（`next = 3`）表明叶子 0、1、2 已被消耗。下一次签名将使用叶子 3。叶子 7 被消耗后，密钥即耗尽。

叶子索引为 $j$ 的 XMSS 签名由四个部分组成（Hülsing et al., 2018）：

- 叶子索引 $j$（4 字节）
- 用于随机化消息哈希的随机值 $r$（$n$ 字节），它防御多目标攻击
- WOTS+ 签名（67 个链值，2,144 字节）
- 默克尔认证路径（$h$ 个兄弟哈希，$32h$ 字节）

WOTS+ 公钥不属于签名的一部分。验证者重算它：对每个数字 $d_i$，验证者把签名值向前链式推进 $w - 1 - d_i$ 步以恢复公钥端点。然后对恢复的端点做 L-tree 压缩得到叶子哈希，并验证从叶子到公开根的认证路径。

为清晰起见，下面的教学代码直接传入公钥。在生产级 XMSS 实现中，验证者从签名、消息摘要、叶子索引和公共种子重建 WOTS+ 公钥，对其做 L-tree 压缩，并针对公开的 XMSS 根检查认证路径。

```python
import hashlib


def base_w(data, w, out_len):
    lg_w = w.bit_length() - 1
    digits = []
    for byte in data:
        for shift in range(8 - lg_w, -1, -lg_w):
            digits.append((byte >> shift) & (w - 1))
            if len(digits) == out_len:
                return digits
    return digits[:out_len]


def chain_f(x, start, steps, pk_seed, addr):
    value = x
    for i in range(start, start + steps):
        value = hashlib.sha256(
            pk_seed + addr.to_bytes(4, "big") + i.to_bytes(4, "big") + value
        ).digest()
    return value


def ltree(pk_values, pk_seed):
    nodes = list(pk_values)
    level = 0
    while len(nodes) > 1:
        next_level = []
        i = 0
        pair_index = 0
        while i + 1 < len(nodes):
            combined = hashlib.sha256(
                pk_seed + level.to_bytes(4, "big") + pair_index.to_bytes(4, "big")
                + nodes[i] + nodes[i + 1]
            ).digest()
            next_level.append(combined)
            i += 2
            pair_index += 1
        if i < len(nodes):
            next_level.append(nodes[i])
        nodes = next_level
        level += 1
    return nodes[0]


sk_seed = b"ch15-xmss-sk"
pk_seed = b"ch15-xmss-pk"
w, n, h = 16, 32, 3
lg_w = w.bit_length() - 1
ell_1 = (8 * n + lg_w - 1) // lg_w
max_c = ell_1 * (w - 1)
ell_2 = (max_c.bit_length() + lg_w - 1) // lg_w
ell = ell_1 + ell_2
num_leaves = 1 << h


# Generate all WOTS+ keypairs and build the Merkle tree.
all_sk, all_pk, leaves = [], [], []
for li in range(num_leaves):
    sk_leaf = sk_seed + b"leaf" + li.to_bytes(4, "big")
    pk_leaf = pk_seed + b"leaf" + li.to_bytes(4, "big")
    sk_i = [hashlib.sha256(sk_leaf + b"sk" + j.to_bytes(4, "big")).digest() for j in range(ell)]
    pk_i = [chain_f(sk_i[j], 0, w - 1, pk_leaf, j) for j in range(ell)]
    all_sk.append(sk_i)
    all_pk.append(pk_i)
    leaves.append(ltree(pk_i, pk_leaf))


tree = [b""] * (2 * num_leaves)
for i in range(num_leaves):
    tree[num_leaves + i] = leaves[i]
for i in range(num_leaves - 1, 0, -1):
    tree[i] = hashlib.sha256(tree[2 * i] + tree[2 * i + 1]).digest()


root = tree[1]
print(root.hex()[:16])
# ==> 95751d240dbaaed6
```

签名消耗叶子 0。状态计数器推进到 1：

```python
import hashlib


def base_w(data, w, out_len):
    lg_w = w.bit_length() - 1
    digits = []
    for byte in data:
        for shift in range(8 - lg_w, -1, -lg_w):
            digits.append((byte >> shift) & (w - 1))
            if len(digits) == out_len:
                return digits
    return digits[:out_len]


def chain_f(x, start, steps, pk_seed, addr):
    value = x
    for i in range(start, start + steps):
        value = hashlib.sha256(
            pk_seed + addr.to_bytes(4, "big") + i.to_bytes(4, "big") + value
        ).digest()
    return value


def ltree(pk_values, pk_seed):
    nodes = list(pk_values)
    level = 0
    while len(nodes) > 1:
        next_level = []
        i = 0
        pair_index = 0
        while i + 1 < len(nodes):
            combined = hashlib.sha256(
                pk_seed + level.to_bytes(4, "big") + pair_index.to_bytes(4, "big")
                + nodes[i] + nodes[i + 1]
            ).digest()
            next_level.append(combined)
            i += 2
            pair_index += 1
        if i < len(nodes):
            next_level.append(nodes[i])
        nodes = next_level
        level += 1
    return nodes[0]


sk_seed = b"ch15-xmss-sk"
pk_seed = b"ch15-xmss-pk"
w, n, h = 16, 32, 3
lg_w = w.bit_length() - 1
ell_1 = (8 * n + lg_w - 1) // lg_w
max_c = ell_1 * (w - 1)
ell_2 = (max_c.bit_length() + lg_w - 1) // lg_w
ell = ell_1 + ell_2
num_leaves = 1 << h


all_sk, all_pk, leaves = [], [], []
for li in range(num_leaves):
    sk_leaf = sk_seed + b"leaf" + li.to_bytes(4, "big")
    pk_leaf = pk_seed + b"leaf" + li.to_bytes(4, "big")
    sk_i = [hashlib.sha256(sk_leaf + b"sk" + j.to_bytes(4, "big")).digest() for j in range(ell)]
    pk_i = [chain_f(sk_i[j], 0, w - 1, pk_leaf, j) for j in range(ell)]
    all_sk.append(sk_i)
    all_pk.append(pk_i)
    leaves.append(ltree(pk_i, pk_leaf))


tree = [b""] * (2 * num_leaves)
for i in range(num_leaves):
    tree[num_leaves + i] = leaves[i]
for i in range(num_leaves - 1, 0, -1):
    tree[i] = hashlib.sha256(tree[2 * i] + tree[2 * i + 1]).digest()


root = tree[1]


# Sign with leaf 0. Signing needs only the public seed for the chain;
# the secret values are already in all_sk.
state = {"next_leaf": 0}
leaf_idx = state["next_leaf"]
pk_leaf = pk_seed + b"leaf" + leaf_idx.to_bytes(4, "big")


message = b"first XMSS message"
digest = hashlib.sha256(message).digest()
msg_digits = base_w(digest, w, ell_1)
c = sum(w - 1 - di for di in msg_digits)
c_shifted = c << (8 * 2 - ell_2 * lg_w)
csum_digits = base_w(c_shifted.to_bytes(2, "big"), w, ell_2)
all_digits = msg_digits + csum_digits


wots_sig = [chain_f(all_sk[leaf_idx][j], 0, all_digits[j], pk_leaf, j) for j in range(ell)]


# Authentication path for leaf 0.
node = num_leaves + leaf_idx
path = []
for _ in range(h):
    path.append(tree[node ^ 1])
    node //= 2


state["next_leaf"] = leaf_idx + 1
print(state["next_leaf"])
# ==> 1


# Verify: WOTS+ check, then Merkle path check.
ok_wots = all(
    chain_f(wots_sig[j], all_digits[j], w - 1 - all_digits[j], pk_leaf, j)
    == all_pk[leaf_idx][j]
    for j in range(ell)
)
leaf_hash = ltree(all_pk[leaf_idx], pk_leaf)
current = leaf_hash
idx = leaf_idx
for sibling in path:
    if idx % 2 == 0:
        current = hashlib.sha256(current + sibling).digest()
    else:
        current = hashlib.sha256(sibling + current).digest()
    idx //= 2


print(ok_wots and current == root)
# ==> True
```

### <a id="state-management-and-leaf-exhaustion"></a>状态管理与叶子耗尽

高度为 $h$ 的 XMSS 树恰好支持 $2^h$ 次签名。最后一个叶子被消耗后，密钥即耗尽。在 $h = 10$ 时，上限为 1,024 次签名。在 $h = 20$ 时，上限为 1,048,576。

签名者绝不能重用叶子索引。NIST SP 800-208 要求实现将状态计数器保存在非易失性存储中，并在释放签名之前而非之后更新它（Cooper et al., 2020）。SP 800-208 还要求密钥生成与签名在不会导出私有密钥材料的硬件模块内运行，这完全阻断了克隆并重放的路径（Cooper et al., 2020）。如果签名者在签名与更新计数器之间崩溃，安全的行为是跳过该叶子（浪费一个槽位），而不是冒重用的风险。

状态计数器带来备份隐患。第 6 章的练习 4 曾问，为什么有状态签名方案不能安全地跨两台机器备份。答案是：备份会冻结计数器。如果原件用叶子 4 对消息 $A$ 签名（把计数器推进到 5），而从较早快照恢复的备份又用叶子 4 对消息 $B$ 签名，则两个签名各自都有效。但叶子 4 处的 WOTS+ 密钥现在已被使用两次，看到这两个签名的对手会获得秘密链的部分知识。对手可以在每条链上从两个被揭示位置中较低者向前哈希，重建出本不打算公开的链值。

$w = 16$、$n = 32$ 时的 XMSS 签名大小（叶子索引 + 随机值 $r$ + WOTS+ 签名 + 认证路径）：

- $h = 10$（1,024 次签名）：$4 + 32 + 2{,}144 + 320 = 2{,}500$ 字节
- $h = 20$（1,048,576 次签名）：$4 + 32 + 2{,}144 + 640 = 2{,}820$ 字节

WOTS+ 签名占主导。认证路径只增加 $32h$ 字节。对于 $n = 32$，无论 $h$ 为何，默克尔根都是 32 字节。RFC 8391 的 XMSS 公钥同时携带根和公共种子，因此在任何算法标识符或容器编码之前，其核心材料就是 64 字节（Hülsing et al., 2018）。两个总数都来自 RFC 8391 第 4.1.8 节，它给出 XMSS 签名为 $4 + n + (\ell + h)n$ 字节，并按 XMSS-SHA2\_10\_256 和 XMSS-SHA2\_20\_256 的表 2 参数求值（Hülsing et al., 2018, sec. 5.3）。这些参数集固定 $n = 32$、$w = 16$、$\ell = 67$。表 2 给出参数；大小则单独列在参数指南的表 3 中，给出相同的 $2{,}500$ 和 $2{,}820$ 字节（Hülsing et al., 2018, sec. 5.3.1）。

FIPS 205 标准化了一种无状态的基于哈希的替代方案 SLH-DSA，它去除了可变计数器及其带来的全部运维负担（National Institute of Standards and Technology, 2024）。SLH-DSA 用 WOTS+ 树构成的超树取代扁平默克尔树，并在叶子处使用 FORS（一种少次签名方案），从而彻底消除计数器。第 16 章构建 FORS 和超树。第 17 章将它们组装为 SLH-DSA。

区块链的种子可能存在于多台设备上，而一条链上托管着许多从不同步计数器的独立签名者。SP 800-208 将状态管理视为安全边界的一部分：经批准的模块必须防止 OTS 密钥重用，在释放签名前把递增后的叶子索引存入非易失性存储，并且绝不导出私有密钥材料（Cooper et al., 2020）。SP 800-208 第 7 节给出两种把签名分散到多个模块的方式，而把预生成的一次性密钥交给各模块并不在其中：导出禁令排除了它。一种选择是每个模块使用各自独立的密钥，验证者接受其中任一密钥下的签名。另一种是拆分单个两层的 HSS 或 XMSSMT 密钥，让顶层树签署保存在不同模块上的底层树的根（Cooper et al., 2020）。两者都不是共享计数器。面对有状态方案，无状态的 SLH-DSA 构造是区块链交易签名更自然的目标。第 38 章介绍钱包轮换节奏，并针对托管形态评估各原语。

## <a id="cryptanalysis-and-known-attacks"></a>密码分析与已知攻击

### <a id="checksum-bypass-forgery"></a>绕过校验和的伪造

校验和是防御通过增大数字来伪造的唯一手段。没有它，一个被揭示的 WOTS+ 签名值总能沿其链向前移动。于是对于任何目标摘要，只要其 $w$ 进制数字逐分量 $\geq$ 被签名摘要的数字，完整的消息伪造就能成功。随机目标在全部 $\ell_1 = 64$ 个位置上都满足这一点的概率可以忽略，但对手可以搜索这类目标。校验和通过强制至少一个校验和数字向后移动，消除了这一类单调伪造，而这需要求逆链函数。

有了校验和，对手有两种伪造方式。其一是求逆链函数：从较高位置的值产生较低位置处的链值，这非正式地需要计算 $F^{-1}$，并归约为哈希函数上的原像搜索。其二是第二原像：在较低位置处伪造一个值，其链在某个后续步骤并入合法链，从而使验证到达公钥，而伪造者从未求逆任何东西。Hülsing（Hülsing, 2013）中的形式化安全归约同时覆盖两者。其定理 1 用单向性、第二原像抗性和不可检测性三项分别界定伪造概率，针对与位掩码链式结构配合使用的带密钥函数族，因此该证明依赖的不只是裸哈希的原像抗性。对于 SHA-256，经典原像开销为 $O(2^{256})$，Grover 搜索下的量子开销为 $O(2^{128})$ 次理想串行哈希查询（Grover, 1996）。

### <a id="leaf-reuse"></a>叶子重用

同一密钥下对不同消息的两个 WOTS+ 签名会泄露中间链值。如果消息 $A$ 在位置 $i$ 的数字为 7，消息 $B$ 在位置 $i$ 的数字为 11，则对手掌握位置 7 处的链值（来自签名 $A$），可以向前哈希到位置 8 至 15。从签名 $B$，对手掌握位置 11，可以到达位置 12 至 15。合起来，对手知道从 7 到 15 每个位置的链值，并且可以伪造任何在位置 $i$ 的数字 $\geq 7$ 的消息。

校验和仍然起作用：伪造完整签名需要同时匹配消息数字和校验和数字，而增大任一消息数字都会迫使某个校验和数字减小。但泄露缩小了每条链上剩余的保密空间。对不同消息签名 $k$ 次之后，对手得知每个位置上曾被签名的最小数字，可伪造消息的集合随之扩大。这类似于第 14 章的 Lamport 双签名伪造，其中每多一次签名都会暴露更多秘密的一半。

下面的代码块构建本章开头的整个玩具密钥，即在 $w = 4$、$n = 4$ 字节下的 19 条链，并用它对两条消息签名，这正是重用一个 XMSS 叶子所做的事。它展示的是 WOTS+ 链重用，而不是对完好 FIPS 205 签名者的攻击——当超树位置重复时，其 WOTS+ 密钥签名的总是同一个值（第 16 章）。对手在每条链上保留它所获得的最低位置，并先用一个签名、再用两个签名尝试候选消息：

```python
import hashlib


def chain_f(x, start, steps, pk_seed, addr, n=4):
    value = x
    for i in range(start, start + steps):
        value = hashlib.sha256(
            pk_seed + addr.to_bytes(4, "big") + i.to_bytes(4, "big") + value
        ).digest()[:n]
    return value


def base_w(data, w, out_len):
    lg_w = w.bit_length() - 1
    digits = []
    for byte in data:
        for shift in range(8 - lg_w, -1, -lg_w):
            digits.append((byte >> shift) & (w - 1))
            if len(digits) == out_len:
                return digits
    return digits[:out_len]


# The toy from the start of the chapter: w = 4 and n = 4 bytes.
w, n = 4, 4
lg_w = w.bit_length() - 1
ell_1 = (8 * n + lg_w - 1) // lg_w                # 16 message digits
max_c = ell_1 * (w - 1)
ell_2 = (max_c.bit_length() + lg_w - 1) // lg_w   # 3 checksum digits


def csum_digits(c):    # 6 bits, left-aligned in one byte
    return base_w((c << (8 - ell_2 * lg_w)).to_bytes(1, "big"), w, ell_2)


def all_digits(message):
    d = base_w(hashlib.sha256(message).digest()[:n], w, ell_1)
    return d + csum_digits(max_c - sum(d))


# The signer holds sk: 19 secret values, derived as at the start.
sk_seed, pk_seed = b"ch15-tiny-sk", b"ch15-tiny-pk"
sk = [hashlib.sha256(sk_seed + b"sk" + i.to_bytes(4, "big")).digest()[:n]
      for i in range(ell_1 + ell_2)]
pk = [chain_f(s, 0, w - 1, pk_seed, i) for i, s in enumerate(sk)]
print(sk[0].hex(), pk[0].hex())
# ==> 2c85517f 33b2bbda


def sign(message):
    return [chain_f(sk[i], 0, d, pk_seed, i) for i, d in enumerate(all_digits(message))]


def verify(message, sig):
    return all(chain_f(sig[i], d, w - 1 - d, pk_seed, i) == pk[i]
               for i, d in enumerate(all_digits(message)))


# The adversary holds pk, pk_seed and the signatures it has seen, never sk.
# At each chain it keeps the lowest (position, value) pair it was given,
# and from there it can only hash forward.
def forge(held, message):
    sig = []
    for i, ((pos, value), d) in enumerate(zip(held, all_digits(message))):
        if d < pos:
            return None    # would need a preimage
        sig.append(chain_f(value, pos, d - pos, pk_seed, i))
    return sig


m_a, m_b = b"first message", b"second message"
one = list(zip(all_digits(m_a), sign(m_a)))
two = [min(a, b) for a, b in zip(one, zip(all_digits(m_b), sign(m_b)))]


candidates = [b"forge-%d" % j for j in range(1 << 16)]
print(sum(forge(one, m) is not None for m in candidates))
# ==> 0
target = next(m for m in candidates if forge(two, m) is not None)
print(target.decode(), verify(target, forge(two, target)))
# ==> forge-2254 True


# How many of the 4^16 digests can the adversary sign? ways[s] counts the
# message-digit vectors with each digit at or above its held position and
# digit sum s. The checksum of that sum must clear the held checksum digits.
ways = {0: 1}
for pos, _ in two[:ell_1]:
    nxt = {}
    for s, k in ways.items():
        for d in range(pos, w):
            nxt[s + d] = nxt.get(s + d, 0) + k
    ways = nxt


def clears(s):
    return all(d >= pos for d, (pos, _) in zip(csum_digits(max_c - s), two[ell_1:]))


print(sum(k for s, k in ways.items() if clears(s)), w ** ell_1)
# ==> 351788 4294967296
```

第一条链的秘密与端点正是本章开篇使用的那些。仅凭一个签名，65,536 个候选中没有一个能被签名。候选消息需要在每个位置上的数字都不低于被签名的数字，而提高其中任何一个都会降低校验和，从而迫使某条校验和链向后，正如校验和一节所示。只有摘要与被签名消息 32 位摘要相同的候选才能通过，每个候选的概率为 $4^{-16} = 2^{-32}$。凭借两个签名，第 2,255 个候选 `forge-2254` 通过，其伪造签名在公钥下验证成功。对于这一对，$4^{16}$ 个摘要中有 351,788 个可以被签名，每个随机摘要的概率约为 $2^{-13.6}$。

在标准维度 $w = 16$、$n = 32$ 下，同样的计数取决于所签名的是哪两个摘要。在 1,000 个随机对中，仅 64 个消息数字就在十对中的九对里允许全部摘要的 $2^{-50}$ 到 $2^{-33}$；再加上三条校验和链，中位数对允许约 $2^{60}$ 个摘要中的一个。选择伪造消息的对手需要搜索这么多候选，远少于求逆一条链所需的 $O(2^{128})$ 次 Grover 查询，因此一次重用就终结了密钥的一次性安全性，尽管伪造并非普遍成立。

NIST SP 800-208 §8.1 直接禁止叶子重用：符合规范的密码模块不得将一次性密钥使用超过一次，并且必须在签名离开模块之前把递增后的叶子索引存入非易失性存储（Cooper et al., 2020）。

### <a id="multi-target-preimage"></a>多目标原像

独立的 WOTS+ 公钥暴露 $\ell = 67$ 个链端点。在 XMSS 中，WOTS+ 公钥不是常驻的长期密钥。验证者从签名重建它，因此某个叶子的端点只在该叶子被使用后才可见。如果这些端点都是同一个未加可调处理的哈希函数的输出，那么多目标原像攻击——寻找其中任意一个的原像——在经典情形下会获得 $\log_2 67 \approx 6$ 比特，把单目标原像安全性从 $2^{256}$ 降到约 $2^{250}$，在 Grover 下指数约减半（$2^{128}$ 到约 $2^{125}$），因为 Grover 加速是平方根级别。上面的链函数把每次调用绑定到链地址和步，因此这个玩具不付出这一代价。第 16 章和第 18 章给出假设性的代价，以展示这种绑定值多少。

SLH-DSA 的多目标分析比独立 WOTS+ 更微妙，因为随机化消息哈希、FORS、超树和参数选择都会相互作用。本章只给出 WOTS+/XMSS 的直觉；第 18 章处理完整的目标计数模型。

## <a id="tradeoffs-inside-part-iii"></a>第三部分内部的权衡

Winternitz 参数 $w$ 控制签名大小与计算开销之间的权衡。更大的 $w$ 意味着更少的链（更短的签名），但链更长（每次签名与验证的哈希更多）：

| $w$ | $\ell_1$ | $\ell_2$ | $\ell$ | 签名 | 链操作 |
| --- | --- | --- | --- | --- | --- |
| 4 | 128 | 5 | 133 | 4,256 字节 | 199 |
| 16 | 64 | 3 | 67 | 2,144 字节 | 499 |
| 256 | 32 | 2 | 34 | 1,088 字节 | 4,223 |

在 $n = 32$ 时，签名大小为 $\ell \times 32$ 字节。链操作一列是签名在均匀随机摘要上所需链步数的期望。$\ell_1$ 个消息数字是均匀的，而均匀数字位于其链的中点，因此它们贡献 $\ell_1 (w - 1)/2$：$192$、$480$ 和 $4{,}080$。$\ell_2$ 个校验和数字并不均匀。它们是校验和 $C = \ell_1 (w - 1) - S$ 的 $w$ 进制数字，其中 $S$ 是消息数字之和。RFC 8391 的算法 5 为 $w = 4$ 和 $w = 16$（RFC 允许的两个值）定义这种编码，$w = 256$ 一行以同样方式编码 $C$。它们的期望数字和（在 $S$ 的分布上精确计算）为 $6.98$、$19.08$ 和 $142.94$。把每个数字都当作均匀的捷径 $\ell (w - 1)/2$ 则给出 $200$、$503$ 和 $4{,}335$，最多偏高 3%。签名的每次减半都比前一次代价更高。从 $w = 4$ 到 $w = 16$ 约把签名减半，哈希量变为 2.5 倍；从 $w = 16$ 到 $w = 256$ 再减半，哈希量变为 8.5 倍。

RFC 8391 只为 $w = 16$ 规定参数集，NIST SP 800-208 的表 9 在每个经批准的 WOTS+ 参数集中固定 $w = 16$（Cooper et al., 2020; Hülsing et al., 2018）。RFC 8391 §6 确实在一般意义上允许 $w = 4$，因此这一限制来自已规定和已批准的参数集，而非抽象的一致性要求。上面的权衡是一种设计直觉，而不是这些集合内可选择的参数。

纵观第三部分的演进：

- Lamport + Merkle（第 14 章）：8,192 字节的 Lamport 一次性签名（256 个被揭示值）。第 14 章验证的完整默克尔签名还携带 16,384 字节的 Lamport 公钥和认证路径，在 $d = 20$ 时为 25,216 字节。有状态。构造最简单，签名最大。
- WOTS+ + XMSS（本章）：WOTS+ 签名为 2,144 字节（67 个链值）；在 $h = 10$ 时完整 XMSS 签名为 2,500 字节（包括叶子索引、随机值 $r$ 和认证路径）。仍然有状态。相比 Lamport 约压缩 4 倍，代价是链计算。
- SLH-DSA（第 16、17 章）：无状态。用超树和 FORS 取代扁平默克尔树。签名大小从 7,856 字节（SLH-DSA-128s）到 49,856 字节（SLH-DSA-256f）不等，取决于参数集（National Institute of Standards and Technology, 2024）。安全性论证完全归约为哈希函数性质。

## <a id="exercises"></a>练习

1. **$n = 24$ 时的 WOTS+ 参数。** 计算 $w = 16$、$n = 24$ 字节（SLH-DSA 类别 3 的哈希大小）时的 $\ell_1$、$\ell_2$ 和 $\ell$。写出以字节计的签名大小。与本章使用的 $w = 16$、$n = 32$ 参数集比较，并解释是什么造成了大小差异。
2. **校验和伪造尝试。** $w = 16$ 下的一个 WOTS+ 签名在位置 3 的数字值为 9。对手想伪造一个位置 3 数字值为 11 的签名。解释对手可对位置 3 的消息链执行的两个步骤。然后解释校验和会发生什么，以及为什么对手无法完成伪造。
3. **5 个值的 L-tree。** 画出 5 个输入值的 L-tree 层级演进。在每一层标出哪些节点被配对、哪个节点（若有）被上提。统计哈希求值总数。
4. **XMSS 叶子预算。** $h = 20$ 的 XMSS 密钥支持 $2^{20}$ 次签名。如果签名者平均每天签名 100 次，多少天后密钥耗尽？假设签名者的 HSM 每周备份一次，并在崩溃后恢复某个备份。解释可能出现什么问题，以及 SP 800-208 如何缓解。
5. **签名大小比较。** 计算 $w = 16$、$n = 32$、$h = 20$ 时完整 XMSS 签名大小（叶子索引 + 随机值 $r$ + WOTS+ 签名 + 认证路径）。与相同深度的 Lamport + Merkle 签名（第 14 章的 $d = 20$）比较。

这些练习的详细解答与编辑注释见[附录 D 第 15 章](../appendix-d-solutions/ch15)。另有重构建而非阅读的独立路径。`exercises/ch15-xmss` 包在交付时已实现本章打印的大部分内容，并留了五个函数供你编写，校验和是其中之一，因为其参考版本对页面中硬编码的内容做了泛化。运行 `PQC_IMPL=exercises pytest tests/ch15`，将你的版本与证明参考实现的测试套件对照评分。

## <a id="references"></a>参考文献

- <a id="bib-nist_sp800_208"></a>Cooper, D., Apon, D., Dang, Q., Davidson, M., Dworkin, M., &amp; Miller, C. (2020). *Recommendation for Stateful Hash-Based Signature Schemes*. NIST Special Publication 800-208. [https://doi.org/10.6028/nist.sp.800-208](https://doi.org/10.6028/nist.sp.800-208)
- <a id="bib-grover1996"></a>Grover, L. K. (1996). A fast quantum mechanical algorithm for database search. *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 212–219. [https://doi.org/10.1145/237814.237866](https://doi.org/10.1145/237814.237866)
- <a id="bib-huelsing2013"></a>Hülsing, A. (2013). W-OTS+ – Shorter Signatures for Hash-Based Signature Schemes. *Progress in Cryptology – AFRICACRYPT 2013*, *7918*, 173–188. [https://doi.org/10.1007/978-3-642-38553-7\_10](https://doi.org/10.1007/978-3-642-38553-7_10)
- <a id="bib-rfc8391"></a>Hülsing, A., Butin, D., Gazdag, S., Rijneveld, J., &amp; Mohaisen, A. (2018). *XMSS: eXtended Merkle Signature Scheme*. IETF RFC 8391. [https://doi.org/10.17487/rfc8391](https://doi.org/10.17487/rfc8391)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)

---

**← 上一页：** [第 14 章：从哈希函数构造一次性签名](ch14-one-time-signatures-from-hash) ｜ **下一页：** [第 16 章：FORS 与无状态超树](ch16-fors-and-stateless-hypertree) →

[返回部分索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
