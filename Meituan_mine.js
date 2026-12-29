// 美团「我的」页净化 v2（茶屿π）
// 2026-12-30 实测日志：我的页没有 api/mapi 请求，钱包数据走 npay.meituan.com/conch/wallet/*，
// 金融推广走 market-fin.meituan.com/ad/*、mgm.meituan.com/marketing/sdk。
// v1 只拦 api|mapi|i 所以没生效。v2 扩到全部 *.meituan.com，并精准清空钱包/金融推广接口。
// 解析不了 JSON 时原样放行，不影响正常使用；支付下单接口不在清空名单里。
(function () {
  var url = ($request && $request.url) || "";
  var body = $response.body;
  if (!body) return $done({});

  var json;
  try { json = JSON.parse(body); } catch (e) { return $done({}); }

  // 钱包/金融推广专用接口：整包清空数据，保留状态码字段避免 App 报错
  if (/npay\.meituan\.com\/conch\/wallet|market-fin\.meituan\.com\/ad\/|mgm\.meituan\.com\/marketing\/sdk/i.test(url)) {
    if (json && typeof json === "object") {
      if (Array.isArray(json.data)) json.data = [];
      else if (json.data && typeof json.data === "object") json.data = {};
      else json.data = null;
      return $done({ body: JSON.stringify(json) });
    }
    return $done({ body: "{}" });
  }

  var PROMO = ["美团借钱", "借钱", "可用额度", "随借随还", "我的账单", "信用支付", "美团月付", "月付", "分期", "钱包"];
  var KEEP = ["全部订单", "收藏", "红包卡券", "浏览记录", "待评价", "客服", "设置"];

  function textOf(v) {
    try { return JSON.stringify(v) || ""; } catch (e) { return ""; }
  }
  // 先解析再查关键词，兼容 \uXXXX 转义的中文（v1 查原始 body 会漏）
  var whole = textOf(json);
  var hit = false;
  for (var i = 0; i < PROMO.length; i++) {
    if (whole.indexOf(PROMO[i]) !== -1) { hit = true; break; }
  }
  if (!hit) return $done({});

  function hasPromo(s) {
    for (var i = 0; i < PROMO.length; i++) if (s.indexOf(PROMO[i]) !== -1) return true;
    return false;
  }
  function hasKeep(s) {
    for (var i = 0; i < KEEP.length; i++) if (s.indexOf(KEEP[i]) !== -1) return true;
    return false;
  }

  function clean(node) {
    if (Array.isArray(node)) {
      var out = [];
      for (var i = 0; i < node.length; i++) {
        var item = node[i];
        var s = textOf(item);
        if (hasPromo(s) && !hasKeep(s) && s.length < 12000) continue;
        out.push(clean(item));
      }
      return out;
    }
    if (node && typeof node === "object") {
      var keys = Object.keys(node);
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        if (/wallet|borrow|credit|loan|finance|quota|bill/i.test(k) && !/order|coupon|card/i.test(k)) {
          delete node[k];
          continue;
        }
        node[k] = clean(node[k]);
      }
      return node;
    }
    return node;
  }

  try {
    $done({ body: JSON.stringify(clean(json)) });
  } catch (e) {
    $done({});
  }
})();
