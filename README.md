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


### 中国联通 · 净化与签到

中国联通 App 去广告净化 + 每日多账号自动签到，内置净化开关与签到账号管理面板（App 内「我的 → 我的订单旁 → 净化设置」，App 内保存优先于模块参数）。签到默认每天 00:00 一次（可在模块参数改签到时间；原脚本同日重复运行不重复签但每次弹通知，故不默认一天多次）。原作者 [Tag36](https://github.com/Tag36/Surge)，Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/unicom/Unicom.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用；确认 MITM 证书已安装并完全信任，然后打开中国联通 App 看净化效果，再进入一次「签到」页面抓取签到凭证（等「凭证已保存」通知），之后可在 Egern 脚本里手动运行一次「中国联通签到 [Sign]」验证。

### 中国移动 · 净化与签到

中国移动 App 全方位去广告净化 + 每日多账号自动签到，内置「我的 → 我的服务 → 净化设置」开关与账号管理（App 内保存优先于模块参数）。签到默认每天 00:00 一次（可在模块参数改签到时间；原脚本同日重复运行不重复签但每次弹通知，故不默认一天多次）。原作者 [Tag36](https://github.com/Tag36/Surge)（原模块致谢 ccyykk666、ZenmoFeiShi），Egern版改写 [TERRIERMON](https://github.com/Momentai77/egern-scripts)。

模块地址：`https://raw.githubusercontent.com/Momentai77/egern-scripts/main/cmcc/CMCC.yaml`

安装：Egern → 工具 → 模块 → +，填入上面的地址并启用；确认 MITM 证书已安装并完全信任，然后打开中国移动 App 看净化效果，再进入「我的 → 签到有礼」签到页一次抓取签到凭证，之后可在 Egern 脚本里手动运行一次「中国移动签到 [Sign]」验证。
