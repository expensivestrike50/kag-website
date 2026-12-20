/* Give page: "Give Online" pop-up with Paystack and direct MoMo options. */
(function () {
  var dlg = document.querySelector('[data-pay]');
  if (!dlg) return;
  var views = dlg.querySelectorAll('[data-pay-view]');
  function show(name) {
    views.forEach(function (v) { v.hidden = v.getAttribute('data-pay-view') !== name; });
    var first = dlg.querySelector('[data-pay-view="' + name + '"] input, [data-pay-view="' + name + '"] .pay__opt');
    if (first) first.focus();
  }
  function open(e) {
    if (e && e.preventDefault) e.preventDefault();
    show('choose');
    var soon = dlg.querySelector('[data-paystack-soon]');
    if (soon) soon.hidden = true;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    dlg.querySelector('.pay__box').focus();
    document.documentElement.classList.add('pay-lock');
  }
  function close() {
    if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  }
  /* Open from other scripts, optionally filling the MoMo form: KACPay.open({ amount, about }) */
  window.KACPay = {
    open: function (fill) {
      var f = dlg.querySelector('[data-momo-form]');
      if (fill && f) {
        if (fill.amount) f.elements.amount.value = fill.amount;
        if (fill.about && !f.elements.about.value) f.elements.about.value = fill.about;
      }
      open();
      if (fill && fill.view) show(fill.view);
    }
  };
  dlg.addEventListener('close', function () { document.documentElement.classList.remove('pay-lock'); });
  document.querySelectorAll('[data-pay-open]').forEach(function (b) { b.addEventListener('click', open); });
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg || e.target.closest('[data-pay-close]')) return close();
    var ps = e.target.closest('[data-paystack-link]');
    if (ps && ps.getAttribute('href').charAt(0) === '#') {
      e.preventDefault();
      var soon = dlg.querySelector('[data-paystack-soon]');
      if (soon) soon.hidden = false;
      return;
    }
    var go = e.target.closest('[data-pay-go]');
    if (go) show(go.getAttribute('data-pay-go'));
  });
  var form = dlg.querySelector('[data-momo-form]');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new FormData(form);
    var num = (dlg.querySelector('[data-momo-number]') || {}).textContent || '';
    var body = 'Name: ' + (d.get('name') || '') + '\nAmount: GHS ' + (d.get('amount') || '') +
      '\nSent by MoMo to: ' + num.trim() + '\n\nWhat this gift is for:\n' + (d.get('about') || '');
    window.location.href = 'mailto:give@kingdombearer.com?subject=' + encodeURIComponent('MoMo gift' + (d.get('name') ? ' from ' + d.get('name') : '')) + '&body=' + encodeURIComponent(body);
  });
})();
