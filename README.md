# MochiTree

一棵挂着 64 只麻薯青蛙的 3D 装置艺术页。单文件 HTML，打开就是极光穹顶、镜面湖与星光夜庭。

[![GitHub stars](https://img.shields.io/github/stars/xjsbx8/mochi-tree?style=flat-square&labelColor=0b0b0d&color=e6cfa3)](https://github.com/xjsbx8/mochi-tree/stargazers)
[![License](https://img.shields.io/badge/license-MIT-e6cfa3?style=flat-square&labelColor=0b0b0d)](LICENSE)

![MochiTree](docs/cover.jpg)

## 亮点

- **三段开幕**：蜡封贺卡启封 → 雾镜祝福（点任意处融雾入林）→ 星光树展开，全程可重播。
- **64 只麻薯青蛙**：9 帧 360° 转台贴图 + 流变着色器，每只都有独立的呼吸、挤压与回弹。
- **空间装置**：three.js 实时渲染极光穹顶、黑曜镜面湖、祖母绿星光树与满树玻璃彩球，12 座炉边座椅环绕。
- **可玩**：挤料出麻薯、多米诺人浪、派对模式；射线拾取可直接戳肚子、拎起、拖拽。
- **配色坞与铭牌**：左侧色板实时换装，左下角镌刻当前釉色与摆动幅度，一键自动演奏。
- **中英切换**：右上角 EN / 中 一键切换，铭牌、提示、贺卡文案整站跟随。
- **近乎无字**：全站靠光影、图标与 Web Audio 合成的拟音和钢片琴说话。
- **可选手势**：接 MediaPipe Hands 用摄像头挥手控制（需 HTTPS 或 localhost）。

## 从抖音来的朋友

- 直接用电脑浏览器打开 **https://xjsbx8.github.io/mochi-tree/**（或本地打开 `index.html`）就能玩，不用注册、不装任何东西。
- 开场先点蜡封启封贺卡，看到「Merry Christmas」那一屏后点任意处融雾入林，才进入主场景。
- 拖动画面转视角，滚轮缩放，点麻薯肚子会陷下去，按住可以拎起来。
- 手机端 3D 负载较重，建议用电脑看全效果。
- 喜欢的话，点一下右上角的猫头图标（GitHub Star），或仓库右上角的 **Star**——这棵树能不能长到更多人的时间线里，就靠这一下。

如果它让你多停了两秒，欢迎顺手 [点个 Star](https://github.com/xjsbx8/mochi-tree/stargazers)。

## 运行

```bash
python3 -m http.server 8080   # 打开 http://localhost:8080
```

首次加载需联网取 three.js 与 MediaPipe 两个 CDN 资源。

## 技术

three.js r128 · Canvas 2D 转台图集 · 自定义 GLSL · Web Audio · MediaPipe Hands

## 致谢

这个项目在抖音被许多博主自发录屏、讲解、转发，才从一个人的深夜练习变成这么多人看到的一棵树。谢谢每一位愿意花几十秒把它拍下来、配上一句「这也太好看了」的人——你们的自来水，比任何投放都管用。

也谢谢每一个点进来、戳了麻薯肚子、又把链接丢给朋友的人。

如果你在抖音、小红书或 B 站发过相关内容，欢迎开个 Issue 留下链接，我会把致谢名单补到这里。

## License

MIT

## 角色切换

进入主场景后，点击左上角的“切换角色”，可以在麻薯青蛙、机甲蓝兽、耳机蜜蜂猫、橘子团子之间切换。整棵树和挤出中的角色会一起更新；选择会保存在当前浏览器。手机也可以直接点选。

新增角色沿用捏压、拖拽、配色和场景变换，保留参考图中的原有表情。树景中左右拖动空白处可看角色的正面、侧面和背面，向下拖可看头顶。机甲蓝兽和耳机蜜蜂猫还支持向上拖看底部。

详细玩法见 [使用说明](麻薯青蛙树使用说明.md)，素材制作说明见 [角色素材说明](docs/character-assets.md)。

### 验证角色切换

本地安装验证工具后运行浏览器检查：

```bash
npm install --no-save --package-lock=false playwright
node tools/test-characters.cjs
```

默认使用 Windows 上已安装的 Microsoft Edge，以独立的无界面测试会话运行；其他环境可以通过 `CHROMIUM_PATH` 指定 Chromium 路径。检查覆盖四个角色切换、选择记忆、中英文、手机触摸、缺图回退与重试，以及原有挤出交互。
