/*
 * 中国移动卡券激活接口诊断抓取 v2（临时）
 * 只记录请求路径，不记录参数值/凭证；同一路径只通知一次
 * 作者：TERRIERMON https://github.com/Momentai77/egern-scripts
 */
(function () {
  try {
    var url = ($request && $request.url) || "";
    var method = ($request && $request.method) || "";
    if (method !== "POST") return $done({});
    if (/qwhdhub\/api\/mark|qwhdsso|autoLogin|qwhdmark/.test(url)) return $done({});
    var path = url.replace(/^https:\/\/[^/]+/, "").split("?")[0];
    if (!/biz-orange|qwhdhub/.test(path)) return $done({});
    var KEY = "CMCC_COUPON_DIAG_SEEN";
    var seen = {};
    try { seen = JSON.parse($persistentStore.read(KEY) || "{}"); } catch (e) {}
    if (seen[path]) return $done({});
    seen[path] = 1;
    $persistentStore.write(JSON.stringify(seen), KEY);
    $notification.post("移动卡券诊断", method + " " + path, "");
  } catch (e) {}
  $done({});
})();
