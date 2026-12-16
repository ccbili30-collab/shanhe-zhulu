# 山河逐鹿 · 单机公开版源码

使用 Node.js 22，在本目录执行以下命令。

```sh
npm ci
npm run build
npm test
```

生成的 `山河逐鹿.html` 可直接双击运行。发布时将该文件复制到仓库根目录并改名为 `index.html`。构建过程也会更新根目录的第三方许可文件。安装桌面版 Chrome 后可运行 `npm run smoke` 验证离线启动、招募、骑乘、存读档和回放。

- `src/game` 包含对局模拟、寻路、战役和回放。
- `src/view` 和 `src/hud` 负责三维渲染、动作和交互。
- `public` 保存插画、北征地形和示范回放。动作数据已随源码提供。
- `npm run terrain` 可以重新生成公开版的六张战场与北征地形。修改地图后需要重新录制示范回放并检查存档兼容性。
- `tools/solo.mjs` 打包脚本、样式和资源，`notices.mjs` 写入第三方许可。

公开版只运行单机模式，未包含联机服务端。第三方素材与软件许可见[许可说明](../THIRD_PARTY_NOTICES.txt)。
