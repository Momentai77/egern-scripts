# Egern 脚本

自用 Egern 模块与脚本集合。

## 模块

### PDD百亿补贴会员打卡

自动获取 CK，每天 00:00 打卡、12:00 补跑防漏（同日已签的补跑静默不弹通知；打卡时间可在模块设置里改），抽奖日跳过。抓取 CK 和 CK 通知都有开关，原作者 [怎么肥事](https://github.com/ZenmoFeiShi/Qx)，Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/pdd/PDD-checkin-v5.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用；确认 MITM 证书已安装并完全信任，然后打开拼多多百亿补贴会员打卡页，「抓取 CK」开关请保持打开：CK 过期后重新打开会员页会自动换新。「CK 通知」默认关，关了照样换新只是不弹；想看「CK 已更新」确认就打开它。

### 百度贴吧签到

自动获取 Cookie，每天 00:00 抢第一签签到全部关注的贴吧，12:00 / 20:00 补跑防漏签（当天已全签完的后续运行静默，不刷屏；签到时间可在模块设置里改）。抓取 Cookie 和 Cookie 通知都有开关，原作者 sazs34，Surge版 [mickeu](https://github.com/mickeu/surge)，Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/tieba/Tieba-checkin-v2.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用；确认 MITM 证书已安装并完全信任，然后打开百度贴吧 App 点「我的」，等「Cookie 获取成功」通知。之后可在 Egern 脚本里手动运行一次「百度贴吧签到 [Sign]」验证。


### 中国联通 · 净化与签到（含红包抢兑）

中国联通 App 去广告净化 + 每日多账号自动签到，内置净化开关与签到账号管理面板（App 内「我的 → 我的订单旁 → 净化设置」，App 内保存优先于模块参数）。签到默认每天 00:00 一次（可在模块参数改签到时间；原脚本同日重复运行不重复签但每次弹通知，故不默认一天多次）。红包抢兑每天 09:58 / 17:58 蹲 10:00 / 18:00 场次，用签到红包余额抢兑话费券（面额参数可改，余额不足自动降档），抢兑脚本为 TERRIERMON 自写、接口参考 [yang7758258/ohhh_QL-Script](https://github.com/yang7758258/ohhh_QL-Script)。原作者 [Tag36](https://github.com/Tag36/Surge)，Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/unicom/Unicom-v2.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用；确认 MITM 证书已安装并完全信任，然后打开中国联通 App 看净化效果，再进入一次「签到」页面抓取签到凭证（等「凭证已保存」通知），之后可在 Egern 脚本里手动运行一次「中国联通签到 [Sign]」验证。

### 中国移动 · 净化与签到

中国移动 App 全方位去广告净化 + 每日多账号自动签到，内置「我的 → 我的服务 → 净化设置」开关与账号管理（App 内保存优先于模块参数）。签到默认每天 00:00 一次（可在模块参数改签到时间；原脚本同日重复运行不重复签但每次弹通知，故不默认一天多次）。红包抢兑每天 09:58 / 17:58 蹲 10:00 / 18:00 场次，用签到红包余额抢兑话费券（面额参数可改，余额不足自动降档），抢兑脚本为 TERRIERMON 自写、接口参考 [yang7758258/ohhh_QL-Script](https://github.com/yang7758258/ohhh_QL-Script)。原作者 [Tag36](https://github.com/Tag36/Surge)（原模块致谢 ccyykk666、ZenmoFeiShi），Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/cmcc/CMCC.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用；确认 MITM 证书已安装并完全信任，然后打开中国移动 App 看净化效果，再进入「我的 → 签到有礼」签到页一次抓取签到凭证，之后可在 Egern 脚本里手动运行一次「中国移动签到 [Sign]」验证。

### 弹幕 API · 本地版

danmu_api 本地运行版（由原作者 Loon 插件脚本转 Egern 兼容模式）：假域名 danmu.loon 由脚本拦截生成弹幕响应，无需自建服务器，播放器 API 地址填 `http://danmu.loon/<token>`。token 强烈建议在模块设置里改成自己的；adminToken 填了才能进管理 UI；sources 留空为默认 4 源。收藏每 6 小时自动刷新，脚本由原作者构建分发、自动跟随更新。原作者 [huangxd-](https://github.com/huangxd-/danmu_api)，Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/danmu/Danmu.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用；确认 MITM 证书已安装并完全信任，在模块设置里填好 token，然后浏览器打开 `http://danmu.loon/<token>/api/v2/search/anime?keyword=测试` 验证有返回，再把 `http://danmu.loon/<token>` 填进播放器的弹幕 API 地址。

### Reloc · 防回弹

稳定锁定远距离坐标（>15 km）：仅屏蔽苹果 gs-loc Wi-Fi/基站辅助校验域名（gs-loc.apple.com、gs-loc-cn.apple.com），可在不开启飞行模式的情况下大幅降低远距离回弹概率，不影响 Apple 地图。规则来源：Reloc App 内「防回弹代理规则」（原为 Surge 格式，Reloc 未提供 Egern 版），Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/reloc/Reloc-AntiSnapback.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用即可（纯规则模块，无需 MITM）。
