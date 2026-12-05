---
title: Chapter-29-PKI-and-Code-Signing
parent: Part-5-Migration-and-Deployment
---

# <a id="_top"></a>第 29 章：PKI 与代码签名

[首页](../index) › [第五部分：迁移与部署](index) › 第 29 章：PKI 与代码签名

## 本页目录

- [一个必须在 2033 年前迁移的 jwt\_signing 接触点](#a-jwt_signing-touchpoint-that-must-move-by-2033)
- [X.509 签名字段与 JWKS 密钥](#x509-signature-fields-and-jwks-keys)
- [分步部署](#step-by-step-deployment)
  - [CA 层级迁移](#ca-hierarchy-migration)
  - [JWKS 与 JWT 迁移](#jwks-and-jwt-migration)
  - [代码签名流水线](#code-signing-pipeline)
  - [弃用与兼容窗口](#deprecation-and-compatibility-windows)
- [密码分析：证书链伪造、算法降级与叶节点复用](#cryptanalysis-certificate-chain-forgery-algorithm-downgrade-and-leaf-reuse)
- [权衡](#tradeoffs)
- [第 29 章的终点与第 30 章的起点](#where-chapter-29-ends-and-chapter-30-picks-up)
- [练习](#exercises)
- [参考文献](#references)

将生产 PKI 迁移到后量子签名，会替换链根及其下的每一张证书。信任路径中的每张证书、每个签发令牌的 JWKS kid，以及每个验证固件映像的代码签名密钥，都是用运营者必须选择的算法签署的产物。Ed25519+ML-DSA-65 复合签名构造与 AND 模式验证规则在第 27 章推导。本章给出运营者的操作手册，用于在证书层级、JWKS 轮换和代码签名流水线上使用该构造的生产部署。

本章所缓解的威胁是证书链伪造。一旦存在大规模量子计算机，拥有它的攻击者就能伪造 RSA-2048 和 ECDSA-P256 签名。届时仍在使用的仅经典链，在其每张已部署叶证书剩余的整个有效期内都可被伪造。会话机密性见第 28 章。存储密码哈希与 webhook HMAC 不在本章范围内。本章的运维工具位于 [`solutions/ch29-pki/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch29-pki)。

## <a id="a-jwt_signing-touchpoint-that-must-move-by-2033"></a>一个必须在 2033 年前迁移的 `jwt_signing` 接触点

第 25 章的 CBOM 将 `jwt_signing` 记录为 RS256（RSA-2048 与 SHA-256），于 2023-01-10 部署，量子状态为 `vulnerable`。其接触点模式没有轮换字段，因此本章为该密钥假定 90 天的轮换节奏，并将该假设作为本章自身的假设。组织的内部政策为所有签名接触点的后量子迁移设定 2033 年截止日期。有三个外部锚点靠近该日期，它们来自三份不同文件。这些文件是英国 NCSC 的迁移时间线（UK National Cyber Security Centre, 2025）、NSA 2022 年 9 月的 CNSA 2.0 咨询（US National Security Agency, 2022），以及包含国家安全系统（NSS）CNSSP 15 门槛的 CNSA 2.0 FAQ（US National Security Agency, 2026）。第 30 章的上下文一节给出了它们的日期及各自适用范围。

本章运行示例中的迁移目标是 ML-DSA-65，作为通用企业配置的长期终态，并以 Ed25519+ML-DSA-65 作为过渡期原语（第 27 章）。与 CNSA 对齐的 NSS 部署则按第 25 章确定的 CNSA 2.0 算法套件，改用 ML-DSA-87。

固件签名是次要场景。2026 年出厂引导加载程序的设备到 2040 年可能仍在运行。其签名密钥必须比部署中其他所有产物存活更久。NSA CNSA 2.0 将 LMS 和 XMSS 列为 NSS 上固件推荐的后量子签名，前提是有状态的计数器管理在操作上可行。该 FAQ 将其限制为单树变体，并直接禁止多树 HSS 和 XMSS-MT（US National Security Agency, 2026）。NIST SP 800-208 规定了操作约束（Cooper et al., 2020）。经验证的 ML-DSA-87 也在 CNSA 2.0 下获批用于签名用例，可能适用于 NSS 上更高容量或分布式的软件签名部署。对于轮换较短的商业非 NSS 软件签名，本章选择 SLH-DSA（FIPS 205（National Institute of Standards and Technology, 2024b）），它在整个构建资产群中无需管理计数器。

固件签名适用两个不同的 2030 年日期，二者不可互换。2022 年 9 月的咨询建议到 2030 年将所有已部署的软件和固件迁移到 CNSA 2.0 签名，其预期时间表将签名的 CNSA 2.0 独占使用也定在同一年（US National Security Agency, 2022 第 5、6 页）。FAQ 的 2030 年 12 月 31 日涵盖的不止签名：它是所有无法支持 CNSA 2.0 的设备和服务的淘汰日期（US National Security Agency, 2026）。CNSSP 15 使该淘汰具有约束力（除其例外情况外），且不设签名专用日期，尽管自 2027 年 1 月 1 日起，它已要求每个以密码方式保护更新的新产品或服务使用 CNSA 2.0（Committee on National Security Systems, 2024, para. 18）。因此，仅以 FAQ 为来源的迁移计划只会看到具有约束力的日期，而错过咨询中的签名目标。

## <a id="x509-signature-fields-and-jwks-keys"></a>X.509 签名字段与 JWKS 密钥

X.509 v3 证书是由三个字段组成的 SEQUENCE：内部的 `tbsCertificate`、外部的 `signatureAlgorithm` AlgorithmIdentifier，以及外部的 `signatureValue` BIT STRING（RFC 5280 §4.1.1.2 和 §4.1.1.3（Cooper et al., 2008））。签名字节位于 `signatureValue` 中，而不是 `TBSCertificate` 内部的 `signature` 字段。该内部字段本身是一个 AlgorithmIdentifier，必须等于外部的 `signatureAlgorithm`（§4.1.2.3）。链验证（§6）在颁发者公钥下验证每张证书的 `signatureValue` 对 DER 编码的 `tbsCertificate` 的签名，一直走到信任锚。DER 是 Distinguished Encoding Rules，即 ASN.1 对给定值所允许的唯一规范字节编码，正是它使证书字节足够可复现以便签名。更改签名方案意味着重新签发路径中每张 `signatureAlgorithm` 必须携带新对象标识符的证书，该对象标识符是标准机构为算法分配的带点十进制名称。

JWK（RFC 7517 §4（Jones, 2015b））是一个 JSON 对象，其 `kty` 成员指定密钥类型，其 `kid`（§4.5）是 JWT 头部所指向的不透明标识符。JWKS（§5）是一个 JSON 对象，其必需的 `keys` 成员持有一个 JWK 数组。JWT 签名输入是 ASCII 字符串 `base64url(header).base64url(payload)`（RFC 7515 §5.1（Jones et al., 2015））。签名作为以点分隔的第三部分。

Ed25519+ML-DSA-65 复合签名构造在第 27 章定义。AND 模式规则（两个组件都必须验证）在此沿用。X.509 编码在 `draft-ietf-lamps-pq-composite-sigs` 中规定（第 27 章确定为修订版 -19）（Ounsworth et al., 2026）。Ed25519 + ML-DSA-65 复合方案的 LAMPS 标识符为 `id-MLDSA65-Ed25519-SHA512`，OID 为 `1.3.6.1.5.5.7.6.48`（第 27 章锁定的值）。LAMPS 工作组的职责范围是 PKIX 和 S/MIME，而非 JOSE。该草案涵盖 X.509 和 PKIX，并将 CMS 内的使用留给单独的规范（Ounsworth et al., 2026, sec. 5）。RFC 9881（2025 年 10 月）使用 NIST 在其计算机安全对象注册表（CSOR）中注册的 OID 规定了 X.509 中的 ML-DSA（Massimo et al., 2025）：`id-ml-dsa-65` 为 `2.16.840.1.101.3.4.3.18`。RFC 9909（2025 年 12 月）为 SLH-DSA 做了同样的事，复现了 CSOR 标识符（Bashiri et al., 2025）：`id-slh-dsa-sha2-128s` 为 `2.16.840.1.101.3.4.3.20`。XMSS 和 SLH-DSA 分别在第 15 章和第 17 章讨论。

单 ML-DSA 现已在 RFC 9964（2026 年 5 月）中拥有最终确定的 JOSE 与 COSE 序列化（Prorock &amp; Steele, 2026）：AKP（Algorithm Key Pair）JWK 密钥类型，带有 `ML-DSA-44`、`ML-DSA-65` 和 `ML-DSA-87` 算法标识符。复合 ML-DSA + Ed25519 在 JOSE 中仍处于草案级别：`draft-ietf-jose-pq-composite-sigs` 在其 §7.1.5 中请求注册 `ML-DSA-65-Ed25519`，但在修订版 -05（2026 年 10 月 8 日）时处于 IESG 状态“I-D Exists”，在流程中早于 LAMPS X.509 草案（Prabel et al., 2026）。因此，下文 JWKS 片段中使用的 `OKP-COMPOSITE` `kty` 和 `Ed25519+ML-DSA-65` `alg` 值仅对部署自有 JWKS 具有示例意义，并不能跨 JOSE 库互操作。采用最终的 JOSE 配置档案将不止是改标识符。其示例将序列化的复合公钥放在 `AKP` 密钥的单个 `pub` 成员中，而不是两个分别命名的成员中，因此密钥模式会随名称一起改变。

关于命名的一点说明。本章在正文和 JWKS 的 `alg` 值中将该构造写作 `Ed25519+ML-DSA-65`，遵循运营者在已部署 JWKS 字段中所见的经典在前的阅读顺序。LAMPS 和 JOSE 草案则先命名 ML-DSA 组件：LAMPS X.509 标识符中为 `id-MLDSA65-Ed25519-SHA512`，JOSE 复合草案中为 `ML-DSA-65-Ed25519`。两种顺序指代同一构造，差异在名称而非字节。LAMPS 草案的 §4.1 将复合公钥序列化为 `mldsaPK || tradPK`（Ounsworth et al., 2026），这正是第 27 章组合器实现的顺序，也是下文 JWKS 片段切分的顺序。

## <a id="step-by-step-deployment"></a>分步部署

可运行包位于 [`solutions/ch29-pki/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch29-pki)。

### <a id="ca-hierarchy-migration"></a>CA 层级迁移

三层 PKI（根、中间、叶）根据哪个颁发者最先拥有具备 PQ 能力的签名流水线而自下而上或自上而下迁移。常见情形是自上而下。根证书颁发机构（CA）向自己签发一张新的自签名证书，其 `signatureAlgorithm` 为复合 OID。中间 CA 在新根之下以复合签名重新签发。叶证书由中间 CA 以复合签名签发。现有 RSA 或 ECDSA 叶证书在新根出现后继续针对旧根验证，直至过期；新叶证书针对新根验证。

大小影响是链上复合签名大小的总和。Ed25519 为 64 字节；ML-DSA-65 为 3309 字节（FIPS 204 表 2（National Institute of Standards and Technology, 2024a））；Ed25519+ML-DSA-65 复合签名为 3373 字节。将根、中间和叶计为 PKI 清单，得到三个复合签名：10119 个签名字节。在典型的 TLS 握手中，根是信任锚（RFC 5280 §6.1），不在线路上传输。因此，一条只含一个中间 CA 的传输链只携带叶证书和中间证书：两个复合签名，即 6746 个签名字节，再加上它们的 `SubjectPublicKeyInfo`、扩展和 DER 开销。

经典基线是三个 RSA-2048 签名共 768 字节，以及三个 ECDSA-P256 签名原始约 192 字节、DER 编码后最多约 216 字节。DER 形式编码 `Ecdsa-Sig-Value ::= SEQUENCE { r INTEGER, s INTEGER }`（RFC 3279 §2.2.3（Polk et al., 2002）），每个签名最多约 72 字节。这些仅为签名字节。完整证书链还要加上 `SubjectPublicKeyInfo`、扩展和有效期字段。仅三个 ML-DSA-65 公钥就贡献约 5856 字节（FIPS 204 表 2：每把密钥 1952 B），尚未计入 DER 开销。

Cloudflare 的 2025 年后量子回顾给出了这在公共 Web 上代价几何的数字。首次访问 Cloudflare 博客会发送五个签名和两把公钥：证书链上两个，叶密钥在 CertificateVerify 中对 TLS 转录签名一个，另有来自证书透明度的两个签名证书时间戳（SCT）（Westerbaan, 2025）。2025 年 10 月中位链压缩后为 3.2 kB（Westerbaan, 2025）。他们 2021 年用人为放大的链做的实验发现，部分客户端和中间盒在超过 10 kB 时会出故障，且由于初始拥塞窗口，性能在同一点急剧下降（Westerbaan, 2025）。

上面计算的 10119 个签名字节是三层清单总量而非线路总量，因为根证书及其自签名不会被发送。一条单中间链实际发送的内容已超过 10 kB 阈值。它的两个复合签名和两把复合公钥（每把 1952 + 32 = 1984 字节）合计为 2 × 3373 + 2 × 1984 = 10,714 字节，尚未计入任何扩展或 DER 开销。精确差值取决于部署，应针对你的流量基线进行测量。

链分析器是运营者分类处理的第一道工具：给定一条叶在前的链，它将每个 `signatureAlgorithm` 归类为经典、单 PQ 或复合，并标记整条链的姿态。后量子叶节点之上的经典链接是需要标记的部署缺陷：伪造该经典链接的攻击者会传递性地伪造叶证书。然而在推广期间，链可以是过渡性的混合状态（例如，在叶证书重新签发仍在进行时，复合中间 CA 之下仍是经典叶节点）。分析器会区分该情形与缺陷情形，而不是将两者都归并成“混合”。

```python
# Block 1: pedagogical slice of pki_migration.chain_analyzer.analyze_chain (stdlib only).
CLASSICAL = {
    "1.2.840.113549.1.1.11",  # sha256WithRSAEncryption (RFC 8017)
    "1.2.840.10045.4.3.2",    # ecdsa-with-SHA256 (RFC 5758); P-256 default
    "1.2.840.10045.4.3.3",    # ecdsa-with-SHA384 (RFC 5758); P-384 default
    "1.3.101.112",            # id-Ed25519 (RFC 8410)
}
SINGLE_PQ = {
    "2.16.840.1.101.3.4.3.18",  # id-ml-dsa-65 (RFC 9881)
    "2.16.840.1.101.3.4.3.20",  # id-slh-dsa-sha2-128s (RFC 9909)
}
COMPOSITE = {
    "1.3.6.1.5.5.7.6.48",       # id-MLDSA65-Ed25519-SHA512 (Ch 27-settled)
}


def classify(oid):
    if oid in CLASSICAL:
        return "classical"
    if oid in SINGLE_PQ:
        return "single-pq"
    if oid in COMPOSITE:
        return "composite"
    return "unknown"


def analyze(chain):
    # chain is leaf-first: chain[0] is the leaf, chain[-1] is the root.
    classes = tuple(classify(oid) for oid in chain)
    unique = set(classes)
    if not classes:
        return classes, "empty"
    if "unknown" in unique:
        return classes, "unknown-oid-present"
    if unique == {"classical"}:
        return classes, "classical-only"
    if unique == {"single-pq"}:
        return classes, "single-pq-only"
    if unique == {"composite"}:
        return classes, "composite-only"
    leaf = classes[0]
    if leaf in {"composite", "single-pq"} and "classical" in unique:
        return classes, "mixed-classical-above-pq-leaf"   # deployment bug
    return classes, "mixed-transition"                    # rollout in progress


good = [
    "1.3.6.1.5.5.7.6.48",       # leaf, composite
    "1.3.6.1.5.5.7.6.48",       # intermediate, composite
    "1.3.6.1.5.5.7.6.48",       # root, composite
]
bug = [
    "1.3.6.1.5.5.7.6.48",       # leaf, composite
    "1.2.840.113549.1.1.11",    # intermediate, classical (RSA-SHA256)
    "1.3.6.1.5.5.7.6.48",       # root, composite
]
rollout = [
    "1.2.840.10045.4.3.2",      # leaf, classical (ECDSA-P256/SHA-256)
    "1.3.6.1.5.5.7.6.48",       # intermediate, composite
    "1.3.6.1.5.5.7.6.48",       # root, composite
]


print("good:", analyze(good)[1])
print("bug:", analyze(bug)[1])
print("rollout:", analyze(rollout)[1])
# ==> good: composite-only
# ==> bug: mixed-classical-above-pq-leaf
# ==> rollout: mixed-transition
```

本章打印的每个 Python 代码块也是配套仓库中 `chapter-code/ch29/` 下的独立文件，每块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆与环境。

`mixed-classical-above-pq-leaf` 是分析器存在所要捕获的部署缺陷：复合叶节点之上若有一条经典链接，则该叶节点可通过该经典链接被伪造。`mixed-transition` 是重新签发期间合法的推广状态，此时叶证书尚未升级，但更高层链接已经升级。完整包为每个证书引用携带 subject 和 issuer，并按叶在前顺序报告每个证书的类别以及判定结果。执行全资产群扫描的运营者可以从链中的位置读出出问题的层。

![带复合签名槽的三层 PKI 链](../figures/ch29-fig1.svg)

*图 29.1. 审计一条链是否已正确迁移。依赖方验证的每个签名——此处是中间证书与叶证书的签名——都必须在其 `signatureAlgorithm` 中携带复合 OID，而信任锚自身的密钥（保存在信任存储中）必须是复合密钥：根的自身签名在路径验证中不被验证（RFC 5280 §6.1），故仅作为该密钥的常规容器绘出。后量子叶节点之上的经典链接会击破其下叶节点，并标志一个待修复的部署缺陷。合法的过渡模式恰好相反：在重新签发期间，经典叶节点仍处于复合中间 CA 之下。底部的字节大小键显示累计链成本：在 Ed25519+ML-DSA-65 下为 10119 B，而在 ECDSA-P256 下 DER 编码约 216 B，仅计签名。*

生产级分析器必须检查每张证书的两个字段，而不是一个。`signatureAlgorithm` 字段说明证书如何签名；`SubjectPublicKeyInfo` 字段（RFC 5280 §4.1.2.7（Cooper et al., 2008））说明将用哪把密钥验证其任何子证书。如果 CA 自身的签名密钥是经典的（RSA、ECDSA 或 Ed25519），那么对 CA 证书的 PQ 或复合签名并不能使该子树具备量子安全性。未来从经典公钥恢复出 CA 私钥的量子攻击者，可以在该 CA 下签发新的子证书。上面的教学切片只检查 `signatureAlgorithm`。位于 `solutions/ch29-pki/` 的可运行包经过结构化设计，使部署可以用并行的 `SubjectPublicKeyInfo` 审计来扩展每证书报告，标记任何公钥算法为经典的 CA，无论其自身证书上的签名如何。

### <a id="jwks-and-jwt-migration"></a>JWKS 与 JWT 迁移

JWKS 迁移是一次 kid 轮换。端点起初在其 JWKS 中只有一个 kid，其 `kty` 为 `RSA`、`alg` 为 `RS256`（Jones, 2015a）。迁移在第一个 kid 旁边发布第二个 kid，其密钥材料是 Ed25519+ML-DSA-65 复合公钥。在切换窗口期间，端点用复合 kid 签发新的 JWT，同时仍用任一 kid 验证旧 JWT。一旦流通中没有活动令牌仍引用旧 RSA kid，就将其退役。

两 kid 端点的 JWKS 是一个在 `keys` 下有两个条目的 JSON 文档。验证者从 JWT 头部读取 kid，查找匹配条目，从复合 JWK 重建 `pk = mldsa_pk || ed_pk`，并将 `(pk, signed, sig)` 交给第 27 章的 `composite_sig_verify`。完整包运行 AND 模式检查；下面的切片隔离查找与密钥重建路径。

```python
# Block 2: pedagogical slice of pki_migration.jwks_verifier.verify_composite_jwt (stdlib only).
import base64
import json


COMPOSITE_KTY = "OKP-COMPOSITE"
COMPOSITE_ALG = "Ed25519+ML-DSA-65"


def b64url_decode(s):
    pad = (-len(s)) % 4
    return base64.urlsafe_b64decode(s + ("=" * pad))


def find_jwk(jwks, kid):
    for jwk in jwks["keys"]:
        if jwk.get("kid") == kid:
            return jwk
    raise KeyError(f"no JWK with kid={kid!r}")


def resolve_composite(jwt_compact, jwks):
    parts = jwt_compact.split(".")
    if len(parts) != 3:
        raise ValueError("JWT must have three dot-separated parts")
    header_b64, payload_b64, sig_b64 = parts
    header = json.loads(b64url_decode(header_b64))
    kid = header.get("kid")
    if kid is None:
        raise ValueError("JWT header missing 'kid'")
    jwk = find_jwk(jwks, kid)
    if jwk.get("kty") != COMPOSITE_KTY:
        raise ValueError(f"kid={kid!r} kty is not {COMPOSITE_KTY}")
    if jwk.get("alg") != COMPOSITE_ALG or header.get("alg") != COMPOSITE_ALG:
        raise ValueError(f"alg mismatch: jwk={jwk.get('alg')!r} header={header.get('alg')!r}")
    pk = b64url_decode(jwk["mldsa_pk"]) + b64url_decode(jwk["ed_pk"])
    signed = f"{header_b64}.{payload_b64}".encode("ascii")
    return pk, signed, b64url_decode(sig_b64)


jwks = {
    "keys": [
        {"kty": "RSA", "alg": "RS256", "kid": "rs256-2023", "n": "AA", "e": "AQAB"},
        {"kty": COMPOSITE_KTY, "alg": COMPOSITE_ALG, "kid": "composite-2026",
         "mldsa_pk": "AA", "ed_pk": "AA"},
    ],
}
# header = {"kid":"composite-2026","alg":"Ed25519+ML-DSA-65"}
jwt = ("eyJhbGciOiJFZDI1NTE5K01MLURTQS02NSIsImtpZCI6ImNvbXBvc2l0ZS0yMDI2In0"
       ".eyJzdWIiOiJhIn0.AA")


pk, signed, sig = resolve_composite(jwt, jwks)
print("pk len:", len(pk), "signed len:", len(signed), "sig len:", len(sig))
# ==> pk len: 2 signed len: 83 sig len: 1
```

kid `rs256-2023` 是迁移前的经典签名者；`composite-2026` 是新的复合签名者。验证者依据 `kty` 与 `alg` 进行分派。它要求 JWK 声明 `kty = OKP-COMPOSITE` 和 `alg = Ed25519+ML-DSA-65`，并要求 JWT 头部声明相同的 `alg`。然后它重建 `pk = mldsa_pk || ed_pk`（上面命名说明中锁定的 LAMPS §4.1 顺序），并将 `(pk, signed, sig)` 交给第 27 章的 `composite_sig_verify`，后者运行 AND 模式检查。示例中的 `"AA"` JWK 字段是玩具填充值。真实的 Ed25519 公钥为 32 字节，真实的 ML-DSA-65 公钥为 1952 字节，真实的复合签名为 3373 字节。

两个组件以分别命名的成员发布，而不是一个拼接的 blob，因此不是此验证者的使用方也能读取任一组件而无需知道另一组件的长度。该性质仅当每个成员携带其名称所述内容时才成立：`mldsa_pk` 是前部 1952 字节，`ed_pk` 是尾部 32 字节。在错误偏移处切分仍能往返，因为验证者会精确重组它所切分的内容，因此往返测试无法检测这种错标，而已发布的 JWKS 会在两个名称下通告错误的字节。

令牌颁发者在配置的日期切换到新 kid。验证者在重叠窗口期间接受两个 kid。只有在旧 kid 下签发的最长寿命令牌过期后，才从 JWKS 中移除旧 kid。设签发间隔为 $R$、最大令牌生存期为 $T$，则某个 kid 的验证密钥必须在其首次签发后的最长 $R + T$ 时间内保留在 JWKS 中。在切换后，它与下一个 kid 最多重叠 $T$。两个区间之间的间隔就是 SP 800-57 第 1 部分 §5.3.4 为签名密钥对规定的发起方使用期与接收方使用期之分：私钥在公钥停止验证之前就停止签名（Barker, 2020）。90 天 kid 节奏配合 30 天最大令牌生存时间（TTL）是部署惯例而非标准指导：§5.3.6 建议私签名密钥使用一至三年，而该文件对令牌生存期只字未提。

![JWKS kid 轮换：从 RS256 到 Ed25519+ML-DSA-65](../figures/ch29-fig2.svg)

*图 29.2. JWKS kid 轮换的阶段推进决策指南。一旦复合 kid 发布且颁发者已配置使用它，便从阶段 1 推进到阶段 2。阶段 2 与阶段 3 发布相同的 JWKS，仅在退出标准上不同。阶段 2 在复合签名流水线报告绿色时结束；阶段 3 在 `rs256-2023` 下签发且仍在 TTL 内的令牌不再存在时结束。阶段 4 是 RS256 kid 离开 JWKS 的阶段。若验证成功率跌破 99.9% 阈值（红色虚线，沿用自第 28 章），则回滚到较早阶段。*

JOSE 已在 RFC 9964 中最终确定单 ML-DSA 序列化（Prorock &amp; Steele, 2026），但尚未最终确定复合 ML-DSA + Ed25519。上面的 JWKS 片段由部署自有。发布它的端点为 `kty` 加版本（例如 `OKP-COMPOSITE-v1`），使两种格式在迁移期间可区分。这并不会让迁移变成一次改名。草案复合配置档案将复合公钥放在 `AKP` 密钥的单个 `pub` 成员中，因此验证者需要适配器而不是查找表条目。新签发的令牌需要自己的过渡：受保护的头部是 JWS 签名输入的一部分，因此 `alg` 改变的令牌必须重新签名（Jones et al., 2015）。

JWT 签名密钥只有在 JWKS 分发或其签名密钥自身的证书绑定到该 PKI 时，才继承 PKI 根的信任。许多部署反而直接信任 JWKS URL、配置包或服务网格身份。在这些情况下，迁移目标是验证者配置的信任源，而不是签署 TLS 证书的 X.509 CA 层级。上述 kid 轮换流程适用于任一信任模型。

### <a id="code-signing-pipeline"></a>代码签名流水线

固件签名是 PKI 迁移中最困难的部署约束。在现场启动已签名映像、且无法轮换其信任根的设备，必须针对一种在设备寿命结束时仍未攻破的签名方案进行验证。LMS 和 XMSS 是 SP 800-208 §1.1 列为恰好适合此配置档案的两个获批有状态签名族：近期部署、长寿命、设备出厂后没有实际办法更换验证者（Cooper et al., 2020）。两者都是有状态基于哈希的签名：签名者在每次签名操作中跟踪叶索引，每片叶子携带一把一次性密钥。对同一片叶子下的两条不同消息签名，会使持有两份签名的攻击者能够以计算可行的方式伪造，且无需任何量子能力（SP 800-208 §9.1（Cooper et al., 2020））。

某场景采用哪种算法，取决于它是否为 NSS 部署，以及签名者能否在密钥整个生命周期内保证计数器状态。CNSA 2.0 为长寿命场景推荐经验证的 LMS 或 XMSS。它也批准经验证的 ML-DSA，用于签名策略所需签名数量超过单把 LMS 或 XMSS 密钥合理承载量，或签名分布在开发环境中的情形（Cooper et al., 2020; US National Security Agency, 2026）。

| 场景 | 算法 | 签名 | 它换来的约束 |
| --- | --- | --- | --- |
| 固件签名，NSS | LMS 或 XMSS | 2,500 B（XMSS-SHA2\_10\_256） | 有状态：密钥生命周期内需权威叶计数器 |
| 软件签名，NSS，高容量或分布式签名者 | ML-DSA-87 | 4,627 B | 无状态，但需要经验证的实现 |
| 软件签名，商业（非 NSS） | SLH-DSA | 7,856 B（SLH-DSA-SHA2-128s） | 无状态；被排除在所有 NSS 用途之外 |

XMSS 的大小在 $h = 10$ 时为 2,500 字节，第 15 章已推导，并在 RFC 8391 §5.3.1 表 3 中给出（Hülsing et al., 2018）。ML-DSA-87 的 4,627 字节来自 FIPS 204 表 2（National Institute of Standards and Technology, 2024a）。SLH-DSA 在 FIPS 205 表 2 的十二个参数集中从 7,856 字节（SLH-DSA-SHA2-128s）到 49,856 字节（SLH-DSA-SHA2-256f）不等（National Institute of Standards and Technology, 2024b）。在本章每季度或每年的商业节奏下，更大的签名换来无状态签名的运维简洁性，这正是该场景采用它的原因。CNSA 2.0 FAQ v2.2 明确指出最后一行不能进入 NSS：“尽管 SLH-DSA 基于哈希，它并不属于 CNSA，也未获准在 NSS 的任何用途中使用”（US National Security Agency, 2026）。

> **注意 — 一个草案中的第四选项**
>
> NIST SP 800-230 会为该表增加第四行。其六个参数集（SLH-DSA-SHA2-128/192/256-24 及其 SHAKE 对应项）通过将签名密钥上限设为 $2^{24}$ 次签名，将 1 级签名从 7,856 字节降至 3,856 字节。草案将软件、固件和证书签名列为它的适用情形（Moody &amp; Dang, 2026）。这只是用一种运维义务换取另一种，而非将其消除。该上限不是签名者维护的计数器。它是部署必须论证其在密钥整个生命周期内、在所有共享该密钥的设备上永远不会耗尽的预算。截至 2026 年 10 月 19 日它仍是初始公开草案，因此尚不是运营者可以做出的选择。

LMS 和 XMSS 的运维失效模式有两面。崩溃场景：签名者递增其内存计数器、签名，然后在持久化计数器之前崩溃。随后它从旧索引重启，用同一片叶子对另一条消息签名，从而灾难性地攻陷该密钥。并发签名者场景：两个进程各自读取计数器、各自预留同一个 `next_leaf`、各自用同一把 WOTS+ 密钥对不同消息签名。

两种失效模式有同样的防御，SP 800-208 §8.1 将其表述为规范性计数器规则：密码模块“应递增私钥的叶索引……并在导出签名值或接受另一签名消息请求之前，将递增后的叶索引值存储到非易失性存储中”（Cooper et al., 2020）。在单个排他锁下串行化整个读—检查—递增—持久化序列，每个签名者在其签名步骤开始前都获取该锁。在 WOTS+ 签名步骤运行之前持久化递增后的计数器。这样，签名期间的崩溃会浪费一片叶子，但绝不会复用叶子。

持久化比写入更难。SP 800-208 §9.1 直接点出陷阱：将更新写入文件并不够，因为写入被缓存，而对非易失性内存的实际写入稍后才发生，因此两者之间的崩溃会丢失状态更新。这就是代码块 3 对文件执行 fsync 后再对其父目录执行 fsync，而不是仅仅写入的原因。

§9.1 也点出了生产答案：硬件单调计数器，它保证每次读取时都递增。经验证的部署将计数器保留在硬件模块内：SP 800-208 §8.1 仅在 FIPS 140 第 3 级或更高物理安全的硬件密码模块内验证密钥和签名生成，且私钥材料不可导出（Cooper et al., 2020）。上面引用的计数器规则约束同一模块。

可串行化的数据库事务是经验证硬件模块之外的一种工程替代方案，这也是 `pki_migration` 包自身头部所说；代码块 3 使用对同级锁文件的单个 POSIX 排他锁，作为教学用的本地文件系统替身。在 `pki_migration` 包中，同一把锁守护计数器的创建，因此一次预置运行无法回退签名者已经推进的计数器。POSIX 建议锁不保证在所有网络或分布式文件系统上协调签名者，因此任何跨主机边界的部署都应转向上面的生产模式之一。代码块 3 及其出处 `pki_migration` 包仅适用于 POSIX：`fcntl` 锁定和目录 fsync 没有 Windows 标准库等价物，因此在 Windows 上请在 WSL 下运行它们。

```python
# Block 3: pedagogical slice of pki_migration.xmss_index.durable_xmss_sign (stdlib only, POSIX).
import fcntl
import json
import os
from pathlib import Path


def _read_counter(counter_path):
    raw = counter_path.read_bytes()
    data = json.loads(raw.decode("utf-8"))
    if not isinstance(data.get("next_leaf"), int):
        raise RuntimeError(f"counter missing 'next_leaf' int at {counter_path}")
    if not isinstance(data.get("max_leaf"), int):
        raise RuntimeError(f"counter missing 'max_leaf' int at {counter_path}")
    return data


def _atomic_write(counter_path, state):
    tmp = counter_path.with_suffix(counter_path.suffix + ".tmp")
    raw = json.dumps({"next_leaf": state["next_leaf"],
                      "max_leaf": state["max_leaf"]}).encode("utf-8")
    with tmp.open("wb") as f:
        f.write(raw)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, counter_path)
    dir_fd = os.open(str(counter_path.parent), os.O_DIRECTORY)
    try:
        os.fsync(dir_fd)
    finally:
        os.close(dir_fd)


def burn_next_leaf(counter_path, lock_path):
    # One LOCK_EX covers read, check, increment, write, fsync.
    with lock_path.open("a+b") as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
        data = _read_counter(counter_path)
        if data["next_leaf"] >= data["max_leaf"]:
            raise RuntimeError(f"leaf exhaustion: all {data['max_leaf']} consumed")
        used = data["next_leaf"]
        _atomic_write(counter_path, {"next_leaf": used + 1, "max_leaf": data["max_leaf"]})
        return used


counter = Path("/tmp/ch29-xmss-counter.json")
lock = Path("/tmp/ch29-xmss-counter.lock")
counter.write_text(json.dumps({"next_leaf": 0, "max_leaf": 4}))


used = burn_next_leaf(counter, lock)
print("burned leaf:", used)
print("persisted:", json.loads(counter.read_text()))
counter.unlink()
lock.unlink()
# ==> burned leaf: 0
# ==> persisted: {'next_leaf': 1, 'max_leaf': 4}
```

签名者调用 `burn_next_leaf`，在单个排他锁下预留并持久化下一个索引，然后在锁外对该索引执行 WOTS+ 签名步骤（签名对计数器是只读的）。两步之间的崩溃会浪费一片叶子，但不会复用叶子。第二个并发签名者会在 `LOCK_EX` 处阻塞，直到第一个释放，然后读取已递增的计数器并预留下一个索引。该包包装第 15 章的 `xmss_sign`，为每次调用强制此顺序。

固件签名密钥（包括引导加载程序和安全启动密钥）与区块链验证者集合密钥共享同一运维配置档案。二者都是签名一次、验证多次：运营者在设备制造或验证者集合提交时发布一次公钥，此后每台设备或每个共识客户端在部署寿命的剩余时间内都针对该密钥验证。两种情况下签名延迟预算都很宽裕。每签名数秒对于每季度一次固件发布或硬分叉激活区块是可接受的；逐区块共识与质押签名的延迟预算（第 39 章）要严格几个数量级。字节成本只在发布时发生一次：验证者侧公钥多年存在于引导加载程序映像或共识客户端发布中，而签名在每个发布或每个分叉激活事件时产生。第 39 章梳理共识与质押签名需求；第 41 章梳理硬分叉激活的密码学迁移所需的治理机制。

### <a id="deprecation-and-compatibility-windows"></a>弃用与兼容窗口

退役仅经典链取决于客户端群体。CA 若在其仅经典客户端完成自身迁移之前停止签发经典叶证书，就会破坏这些客户端的 TLS 握手或 JWT 验证。运营者的信号是解析到经典链的验证流量占比。弃用规则：该占比连续四周低于 1%。届时停止新签发，中间证书按其正常时间表到期，根证书被标记为超出策略。

CA/Browser Forum 基线要求治理公开 TLS 证书签发。SC-081v3 投票（2025 年 4 月）将公开受信任 TLS 服务器证书有效期从 398 天缩短：自 2026 年 3 月 15 日起为 200 天，自 2027 年 3 月 15 日起为 100 天，自 2029 年 3 月 15 日起为 47 天（CA/Browser Forum, 2025）。更短的有效期会压缩运营者的弃用窗口：在经典 CA 停止签发前一天签发的 200 天叶证书，200 天后仍在流通。

截至 2026 年 10 月 19 日，基线要求只允许 RSA 和 ECDSA 密钥：其密钥大小规则以“不允许其他算法或密钥大小”结束（CA/Browser Forum, 2026b, sec. 6.1.5）。SC-106 投票（当日一个开放的草案拉取请求）将允许 ML-DSA 密钥和签名，且未指明任何复合算法。其文本称，通过它不会强迫任何根存储运营者接受 ML-DSA（CA/Browser Forum, 2026a）。内部 CA（企业 PKI、设备 PKI）不受基线要求约束，可以按自己的时间表弃用仅经典链。

## <a id="cryptanalysis-certificate-chain-forgery-algorithm-downgrade-and-leaf-reuse"></a>密码分析：证书链伪造、算法降级与叶节点复用

在 PKI 和代码签名层有四种失效模式值得关注。第 27 章的密码分析一节已涵盖复合签名自身的暴露面，此处不再重复。共有三种：组件剥离，即单个组件签名被剥离并被独立验证者接受；使剥离在 ML-DSA 与 Ed25519 两半之间不对称的上下文绑定；以及草案对在复合之外复用组件密钥的规范性禁止。同一节中的 KDF 和共享随机性失效属于 KEM 组合器，不适用于对同一消息代表签署两次的构造。

**证书链伪造。** 能在 CA 密钥大小（RSA-2048、ECDSA-P256、Ed25519）上运行 Shor 算法的量子对手，可以为任意身份伪造链。仍在经典 CA 下验证的每个 TLS 端点、每个代码签名二进制和每个已签名 JWT，在该 CA 部署有效期的剩余时间内都可被伪造。将链迁移到复合或单 PQ 签名，可消除作为唯一信任锚的经典组件，并缓解此威胁。

**经由替代链的算法降级。** 复合证书的 OID 无法在传输途中被交换而不使签名失效，因此现实的降级是*替代链选择*。为同一主体同时签发仅经典链和复合链的 CA，会让依赖方自由验证它首先看到的任一条。控制路径发现（DNS 解析元数据、上游代理、陈旧信任存储、验证器中的经典回退策略）的攻击者，即使复合链可用，也能将依赖方引向经典链。TLS 1.3 转录可防御握手本身期间的路径上篡改（第 28 章）。残余风险存在于 CA 签发策略和验证器算法策略中。

三条规则可覆盖它。一旦复合链部署就绪，不要为同一身份同时签发经典链和复合链。在验证器上强制实施算法策略最低要求（新链要求单 PQ 或复合）。监控证书透明度，查找复合根下意外的经典重新签发。敏捷性原则见第 26 章的治理与政策领域（RFC 7696 §2.4 关于算法迁移（Housley, 2015））。

**LMS 和 XMSS 上的有状态密钥复用。** WOTS+ 密钥是一次性的。SP 800-208 §9.1 说明了复用的后果：一旦攻击者持有同一一次性签名密钥下两条不同消息的签名，“该攻击者以计算可行方式创建伪造就会成为可能”（Cooper et al., 2020）。它引用的分析给出了机制，第 15 章的“叶节点复用”一节在玩具密钥上进行了推演。两份签名在两个位置揭示每条 Winternitz 链。只要某条消息的每个数字（包括校验和）在该位置上达到或超过两份已签名数字中较低者，就可以对该消息签名（Groot Bruinderink &amp; Hülsing, 2018, sec. 5.2）。该攻击不需要量子能力。它是纯粹的运维失效。

SP 800-208 §8.1 直接禁止复用。防御措施正是代码块 3 之前所列的那些：上面引用的 §8.1 计数器规则，以及 §9.1 的崩溃安全持久化和硬件单调计数器（Cooper et al., 2020）。上面的代码块 3 模式是最低要求；由 HSM 支持的单调计数器是生产标准。

**迁移后根证书的失陷。** 后量子根承载与经典根相同的信任重量。每张复合签名证书都通过它验证，每个用其子 LMS/XMSS 树签名的固件映像都可追溯到它，每个在复合 kid 下签发的 JWT 都是其链下的身份声明。密钥保管、HSM 边界、气隙密钥签名仪式以及每次仪式的审计轨迹与经典 PKI 相比没有变化，仍是主要防御。NIST SP 800-57 §5.3 涵盖密码周期选择，§8 涵盖弃用—退役生命周期（Barker, 2020）。

## <a id="tradeoffs"></a>权衡

四个维度刻画了后量子 PKI 与代码签名姿态相对于经典基线的部署成本：

| 维度 | 经典基线 | 后量子目标 | 差值 |
| --- | --- | --- | --- |
| 三层链签名字节 | 原始约 192 B / DER 约 216 B（ECDSA-P256）或约 768 B（RSA-2048） | 约 10119 B（Ed25519+ML-DSA-65 复合） | 签名增加 +9 至 +10 KiB；一旦计入 `SubjectPublicKeyInfo` 和扩展，全链增长更大（Massimo et al., 2025; National Institute of Standards and Technology, 2024a） |
| 叶证书 `signatureAlgorithm` 验证 CPU | RSA-2048 或 ECDSA-P256 验证 | 一次 ML-DSA-65 验证加一次 Ed25519 验证，在实测 x86-64 上成本相当（Dilithium3 行）（Bernstein &amp; Lange, 2026） | 两次同数量级的验证，约为对照 Dilithium3 实测的一次格验证的两倍（Bernstein &amp; Lange, 2026） |
| 固件签名字节 | ECDSA-P256 64 B；Ed25519 64 B | XMSS 2,500 B（h=10，XMSS-SHA2\_10\_256）或 SLH-DSA-SHA2-128s 7,856 B | +2.4 KiB 至 +8 KiB（Cooper et al., 2020; National Institute of Standards and Technology, 2024b） |
| 签名者运维负担 | 无状态经典 | 有状态 LMS/XMSS 或无状态 SLH-DSA（仅商业；SLH-DSA 被排除在 NSS 之外） | 有状态需计数器持久化（Cooper et al., 2020; US National Security Agency, 2026） |

带宽：在后量子尺寸下，复合签名主导 TLS 握手的带宽差值。在线路上传输的是实际发送的链，而不是三层清单。含一个中间 CA 时，即两个 3373 B 的复合签名和两把各 1984 B 的复合公钥（ML-DSA-65 密钥与 Ed25519 密钥拼接）（Ounsworth et al., 2026）：10,714 字节，在计入扩展和每张证书其余部分之前约 10.7 kB 的签名与密钥材料。这会跨越多个 1500 字节 IP 段，而经典尺寸下为一到两个。精确分段数取决于部署，应针对你的流量基线测量。在短寿命连接资产群（移动蜂窝、IoT）上，链每次握手发送一次。会话恢复可将成本摊薄到后续请求中。

CPU：AND 模式复合验证要为两次组件验证付费。在实测 x86-64 上，两者处于同一数量级（Ed25519 验证是一次双标量乘法，RFC 8032 §5.1.7（Josefsson &amp; Liusvaara, 2017），而 Dilithium3 验证的周期成本大致相同（Bernstein &amp; Lange, 2026）），因此复合方案大致使验证工作量翻倍，而不是增加一小笔经典税。FIPS 204 只包含大小参数，不含基准数据。CA 侧签名很少；验证器侧的链验证是热路径。在承诺吞吐量预算之前，应针对部署的具体硬件配置进行测量。

运维：LMS 和 XMSS 需要永久进行权威叶计数器跟踪。NSS 之外的固件签名部署若无法保证每次签名操作都持久化单调计数器，就应使用 SLH-DSA，支付签名大小成本，并接受无状态的权衡。对于 NSS 部署，算法选择不同。CNSA 2.0 为有状态计数器管理可行的长寿命签名推荐按 SP 800-208 使用 LMS 和 XMSS，也批准经验证的 ML-DSA-87 用于更高容量或分布式的软件签名用例。SLH-DSA 不属于 CNSA 2.0，据 CNSA 2.0 FAQ v2.2 未获准用于任何 NSS 用途（US National Security Agency, 2026）。第 30 章的上下文一节给出了 CNSA 2.0 的日期，本章第一节解释了适用于固件签名的两个 2030 年日期为何不可互换。

兼容性：库不解析复合签名 OID 的客户端会把证书视为未知并拒绝验证。它无法“忽略”复合签名并接受叶证书，因为叶证书是端到端以复合方案签名的。过渡期的向后兼容姿态是两种模式之一。*并行链*：CA 为同一主体签发两条链（一条经典、一条复合），依赖方收到能力协商所选的那条（TLS `signature_algorithms` 扩展、JWKS kid 查找）。*交叉签名*：经典中间 CA 的密钥收到第二张证书，由复合根签名。仅经典客户端继续通过中间 CA 原有的经典根签名验证。具备复合感知的客户端通过交叉证书验证到复合根。交叉签名本身是复合的，因此对遗留客户端毫无帮助：经典路径必须已经存在。两种模式都受策略门控。

安全保证的强度只取决于依赖方实际验证的路径。除非所选验证路径上的每个安全关键签名都是 PQ 或复合的，否则混合链姿态不得被描述为完全后量子保护。一旦客户端对复合 OID 的支持达到部署的截止阈值，就退役经典链并移除双路径姿态。

## <a id="where-chapter-29-ends-and-chapter-30-picks-up"></a>第 29 章的终点与第 30 章的起点

本章迁移了三样团队可以自有的东西：证书层级、JWKS 和签名流水线。每一样都得到了一套可由一名运营者执行、另一名运营者验证的决策流程。自上而下重新签发。发布第二个 kid，排空第一个，在最后一个令牌过期时将其移除。预留叶子，持久化它，然后签名。弃用规则甚至简化为一项测量：经典验证流量连续四周低于 1%。

第 30 章是第五部分的项目管理收尾，它一开始就把 `jwt_signing` 放回其来处。它是第 25 章五个接触点之一，与第 28 章落地的 `tls_endpoint_api` 以及两章都未触及的另外三个并列。该计划对照 NCSC 的 2028、2031 和 2035 里程碑，以四个阶段及门控退出标准来安排全部五个。它还增加了这两章从不需要的司法辖区赛道：第 14412 号行政命令和 OMB 备忘录 M-26-15，它们约束 CNSA 2.0 明确未覆盖的美国民用联邦系统。

在那样的规模上，改变的是阻碍者的性质。本章没有任何东西因部署之外的真正原因而失败：计数器要么持久要么不持久，客户端要么解析复合 OID 要么不解析。第 30 章的风险登记册大多是另一种。固件永远不发布有状态密钥材料支持的 HSM，无论其包装器多么正确，都会阻塞 LMS 和 XMSS。刷新周期超过 2030 年的设备群会因与密码学毫无关系的原因错过固件签名截止日期。固件是计划中尾巴最长的部分，原因正是本章开篇所述：那些密钥比部署中其他任何密钥都存活更久。

## <a id="exercises"></a>练习

1. 解析一个 X.509 链夹具（按证书顺序排列的 `signatureAlgorithm` OID 序列），将每张证书归类为经典、单 PQ 或复合。扩展第 29 章的链分析器，标记叶证书为复合但中间或根为经典的链，并附一行修复说明。
2. 为一个通告一个 kid `rs256-2023`（RSA）和一个 kid `composite-2026`（Ed25519+ML-DSA-65）的端点构建 JWKS 片段。使用 `solutions/ch27-hybrid/` 中的 `composite_sig_sign` 在复合 kid 下签署一个 JWT，然后用 `solutions/ch29-pki/` 中的 `verify_composite_jwt` 验证它。报告 JWT 紧凑形式及验证结果。
3. 扩展第 29 章的 XMSS 持久计数器包装器，使调用方可以用 HSM 支持的计数器回调替代文件锁实现。回调的约定是：原子地读取并递增单调计数器，返回递增前的值；任何 HSM 失败时抛出 `RuntimeError`。用 pytest 假件覆盖回调路径。
4. 为一个仅经典的内部 CA 勾画一页弃用运行手册，前提是其复合替代已投入运行。指出经典链已降至弃用阈值以下的信号。指明动作：停止签发，保持中间证书存活直至自然到期，在已知失陷时通过根的 CRL 吊销中间证书并将根从信任存储中移除；CRL 无法吊销为其签名的锚。指明弃用后审计：扫描资产群，查找仍固定于经典根的任何验证器。指明回滚路径：若发现复合链有缺陷，则重新启用经典签发。
5. 从第 26 章的六个架构领域中，选出一个 PKI 推广是直接操作的领域，以及一个与之相邻的领域。引用具体的第 26 章小节并解释原因。

这些练习的完整解答与编辑说明见[附录 D 第 29 章](../appendix-d-solutions/ch29)。另有一条面向重建而非阅读的独立赛道：包 `exercises/ch29-pki` 用占位桩替换了本章讲授的每个函数。运行 `PQC_IMPL=exercises pytest tests/ch29`，用证明参考实现的测试套件为你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-nist_sp800_57"></a>Barker, E. (2020). *Recommendation for Key Management, Part 1: General Revision 5*. NIST Special Publication 800-57 Part 1 Revision 5. [https://doi.org/10.6028/NIST.SP.800-57pt1r5](https://doi.org/10.6028/NIST.SP.800-57pt1r5)
- <a id="bib-rfc9909"></a>Bashiri, K., Fluhrer, S., Gazdag, S.-L., Geest, D. V., &amp; Kousidis, S. (2025). *Internet X.509 Public Key Infrastructure – Algorithm Identifiers for the Stateless Hash-Based Digital Signature Algorithm (SLH-DSA)*. IETF RFC 9909. [https://doi.org/10.17487/RFC9909](https://doi.org/10.17487/RFC9909)
- <a id="bib-supercop_amd64hertz_2026"></a>Bernstein, D. J., &amp; Lange, T. (2026). *eBACS: ECRYPT Benchmarking of Cryptographic Systems, SUPERCOP results for amd64-hertz (AMD Ryzen 7 7700, Zen 4)*. eBACS amd64-hertz results, sign, kem and dh pages; supercop-20260831, read 14 September 2026. [https://bench.cr.yp.to/results-sign/amd64-hertz.html](https://bench.cr.yp.to/results-sign/amd64-hertz.html)
- <a id="bib-cabforum_sc081v3"></a>CA/Browser Forum. (2025). *Ballot SC-081v3: Introduce Schedule of Reducing Validity and Data Reuse Periods*. cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/. [https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/](https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/)
- <a id="bib-cabforum_sc106"></a>CA/Browser Forum. (2026a). *Ballot SC-106: Enable Post-Quantum Cryptography (PQ) Key Pairs in TLS Server Certificates*. cabforum/servercert pull request 679, a draft opened 26 August 2026. [https://github.com/cabforum/servercert/pull/679](https://github.com/cabforum/servercert/pull/679)
- <a id="bib-cabforum_br_v2_3_1"></a>CA/Browser Forum. (2026b). *Baseline Requirements for the Issuance and Management of Publicly-Trusted TLS Server Certificates, Version 2.3.1*. cabforum/servercert repository, docs/BR.md at commit 3574ae8, the Ballot SC-104 update. [https://github.com/cabforum/servercert/blob/3574ae809e5f909b58ee4c26b7bac4a3b9e78421/docs/BR.md](https://github.com/cabforum/servercert/blob/3574ae809e5f909b58ee4c26b7bac4a3b9e78421/docs/BR.md)
- <a id="bib-cnssp15_2024"></a>Committee on National Security Systems. (2024). *CNSS Policy No. 15: Use of Public Standards for Secure Information Sharing*. CNSSP 15, dated December 2024, released 4 March 2025. [https://www.cnss.gov/CNSS/issuances/Policies.cfm](https://www.cnss.gov/CNSS/issuances/Policies.cfm) [(archived 2026-09-13)](https://web.archive.org/web/20260913021708/https://www.cnss.gov/CNSS/issuances/Policies.cfm)
- <a id="bib-nist_sp800_208"></a>Cooper, D., Apon, D., Dang, Q., Davidson, M., Dworkin, M., &amp; Miller, C. (2020). *Recommendation for Stateful Hash-Based Signature Schemes*. NIST Special Publication 800-208. [https://doi.org/10.6028/nist.sp.800-208](https://doi.org/10.6028/nist.sp.800-208)
- <a id="bib-rfc5280"></a>Cooper, D., Santesson, S., Farrell, S., Boeyen, S., Housley, R., &amp; Polk, T. (2008). *Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile*. IETF RFC 5280. [https://doi.org/10.17487/RFC5280](https://doi.org/10.17487/RFC5280)
- <a id="bib-grootbruinderinkhulsing2018"></a>Groot Bruinderink, L., &amp; Hülsing, A. (2018). “Oops, I Did It Again” – Security of One-Time Signatures Under Two-Message Attacks. *Selected Areas in Cryptography – SAC 2017*, *10719*, 299–322. [https://doi.org/10.1007/978-3-319-72565-9\_15](https://doi.org/10.1007/978-3-319-72565-9_15)
- <a id="bib-rfc7696"></a>Housley, R. (2015). *Guidelines for Cryptographic Algorithm Agility and Selecting Mandatory-to-Implement Algorithms*. IETF RFC 7696 (BCP 201). [https://doi.org/10.17487/RFC7696](https://doi.org/10.17487/RFC7696)
- <a id="bib-rfc8391"></a>Hülsing, A., Butin, D., Gazdag, S., Rijneveld, J., &amp; Mohaisen, A. (2018). *XMSS: eXtended Merkle Signature Scheme*. IETF RFC 8391. [https://doi.org/10.17487/rfc8391](https://doi.org/10.17487/rfc8391)
- <a id="bib-rfc7518"></a>Jones, M. B. (2015a). *JSON Web Algorithms (JWA)*. IETF RFC 7518. [https://doi.org/10.17487/RFC7518](https://doi.org/10.17487/RFC7518)
- <a id="bib-rfc7517"></a>Jones, M. B. (2015b). *JSON Web Key (JWK)*. IETF RFC 7517. [https://doi.org/10.17487/RFC7517](https://doi.org/10.17487/RFC7517)
- <a id="bib-rfc7515"></a>Jones, M. B., Bradley, J., &amp; Sakimura, N. (2015). *JSON Web Signature (JWS)*. IETF RFC 7515. [https://doi.org/10.17487/RFC7515](https://doi.org/10.17487/RFC7515)
- <a id="bib-rfc8032"></a>Josefsson, S., &amp; Liusvaara, I. (2017). *Edwards-Curve Digital Signature Algorithm (EdDSA)*. IETF RFC 8032. [https://doi.org/10.17487/RFC8032](https://doi.org/10.17487/RFC8032)
- <a id="bib-rfc9881"></a>Massimo, J., Kampanakis, P., Turner, S., &amp; Westerbaan, B. (2025). *Internet X.509 Public Key Infrastructure – Algorithm Identifiers for the Module-Lattice-Based Digital Signature Algorithm (ML-DSA)*. IETF RFC 9881. [https://doi.org/10.17487/RFC9881](https://doi.org/10.17487/RFC9881)
- <a id="bib-nist_sp800230ipd"></a>Moody, D., &amp; Dang, Q. (2026). *NIST SP 800-230 ipd: Additional SLH-DSA Parameter Sets for Limited-Signature Use Cases*. National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.SP.800-230.ipd](https://doi.org/10.6028/NIST.SP.800-230.ipd)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024a). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024b). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-ounsworthpqcompositesigs"></a>Ounsworth, M., Gray, J., Pala, M., Klaussner, J., &amp; Fluhrer, S. (2026). *Composite Module-Lattice-Based Digital Signature Algorithm (ML-DSA) for use in X.509 Public Key Infrastructure*. IETF Internet-Draft, draft-ietf-lamps-pq-composite-sigs-19. [https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/](https://datatracker.ietf.org/doc/draft-ietf-lamps-pq-composite-sigs/)
- <a id="bib-rfc3279"></a>Polk, W., Housley, R., &amp; Bassham, L. (2002). *Algorithms and Identifiers for the Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile*. IETF RFC 3279. [https://doi.org/10.17487/rfc3279](https://doi.org/10.17487/rfc3279)
- <a id="bib-draftietfjosepqcompositesigs05"></a>Prabel, L., Sun, S., Gray, J., &amp; Reddy, T. (2026). *PQ/T Hybrid Composite Signatures for JOSE and COSE*. IETF Internet-Draft draft-ietf-jose-pq-composite-sigs-05. [https://datatracker.ietf.org/doc/html/draft-ietf-jose-pq-composite-sigs-05](https://datatracker.ietf.org/doc/html/draft-ietf-jose-pq-composite-sigs-05)
- <a id="bib-rfc9964"></a>Prorock, M., &amp; Steele, O. (2026). *ML-DSA for JSON Object Signing and Encryption (JOSE) and CBOR Object Signing and Encryption (COSE)*. IETF RFC 9964. [https://doi.org/10.17487/RFC9964](https://doi.org/10.17487/RFC9964)
- <a id="bib-ncsc2025"></a>UK National Cyber Security Centre. (2025). *Timelines for migration to post-quantum cryptography*. NCSC guidance. [https://www.ncsc.gov.uk/guidance/pqc-migration-timelines](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines)
- <a id="bib-nsa_cnsa2"></a>US National Security Agency. (2022). *Commercial National Security Algorithm Suite 2.0*. NSA Cybersecurity Advisory. [https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA\_CNSA\_2.0\_ALGORITHMS.PDF](https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS.PDF)
- <a id="bib-nsa_cnsa2_faq_v2_2"></a>US National Security Agency. (2026). *Commercial National Security Algorithm Suite 2.0 and Quantum Computing Frequently Asked Questions, Version 2.2*. NSA Cybersecurity Information Sheet. [https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI\_CNSA\_2.0\_\_FAQ\_v2.2.PDF](https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0__FAQ_v2.2.PDF)
- <a id="bib-cloudflarepq2025"></a>Westerbaan, B. (2025). *State of the post-quantum Internet in 2025*. The Cloudflare Blog. [https://blog.cloudflare.com/pq-2025/](https://blog.cloudflare.com/pq-2025/)

---

**← 上一页：** [第 28 章：TLS 1.3 迁移](ch28-tls-migration) ｜ **下一页：** [第 30 章：运行后量子迁移计划](ch30-running-a-pq-migration-program) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
