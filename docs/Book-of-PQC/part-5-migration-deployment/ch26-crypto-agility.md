---
title: Chapter-26-Cryptographic-Agility
parent: Part-5-Migration-and-Deployment
---

# <a id="_top"></a>第 26 章：密码敏捷性

[首页](../index) › [第五部分：迁移与部署](index) › 第 26 章：密码敏捷性

## 本页目录

- [一个无法迁移的 JWT 签名器](#a-jwt-signer-that-cannot-move)
- [数学预备：标识符、MTI、弃用信号](#math-preliminaries-identifiers-mti-deprecation-signaling)
- [六个架构领域](#six-architectural-areas)
  - [密码可观测性](#cryptographic-observability)
  - [治理与政策](#governance-and-policy)
  - [模块化密码架构](#modular-cryptographic-architecture)
  - [协议级适应性](#protocol-level-adaptability)
  - [运维工具](#operational-tooling)
  - [生命周期管理](#lifecycle-management)
- [敏捷性在实践中如何失效](#how-agility-fails-in-practice)
- [权衡：敏捷性带来什么，代价是什么](#tradeoffs-what-agility-buys-and-what-it-costs)
- [练习](#exercises)
- [参考文献](#references)

第 25 章构建了盘点产物：一份覆盖五触点 Python 应用的 CycloneDX 1.6 CBOM。第 26 章是使用它的架构纪律。CBOM 告诉团队哪些算法部署在何处；密码敏捷性告诉团队如何替换其中的每一个，而无需重构周边代码。RFC 7696（Housley, 2015）把算法敏捷性定义为一个协议的性质：它“能够随时间从一个算法套件轻松迁移到另一个更理想的套件”。NIST 网络安全白皮书（CSWP）39（Barker et al., 2025）把该定义扩展到整个系统，指出了在“协议、应用、软件、硬件、固件和基础设施中”替换和适配密码算法同时“保持安全性和持续运行”所需的能力。

本章走过六个架构领域，在每一个领域中，“敏捷还是脆弱”这一问题都必须单独决定。六领域的划分是 Encryptorium 的综括，而非任何单一标准文件所主张的分类法。每个领域都溯源到它的主要参考。贯穿的示例复用第 25 章的四个应用层触点（`tls_endpoint_api`、`jwt_signing`、`password_hashing`、`webhook_hmac`），使本章保持具体而不引入新的应用。第 25 章的第五个触点 `blockchain_validator_sig`，在协议级适应性一节中锚定一次，那里正是智能合约不可变性约束具体适用的地方。

## <a id="a-jwt-signer-that-cannot-move"></a>一个无法迁移的 JWT 签名器

第 25 章的 `jwt_signing` 触点是一条简短的签名路径。第 25 章把它盘点为 RS256。代码块 1 改用 HMAC-SHA256，使该块只依赖标准库（CPython 不自带 RSA），而它划出的敏捷性边界对两种原语都相同。练习 2 会把一个非对称家族放回去。第一个版本在每个调用点硬编码算法。第二个版本把算法存为标识符，经由一个注册表路由，并在验证时从令牌头部把标识符读回来。代码块 1 展示两个版本，并在各自之下对同一载荷签名。

```python
# Block 1: brittle vs agile JWT signer, stdlib only.
import base64, hashlib, hmac, json


SECRET = b"pedagogical-secret-bytes-only"


def b64url(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


# --- brittle: HS256 hard-coded everywhere ---
def sign_brittle(payload):
    header = b64url(b'{"typ":"JWT"}')
    body = b64url(json.dumps(payload).encode())
    signed = f"{header}.{body}".encode()
    sig = hmac.new(SECRET, signed, hashlib.sha256).digest()
    return f"{header}.{body}.{b64url(sig)}"


def verify_brittle(token):
    header, body, sig_in = token.split(".")
    signed = f"{header}.{body}".encode()
    expected = b64url(hmac.new(SECRET, signed, hashlib.sha256).digest())
    return hmac.compare_digest(sig_in, expected)


# --- agile: identifier registry, header-driven verification ---
REGISTRY = {
    "HS256": (hashlib.sha256, False),
    "HS384": (hashlib.sha384, False),
    "HS512": (hashlib.sha512, False),
    "HS1":   (hashlib.sha1,   True),     # True = retired
}


def sign_agile(payload, alg):
    hash_fn, retired = REGISTRY[alg]
    if retired:
        raise ValueError(f"algorithm {alg} is retired")
    header = b64url(json.dumps({"typ": "JWT", "alg": alg}).encode())
    body = b64url(json.dumps(payload).encode())
    signed = f"{header}.{body}".encode()
    sig = hmac.new(SECRET, signed, hash_fn).digest()
    return f"{header}.{body}.{b64url(sig)}"


def verify_agile(token):
    header, body, sig_in = token.split(".")
    alg = json.loads(base64.urlsafe_b64decode(header + "==="))["alg"]
    if alg not in REGISTRY:
        return False
    hash_fn, retired = REGISTRY[alg]
    if retired:
        return False
    signed = f"{header}.{body}".encode()
    expected = b64url(hmac.new(SECRET, signed, hash_fn).digest())
    return hmac.compare_digest(sig_in, expected)


payload = {"sub": "user-42"}
brittle = sign_brittle(payload)
agile256 = sign_agile(payload, "HS256")
agile512 = sign_agile(payload, "HS512")
print(verify_brittle(brittle), verify_agile(agile256), verify_agile(agile512))
# ==> True True True
```

本章打印的每个 Python 代码块，同时也是配套仓库中 `chapter-code/ch26/` 下的独立文件，每个代码块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆方法和它们运行的环境。

脆弱版本根本不输出 `alg` 头部，因此一个读取线上令牌的迁移审计工具无法知道是哪个哈希函数对它们签了名。敏捷版本在头部承载标识符，因此同一个工具无需读取源码就能统计 HS256 的使用。添加 HS512 是一次注册表编辑，而不是改动签名器或验证器。退役 HS1 只是其注册表条目中的一个标志，之后签名和验证都会拒绝它，而无需调用方做任何改动。

脆弱版本刻意做成一个类似 JWT 的教学令牌，而非符合标准的 JWS：RFC 7515 §4.1.1 把 `alg` Header Parameter 标记为 `MUST be present`（Jones et al., 2015），因此脆弱对象会被符合规范的验证器拒绝。省略 `alg` 使可观测性代价变得可见。生产级验证器需要的不止敏捷版本中的头部派发。RFC 8725 §3.1 要求库（a）只接受调用方指定的算法集合，（b）检查头部 `alg` 与所执行的操作相匹配，并且（c）对每个密钥只使用一种算法，并在操作运行时检查这一点（Sheffer et al., 2020）。代码块 1 仅演示了标识符驱动的派发。生产级 JWT 验证还需要密钥 ID 查找、签发者与受众检查、过期检查，以及密钥到算法的绑定。

**图 26.1：敏捷性边界。** 可变原语位于边界的一侧；稳定的标识符与参数处理代码位于另一侧。

![jwt\_signing 触点的敏捷性边界。](../figures/ch26-fig1.svg)

*图 26.1. 第 25 章 `jwt_signing` 触点的敏捷性边界，绘制成生产架构的形态，而不是代码块 1 的精确代码。左侧的原语可以在不触碰右侧稳定组件的情况下被替换。代码块 1 覆盖标识符-注册表这一边。密钥 ID 查找这一边是一个 JWKS 层，生产代码应自行添加。*

## <a id="math-preliminaries-identifiers-mti-deprecation-signaling"></a>数学预备：标识符、MTI、弃用信号

RFC 7696 §2.1 要求协议具备“一种识别正在使用的算法或套件的机制”（Housley, 2015）。标识符可以位于协议本身之中（JWT 的 `alg` 头部、TLS 的 `CipherSuite` 码点、X.509 的 `AlgorithmIdentifier` OID），也可以位于管理平面中。RFC 7696 §2.1 推荐使用 IANA 注册表。一旦标识符被加入注册表，它“不应被更改或删除”，但可以被标记为已弃用。

仅有标识符还不够。RFC 7696 §2.2 要求使用密码学的 IETF 协议“指定一个或多个强制的必选实现（mandatory-to-implement）算法或套件”（Housley, 2015）。对于嵌入在另一个协议中的协议，§2.2.1 把这一选择置于外层系统级规范中：S/MIME 为其对 CMS 的使用指定了强制必选实现算法，而 CMS 本身不指定。强制必选实现（mandatory-to-implement, MTI）集合是每个符合规范的实现都认同的下限。可选算法扩展该集合而不将其碎片化。§2.2 的指导是保持 MTI 集合小，并将其视为“必然会随时间变化”的东西。MTI 集合是标准机构用来推动一个生态完成迁移的旋钮。

标识符加上 MTI 赋予协议一张菜单的形态。弃用信号告诉实现何时停止供应菜单上的某一项。NIST SP 800-131A Rev. 2 把四种批准状态成文，并给出明确的切换日期（Barker &amp; Roginsky, 2019）。

| 状态 | 该文件说明它允许什么 |
| --- | --- |
| 可接受（Acceptable） | 使用，目前未发现安全风险 |
| 已弃用（Deprecated） | 使用，但用户接受一定的安全风险 |
| 遗留使用（Legacy use） | 仅处理已受保护的数据 |
| 不允许（Disallowed） | 不得用于施加密码学保护 |

状态是同时附加到一个算法、一个密钥长度和一个操作上的，而不是单独附加到算法上。正因如此，才能对同一个原语同时成立其中两项：双密钥 TDEA 加密是不允许的，而双密钥 TDEA 解密是遗留使用，因此实现可以停止签发，而不会让已签发的内容搁浅（Barker &amp; Roginsky, 2019）。一个设计良好的注册表会在每个标识符旁承载一个状态。代码块 1 的注册表只承载一个退役标志，正如 `REGISTRY["HS1"]` 所示，而下面的代码块 3 为每个条目赋予这四个名称之一。

带命名空间的标识符把算法家族、参数集和模式打包进单个字符串。代码块 2 解析一个小示例。

```python
# Block 2: a namespaced identifier parser.
def parse_algid(algid):
    parts = algid.split("/")
    primitive = parts[0]
    params = {}
    for kv in parts[1:]:
        k, _, v = kv.partition("=")
        params[k] = v if v else True
    return primitive, params


print(parse_algid("RSA-PSS/SHA-256/salt=32"))
print(parse_algid("ML-DSA-65"))
print(parse_algid("HMAC-SHA256/deprecated"))
# ==> ('RSA-PSS', {'SHA-256': True, 'salt': '32'})
# ==> ('ML-DSA-65', {})
# ==> ('HMAC-SHA256', {'deprecated': True})
```

该解析器把原语（`RSA-PSS`、`ML-DSA-65`、`HMAC-SHA256`）与一个标志-值参数集分开。TLS 的 `SignatureScheme` 码点比这更紧凑；第 25 章使用的 CycloneDX 1.6 `parameterSetIdentifier` 字段则更宽松。两者遵循相同的原则：标识符承载足够的信息来路由验证器，而无需调用方知道该调用哪个原语。

## <a id="six-architectural-areas"></a>六个架构领域

下面六个领域是横跨 RFC 7696、CSWP 39 和 NIST IR 8547 的 Encryptorium 综括（Moody et al., 2024）。CSWP 39 在第 3 节讨论协议级机制，在第 4 节讨论系统实现，在第 5 节讨论战略规划（Barker et al., 2025）。六领域的划分横切这三节，而不遵循 CSWP 39 自己的提纲。每个领域开篇都指明其主要来源，并指出最能说明它的第 25 章触点。

### <a id="cryptographic-observability"></a>密码可观测性

主要来源：NIST IR 8547（Moody et al., 2024）和 CycloneDX CBOM（OWASP CycloneDX, 2025）。第 25 章触点：`tls_endpoint_api`。

第 25 章把盘点交回为一份 CycloneDX 1.6 文档，每个条目上都有 `bom-ref` 和 `encryptorium:quantum-status`。敏捷性使可观测性变得持续。敏捷模式在每次发布时从实时配置重新生成 CBOM，并把 `encryptorium:quantum-status` 列的 diff 视为一次变更管理事件。脆弱模式只在迁移开始时盘点一次，此后从不更新该产物。

TLS 端点说明了什么最难观测。边缘终止、保存在硬件安全模块（HSM）中的密钥，以及厂商管理的 PKI，都把算法选择推到应用源码树之外。第 25 章在“是什么让一份盘点出错”中把 HSM 管理的密钥作为带外密码学讨论过。其敏捷性后果是：可观测性必须触及 HSM 目录和负载均衡器配置，而不仅是应用仓库。

### <a id="governance-and-policy"></a>治理与政策

主要来源：NIST CSWP 39 §5.1—5.2（Barker et al., 2025）、NSA CNSA 2.0（US National Security Agency, 2022）、NCSC 2025（UK National Cyber Security Centre, 2025）。第 25 章触点：`password_hashing`。

CSWP 39 §5.1 要求密码敏捷性工作考虑标准、法规和强制要求对算法过渡的影响。它没有列出下面归类的任何一份文件，因此这种归类是 Encryptorium 的综括。FIPS 203、204 和 205 是 NIST 标准。CNSA 2.0 是 NSA 针对美国国家安全系统的政策，而不是法规。《健康保险可携性与责任法案》（HIPAA）安全规则是一部约束受涵盖实体和业务伙伴的美国联邦法规。支付卡行业数据安全标准（PCI DSS）是由合同强制执行的一项行业标准，而 NCSC 迁移时间表是国家指南。

CSWP 39 §5.2 涉及执行：一项安全政策命名强制必选实现算法，及时禁止脆弱算法，并被转化为自动化工具可以部署的机器可消费配置。NSA CNSA 2.0 为国家安全系统固定了具体的参数选择：ML-KEM-1024、ML-DSA-87，以及用于固件和软件签名的 LMS 或 XMSS（US National Security Agency, 2026 的第 7、8 页）。NCSC 2025 列出了“迁移活动的关键目标日期”（UK National Cyber Security Centre, 2025），第 25 章的开篇列出了它们，第 30 章的情境部分把它们放入完整时间表。

敏捷模式为每份获批算法清单指定负责人，发布该清单并附上明确的生效日期与到期日期，并用到期日期来把关 CI 检查，以确认没有未获批准的标识符进入已部署的资产群。脆弱模式把获批算法清单隐含在代码评审实践中，既没有记录是谁做出的选择，也没有记录它何时到期。

`password_hashing` 触点以缩影方式展示了治理问题。PBKDF2 的迭代次数必须随攻击者硬件的进步而提高，这意味着该次数是一个可调参数，而非常固定选择。把次数从 600,000 提高到 1,200,000 是谁的决定，这个决定何时做出，又是什么强制它在整个用户表上推广？没有明确的治理，答案就是“谁记得谁做”，而这会扩展成“永远没有人做”。

### <a id="modular-cryptographic-architecture"></a>模块化密码架构

主要来源：RFC 7696 §2.1（Housley, 2015）、CSWP 39 §3.1 和 §4（Barker et al., 2025）。第 25 章触点：`webhook_hmac`。

敏捷模式让每一次密码调用都经由一个以算法标识符为键的注册表路由，把标识符与产物（密文、签名、密钥）一同存储，并在验证时把它读回。CSWP 39 §3.1 把算法识别规定为首个协议级要求。CSWP 39 §4 在系统层面覆盖同一问题，横跨六个小节。其中三个是可以在应用部署中实现解耦的层次：密码库 API（§4.1）、操作系统内核 API（§4.2），或云原生环境中的服务网格表面（§4.3）。另外三个把问题带到嵌入式系统（§4.4）、硬件（§4.5），以及位于遗留系统前方的密码网关（§4.6）。

`webhook_hmac` 触点是最容易陷入脆弱模式的地方，因为敏捷版本能带来的收益最少。一个在处理器中直接调用 `hmac.new(key, body, hashlib.sha256)` 的 webhook 签名器只有三行代码；一个基于注册表的版本有十行。权衡不在于这十行的成本；而在于这十行乘以每个处理器、再乘以每个散布着 SHA-256 引用的小版本的成本。

代码块 3 用 SP 800-131A 的四状态词汇和一个以触点名称为键的策略选择器来扩展代码块 1 的注册表。每个 POLICY 条目命名该注册表所服务的触点。`sign` 守卫在调用时同时拒绝 `disallowed` 和 `deprecated`。

> **警告——状态名称是 NIST 的；这些状态值不是**
>
> SP 800-131A Rev. 2 把它的四种状态赋予特定的算法、密钥长度和操作三元组，并配有带日期的过渡（Barker &amp; Roginsky, 2019）。对于 HMAC，它可以采用任何经批准的哈希函数，因此它完全通过密钥长度来路由：用于生成的密钥至少 112 位是可接受的，更短的则不允许，而验证为遗留使用接受更短的密钥。代码块 3 的条目借用这些词汇来记录某个组织的本地策略选择，若把它们读作对 NIST 逐算法状态的转录，则会在两个方向上都是错的。

```python
# Block 3: a registry with the SP 800-131A four-state vocabulary.
import hashlib, hmac


REGISTRY = {
    "HMAC-MD5":    {"hash": hashlib.md5,    "state": "disallowed"},
    "HMAC-SHA1":   {"hash": hashlib.sha1,   "state": "deprecated"},
    "HMAC-SHA256": {"hash": hashlib.sha256, "state": "acceptable"},
    "HMAC-SHA512": {"hash": hashlib.sha512, "state": "acceptable"},
}


POLICY = {
    "webhook_hmac":     "HMAC-SHA256",
    "internal_bus":     "HMAC-SHA512",
    "legacy_connector": "HMAC-SHA1",
}


def sign(touchpoint, key, body):
    alg = POLICY[touchpoint]
    entry = REGISTRY[alg]
    if entry["state"] in ("disallowed", "deprecated"):
        raise ValueError(f"{alg} is {entry['state']}")
    return alg, hmac.new(key, body, entry["hash"]).digest()


alg, sig = sign("webhook_hmac", b"key", b"body")
print(alg, len(sig))
try:
    sign("legacy_connector", b"key", b"body")
except ValueError as e:  # expected: policy rejects HMAC-SHA1 (deprecated)
    print(e)
# ==> HMAC-SHA256 32
# ==> HMAC-SHA1 is deprecated
```

同样的模式适用于协议层，那里的标识符是码点而非字符串；也适用于系统层，那里的注册表是密码 API 而非 Python 字典。形态相同：调用方传入一个触点（或连接，或策略），注册表返回原语。

### <a id="protocol-level-adaptability"></a>协议级适应性

主要来源：RFC 7696 §2.4 和 §2.6（Housley, 2015）、CSWP 39 §3.2（Barker et al., 2025）、RFC 9846（Rescorla, 2026）、RFC 9370（Tjhai et al., 2023）。第 25 章触点：`tls_endpoint_api`、`blockchain_validator_sig`。

RFC 9846（TLS 1.3）定义了协商机制：密码套件、`supported_groups` 和 `signature_algorithms` 扩展，以及 `key_share`（Rescorla, 2026）。叠加在其上的 PQ 和混合码点来自独立的 IETF 规范。RFC 10024 定义了 X25519MLKEM768 以及 SecP256r1MLKEM768 / SecP384r1MLKEM1024 混合方案（Kwiatkowski et al., 2026）。它们并不属于 RFC 9846 本身。

RFC 9370 用七个额外密钥交换变换类型（命名为 ADDKE1 到 ADDKE7）扩展 IKEv2（Tjhai et al., 2023）。因此，单个安全关联的建立可以在标准 Transform Type 4 密钥交换（KEX）之上叠加最多七个额外密钥交换。在 PQC 迁移中，那些额外交换可以在经典（EC）DH 之外携带一个或多个后量子机制，且只要组合交换中的任意一个保持安全，最终共享秘密就意图保持安全。IPsec 部署正是以这种方式在经典（EC）DH 交换之外携带一个或多个后量子 KEM，而无需重新设计协议。CSWP 39 §3.2 给出了切换的代价：选定一个切换日期（全局或逐安装），会牺牲与任何不支持新算法的实现的互操作性。

RFC 7696 §2.4 增加了防御性约束：密码算法协商“应当受到完整性保护（SHOULD be integrity protected）”（Housley, 2015）。未受保护的协商，正是“敏捷性在实践中如何失效”中降级攻击那一条以缩影方式所展示的。CSWP 39 §3.2.3 把同一要求称为算法协商的完整性。

第 25 章的 `tls_endpoint_api` 条目同时暴露了敏捷元素和脆弱元素。敏捷元素在于 TLS 1.3 是一个可协商且可扩展的协议，因此端点可以通过新的 `supported_groups` 和 `key_share` 码点（在 RFC 10024 中定义）以及库支持来采纳 ML-KEM 混合密钥交换，而无需新的 TLS 版本。脆弱元素是端点背后被钉死的协商列表（一位运营者在负载均衡器中把 `ssl_ecdh_curve` 固定为单个经典群，或者一个太旧、不认识混合码点的 TLS 库），这会把敏捷性压平到运营者重新构建的程度为止。

有些协议在设计上就排除了原地更改算法。以太坊虚拟机（EVM）预编译、共识协议以及验证者客户端所接受的签名方案，都在网络层被固定。已部署的智能合约在固定地址上的字节码同样不可变，除非采用代理模式，将调用委托给一个可替换的实现合约。整个网络的密码学升级通过协调一致的硬分叉落地，而不是通过重写注册表。硬分叉的节奏是运营者的决定：哪些客户端在哪个版本中交付升级，网络商定哪个分叉激活区块，如果升级错过其激活时点则适用哪条回退路径。加入第 25 章的 `blockchain_validator_sig` 触点锚定了这个案例：协议层的算法敏捷性受制于运营者的部署产物，在这里就是验证者客户端的发布。第 41 章走过治理机制以及协调此类升级的三个案例研究：一个经 BIP 流程的 Bitcoin 软分叉提案、一个经 All Core Devs 论坛的以太坊硬分叉，以及一次跨链桥升级。

### <a id="operational-tooling"></a>运维工具

主要来源：NIST CSWP 39 §4.3 和 §5.3（Barker et al., 2025）。第 25 章触点：`jwt_signing`。

证书生命周期管理器、密钥轮换自动化、CI/CD 密码学检查器以及依赖扫描器都属于这一层。CSWP 39 §4.3 把服务网格视为集中化密码策略的一个横切位置。CSWP 39 §5.3 涉及供应链维度，那里的工具必须向上游触达厂商提供的组件。

敏捷模式把密码态势检查集成到 CI 中。当一个拉取请求引入硬编码的 `"SHA-1"` 或未轮换的私钥时，一个检查器会让构建失败。一个夜间任务重新生成 CBOM，并与昨晚的版本做 diff。脆弱模式把算法选择视为一个代码评审问题，没有任何自动化检查。

`jwt_signing` 触点具体地展示了运维表面。签名密钥存放在哪里？它多久轮换一次？公钥是经由一个支持基于密钥 ID 滚动的 JSON Web Key Set（JWKS）端点分发，还是一个需要重新部署才能更改的静态密钥？来自模块化架构一节的算法标识符机制是必要的。没有 JWKS 轮换机制，算法变更仍然需要所有验证器同时重新部署。

### <a id="lifecycle-management"></a>生命周期管理

主要来源：NIST CSWP 39 §3.2.2（Barker et al., 2025）、NIST SP 800-131A Rev. 2（Barker &amp; Roginsky, 2019）。第 25 章触点：`password_hashing`。

CSWP 39 §3.2.2 涉及“提供预期变更的通知”，这是协议设计者向实现者示意某个算法正走向 `deprecated`、`legacy-use` 或 `disallowed` 的机制。NIST SP 800-131A Rev. 2 给出过渡时间表：四个批准状态类别，以及每种算法和密钥长度组合的明确切换日期（Barker &amp; Roginsky, 2019）。CSWP 39 §2.1（“过渡的长周期”）记载，Triple-DES 到 AES 的过渡在 AES 标准化（2001 年）与三密钥 Triple-DES 于 2023 年 12 月 31 日之后被禁止用于施加密码学保护之间历时 23 年（SP 800-131A Rev. 2，尽管 CSWP 39 §2.1 把同一禁令描述为在 2024 年完成）（Barker et al., 2025）（Barker &amp; Roginsky, 2019）。

敏捷模式把轮换节奏写入注册表（代码块 3 中的 `state` 字段），发布一份可以按计划演练的轮换运行手册，并把每次轮换记录到 CBOM 上。脆弱模式按消防演习式的日程轮换，由 CVE 驱动而非由计划驱动。

`password_hashing` 触点是最微妙的生命周期案例，因为原语的输出存在于每个用户逐行存储的密码哈希之中。轮换 PBKDF2 迭代次数无法强制每个用户登录并重新派生哈希。敏捷模式同时携带逐行迭代次数和一个目标迭代次数，并在用户下次成功登录时迁移每一行。脆弱模式要么在首次部署时冻结迭代次数，要么强制一次全局密码重置。

**图 26.2：叠加在第 25 章四个应用层触点上的六领域地图。** 一个紧凑的矩阵，以六个架构领域为行、第 25 章的四个应用层触点为列。阴影单元格表示主导每个触点敏捷性态势的领域。第 25 章的第五个触点 `blockchain_validator_sig` 从该矩阵中省略。它已在上文协议级适应性一节中处理。

![按第 25 章触点划分的六个架构领域。](../figures/ch26-fig2.svg)

*图 26.2. 六个架构领域对照第 25 章四个应用层触点的映射。深蓝色单元格是触点的敏捷性态势最受其影响的领域。*

## <a id="how-agility-fails-in-practice"></a>敏捷性在实践中如何失效

四种架构失效模式。每一种对应上文六个领域中选择脆弱模式的那一个领域。每一种都有一个具名的例子，使失效具体而非泛泛。

**降级攻击。** RFC 7696 §2.4 正是出于这个原因建议对算法协商实施完整性保护，且强度是 SHOULD 而非 MUST（Housley, 2015）。POODLE 攻击（2014 年，CVE-2014-3566）利用一条未受保护的 SSL 3.0 回退路径，在现代 TLS 握手可用时，迫使客户端和服务器协商一个已被攻破的 CBC 模式密码。FREAK（2015 年，对 OpenSSL 为 CVE-2015-0204）是一次相关的降级，降至 512 位的出口级 RSA。在这两个案例中，应用代码的模块化程度都足以支持更强的密码。POODLE 利用了那些在握手失败后以 SSL 3.0 重试的客户端（Möller et al., 2014），而 FREAK 利用了若干 TLS 客户端实现中的一个缺陷（Adrian et al., 2015, sec. 3.2）。同样在 2015 年的 Logjam 暴露了一个协议缺陷：服务器的密钥交换签名没有覆盖所选的密码套件（Adrian et al., 2015, sec. 3.2）。协议级适应性与抗降级是同一个架构特性的两个方向。

**参数欺骗。** 当算法标识符被信任而未经完整性检查时，攻击者可以更改它。JWT `alg: none` 一族绕过（Auth0 于 2015 年 3 月的文章《Critical vulnerabilities in JSON Web Token libraries》）把每一个遵从头部而不对照策略交叉检查的库，变成了未签名令牌的接受预言机。一个相关类别是算法混淆，即一个库针对一个注册用于 RS 验证的密钥接受了 HS 签名的令牌（`jsonwebtoken` 中的 CVE-2015-9235）。CSWP 39 §3.2.3 用自己的话建议了同样的事：协议用于协商算法的机制应包含完整性保护（Barker et al., 2025）。同样的原则适用于令牌层面。代码块 1 的敏捷验证器通过查询注册表来抵御 `alg: none` 和未知算法类别。防御 HS/RS 混淆还需要把每个密钥记录绑定到其算法家族，而代码块 1 的单秘密设计并不涵盖这一点。练习 2 是随 Ed25519 一并加入这一绑定的自然位置。

**策略漂移。** 一份未以机械方式强制执行的获批算法清单会偏离已部署的资产群。一项说“2020 年后不得使用 SHA-1”的治理政策，只有当某个工具能确认今天没有任何服务在使用 SHA-1 时才有意义。CSWP 39 §5.2 把策略执行列为一个战略规划问题（Barker et al., 2025）。缓解措施是运维工具领域：一个 CI 检查，在出现未获批准的算法标识符时让构建失败；以及一个 CBOM diff，指出量子状态列发生改变的条目。

**HSM 锁定。** HSM 集中化密钥处理，但也集中化算法菜单。一个通过其管理 API 暴露 RSA-2048 和 ECDSA-P-256 的 HSM，无论应用的注册表支持什么，都只给它一组狭窄的选择。迁移到后量子签名算法需要 HSM 厂商的固件更新、一次新的密钥生成仪式，某些情况下还需要更换 HSM。该失效模式不是一次攻击。而是迁移时间表现在由 HSM 厂商设定，而非由组织自己的计划设定。可观测性和治理领域需要明确指定 HSM 边界，以便把厂商的路线图作为一项敏捷性输入来跟踪。

## <a id="tradeoffs-what-agility-buys-and-what-it-costs"></a>权衡：敏捷性带来什么，代价是什么

下表为每个领域命名敏捷模式和脆弱模式，并指出最能说明每个领域的第 25 章触点。脆弱模式并不总是错的。

| 领域 | 敏捷模式 | 脆弱模式 | 第 25 章触点 |
| --- | --- | --- | --- |
| 可观测性 | 每次发布重新生成 CBOM；对量子状态做 diff | 一次性盘点文档 | `tls_endpoint_api` |
| 治理 | 有负责人、带生效/到期日期的获批算法清单 | 算法选择隐含于代码评审 | `password_hashing` |
| 模块化架构 | 以注册表为键的密码 API；标识符随产物存储 | 算法在每个调用点硬编码 | `webhook_hmac` |
| 协议适应性 | TLS 1.3 协商；RFC 9370 混合 KEX | 钉死的密码套件；单算法协议 | `tls_endpoint_api` |
| 运维工具 | CI 密码检查；夜间 CBOM diff；基于 JWKS 的密钥轮换 | 仅代码评审检查；静态 JWKS | `jwt_signing` |
| 生命周期管理 | 逐产物参数标签，配有计划中的轮换节奏 | 由消防演习驱动的轮换 | `password_hashing` |

并非每个系统在每个领域都需要敏捷性。RFC 7696 §3.2 的标题是“太多选择可能有害”（Housley, 2015）。一张无界的密码套件菜单会损害互操作性并使实现者困惑。对于一个长期存续、其威胁模型包含 NCSC 的 2035 目标日期或可比的某国目标日期的系统，工程投入是合理的。对于一个密钥在一周内过期的用完即弃脚本，敏捷性是开销。第 25 章的盘点是告诉团队哪些系统落在线哪一侧的产物。

对于长期存续的系统，最低可行敏捷性比“支持每种算法”更窄。所需的组成部分有五项。知道密码学用在何处（可观测性）。把标识符与其保护的产物一同存储（模块化架构）。把标识符绑定到一项带生效和到期日期的书面策略（治理）。轮换密钥而无需重新部署每个验证器（运维工具）。运行一条带日期的弃用路径，不使已受保护的数据搁浅（生命周期管理）。RFC 7696 从反面表达了同一点。仅有标识符机制还不够：维护实现和运营服务的人员仍然必须为新算法开发、部署和调整配置设置，并弃用或禁用旧算法（Housley, 2015, sec. 1）。其 §2.6 记载了实现者和管理员对迈出最后一步有多么不情愿。

混合方案（第 27 章）是一个具体的协议级敏捷性机制，而不是敏捷性的全部。CSWP 39 §3.2.4 把混合方案呈现为一种在后量子密码学过渡期间面对不确定性保持安全的方式。敏捷性是使混合方案成为若干选择之一而非唯一路径的架构特性。

## <a id="exercises"></a>练习

1. 选择一个你熟悉的服务或开源项目。让它走过六个架构领域（可观测性、治理、模块化架构、协议适应性、运维工具、生命周期管理）。产出一张六行表格：对每个领域，指出一个具体的脆弱点和一个已经存在的敏捷元素。明确引用该系统使用的算法标识符（TLS 密码套件、JWT `alg` 值、OID）。
2. 扩展代码块 1 的注册表，在 HMAC 家族之外还覆盖 Ed25519。签名和验证路径需要独立的密钥材料和独立的原语调用，因此注册表条目现在必须同时承载一个家族标识符和哈希函数。在 `HS256` 和 `Ed25519` 之下对一个测试载荷签名，并验证头部驱动的选择器为每种算法挑选了正确的验证器。一个标准库 Ed25519 随第 27 章提供：`solutions/ch27-hybrid` 下 `hybrid` 包中的 `ed25519_sign` 和 `ed25519_verify`。
3. 扩展第 25 章的 CBOM 生成器。为每个 `cryptographic-asset` 组件添加一个 `encryptorium:agility-status` 属性。若该触点有算法标识符和轮换策略，值为 `"agile"`；若两者只有其一，为 `"partial"`；若两者皆无，为 `"brittle"`。在四个应用层第 25 章触点上运行生成器，并打印所得标签。
4. 为一个必须在 NCSC 2035 目标日期前退役的 RSA-2048 签名密钥编写一份单页弃用计划。涵盖四个问题。检测：团队如何知道该密钥仍在使用？轮换触发：什么事件安排替换？回滚路径：如果替换在生产中验证失败会发生什么？可观测性信号：在整个推广过程中 CBOM diff 显示什么？指出每一步触及六个架构领域中的哪一个。

这些练习的完整解答与编辑说明见[附录 D，第 26 章](../appendix-d-solutions/ch26)。另有一条独立轨道，用于重建而非阅读：`exercises/ch26-agility` 包把本章所教的每个函数都替换成了桩。运行 `PQC_IMPL=exercises pytest tests/ch26`，对照证明参考实现的那个套件来给你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-adrianetal2015logjam"></a>Adrian, D., Bhargavan, K., Durumeric, Z., Gaudry, P., Green, M., Halderman, J. A., Heninger, N., Springall, D., Thomé, E., Valenta, L., VanderSloot, B., Wustrow, E., Zanella-Béguelin, S., &amp; Zimmermann, P. (2015). Imperfect Forward Secrecy: How Diffie-Hellman Fails in Practice. *Proceedings of the 22nd ACM SIGSAC Conference on Computer and Communications Security (CCS 2015)*, 5–17. [https://doi.org/10.1145/2810103.2813707](https://doi.org/10.1145/2810103.2813707)
- <a id="bib-nist_cswp_39"></a>Barker, E., Chen, L., Cooper, D., Moody, D., Regenscheid, A., Souppaya, M., Newhouse, B., Housley, R., Turner, S., Barker, W., &amp; Kent, K. (2025). *Considerations for Achieving Crypto Agility: Strategies and Practices* (Cybersecurity White Paper NIST CSWP 39-upd1). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.CSWP.39-upd1](https://doi.org/10.6028/NIST.CSWP.39-upd1)
- <a id="bib-nist_sp800_131a"></a>Barker, E., &amp; Roginsky, A. (2019). *Transitioning the Use of Cryptographic Algorithms and Key Lengths*. NIST Special Publication 800-131A, Revision 2. [https://doi.org/10.6028/NIST.SP.800-131Ar2](https://doi.org/10.6028/NIST.SP.800-131Ar2)
- <a id="bib-rfc7696"></a>Housley, R. (2015). *Guidelines for Cryptographic Algorithm Agility and Selecting Mandatory-to-Implement Algorithms*. IETF RFC 7696 (BCP 201). [https://doi.org/10.17487/RFC7696](https://doi.org/10.17487/RFC7696)
- <a id="bib-rfc7515"></a>Jones, M. B., Bradley, J., &amp; Sakimura, N. (2015). *JSON Web Signature (JWS)*. IETF RFC 7515. [https://doi.org/10.17487/RFC7515](https://doi.org/10.17487/RFC7515)
- <a id="bib-draftietftlsecdhemlkem"></a>Kwiatkowski, K., Kampanakis, P., Westerbaan, B., &amp; Stebila, D. (2026). *Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms for TLS 1.3*. RFC 10024. [https://doi.org/10.17487/RFC10024](https://doi.org/10.17487/RFC10024)
- <a id="bib-mollerduongkotowicz2014"></a>Möller, B., Duong, T., &amp; Kotowicz, K. (2014). *This POODLE Bites: Exploiting the SSL 3.0 Fallback*. Google security advisory. [https://www.openssl.org/~bodo/ssl-poodle.pdf](https://www.openssl.org/~bodo/ssl-poodle.pdf)
- <a id="bib-nist_ir_8547"></a>Moody, D., Perlner, R., Regenscheid, A., Robinson, A., &amp; Cooper, D. (2024). *Transition to Post-Quantum Cryptography Standards* (Internal Report NIST IR 8547 (Initial Public Draft)). National Institute of Standards and Technology. [https://doi.org/10.6028/NIST.IR.8547.ipd](https://doi.org/10.6028/NIST.IR.8547.ipd)
- <a id="bib-cyclonedx_cbom"></a>OWASP CycloneDX. (2025). *Cryptography Bill of Materials (CBOM) capability*. Open specification at cyclonedx.org. [https://cyclonedx.org/capabilities/cbom/](https://cyclonedx.org/capabilities/cbom/)
- <a id="bib-rfc9846"></a>Rescorla, E. (2026). *The Transport Layer Security (TLS) Protocol Version 1.3*. RFC 9846. [https://doi.org/10.17487/RFC9846](https://doi.org/10.17487/RFC9846)
- <a id="bib-rfc8725"></a>Sheffer, Y., Hardt, D., &amp; Jones, M. B. (2020). *JSON Web Token Best Current Practices*. IETF RFC 8725, BCP 225. [https://doi.org/10.17487/RFC8725](https://doi.org/10.17487/RFC8725)
- <a id="bib-rfc9370"></a>Tjhai, C., Tomlinson, M., Bartlett, G., Fluhrer, S., Van Geest, D., Garcia-Morchon, O., &amp; Smyslov, V. (2023). *Multiple Key Exchanges in the Internet Key Exchange Protocol Version 2 (IKEv2)*. IETF RFC 9370. [https://doi.org/10.17487/RFC9370](https://doi.org/10.17487/RFC9370)
- <a id="bib-ncsc2025"></a>UK National Cyber Security Centre. (2025). *Timelines for migration to post-quantum cryptography*. NCSC guidance. [https://www.ncsc.gov.uk/guidance/pqc-migration-timelines](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines)
- <a id="bib-nsa_cnsa2"></a>US National Security Agency. (2022). *Commercial National Security Algorithm Suite 2.0*. NSA Cybersecurity Advisory. [https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA\_CNSA\_2.0\_ALGORITHMS.PDF](https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS.PDF)
- <a id="bib-nsa_cnsa2_faq_v2_2"></a>US National Security Agency. (2026). *Commercial National Security Algorithm Suite 2.0 and Quantum Computing Frequently Asked Questions, Version 2.2*. NSA Cybersecurity Information Sheet. [https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI\_CNSA\_2.0\_\_FAQ\_v2.2.PDF](https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0__FAQ_v2.2.PDF)

---

**← 上一页：** [第 25 章：密码资产盘点优先：CBOM](ch25-inventory-first-cbom) ｜ **下一页：** [第 27 章：混合方案的实践](ch27-hybrid-schemes-in-practice) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：Oct 21, 2026*
