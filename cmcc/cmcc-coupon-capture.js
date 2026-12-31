/*
 * 中国移动卡券激活接口诊断抓取（临时）
 * 只记录请求路径和参数名，不记录参数值/凭证；通知给用户截图回传
 * 作者：TERRIERMON https://github.com/Momentai77/egern-scripts
 */
(function () {
  try {
    var url = ($request && $request.url) || "";
    var method = ($request && $request.method) || "";
    // 跳过已知签到/登录接口，只看卡券相关的新请求
    if (/qwhdhub\/api\/mark|qwhdsso|autoLogin|qwhdmark/.test(url)) return $done({});
    var path = url.replace(/^https:\/\/[^/]+/, "").split("?")[0];
    var body = ($request && $request.body) || "";
    var keys = [];
    try {
      var obj = JSON.parse(body);
      if (obj && typeof obj === "object") keys = Object.keys(obj);
    } catch (e) {
      body.split("&").forEach(function (pair) {
        var k = pair.split("=")[0];
        if (k) keys.push(k);
      });
    }
    // 只通知看起来像卡券/兑换/使用的请求，避免刷屏
    if (!/coupon|card|voucher|exchange|use|active|prize|award|ticket|quan|kaquan/i.test(path)) return $done({});
    $notification.post(
      "移动卡券诊断",
      method + " " + path,
      "参数名: " + (keys.join(",") || "无")
    );
  } catch (e) {}
  $done({});
})();
