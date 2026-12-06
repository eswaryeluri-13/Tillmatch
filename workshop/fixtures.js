function sampleShift() {
  const products = [
    {id: 1, sku: 'GRN-001', name: 'Basmati rice', hsn: '1006', price: 640, stock: 18, reserved: 2},
    {id: 2, sku: 'OIL-001', name: 'Sunflower oil', hsn: '1512', price: 190, stock: 22, reserved: 4},
    {id: 3, sku: 'SPC-001', name: 'Chilli powder', hsn: '0904', price: 220, stock: 4, reserved: 3},
    {id: 4, sku: 'DRY-001', name: 'Cow ghee', hsn: '0405', price: 450, stock: 1, reserved: 0},
    {id: 5, sku: 'OIL-002', name: 'Groundnut oil', hsn: '1508', price: 1120, stock: 9, reserved: 1},
    {id: 6, sku: 'BEV-001', name: 'Tea assortment', hsn: '0902', price: 500, stock: 20, reserved: 0}
  ];
  function sale(id, date, lines, coupon, total, state = 'completed') {
    const items = lines.map(([productId, qty]) => {
      const {sku, name, hsn, price} = products.find(p => p.id === productId);
      return {id: productId, sku, name, hsn, price, qty};
    });
    return {id, date, items, coupon, total, customer: 'Sample counter', status: state, paymentMode: 'cash'};
  }
  return {
    products, nextOrderId: 1009, nextSettlementId: 501, auditLog: [], settlements: [],
    customers: [{id: 1, name: 'Demo khata account', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, creditLimit: 5000}],
    orders: [
      sale(1001, '28/12/2021', [[1, 1]], '', 672),
      sale(1002, '05/01/2022', [[1, 1], [2, 2]], 'SAVE10', 963.90),
      sale(1003, '14/01/2022', [[3, 1]], '', 246.40),
      sale(1004, '30/01/2022', [[5, 2]], 'SAVE10', 2194.50),
      sale(1007, '10/03/2022', [[1, 1], [2, 2]], '', 1071, 'pending'),
      sale(1008, '15/03/2022', [[6, 1]], '', 590)
    ]
  };
}
