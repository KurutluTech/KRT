// KMI r58 · Tedarikçi teklifleri. Bütün okuma/yazma sunucu fonksiyonlarından geçer; tablolar doğrudan okunmaz.
export function createSupplierRfqApi(client, session) {
    const rpc = (f, a = {}) => client.rpc(f, a, session);
    return {
        overview: () => rpc('supplier_rfq_overview'),
        create: (requests, suppliers, replyBy, note) => rpc('supplier_rfq_create', { p_requests: requests, p_suppliers: suppliers, p_reply_by: replyBy || null, p_note: note || null }),
        invite: (rfq, supplier) => rpc('supplier_rfq_invite', { p_rfq: rfq, p_supplier: supplier }),
        markSent: (rfq, supplier) => rpc('supplier_rfq_mark_sent', { p_rfq: rfq, p_supplier: supplier }),
        recordQuote: (o) => rpc('supplier_quote_record', { p_rfq: o.rfq, p_supplier: o.supplier, p_currency: o.currency, p_lines: o.lines.map((l) => ({ request_id: l.requestId, unit_price: l.unitPrice, lead_days: l.leadDays })), p_valid_until: o.validUntil || null, p_ref: o.ref || null, p_note: o.note || null, p_client_request_id: o.clientId }),
        award: (rfq, quote, requests, reason) => rpc('supplier_rfq_award', { p_rfq: rfq, p_quote: quote, p_requests: requests, p_reason: reason || null }),
        cancel: (rfq, reason) => rpc('supplier_rfq_cancel', { p_rfq: rfq, p_reason: reason }),
    };
}
