---
title: Chapter-25-Inventory-First-CBOM
parent: Part-5-Migration-and-Deployment
---

# <a id="_top"></a>第 25 章：密码资产盘点优先：CBOM

[首页](../index) › [第五部分：迁移与部署](index) › 第 25 章：密码资产盘点优先：CBOM

## 本页目录

- [一个包含五个触点的应用](#a-five-touchpoint-application)
- [盘点的各个维度](#the-inventory-axes)
- [从源代码到 CBOM JSON](#from-source-code-to-cbom-json)
- [是什么让一份盘点出错](#what-makes-an-inventory-wrong)
- [权衡：CBOM 是什么，不是什么](#tradeoffs-what-a-cbom-is-and-is-not)
- [练习](#exercises)
- [参考文献](#references)

设想一个小型后端服务，它有五处密码学用途。前四处分别是：终止于 `api.example.com` 的公开 TLS 端点；以 JSON Web Token（JWT）形式签发、用 RS256 签名的会话令牌；在用户表上进行的 PBKDF2-HMAC-SHA256 密码哈希；以及对传出 webhook 的 HMAC-SHA256 认证标签。第五处是一个 ECDSA-secp256k1 签名密钥，服务以链上运营者的身份用它来创作 Layer-1 区块链交易。RS256 指的是基于 SHA-256 的 RSA PKCS #1 v1.5 签名（Jones, 2015, sec. 3.1）。每一处用途都有不同的原语、在量子攻击下不同的失效方式，以及不同的归属链条。一份有用的盘点会把这五处全部列出。

第二部分到第四部分从零实现了四个家族的后量子原语。第五部分把五个方案投入生产，它们来自这四个家族中的两个。ML-KEM 和 ML-DSA 来自第二部分的格章节，SLH-DSA 来自第三部分的基于哈希的章节。另外两个是 XMSS 和 LMS，即第 29 章用于固件的有状态基于哈希的方案。NIST 已在 FIPS 203 至 205 中标准化了前三个，并在 SP 800-208 中批准了这对有状态方案。第四部分所构建的基于编码和基于同源的方案，在本部分中都不是部署目标；这是一个缺口，由第四部分的结尾部分来讨论，而不是被本章掩盖。任何团队若不首先说明什么在哪里运行，就无法把一个经典算法换成一个后量子算法。

第 1 章通过“先收集、后解密”、Mosca 不等式（Mosca, 2018）以及三套政策与指南时间表来界定这种紧迫性。本章以英国的一套时间表来框定盘点：来自英国国家网络安全中心（NCSC）的三个目标日期（UK National Cyber Security Centre, 2025）。

| 里程碑 | 日期 |
| --- | --- |
| 完成发现与评估，写出初始计划 | 2028 |
| 完成最高优先级的迁移活动 | 2031 |
| 迁移完成 | 2035 |

第 30 章的情境部分给出了完整时间表，说明每份文件适用于什么以及何时适用，包括欧盟的协调路线图，以及美国针对国家安全系统和民用联邦系统的文件。

第 25 章把这种紧迫性转化为一件具体的产物。密码物料清单（Cryptography Bill of Materials, CBOM）是对某一既定发现范围内密码资产的机器可读盘点；在 CycloneDX 物料清单标准中，这些资产包括算法、密钥、证书，以及它们与软件组件之间的关系（OWASP CycloneDX, 2025）。

盘点锚定了迁移计划的其余部分。生命周期元数据为 Mosca 的 $X$ 提供输入：受保护的数据或信任决策必须保持安全多久（第 1 章）。依赖数量、工程估算和推广复杂度为 $Y$ 提供输入，即迁移本身所需的时间。$Z$ 是密码学相关量子计算机出现之前的时间。第 1 章指出它没有公认的日期。上面的目标日期并不估算 $Z$；对于采纳它们的组织，它们设定的是迁移各阶段可接受的最晚日期。

本章把服务的每一处用途称为一个触点。它逐一走过这五处，并用标准库 Python 手写一个针对它们的 CycloneDX 1.6 生成器。每个条目都依据一套刻意简化的迁移分类法进行分类，该分类法源自 NIST 的后量子标准：FIPS 203（National Institute of Standards and Technology, 2024a）、FIPS 204（National Institute of Standards and Technology, 2024b）和 FIPS 205（National Institute of Standards and Technology, 2024c）。位于 `solutions/ch25-cbom/` 的独立代码包带有相同逻辑，并把生成器的组件包装进 CycloneDX 文档；本章描述该文档但不打印它。它的 pytest 测试验证 CycloneDX 的结构字段以及量子脆弱性传播规则。

## <a id="a-five-touchpoint-application"></a>一个包含五个触点的应用

代码块 1 把五个触点声明为普通的 Python 记录。字段遵循固定的模式。其中两个无法从键名一目了然：`families`，即脆弱性查询所消费的简短算法家族标签列表；以及 `exposure`，即对抗性可见性标签（`public` 或 `internal`），由图 25.1 中的优先级矩阵读取。

```python
# Block 1: the five cryptographic touchpoints.
TOUCHPOINTS = [
    {
        "name": "tls_endpoint_api",
        "location": "edge/api.example.com",
        "algorithm": "ECDHE-ECDSA-AES256-GCM-SHA384",
        "primitive": "key-agree",
        "parameters": {
            "tls_version": "1.2",
            "curve": "P-256",
            "aead": "AES-256-GCM",
            "signature": "ECDSA-P-256",
        },
        "families": ["ECDHE", "ECDSA", "AES", "SHA-384"],
        "exposure": "public",
        "deployed": "2022-06-15",
        "owner": "platform-team",
    },
    {
        "name": "jwt_signing",
        "location": "auth/token-service",
        "algorithm": "RS256",
        "primitive": "signature",
        "parameters": {"rsa_modulus_bits": 2048, "hash": "SHA-256"},
        "families": ["RSA", "SHA-256"],
        "exposure": "internal",
        "deployed": "2023-01-10",
        "owner": "auth-team",
    },
    {
        "name": "password_hashing",
        "location": "auth/user-service",
        "algorithm": "PBKDF2-HMAC-SHA256",
        "primitive": "kdf",
        "parameters": {
            "iterations": 600_000,
            "salt_bytes": 16,
            "dk_bytes": 32,
            "hash": "SHA-256",
        },
        "families": ["PBKDF2", "HMAC", "SHA-256"],
        "exposure": "internal",
        "deployed": "2024-03-01",
        "owner": "auth-team",
    },
    {
        "name": "webhook_hmac",
        "location": "webhooks/outgoing-signer",
        "algorithm": "HMAC-SHA256",
        "primitive": "mac",
        "parameters": {"key_bytes": 32, "hash": "SHA-256"},
        "families": ["HMAC", "SHA-256"],
        "exposure": "internal",
        "deployed": "2023-08-20",
        "owner": "integrations-team",
    },
    {
        "name": "blockchain_validator_sig",
        "location": "chain/validator-keystore",
        "algorithm": "ECDSA-secp256k1",
        "primitive": "signature",
        "parameters": {"curve": "secp256k1", "hash": "SHA-256"},
        "families": ["ECDSA", "SHA-256"],
        "exposure": "public",
        "deployed": "2024-01-15",
        "owner": "chain-ops",
    },
]


print(len(TOUCHPOINTS), [t["primitive"] for t in TOUCHPOINTS])
# ==> 5 ['key-agree', 'signature', 'kdf', 'mac', 'signature']
```

本章打印的每个 Python 代码块，同时也是配套仓库中 `chapter-code/ch25/` 下的独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方法和它们运行的环境。

这五条记录覆盖了 CycloneDX 十五个原语标签中的四个，即 `key-agree`、`signature`、`kdf` 和 `mac`。JWT 签名器和验证者密钥都是签名原语。这些记录横跨受 Shor 威胁的算法家族和仅受 Grover 影响的算法家族，这足以对这些条目生成一个有序的优先级列表。`exposure` 标签是对抗性可见性，而不是密钥位置。`blockchain_validator_sig` 把私钥保存在内部密钥库中，但签名却进入一个公开的共识生态，因此标为 `public`；`jwt_signing` 仅在信任边界内可达，因此是 `internal`。

## <a id="the-inventory-axes"></a>盘点的各个维度

任何 CBOM 条目都必须同时回答四个问题。

| 维度 | 条目必须确定的内容 |
| --- | --- |
| 身份 | 算法及其参数。RSA-2048 与 RSA-4096 是不同的条目，使用 P-256 曲线的 TLS 1.2 与使用 X25519 的 TLS 1.3 也是不同的条目。 |
| 位置 | 该用途在架构中所处的位置，以便指派负责人，并让迁移改到正确的代码。`edge/api.example.com` 和 `auth/token-service` 都是软件，但它们属于不同团队、有不同的发布节奏。 |
| 风险画像 | 量子脆弱性叠加暴露程度。这种风险呈现何种形态，取决于该原语保护什么，这是下一段的内容。 |
| 生命周期 | 该条目何时上线，其密钥必须保持机密多久，以及它被安排在何时轮换或退役。 |

风险维度是最值得用心对待的一个。先收集、后解密（HNDL，来自第 1 章）适用于承载机密性的密钥建立和加密：被记录下来的密文会在密钥交换被攻破之后于日后被解密。面向公众的条目拥有最暴露的 HNDL 面。内部流量仍然可能被具备东西向网络访问能力的攻击者收集，因此威胁并不以边界为限。签名和认证类条目承载不同的风险：未来的量子攻击者伪造签名、冒充某个服务，或使长期信任失效，且无需任何记录流量的步骤。CBOM 应能让读者把机密性风险与真实性风险和长期验证风险区分开来。

对于这个玩具应用，量子维度归结为三种情况。Shor 算法在整数分解和离散对数上给出了量子多项式时间攻击，直接攻破 RSA、DSA 和经典 Diffie-Hellman（Shor, 1994）。同样的方法可推广到椭圆曲线离散对数，因此 ECDSA 和 ECDH 落在同一个界之下。Grover 算法在非结构化搜索上给出平方根加速（从 $2^n$ 次查询降到 $2^{n/2}$），这使针对对称原语的暴力密钥搜索的指数减半（Grover, 1996）。迁移目标是首批定稿的三个 NIST 后量子标准：ML-KEM（FIPS 203（National Institute of Standards and Technology, 2024a））、ML-DSA（FIPS 204（National Institute of Standards and Technology, 2024b））和 SLH-DSA（FIPS 205（National Institute of Standards and Technology, 2024c））。

具体就美国国家安全系统（NSS）而言，NSA CNSA 2.0 固定了主要的参数选择：密钥建立用 ML-KEM-1024，通用数字签名用 ML-DSA-87，AES-256，以及 SHA-384 或 SHA-512。对于软件和固件签名，CNSA 2.0 还批准了来自 SP 800-208 的有状态基于哈希的 LMS 和 XMSS 配置。NSA 之所以鼓励早用这些，是因为经过验证的实现早在 ML-DSA 被广泛验证之前就已可用。SLH-DSA 由 NIST 标准化，但不属于面向 NSS 的 CNSA 2.0（US National Security Agency, 2026）。

对这个玩具应用来说，一个简短的查表就足够了。生产工具还会包含协议级标签，例如 TLS 版本和 ML-KEM 混合模式，并单独标记已弃用的原语。这里的教学切片只命名家族，并返回四种标签之一（`vulnerable`、`grover-only`、`quantum-safe` 或 `unknown`）。家族表是刻意粗糙的。生产级扫描器会按用途对哈希函数分类（原像抗性、碰撞抗性、MAC 或 KDF 构造、密码哈希、转录哈希、签名域分离），因为 SHA-256 没有单一通用的安全性解释。

> **注意——对称行比单一标签所暗示的更粗糙**
>
> Grover 的平方根加速把 AES-128 的暴力破解降低到约 $2^{64}$ 次查询，但现实的电路深度和预言机构造会推高有效攻击成本。NIST 仍将 AES-128 归类为第 1 类。尽管如此，NSA CNSA 2.0 仍强制 NSS 使用 AES-256，以保留 128 位的后 Grover 裕度，而不是依赖那种电路成本的缓冲。生产工具会用依赖参数的 Grover 电路成本估算来细化对称情形；代码块 2 中的表每个家族只返回一个标签，并不这样做。

## <a id="from-source-code-to-cbom-json"></a>从源代码到 CBOM JSON

第一步是脆弱性查询。代码块 2 声明了三家族表、按家族区分的 `status` 函数，以及对组合了多个家族的触点采用的最坏情况传播规则。规则是：一个触点只和它最薄弱的组件一样强。一个 ECDHE-ECDSA-AES 密码套件作为一个整体是脆弱的：一个能离线导出会话密钥的攻击者就掌控了会话，无论批量加密有多强。这适用于处于不同角色的组件，正如密码套件中的情形。一个正确构造的混合方案让两个组件处于同一角色，只要其中一个成立，其结果就成立，前提是满足第 27 章所述的条件。这个查询不建模那种情况。

```python
# Block 2: the three-family quantum-vulnerability lookup.
VULNERABLE = "vulnerable"
GROVER_ONLY = "grover-only"
QUANTUM_SAFE = "quantum-safe"
UNKNOWN = "unknown"


FAMILIES = {
    "RSA": VULNERABLE, "DSA": VULNERABLE, "ECDSA": VULNERABLE,
    "ECDHE": VULNERABLE, "ECDH": VULNERABLE, "DH": VULNERABLE,
    "AES": GROVER_ONLY, "SHA-256": GROVER_ONLY,
    "SHA-384": GROVER_ONLY, "SHA-512": GROVER_ONLY,
    "HMAC": GROVER_ONLY, "PBKDF2": GROVER_ONLY,
    "ML-KEM": QUANTUM_SAFE, "ML-DSA": QUANTUM_SAFE,
    "SLH-DSA": QUANTUM_SAFE,
}


def status(family):
    return FAMILIES.get(family, UNKNOWN)


def touchpoint_status(families):
    if not families: return UNKNOWN  # an empty entry is a gap, not safe
    ordered = [status(f) for f in families]
    if VULNERABLE in ordered: return VULNERABLE
    if UNKNOWN in ordered:    return UNKNOWN
    if GROVER_ONLY in ordered: return GROVER_ONLY
    return QUANTUM_SAFE


print(status("RSA"), status("HMAC"), status("ML-KEM"), status("Frobnitz"))
# ==> vulnerable grover-only quantum-safe unknown
print(touchpoint_status(["ECDHE", "ECDSA", "AES", "SHA-384"]))
# ==> vulnerable
print(touchpoint_status(["HMAC", "SHA-256"]))
# ==> grover-only
```

第二步是 CBOM 生成器。代码块 3 为一个触点构建单个 CycloneDX 组件并打印它。CycloneDX 规范（它也定义了 SBOM 格式）在其模式中扩展了一个 `cryptographic-asset` 组件类型，以及一个 `cryptoProperties` 子对象，用于密码资产类型、原语、参数集标识符、执行环境和安全级别元数据（组件与 cryptoProperties 的定义见 OWASP CycloneDX, 2024）。每个组件的类型为 `cryptographic-asset`，带有 `cryptoProperties.assetType = "algorithm"`，算法细节位于 `cryptoProperties.algorithmProperties` 下。组织特定的字段放入一个由名称-值对构成的 `properties` 列表，这是标准的 CycloneDX 逃生通道。本章赋予的四分迁移状态（`vulnerable`、`grover-only`、`quantum-safe`、`unknown`）并非 CycloneDX 的原生字段；它以组织特定的 `encryptorium:quantum-status` 属性的形式承载。

```python
# Block 3: build the CycloneDX component for one touchpoint.
import json


VULNERABLE = "vulnerable"
# Reduced table for this single JWT example; the full package uses
# the shared three-family table from Block 2.
FAMILIES = {"RSA": VULNERABLE, "SHA-256": "grover-only"}


def status(family): return FAMILIES.get(family, "unknown")


def touchpoint_status(families):
    if not families: return "unknown"
    ordered = [status(f) for f in families]
    if VULNERABLE in ordered: return VULNERABLE
    if "unknown" in ordered: return "unknown"
    return "grover-only"


def parameter_set(params):
    # Sort keys so the identifier is stable across versions and a
    # CBOM-to-CBOM diff is meaningful.
    return "; ".join(f"{k}={params[k]}" for k in sorted(params))


def component(touchpoint):
    return {
        "type": "cryptographic-asset",
        "bom-ref": f"crypto:{touchpoint['name']}",
        "name": touchpoint["algorithm"],
        "cryptoProperties": {
            "assetType": "algorithm",
            "algorithmProperties": {
                "primitive": touchpoint["primitive"],
                "parameterSetIdentifier": parameter_set(touchpoint["parameters"]),
                "executionEnvironment": "software-plain-ram",
            },
        },
        "properties": [
            {"name": "encryptorium:location", "value": touchpoint["location"]},
            {"name": "encryptorium:exposure", "value": touchpoint["exposure"]},
            {"name": "encryptorium:owner", "value": touchpoint["owner"]},
            {"name": "encryptorium:deployed", "value": touchpoint["deployed"]},
            {"name": "encryptorium:quantum-status", "value": touchpoint_status(touchpoint["families"])},
            {"name": "encryptorium:families", "value": ",".join(touchpoint["families"])},
        ],
    }


jwt = {
    "name": "jwt_signing", "location": "auth/token-service",
    "algorithm": "RS256", "primitive": "signature",
    "parameters": {"rsa_modulus_bits": 2048, "hash": "SHA-256"},
    "families": ["RSA", "SHA-256"], "exposure": "internal",
    "deployed": "2023-01-10", "owner": "auth-team",
}
print(json.dumps(component(jwt), indent=2))
# ==> {
# ==>   "type": "cryptographic-asset",
# ==>   "bom-ref": "crypto:jwt_signing",
# ==>   "name": "RS256",
# ==>   "cryptoProperties": {
# ==>     "assetType": "algorithm",
# ==>     "algorithmProperties": {
# ==>       "primitive": "signature",
# ==>       "parameterSetIdentifier": "hash=SHA-256; rsa_modulus_bits=2048",
# ==>       "executionEnvironment": "software-plain-ram"
# ==>     }
# ==>   },
# ==>   "properties": [
# ==>     {
# ==>       "name": "encryptorium:location",
# ==>       "value": "auth/token-service"
# ==>     },
# ==>     {
# ==>       "name": "encryptorium:exposure",
# ==>       "value": "internal"
# ==>     },
# ==>     {
# ==>       "name": "encryptorium:owner",
# ==>       "value": "auth-team"
# ==>     },
# ==>     {
# ==>       "name": "encryptorium:deployed",
# ==>       "value": "2023-01-10"
# ==>     },
# ==>     {
# ==>       "name": "encryptorium:quantum-status",
# ==>       "value": "vulnerable"
# ==>     },
# ==>     {
# ==>       "name": "encryptorium:families",
# ==>       "value": "RSA,SHA-256"
# ==>     }
# ==>   ]
# ==> }
```
第三步把全部五个组件包装进一个 CycloneDX 信封，它遵循 CycloneDX 规范（根属性见 OWASP CycloneDX, 2024）：`bomFormat`、`specVersion`、`serialNumber`、`version`、一个 `metadata` 块，以及一个 `components` 数组。`solutions/` 下 `ch25-cbom` 包中的 `build_cbom` 函数负责构建它，完整文档在该包中和测试套件中。代码块 4 不构建信封。它改为用精简后的触点记录打印盘点摘要：每个触点、它的原语、它的暴露程度，以及它的量子状态，这些正是迁移计划下一步的输入。

```python
# Block 4: print the inventory summary.
TOUCHPOINTS = [
    {"name": "tls_endpoint_api", "primitive": "key-agree",
     "exposure": "public", "families": ["ECDHE", "ECDSA", "AES", "SHA-384"]},
    {"name": "jwt_signing", "primitive": "signature",
     "exposure": "internal", "families": ["RSA", "SHA-256"]},
    {"name": "password_hashing", "primitive": "kdf",
     "exposure": "internal", "families": ["PBKDF2", "HMAC", "SHA-256"]},
    {"name": "webhook_hmac", "primitive": "mac",
     "exposure": "internal", "families": ["HMAC", "SHA-256"]},
    {"name": "blockchain_validator_sig", "primitive": "signature",
     "exposure": "public", "families": ["ECDSA", "SHA-256"]},
]


FAMILIES = {
    "ECDHE": "vulnerable", "ECDSA": "vulnerable", "AES": "grover-only",
    "SHA-384": "grover-only", "RSA": "vulnerable", "SHA-256": "grover-only",
    "PBKDF2": "grover-only", "HMAC": "grover-only",
}


def touchpoint_status(families):
    if not families: return "unknown"
    ordered = [FAMILIES.get(f, "unknown") for f in families]
    if "vulnerable" in ordered:  return "vulnerable"
    if "unknown" in ordered:     return "unknown"
    if "grover-only" in ordered: return "grover-only"
    return "quantum-safe"


print(f"{'touchpoint':<24} {'primitive':<12} {'exposure':<10} {'status'}")
for t in TOUCHPOINTS:
    print(f"{t['name']:<24} {t['primitive']:<12} {t['exposure']:<10} "
          f"{touchpoint_status(t['families'])}")
# ==> touchpoint               primitive    exposure   status
# ==> tls_endpoint_api         key-agree    public     vulnerable
# ==> jwt_signing              signature    internal   vulnerable
# ==> password_hashing         kdf          internal   grover-only
# ==> webhook_hmac             mac          internal   grover-only
# ==> blockchain_validator_sig signature    public     vulnerable
```

五个触点中有三个受 Shor 威胁，两个只带有被 Grover 削减的裕度，但这两个被 Grover 削减的读数并不相同。`webhook_hmac` 有一个干净的对称读数：使用均匀随机的 256 位 MAC 密钥和全长 HMAC-SHA256 标签，Grover 密钥搜索仍留下大约 $2^{128}$ 次查询的裕度。`password_hashing` 则不同。PBKDF2-HMAC-SHA256 只使用对称原语，所以 Shor 无法攻破它，但它的真实安全性受限于密码熵、盐处理、迭代次数，以及围绕验证器的速率限制与泄露模型，而不是受限于 32 字节的派生密钥长度。设置 `dk_bytes = 32` 并不会给人类密码带来 128 位的后量子裕度。碰撞抗性是另一个问题：Brassard-Høyer-Tapp（BHT）算法在同样规模的量子可访问内存下，能以约 $2^{n/3}$ 次查询在一个 $n$ 位哈希中找到碰撞（Brassard et al., 1998）。本章不为那种情况主张任何量子裕度。

图 25.1 把每个触点定位在量子脆弱性轴与暴露轴的坐标中，其六个单元格各由一个迁移优先级标签标示。四个标签覆盖这六个单元格，因为 LOW 和 DONE 各出现两次。在两个 HIGH 条目中，区块链触点延续到区块链部分：第 37 章走过 L1 交易签名迁移，第 39 章涉及共识与质押签名，第 40 章讨论 ZK rollup 所部署的智能合约验证器合约。另一个，即 TLS 端点，是第 28 章的内容。

![盘点优先级矩阵。](../figures/ch25-fig1.svg)

*图 25.1. 五个模拟触点被放置在双轴优先级矩阵上。面向公众的脆弱单元格是 HIGH 优先级，同时承载 tls\_endpoint\_api 和 blockchain\_validator\_sig；内部脆弱为 MEDIUM。两个仅受 Grover 影响的条目都是内部的，因此它们一起位于左侧的 LOW 单元格；量子安全的条目为已完成。*

`solutions/` 下 `ch25-cbom` 包中 `build_cbom` 返回的 CBOM 文档，为每个组件承载与代码块 3 相同的六个 `encryptorium:` 属性。位于 `tests/ch25/test_cbom_schema.py` 的测试检查每个组件是否具有必需的 CycloneDX 字段以及全部六个属性名称。

CycloneDX 生态中的生产工具可处理完整模式、模式验证和更丰富的元数据。`cyclonedx-python-lib` 包提供数据模型、验证器以及漏洞可利用性交换（Vulnerability Exploitability eXchange, VEX）文档建模（OWASP CycloneDX, 2026b）。对 BOM 签名是另一个工具的职责：CycloneDX 命令行工具带有 `sign` 和 `verify` 命令（OWASP CycloneDX, 2026a）。

本章面向 1.6 而不是当前版本。CycloneDX 1.7 于 2025-10-21 发布，而 `specVersion` 是逐文档的字段，因此一份 1.6 文档仍然有效。这里用到的每个字段在两者中的定义完全相同。1.7 为 `algorithmProperties` 添加了 `algorithmFamily` 和 `ellipticCurve`，并为 `primitive` 枚举添加了 `key-wrap`，这些本生成器都不输出。

## <a id="what-makes-an-inventory-wrong"></a>是什么让一份盘点出错

有四种失效模式会让一份 CBOM 文档看起来完整，却在掩盖风险。NIST SP 1800-38B，即 NCCoE 的《Quantum Readiness: Cryptographic Discovery》实践指南，把密码学发现框定为一个多面的问题，并启发了这些类别，尤其是围绕库与框架依赖的缺口（National Cybersecurity Center of Excellence (NCCoE), 2023）。NIST IR 8547 是配套的过渡规划报告（算法弃用时间表与 PQC 替代方案），而不是发现指南（Moody et al., 2024）。

*影子密码学。* 第三方库常常自带密码学原语。一个 JWT 库可能在内部用 SHA-1 做密钥 ID 派生，即便其签名算法是 RS256。一个日志依赖可能用弱 PRF 做请求关联。只限于顶层代码的源码扫描会两者都漏掉。一套有用的 CBOM 计划会依据一份精心维护的已知原语用途数据库审计库版本，或者对运行时插桩，以记录来自库栈内部的算法标识符。

*过期条目。* 算法会按节奏被弃用（3DES、SHA-1、RSA-1024、TLS 1.0），但已部署的代码跟进缓慢。一个记录着“TLS 1.2”而端点实际协商的是 TLS 1.3 的条目已经过期。一个记录着“TLS 1.2”而端点仍然接受 TLS 1.0 的条目则在掩盖风险。定期从实时配置（而非一次性人工调查）重新生成是唯一可靠的解决办法。

*参数漂移。* 五年前为实验室测试生成的 RSA-1024 密钥，可能在没人记得其缘由之后很久仍留在密钥库中。盘点不仅必须记录算法，还必须记录所有影响强度的参数：密钥长度、曲线选择、哈希输出大小、迭代次数、nonce 大小。一个光秃秃的条目“RSA 签名”几乎无用；一个条目“RS256 / RSA-2048 / SHA-256”则可供审计。

*带外密码学。* HSM 管理的密钥、飞地和硬件安全令牌并不总是把其算法暴露给源码扫描。一份只覆盖应用层的 CBOM 会遗漏在 HSM 内部执行的操作。填补这个缺口需要针对 HSM 厂商的密钥目录做第二次盘点，并按密钥标识符交叉引用回应用 CBOM。

## <a id="tradeoffs-what-a-cbom-is-and-is-not"></a>权衡：CBOM 是什么，不是什么

CBOM 通过一份带版本、机器可读的记录来实现迁移跟踪。它的 `bom-ref` 和 `encryptorium:quantum-status` 字段能在文档各版本之间的自动 diff 中保留下来，从而把“自上一季度以来有何变化”变成一个机械查询，而不是人工审阅。一旦迁移启动，NCSC 的指南期望进展可被度量，例如量化有多少软件客户端使用了后量子密码学，并找出那些没有使用的（UK National Cyber Security Centre, 2025）。一份在每次迁移步骤之后重新生成的 CBOM，是本章为产出这种度量提出的方案，而不是 NCSC 规定的机制。

图 25.2 追踪了从源代码到 CBOM、到风险评分、到迁移路线图，再回到进度跟踪的流水线。

![从源代码到路线图的流水线。](../figures/ch25-fig2.svg)

*图 25.2. 从源代码与部署产物，到 CBOM 文档、风险评分、按优先级排序的路线图，以及一个前后对比的跟踪闭环。虚线箭头标示重新生成步骤，它把 CBOM 从一次性调查转变为持续的审计轨迹。*

CBOM 不会自动化迁移。它不检查某个实现是否正确，某个库版本是否受某个 CVE 影响，或某次部署是否已安全上线。CBOM 与 CycloneDX VEX 被设计为配对使用：CBOM 盘点资产，VEX 文档跟踪哪些已知漏洞在具体情境下确实可被利用。侧信道抗性并未纳入 CBOM（时序泄露、Rowhammer、电磁辐射都位于该模式之外）。CBOM 是那些检查的输入产物，而不是替代品。

在迁移计划的初期，取舍在于覆盖面与完整性之间。NCSC 的 2028 里程碑是完成发现与评估并制定初始迁移计划，而 NCSC 表示发现“并不打算成为一份正式的资产登记册”（UK National Cyber Security Centre, 2025）。因此记录的形式是组织的选择，本章的选择是尽早归档一份 CBOM，并随着覆盖面扩大而重新生成，而不是压着它直到覆盖整个资产。一份对其余资产明确写出“尚未盘点”条目的 CBOM 是可审计的；一个被悄悄略去的缺口则不是。

关于这个玩具生成器，最后还有一条告诫。`solutions/` 下 `ch25-cbom` 包中 `build_cbom` 的输出是一个最小的 CycloneDX 1.6 子集：`bomFormat`、`specVersion`、`version`、`serialNumber`、`metadata`，以及一个由 `cryptographic-asset` 条目组成的 `components` 数组。它省略了 VEX 关联、外部引用包、许可字段、BOM 本身的签名，以及生产工具链会填充的完整厂商 / 哈希 / 证据树。TLS 那一行还把一个协议配置压缩成一个教学条目：生产级 CBOM 会把密码套件配置与底层的密钥协商、签名、AEAD 和哈希资产建模为由 `bom-ref` 链接的独立 `cryptographic-asset` 组件。`tests/ch25/test_cbom_schema.py` 套件确认该结构子集是正确的。该文档并不是对该应用的完整描述。

## <a id="exercises"></a>练习

1. 用第六个触点扩展这个玩具应用，在端点 `api.example.com/v2/kem` 上使用 ML-KEM-768 密钥封装。用新的记录和脆弱性表更新 `Block 1`，使生成器把该条目标记为 `quantum-safe`。打印所得的 CBOM 摘要。
2. 编写一个过滤函数 `only_vulnerable(cbom)`，返回其 `encryptorium:quantum-status` 属性等于 `"vulnerable"` 的组件列表。在五触点 CBOM 上运行它，并确认那三个预期条目。
3. 定义一个迁移优先级评分。一条合理的规则是：面向公众的脆弱触点评为 HIGH；内部的脆弱触点评为 MEDIUM；任意暴露程度的仅受 Grover 影响的触点评为 LOW；量子安全的触点评为 DONE。`exposure` 字段已经在每个 `Block 1` 记录上，并作为 `encryptorium:exposure` 属性输出。在（`encryptorium:quantum-status`、`encryptorium:exposure`）上实现评分器，并打印全部五个条目的优先级。
4. 给定两份 CBOM 文档（`jwt_signing` 从 RS256 迁移到 ML-DSA-65 之前和之后的状态），编写一个 diff 函数，报告每个 `encryptorium:quantum-status` 发生改变的条目以及它变成了什么。
5. 举出一个本章所述仅基于源码的盘点会漏掉的密码学用途，并提出一种不需要重写应用的缓解措施。指出该缓解措施针对的是“是什么让一份盘点出错”一节中四种失效模式里的哪一种，以及它是否与 NIST SP 1800-38B 所指出的发现挑战相重叠（National Cybersecurity Center of Excellence (NCCoE), 2023）。

这些练习的完整解答与编辑说明见[附录 D，第 25 章](../appendix-d-solutions/ch25)。另有一条独立轨道，用于重建而非阅读。第 25 章完整打印了脆弱性查询和逐触点的组件构建器，因此 `exercises/ch25-cbom` 包把这两者都交给你，只把 `build_cbom`（本章描述但从未打印的 CycloneDX 信封）留作桩。用 `PQC_IMPL=exercises pytest tests/ch25` 对照证明参考实现的那个套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-brassardhoyertapp1998"></a>Brassard, G., Høyer, P., &amp; Tapp, A. (1998). Quantum Cryptanalysis of Hash and Claw-Free Functions. *LATIN ’98: Theoretical Informatics*, *1380*, 163–169. [https://doi.org/10.1007/bfb0054319](https://doi.org/10.1007/bfb0054319)
- <a id="bib-grover1996"></a>Grover, L. K. (1996). A fast quantum mechanical algorithm for database search. *Proceedings of the 28th Annual ACM Symposium on Theory of Computing (STOC)*, 212–219. [https://doi.org/10.1145/237814.237866](https://doi.org/10.1145/237814.237866)
- <a id="bib-rfc7518"></a>Jones, M. B. (2015). *JSON Web Algorithms (JWA)*. IETF RFC 7518. [https://doi.org/10.17487/RFC7518](https://doi.org/10.17487/RFC7518)
- <a id="bib-nist_ir_8547"></a>Moody, D., Perlner, R., Regenscheid, A., Robinson, A., &amp; Cooper, D. (2024). *Transition to Post-Quantum Cryptography Standards* (Internal Report NIST IR 8547 (Initial Public Draft)). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8547.ipd](https://doi.org/10.6028/NIST.IR.8547.ipd)
- <a id="bib-mosca2018"></a>Mosca, M. (2018). Cybersecurity in an era with quantum computers: will we be ready? *IEEE Security &amp; Privacy*, *16*(5), 38–41. [https://doi.org/10.1109/MSP.2018.3761723](https://doi.org/10.1109/MSP.2018.3761723)
- <a id="bib-nist_sp_1800_38b"></a>National Cybersecurity Center of Excellence (NCCoE). (2023). *Quantum Readiness: Cryptographic Discovery* (NIST Special Publication SP 1800-38B (Preliminary Draft)). National Institute of Standards and Technology. [https://www.nccoe.nist.gov/sites/default/files/2023-12/pqc-migration-nist-sp-1800-38b-preliminary-draft.pdf](https://www.nccoe.nist.gov/sites/default/files/2023-12/pqc-migration-nist-sp-1800-38b-preliminary-draft.pdf)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024a). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_fips204"></a>National Institute of Standards and Technology. (2024b). *FIPS 204: Module-Lattice-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204)
- <a id="bib-nist_fips205"></a>National Institute of Standards and Technology. (2024c). *FIPS 205: Stateless Hash-Based Digital Signature Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.205](https://doi.org/10.6028/NIST.FIPS.205)
- <a id="bib-cyclonedx16schema"></a>OWASP CycloneDX. (2024). *CycloneDX Bill of Materials Standard, version 1.6: JSON schema*. bom-1.6.schema.json, released with specification version 1.6 on 9 April 2024. [https://cyclonedx.org/schema/bom-1.6.schema.json](https://cyclonedx.org/schema/bom-1.6.schema.json)
- <a id="bib-cyclonedx_cbom"></a>OWASP CycloneDX. (2025). *Cryptography Bill of Materials (CBOM) capability*. Open specification at cyclonedx.org. [https://cyclonedx.org/capabilities/cbom/](https://cyclonedx.org/capabilities/cbom/)
- <a id="bib-cyclonedxcli"></a>OWASP CycloneDX. (2026a). *CycloneDX CLI*. GitHub repository README, release v0.33.1 of 23 July 2026. [https://github.com/CycloneDX/cyclonedx-cli/blob/v0.33.1/index.md](https://github.com/CycloneDX/cyclonedx-cli/blob/v0.33.1/index.md)
- <a id="bib-cyclonedxpythonlib"></a>OWASP CycloneDX. (2026b). *CycloneDX Python Library documentation, version 11.12.0*. cyclonedx-python-lib, released on PyPI 13 August 2026. [https://cyclonedx-python-library.readthedocs.io/en/v11.12.0/](https://cyclonedx-python-library.readthedocs.io/en/v11.12.0/)
- <a id="bib-shor1994"></a>Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. *Proceedings of the 35th Annual Symposium on Foundations of Computer Science (FOCS)*, 124–134. [https://doi.org/10.1109/SFCS.1994.365700](https://doi.org/10.1109/SFCS.1994.365700)
- <a id="bib-ncsc2025"></a>UK National Cyber Security Centre. (2025). *Timelines for migration to post-quantum cryptography*. NCSC guidance. [https://www.ncsc.gov.uk/guidance/pqc-migration-timelines](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines)
- <a id="bib-nsa_cnsa2_faq_v2_2"></a>US National Security Agency. (2026). *Commercial National Security Algorithm Suite 2.0 and Quantum Computing Frequently Asked Questions, Version 2.2*. NSA Cybersecurity Information Sheet. [https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI\_CNSA\_2.0\_\_FAQ\_v2.2.PDF](https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0__FAQ_v2.2.PDF)

---

**← 上一页：** [第 24 章：多变量签名方案](../part-4-code-isogeny/ch24-the-other-families) ｜ **下一页：** [第 26 章：密码敏捷性](ch26-crypto-agility) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
