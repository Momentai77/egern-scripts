// Zhihu 去广告 Egern 原生版（太一重写，接口参考杏九原模块）
export default async function (ctx) {
  const url = ctx.request.url || "";
  const env = ctx.env || {};
  const on = (k) => String(env[k] ?? "true") === "true";

  // 开关面板
  if (url.includes("zhihu-clean-settings")) {
    const rows = Object.entries(env).map(([k, v]) =>
      `<div style="display:flex;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #eee"><span>${k}</span><b>${v}</b></div>`).join("");
    return ctx.respond({ status: 200, headers: { "Content-Type": "text/html; charset=utf-8" },
      body: `<html><head><meta name="viewport" content="width=device-width"></head><body style="font-family:-apple-system"><h3 style="padding:16px">Zhihu 开关（在 Egern 模块里修改）</h3>${rows}</body></html>` });
  }

  // 请求阶段：广告接口直接返回空
  if (!ctx.response) {
    const empty = (body) => ctx.respond({ status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body });
    if (/commercial_api\/(launch_v2|real_time_launch_v2)/.test(url)) return empty('{"launch":"{\\"ads\\":[]}","search_eggs":"{\\"ads\\":[]}"}');
    if (/commercial_api\/banners_v3\/app_topstory_banner/.test(url)) return empty('{"banner":"{\\"ads\\":[]}"}');
    if (/commercial_api\/(answer|article)\/\d+\/bottom-v2/.test(url)) return empty('{"adjson":"{\\"ads\\":[]}"}');
    if (/slytherin\/scenes\/material/.test(url)) return empty('{"data":null}');
    if (/slytherin\/scene\/coupon_countdown|members\/[^/]+\/medal_windows/.test(url)) return empty('{"show":false}');
    if (/event-center\/recommend\/window/.test(url)) return empty('{"show_window":false}');
    if (/content-promotion\/super-coupon\/remind/.test(url)) return empty('{"data":{"show":false}}');
    if (/search\/preset_words/.test(url) && on("sPreset")) return empty('{"preset_words":{}}');
    if (/search\/hot_search/.test(url) && on("sHot")) return empty('{"hot_search":{"words":[]}}');
    if (/search\/recommend_query/.test(url) && on("sGuess")) return empty('{"recommend_query":{"queries":[]}}');
    return empty("{}");
  }

  // 响应阶段：过滤广告字段
  let text = "";
  try { text = await ctx.response.text(); } catch { return undefined; }
  if (!text) return undefined;
  let obj;
  try { obj = JSON.parse(text); } catch { return undefined; }

  const adKeys = new Set(["ad", "ads", "ad_info", "advertisement", "commercial", "promotion", "banner_ad"]);
  const clean = (v) => {
    if (Array.isArray(v)) {
      return v.filter((item) => {
        if (item && typeof item === "object") {
          const t = String(item.type || item.card_type || item.target_type || "");
          if (/ad|advert|commercial|promotion/i.test(t)) return false;
          if (item.is_ad === true || item.ad_info) return false;
        }
        return true;
      }).map(clean);
    }
    if (v && typeof v === "object") {
      for (const k of Object.keys(v)) {
        if (adKeys.has(k)) { delete v[k]; continue; }
        v[k] = clean(v[k]);
      }
    }
    return v;
  };
  clean(obj);
  return { body: JSON.stringify(obj) };
}
