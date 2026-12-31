# 构建与测试

以下步骤用于从源码构建和验证 v1.2.0。直接使用程序请[下载 Windows x64 便携包](https://github.com/lytyjrlj051066-debug/FilamentManager/releases/download/v1.2.0/FilamentManager-v1.2.0-win-x64.zip)。

## 环境

| 用途 | 要求 | 本次验证 |
| --- | --- | --- |
| Windows 程序 | x64、.NET Framework 4.8，含 Framework C# 编译器 | Windows 11 26H2 x64、.NET Framework 4.8 |
| 构建 | Python 3.10 或更高，Pillow 用于绘制图标 | Python 3.12.14、Pillow 13.0.0 |
| 交互测试 | Node.js，可由 Node 解析的 Playwright，以及已安装的 Chrome 或 Chromium | Node.js 24.22.3、Playwright 1.62.1、Chrome 159 |

在项目根目录用 PowerShell 运行以下命令。脚本使用已有工具，不会为你安装依赖、修改系统设置或创建快捷方式。构建器从 `%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe` 查找 C# 编译器，也会尝试同级的 `Framework` 目录。

## 构建

```powershell
python -B desktop/compile.py
```

`VERSION` 是版本号来源。`build.py` 合并本地 HTML、CSS 和 JavaScript 到单页资源，`desktop/compile.py` 将单页、盘体图和图标嵌入 Windows x64 程序。启动后仅向本机浏览器发送页面和资源。支持 gzip 的浏览器以压缩方式读取首页，盘体图片单独加载。构建产物位于 `audit/desktop-build`。可运行程序名为 `FilamentManager.exe`，演示表位于同目录的 `examples` 中。

`build.py` 记录经过审查的虚构工作簿 SHA-256。若有意更换模板，先复查内容、链接、文档属性与工作表结构，再更新该值和对应测试。不要用私人文件替换仓库示例。

## 线盘素材

常规构建读取 `assets/spool-mask.png` 和 `assets/spool-surface.png`，两张图均为 480 × 536 像素。线材色值来自工作簿，遮罩控制着色范围，表层保留盘体、细纹和光照。浏览器无须加载外部站点或三维引擎。

只有重新设计线盘时才需要 Blender。用独立、空白的后台 Blender 5.3 进程运行以下命令。脚本从几何体生成模型和两层图像。结果保存在 `audit/spool`，检查色样后再替换 `assets` 里的两张同名图。

```powershell
blender --background --factory-startup --python tools/render_spool.py -- --out audit/spool --proof
```

## 验证

```powershell
$env:QA_BROWSER = Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'
node tests/integration.cjs
python -B tests/sources.py
python -B tests/lifecycle.py
```

- Chrome 位于其他目录时，将 `QA_BROWSER` 指向实际可执行文件。Playwright 已配有 Chromium 时可以省略这个变量。Python 命令名不同可设置 `PYTHON`。
- 集成测试使用 `--audit <临时目录>` 启动无界面会话，将虚构工作簿放在 `audit` 下含中文和空格的独立目录，不读取真实桌面。关闭外部网页请求并检查是否发生意外访问。
- 测试覆盖首次打开、显式示例、自动切换、刷新、分色、盘型、排序翻页、价格变更、对比、筛选、缺价、工作簿异常及恢复。双栏回归测试覆盖宽 320 至 1920 像素的多种视口、键盘和悬停反馈、减少动态效果、弹窗焦点、单页数量、对比条和实时试算。扩展场景覆盖优惠条件、同日报价换序、日期合法性、同系列多规格对比、分项用量、复购价和新品牌。
- 设置 `QA_SHOTS=1` 可在测试目录生成示例截图。设置 `QA_RELOADS=100` 可在同一测试页交替读取两个不同的示例价格，逐轮验证文档加载、盘体图解码与价格。需要复测已解压的便携包时，将 `QA_EXE` 指向其中的 EXE，保留旁边的示例目录。
- 数据源测试用模拟选择代替系统文件对话框。验证成功后才保存路径、配置损坏、写入受阻、同源限制、重复启动通知及独占锁释放后的恢复。共享模式与真实启动共用单实例事件循环，测试使用不同的事件名称。
- 生命周期测试开启两个独立检查会话，确认主动关闭与闲置约 60 秒后的退出。它不会拉起桌面浏览器窗口。
- 测试案例只改写从仓库虚构模板派生的文件。若有私人数据，请留在版本库外。不要提交 `audit` 和 `dist`。

## 打包

```powershell
python -B tools/package_release.py
Get-FileHash -Algorithm SHA256 -LiteralPath 'dist/v1.2.0/FilamentManager-v1.2.0-win-x64.zip'
```

默认输出到 `dist/v1.2.0`，可用 `--out` 指定未包含同名压缩包与校验文件的目录。打包工具会核对构建输入、程序及示例的摘要，且只收入 EXE、使用说明和示例工作簿。生成的 `SHA256SUMS.txt` 用于核对 ZIP。不同编译时间或编译器版本可能改变 EXE 摘要，正式下载包请使用同一发布页的校验值。

## 验证范围

使用本机回环地址和无界面 Chrome 实测，未对其他 Windows 版本、Edge、实体打印机或原生 Excel/WPS 的全部保存方式做兼容性认证。测试使用模拟保存和文件替换，不会操作用户正在使用的窗口。
