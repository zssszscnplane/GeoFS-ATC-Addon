# GeoFS ATC – Dual Airport Route · Global Random Runways

> A UserScript for GeoFS that simulates a complete ATC radio conversation with dual-airport routes, random global runways, automatic EN/ZH switching, and JSON flight-log export.
>
> 一个用于 GeoFS 的 UserScript，模拟完整的 ATC 无线电对话，支持双机场航线、全球随机跑道、中英自动切换以及 JSON 飞行日志导出。

- **Version / 版本**: 1.3
- **Author / 作者**: zssszscnplane
- **Email / 邮箱**: `zssszscnplane@yeah.com`
- **GitHub**: https://github.com/zssszscnplane
- **Bilibili**: https://space.bilibili.com/3546746969917664
- **Xiaohongshu / 小红书**: https://www.xiaohongshu.com/user/profile/67f26ec0000000000e011a93

---

## English

### Overview

**GeoFS ATC** is a browser UserScript for [GeoFS](https://www.geo-fs.com/). It simulates an ATC radio workflow from clearance, pushback, taxi, takeoff, departure, en-route, approach, landing, runway exit, and taxi to gate.

The script looks up the departure and arrival airports from a global airport/runway dataset, randomly assigns usable runways, and generates a complete bilingual ATC conversation. If both airports are in Mainland China, the UI and radio text automatically switch to Chinese; otherwise, English is used.

> This script is for single-player entertainment and learning ATC phraseology only. It does not connect to any real ATC network.

### Features

- 🛫 **Dual-airport route**: Enter departure, arrival, and callsign.
- 🎲 **Random global runways**: Looks up runways from global airport data and randomly assigns departure/arrival runways.
- 🌏 **Global airport data**: Loads airport/runway JSON via `gh-proxy.org` using `GM_xmlhttpRequest` with a `fetch` fallback.
- 🀄 **Automatic EN/ZH switching**: Uses Chinese only when both airports are in Mainland China.
- 💬 **Typewriter effect**: ATC messages appear character by character.
- 📜 **Conversation history**: Keeps recent radio messages in the panel.
- 📤 **JSON flight-log export**: Exports metadata and the full conversation.
- 🔁 **Quick restart**: Starts a new flight on the same route with newly randomized runways.
- 🖱️ **Draggable panel**: Floating ATC button opens a movable panel.
- 📧 **Feedback and links**: Includes author links and one-click email copy.

### Installation

1. Install **Tampermonkey** (or Violentmonkey / Greasemonkey).
2. Create a new UserScript and paste the full script.
3. Open [GeoFS](https://www.geo-fs.com/).
4. Click the blue **ATC** floating button at the bottom-right.
5. Wait for the global airport data to load.

If loading fails, a **Retry** button appears in the panel.

### Usage

| Field | Description | Example |
|---|---|---|
| Departure | Departure airport ICAO code | `ZBAA` |
| Arrival | Arrival airport ICAO code | `ZSPD` |
| Callsign | Pilot callsign (optional; default `Cessna 123`) | `CCA123` |

Click **Connect** to start. The script randomly assigns runways and advances through:

```text
Clearance → Pushback → Taxi → Tower → Takeoff → Departure → Climb → Center
→ Approach → Visual Approach → Tower → Landing → Exit Runway → Taxi to Gate → Parked → End
```

At each step, ATC speaks first, then pilot reply options appear at the bottom of the panel.

After the conversation ends, the panel provides:

- **Export Flight Log (.json)**
- **Start new flight (same route, new random runways)**

### Automatic Language Rule

Chinese is used only when **both airports are in Mainland China**. Otherwise English is used.

Mainland China ICAO prefix whitelist:

| Prefix | FIR | Prefix | FIR |
|---|---|---|---|
| `ZB` | Beijing | `ZS` | Shanghai |
| `ZG` | Guangzhou | `ZU` | Chengdu |
| `ZH` | Wuhan | `ZW` | Urumqi |
| `ZJ` | Sanya | `ZY` | Shenyang |
| `ZL` | Lanzhou | `ZP` | Kunming |

Additional rules:

- `CN-XXXX` or `CNXXXX` numeric custom codes are treated as Mainland China.
- `ZK` (DPRK), `ZM` (Mongolia), `VH` (Hong Kong), `VM` (Macau), and `RC` (Taiwan) are **not** treated as Mainland China.

### Configuration

Edit the `CONFIG` object at the top of the script:

```js
const CONFIG = {
  DATA_URL: 'https://gh-proxy.org/...',
  typeSpeed: 40,     // ms per character; 0 = instant, 100 = slow
  optionDelay: 400,  // delay before the next node after choosing an option
  EMAIL: 'zssszscnplane@yeah.com',
  LINKS: [ /* author links */ ]
};
```

### Flight Log Export Format

```json
{
  "metadata": {
    "exportDate": "2025-01-01T12:00:00.000Z",
    "callsign": "CCA123",
    "departureAirport": "ZBAA",
    "departureRunway": "36L",
    "arrivalAirport": "ZSPD",
    "arrivalRunway": "17R",
    "language": "Chinese"
  },
  "log": [
    { "timestamp": "...", "speaker": "ATC", "text": "..." },
    { "timestamp": "...", "speaker": "Pilot", "text": "..." }
  ]
}
```

Filename format:

```text
Flight_{DEP}_{ARR}_{CALLSIGN}_{YYYYMMDDHHMMSS}.json
```

### Technical Notes

- Uses `GM_xmlhttpRequest` when available; otherwise falls back to `fetch`.
- Supports whole JSON documents and JSON Lines.
- Filters runway identifiers to standard formats such as `36L/18R`.
- Ignores helipad identifiers such as `H1`.
- Splits runway pairs into two directions and randomly selects one heading.
- Stops keyboard event propagation inside input fields to avoid interfering with GeoFS shortcuts.

### Compatibility

- **Runs with**: Tampermonkey / Violentmonkey / Greasemonkey
- **Matches**: `https://www.geo-fs.com/*` and `https://geo-fs.com/geofs.php?v=*`
- **Browsers**: Modern browsers supporting `navigator.clipboard`, `Blob`, and `URL.createObjectURL`

### License

Please refer to the license information in the author's GitHub repository.

---

## 中文

### 简介

**GeoFS ATC** 是一个运行在 [GeoFS](https://www.geo-fs.com/) 网页飞行模拟器上的用户脚本。它模拟从放行、推出、滑行、起飞、离场、巡航、进近、着陆、脱离跑道到滑至停机位的完整 ATC 无线电通话流程。

脚本会从全球机场与跑道数据中查询起降机场，随机分配可用跑道，并生成完整的中英双语陆空通话。当起降机场均位于中国大陆时，界面与通话内容自动切换为中文；否则使用英文。

> 本脚本仅用于单人娱乐与学习 ATC 通话流程，不连接任何真实 ATC 网络。

### 主要功能

- 🛫 **双机场航线**：输入起飞机场、降落机场与呼号。
- 🎲 **全球随机跑道**：从全球机场数据中查询跑道，随机分配起降跑道。
- 🌏 **全球机场数据**：通过 `gh-proxy.org` 使用 `GM_xmlhttpRequest` 加载机场/跑道 JSON，失败时回退到 `fetch`。
- 🀄 **中英自动切换**：仅当两个机场均位于中国大陆时使用中文。
- 💬 **打字机效果**：ATC 消息逐字显示。
- 📜 **对话历史**：面板内保留最近的无线电通话记录。
- 📤 **JSON 飞行日志导出**：导出元数据与完整对话。
- 🔁 **快速重飞**：同一航线重新随机跑道并开始新航班。
- 🖱️ **可拖动面板**：右下角 ATC 浮动按钮唤出可移动面板。
- 📧 **反馈与链接**：内置作者链接与一键复制邮箱。

### 安装方法

1. 安装 **Tampermonkey**（或 Violentmonkey / Greasemonkey）。
2. 新建用户脚本，粘贴完整脚本并保存。
3. 打开 [GeoFS](https://www.geo-fs.com/)。
4. 点击右下角蓝色 **ATC** 浮动按钮。
5. 等待全球机场数据加载完成。

若加载失败，面板中会出现 **重试** 按钮。

### 使用说明

| 字段 | 说明 | 示例 |
|---|---|---|
| 起飞机场 | 起飞机场 ICAO 四字码 | `ZBAA` |
| 降落机场 | 降落机场 ICAO 四字码 | `ZSPD` |
| 航班号 | 呼号（可选，默认 `Cessna 123`） | `CCA123` |

点击 **连接** 开始。脚本会随机分配跑道，并按以下流程推进：

```text
放行 → 推出 → 滑行 → 塔台 → 起飞 → 进近 → 爬升 → 区调
→ 进近 → 目视进近 → 塔台 → 着陆 → 脱离跑道 → 滑至停机位 → 停放 → 结束
```

每一步 ATC 先播报，随后面板底部出现飞行员回复选项。

对话结束后，面板提供：

- **导出本次对话记录 (.json)**
- **开始新航班（同一航线，重新随机跑道）**

### 自动语言切换规则

仅当 **两个机场均位于中国大陆** 时使用中文，否则使用英文。

中国大陆 ICAO 前缀白名单：

| 前缀 | 飞行情报区 | 前缀 | 飞行情报区 |
|---|---|---|---|
| `ZB` | 北京 | `ZS` | 上海 |
| `ZG` | 广州 | `ZU` | 成都 |
| `ZH` | 武汉 | `ZW` | 乌鲁木齐 |
| `ZJ` | 三亚 | `ZY` | 沈阳 |
| `ZL` | 兰州 | `ZP` | 昆明 |

补充规则：

- `CN-XXXX` 或 `CNXXXX` 数字自定义代码视为中国大陆机场。
- `ZK`（朝鲜）、`ZM`（蒙古）、`VH`（香港）、`VM`（澳门）、`RC`（台湾）**不**视为中国大陆。

### 配置项

编辑脚本顶部的 `CONFIG` 对象：

```js
const CONFIG = {
  DATA_URL: 'https://gh-proxy.org/...',
  typeSpeed: 40,     // 每字符毫秒数；0 = 瞬间，100 = 慢速
  optionDelay: 400,  // 选择选项后进入下一节点的延迟
  EMAIL: 'zssszscnplane@yeah.com',
  LINKS: [ /* 作者链接 */ ]
};
```

### 飞行日志导出格式

```json
{
  "metadata": {
    "exportDate": "2025-01-01T12:00:00.000Z",
    "callsign": "CCA123",
    "departureAirport": "ZBAA",
    "departureRunway": "36L",
    "arrivalAirport": "ZSPD",
    "arrivalRunway": "17R",
    "language": "Chinese"
  },
  "log": [
    { "timestamp": "...", "speaker": "ATC", "text": "..." },
    { "timestamp": "...", "speaker": "Pilot", "text": "..." }
  ]
}
```

文件名格式：

```text
Flight_{DEP}_{ARR}_{CALLSIGN}_{YYYYMMDDHHMMSS}.json
```

### 技术要点

- 优先使用 `GM_xmlhttpRequest`，不可用时回退到 `fetch`。
- 支持整体 JSON 文档与 JSON Lines。
- 仅保留标准跑道标识，如 `36L/18R`。
- 自动忽略 `H1` 等直升机坪标识。
- 将跑道对拆分为两个方向，并随机选择一个方向。
- 输入框内阻止键盘事件冒泡，避免干扰 GeoFS 快捷键。

### 兼容性

- **运行环境**：Tampermonkey / Violentmonkey / Greasemonkey
- **匹配页面**：`https://www.geo-fs.com/*` 与 `https://geo-fs.com/geofs.php?v=*`
- **浏览器**：支持 `navigator.clipboard`、`Blob`、`URL.createObjectURL` 的现代浏览器

### 许可

请参考作者 GitHub 仓库中的许可说明。