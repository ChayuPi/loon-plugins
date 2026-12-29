// 美团「我的」页净化 v7（茶屿π）
// 2026-12-30 实测：钱包布局走 layout.meituan.net（TCP 私有协议，无 MITM），插件里 REJECT 该域名断供新布局；
// 钱包数据走 npay.meituan.com（路径被日志脱敏，v2 按 /conch/wallet 匹配可能没命中）。
// v4：插件先断 shark/mquic/QUIC 逼降级 HTTPS 后，npay/market-fin/mgm 只要响应含借钱/额度/钱包等金融词就清空 data；其余接口对象级删除金融模块。
// 不碰支付下单：pay.meituan.com 不在清空名单，含订单/收藏的模块保留。解析不了原样放行。
(function () {
  var url = ($request && $request.url) || "";
  var body = $response.body;
  if (!body) return $done({});
  var json;
  try { json = JSON.parse(body); } catch (e) { return $done({}); }

  var PROMO = ["美团借钱","借钱","可用额度","随借随还","我的账单","信用支付","美团月付","月付","分期","钱包","生活费","额度","开发票","小美评审团","我的公益","员工出行","发票"];
  var KEEP = ["全部订单","收藏","红包卡券","浏览记录","待评价","客服","设置","待收货","退款"];
  function textOf(v){ try{return JSON.stringify(v)||"";}catch(e){return "";} }
  function has(list,s){ for(var i=0;i<list.length;i++) if(s.indexOf(list[i])!==-1) return true; return false; }

  var whole = textOf(json);
  var isFinHost = /npay\.meituan\.com|market-fin\.meituan\.com|mgm\.meituan\.com/i.test(url);
  if (isFinHost && has(PROMO, whole)) {
    if (json && typeof json === "object") {
      json.data = Array.isArray(json.data) ? [] : {};
      return $done({ body: JSON.stringify(json) });
    }
    return $done({ body: "{}" });
  }
  if (/usercenter\/display/.test(url) && Array.isArray(json.children)) {
    var DROP = ["mine_walletV3","mine_wallet","mine_serviceV3","mine_service","mine_cross_recommend"];
    json.children = json.children.filter(function(c){
      if (c && DROP.indexOf(c.name) !== -1) return false;
      var cs = textOf(c);
      return !(has(PROMO, cs) && !has(KEEP, cs));
    });
    return $done({ body: JSON.stringify(json) });
  }
  if (!has(PROMO, whole)) return $done({});

  function clean(node, depth) {
    if (Array.isArray(node)) {
      var out = [];
      for (var i = 0; i < node.length; i++) {
        var s = textOf(node[i]);
        if (has(PROMO, s) && !has(KEEP, s) && s.length < 12000) continue;
        out.push(clean(node[i], depth + 1));
      }
      return out;
    }
    if (node && typeof node === "object") {
      var keys = Object.keys(node);
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j], v = node[k], sv = textOf(v);
        if (/wallet|borrow|credit|loan|finance|quota|bill|yuefu|fenqi/i.test(k) && !/order|coupon|card/i.test(k)) { delete node[k]; continue; }
        // 对象级：子模块整块是金融推广（小体积、无保留词）直接删
        if (v && typeof v === "object" && depth >= 1 && has(PROMO, sv) && !has(KEEP, sv) && sv.length < 4000) { delete node[k]; continue; }
        node[k] = clean(v, depth + 1);
      }
      return node;
    }
    return node;
  }
  try { $done({ body: JSON.stringify(clean(json, 0)) }); } catch (e) { $done({}); }
})();
