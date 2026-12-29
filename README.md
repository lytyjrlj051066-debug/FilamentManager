# 3D打印耗材管家 · FilamentManager

选中颜色和盘型，输入模型用料克数，就能看到这次打印要花多少钱。管家从 Windows 桌面只读加载 Excel，把耗材参数、分色报价和三款对比放在同一个窗口。保存表格后，窗口自动同步。

**[下载 Windows x64 便携版 v1.0.0](https://github.com/lytyjrlj051066-debug/FilamentManager/releases/download/v1.0.0/FilamentManager-v1.0.0-win-x64.zip)**　·　[发布说明](https://github.com/lytyjrlj051066-debug/FilamentManager/releases/tag/v1.0.0)　·　[SHA-256](https://github.com/lytyjrlj051066-debug/FilamentManager/releases/download/v1.0.0/SHA256SUMS.txt)　·　[示例表格](examples/3D打印耗材整理表.xlsx)

![用虚构示例体验耗材清单、分色报价、温度和设备适配](docs/catalog.png)

## 先试一次

1. 完整解压上方 Windows 压缩包，双击 `FilamentManager.exe`。无需安装 Python、Node.js 或 Excel 即可查阅。
2. 桌面没有 `3D打印耗材整理表.xlsx` 时，点 **浏览虚构示例**。如果已有同名表，程序会直接读取，请保留原表。
3. 搜索 **SC01**，点 **算成本**，输入 **250** 克。将盘型从无盘切换到含盘，观察材料费变化。

| 示例规格 | 每卷价格 | 净重 | 每克价格 | 250 克材料费 |
| --- | ---: | ---: | ---: | ---: |
| 珊瑚红 · 无盘 | ¥48.00 | 1,000 g | ¥0.0480 | ¥12.00 |
| 珊瑚红 · 含盘 | ¥58.00 | 1,000 g | ¥0.0580 | ¥14.50 |

界面截图来自实际程序。示例中有 3 个虚构品牌、12 个系列、39 种颜色和 63 条报价。**示例价格、温度和适配信息仅供体验，请勿据此采购或打印。**

## 怎么选材

- **耗材总览**　按品牌、系列、色名、色号或用途查找。可筛选 P2S、H2D、H2C、H3C、AMS HT、AMS 2 Pro 和四种打印板。筛选依据是表格记录，程序不连接打印机。
- **分色报价**　查看颜色、盘型、净重、报价日期和商品链接。没有报价的颜色会标为待核，缺少净重时保留卷价。点一条报价的系列名即可回到对应规格。
- **耗材对比**　在清单勾选最多三个系列，对照材料费、喷嘴温度、热床温度、吸湿分和设备条件。材料费按未取整的克价计算。
- **数据与同步**　点右上角状态可核对来源、记录数和最近读取时间。保存出错时保留上次可用数据并提示，恢复后重新读取。

<details>
<summary>查看分色报价和三款对比的实际画面</summary>

![相同色号的无盘与含盘报价](docs/offers.png)

![三款耗材对比及模型用料计算](docs/compare.png)

</details>

## 换成自己的数据

如果桌面还没有同名文件，复制解压目录中 `examples/3D打印耗材整理表.xlsx` 到 Windows 桌面，在副本中填写自己的数据。**请勿覆盖已有表格。** 已经在试用示例时，保存有效的桌面表格即可自动切换。

保留 **耗材总览、规格报价、品牌色卡** 三张表和表头。新增品牌只需在三张表内使用一致的品牌名与系列名。旧版按品牌单列的分类分色工作表也可读取。详细格式见 [表格填写规则](docs/表格填写规则.md)。

## 环境和隐私

- 面向 Windows x64，需要 .NET Framework 4.8 和支持 `DecompressionStream('deflate-raw')` 的新版浏览器。已在 Windows 11 x64、Chrome 159 的无界面模式下测试。启动器优先调用 Chrome，其次为 Edge，再尝试默认浏览器。
- 程序只在本机 `127.0.0.1` 提供页面。启动后读取桌面的指定文件，只有点击示例时才读取随包示例。不会向项目服务器上传表格，也不会自动访问电商平台。点击表内链接会访问相应网站。
- 查询与选择保存在当前页面内存中。保存工作簿时尽量保留所选规格，刷新或重开页面时重置。浏览器、操作系统和桌面云同步服务仍按各自设置运行。
- 关闭最后一个页面后约一分钟自动退出。移除时删除解压目录即可，自己的 Excel 单独保留。没有安装器、开机自启或常驻系统服务。
- 此版本未做代码签名。请从 Releases 下载便携包并对照校验值。源码归档需要自行构建。

## 项目资料

[使用说明](docs/使用说明.md)　·　[构建与测试](BUILD.md)　·　[版本记录](CHANGELOG.md)　·　[依赖和权利说明](THIRD_PARTY.md)

目前未授予开源许可证。仓库不包含个人工作簿、店铺采集记录或用户配置。

## English

FilamentManager is a Windows x64 viewer for a local 3D printing filament workbook. Compare colors, price per gram, material costs and printer compatibility. The interface and template are in Chinese. [Download the portable ZIP](https://github.com/lytyjrlj051066-debug/FilamentManager/releases/download/v1.0.0/FilamentManager-v1.0.0-win-x64.zip), extract it and run `FilamentManager.exe`. With no matching Desktop file, click **浏览虚构示例** to explore fictional data. Never overwrite an existing workbook with the example.
