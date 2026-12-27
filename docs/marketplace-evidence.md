# 商城上架证据（手工实测记录）

DSH STORE 的上架契约把这些证据分成若干道门。
这份文件记录本仓库**实际跑过**的结果，以及**没跑过**的部分 —— 没跑的一律保持 `unknown`，
不推测、不用范围声明顶替。对应 `package.json` 的 `dsh.compatibility.dshOperations`。

## 环境

| 项 | 值 |
|---|---|
| 测量时间（UTC） | 2026-12-27 |
| `dsh --version` | 0.4.0-rc.1 |
| Node | v24.22.3 |
| pnpm | 12.4.2 |
| 被测包 | `@lolkda/dsh-prompt-manager` 4.0.0（rollback 目标 3.5.2）；4.0.1 复测安装、启动与信任链路 |
| 隔离 `DSH_HOME` | `/tmp/pm-matrix-home`（profile `pmcheck`） |

被测包由本仓库 `npm pack` 生成 tarball 后安装到隔离 profile；回退目标从 npm 官方 registry 下载已发布的 3.5.2 tarball。

## 一、包（Package gate）

| 门 | 命令 | 结果 |
|---|---|---|
| 测试 | `npm test` | **exit 0**，全部测试套件通过 |
| 构建一致 | `npm run check:build` | **exit 0** —— `lib/` 是 `src/` 的新鲜构建，且其中每个文件都已跟踪 |
| 打包内容 | `npm run check:pack` | **exit 0** —— bundle patch、浏览器半边、构建产物齐全 |

## 二、DSH 兼容（DSH compatibility gate）

一次性 profile 的四步矩阵全部在隔离的 `DSH_HOME` 里做：

- `DSH_HOME=/tmp/pm-matrix-home` —— settings、会话、提示词数据与真实环境分离；
- profile `pmcheck` 由内置模板新建：`node <dsh>/lib/bin.js --profile pmcheck --from-default-profile web --dump-config`；
- 真实环境（profile `web`）全程未被触碰。

### 1. install —— `passed`

```bash
DSH_HOME=/tmp/pm-matrix-home node <dsh>/lib/bin.js plugin --profile pmcheck add /tmp/pm-candidate/lolkda-dsh-prompt-manager-4.0.0.tgz
```

观察：安装退出码 0，`+ @lolkda/dsh-prompt-manager 4.0.0`；包自动进入
`dsh.profile.bundles`（`@deepseek-ai/dsh-base @deepseek-ai/dsh-web-app @lolkda/dsh-prompt-manager`）；
`--dump-config` 中出现 `id: prompt-manager`。

### 2. start —— `passed`

```bash
DSH_HOME=/tmp/pm-matrix-home node <dsh>/lib/bin.js --profile pmcheck --host 127.0.0.1 --port <free> --no-open
```

观察：进程冷启动成功，输出 `dsh web: http://127.0.0.1:<port>/?token=…`；
用启动 token 换到浏览器会话 cookie 后：

- `GET /dsh-prompt-manager/status` → **200**，`writable: true`，变量含 `bash` / `node` / `python` 等实测值，`compaction` 状态可读；
- `GET /dsh-prompt-manager/variables` → **200**，返回 16 个变量条目。

验证后停掉该实例。

#### 4.0.1 复测：DSH 0.4 的信任链路 —— `passed`

4.0.1 修复了路由读取已移除的 `connection.requestRejection` 的问题：改用
`connection.admit(request)`，并给路由显式声明 `auth: 'anonymous'`，由插件处理器自己执行
本机与部署的信任校验。用同一份隔离 profile 装入 4.0.1 tarball 后分别绑定
`--host 192.168.1.100`（非回环）与 `--host 127.0.0.1`（回环）启动验证：

- 非回环、无浏览器会话：`GET /dsh-prompt-manager/status` → **401**，响应 JSON 的 `code` 为 `no-session`（不再是 500）；
- 用启动 token 登录拿到 cookie 后：`GET /dsh-prompt-manager/status` → **200**，`GET /dsh-prompt-manager/variables` → **200**（16 个变量）；
- 回环、无会话：`GET /dsh-prompt-manager/status` → **200**，本机 `curl` 自检的既有契约保持不变。

验证后停掉两个实例。

### 3. rollback —— `passed`

```bash
curl -fsSL https://registry.npmjs.org/@lolkda/dsh-prompt-manager/-/dsh-prompt-manager-3.5.2.tgz -o /tmp/pm-candidate/dsh-prompt-manager-3.5.2.tgz
DSH_HOME=/tmp/pm-matrix-home node <dsh>/lib/bin.js plugin --profile pmcheck add /tmp/pm-candidate/dsh-prompt-manager-3.5.2.tgz
```

观察：安装退出码 0，`package.json` 中的版本降为 3.5.2；冷启动成功，
`GET /dsh-prompt-manager/status` → **200**，`GET /dsh-prompt-manager/variables` → **200**（16 项）。
验证后停掉该实例。

### 4. uninstall —— `passed`

```bash
DSH_HOME=/tmp/pm-matrix-home node <dsh>/lib/bin.js plugin --profile pmcheck remove @lolkda/dsh-prompt-manager
DSH_HOME=/tmp/pm-matrix-home node <dsh>/lib/bin.js --profile pmcheck --dump-config
```

观察：卸载退出码 0，`dsh.profile.bundles` 回到 `@deepseek-ai/dsh-base @deepseek-ai/dsh-web-app`；
`--dump-config` 中 `prompt-manager` 出现 **0** 次；冷启动仍然成功，`GET /dsh-prompt-manager/status` → **404**。
验证后停掉该实例。

## 三、没测的部分（这些一律保持 `unknown`）

- **旧版 DSH 与其它 DSH 版本的安装/启动/卸载/回退矩阵：没测。** 4.0.x 只保留当前 0.4.0-rc.1 的兼容声明，
  并在 `package.json` 中保持 `dsh.compatibility.dsh: "*"` 与 DSH peer `*`（不限制安装时的 DSH 版本）。
- **浏览器界面点击级验收**：客户端由测试桩驱动；本矩阵只做到 HTTP 路由与 Host 冷启动。
- **安全审计**：没有做。本文件不是安全审计，`assurance.securityReview` 保持 `unknown`。
- **独立安装验收**：没有第三方复现过上述矩阵。

## 四、怎么复现

```bash
export DSH_HOME="$(mktemp -d)"
node <dsh>/lib/bin.js --profile pmcheck --from-default-profile web --dump-config
node <dsh>/lib/bin.js plugin --profile pmcheck add /absolute/path/to/lolkda-dsh-prompt-manager-4.0.1.tgz
node <dsh>/lib/bin.js --profile pmcheck --dump-config | grep -c 'id: prompt-manager'
node <dsh>/lib/bin.js --profile pmcheck --host 127.0.0.1 --port 0 --no-open   # 用 token 换 cookie 后 curl /dsh-prompt-manager/status
node <dsh>/lib/bin.js plugin --profile pmcheck remove @lolkda/dsh-prompt-manager
```

**这份记录不是商城收录证明。** 只有合并后的 `catalog.json` 与公开商城页面这两道门才算实际上架。
