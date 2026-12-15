# 德州扑克

本项目基于 [DeskPark](https://github.com/solitern/DeskPark) 二次开发，目前只提供德州扑克，使用虚拟筹码，不含真钱、充值、提现或账号体系。支持 2–10 人联机、房间号与分享链接、房间聊天、断线重连及单人人机。

## 启动

需要 Node.js 20 或更高版本。

```bash
npm install
npm run dev
```

开发网页地址为 <http://localhost:5173>。生产构建和启动：

```bash
npm run build
npm start
```

生产服务默认监听 8787 端口。

## Docker 部署

在仓库目录运行：

```bash
docker compose up -d --build
```

此项目会在本机构建德州扑克镜像。不要使用 `docker compose pull` 拉取上游 `ghcr.io/solitern/deskpark` 镜像；该镜像是原版多游戏项目。

## 默认牌局

初始筹码为 2,000，大盲为 20、小盲为 10。涨盲默认开启，每 10 手盲注翻倍；也可在建房时设置为不涨或每 5 手翻倍。

德州扑克手牌间真人可补码到初始筹码，补码会计入排行榜累计买入。电脑玩家输光后保持出局，不自动补码，避免未记入真人买入账本的筹码影响净输赢统计。

## 许可与来源

DeskPark 原项目采用 MIT License。本项目保留原仓库的 [LICENSE](LICENSE) 和版权署名。
# 首页个人战绩

联机结算后按浏览器 profile token 统计个人总净输赢、手数及德州扑克、温州麻将、四川麻将分项。德州扑克使用每手 `result.net`，温州麻将使用本盘结算分数减去上盘结算快照（包含盘中跟风罚分），四川麻将使用本盘 `result.deltas`；仅统计真人且实际参与的手/盘，补码不计输赢。个人身份由当前浏览器保存的 token 标识，换设备或清除浏览器数据会生成新身份。

生产环境默认写入仓库外部署目录 `~/texas-holdem/data/stats.json`（由服务端入口相对 `apps/server` 解析），目录会自动创建；可用 `STATS_PATH` 指定其他路径。文件仅以 token 的 SHA-256 哈希标识身份，并通过临时文件原子替换。测试未传入 `statsPath` 时使用内存存储，不会写入仓库。
