// Show active and voided payments together without including voids in totals.
for (const page of ['nomina','comisiones','proveedores','gastos','credito']) {
  const renderPage = PAGES[page];
  PAGES[page] = function () {
    const html = renderPage();
    if (!can('corteCaja') || !roleHas(page)) return html;
    const period = getReportPeriod();
    const source = page === 'credito'
      ? [...S.cobranzas, ...(S.abonosAnulados || [])]
      : S.egresos.filter(row => grupoEgreso(row) === page);
    const rows = filterPeriod(filterSuc(source), 'fecha', period);
    if (!rows.length) return html;
    const table = page === 'credito' ? 'cobranzas' : 'egresos';
    const body = rows.map(row => {
      const archived = Number(row.anulado) === 1;
      const list = archived && table === 'cobranzas' ? 'abonosAnulados' : table;
      const i = S[list].indexOf(row);
      const action = archived ? 'restaurarPago' : 'anularMovimiento';
      return `<tr><td>${h(row.fecha)}</td><td>${h(row.sucursal)}</td><td>${h(row.concepto || row.cliente)}</td><td>${moneyC(Number(row.monto))}</td><td>${archived ? 'Anulado · '+h(row.motivoAnulacion || '') : 'Activo'}</td><td><button class="secondary" onclick="${action}('${list}',${i})">${archived ? 'Restaurar pago' : 'Anular pago'}</button></td></tr>`;
    }).join('');
    return html + `<div class="card"><h3>Historial de pagos</h3><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Sucursal</th><th>Pago</th><th>Importe</th><th>Estado</th><th>Acción</th></tr></thead><tbody>${body}</tbody></table></div></div>`;
  };
}
window.restaurarPago = function (list,i) {
  const row = S[list][i];
  if (!confirm('¿Restaurar el pago de '+moneyC(Number(row.monto))+' del '+row.fecha+'? Volverá a contar en los reportes.')) return;
  return BT.mutate('payment.restore',{...BT.identity(row),tabla:list==='abonosAnulados'?'cobranzas':'egresos'},{message:'Pago restaurado'});
};
