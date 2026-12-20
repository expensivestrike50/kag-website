/* Payment page: "Choose your payment method" pop-up (Paystack through the backend) and the MoMo note form. */
(function () {
  var dlg = document.querySelector('[data-pay]');
  if (!dlg) return;
  var views = dlg.querySelectorAll('[data-pay-view]');
  function show(name) {
    views.forEach(function (v) { v.hidden = v.getAttribute('data-pay-view') !== name; });
    var first = dlg.querySelector('[data-pay-view="' + name + '"] input, [data-pay-view="' + name + '"] .pay__opt');
    if (first) first.focus();
  }
  var msgEl = dlg.querySelector('[data-pay-msg]');
  function msg(text) { if (msgEl) { msgEl.textContent = text; msgEl.hidden = !text; } }
  function open(e) {
    if (e && e.preventDefault) e.preventDefault();
    show('choose');
    msg(''); 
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
  /* Pay through Paystack: the page supplies the gift details (KACPay.giftDetails), the backend starts the payment. */
  function startPaystack(btn) {
    var gift = window.KACPay.giftDetails ? window.KACPay.giftDetails() : null;
    if (!gift) return close();
    var cta = btn.querySelector('.pay__cta');
    btn.disabled = true;
    if (cta) cta.textContent = 'Connecting…';
    msg('');
    fetch('/api/give/initialize', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(gift) })
      .then(function (res) {
        if ([404, 405, 501].indexOf(res.status) > -1) return { error: 'Paystack checkout is being set up. Please give with MoMo for now.' };
        return res.json().catch(function () { return {}; });
      })
      .catch(function () { return { error: 'No connection. Please check your internet and try again.' }; })
      .then(function (data) {
        if (data && data.authorization_url) { window.location.href = data.authorization_url; return; }
        btn.disabled = false;
        if (cta) cta.textContent = 'Continue';
        msg((data && data.error) || 'We couldn’t start the payment. Please try again.');
      });
  }
  dlg.addEventListener('close', function () { document.documentElement.classList.remove('pay-lock'); });
  document.querySelectorAll('[data-pay-open]').forEach(function (b) { b.addEventListener('click', open); });
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg || e.target.closest('[data-pay-close]')) return close();
    var ps = e.target.closest('[data-paystack]');
    if (ps) return startPaystack(ps);
    var go = e.target.closest('[data-pay-go]');
    if (go) show(go.getAttribute('data-pay-go'));
  });
  var form = dlg.querySelector('[data-momo-form]');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new FormData(form);
    var num = (dlg.querySelector('[data-momo-number]') || {}).textContent || '';
    var fields = { name: d.get('name') || '', amount: d.get('amount') ? 'GHS ' + d.get('amount') : '', sent_to: num.trim(), what_it_is_for: d.get('about') || '' };
    var submit = form.querySelector('[type="submit"]');
    var label = submit.textContent;
    submit.disabled = true; submit.textContent = 'Sending…';
    var mailto = function () {
      var body = 'Name: ' + fields.name + '\nAmount: ' + fields.amount + '\nSent by MoMo to: ' + fields.sent_to + '\n\nWhat this gift is for:\n' + fields.what_it_is_for;
      window.location.href = 'mailto:give@kingdombearer.com?subject=' + encodeURIComponent('MoMo gift' + (fields.name ? ' from ' + fields.name : '')) + '&body=' + encodeURIComponent(body);
    };
    var send = window.KACForms ? window.KACForms.send('momo-gift', fields) : Promise.resolve({ ok: true, offline: true });
    send.then(function (r) {
      submit.disabled = false; submit.textContent = label;
      if (r.ok && r.offline) return mailto();
      if (r.ok) { form.reset(); return show('momo-done'); }
      var err = form.querySelector('.form-error') || form.appendChild(Object.assign(document.createElement('p'), { className: 'form-error' }));
      err.textContent = r.error; err.hidden = false;
    });
  });
})();
