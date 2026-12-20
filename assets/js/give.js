/* Payment page: MoMo gift note pop-up ("Sent a gift? Tell us what it's for").
   KACPay.open({ amount, about }) opens it with those details filled in. */
(function () {
  var dlg = document.querySelector('[data-pay]');
  if (!dlg) return;
  var form = dlg.querySelector('[data-momo-form]');
  var views = dlg.querySelectorAll('[data-pay-view]');
  function show(name) {
    views.forEach(function (v) { v.hidden = v.getAttribute('data-pay-view') !== name; });
  }
  function close() {
    if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  }
  window.KACPay = {
    open: function (fill) {
      if (fill) {
        if (fill.amount) form.elements.amount.value = fill.amount;
        if (fill.about && !form.elements.about.value) form.elements.about.value = fill.about;
      }
      show('momo');
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      dlg.querySelector('.pay__box').focus();
      document.documentElement.classList.add('pay-lock');
    }
  };
  dlg.addEventListener('close', function () { document.documentElement.classList.remove('pay-lock'); });
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg || e.target.closest('[data-pay-close]')) close();
  });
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
