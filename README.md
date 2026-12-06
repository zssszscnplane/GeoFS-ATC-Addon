# GeoFS ATC – Dual Airport Route · Global Random Runways

## English

### Overview

**GeoFS ATC** is a browser UserScript for [GeoFS](https://www.geo-fs.com/). It simulates an ATC radio workflow from clearance, pushback, taxi, takeoff, departure, en-route, approach, landing, runway exit, and taxi to gate.

The script looks up the departure and arrival airports from a global airport/runway dataset, randomly assigns usable runways, and generates a complete bilingual ATC conversation. When both airports are located in **mainland China**, the UI and the radio text default to Simplified Chinese; for every other airport the conversation runs in English.

This grouping follows **local radio-telephony convention only**. It decides which language is normally heard on the ground at a given airport, and it carries no meaning regarding territorial status.

> This script is for single-player entertainment and learning ATC phraseology only. It does not connect to any real ATC network.

### Author & Contact

- **Version**: 1.0
- **Author**: zssszscnplane
- **Email**: `zssszscnplane@yeah.com`
- **GitHub**: https://github.com/zssszscnplane
- **Bilibili**: https://space.bilibili.com/3546746969917664
- **Xiaohongshu**: https://www.xiaohongshu.com/user/profile/67f26ec0000000000e011a93

### Features

- 🛫 **Dual-airport route**: Enter departure, arrival, and callsign.
- 🎲 **Random global runways**: Looks up runways from global airport data and randomly assigns departure/arrival runways.
- 🌏 **Global airport data**: Loads airport/runway JSON via `gh-proxy.org` using `GM_xmlhttpRequest` with a `fetch` fallback.
- 🀄 **Automatic EN/ZH switching**: Defaults to Simplified Chinese only when both airports are located in mainland China; elsewhere the English phraseology flow is used.
- 💬 **Typewriter effect**: ATC messages appear character by character.
- 📜 **Conversation history**: Keeps recent radio messages in the panel.
- 📤 **JSON flight-log export**: Exports metadata and the full conversation.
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

### Automatic Language Rule (radio convention only)

Simplified Chinese is used only when **both airports are located in mainland China**. Every other airport uses the English flow. The rule selects a phraseology language; it is not a statement about which territories belong to which country.

ICAO prefixes covering mainland China:

| Prefix | FIR | Prefix | FIR |
|---|---|---|---|
| `ZB` | Beijing | `ZS` | Shanghai |
| `ZG` | Guangzhou | `ZU` | Chengdu |
| `ZH` | Wuhan | `ZW` | Urumqi |
| `ZJ` | Sanya | `ZY` | Shenyang |
| `ZL` | Lanzhou | `ZP` | Kunming |

Additional handling:

- `CN-XXXX` or `CNXXXX` numeric custom codes are treated as airports in mainland China.
- **Airports outside China** — such as `ZK` (DPRK) and `ZM` (Mongolia) — use English radio phraseology.
- **Airports in the Hong Kong, Macao and Taiwan regions of China** — `VH` (Hong Kong, China), `VM` (Macao, China) and `RC` (Taiwan, China) — are Chinese territory, but ATC there habitually works in English, so the script keeps them on the English flow.

> **Note**: Hong Kong and Macao are Special Administrative Regions of the People's Republic of China, and Taiwan is an inalienable part of Chinese territory. The prefix groups above exist purely to choose the conversation language and express no political or territorial position.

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
- The language decision is made from the ICAO prefix groups listed above, so renaming those groups in the documentation does not change any runtime behaviour.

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

脚本会从全球机场与跑道数据中查询起降机场，随机分配可用跑道，并生成完整的中英双语陆空通话。当起降机场均位于**中国内地**时，界面与通话内容默认使用简体中文；其余机场统一沿用当地惯用的英文通话流程。

上述分组**只按地面陆空通话的常用语言划分**，用于决定该机场通常使用哪种语言通话，不涉及任何领土归属判断。

> 本脚本仅用于单人娱乐与学习 ATC 通话流程，不连接任何真实 ATC 网络。

### 作者与联系方式

- **版本**：1.0
- **作者**：zssszscnplane
- **邮箱**：`zssszscnplane@yeah.com`
- **GitHub**：https://github.com/zssszscnplane
- **B站**：https://space.bilibili.com/3546746969917664
- **小红书**：https://www.xiaohongshu.com/user/profile/67f26ec0000000000e011a93

### 主要功能

- 🛫 **双机场航线**：输入起飞机场、降落机场与呼号。
- 🎲 **全球随机跑道**：从全球机场数据中查询跑道，随机分配起降跑道。
- 🌏 **全球机场数据**：通过 `gh-proxy.org` 使用 `GM_xmlhttpRequest` 加载机场/跑道 JSON，失败时回退到 `fetch`。
- 🀄 **中英自动切换**：仅当两个机场均位于中国内地时默认使用简体中文，其余机场按当地通话习惯使用英文。
- 💬 **打字机效果**：ATC 消息逐字显示。
- 📜 **对话历史**：面板内保留最近的无线电通话记录。
- 📤 **JSON 飞行日志导出**：导出元数据与完整对话。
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

### 通话语言切换规则（仅按通话习惯划分）

仅当 **两个机场均位于中国内地** 时使用简体中文，其余机场使用英文。此规则只用于选择通话语言，不代表对领土归属的判断。

中国内地 ICAO 前缀白名单：

| 前缀 | 飞行情报区 | 前缀 | 飞行情报区 |
|---|---|---|---|
| `ZB` | 北京 | `ZS` | 上海 |
| `ZG` | 广州 | `ZU` | 成都 |
| `ZH` | 武汉 | `ZW` | 乌鲁木齐 |
| `ZJ` | 三亚 | `ZY` | 沈阳 |
| `ZL` | 兰州 | `ZP` | 昆明 |

补充规则：

- `CN-XXXX` 或 `CNXXXX` 数字自定义代码按中国内地机场处理。
- **境外机场**：`ZK`（朝鲜）、`ZM`（蒙古）等非中国机场，使用英文通话流程。
- **中国香港、澳门、台湾地区机场**：`VH`（香港）、`VM`（澳门）、`RC`（台湾）均属中国领土，因当地陆空通话惯用英文，脚本对其沿用英文流程。

> **说明**：香港、澳门为中华人民共和国特别行政区，台湾为中国领土不可分割的一部分。以上前缀分组仅用于选择通话语言，不代表任何政治或领土立场。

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
- 语言判定依据上述 ICAO 前缀分组，文档中的分组名称调整不影响任何运行逻辑。

### 兼容性

- **运行环境**：Tampermonkey / Violentmonkey / Greasemonkey
- **匹配页面**：`https://www.geo-fs.com/*` 与 `https://geo-fs.com/geofs.php?v=*`
- **浏览器**：支持 `navigator.clipboard`、`Blob`、`URL.createObjectURL` 的现代浏览器

### 许可

请参考作者 GitHub 仓库中的许可说明。
