// 美团「我的」页净化（茶屿π）
// 只删钱包/借钱/额度等金融推广模块，保留订单、收藏、红包卡券等。
// 美团部分接口是私有协议：解析不了 JSON 或没命中关键词时原样放行，不影响正常使用。
(function () {
  var body = $response.body;
  if (!body) return $done({});

  var PROMO = ["美团借钱", "借钱", "可用额度", "随借随还", "我的账单", "信用支付", "美团月付", "月付", "分期", "钱包"];
  var KEEP = ["全部订单", "收藏", "红包卡券", "浏览记录", "待评价", "客服", "设置"];

  var hit = false;
  for (var i = 0; i < PROMO.length; i++) {
    if (body.indexOf(PROMO[i]) !== -1) { hit = true; break; }
  }
  if (!hit) return $done({});

  var json;
  try { json = JSON.parse(body); } catch (e) { return $done({}); }

  function textOf(v) {
    try { return JSON.stringify(v) || ""; } catch (e) { return ""; }
  }
  function hasPromo(s) {
    for (var i = 0; i < PROMO.length; i++) if (s.indexOf(PROMO[i]) !== -1) return true;
    return false;
  }
  function hasKeep(s) {
    for (var i = 0; i < KEEP.length; i++) if (s.indexOf(KEEP[i]) !== -1) return true;
    return false;
  }

  // 递归清理：数组里整块是金融推广的删掉；太大的块（整页）只往里递归，不整删。
  function clean(node) {
    if (Array.isArray(node)) {
      var out = [];
      for (var i = 0; i < node.length; i++) {
        var item = node[i];
        var s = textOf(item);
        if (hasPromo(s) && !hasKeep(s) && s.length < 12000) continue; // 删金融推广块
        out.push(clean(item));
      }
      return out;
    }
    if (node && typeof node === "object") {
      var keys = Object.keys(node);
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        var v = node[k];
        // 键名本身是金融模块的直接删
        if (/wallet|borrow|credit|loan|finance|quota|bill/i.test(k) && !/order|coupon|card/i.test(k)) {
          delete node[k];
          continue;
        }
        node[k] = clean(v);
      }
      return node;
    }
    return node;
  }

  try {
    var cleaned = clean(json);
    $done({ body: JSON.stringify(cleaned) });
  } catch (e) {
    $done({});
  }
})();
