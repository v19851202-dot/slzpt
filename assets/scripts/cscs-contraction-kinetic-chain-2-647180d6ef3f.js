(function () {
  function $(id) { return document.getElementById(id); }
  function prefReduced() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* ---------- 互動 1：收縮型態與力量－速度曲線 ---------- */
  /* v：-1 快速離心，0 等長，+1 快速向心。力量為相對等長的示意值，不是實測。 */
  function forceAt(v) {
    if (v >= 0) {
      var vmax = 1.05;
      var vv = Math.min(v, 0.98);
      return (1 - vv / vmax) / (1 + vv * 0.85);
    }
    var ev = Math.min(Math.abs(v), 1);
    return 1 + 0.55 * (1 - Math.exp(-2.8 * ev));
  }
  function typeOf(v) {
    if (v < -0.08) return 'ecc';
    if (v > 0.08) return 'con';
    return 'iso';
  }
  function typeLabel(t) {
    return t === 'con' ? '向心' : t === 'ecc' ? '離心' : '等長';
  }

  var fvPad = { l: 48, r: 16, t: 16, b: 36 };
  var fvW = 320, fvH = 200;
  var fvPlotW = fvW - fvPad.l - fvPad.r;
  var fvPlotH = fvH - fvPad.t - fvPad.b;
  var fvFmin = 0, fvFmax = 1.7;

  function fvX(v) { return fvPad.l + (v + 1) / 2 * fvPlotW; }
  function fvY(f) { return fvPad.t + (1 - (f - fvFmin) / (fvFmax - fvFmin)) * fvPlotH; }

  function buildFvCurve() {
    var path = $('fv-curve');
    if (!path) return;
    var d = '';
    for (var i = 0; i <= 80; i++) {
      var v = -1 + i / 80 * 2;
      var x = fvX(v), y = fvY(forceAt(v));
      d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    path.setAttribute('d', d);
    var z = $('fv-zero');
    if (z) {
      z.setAttribute('x1', fvX(0).toFixed(1));
      z.setAttribute('x2', fvX(0).toFixed(1));
    }
  }

  var armPhase = 0;
  var armPrev = 0;
  var armRaf = 0;

  function setTypeButtons(t) {
    var btns = document.querySelectorAll('[data-fv-type]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-fv-type') === t ? 'true' : 'false');
    }
  }

  function sliderToV(s) {
    return (Number(s) - 100) / 100;
  }
  function vToSlider(v) {
    return Math.round((v + 1) * 100);
  }

  function armAngleFor(t, phase) {
    var low = 25, high = 115;
    if (t === 'iso') return 90;
    if (t === 'con') return low + (high - low) * phase;
    return high - (high - low) * phase;
  }

  function drawArm(deg, lengthK) {
    var ex = 86, ey = 58;
    var ua = 62;
    var fa = 70;
    var rad = deg * Math.PI / 180;
    /* 上臂略向右下固定，前臂依肘屈曲角度旋轉（0 接近伸直下垂，90 前臂水平） */
    var ux = ex, uy = ey;
    var shx = ex - 8, shy = ey - ua;
    $('fv-upper').setAttribute('x1', shx);
    $('fv-upper').setAttribute('y1', shy);
    $('fv-upper').setAttribute('x2', ux);
    $('fv-upper').setAttribute('y2', uy);
    var hx = ux + fa * Math.sin(rad);
    var hy = uy + fa * Math.cos(rad);
    $('fv-fore').setAttribute('x1', ux);
    $('fv-fore').setAttribute('y1', uy);
    $('fv-fore').setAttribute('x2', hx);
    $('fv-fore').setAttribute('y2', hy);
    $('fv-hand').setAttribute('cx', hx);
    $('fv-hand').setAttribute('cy', hy);
    var db = $('fv-db');
    if (db) db.setAttribute('transform', 'translate(' + hx.toFixed(1) + ',' + hy.toFixed(1) + ')');

    /* 肌腹：附著在上臂，長度隨收縮改變 */
    var mx1 = shx + 6, my1 = shy + 14;
    var mx2 = ux - 4, my2 = uy - 4;
    var midX = (mx1 + mx2) / 2;
    var midY = (my1 + my2) / 2;
    var thick = 10 + (1.15 - lengthK) * 16;
    var dx = mx2 - mx1, dy = my2 - my1;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len * thick, ny = dx / len * thick;
    var belly = $('fv-belly');
    if (belly) {
      var p =
        'M' + mx1 + ',' + my1 +
        ' C' + (midX + nx).toFixed(1) + ',' + (midY + ny).toFixed(1) + ' ' +
        (midX + nx).toFixed(1) + ',' + (midY + ny).toFixed(1) + ' ' +
        mx2 + ',' + my2 +
        ' C' + (midX - nx).toFixed(1) + ',' + (midY - ny).toFixed(1) + ' ' +
        (midX - nx).toFixed(1) + ',' + (midY - ny).toFixed(1) + ' ' +
        mx1 + ',' + my1 + ' Z';
      belly.setAttribute('d', p);
    }
  }

  function lengthKFor(t, phase) {
    if (t === 'iso') return 0.88;
    if (t === 'con') return 1.08 - 0.36 * phase;
    return 0.72 + 0.36 * phase;
  }

  function updateFv(fromSlider) {
    var sl = $('fv-speed');
    if (!sl) return;
    var v = sliderToV(sl.value);
    var t = typeOf(v);
    setTypeButtons(t);
    var f = forceAt(v);
    $('fv-dot').setAttribute('cx', fvX(v).toFixed(1));
    $('fv-dot').setAttribute('cy', fvY(f).toFixed(1));
    $('fv-speed-o').textContent = t === 'iso' ? '0（等長）' : (Math.abs(v) * 100).toFixed(0) + '% 最大示意速度';
    $('fv-type-stat').textContent = typeLabel(t);
    $('fv-force-stat').textContent = (f * 100).toFixed(0) + '%';
    var dir = t === 'con' ? '縮短，速度愈快力量愈小' : t === 'ecc' ? '被拉長，能承受的力量較大' : '長度幾乎不變';
    $('fv-note').textContent = '目前是' + typeLabel(t) + '收縮：肌肉' + dir + '。相對力量約為等長的 ' + (f * 100).toFixed(0) + '%。這條曲線是教學示意，不是某一條肌肉的實測數據。';
    var title = $('fv-svg-t');
    if (title) {
      title.textContent = '力量－速度示意曲線，目前為' + typeLabel(t) + '，相對力量約 ' + (f * 100).toFixed(0) + '%';
    }
    if (fromSlider) {
      /* 切換型態時把動作相位接到當下比較自然的位置 */
      if (t !== typeOf(sliderToV(armPrev))) armPhase = t === 'ecc' ? 0.15 : 0.05;
      armPrev = sl.value;
    }
    if (prefReduced()) {
      drawArm(armAngleFor(t, t === 'iso' ? 0 : 0.55), lengthKFor(t, t === 'iso' ? 0 : 0.55));
    }
  }

  function tickArm(ts) {
    var sl = $('fv-speed');
    if (!sl) return;
    var v = sliderToV(sl.value);
    var t = typeOf(v);
    if (prefReduced() || t === 'iso') {
      drawArm(armAngleFor(t, 0), lengthKFor(t, 0));
      armRaf = requestAnimationFrame(tickArm);
      return;
    }
    if (!tickArm.t0) tickArm.t0 = ts;
    var speed = 0.35 + Math.abs(v) * 1.15;
    armPhase += ((ts - tickArm.t0) / 1000) * speed;
    tickArm.t0 = ts;
    if (armPhase >= 1) armPhase = armPhase % 1;
    /* 到頂或到底稍停，比較像一次動作 */
    var p = armPhase;
    var hold = 0.12;
    var holdP;
    if (p < hold) holdP = 0;
    else if (p > 1 - hold) holdP = 1;
    else holdP = (p - hold) / (1 - 2 * hold);
    var ease = holdP * holdP * (3 - 2 * holdP);
    drawArm(armAngleFor(t, ease), lengthKFor(t, ease));
    armRaf = requestAnimationFrame(tickArm);
  }

  function jumpType(t) {
    var sl = $('fv-speed');
    if (!sl) return;
    var target = t === 'con' ? 0.45 : t === 'ecc' ? -0.45 : 0;
    sl.value = String(vToSlider(target));
    armPhase = 0.1;
    updateFv(true);
  }

  /* ---------- 互動 2：開放鏈 / 閉鎖鏈 ---------- */
  function shearLevel(mode, flex) {
    /* 只是示意：OKC 愈接近伸直，前方剪力示意愈高；CKC 不套同一把尺。 */
    if (mode === 'okc') {
      if (flex >= 45) return { key: 'low', label: '較低（示意）', note: '膝屈曲約 90° 到 45°，是許多復健建議早期做開放鏈膝伸直時會先用的角度。這是常用限制範圍，不是量出來的安全保證。' };
      if (flex >= 30) return { key: 'mid', label: '中等（示意）', note: '已經離開 90° 到 45° 這個常用範圍，開始往更伸直走。示意上的前方剪力會升高，還不是精確數據。' };
      return { key: 'high', label: '較高（示意）', note: '接近伸直時，開放鏈膝伸直的前方剪力在示意上比較高。早期復健通常會先避開這個區間，仍要配合手術醫囑。' };
    }
    if (flex <= 20) return { key: 'low', label: '模式不同（示意）', note: '站直時負荷較小。閉鎖鏈的關節負荷不能直接拿開放鏈的尺來量，圖上的色帶只是為了對照角度。' };
    if (flex <= 60) return { key: 'low', label: '模式不同（示意）', note: '深蹲時腳固定在地面，髖、膝、踝一起動，常有較多共同收縮。圖上沒有把閉鎖鏈畫成跟開放鏈一樣危險，因為那不是精確數據能這樣比的。' };
    return { key: 'low', label: '模式不同（示意）', note: '蹲得較深時，負荷型態會再變，仍然是示意。前膝痛、腫脹和動作控制，比圖上的色帶更重要。' };
  }

  function drawChain() {
    var modeBtn = document.querySelector('[data-chain][aria-pressed="true"]');
    var mode = modeBtn ? modeBtn.getAttribute('data-chain') : 'okc';
    var sl = $('kc-angle');
    if (!sl) return;
    var flex = Number(sl.value);
    $('kc-angle-o').textContent = flex + '°';
    var inZone = flex >= 45 && flex <= 90;
    $('kc-zone-stat').textContent = inZone ? '在 90°–45° 常用範圍內' : '不在 90°–45° 常用範圍內';
    var distal = $('kc-distal-stat');
    if (mode === 'okc') {
      distal.textContent = '自由移動';
      $('kc-mode-stat').textContent = '開放鏈 · 坐姿膝伸直';
    } else {
      distal.textContent = '固定在地面';
      $('kc-mode-stat').textContent = '閉鎖鏈 · 深蹲';
    }
    var sh = shearLevel(mode, flex);
    $('kc-shear-stat').textContent = sh.label;
    $('kc-note').textContent = sh.note;
    var title = $('kc-svg-t');
    if (title) {
      title.textContent = (mode === 'okc' ? '開放鏈坐姿膝伸直' : '閉鎖鏈深蹲') + '示意，膝屈曲 ' + flex + '°，遠端' + (mode === 'okc' ? '自由移動' : '固定在地面');
    }

    /* 顯示／隱藏兩組圖 */
    var okcG = $('kc-okc'), ckcG = $('kc-ckc');
    if (okcG) okcG.setAttribute('opacity', mode === 'okc' ? '1' : '0');
    if (ckcG) ckcG.setAttribute('opacity', mode === 'ckc' ? '1' : '0');
    if (okcG) okcG.setAttribute('aria-hidden', mode === 'okc' ? 'false' : 'true');
    if (ckcG) ckcG.setAttribute('aria-hidden', mode === 'ckc' ? 'false' : 'true');

    /* 色帶標記：45–90 為常用範圍 */
    var band = $('kc-band-state');
    if (band) band.setAttribute('data-in', inZone ? '1' : '0');

    drawOkcLeg(flex);
    drawCkcLeg(flex);
    updateShearBar(mode, flex, sh.key);
  }

  function polar(cx, cy, angDeg, r) {
    var a = angDeg * Math.PI / 180;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }

  function drawOkcLeg(flex) {
    /* 坐姿：大腿大致水平，小腿繞膝轉動。flex 90 = 小腿垂直向下，flex 0 = 小腿向前伸直。 */
    var hipX = 70, hipY = 78, thigh = 78, shank = 72;
    var kneeX = hipX + thigh, kneeY = hipY;
    var shankAng = flex; /* flex 0：小腿水平伸直；flex 90：小腿垂直向下 */
    var ankle = polar(kneeX, kneeY, shankAng, shank);
    setLine('kc-okc-thigh', hipX, hipY, kneeX, kneeY);
    setLine('kc-okc-shank', kneeX, kneeY, ankle.x, ankle.y);
    setCircle('kc-okc-hip', hipX, hipY);
    setCircle('kc-okc-knee', kneeX, kneeY);
    setCircle('kc-okc-ankle', ankle.x, ankle.y);
    var foot = $('kc-okc-foot');
    if (foot) {
      var f2 = polar(ankle.x, ankle.y, shankAng, 18);
      foot.setAttribute('x1', ankle.x.toFixed(1));
      foot.setAttribute('y1', ankle.y.toFixed(1));
      foot.setAttribute('x2', f2.x.toFixed(1));
      foot.setAttribute('y2', f2.y.toFixed(1));
    }
    /* 遠端標籤跟著腳 */
    var lab = $('kc-okc-distal');
    if (lab) {
      lab.setAttribute('x', (ankle.x + 10).toFixed(1));
      lab.setAttribute('y', (ankle.y + 22).toFixed(1));
    }
  }

  function drawCkcLeg(flex) {
    /* 側視深蹲：腳踝固定，膝前移、髖後下。示意，不是步態分析。 */
    var ankleX = 160, ankleY = 200, shank = 70, thigh = 74;
    var shankLean = Math.min(flex, 110) * 0.28;
    var shankAng = -90 + shankLean; /* 膝向前（圖右） */
    var knee = polar(ankleX, ankleY, shankAng, shank);
    var hipAng = shankAng - flex; /* 站直時大腿繼續向上，屈曲時髖向後 */
    var hip = polar(knee.x, knee.y, hipAng, thigh);
    setLine('kc-ckc-shank', ankleX, ankleY, knee.x, knee.y);
    setLine('kc-ckc-thigh', knee.x, knee.y, hip.x, hip.y);
    setCircle('kc-ckc-ankle', ankleX, ankleY);
    setCircle('kc-ckc-knee', knee.x, knee.y);
    setCircle('kc-ckc-hip', hip.x, hip.y);
    var trunk = $('kc-ckc-trunk');
    if (trunk) {
      var tx = hip.x - 10, ty = hip.y - 46;
      trunk.setAttribute('x1', hip.x.toFixed(1));
      trunk.setAttribute('y1', hip.y.toFixed(1));
      trunk.setAttribute('x2', tx.toFixed(1));
      trunk.setAttribute('y2', ty.toFixed(1));
    }
  }

  function setLine(id, x1, y1, x2, y2) {
    var el = $(id);
    if (!el) return;
    el.setAttribute('x1', x1.toFixed ? x1.toFixed(1) : x1);
    el.setAttribute('y1', y1.toFixed ? y1.toFixed(1) : y1);
    el.setAttribute('x2', x2.toFixed ? x2.toFixed(1) : x2);
    el.setAttribute('y2', y2.toFixed ? y2.toFixed(1) : y2);
  }
  function setCircle(id, x, y) {
    var el = $(id);
    if (!el) return;
    el.setAttribute('cx', x.toFixed ? x.toFixed(1) : x);
    el.setAttribute('cy', y.toFixed ? y.toFixed(1) : y);
  }

  function updateShearBar(mode, flex, key) {
    var fill = $('kc-shear-fill');
    if (!fill) return;
    var w;
    if (mode === 'ckc') w = 22 + Math.min(flex, 100) * 0.15;
    else if (flex >= 45) w = 18 + (90 - Math.min(flex, 90)) * 0.35;
    else if (flex >= 30) w = 34 + (45 - flex) * 1.4;
    else w = 55 + (30 - flex) * 1.3;
    w = Math.max(12, Math.min(100, w));
    fill.setAttribute('width', w.toFixed(1));
    var color = key === 'high' ? '#b91c1c' : key === 'mid' ? '#B45309' : '#15803d';
    if (mode === 'ckc') color = '#63636B';
    fill.setAttribute('fill', color);
  }

  function setChain(mode) {
    var btns = document.querySelectorAll('[data-chain]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-chain') === mode ? 'true' : 'false');
    }
    var sl = $('kc-angle');
    if (sl && mode === 'okc' && Number(sl.value) < 45) {
      /* 切到開放鏈時，若人還停在很伸直的角度，先回到常用範圍，避免一切換就看到「較高」卻沒說明 */
    }
    drawChain();
  }

  /* ---------- 互動 3：時機表篩選 ---------- */
  function applyTableFilter() {
    var typeBtn = document.querySelector('[data-tf-type][aria-pressed="true"]');
    var stageBtn = document.querySelector('[data-tf-stage][aria-pressed="true"]');
    var typ = typeBtn ? typeBtn.getAttribute('data-tf-type') : 'all';
    var stage = stageBtn ? stageBtn.getAttribute('data-tf-stage') : 'all';
    var rows = document.querySelectorAll('#timing-table tbody tr');
    var shown = 0;
    for (var i = 0; i < rows.length; i++) {
      var okType = typ === 'all' || rows[i].getAttribute('data-type') === typ;
      var okStage = stage === 'all' || rows[i].getAttribute('data-stage') === stage;
      var show = okType && okStage;
      rows[i].hidden = !show;
      if (show) shown += 1;
    }
    var out = $('tf-count');
    if (out) out.textContent = '顯示 ' + shown + ' 列，共 ' + rows.length + ' 列。';
  }

  function pressGroup(sel, btn) {
    var all = document.querySelectorAll(sel);
    for (var i = 0; i < all.length; i++) all[i].setAttribute('aria-pressed', all[i] === btn ? 'true' : 'false');
  }

  function init() {
    buildFvCurve();
    var sl = $('fv-speed');
    if (sl) {
      sl.addEventListener('input', function () { updateFv(true); });
      updateFv(true);
    }
    var tbtns = document.querySelectorAll('[data-fv-type]');
    for (var i = 0; i < tbtns.length; i++) {
      tbtns[i].addEventListener('click', function () { jumpType(this.getAttribute('data-fv-type')); });
    }
    if (armRaf) cancelAnimationFrame(armRaf);
    tickArm.t0 = 0;
    armRaf = requestAnimationFrame(tickArm);

    var cbtns = document.querySelectorAll('[data-chain]');
    for (var j = 0; j < cbtns.length; j++) {
      cbtns[j].addEventListener('click', function () { setChain(this.getAttribute('data-chain')); });
    }
    var ka = $('kc-angle');
    if (ka) ka.addEventListener('input', drawChain);
    setChain('okc');

    var typeBtns = document.querySelectorAll('[data-tf-type]');
    for (var k = 0; k < typeBtns.length; k++) {
      typeBtns[k].addEventListener('click', function () {
        pressGroup('[data-tf-type]', this);
        applyTableFilter();
      });
    }
    var stageBtns = document.querySelectorAll('[data-tf-stage]');
    for (var m = 0; m < stageBtns.length; m++) {
      stageBtns[m].addEventListener('click', function () {
        pressGroup('[data-tf-stage]', this);
        applyTableFilter();
      });
    }
    applyTableFilter();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
