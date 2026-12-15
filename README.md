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
