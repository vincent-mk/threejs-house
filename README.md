# 栖木雅居 · Three.js 样板房

[打开线上样板房](https://vincent-mk.github.io/threejs-house/)

可自由行走的 WebGL 2 样板房。打开页面后从客厅看向餐厅和厨房，沿电视柜一侧向前走就能进入餐厅。点击右下角的户型图，可直接前往三间卧室、书房、两个卫生间、阳台和玄关等共 11 个点位。

![客厅实机画面](docs/living.jpg)

场景参照效果图、户型图和视频重新建模。尺寸按参考资料的比例估算，家具为程序化模型，窗外景观为替代素材。展示用布局不作为施工或面积测算依据。

## 本地运行

使用 Node.js 22.12+ 或 24 和支持 WebGL 2 的现代浏览器。已提交烘焙结果，运行网页只需安装 npm 依赖。

```sh
npm ci
npm run dev
```

打开终端输出的地址。手机和电脑处于同一局域网时，可执行 `npm run dev -- --host 0.0.0.0`，再在手机浏览器打开终端显示的局域网地址。

| 操作 | 方式 |
| --- | --- |
| 环视 | 鼠标或触屏拖动，Q / E 转向 |
| 自由移动 | WASD、方向键、左下摇杆 |
| 点击行走 | 点击可见地面或客厅箭头，自动绕过障碍 |
| 快速切换 | 底部缩略图可横向滚动，右下户型图可展开选房间 |
| 自动漫游 | 各点位依次缓慢环视，每站约 8 秒。拖动、按移动键或按 Esc 退出 |

## 构建与部署

```sh
npm test
npm run build
npm run preview
```

GitHub Pages 从 `main` 分支的仓库根目录发布。请编辑开发入口 `src/index.html` 和对应源码。执行 `npm run build` 时，Vite 生成 `dist/index.html`，随后 `postbuild` 将其复制到仓库根目录。提交源码时一并提交生成的根目录 `index.html`，推送到 `main` 后 GitHub Pages 会更新。

发布页内嵌 CSS、JavaScript、缩略图和全部贴图。也可将单文件 `dist/index.html` 上传到其他静态 HTTP 服务。手机请使用支持 WebGL 2 的浏览器访问，部分文件预览器不执行 JavaScript。

## 工程结构

- [src/model.js](src/model.js) 定义墙体、家具、材质、灯光、窗洞和相机点位。长度单位为米，Y 轴向上，Z 轴正方向朝阳台。模型和离线烘焙器共用场景生成函数与固定随机种子。
- [src/render.js](src/render.js) 按材质合并几何体。木饰面、石材、布艺、金属使用 Three.js 标准物理材质，哑光墙顶直接读取烘焙漫反射。客厅反射探针用于环境高光，电视与卫生间镜面按所在区域启用平面反射。静止时停止重复绘制。
- [src/navigation.js](src/navigation.js) 在水平面上执行圆形碰撞体与矩形障碍的分步检测。点击行走采用 10 厘米网格广度优先搜索，再用直线可达性消除多余拐点。
- [src/ui.js](src/ui.js) 根据墙体和障碍轮廓生成户型图，同步标记位置和朝向。修改布局后需同步调整区域判断、房间标签与相机点位。
- [test/house.test.js](test/house.test.js) 校验点位归属、110 个有向点位组合的连通性、碰撞以及光照 UV 范围。

## 修改场景与烘焙

移动墙体、家具或光源，或改变网格顺序后，需要重新生成 `public/maps/light.webp`。只改相机和界面无需烘焙。

在 Linux x86-64 上准备 g++、OpenMP、Embree 4 运行库（测试版本 4.3.3，动态库名 `libembree4.so.4`）、Python 3、NumPy、SciPy 和带 WebP 支持的 Pillow。运行以下命令。

```sh
npm ci
python3 -m venv .bake/venv
. .bake/venv/bin/activate
python3 -m pip install numpy scipy pillow
npm run bake
npm test
npm run build
```

1. `tools/export.js` 导出场景网格、法线、窗洞及光源到本地 `.bake/`，为平面和软包表面分配第二套 UV，曲面细节分配顶点光照样本。
2. `tools/bake.cpp` 通过 Embree 追踪环境遮蔽、窗光、直射日光和局部光源可见性，并用近似环境补光表现间接照明。静态灯光固定为暖色日间场景。
3. `tools/pack.py` 按图块单独滤波和扩边，将结果编码为 4096 × 4096 WebP。浏览器在片元或顶点着色器中读取光照。
4. 房间缩略图位于 `public/rooms/`，按点位数组下标编号。环境反射贴图 `public/maps/probe.png` 是从客厅采样的预过滤立方体贴图。两者独立于上述光照烘焙，调整空间布局后需另行更新。

## 贴图来源

以下 [Poly Haven](https://polyhaven.com/license) 资源按 CC0 使用，并经裁切、调色或压缩。其余装饰画、纺织物纹理、光照和反射贴图由工程制作。

| 本地资源 | 来源 |
| --- | --- |
| 木饰面 | [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) |
| 地板 | [Laminate Floor 02](https://polyhaven.com/a/laminate_floor_02) |
| 石材 | [Marble 01](https://polyhaven.com/a/marble_01) |
| 窗外景观 | [Sunny Vondelpark](https://polyhaven.com/a/sunny_vondelpark) |
