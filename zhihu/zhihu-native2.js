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
  const kw = {
    homeClub:['圈子','club'], homeFollow:['关注'], homeHot:['热榜'], homeAudio:['听书','audio'], homeSbRing:['铃铛'],
    sAI:['AI','ai_'], sVoiceHold:['语音'], sVoiceBar:['语音'], sRelSearch:['相关搜索'], sAlsoSearch:['大家还在搜'], sRelAnswer:['相关回答'],
    flContact:['联系人'], flRecFollow:['推荐关注'], flRecFeed:['推荐动态'],
    ansClub:['圈子'], ansSearch:['搜索'], ansFloatSearch:['悬浮搜索'], ansGift:['礼物','gift'], ansCol:['专栏'], ansHotCmt:['热评'], ansAudio:['听书'], ansAISummary:['AI总结','ai_summary'], ansNext:['下一个','next'],
    pinSearch:['搜索'], pinRelRec:['相关推荐'],
    cmtDiscuss:['讨论'], cmtAuthor:['作者'], cmtSurvey:['问卷','survey'],
    mcSvip:['盐选','svip'], mcKvip:['K会员','kvip'], mcRecent:['最近'], mcBookshelf:['书架'], mcGalaxy:['星球','galaxy'], mcRing:['铃铛'],
    mineInsp:['灵感'], mineCreate:['创作'], mineComment:['评论'], mineVote:['赞同'], mineFav:['收藏'], mineFollow:['关注'],
    sbChallenge:['挑战'], sbCreator:['创作者'], sbShelf:['书架'], sbWallet:['钱包','wallet'], sbCourse:['课程','course'], sbYanxuan:['盐选'], sbCoupon:['优惠券','coupon'], sbMall:['商城','mall'], sbVipGift:['会员礼包'], sbConsult:['咨询'], sbAIWorks:['AI作品'], sbYearly:['年度'], sbCoin:['知乎币','coin'], sbCloud:['云端','cloud'],
  };
  const banned = [];
  for (const [k, words] of Object.entries(kw)) if (on(k)) banned.push(...words);
  const hit = (str) => banned.some(w => String(str).includes(w));
  const clean2 = (v) => {
    if (Array.isArray(v)) return v.filter(item => {
      if (item && typeof item === 'object') {
        const label = [item.name,item.title,item.text,item.label,item.key,item.id].filter(Boolean).join(' ');
        if (label && hit(label)) return false;
      }
      return true;
    }).map(clean2);
    if (v && typeof v === 'object') {
      for (const k of Object.keys(v)) {
        if (hit(k)) { delete v[k]; continue; }
        v[k] = clean2(v[k]);
      }
    }
    return v;
  };
  clean2(obj);

  return { body: JSON.stringify(obj) };
}
