# 快速开始

[← 返回 README](../README.md)

## 环境准备

需要 Python 3.10+（推荐 3.12）。

```bash
# macOS / Linux
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

## 首次爬取

```bash
.venv/bin/python main.py crawl
```

会输出进度日志。**建议先配置 GitHub Token**（见 [配置 GitHub Token](github-token.md)），
否则容易触发 GitHub 限流，收录数量会明显偏少。

> 未配置 Token 时实测只能收录个位数；配置并修复文件树获取方式后可达几十条以上。

## 启动服务

```bash
.venv/bin/python main.py serve
```

浏览器打开 http://127.0.0.1:8787

## 命令行

| 命令 | 说明 |
|---|---|
| `python main.py serve [--host H] [--port P]` | 启动 Web 服务（内置定时任务） |
| `python main.py crawl [--export FILE]` | 手动爬取一次 |
| `python main.py check` | 手动复检一次可用性 |
| `python main.py probe [--deep] [--limit N] --yes` | 手动沙箱实测（需 Node ≥20，`--yes` 放行 probe.enabled 开关） |
| `python main.py export [--out FILE]` | 导出 JSON |

## 页面功能

**前台 `/`（公开聚合页，无需登录）**

- 居中搜索框（按 `/` 聚焦、Esc 清空；输入纯数字可跳到对应行）
- 状态标签页（全部 / 可访问 / 后端挂 / 失效 / 实测可用 / 实测异常，各带数量）+ 类型筛选（音源与存疑 / 仅音源 / 仅存疑 / 全部）
- 扁平列表展示名称、状态、实测状态、平台标签、版本 / 作者 / 更新；排序默认「存活优先 + 实测置信度高优先 + 静态高置信 + 最近更新优先」，实测可用音源按成功平台数、音质核验等评分排在最前
- 单条复制链接 / 下载脚本；点击任意一行打开详情（脚本头预览）
- 导出 ZIP：按当前筛选范围打包脚本
- 「加速前缀」开关（复制 / 导出时自动拼接镜像前缀），见 [加速前缀](mirror-prefix.md)
- 右上角可切换亮/暗主题、进入后台管理

**后台 `/admin`（需登录，`LXH_ADMIN_PASS` 为空时后台登录不启用）**

- 概览：统计卡片，手动触发爬取 / 复检 / 沙箱实测（带进度条与实时日志，可取消）
- 音源管理：可排序表格、搜索 / 过滤、复制 / 下载 / 详情
- 配置管理：收录来源、爬取设置、定时任务、沙箱实测、本地化输出；保存即时生效

服务内置定时任务：每 24h 爬取一次、每 12h 复检一次，
周期可在 `config.json` 调整，见 [配置](configuration.md)。

## 下一步

- [配置说明](configuration.md) — `config.json` 各字段
- [配置 GitHub Token](github-token.md) — 提升收录覆盖面的关键
- [部署方式](deploy.md) — Docker / Railway
