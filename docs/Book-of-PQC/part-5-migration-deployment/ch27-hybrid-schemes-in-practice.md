---
title: Chapter-27-Hybrid-Schemes-in-Practice
parent: Part-5-Migration-and-Deployment
---

# <a id="_top"></a>第 27 章：混合方案的实践

[首页](../index) › [第五部分：迁移与部署](index) › 第 27 章：混合方案的实践

## 本页目录

- [一次 X25519MLKEM768 握手](#an-x25519mlkem768-handshake)
- [数学预备：IND-CCA 与“至少一个成立”性质](#math-preliminaries-ind-cca-and-the-at-least-one-holds-property)
- [逐步构建](#step-by-step-construction)
  - [X25519MLKEM768 混合 KEM](#the-x25519mlkem768-hybrid-kem)
  - [ML-DSA-65+Ed25519 复合签名](#ml-dsa-65ed25519-composite-signatures)
- [密码分析与已知攻击](#cryptanalysis-and-known-attacks)
- [权衡](#tradeoffs)
- [第 27 章止于何处，第 28 章从何处接续](#where-chapter-27-ends-and-chapter-28-picks-up)
- [练习](#exercises)
- [参考文献](#references)

混合方案并行运行两种算法，并把它们的输出组合起来，使得只要其中一个组件保持安全，就足以保护结果，无论该结果是一个共享密钥还是一个经认证的签名。第 26 章把混合构造列为一种具体的协议级敏捷性机制。本章走过其中两个，它们处于标准化的不同阶段。用于密钥建立的 X25519MLKEM768，于 2026 年 8 月作为 RFC 10024 在标准轨道（Standards Track）上发布（Kwiatkowski et al., 2026）。PKI 复合签名配置 id-MLDSA65-Ed25519-SHA512 仍是草案，处于 draft-ietf-lamps-pq-composite-sigs-19（Ounsworth et al., 2026）。两者之间的差距是本章的第二个主题：混合密钥建立与混合认证不是一次迁移，它们也没有以同一节奏推进。贯穿的示例仍围绕第 25 章的触点：KEM 用 `tls_endpoint_api`，签名用 `jwt_signing`。两个混合方案的从零实现位于 [`solutions/ch27-hybrid/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch27-hybrid)。

形式化安全论证是 Bindel/Brendel/Fischlin/Goncalves/Stebila 2019（Bindel et al., 2019），它是关于他们所定义的组合器的定理。复合签名的对应物是 AND 模式验证：混合签名仅当两个组件签名都通过验证时才有效，因此即使攻击者能伪造其中一个组件，仍无法产出有效的复合签名。

## <a id="an-x25519mlkem768-handshake"></a>一次 X25519MLKEM768 握手

一个提供 X25519MLKEM768 的 TLS 1.3 客户端，在 NamedGroup 码点 0x11EC（十进制 4588）下发送单个 `key_share` 条目（IANA, 2026）。该 keyshare 载荷为 1216 字节：1184 字节的 ML-KEM-768 封装密钥，后接 32 字节的 X25519 公钥（Kwiatkowski et al., 2026）。服务器回复一个 1120 字节的 keyshare：1088 字节的 ML-KEM 密文，后接它自己的 32 字节 X25519 临时密钥。

RFC 10024 第 4.3 节规定，该群的混合共享秘密为拼接 `ss_mlkem || ss_x25519`，ML-KEM 秘密在前（Kwiatkowski et al., 2026）。该顺序是该群的属性，而非一般规则。RFC 10024 定义了三个群，其中两个基于 NIST 曲线的群把 ECDHE 秘密放在前面：

| 群 | 码点 | 秘密顺序 | 推荐 |
| --- | --- | --- | --- |
| X25519MLKEM768 | 0x11EC | ML-KEM 在前 | Y |
| SecP256r1MLKEM768 | 0x11EB | ECDHE 在前 | N |
| SecP384r1MLKEM1024 | 0x11ED | ECDHE 在前 | N |

该拼接作为 IKM 馈入既有的 TLS 1.3 密钥调度，后者按 RFC 9846 第 7.1 节处理 HKDF-Extract / HKDF-Expand 链（Rescorla, 2026）。代码块 1 在 TLS 会话之外演示该构造，把 ML-KEM 打了桩，使示例只依赖标准库，并用一次独立的 HKDF-SHA256 调用代替 TLS 密钥调度。真正的 ML-KEM-768 封装位于 [`solutions/ch11-mlkem/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch11-mlkem)；可运行的组合器是 [`solutions/` 下 `ch27-hybrid` 包](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch27-hybrid)中的 `hybrid_kem_encaps` 和 `hybrid_kem_decaps`。

```python
# Block 1: X25519MLKEM768 combiner shape with stubbed ML-KEM, stdlib only.
import hashlib, hmac, os


def hkdf_sha256(ikm, info, length=32):
    prk = hmac.new(b"\x00" * 32, ikm, hashlib.sha256).digest()
    out, t, counter = b"", b"", 1
    while len(out) < length:
        t = hmac.new(prk, t + info + bytes([counter]), hashlib.sha256).digest()
        out += t
        counter += 1
    return out[:length]


def combine(ss_mlkem, ss_x25519):
    # Concatenation order per RFC 10024 Section 4.3: ML-KEM secret first.
    # The label below is a pedagogical stand-in for the TLS 1.3 key schedule.
    return hkdf_sha256(ss_mlkem + ss_x25519, b"tls13 x25519_mlkem768", 32)


# Simulate two independently-generated 32-byte shared secrets.
ss_mlkem_alice = os.urandom(32)
ss_mlkem_bob   = ss_mlkem_alice          # ML-KEM: both sides agree on the same secret.
ss_x25519      = os.urandom(32)          # X25519: both sides derive the same ECDH output.


k_alice = combine(ss_mlkem_alice, ss_x25519)
k_bob   = combine(ss_mlkem_bob,   ss_x25519)
print(k_alice == k_bob, len(k_alice))
# ==> True 32
```

本章打印的每个 Python 代码块，同时也是配套仓库中 `chapter-code/ch27/` 下的独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方法和它们运行的环境。

代码块 1 不是字面意义上的 TLS 1.3 密钥调度。它是一次独立的教学用 KDF 调用，保留了规范所固定的拼接顺序。组件密文从不进入派生过程。

真正的 TLS 1.3 密钥调度（RFC 9846 §7.1）结构更为复杂。它把混合拼接 `ss_mlkem || ss_x25519` 作为（EC）DHE 输入馈入标准的 HKDF-Extract / Derive-Secret 链。输入给该 HKDF-Extract 的盐是调度所传播的 `derived` 秘密（它本身是先前一次 HKDF-Expand-Label 调用的输出），而不是独立代码块所使用的静态零盐。转录哈希在 `Derive-Secret` 内部单独进入，作为绑定握手与应用流量秘密到特定握手转录时 HKDF-Expand-Label 的 Context 参数。

组合器位于两个组件 KEM 与 TLS 1.3 密钥调度之间；它不替代任何一方。同一构造的一个可独立运行版本（用固定标签的 HKDF-SHA256 代替 TLS 密钥调度）就是 [`solutions/` 下 `ch27-hybrid` 包](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch27-hybrid)中 `hybrid_kem_encaps` 内部的组合器，也是代码块 1 所镜像的对象。代码块 1、代码块 2 和那个包都仅从两个组件秘密派生输出，没有密文输入。在 TLS 之外，这三者都不是下文安全论证所涵盖的组合器的一个实例。附录 D 第 27 章练习 1 用于处理这一差距。

RFC 10024 第 5 节给出了上表中两种顺序的理由，而这是一种合规约束，而非密码学约束。该 RFC 把 SP 800-56C Revision 2 解读为：仅当第一个共享秘密由 FIPS 批准的密钥建立方案产生时，才批准对两个共享秘密使用 HKDF（Kwiatkowski et al., 2026）。这一表述是该 RFC 自己的：SP 800-56C Revision 2 第 2 节所许可的是混合共享秘密 `Z' = Z || T`，其第一个组件来自 SP 800-56A 或 SP 800-56B 中规定的方案（Barker et al., 2020）。X25519 没有这样的认证路径，因此 X25519MLKEM768 把 ML-KEM 放在前面，并要求 ML-KEM 实现获得认证；secp 各群把 ECDHE 放在前面，转而要求 ECDHE 实现获得认证。只有 X25519MLKEM768 在 IANA 注册表中带有 Recommended = Y（IANA, 2026）。

## <a id="math-preliminaries-ind-cca-and-the-at-least-one-holds-property"></a>数学预备：IND-CCA 与“至少一个成立”性质

IND-CCA 是 KEM 的安全目标：没有任何能访问解封装预言机的有效攻击者，能把封装的共享秘密与同长度的随机字符串区分开来。ML-KEM-768 以 NIST 第 3 类 IND-CCA 为目标（National Institute of Standards and Technology, 2024a）。

原始的 X25519 标量乘法是一个 Diffie-Hellman 原语，而不是 KEM。RFC 9180 通过把 HKDF 施加于 DH 输出连同双方公钥，把 Diffie-Hellman 原语包装成 KEM 接口，即 DHKEM（Barnes et al., 2022, sec. 4.1）。其 DHKEM(X25519, HKDF-SHA256) 具有 32 字节的公钥、封装密钥和共享秘密（Barnes et al., 2022, sec. 7.1）。RFC 9180 报告了一项初步分析，其中基于 DHKEM 构建的混合公钥加密（HPKE）保持 IND-CCA2 安全性（Barnes et al., 2022, sec. 9.1.2）。该分析假设间隙 Diffie-Hellman 问题困难、Extract 表现得像随机预言机、Expand 表现得像伪随机函数，并且 HPKE 的认证加密是 IND-CPA 安全的且密文具有完整性（Barnes et al., 2022, sec. 9.1.2）。

TLS 和这里的包都不运行 DHKEM：两者都把原始标量乘法输出馈入组合器（Kwiatkowski et al., 2026, sec. 4.3; Rescorla, 2026, sec. 7.4.2）。RFC 9954，即 RFC 10024 所应用的混合框架（Kwiatkowski et al., 2026, sec. 1），表示把 Diffie-Hellman 视为 KEM“并不形式化地满足 IND-CCA2 安全性”，但对于 TLS 1.3 中的临时密钥交换是安全的（Stebila et al., 2026, sec. 2）。

Bindel、Brendel、Fischlin、Goncalves 和 Stebila 2019 在他们的第 3 节给出了组合器论证（Bindel et al., 2019）。他们所分析的构造是 `PRF(dPRF(k1, k2), c1 || c2)`：两个组件秘密经过一个对偶 PRF，该输出为第二个 PRF 提供密钥，第二个 PRF 作用于拼接的组件密文。当对偶 PRF 和 PRF 安全且至少一个组件 KEM 是 IND-CCA 时，它保持 IND-CCA 安全性（Bindel et al., 2019, sec. 3.2）。他们的实例化取 `dPRF` 为 HKDF-Extract、`PRF` 为 HKDF-Expand，这把组件密文放入扩展标签，即 TLS 用转录哈希填充的那个槽位。

第 3.2 节展示了为什么需要密文输入。仅从秘密派生，一个已攻破某个组件的攻击者可以在一个不同的密文下重新封装该秘密，然后通过一次解封装查询读出挑战密钥。原始 X25519 无需攻破即可做到这一点。每个 X25519 公钥都有若干其他公钥，任何人都可以计算它们，且它们“产生相同的共享秘密”（Langley et al., 2016, sec. 7），因此用其中一个替换 X25519 那一半，就得到具有相同秘密的不同密文。正因如此，DHKEM 把双方公钥都哈希进其输出：HPKE 通过“把全部公钥纳入密钥调度的上下文”来“缓解可延展性问题”（Barnes et al., 2022, sec. 9.1）。在 TLS 中，share 位于握手转录中，而 RFC 10024 表示该安全分析“关键地依赖于 TLS 1.3 消息转录”（Kwiatkowski et al., 2026, sec. 6）。密码分析一节把该攻击作为代码块 4 运行。

Giacon、Heuer 和 Poettering 2018 的一篇更早的处理给出了用于 KEM 的并行 IND-CCA 组合器构造，它在他们所引入的“分裂密钥伪随机性”性质下，对拼接的组件密文为一个核心函数提供密钥（Giacon et al., 2018）。Bindel 等人把他们基于对偶 PRF 的组合器描述为受 TLS 1.3 密钥派生的启发，并对 TLS 1.3 中混合密钥交换的一个提案建模（Bindel et al., 2019, sec. 3.2）。

对偶 PRF 假设是承重的建模假设：KDF 在以其两个输入中的任一个提供密钥时都必须看起来伪随机。该分析把 HKDF 建模为一个对偶 PRF（Bindel et al., 2019, sec. 3.2）。RFC 9954 依赖同一假设：对于定长共享秘密，它把其 TLS 构造与 Bindel 等人的对偶 PRF 组合器相匹配，“在哈希函数是对偶 PRF 的假设下，该组合器被证明能保持安全性”（Stebila et al., 2026, sec. 6）。HKDF 本身是 RFC 5869，基于 HMAC 的抽取-再扩展（Krawczyk &amp; Eronen, 2010）。

NIST SP 800-56C Revision 2 第 5 节规定了它自己的两步抽取-再扩展过程。第 5.1 节以一个注记结尾，指出 RFC 5869“规定了上述抽取-再扩展密钥派生过程的一个版本，其中抽取和扩展两个步骤都使用 HMAC”（Barker et al., 2020）。该注记是对亲缘关系的观察，而非该节的规范性条文，后者是必须使用某个基于 SP 800-108 PRF 的密钥派生函数来进行密钥扩展。亲缘关系和该要求都不能确定某个具体部署的派生是否获得 FIPS 批准。这是一个关于在协议特定规则下经过验证的实现的问题，对于 TLS，它就是 RFC 10024 第 5 节所处理的（Kwiatkowski et al., 2026）。下文的独立组合器是一个教学构造，尚未展示任何符合性配置。

## <a id="step-by-step-construction"></a>逐步构建

行内代码块只使用标准库。位于 [`solutions/ch27-hybrid/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch27-hybrid) 的可运行包是参考版本，其中 ML-KEM 从 [`solutions/ch11-mlkem/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch11-mlkem) 导入。

### <a id="the-x25519mlkem768-hybrid-kem"></a>X25519MLKEM768 混合 KEM

KeyGen 生成一个 ML-KEM-768 密钥对和一个 X25519 密钥对，并拼接公钥两半。线上格式的公钥为 1216 字节：`mlkem_ek`（按 FIPS 203 Table 3 为 1184 字节（National Institute of Standards and Technology, 2024a）），后接按 RFC 7748 的 32 字节 X25519 公钥（Langley et al., 2016）。秘密密钥是 `mlkem_dk`（2400 字节）与 32 字节 X25519 私有标量的拼接。

Encaps 针对对端公钥运行两个组件的封装。ML-KEM-768 产生一个 32 字节共享秘密和一个 1088 字节密文（National Institute of Standards and Technology, 2024a）。X25519 按 RFC 7748 第 5 节钳制临时标量（低三位清零，第 254 位置位，第 255 位清零）。针对对端公钥的标量乘法返回一个 32 字节共享秘密。RFC 7748 第 6.1 节表示实现可以（MAY）检查全零共享秘密并中止（Langley et al., 2016）。TLS 1.3 把该检查设为 MUST（Rescorla, 2026, sec. 7.4.2），而 RFC 10024 第 4.3 节把它应用于混合方案的 X25519 一半，若失败则以 `illegal_parameter` 警报中止连接（Kwiatkowski et al., 2026）。线上格式的密文为 1120 字节：`mlkem_ct` 后接发送方 32 字节的 X25519 临时公钥。该群的共享秘密是 `ss_mlkem || ss_x25519`，64 字节，TLS 把它交给密钥调度。代码块 1 用单次 HKDF-SHA256 调用代替该调度。

Decaps 镜像 Encaps。接收方拆分 1120 字节密文，针对其 `mlkem_dk` 运行 ML-KEM-768 解封装，并针对发送方临时公钥运行 X25519 标量乘法，然后以相同顺序拼接组件秘密。如果两个组件解封装都成功，双方持有相同的 64 字节共享秘密，随后代码块 1 的 HKDF 替身会在每一侧派生相同的 32 字节密钥。

**图 27.1** 展示 X25519MLKEM768 KEM 流程的三列：KeyGen、Encaps 和 Decaps。线上格式的大小把它们联系起来：1216 字节公钥从 KeyGen 流向 Encaps，1120 字节密文从 Encaps 流向 Decaps，每一侧独立地形成相同的 64 字节共享秘密（ML-KEM 部分在前），供 TLS 1.3 密钥调度使用。

![X25519MLKEM768 混合 KEM 流程。](../figures/ch27-fig1.svg)

*图 27.1. X25519MLKEM768 混合 KEM 流程。KeyGen 把 ML-KEM-768 与 X25519 公钥拼接成一个 1216 字节的线上值。Encaps 运行两个组件封装，并把两个 32 字节秘密拼接进该群的 64 字节共享秘密（RFC 10024 §4.3），由 TLS 1.3 密钥调度消费。线上携带一个 1120 字节密文，Decaps 恢复出相同的秘密。代码块 1 和 2 用单次 HKDF-SHA256 调用代替密钥调度，并派生一个 32 字节密钥。*

代码块 2 在两个打桩的 KEM 上运行组合器的封装侧，每个桩代表混合方案的一个组件，因此拼接并派生的步骤在没有任何 ML-KEM 或椭圆曲线代码的情况下运行。它止于派生密钥，不做解封装，因此展示的是组合器，而非两方之间的一致性。往返测试在下文的包中。

```python
# Block 2: the encapsulation side of the combiner, with two stubbed
# component KEMs. No decapsulation here. Stdlib only.
import hashlib, hmac, os


def hkdf_sha256(ikm, info, length=32):
    prk = hmac.new(b"\x00" * 32, ikm, hashlib.sha256).digest()
    out, t, counter = b"", b"", 1
    while len(out) < length:
        t = hmac.new(prk, t + info + bytes([counter]), hashlib.sha256).digest()
        out += t
        counter += 1
    return out[:length]


# Stand-in KEM: a mock whose keygen/encaps agree on a deterministic shared secret.
def stub_keygen(seed):
    return hashlib.sha256(b"pk" + seed).digest(), seed


def stub_encaps(pk, rand):
    ss = hashlib.sha256(b"ss" + pk + rand).digest()
    ct = hashlib.sha256(b"ct" + pk + rand).digest()
    return ct, ss


# Round-trip the hybrid. Two stubs play the ML-KEM and X25519 roles.
pk_a, sk_a = stub_keygen(b"alice-mlkem-seed".ljust(32, b"0"))
pk_b, sk_b = stub_keygen(b"alice-x25519-seed".ljust(32, b"0"))
ct1, ss1 = stub_encaps(pk_a, b"m1".ljust(32, b"0"))
ct2, ss2 = stub_encaps(pk_b, b"m2".ljust(32, b"0"))
k = hkdf_sha256(ss1 + ss2, b"tls13 x25519_mlkem768")
print(len(k), k.hex()[:16])
# ==> 32 e9c2d5701e91f142
```

该块输出一个 32 字节混合密钥及其前八个字节的十六进制。具体的十六进制前缀由固定种子和 HKDF 构造决定。对任一或标签的任何改动都会改变该前缀。

[`solutions/` 下 `ch27-hybrid` 包](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch27-hybrid)中可运行的 `hybrid_kem_keygen`、`hybrid_kem_encaps` 和 `hybrid_kem_decaps` 替换了两个桩：ML-KEM 桩变成来自 [`solutions/ch11-mlkem/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch11-mlkem) 的 `ml_kem_keygen_internal` + `ml_kem_encaps_internal` + `ml_kem_decaps_internal`，X25519 桩变成 `x25519_scalarmult` 中的 Montgomery 阶梯。位于 [`tests/ch27/test_hybrid_kem_roundtrip.py`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/tests/ch27) 的测试检验线上格式大小（1216 / 1120 / 32）、往返一致性，以及一个被篡改的密文字节会派生出不同秘密。并非每次改动都会如此：翻转 X25519 那一半的最高位（RFC 7748 会将其掩码（Langley et al., 2016, sec. 5）），会改变密文而保留秘密。密码分析一节中的代码块 4 从一个不同的等价 share 得到相同的失效。

### <a id="ml-dsa-65ed25519-composite-signatures"></a>ML-DSA-65+Ed25519 复合签名

draft-ietf-lamps-pq-composite-sigs-19 中的复合签名把 ML-DSA 与一个传统签名算法配对。该草案定义了与 Ed25519、Ed448、ECDSA-P256 和 RSA-PSS 等的组合（Ounsworth et al., 2026）。面向现代 PKI 的一个紧凑复合配置是 ML-DSA-65 搭配 Ed25519，在第 6 节中注册为 `id-MLDSA65-Ed25519-SHA512`，OID 为 1.3.6.1.5.5.7.6.48。Verify 是 AND 模式：两个组件签名都必须通过验证。

> **警告——该配置的两点限制**
>
> 该草案处于修订版 -19（2026 年 4 月 21 日），位于 RFC Editor 队列中等待成为 Proposed Standard，因此下面的标识符稳定到足以据此构建，但还不是 RFC。与之相较，本章的 KEM 那一半已于 2026 年 8 月作为 RFC 10024 到达标准轨道：混合密钥建立先完成，混合认证尚未跟上。
>
> 该标识符也限定于 X.509 和 PKIX。在密码消息语法（CMS）内使用“将在另一份规范中涵盖”（Ounsworth et al., 2026, sec. 5），而把 `id-MLDSA65-Ed25519-SHA512` 直接放入 JWS 或 JWT 需要一项独立的 JOSE 算法注册，LAMPS 草案并不提供。

第 25 章的 `jwt_signing` 触点在这里被用作应用层签名示例，并已理解该范围限制。

签名并不把原始消息馈入两种算法。草案第 2.2 节构造一个复合消息代表

$$
M' = \mathit{Prefix} \,\|\, \mathit{Label} \,\|\, \mathrm{len}(\mathit{ctx}) \,\|\, \mathit{ctx} \,\|\, \mathrm{PH}(M),
$$

其中 `Prefix` 是 32 字节 ASCII 常量 `CompositeAlgorithmSignatures2025`，`Label` 是算法特定的字符串 `COMPSIG-MLDSA65-Ed25519-SHA512`，`ctx` 是应用提供的至多 255 字节的上下文，`PH` 是预哈希函数（这一组合用 SHA-512）。签名者计算 `mldsa_sig = ML-DSA.Sign(mldsa_sk, M', mldsa_ctx=Label)` 和 `ed_sig = Ed25519.Sign(ed_sk, M')`，然后按第 4.3 节把结果序列化为 `mldsa_sig || ed_sig`。ML-DSA 的签名在前；传统签名随后。

大小来自组件规范。ML-DSA-65 按 FIPS 204 Table 2 具有 1952 字节公钥和 3309 字节签名（National Institute of Standards and Technology, 2024b）。Ed25519 的公钥为 32 字节，按 RFC 8032 其签名为 64 字节（Josefsson &amp; Liusvaara, 2017）。复合公钥为 1984 字节（1952 + 32），复合签名为 3373 字节（3309 + 64）。因此复合签名中的序列化分割点是第 3309 字节：字节 `[0:3309]` 是 ML-DSA-65 签名，字节 `[3309:3373]` 是 Ed25519 签名。

**图 27.2** 展示按 draft-ietf-lamps-pq-composite-sigs-19 第 4.3 节的 ML-DSA-65+Ed25519 复合签名结构。单个签名对象携带 3309 字节的 ML-DSA-65 签名，后接 64 字节的 Ed25519 签名。验证路径对共享的消息代表 `M'` 和相应的公钥半部运行两个组件验证器。仅当两者都返回 true 时，复合签名才被接受。

![ML-DSA-65+Ed25519 复合签名结构。](../figures/ch27-fig2.svg)

*图 27.2. ML-DSA-65+Ed25519 复合签名结构。签名对象按 draft-ietf-lamps-pq-composite-sigs-19 第 4.3 节序列化 mldsa\_sig（3309 字节），后接 ed\_sig（64 字节）。验证对共享的消息代表 M' 并行运行两个组件验证器，并仅在 AND 模式下、两者都返回 true 时接受。*

草案第 3.1 节对密钥复用有规范性要求：用于复合签名的组件密钥不得在非复合的独立算法情境中复用，也不得在不同复合算法组合中复用。该约束同时绑定 ML-DSA 密钥和 Ed25519 密钥。一个想保留单个 Ed25519 根并添加 ML-DSA 作为并行根的迁移，不能让 Ed25519 密钥与复合签名共享。它需要一把专属于该复合标识符的全新 Ed25519 密钥。

代码块 3 为两个签名组件使用一行的 HMAC 替身，使行内代码保持紧凑。它仅演示 AND 模式。字节布局、消息代表 `M'` 以及算法特定的上下文绑定都做了简化，因此代码块 3 不是 LAMPS 线上格式。

[`solutions/` 下 `ch27-hybrid` 包](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch27-hybrid)中可运行的 `composite_sig_sign` 和 `composite_sig_verify` 更接近草案。该包按第 4.3 节序列化 `mldsa_sig || ed_sig`，并接入一个完整的 Ed25519 实现（RFC 8032 第 6 节的参考实现，名为 `ed25519_sign` 和 `ed25519_verify`）与一个有文档说明的 ML-DSA 桩（`mldsa65_sign_stub` 和 `mldsa65_verify_stub`）。该桩是一个基于哈希的绑定占位实现，具有正确的 FIPS 204 字节长度且没有上下文参数，因此该包省略了草案传入的 `mldsa_ctx=Label` 参数。第 12 章构建真正的东西，`solutions/ch12-mldsa` 下的 `mldsa` 包逐字节匹配 NIST 的 ML-DSA-65 ACVP 向量。桩之所以保留，是因为本章的签名那一半讲的是组合器而非 ML-DSA，而一个具有正确字节长度的占位实现能锻炼真实签名者会执行的组合器每一行。

```python
# Block 3: AND-mode explicit-composite sign/verify with HMAC stand-ins, stdlib only.
import hashlib, hmac


SECRET_A = b"ed25519-sk-stand-in"
SECRET_B = b"mldsa-sk-stand-in"


def sign_a(msg): return hmac.new(SECRET_A, msg, hashlib.sha256).digest()
def sign_b(msg): return hmac.new(SECRET_B, msg, hashlib.sha512).digest()
def verify_a(msg, sig): return hmac.compare_digest(sig, sign_a(msg))
def verify_b(msg, sig): return hmac.compare_digest(sig, sign_b(msg))


def composite_sign(msg):
    return sign_a(msg) + sign_b(msg)


def composite_verify(msg, sig):
    sa, sb = sig[:32], sig[32:]
    # AND-mode: both components must pass.
    # Python's `and` short-circuits, so a failed verify_a skips verify_b.
    # That is fine for a stdlib toy. Production verifiers evaluate both
    # halves regardless to avoid partial-validity state and timing leaks.
    return verify_a(msg, sa) and verify_b(msg, sb)


msg = b"webhook-payload-2026-04-17"
sig = composite_sign(msg)
tampered_ed = bytes([sig[0] ^ 1]) + sig[1:]
tampered_mldsa = sig[:32] + bytes([sig[32] ^ 1]) + sig[33:]
print(composite_verify(msg, sig),
      composite_verify(msg, tampered_ed),
      composite_verify(msg, tampered_mldsa))
# ==> True False False
```

篡改任一半都会使复合签名无效。在代码块 3 中，`sign_a` 产生一个 32 字节的 sha256 摘要。`sign_b` 使用 sha512，其 64 字节摘要占据 `sig[32:]`。按第 32 字节处的分割在这个玩具中正确地把每一段分配给其验证器。可运行包的 `sig_combiner.py` 改为按第 3309 字节分割，因为 LAMPS 草案序列化 `mldsa_sig || ed_sig`，而按 FIPS 204 Table 2 真正的 ML-DSA-65 签名为 3309 字节。[`tests/ch27/test_composite_sig_roundtrip.py`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/tests/ch27) 套件针对真实的 Ed25519 实现和 ML-DSA 桩检验 AND 模式规则，并采用该包与草案对齐的 3309 字节分割点。

OR 模式复合签名（只要任一组件通过验证即有效）并不在 LAMPS composite-sigs 草案中，其复合签名以严格的 AND 模式运行（Ounsworth et al., 2026, sec. 9.1）。同一节描述了某些 PQ/传统混合方案转而提供的“OR”模式：应用可以使用其中一个算法、另一个算法或两者，以便遗留应用与升级后的应用共存（Ounsworth et al., 2026, sec. 9.1）。OR 模式因此有迁移用途。它放弃的是伪造抗性：一个接受任一组件单独即有效的验证器，会接受任何针对某个已攻破组件的伪造。使用 AND 模式验证时，只要预哈希是抗碰撞的（Ounsworth et al., 2026, sec. 9.2.1），复合签名在至少一个组件安全时保持 EUF-CMA 安全，而本章的配置正是为这一性质而选择的。

## <a id="cryptanalysis-and-known-attacks"></a>密码分析与已知攻击

组合器安全论证以四个性质为条件，并且依赖于被分析构造第二个 PRF 的密文输入。其中每一个都可能因实现选择而被违反，而不是因新的密码分析结果。

**KDF 选择。** Bindel 等人 2019 年的论证把 KDF 视为安全的对偶 PRF（Bindel et al., 2019）。一个更弱或未被建模的 KDF 意味着所引用的组合器证明不再适用。该构造在实践中可能安全也可能不安全，但它不再由 Bindel-Giacon 式的论证来辩护。NIST SP 800-56C Revision 2 第 5 节为密钥建立方案规定了一个两步抽取-再扩展 KDF，抽取步骤用 HMAC 或 AES-CMAC，扩展步骤用基于 SP 800-108 PRF 的函数（Barker et al., 2020）。一个用自己手写的 `hash(a || b)` 替代的组合器既在 SP 800-56C 过程之外，也在 Bindel 等人的对偶 PRF 模型之外，因此形式化论证不再适用。

**组件随机性的独立性。** 该论证假设两个组件 KEM 使用独立的随机性。一个共享状态缺陷——同一随机字节或未做域分离的 RNG 状态同时馈入 ML-KEM 封装种子和 X25519 临时标量——会违反独立性假设。从 CSPRNG 抽取两个做域分离的值是可以的；意外重用或相关则不行。组合器本身无法检测这一点。唯一的防御在 RNG 边界处。

**协商完整性。** 混合方案必须作为单个 NamedGroup 协商，而不是两个可独立降级的群。RFC 7696 第 2.4 节表示算法选择或协商“应当受到完整性保护”，并指出跳过它的后果是降级攻击（Housley, 2015）。TLS 1.3 通过转录为 NamedGroups 满足这一点：CertificateVerify 对一个覆盖 ClientHello 的哈希签名，因此被修改的群列表会使客户端的验证失败（RFC 9846 §4.5.2）（Rescorla, 2026）。一个把 X25519 和 X25519MLKEM768 列为备选而没有握手完整性绑定的部署，可被降级到仅经典选项。

**组合器实现。** 组合器是一小段代码，但其中的一个缺陷会危及两个组件。HKDF info 字符串中的差一错误、把一个组件秘密截断到一个字节，或交换两个秘密，都可能在不破坏任一组件单独安全性的情况下悄悄削弱混合方案。缓解措施是测试向量：[`tests/ch27/test_hybrid_kem_kdf_consistency.py`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/tests/ch27) 把组合器输出固定在固定输入上，使回归在部署前被捕获。

FREAK（2015）和 Logjam（2015）是历史上的类似案例。FREAK 通过若干客户端实现中的一个缺陷把连接降级到 512 位出口级 RSA，Logjam 通过一个协议缺陷降级到 512 位出口级 Diffie-Hellman（Adrian et al., 2015, sec. 3.2）。在 Logjam 中，服务器的签名覆盖其 Diffie-Hellman 参数但不覆盖所选的密码套件，而绑定转录的 Finished 消息由攻击者在握手完成前所攻破的交换提供密钥（Adrian et al., 2015, sec. 3.1 and 3.4）。一个仅在密码学层而非协商层设防的混合方案，暴露于同一类攻击。

密文输入，即那四个性质所依附的条件，正是代码块 1、代码块 2 和该包都省略的东西。以 X25519 作为组件，这就使组合后的 KEM 在没有任何组件被攻破的情况下缺乏 IND-CCA 安全性。代码块 4 在 RFC 7748 自带的 Diffie-Hellman 示例上运行预备知识所描述的攻击。它在模 $p = 2^{255} - 19$ 下反转 Bob 公钥的 u 坐标，得到一个孪生 share，这不需要任何密钥，并把两个 share 都馈入代码块 1 的派生。

```python
# Block 4: two X25519 shares, one shared secret, one combiner key. Stdlib only.
import hashlib, hmac, os


P = 2**255 - 19


def x25519(k, u):
    # RFC 7748 Section 5: clamp the scalar, mask bit 255, run the ladder.
    # The swap below branches on secret bits, so this is not constant-time.
    k = bytearray(k)
    k[0] &= 248
    k[31] = (k[31] & 127) | 64
    k = int.from_bytes(k, "little")
    x1 = int.from_bytes(u, "little") & ((1 << 255) - 1)
    x2, z2, x3, z3, swap = 1, 0, x1, 1, 0
    for t in reversed(range(255)):
        bit = (k >> t) & 1
        if swap ^ bit:
            x2, x3, z2, z3 = x3, x2, z3, z2
        swap = bit
        a, b, c, d = x2 + z2, x2 - z2, x3 + z3, x3 - z3
        aa, bb, da, cb = a * a % P, b * b % P, d * a % P, c * b % P
        e = aa - bb
        x3, z3 = (da + cb) ** 2 % P, x1 * (da - cb) ** 2 % P
        x2, z2 = aa * bb % P, e * (aa + 121665 * e) % P
    if swap:
        x2, z2 = x3, z3
    return (x2 * pow(z2, P - 2, P) % P).to_bytes(32, "little")


def hkdf_sha256(ikm, info, length=32):
    # Block 1's derivation: the two secrets go in, the ciphertexts do not.
    prk = hmac.new(b"\x00" * 32, ikm, hashlib.sha256).digest()
    out, t, counter = b"", b"", 1
    while len(out) < length:
        t = hmac.new(prk, t + info + bytes([counter]), hashlib.sha256).digest()
        out += t
        counter += 1
    return out[:length]


# RFC 7748 Section 6.1: Alice's private key, and Bob's public key, which
# plays the X25519 half of the ciphertext sent to Alice.
alice_sk = bytes.fromhex("77076d0a7318a57d3c16c17251b26645"
                         "df4c2f87ebc0992ab177fba51db92c2a")
share = bytes.fromhex("de9edb7d7b7dc1b4d35b61c2ece43537"
                      "3f8343c85b78674dadfc7e146f882b4f")


# The adversary sees only the ciphertext. Inverting the share's
# u-coordinate modulo p takes no key.
twin = pow(int.from_bytes(share, "little"), P - 2, P).to_bytes(32, "little")


# Alice decapsulates both. The ML-KEM half is unchanged, so its secret
# is the same both times.
ss_mlkem = os.urandom(32)
label = b"tls13 x25519_mlkem768"
k_share = hkdf_sha256(ss_mlkem + x25519(alice_sk, share), label)
k_twin = hkdf_sha256(ss_mlkem + x25519(alice_sk, twin), label)
print(twin != share, x25519(alice_sk, twin).hex()[:16], k_share == k_twin)
# ==> True 4a5d9d5ba4ce2de1 True
```

该块打印：两个 share 不同；孪生 share 仍然给 Alice 得到 RFC 7748 的共享秘密，其开头为 `4a5d9d5b`；以及代码块 1 的派生随后为两者给出同一个密钥。

该反转成立是因为 $T = (0, 0)$，曲线上一个 2 阶点：它满足 $v = 0$，因此 $T = -T$。过 $T$ 与点 $(u, v)$ 的弦的斜率为 $v/u$。把该直线代入 Curve25519 的方程 $v^2 = u^3 + 486662u^2 + u$（Langley et al., 2016, sec. 4.1），得到一个关于 u 坐标的三次方程，其三个根 $0$、$u$ 以及弦第三点的 u 坐标之和为 $(v/u)^2 - 486662$。$T$ 与 $(u, v)$ 之和是那个第三点反射，它保持其 u 坐标，即 $(v/u)^2 - 486662 - u = 1/u$，因为 $(v/u)^2 = u + 486662 + 1/u$。被钳制的标量是 8 的倍数（Langley et al., 2016, sec. 5），因此它把 $T$ 发送到单位元，而 Alice 的标量乘法从任一 share 返回相同的秘密。

一个拿到挑战密文的 IND-CCA 攻击者换入孪生 share，解封装预言机必须回答它，因为字节不同，然后从回答中读出挑战密钥。因此，对于这一派生，在两种组件都完好的意义上（即两者都未被攻破），至少一个成立的性质失效：原始 X25519 作为 KEM 使用本就不是 IND-CCA（Stebila et al., 2026, sec. 2）。这也不是对 TLS 中 X25519MLKEM768 的攻击，那里的 share 是转录的一部分，而密钥调度把该转录哈希进握手与应用流量秘密（Rescorla, 2026, sec. 7.1）。练习 6 针对该包运行它。

复合签名有一个 AND 模式验证无法处理的独立暴露。AND 模式保护运行它的接收方。它对别处某个被单独交给一个组件的验证器只字未提。RFC 9955 针对混合签名一般地论述了这一点（Bindel et al., 2026）。从一个拼接的混合签名中剥离某一个组件签名，把它连同已签名消息呈现给该组件的独立验证器，该验证器就会接受。结果是针对该组件密钥的一次 EUF-CMA 伪造，因为独立签名者从未在该消息上被调用。第 5 节指出，目标“不需要是混合签名消息的预期接收方，甚至可能位于一个完全不同的系统中”。因此，在预期接收方处强制执行混合验证并不能堵住它。

上述构造以非对称方式抵御这一点，而这种非对称性来自组件算法而非复合设计。ML-DSA 那一半用 `mldsa_ctx=Label` 签名，因此独立的 ML-DSA 验证器仅当它提供相同的上下文字符串时才会接受被剥离的签名。Ed25519 没有上下文参数。其那一半是对消息代表 $M'$ 的普通签名，因此任何拿到 $M'$ 的独立 Ed25519 验证器都会接受。标签 `COMPSIG-MLDSA65-Ed25519-SHA512` 位于 $M'$ 内部，这使分离对任何检查被签名内容的人可见，但签名检查本身仍然成功。

这一形态正是 RFC 9955 用来区分其两个等级的方式：一个产物承载于消息中而非签名中。在弱不可分离性下，被分离的组件签名仍能验证并留下证据。在强不可分离性下，它直接验证失败（第 1.3.3 和 1.3.4 节）。第 5 节把该要求表述为两者之一的选择：要么在该用例中组件算法伪造不可能，要么混合方案是强不可分离的。它明确指出弱形式“不足以缓解组件算法伪造的风险”。复合草案第 3.1 节中的密钥复用禁令才是该构造转而依赖的东西，而 RFC 9955 对该缓解措施的地位表述得很精确：它“仍是一项政策要求，而非密码学保证”。

## <a id="tradeoffs"></a>权衡

带宽与计算处于核心。下表把每种构造的字节大小成本列在其纯经典和纯 PQ 同类方案旁边。所有大小均来自所引用的标准或参考实现。威胁模型列指明该构造防范什么。

| 构造 | 公钥 | 密文 / 签名 | 威胁模型 |
| --- | --- | --- | --- |
| 单独的 X25519（Langley et al., 2016） | 32 B | 32 B（ECDH 输出） | 仅经典 ECDLP |
| 单独的 ML-KEM-768（National Institute of Standards and Technology, 2024a） | 1184 B | 1088 B | Module-LWE；后量子 IND-CCA |
| X25519MLKEM768（Kwiatkowski et al., 2026） | 1216 B | 1120 B | 至少一个成立：经典 DH 或 Module-LWE |
| 单独的 Ed25519（Josefsson &amp; Liusvaara, 2017） | 32 B | 64 B | 仅经典 EC-EdDSA |
| 单独的 ML-DSA-65（National Institute of Standards and Technology, 2024b） | 1952 B | 3309 B | Module-SIS / Module-LWE；后量子 EUF-CMA |
| ML-DSA-65+Ed25519（Ounsworth et al., 2026） | 1984 B | 3373 B | 至少一个成立：ECDLP（Ed25519）或 Module-SIS / Module-LWE，前提是 AND 模式验证和抗碰撞的消息代表 |

相较于纯 PQ 构造，混合方案的带宽成本很小：KEM 多 32 字节公钥和 32 字节密文，复合签名多 32 字节公钥和 64 字节签名。更大的字节成本始终是 ML-KEM 或 ML-DSA 组件。计算成本并不随字节走。在一个实测的 2023 年 x86-64 核心上，一次 X25519 共享秘密计算的周期数约为一次 ML-KEM-768 封装的两倍，而一次 Ed25519 验证的成本与一次 Dilithium3 验证大致相同（Bernstein &amp; Lange, 2026）。这两个比较来自不同的 SUPERCOP 页面，第一个来自 Diffie-Hellman 与 KEM 结果，第二个来自签名结果。因此，混合方案中哪一半占主导是操作和实现的属性，而非方案的属性。在该核心 3,800 MHz 的时钟下，这四种操作各需约 7 至 31 微秒（Bernstein &amp; Lange, 2026）。

RFC 9794 区分混合机密性（混合 KEM）与混合认证（复合签名）（Driscoll et al., 2025）。这两个类别并不同步推进，而标准记录现在直接显示了这一差距。混合机密性于 2026 年 8 月作为 RFC 10024 到达标准轨道，码点 0x11EC 在 IANA 注册表中被标记为 Recommended（IANA, 2026; Kwiatkowski et al., 2026），并在浏览器和 TLS 库中有正在交付的实现。混合认证仍是 RFC Editor 队列中的一份草案，没有可比的部署。携带复合签名的证书链会在每一级中间证书处把经典加后量子签名的大小成倍放大，因此 PKI 影响成为承重的成本。第 29 章处理 PKI 与代码签名。这里的范围是密码学构造。

TLS 1.3 本身的修订记录了同样的转变。RFC 9846 的变更清单表示它现在使用“更通用的非对称密钥交换语言（此前专指（EC）DHE），以反映基于 KEM 的密钥交换的使用”（Rescorla, 2026）。该规范不再假设其密钥交换是 Diffie-Hellman 式的，这是一个基于 KEM 的混合方案在被以基础协议自身术语（而非作为其扩展）描述之前所需要的措辞变更。

RFC 9955 是那一套词汇在签名侧的对应物（Bindel et al., 2026）。它为混合签名列出了十个设计目标，从混合认证和两个不可分离性等级，一直到空间效率和最小重复信息。它没有给出具体建议，也没有提出实例化，其陈述理由是十个目标中一个设计需要哪些取决于用例。它的词汇与本章在一处不同。RFC 9955 避免使用“复合方案”和“复合签名”（第 1.1 节），因为 RFC 9794 把“复合”保留给作为与其组件同类型的单一接口暴露的混合方案。上文构建的 LAMPS 草案保留了这个术语。

上表中 ML-DSA-65+Ed25519 那一行，在链上逐交易层面受费用与 gas 的限制。与典型 Layer-1 交易上 64 字节的 ECDSA 或 Schnorr 签名相比，3373 字节的签名很大。第 37 章推导以太坊上的 gas 与费用成本以及 Bitcoin 上的见证字节成本。

当同一个复合方案对一把长期存续的治理密钥签名时，它就很合适。1984 字节的复合公钥（按 FIPS 204 Table 2 为 1952 B 的 ML-DSA-65（National Institute of Standards and Technology, 2024b）加 32 B 的 Ed25519）在验证者集提交时或硬分叉激活区块处获取一次，并在每个验证器处缓存。3373 字节的签名（按 FIPS 204 Table 2 为 3309 B 的 ML-DSA-65（National Institute of Standards and Technology, 2024b）加 64 B 的 Ed25519）落在每个治理事件上，而不是每笔用户交易上。权衡是用对冲（必须同时伪造 ML-DSA-65 和 Ed25519 才能攻破）换带宽。长期存续的治理密钥能吸收带宽成本；逐交易密钥不能。第 37 章走过 L1 交易签名迁移；第 39 章走过共识与质押签名。

## <a id="where-chapter-27-ends-and-chapter-28-picks-up"></a>第 27 章止于何处，第 28 章从何处接续

本章止于构造：组合器、线上格式、使这一对值得运行的安全论证，以及实现可以在不攻破任一组件的情况下使该论证失效的方式。它只字未提一个资产群如何从一个 TLS 1.2 端点走到一个混合端点。

第 28 章沿用第 25 章盘点中的同一个 `tls_endpoint_api` 触点，把它作为一项有截止期限的运维来运行。它评估路径中哪些组件已经支持 X25519MLKEM768，配置服务器，并逐步推广该变更，在每个阶段观察三个信号，并从连接日志中读取 NamedGroup 汇总来了解采纳情况。它的密码分析一节刻意不重复本章。组合器层面的表面在这里已经确定。第 28 章增添的内容位于群列表层面，那里的问题是资产群对外宣告什么，而不是秘密如何组合。

本章的签名那一半另作他处。复合签名在证书有意义的地方就有意义，因此第 29 章在 PKI 与代码签名的情境中接续 `id-MLDSA65-Ed25519-SHA512`，包括本章权衡一节仅点名的全链成本。

## <a id="exercises"></a>练习

1. 把代码块 2 中先拼接再 HKDF 的组合器替换为一个形如 `HKDF(ss_a || ss_b, label) XOR HKDF(ss_b || ss_a, label)` 的对偶 PRF 组合器。验证往返仍然一致。Bindel 等人 2019 年的论证是否仍然适用？引用具体结果。
2. 把 SLH-DSA-SHA2-128s（National Institute of Standards and Technology, 2024c）作为第三个签名组件加入代码块 3 的 AND 模式复合方案。按 FIPS 205 Table 2，SLH-DSA-SHA2-128s 的签名为 7,856 字节。编写组合后的签名与验证函数，并计算新的复合签名大小。
3. 编写一个线上格式解析器，接收一个 1216 字节的 ClientHello X25519MLKEM768 keyshare，并把它拆分为 ML-KEM-768 封装密钥（1184 字节）和 X25519 公钥（32 字节）。拒绝任何长度不是 1216 的输入。
4. 一个部署宣告了两个受支持的 NamedGroup：`X25519`（0x001D）和 `X25519MLKEM768`（0x11EC）。网络上的攻击者从 ClientHello 中剥离 X25519MLKEM768。描述哪一种完整性机制（TLS 1.3 转录哈希、RFC 7696 §2.4，或两者皆非）阻止客户端接受仅 X25519 的回退。引用相关章节。
5. 从第 26 章的六个架构领域中，选出一个混合 KEM 是直接缓解措施的领域，以及一个不是的领域。解释原因，并参照第 26 章的具体小节。
6. 代码块 4 展示了两个 X25519 share 派生出一个密钥。把它转化为针对该包的攻击：从 `solutions/ch27-hybrid` 中的 `hybrid_kem_encaps` 取一个密文作为 IND-CCA 挑战，并在一个不同的密文上以一次对 `hybrid_kem_decaps` 的调用恢复其密钥。然后修改该包的 `_combine`，使组件密文进入派生（正如 Bindel 等人所分析的构造那样），并进行同样的调用。每个结果对“至少一个成立”性质说明了什么，而两者都没有说明什么？

这些练习的完整解答与编辑说明见[附录 D，第 27 章](../appendix-d-solutions/ch27)。另有一条独立轨道，用于重建而非阅读：`exercises/ch27-hybrid` 包把本章所教的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch27`，对照证明参考实现的那个套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-adrianetal2015logjam"></a>Adrian, D., Bhargavan, K., Durumeric, Z., Gaudry, P., Green, M., Halderman, J. A., Heninger, N., Springall, D., Thomé, E., Valenta, L., VanderSloot, B., Wustrow, E., Zanella-Béguelin, S., &amp; Zimmermann, P. (2015). Imperfect Forward Secrecy: How Diffie-Hellman Fails in Practice. *Proceedings of the 22nd ACM SIGSAC Conference on Computer and Communications Security (CCS 2015)*, 5–17. [https://doi.org/10.1145/2810103.2813707](https://doi.org/10.1145/2810103.2813707)
- <a id="bib-nist_sp800_56c_rev2"></a>Barker, E., Chen, L., &amp; Davis, R. (2020). *Recommendation for Key-Derivation Methods in Key-Establishment Schemes*. NIST Special Publication 800-56C, Revision 2. [https://doi.org/10.6028/NIST.SP.800-56Cr2](https://doi.org/10.6028/NIST.SP.800-56Cr2)
- <a id="bib-rfc9180"></a>Barnes, R., Bhargavan, K., Lipp, B., &amp; Wood, C. A. (2022). *Hybrid Public Key Encryption*. IETF RFC 9180. [https://doi.org/10.17487/RFC9180](https://doi.org/10.17487/RFC9180)
- <a id="bib-supercop_amd64hertz_2026"></a>Bernstein, D. J., &amp; Lange, T. (2026). *eBACS: ECRYPT Benchmarking of Cryptographic Systems, SUPERCOP results for amd64-hertz (AMD Ryzen 7 7700, Zen 4)*. eBACS amd64-hertz results, sign, kem and dh pages; supercop-20260831, read 14 September 2026. [https://bench.cr.yp.to/results-sign/amd64-hertz.html](https://bench.cr.yp.to/results-sign/amd64-hertz.html)
- <a id="bib-bindelbrendelfischlinetal2019"></a>Bindel, N., Brendel, J., Fischlin, M., Goncalves, B., &amp; Stebila, D. (2019). Hybrid Key Encapsulation Mechanisms and Authenticated Key Exchange. *Post-Quantum Cryptography (PQCrypto 2019)*, *11505*, 206–226. [https://doi.org/10.1007/978-3-030-25510-7\_12](https://doi.org/10.1007/978-3-030-25510-7_12)
- <a id="bib-rfc9955"></a>Bindel, N., Hale, B., Connolly, D., &amp; Driscoll, F. (2026). *Hybrid Signature Spectrums*. IETF RFC 9955. [https://doi.org/10.17487/RFC9955](https://doi.org/10.17487/RFC9955)
- <a id="bib-rfc9794"></a>Driscoll, F., Parsons, M., &amp; Hale, B. (2025). *Terminology for Post-Quantum Traditional Hybrid Schemes*. IETF RFC 9794. [https://doi.org/10.17487/RFC9794](https://doi.org/10.17487/RFC9794)
- <a id="bib-giaconheuerpoettering2018"></a>Giacon, F., Heuer, F., &amp; Poettering, B. (2018). KEM Combiners. *Public-Key Cryptography (PKC 2018)*, *10769*, 190–218. [https://doi.org/10.1007/978-3-319-76578-5\_7](https://doi.org/10.1007/978-3-319-76578-5_7)
- <a id="bib-rfc7696"></a>Housley, R. (2015). *Guidelines for Cryptographic Algorithm Agility and Selecting Mandatory-to-Implement Algorithms*. IETF RFC 7696 (BCP 201). [https://doi.org/10.17487/RFC7696](https://doi.org/10.17487/RFC7696)
- <a id="bib-ianatlsnamedgroups"></a>IANA. (2026). *Transport Layer Security (TLS) Parameters: Supported Groups*. IANA registry tls-parameters-8 (Supported Groups). [https://www.iana.org/assignments/tls-parameters/tls-parameters.xhtml#tls-parameters-8](https://www.iana.org/assignments/tls-parameters/tls-parameters.xhtml#tls-parameters-8)
- <a id="bib-rfc8032"></a>Josefsson, S., &amp; Liusvaara, I. (2017). *Edwards-Curve Digital Signature Algorithm (EdDSA)*. IETF RFC 8032. [https://doi.org/10.17487/RFC8032](https://doi.org/10.17487/RFC8032)
- <a id="bib-rfc5869"></a>Krawczyk, H., &amp; Eronen, P. (2010). *HMAC-based Extract-and-Expand Key Derivation Function (HKDF)*. IETF RFC 5869. [https://doi.org/10.17487/RFC5869](https://doi.org/10.17487/RFC5869)
- <a id="bib-draftietftlsecdhemlkem"></a>Kwiatkowski, K., Kampanakis, P., Westerbaan, B., &amp; Stebila, D. (2026). *Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms for TLS 1.3*. RFC 10024. [https://doi.org/10.17487/RFC10024](https://doi.org/10.17487/RFC10024)
- <a id="bib-rfc7748"></a>Langley, A., Hamburg, M., &amp; Turner, S. (2016). *Elliptic Curves for Security*. IETF RFC 7748. [https://doi.org/10.17487/RFC7748](https://doi.org/10.17487/RFC7748)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024a). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024b). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024c). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-ounsworthpqcompositesigs"></a>Ounsworth, M., Gray, J., Pala, M., Klaussner, J., &amp; Fluhrer, S. (2026). *Composite Module-Lattice-Based Digital Signature Algorithm (ML-DSA) for use in X.509 Public Key Infrastructure*. IETF Internet-Draft, draft-ietf-lamps-pq-composite-sigs-19. [https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/](https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/)
- <a id="bib-rfc9846"></a>Rescorla, E. (2026). *The Transport Layer Security (TLS) Protocol Version 1.3*. RFC 9846. [https://doi.org/10.17487/RFC9846](https://doi.org/10.17487/RFC9846)
- <a id="bib-rfc9954"></a>Stebila, D., Fluhrer, S., &amp; Gueron, S. (2026). *Hybrid Key Exchange in TLS 1.3*. IETF RFC 9954. [https://doi.org/10.17487/RFC9954](https://doi.org/10.17487/RFC9954)

---

**← 上一页：** [第 26 章：密码敏捷性](ch26-crypto-agility) ｜ **下一页：** [第 28 章：TLS 1.3 迁移](ch28-tls-migration) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
