# 潮境 · TIDELINE

第一人称 3D 海钓。三个虚构钓场、三种鱼饵、六种可收集海鱼。游戏中的时间、水温和风力是各钓场的场景参数。鱼的分布、体型与体力是游戏设定。

## 开始游戏

用支持 WebGL 2 的浏览器打开成品 Tideline.html，等待钓具准备完毕。离线文件已经包含贴图、程序、模型、光照和音效。首次触屏或按键后开始播放声音。首次游玩建议在白礁湾用南极虾近投。

| 动作 | 触屏或鼠标 | 键盘 |
| --- | --- | --- |
| 抛竿 | 按住海面蓄力，左右拖动瞄准，松开抛竿 | 按住空格，按左右方向键，松开空格 |
| 逗鱼 | 浮漂入水后轻点 | 短按空格 |
| 提竿 | 看到咬钩提示立即按下 | 按下空格 |
| 收线 | 按住收线，接近红区松开，回到约 40% 继续 | 按住或松开空格 |
| 水下镜头 | 上饵后点左下方视角开关 | V |
| 换饵 · 换钓场 | 抛竿前点左下角鱼饵或左上角地名 | B 换饵 |
| 鱼获图鉴 | 右上角图鉴，点已发现的鱼查看，拖动鱼身可旋转 | J |
| 声音、暂停、指南 | 右上角的声音与暂停按钮 | M、Esc、H |

点击圆形探鱼器可读操作说明。金色点群表示鱼群。蓄力时将落点移到鱼群附近，鱼会更快上钩。收线时不要一直顶在红区，也不要让鱼线长时间松弛。鱼获会计入图鉴，按放流继续。浏览器允许时，图鉴、单鱼纪录、钓场、饵型和偏好保存在 localStorage。切换浏览器、移动文件或清理数据可能让原来的记录无法访问。

## 手机体感

1. 选择「体感抛竿」或「暂停 → 体感抛竿」，按「开启体感」。若浏览器询问，允许访问运动传感器。
2. 屏幕朝向自己，屏幕上沿朝前，先握稳。轻轻前推或回拉，练习区会显示方向和力度。**握紧手机，不要松手或大幅挥动。**
3. 点击「开始体感海钓」。轻推抛竿，咬钩时回拉提竿。每回拉一次会收一段线。张力过高时停下，让张力回落。触控随时可以接管。
4. 体感默认关闭，只在本次会话启用。运动数据在浏览器中处理，不上传。关闭体感会停止监听。无数据、权限被拒绝或浏览器不支持时可直接触控。

建议用手机浏览器通过 HTTPS 打开。用静态网页托管时，只需要上传生成的单文件，可改名为 index.html。部分文件预览器不会执行脚本或不提供运动数据。体感可用性受设备、系统和浏览器权限影响。详见 [MDN 的动作权限说明](https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent/requestPermission_static) 和 [安全上下文说明](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts)。

## 源码与验证

在解压后的源码目录使用 Node.js 22。开发依赖仅用于打包和自动化测试。

```sh
npm ci
npm run build
npm test
```

输出位置为当前源码目录上一级的 outputs/Tideline.html。安装 Playwright Chromium 后，可运行浏览器测试。也可用 CHROMIUM_PATH 指定已安装的 Chromium 可执行文件。

```sh
npx playwright install chromium
npm run test:desktop
npm run test:touch
npm run test:gesture
npm run test:effects
```

- checklogic.mjs 在 36、60、120 Hz 下模拟 900 次垂钓，另测断线、脱钩、重试和存档。
- checkmotion.mjs 检查横竖屏、握持角度、采样频率、重力方向、权限、无信号超时、噪声和回弹。gestures.cjs 在浏览器里注入模拟传感器事件，验证体感交互。尚未使用实体手机校准动作阈值。
- desktop.cjs 与 mobile.cjs 直接打开离线成品并操作界面。effects.cjs 使用带测试入口的版本提取鱼跃、水花和放流帧。测试入口在成品打包时移除。
- ocean.js、atmosphere.js 和 waves.js 负责浪面、动态云雾、倒影与冲击波。spray.js 负责水膜、雾滴、气泡和飞溅。三张远景贴图的生成记录在 Art.md。
- fish.js、lure.js、rod.js 和 life.js 生成三维模型。dive.js 负责水下镜头。audio.js 使用 Web Audio 合成环境声和动作声。motion.js 实现运动传感器识别。逻辑、交互与界面分别见 fishing.js、main.js 和 display.js。

Three.js 的 MIT 许可见 THREE-LICENSE.txt，成品也附有声明。
