---
title: Chapter-28-TLS-1.3-Migration
parent: Part-5-Migration-and-Deployment
---

# <a id="_top"></a>第 28 章：TLS 1.3 迁移

[首页](../index) › [第五部分：迁移与部署](index) › 第 28 章：TLS 1.3 迁移

## 本页目录

- [一个必须在 2031 年前迁移的 tls\_endpoint\_api](#a-tls_endpoint_api-that-must-move-by-2031)
- [TLS 1.3 组协商](#tls-13-group-negotiation)
- [分步部署](#step-by-step-deployment)
  - [资产盘点评估](#fleet-assessment)
  - [服务器配置](#server-configuration)
  - [渐进式推广](#progressive-rollout)
- [密码分析：协商降级与 HNDL 范围](#cryptanalysis-negotiation-downgrade-and-the-hndl-scope)
- [权衡](#tradeoffs)
- [第 28 章的终点与第 29 章的起点](#where-chapter-28-ends-and-chapter-29-picks-up)
- [练习](#exercises)
- [参考文献](#references)

一旦端点的 TLS 栈已经支持 X25519MLKEM768，加入该混合方案就只是一次配置变更，协议协商会处理其余部分。若某个组件尚不支持该混合方案，工作则改为从运行时升级、供应商提供的路径，或一项让后量子流量绕过该组件的架构变更开始。第 27 章给出了构造：组合器、线格式，以及“至少一方成立”的安全性论证。第 28 章给出运营者的操作手册，在内部截止日期下、面对一个在线资产群，并带有监控与回滚。

这次推广所缓解的威胁是“先收集、后解密”（harvest now, decrypt later）应用于会话机密性。今天记录下密文的攻击者，若日后获得大规模量子计算机，便能解密。第 1 章梳理了该模型。X25519MLKEM768 保护被记录的会话免受该对手攻击。它不能防御今天就能冒充服务器的主动攻击者，不能防御泄露的 TLS 秘密、被攻陷的会话票据或预共享密钥（PSK）材料，也不能防御可实现实时中间人（MITM）攻击的伪造证书链。证书层面与 PKI 迁移见第 29 章，针对团队自有的层级结构。本章的运维工具位于 [`solutions/ch28-tls-migration/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch28-tls-migration)。

## <a id="a-tls_endpoint_api-that-must-move-by-2031"></a>一个必须在 2031 年前迁移的 `tls_endpoint_api`

第 25 章的 CBOM 记录了一个 `tls_endpoint_api` 接触点，起始状态如下：TLS 1.2、ECDHE-ECDSA-AES256-GCM-SHA384、曲线 P-256，部署于 2022-06-15。该记录的 `exposure` 标签为 `public`，该端点受组织的后量子迁移计划约束。该计划跟踪 NCSC 2025 提出的“迁移活动关键目标日期”（UK National Cyber Security Centre, 2025）。第 25 章开篇列出了这些日期，第 30 章的上下文一节将它们放入完整时间表。该计划的第一波——必须在 2031 年前完成的最高优先级迁移——包含此端点。

推广的第一周是资产盘点。端点路径上的每个客户端和服务器都被归类为就绪（ready）、受限（gated）或受阻（blocked）。就绪表示已部署版本已经支持 X25519MLKEM768。受限表示该库在比当前运行的运行时更新的版本中支持该混合方案。受阻表示该库不在版本矩阵中，因此分类器不知道有哪个版本支持该混合方案。盘点确定了配置、金丝雀发布与推广的操作顺序。

## <a id="tls-13-group-negotiation"></a>TLS 1.3 组协商

TLS 1.3 通过 `supported_groups` 和 `key_share` 扩展协商出用于密钥建立的单个 `NamedGroup`（RFC 9846 §4.3.7、§4.3.8（Rescorla, 2026））。客户端按偏好顺序列出支持的组，并可以为其子集提供密钥共享。服务器选择一个双方都支持的组，方法是在 ServerHello 中接受已提供的密钥共享，或通过 HelloRetryRequest 请求另一个双方都支持的组。选择策略在服务器侧，且不必遵循客户端的顺序。协商完整性由 TLS 1.3 转录哈希提供：握手消息一旦进入转录，对其的任何修改都会使派生密钥失效。一旦双方完成握手，攻击者无法悄无声息地改写所选组。

本章引用 RFC 9846 而非 RFC 8446。RFC 9846 于 2026 年 7 月重新规定了 TLS 1.3，保留相同的协议版本号并使 RFC 8446 作废（Rescorla, 2018, 2026）。其第 1.2 节列出了技术变更，并在列表之前停用了“master”这一秘密术语。其中四项变更以及该改名会影响正在执行此次推广的运营者。

| 变更（RFC 9846 §1.2） | 在推广中意味着什么 |
| --- | --- |
| 禁止复用 KeyShare（§4.3.8） | 每个连接生成新的共享；仍接受复用共享的对端 |
| 不得协商 TLS 1.0 和 1.1 | 与下文设置的 `MinProtocol` 下限配套 |
| 新增 `general_error` 告警（117） | 一个仪表盘尚不认识的告警值 |
| 修正扩展长度界限 | 仅解析器层面，无配置变更 |
| ”master secret” 更名为 “main secret” | 字段与日志名称，而非线格式 |

KeyShare 规则在这里具有实际约束力。ML-KEM 密钥生成的开销高于 X25519 密钥生成，正是这种压力让缓存密钥共享在繁忙的资产群上显得诱人。RFC 9846 §4.3.8 规定，客户端和服务器不得（MUST NOT）为多个连接复用密钥共享；又因为 RFC 8446 曾允许复用，接收方实现必须（MUST）允许对端复用。该要求刻意是单边的：收紧你自己的行为，容忍尚未收紧的对端。

第 27 章给出了组合器论证，且它是有条件的。Bindel、Brendel、Fischlin、Goncalves 和 Stebila 2019 证明，当其构建所依赖的双 PRF 与 PRF 是安全的，且至少有一个组件是 IND-CCA KEM 时，他们的双 PRF 组合器是 IND-CCA 安全的（Bindel et al., 2019, sec. 3.2）。X25519MLKEM768 并不是字面上的那个构造。它是 TLS 1.3 握手内部的密钥协商，其 X25519 部分是原始 Diffie-Hellman，作为 KEM“并不在形式上满足 IND-CCA2 安全性”，但对 TLS 1.3 中的临时密钥交换来说是安全的（Stebila et al., 2026, sec. 2）。当共享秘密长度固定时，RFC 9954 将其构造与双 PRF 组合器对应起来（Stebila et al., 2026, sec. 6），而 RFC 10024 表示该安全性分析“关键依赖于 TLS 1.3 消息转录”（Kwiatkowski et al., 2026, sec. 6）。

## <a id="step-by-step-deployment"></a>分步部署

可运行包位于 [`solutions/ch28-tls-migration/`](https://github.com/Encryptorium/book-of-pqc-code/tree/main/solutions/ch28-tls-migration)。

### <a id="fleet-assessment"></a>资产盘点评估

在改动服务器配置之前，对照下面这张最低版本表，对路径上的每个组件进行分类：

| 组件类别 | 库 / 产品 | 最早版本 | 来源 |
| --- | --- | --- | --- |
| 服务器 TLS 栈 | OpenSSL | 3.5.0（2025 年 4 月） | (OpenSSL Project, 2025; The OpenSSL Project Authors, 2025) |
| 服务器 TLS 栈 | nginx（经由 OpenSSL 3.5+） | 通过 OpenSSL 后端 | (van de Sande, 2025) |
| 客户端运行时 | Go `crypto/tls` | Go 1.24（2025 年 2 月） | (The Go Authors, 2025; Valsorda, 2024) |
| Web 浏览器 | Chrome（桌面版） | Chrome 131（2024 年 11 月） | (Adrian et al., 2024; Bommana, 2024) |
| Web 浏览器 | Firefox（桌面版，TCP） | Firefox 132（2024 年 10 月） | (Mozilla, 2024; Schanck, 2024) |
| Web 浏览器 | Firefox（桌面版，HTTP/3） | Firefox 135（2025 年 2 月） | (Mozilla, 2025) |
| 平台 TLS | iOS、iPadOS、macOS | OS 26 系列 | (Apple, 2025) |

Chrome 124（2024 年 4 月）曾发布一个更早的非标准组（Adrian et al., 2024; Chrome for Developers, 2024），在 IANA 注册为 X25519Kyber768Draft00（IANA, 2026）。到 2024 年 9 月，Chrome 已为所有桌面客户端启用它，并宣布 Chrome 131 将用 IANA 注册的 X25519MLKEM768 组替换它（Adrian et al., 2024; Kwiatkowski et al., 2026）。该组最先由个人草案 `draft-kwiatkowski-tls-ecdhe-mlkem`（2024 年 8 月起）规定，随后由工作组草案 `draft-ietf-tls-ecdhe-mlkem`（2025 年 3 月起）规定，并于 2026 年 8 月作为 RFC 10024 在 Standards Track 上发布（IETF Datatracker, 2026）。注册表条目在发布过程中保持相同名称和代码点，因此没有已部署配置发生改变。

IANA 将 X25519MLKEM768（代码点 0x11EC）标记为 Recommended = Y，将 NIST 曲线混合方案 SecP256r1MLKEM768（0x11EB）和 SecP384r1MLKEM1024（0x11ED）标记为 Recommended = N（IANA, 2026）。这个 N 并非密码学意义上的弃用信号：注册表称 N“并不一定意味着它存在缺陷”（IANA, 2026）。RFC 10024 表示 P-256 混合方案“支持那些要求两个共享秘密均由 FIPS 批准机制生成的使用场景”（Kwiatkowski et al., 2026, sec. 2）。P-384 混合方案“面向要求 FIPS 批准机制且具有更高安全裕度的高安全性环境”，并且这三个组中的任何一个“都可以以 FIPS 批准的方式实现”（Kwiatkowski et al., 2026, sec. 2）。RFC 10024 第 7.4 节直接废弃 Draft00 代码点，注册表现在将 X25519Kyber768Draft00（25497）和 SecP256r1Kyber768Draft00（25498）列为 OBSOLETE，Recommended = D，因此仍在通告其中任何一个的部署都应将其移除（IANA, 2026; Kwiatkowski et al., 2026, sec. 7.4）。

```python
# Block 1: pedagogical slice of fleet_assessment.classify (stdlib only).
LIBRARY_MINIMUMS = {
    "openssl": (3, 5, 0),
    "go-crypto-tls": (1, 24, 0),
}


def parse_version(value):
    return tuple(int(p) for p in value.split("."))


def classify(inventory):
    rows = []
    for component, library, version in inventory:
        parsed = parse_version(version)
        minimum = LIBRARY_MINIMUMS.get(library)
        if minimum is None:
            rows.append((component, library, version, "blocked"))
        elif parsed >= minimum:
            rows.append((component, library, version, "ready"))
        else:
            rows.append((component, library, version, "gated"))
    return rows


inventory = [
    ("edge-lb", "openssl", "3.5.2"),
    ("app-server", "openssl", "3.3.0"),
    ("backend-peer", "go-crypto-tls", "1.24.1"),
    ("sidecar", "envoy", "1.30.0"),
]


for row in classify(inventory):
    print(" | ".join(str(x) for x in row))
# ==> edge-lb | openssl | 3.5.2 | ready
# ==> app-server | openssl | 3.3.0 | gated
# ==> backend-peer | go-crypto-tls | 1.24.1 | ready
# ==> sidecar | envoy | 1.30.0 | blocked
```

本章打印的每个 Python 代码块也是配套仓库中 `chapter-code/ch28/` 下的独立文件，每块一个文件。[附录 C](../appendices/appendix-c-environment-setup) 介绍了克隆与环境。

受限的那一行是运行 OpenSSL 3.3 的应用服务器，需要将运行时升级到 OpenSSL 3.5.0 或更新版本。受阻的那一行是此部署所运行版本上的 Envoy sidecar。分类器的矩阵中没有 Envoy 条目，因为 2026 年 4 月进行此盘点时，Envoy 并未记录任何 X25519MLKEM768 支持路径。受限行是运行时升级任务；受阻行则需要供应商提供的升级路径，或一项让后量子流量绕过该组件的架构变更。该 sidecar 的受阻行是矩阵的盲点：它来自矩阵，而非来自 Envoy。在其默认的非 FIPS 构建中，Envoy 在比正在运行的版本更新的发布中支持该混合方案，因此在盘点时该 sidecar 符合本章对受限的定义（Envoy project, 2026a）。

> **注 — 截至 2026 年 10 月 19 日 Envoy 对该混合方案的支持**
>
> Envoy 将其 `ecdh_curves` 列表原样传递给 BoringSSL，而在 Envoy 默认的非 FIPS 构建中，从 1.33.0 到 1.40.0 的每个 Envoy 发布版本（其中最新的是 2026 年 10 月 19 日的版本）都构建于接受 X25519MLKEM768 的 BoringSSL 之上（Envoy project, 2026a, 2026b）。1.33.0 版发布于 2025 年 1 月，而 1.30 到 1.32 系列的补丁版本（其 BoringSSL 不接受该组）一直持续到 2025 年 10 月（Envoy project, 2026a）。该 sidecar 的路径是升级到 1.33.0 或更高版本，实践中是升级到 Envoy 仍支持的分支，并在 `ecdh_curves` 列表中指定该混合方案（Envoy project, 2026a）。截至 2026 年 10 月 19 日，受支持的分支为 1.37 到 1.40，其中 1.36 分支已于 10 月 14 日终止生命周期（Envoy project, 2026b）。
>
> 在其主分支上，Envoy 于 2026 年 9 月 2 日记录了这项选择加入，同时保持默认曲线不变；并于 9 月 17 日将 X25519MLKEM768 设为客户端和服务器连接的默认值，包括 FIPS 构建（Mangal, 2026a, 2026b）。2026 年 10 月 13 日的 1.40.0 发布是首个带有该默认值的版本（Envoy project, 2026b）。一个运行时标志可以将其关闭，而显式的 `ecdh_curves` 列表仍会覆盖它（Envoy project, 2026b; Mangal, 2026b）。升级路径并不需要该默认值，但升级到 1.40.0 会自带它：未指定任何曲线的服务器上下文此时会接受客户端提供的混合方案。
>
> Envoy 的文档称，选择加入和默认值都适用于上游连接（Mangal, 2026a, 2026b），但两者都不足以应对 sidecar 主动发起的连接。Envoy 的默认最大协议版本对客户端为 TLS 1.2、对服务器为 TLS 1.3，在 1.40.0 中一如既往（Envoy project, 2026b; Envoy Project Authors, 2026），而 BoringSSL 会把后量子组排除在最大版本低于 TLS 1.3 的 ClientHello 之外（BoringSSL project, 2026; Envoy project, 2026b）。因此上游上下文还需要将 `tls_maximum_protocol_version` 设为 `TLSv1_3`。一旦 sidecar 完成升级和配置，接下来描述的特性检测就能显示该组被接受并完成协商。

在可能的情况下，生产环境盘点应优先采用特性检测，而不是版本字符串：运行已部署的二进制文件，检查加载的 TLS 库，并验证 X25519MLKEM768 确实被接受且完成协商，而不是仅依赖版本比较。内联的 `parse_version` 不处理诸如 `3.5.0-fips` 或 `3.5.0+vendor` 之类的构建后缀、发行版回溯移植或源自 BoringSSL 的栈。包中的 `classify` 同样不处理，它会对带后缀的版本抛出 `ValueError`，因此这些组件需要上面所述的特性检测。

![tls\_endpoint\_api 的资产群能力快照。](../figures/ch28-fig1.svg)

*图 28.1. 2026 年 4 月对 `tls_endpoint_api` 路径的盘点。受限行需要运行时升级。受阻行在分类器的版本矩阵中没有条目，而该 sidecar 实际上只需要一次升级和一次配置变更。*

### <a id="server-configuration"></a>服务器配置

一台希望优先使用该混合方案的 OpenSSL 3.5+ 服务器，应将 X25519MLKEM768 放入其单独的元组中，排在经典回退组 X25519 和 secp256r1 之前。OpenSSL 的组列表（由 `Groups=` 指令设置）接受以 `/` 分隔的元组，每个元组是以冒号分隔的组列表，服务器按顺序遍历这些元组。在单个元组内，客户端已经发送的密钥共享优先于 HelloRetryRequest，无论是否启用服务器偏好。因此，如果该混合方案与 X25519 共享一个元组，一个支持该混合方案但只发送了 X25519 密钥共享的客户端就会得到 X25519。若放在单独的元组中，该混合方案则胜出，因为服务器会要求该客户端用它重试（The OpenSSL Project Authors, 2025）：

```ini
# OpenSSL 3.5+ system-wide config: enforce TLS 1.3, prefer the PQ hybrid.
[system_default_sect]
MinProtocol = TLSv1.3
Groups = X25519MLKEM768/X25519:secp256r1
```

`[system_default_sect]` 段也适用于该主机上读取默认配置的 OpenSSL 客户端。组名前的 `*` 会让客户端为该组发送密钥共享；若任何位置都没有 `*`，则只为最左侧的组（此处为混合方案）发送密钥共享（The OpenSSL Project Authors, 2025）。仅支持经典组的服务器随后会以 HelloRetryRequest 应答，并多消耗一次往返（Rescorla, 2026, sec. 4.2.1）。`MinProtocol` 同样会排除该主机的出站 TLS 1.2 连接。

由 OpenSSL 3.5+ 支撑的 nginx server 块使用 `ssl_ecdh_curve` 设置相同的列表。nginx 将该值交给 OpenSSL 的 `SSL_CTX_set1_curves_list`（van de Sande, 2025），后者是 `SSL_CTX_set1_groups_list` 的同义词（The OpenSSL Project Authors, 2025），因此元组语法与选择规则均归 OpenSSL：

```nginx
# nginx server block: X25519MLKEM768 in its own tuple, classical groups as fallback.
server {
    listen 443 ssl;
    ssl_protocols TLSv1.3;
    ssl_ecdh_curve X25519MLKEM768/X25519:secp256r1;
}
```

将混合方案放在其单独的元组中后，服务器会与每个支持它的客户端协商 X25519MLKEM768，代价是对于只发送了经典密钥共享的客户端要多一次 HelloRetryRequest（The OpenSSL Project Authors, 2025）。直接测试该情形：`openssl s_client -groups X25519MLKEM768:*X25519` 会列出该混合方案，但只发送 X25519 密钥共享（The OpenSSL Project Authors, 2025）。面对此配置，握手的最终结果应为 X25519MLKEM768。在 OpenSSL 3.6.2 上，`-msg` 会把该重试显示为第二个 ClientHello，即客户端为回应 HelloRetryRequest 而发送的那个（Rescorla, 2026, sec. 4.2.2）。

不提供该混合方案的客户端会在 TLS 1.3 的优雅回退语义下落在 X25519 或 secp256r1 上。符合规范的客户端会干净地回退，但金丝雀发布的存在正是为了捕获配置错误、中间盒不容忍、过大的 ClientHello 飞行以及实现缺陷。三组列表是推广配置。稳态配置——针对在客户端组合支持后要求后量子保护的端点——会去掉经典回退，仅通告 `X25519MLKEM768`。理由见密码分析一节。

```python
# Block 2: pedagogical slice of lint_nginx_groups (stdlib only).
import re


HYBRID = "X25519MLKEM768"


def lint_nginx(config_text):
    for i, raw in enumerate(config_text.splitlines(), start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        m = re.match(r"ssl_ecdh_curve\s+(.+)$", line)
        if m:
            value = m.group(1).rstrip(";")
            groups = [g.strip() for g in re.split(r"[/:]", value)]
            if HYBRID not in groups:
                return [("blocker", "hybrid-missing", i)]
            return []
    raise ValueError("no ssl_ecdh_curve directive")


good = "server {\n    ssl_ecdh_curve X25519MLKEM768/X25519:secp256r1;\n}"
bad = "server {\n    ssl_ecdh_curve X25519:secp256r1;\n}"


print("good:", lint_nginx(good))
print("bad:", lint_nginx(bad))
# ==> good: []
# ==> bad: [('blocker', 'hybrid-missing', 2)]
```

完整包的 lint 还覆盖 OpenSSL 的 `Groups=` 形式，标记与混合方案共享元组或位于更早元组中的经典组（`hybrid-not-first-preference`），并标记重复代码点（`duplicate-codepoint`）。

### <a id="progressive-rollout"></a>渐进式推广

推广遵循五阶段序列：影子（在日志中捕获 ClientHello 提议而不改变服务器行为）、1% 金丝雀（在 1% 的流量上启用 X25519MLKEM768）、10%、50%、100%。在每个阶段，运营者观察三个信号：

| 信号 | 期望值 | 回滚触发条件 |
| --- | --- | --- |
| 按 NamedGroup 的握手成功率 | X25519MLKEM768 上 ≥99.9% | 任意一个五分钟窗口内低于 99.9% |
| ML-KEM 验证失败率 | 受控客户端上为 0%，服务器观察点上存在低背景 | 在先前稳定的流量上持续非零 |
| 该组上的 P99 握手延迟 | 基线 + 密钥共享增量（二者均在此资产群上测量），加上重试握手的一次往返 | 持续上升到预先约定的 P99 预算之上 |

![推广阶段与监控信号。](../figures/ch28-fig2.svg)

*图 28.2. 渐进式推广阶段，配以推广表中三个信号中的两个：握手成功率和 P99 握手延迟。ML-KEM 验证失败率应保持在接近零，故未绘出。红色虚线标记 99.9% 握手成功率的回滚阈值。随着更多流量使用混合方案密钥共享，蓝色 P99 握手延迟线上升。*

在 TLS 连接日志上按窗口汇总 NamedGroup，可以得出混合方案的采用份额，这并不属于表中三个信号的任何一个。代码块 3 读取一份合成日志（时间戳以秒为单位，IANA 代码点 0x001D 表示 X25519、0x11EC 表示 X25519MLKEM768（IANA, 2026）），并输出各窗口的合计与混合方案百分比。Cloudflare 在 2025 年 10 月底报告称，其网络上超过一半的人类发起流量使用了后量子密钥协商（Westerbaan, 2025）。一个健康的金丝雀应显示混合方案百分比向流量组合中具备能力的客户端所占比例攀升。

表中的第一个信号，即握手成功率，需要两种时间戳和代码点日志并不携带的计数：每个组每个窗口的尝试握手数与失败握手数。在服务器选定组之前失败的握手没有协商出的组，因此归因它需要其 ClientHello 所提供的组。被中间盒丢弃的 ClientHello 永远到不了服务器，因此服务器的计数只会将其显示为缺失的流量。一个在该组上握手少于 1,000 次的窗口，单次失败就会使其跌破 99.9%，因此应给该触发条件设置最小计数。

第二个信号来自 RFC 10024 §4.2 中的客户端与服务器验证检查（Kwiatkowski et al., 2026）。服务器必须（MUST）对客户端的密钥执行 FIPS 203 第 7.2 节的封装密钥检查，若失败则以 `illegal_parameter` 中止（National Institute of Standards and Technology, 2024）。客户端在密文长度不匹配时必须（MUST）以 `illegal_parameter` 中止，在任何其他解封装失败时必须以 `internal_error` 中止。仅有告警并不能说明哪项检查失败。当 X25519 部分未通过其检查时，RFC 10024 要求同样使用 `illegal_parameter`（§4.2 和 §4.3），而 RFC 9846 将其用于许多语法上有效但不正确的字段（Kwiatkowski et al., 2026; Rescorla, 2026）。

在受控客户端上，验证失败率按构造即为零；在服务器观察点上，它在稳定流量中保持接近零，并带有来自互联网扫描、畸形客户端和中间盒损坏的低背景。在先前稳定的流量上出现持续的非零阶跃就是回滚触发条件，诊断范围涵盖实现缺陷、主动攻击、模糊测试或扫描、遥测管道回归以及中间盒损坏。

```python
# Block 3: pedagogical slice of rollup (stdlib only).
from collections import Counter


MONITORED = {"0x001D": "X25519", "0x11EC": "X25519MLKEM768"}


def rollup(records, window_seconds):
    if window_seconds <= 0:
        raise ValueError("window_seconds must be positive")
    sorted_records = sorted(records)
    origin = sorted_records[0][0]
    last = sorted_records[-1][0]
    out = []
    cursor = origin
    i = 0
    n = len(sorted_records)
    while cursor <= last:
        end = cursor + window_seconds
        counts = Counter()
        total = 0
        while i < n and sorted_records[i][0] < end:
            _, code = sorted_records[i]
            total += 1
            if code in MONITORED:
                counts[code] += 1
            i += 1
        out.append((cursor, total, dict(counts)))
        cursor = end
    return out


records = [
    (0, "0x11EC"), (30, "0x11EC"), (60, "0x001D"),
    (300, "0x11EC"), (330, "0x11EC"), (360, "0x11EC"),
]


for start, total, counts in rollup(records, window_seconds=300):
    pct = 100.0 * counts.get("0x11EC", 0) / total if total else 0.0
    print(f"t={start}s total={total} X25519MLKEM768={pct:.1f}%")
# ==> t=0s total=3 X25519MLKEM768=66.7%
# ==> t=300s total=3 X25519MLKEM768=100.0%
```

该汇总是运营者的采用度量，与表中的三个信号并读。在先前稳定的流量上，混合方案百分比的突然下降要么是客户端群体的变化（正常波动，值得记录），要么是服务器侧悄无声息的配置回归（属于回滚范畴）。在后量子推广路径上有五个 IANA 代码点至关重要：0x001D（X25519）、0x0017（secp256r1）、0x11EB（SecP256r1MLKEM768）、0x11EC（X25519MLKEM768）和 0x11ED（SecP384r1MLKEM1024）（IANA, 2026）。可运行包跟踪全部五个；内联代码只覆盖合成日志中的两个代码点。

回滚是前向操作的逆操作：从 `Groups=` 或 `ssl_ecdh_curve` 列表中移除 X25519MLKEM768 元组，重新部署服务器配置，下一次完整 TLS 握手便会回退到 X25519。密钥材料不变。没有任何会话被作废：TLS 1.3 会话使用临时密钥，现有恢复票据仍然有效。唯一可见的影响是，新完整握手的 NamedGroup 汇总会回摆向经典 X25519。

在监控中应单独对待恢复的会话。恢复的 TLS 1.3 连接通过 PSK 从最初的完整握手继承（RFC 9846 §2.2（Rescorla, 2026）），而它新增的内容取决于模式。在 `psk_ke` 下没有新的密钥交换，0-RTT 早期数据仅由 PSK 保护，因此二者都不是一次新的 X25519MLKEM768 协商。在 `psk_dhe_ke` 下（除非设置了 `SSL_OP_ALLOW_NO_DHE_KEX`，否则 OpenSSL 会使用它），恢复会协商一个组并执行新的密钥交换，这可能就是该混合方案。因此，把每次恢复都计为后量子的仪表盘会夸大覆盖率。仅当恢复自身协商的组为 0x11EC 时才计入恢复，并且绝不计算早期数据。在要求后量子的切换期间，应分别记录完整握手和恢复，有意设置票据生命周期，并在需要干净策略边界时轮换票据密钥（或清空未到期的票据）。

## <a id="cryptanalysis-negotiation-downgrade-and-the-hndl-scope"></a>密码分析：协商降级与 HNDL 范围

组合器层面的攻击面在第 27 章的密码分析一节已有涵盖。KDF 弱点、共享状态随机性失效以及组合器实现缺陷都适用于任何 X25519MLKEM768 部署，此处不再重复。本章特有的攻击面位于组列表层面。

一台向发送了两者密钥共享的客户端同时通告 X25519MLKEM768 与经典 X25519 的服务器，在其自身偏好将其排在首位时应选择混合方案，但 RFC 9846 把该策略留给服务器。其第 4.3.8 节指出，从客户端已发送的密钥共享中选择可能会给客户端一个它排名低于某个双方都支持组的组，以换取省去一次 HelloRetryRequest。希望尊重客户端顺序的服务器应（SHOULD）先从 `supported_groups` 中选择一个组，然后发送 ServerHello 或 HelloRetryRequest（Rescorla, 2026, sec. 4.3.8）。

在 OpenSSL 以及基于 OpenSSL 的 nginx 部署中，只有 `Groups=` / `ssl_ecdh_curve` 列表中元组的顺序才是严格的服务器偏好。在元组内，客户端已经发送的密钥共享优先于 HelloRetryRequest，无论适用哪一方的偏好，而服务器偏好选项只决定平局时以谁的顺序为准（The OpenSSL Project Authors, 2025）。将混合方案放入其单独的元组，并在已部署配置下验证所选组。

从 Go 1.24 起，Go 的 `crypto/tls` 默认启用 X25519MLKEM768，但明确忽略 `Config.CurvePreferences` 的顺序，并无视配置而应用内部偏好顺序（The Go Authors, 2025; Valsorda, 2024）。依赖 Go 侧偏好的运营者无法通过标准库调整顺序。BoringSSL 与 rustls 各自带有自己的偏好策略，应以同样方式验证。面向运营者的测试在每个栈中都是一样的：完成一次有代表性的握手，并确认服务器所选的组。

TLS 1.3 的转录绑定通过两种机制防御路径上的篡改者。服务器的 CertificateVerify 对按服务器所收到字节计算的转录哈希进行签名（RFC 9846 §4.5.2（Rescorla, 2026））。双方的 Finished MAC 由转录派生的秘密作为密钥（RFC 9846 §4.5.3（Rescorla, 2026））。ClientHello 字节在传输途中被修改的客户端，其计算出的转录哈希会与服务器不一致。CertificateVerify 或 Finished 会在客户端失败，客户端随即中止。因此，一个从 ClientHello 中剥离 X25519MLKEM768 的纯路径上 MITM 无法完成降级后的握手。

转录绑定无法阻止的失效模式是策略绕过。一台将 X25519MLKEM768 作为可选组与经典 X25519 并列通告的服务器，会与任何从未提供混合方案的客户端干净地协商经典方案，包括冒充仅支持经典的遗留客户端的对手。无需篡改具备能力客户端的握手，双方的转录一致，CertificateVerify 或 Finished 也无从捕获。这是分阶段推广的标准向后兼容行为，仅对已承诺后量子保护的端点构成组织政策风险。FREAK 和 Logjam（均为 2015 年）是服务器保留出口级选项的历史案例，分别是 512 位 RSA 与 512 位 Diffie-Hellman。两者也都需要攻击者篡改握手，而此绕过并不需要。

操作层面的结论是：要求后量子保护的端点必须将混合方案作为硬性要求强制执行，而不是作为可选替代。强制执行是服务器侧的姿态。Chrome、Firefox、Go 的 `crypto/tls` 和 OpenSSL 都会在其默认 `supported_groups` 列表中把经典组与混合方案并列通告，因此选择经典组的服务器会干净地协商，客户端不会看到错误。要求混合方案的服务器必须将其通告的组列表缩减为仅 `X25519MLKEM768`，并拒绝仅支持经典的客户端的握手。前面服务器配置小节中的推广配置是一种分阶段姿态；在要求后量子的端点上，稳态是仅混合方案。

X25519MLKEM768 所防御的威胁是“先收集、后解密”应用于会话机密性。今天记录密文、日后获得大规模量子计算机的对手无法恢复会话密钥，因为这样做需要攻破 ML-KEM，而第 27 章的组合器论证表明仅攻破 X25519 并不足够。TLS 1.3 会话使用临时密钥交换，因此日后服务器证书私钥被攻陷本身并不能追溯解密已记录的会话。

此推广不能防御今天就能冒充服务器的主动攻击者，不能防御会话期间的端点失陷，不能防御 TLS 秘密泄露（密钥日志文件、调试导出），也不能防御被攻陷的会话票据或 PSK 材料。它同样不能防御可实现实时 MITM 的伪造证书链。证书链迁移——包括跨越证书颁发机构（CA）链的签名方案更新——见第 29 章，针对团队自有的层级结构。公开受信任的链则改由 CA/Browser Forum 的基线要求约束，第 29 章给出了该论坛后量子投票的日期状态。

## <a id="tradeoffs"></a>权衡

四个维度刻画了 X25519MLKEM768 部署相对于纯经典 TLS 1.3 基线的运维成本：

| 维度 | X25519 基线 | 混合方案 | 差值 |
| --- | --- | --- | --- |
| ClientHello 密钥共享 | 32 B | 1216 B | +1184 B (Kwiatkowski et al., 2026) |
| ServerHello 密钥共享 | 32 B | 1120 B | +1088 B (Kwiatkowski et al., 2026) |
| 服务器 CPU / 每次握手 | 仅 X25519 | X25519 + ML-KEM-768 封装 | 数十微秒，来自 Kyber768 (Avanzi et al., 2021) |
| 往返次数 | 1-RTT | 1-RTT 或 2-RTT | 无，或在 HelloRetryRequest 之后 +1 RTT |

带宽：表中的密钥共享合计来自第 27 章的线格式分解（ClientHello 中 1184 字节的 ML-KEM 封装密钥加上 32 字节的 X25519 公钥，ServerHello 中 1088 字节的 ML-KEM 密文加上 32 字节的 X25519 临时密钥）（Kwiatkowski et al., 2026）。长寿命的 TLS 1.3 连接会在整个会话期间摊薄该成本。短寿命连接资产群（移动蜂窝切换、IoT 心跳、高延迟卫星）每次握手都要支付一次成本，因此每个百分位的延迟增量值得对照部署目标进行测量。

CPU：Kyber 第三轮规范（FIPS 203 的直接前身）报告了 Kyber768 `enc` 在 3.492 GHz Intel Core i7-4770K 单核上的数据（表 2）（Avanzi et al., 2021）。AVX2 实现耗时 67,624 个周期，约 19 微秒；C 参考实现耗时 235,260 个周期，约 67 微秒。这些是 Kyber768 而非 ML-KEM-768 的测量：FIPS 203 未公布周期数，因此提交材料的数字只是标准化方案的替身，而非对其的测量。该零件是 2013 年的 Haswell，代码是提交材料自带的，因此两个数字都没有测量你在当前核心上部署的库。OpenSSL 的手册称 X25519MLKEM768 提供“与相关 ECDH 组相当的 CPU 性能”（The OpenSSL Project Authors, 2025）。对于服务 keep-alive 连接的典型 HTTPS 端点，服务器 CPU 并非约束瓶颈；密钥共享带宽以及初始握手飞行中的分段数量才是。

延迟：当客户端的第一个 ClientHello 携带服务器所选组的密钥共享时，混合方案不增加往返。HelloRetryRequest 会多消耗一次往返，而当它选定一个组后，客户端的第二个 ClientHello 只携带该组的密钥共享（Rescorla, 2026, sec. 4.3.8）。上面的服务器配置将混合方案放入其单独的元组，对于列出了混合方案但只发送了 X25519 密钥共享的客户端，会发送一次 HelloRetryRequest。

对于在其第一个 ClientHello 中发送混合方案共享的客户端，变化的是该首个飞行的大小。在 OpenSSL 3.6.2 上用 `openssl s_client -tls1_3` 测量，并按 TLS 记录字节计数（包含 5 字节记录头），仅提供 X25519 的 ClientHello 在线路上为 215 字节。提供 X25519MLKEM768 时为 1393 字节；一旦在混合方案共享之外再加上 15 个字符的服务器名、`h2` 与 `http/1.1` 的 ALPN（应用层协议协商）列表，以及作为第二个提供组的 X25519，则为 1443 字节。客户端若也为该第二个组发送密钥共享，使偏好 X25519 的服务器无需 HelloRetryRequest，则再增加 36 字节，达到 1479 字节。

从 1393 字节的 ClientHello 中减去 215 字节，得到 1178 字节，而不是表格密钥共享行中的 1184 字节。OpenSSL 3.6.2 在提供 X25519 之类的经典椭圆曲线组时会添加一个 6 字节的 `ec_point_formats` 扩展，而当混合方案是唯一组时会省略它，这解释了差异。

这些数字所满足的预算取决于路径。1500 字节的最大传输单元在无选项的 IPv4 上每段承载 1460 字节 TCP 载荷，在 IPv6 上为 1440 字节。固定头部为 IPv4 20 字节、IPv6 40 字节、TCP 20 字节，任一头部中的任何选项都从载荷中扣除（Borman, 2012）。因此 1443 字节的 ClientHello 能放入一个 IPv4 段并剩余 17 字节，但放不进一个 IPv6 段；1479 字节的则两者都放不下。正是这个余量，而不是密钥生成的微秒数，才是部署隐患。ClientHello 几乎总能放入单个数据包，因此一些中间盒和负载均衡器逐渐假定它总是如此，而后量子密钥共享打破了这一假定（Westerbaan, 2025）。在启用混合方案前后，测量受影响流量上的 P99 握手时间增量。

兼容性：不提供 X25519MLKEM768 的客户端会在 TLS 1.3 组协商下静默地落在 X25519 上。服务器可以随混合方案一起发布，并优雅回退到经典组，没有符合规范的客户端会协商失败。残余的破坏正是金丝雀阶段存在所要捕获的那一类：配置错误、中间盒不容忍和实现缺陷。TLS 1.2 没有标准的 X25519MLKEM768 组。NIST SP 800-227（正式版，2025 年 9 月）给出了使用 FIPS 203 ML-KEM 进行密钥建立的批准程序（National Institute of Standards and Technology, 2025）。任何要求后量子保护的端点都必须强制最低 TLS 1.3。

## <a id="where-chapter-28-ends-and-chapter-29-picks-up"></a>第 28 章的终点与第 29 章的起点

本章迁移了一个端点的密钥交换，并就此止步。组列表改变了，密钥共享变大了，推广表中的三个信号告诉运营者何时推进，NamedGroup 汇总度量了采用情况，整个操作通过从配置文件中删除一个名称即可保持可逆。其中没有任何操作触及超出会话生命周期的密钥：TLS 1.3 密钥交换是临时的，因此回滚的混合方案不会留下任何产物。

证书确实比会话长寿，那正是第 29 章。它从同一份第 25 章盘点中取出 `jwt_signing` 接触点，截止日期为 2033 年而非本章的 2031 年。它迁移的是签名而非密钥协商：团队自有的 CA 层级、JWKS 密钥及其签发的令牌，以及代码签名流水线。公开受信任的链不在其中。第 27 章推导出的复合构造在那里是过渡原语，`id-MLDSA65-Ed25519-SHA512` 正是在那里从一个配置档案变成一项覆盖全链的成本。

两种操作之间的不对称性会延续下去。混合密钥交换可以在重新部署中回滚，因为其下签署的任何东西都不会留存。签名迁移则不能：新链下签发的每张证书都会在其整个有效期内留在现场，而 2026 年签名的引导加载程序可能到 2040 年仍要验证。第 29 章把大部分篇幅用于这一后果，从弃用与兼容窗口，一直到为固件选择有状态的 LMS 与 XMSS、为商业软件签名选择无状态的 SLH-DSA。

## <a id="exercises"></a>练习

1. 在 OpenSSL 3.5+ 上配置一个本地 `openssl s_server` 以通告 X25519MLKEM768，并用 `openssl s_client -groups X25519MLKEM768` 验证握手完成并选择了混合方案。从握手输出中报告服务器所选的组。
2. 使用 `solutions/ch28-tls-migration` 中的命名组汇总，在你自行生成的 24 小时 CSV 夹具上运行（单调时间戳，混合代码点 0x001D 和 0x11EC）。找出混合方案比例百分比点增幅最大的那个小时，并说明该跃升更符合金丝雀切换（服务器配置变更）还是流量组合变化（新的客户端群体进入该小时）。
3. 扩展 `solutions/ch28-tls-migration` 下 `tls_migration` 包中的 `classify`，新增第四个状态 `unsupported`，用于已知在任何版本都不具备 PQC 支持的库，以区别于 `blocked`（后者只记录分类器没有该库的条目）。调用方应在库最低版本矩阵之外传入一个 `unsupported_libraries` 集合。更新第 28 章的测试套件以覆盖新状态。
4. 为失效模式“在 10% 金丝雀上，X25519MLKEM768 的握手成功率在任意五分钟窗口内跌破 99.9%”编写一页回滚运行手册。手册应指明触发条件、操作（从组列表中移除 X25519MLKEM768 元组并重新部署）、恢复条件（经典组的成功率在连续三个五分钟窗口内回升到 99.9% 以上）以及事后复盘模板。
5. 从第 26 章的六个架构领域中，选出一个 X25519MLKEM768 推广是直接操作的领域，以及一个与之相邻但并非该操作的领域。引用具体的第 26 章小节并解释原因。

这些练习的完整解答与编辑说明见[附录 D 第 28 章](../appendix-d-solutions/ch28)。另有一条面向重建而非阅读的独立赛道：包 `exercises/ch28-tls-migration` 用占位桩替换了本章讲授的每个函数。运行 `PQC_IMPL=exercises pytest tests/ch28`，用证明参考实现的测试套件为你的版本评分。

## <a id="references"></a>参考文献

- <a id="bib-googlechromemlkem131"></a>Adrian, D., Benjamin, D., Beck, B., &amp; O’Brien, D. (2024). *A new path for Kyber on the web*. security.googleblog.com/2024/09/a-new-path-for-kyber-on-web.html. [https://security.googleblog.com/2024/09/a-new-path-for-kyber-on-web.html](https://security.googleblog.com/2024/09/a-new-path-for-kyber-on-web.html)
- <a id="bib-applepqtls2025"></a>Apple. (2025). *Prepare your network for quantum-secure encryption in TLS*. [https://support.apple.com/en-us/122756](https://support.apple.com/en-us/122756)
- <a id="bib-kyberround3spec"></a>Avanzi, R., Bos, J., Ducas, L., Kiltz, E., Lepoint, T., Lyubashevsky, V., Schanck, J. M., Schwabe, P., Seiler, G., &amp; Stehlé, D. (2021). *CRYSTALS-Kyber Algorithm Specifications and Supporting Documentation (Version 3.02)*. NIST Post-Quantum Cryptography Project, Round 3 submission package. [https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf](https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf)
- <a id="bib-bindelbrendelfischlinetal2019"></a>Bindel, N., Brendel, J., Fischlin, M., Goncalves, B., &amp; Stebila, D. (2019). Hybrid Key Encapsulation Mechanisms and Authenticated Key Exchange. *Post-Quantum Cryptography (PQCrypto 2019)*, *11505*, 206–226. [https://doi.org/10.1007/978-3-030-25510-7\_12](https://doi.org/10.1007/978-3-030-25510-7_12)
- <a id="bib-chromestable131"></a>Bommana, P. (2024). *Stable Channel Update for Desktop*. Chrome Releases blog, 12 November 2024. [https://chromereleases.googleblog.com/2024/11/stable-channel-update-for-desktop\_12.html](https://chromereleases.googleblog.com/2024/11/stable-channel-update-for-desktop_12.html)
- <a id="bib-boringsslextensions2026"></a>BoringSSL project. (2026). *ssl/extensions.cc*. google/boringssl repository, tag 0.20260413.0, read 30 September 2026. [https://github.com/google/boringssl/blob/0.20260413.0/ssl/extensions.cc#L2716](https://github.com/google/boringssl/blob/0.20260413.0/ssl/extensions.cc#L2716)
- <a id="bib-rfc6691"></a>Borman, D. (2012). *TCP Options and Maximum Segment Size (MSS)*. IETF RFC 6691. [https://doi.org/10.17487/RFC6691](https://doi.org/10.17487/RFC6691)
- <a id="bib-chrome124releasenotes"></a>Chrome for Developers. (2024). *Chrome 124 release notes*. developer.chrome.com/release-notes/124. [https://developer.chrome.com/release-notes/124](https://developer.chrome.com/release-notes/124)
- <a id="bib-envoyboringsslpins2026"></a>Envoy project. (2026a). *BoringSSL pins in Envoy releases v1.30.0 to v1.39.1*. envoyproxy/envoy repository, the release list and bazel/repository\_locations.bzl at each of its 106 release tags from v1.30.0 to v1.39.1, read 30 September 2026. BoringSSL pins: 45cf810d in v1.30.x, 2db0eb3f in v1.31.x and v1.32.x, 58f3bc83 in v1.33.x and v1.34.x, 0.20250514.0 in v1.35.x to v1.37.x, and 0.20260413.0 in v1.38.x and v1.39.x. Envoy’s context\_config\_impl.cc joins the configured ecdh\_curves list and its context\_impl.cc passes it to SSL\_CTX\_set1\_curves\_list, read at v1.33.0 and v1.39.1. [https://github.com/envoyproxy/envoy/blob/v1.33.0/bazel/repository\_locations.bzl](https://github.com/envoyproxy/envoy/blob/v1.33.0/bazel/repository_locations.bzl)
- <a id="bib-envoyoctoberreleases2026"></a>Envoy project. (2026b). *Envoy releases v1.36.11 to v1.40.0, October 2026*. envoyproxy/envoy repository: the release list, bazel/repository\_locations.bzl or MODULE.bazel at each of the thirteen release tags, and changelogs/1.40.0.yaml, RELEASES.md and the TLS context sources at v1.40.0, read 20 October 2026 for the state of 19 October 2026. [https://github.com/envoyproxy/envoy/blob/v1.40.0/changelogs/1.40.0.yaml](https://github.com/envoyproxy/envoy/blob/v1.40.0/changelogs/1.40.0.yaml)
- <a id="bib-envoytlsparameters2026"></a>Envoy Project Authors. (2026). *Common TLS configuration (proto): TlsParameters*. Envoy documentation, tag v1.39.1, read 30 September 2026. [https://www.envoyproxy.io/docs/envoy/v1.39.1/api-v3/extensions/transport\_sockets/tls/v3/common.proto](https://www.envoyproxy.io/docs/envoy/v1.39.1/api-v3/extensions/transport_sockets/tls/v3/common.proto)
- <a id="bib-ianatlsnamedgroups"></a>IANA. (2026). *Transport Layer Security (TLS) Parameters: Supported Groups*. IANA registry tls-parameters-8 (Supported Groups). [https://www.iana.org/assignments/tls-parameters/tls-parameters.xhtml#tls-parameters-8](https://www.iana.org/assignments/tls-parameters/tls-parameters.xhtml#tls-parameters-8)
- <a id="bib-ietfdatatrackerecdhemlkem2026"></a>IETF Datatracker. (2026). *History of draft-ietf-tls-ecdhe-mlkem*. datatracker.ietf.org, read 30 September 2026. [https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/history/](https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/history/)
- <a id="bib-draftietftlsecdhemlkem"></a>Kwiatkowski, K., Kampanakis, P., Westerbaan, B., &amp; Stebila, D. (2026). *Post-Quantum Traditional (PQ/T) Hybrid Key Agreement Mechanisms for TLS 1.3*. RFC 10024. [https://doi.org/10.17487/RFC10024](https://doi.org/10.17487/RFC10024)
- <a id="bib-envoypr46537"></a>Mangal, N. (2026a). *docs, test: add PQC documentation and X25519MLKEM768 opt-in test*. envoyproxy/envoy pull request 46537, merged 2 September 2026. [https://github.com/envoyproxy/envoy/pull/46537](https://github.com/envoyproxy/envoy/pull/46537)
- <a id="bib-envoypr47225"></a>Mangal, N. (2026b). *tls: enable X25519MLKEM768 in default ECDH curves*. envoyproxy/envoy pull request 47225, merged 17 September 2026. [https://github.com/envoyproxy/envoy/pull/47225](https://github.com/envoyproxy/envoy/pull/47225)
- <a id="bib-firefox132releasenotes"></a>Mozilla. (2024). *Firefox 132.0 release notes*. firefox.com/en-US/firefox/132.0/releasenotes/. [https://www.firefox.com/en-US/firefox/132.0/releasenotes/](https://www.firefox.com/en-US/firefox/132.0/releasenotes/)
- <a id="bib-mozillafirefox135pq"></a>Mozilla. (2025). *Firefox 135.0 release notes*. firefox.com/en-US/firefox/135.0/releasenotes/. [https://www.firefox.com/en-US/firefox/135.0/releasenotes/](https://www.firefox.com/en-US/firefox/135.0/releasenotes/)
- <a id="bib-nist_fips203"></a>National Institute of Standards and Technology. (2024). *FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard*. Federal Information Processing Standards Publication. [https://doi.org/10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203)
- <a id="bib-nist_sp800_227"></a>National Institute of Standards and Technology. (2025). *Recommendations for Key-Encapsulation Mechanisms*. NIST Special Publication 800-227. [https://doi.org/10.6028/NIST.SP.800-227](https://doi.org/10.6028/NIST.SP.800-227)
- <a id="bib-openssl350release"></a>OpenSSL Project. (2025). *OpenSSL 3.5.0 release announcement*. [https://openssl-library.org/post/2025-04-08-openssl-35-final-release/](https://openssl-library.org/post/2025-04-08-openssl-35-final-release/)
- <a id="bib-rfc8446"></a>Rescorla, E. (2018). *The Transport Layer Security (TLS) Protocol Version 1.3*. RFC 8446. [https://doi.org/10.17487/RFC8446](https://doi.org/10.17487/RFC8446)
- <a id="bib-rfc9846"></a>Rescorla, E. (2026). *The Transport Layer Security (TLS) Protocol Version 1.3*. RFC 9846. [https://doi.org/10.17487/RFC9846](https://doi.org/10.17487/RFC9846)
- <a id="bib-mozillafirefox132pq"></a>Schanck, J. (2024). *Let mlkem768x25519 support for desktop TLS connections ride the trains*. Bugzilla bug 1919097. [https://bugzilla.mozilla.org/show\_bug.cgi?id=1919097](https://bugzilla.mozilla.org/show_bug.cgi?id=1919097)
- <a id="bib-rfc9954"></a>Stebila, D., Fluhrer, S., &amp; Gueron, S. (2026). *Hybrid Key Exchange in TLS 1.3*. IETF RFC 9954. [https://doi.org/10.17487/RFC9954](https://doi.org/10.17487/RFC9954)
- <a id="bib-go124releasenotes"></a>The Go Authors. (2025). *Go 1.24 Release Notes: crypto/tls*. go.dev/doc/go1.24. [https://go.dev/doc/go1.24](https://go.dev/doc/go1.24)
- <a id="bib-openssl350groupsmanual"></a>The OpenSSL Project Authors. (2025). *SSL\_CTX\_set1\_groups\_list and SSL\_CONF\_cmd: OpenSSL 3.5.0 manual pages*. OpenSSL manual pages at tag openssl-3.5.0. [https://github.com/openssl/openssl/blob/openssl-3.5.0/doc/man3/SSL\_CTX\_set1\_curves.pod](https://github.com/openssl/openssl/blob/openssl-3.5.0/doc/man3/SSL_CTX_set1_curves.pod)
- <a id="bib-ncsc2025"></a>UK National Cyber Security Centre. (2025). *Timelines for migration to post-quantum cryptography*. NCSC guidance. [https://www.ncsc.gov.uk/guidance/pqc-migration-timelines](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines)
- <a id="bib-go124tlspq"></a>Valsorda, F. (2024). *crypto/tls: add X25519MLKEM768 and use by default; remove x25519Kyber768Draft00*. Go issue 69985. [https://go.dev/issue/69985](https://go.dev/issue/69985)
- <a id="bib-nginxpqblog2025"></a>van de Sande, C. (2025). *Post-Quantum Cryptography (PQC) support in NGINX*. NGINX Community Blog. [https://blog.nginx.org/blog/pqc-nginx](https://blog.nginx.org/blog/pqc-nginx)
- <a id="bib-cloudflarepq2025"></a>Westerbaan, B. (2025). *State of the post-quantum Internet in 2025*. The Cloudflare Blog. [https://blog.cloudflare.com/pq-2025/](https://blog.cloudflare.com/pq-2025/)

---

**← 上一页：** [第 27 章：混合方案实践](ch27-hybrid-schemes-in-practice) ｜ **下一页：** [第 29 章：PKI 与代码签名](ch29-pki-code-signing) →

[返回 Part 索引](index) ｜ [返回总目录](../index)

*最后更新：2026 年 10 月 21 日*
