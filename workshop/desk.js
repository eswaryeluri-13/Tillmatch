const byId = id => document.getElementById(id);
const money = value => new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR'}).format(value);
database = sampleShift();
let dateRange = {};
const cancellable = [1007];
function message(id, text, error = false) {
  const element = byId(id);
  element.textContent = text;
  element.toggleAttribute('data-error', error);
}
function populate(select, options, selected) {
  select.replaceChildren(...options.map(([id, name]) => new Option(name, id)));
  select.value = String(selected);
}
function table(id, rows) {
  byId(id).replaceChildren(...rows.map(fields => {
    const row = document.createElement('tr');
    for (const value of fields) row.insertCell().textContent = value;
    return row;
  }));
}
function selectedInvoice() {
  return runRoute('GET /orders/:id', {params: {id: byId('invoice-order').value}});
}
function renderInvoice() {
  const selected = byId('invoice-order').value || '1002';
  populate(byId('invoice-order'), runRoute('GET /orders').map(o => [o.id, '#' + o.id + ' · ' + o.date]), selected);
  const order = selectedInvoice();
  const figures = invoice.computeInvoiceFigures(order);
  byId('billed').textContent = money(order.total);
  byId('invoice-total').textContent = money(figures.total);
  byId('difference').textContent = money(figures.total - order.total);
  table('invoice-lines', figures.rows.map(row => [row.name, row.qty, row.gstPercent + '%', money(row.lineTax)]));
  message('tax-note', 'Subtotal ' + money(figures.subtotal) + ' · Discount ' + money(figures.discount) +
    (order.coupon ? ' (' + order.coupon + ')' : '') + ' · Total GST ' + money(figures.tax));
}
function renderAccount() {
  const {customers} = runRoute('GET /customers');
  byId('balance').textContent = money(customers[0].balance);
  const orders = runRoute('GET /orders', {query: dateRange});
  table('history', orders.map(o => ['#' + o.id, o.date, money(o.total)]));
  message('filter-status', orders.length ? orders.length + ' orders · newest first' : 'No orders in this date range.');
}
function renderStock() {
  const item = inventory.find(database.products, byId('sku').value);
  byId('physical').textContent = item.stock;
  byId('reserved').textContent = item.reserved;
  byId('sellable').textContent = inventory.getSellableStock(item);
  const selected = byId('cancel-order').value || cancellable[0];
  populate(byId('cancel-order'), cancellable.map(id => {
    const order = runRoute('GET /orders/:id', {params: {id}});
    return [id, '#' + id + ' · ' + order.status];
  }), selected);
}
function showDesk() {
  const target = location.hash.slice(1);
  const view = ['invoice', 'khata', 'stock'].includes(target) ? target : 'invoice';
  for (const section of document.querySelectorAll('main section')) section.hidden = section.dataset.view !== view;
  for (const link of document.querySelectorAll('[data-link]')) {
    if (link.dataset.link === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  ({invoice: renderInvoice, khata: renderAccount, stock: renderStock})[view]();
  document.title = byId(view + '-title').textContent + ' · ShopLedger';
  window.scrollTo(0, 0);
}
byId('invoice-order').onchange = renderInvoice;
byId('print').onclick = () => {
  const html = invoice.render(selectedInvoice());
  const url = URL.createObjectURL(new Blob([html], {type: 'text/html;charset=utf-8'}));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
byId('filter').onsubmit = event => {
  event.preventDefault();
  const from = byId('from').value;
  const to = byId('to').value;
  if (from && to && from > to) return message('filter-status', 'Choose an end date on or after the start date.', true);
  dateRange = {from, to};
  renderAccount();
};
byId('clear').onclick = () => {
  byId('filter').reset();
  dateRange = {};
  renderAccount();
};
byId('payment').onsubmit = event => {
  event.preventDefault();
  try {
    const {settlement} = runRoute('POST /customers/:id/settle', {
      params: {id: 1}, body: {amount: byId('amount').value, mode: 'upi'}
    });
    renderAccount();
    message('receipt', 'Receipt #' + settlement.id + ' · ' + money(settlement.amount) + ' received via UPI.');
    byId('amount').value = '';
  } catch (error) { message('receipt', error.message, true); }
};
byId('sku').onchange = () => { renderStock(); message('stock-status', ''); };
byId('sale').onsubmit = event => {
  event.preventDefault();
  try {
    const items = [{id: Number(byId('sku').value), qty: Number(byId('quantity').value)}];
    const body = {items, status: 'pending', paymentMode: byId('checkout').value};
    if (body.paymentMode === 'khata') {
      items.push({id: 1, qty: 1});
      body.customerId = 1;
      body.coupon = 'SAVE10';
    }
    const order = runRoute('POST /orders', {body});
    cancellable.unshift(order.id);
    renderStock();
    byId('cancel-order').value = String(order.id);
    message('stock-status', 'Order #' + order.id + ' placed for ' + money(order.total) + '.');
    message('cancel-status', '');
  } catch (error) { message('stock-status', error.message, true); }
};
byId('cancel').onclick = () => {
  try {
    const order = runRoute('POST /orders/:id/cancel', {params: {id: byId('cancel-order').value}});
    renderStock();
    message('stock-status', '');
    message('cancel-status', 'Order #' + order.id + ' cancelled. Stock returned for ' +
      order.items.map(item => item.qty + ' × ' + item.name).join(', ') + '.');
  } catch (error) { message('cancel-status', error.message, true); }
};
document.querySelector('.skip').onclick = event => { event.preventDefault(); byId('desk').focus(); };
window.addEventListener('hashchange', showDesk);
showDesk();
