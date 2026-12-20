// KMI r59 · Raf yeri ve sayım. Bütün okuma/yazma sunucu fonksiyonlarından geçer; tablolar doğrudan okunmaz.
export function createStockCountApi(client, session) {
    const rpc = (f, a = {}) => client.rpc(f, a, session);
    return {
        overview: () => rpc('stock_place_overview'),
        savePlace: (code, name, active = true) => rpc('stock_place_save', { p_code: code, p_name: name || null, p_active: active }),
        place: (lot, code) => rpc('stock_lot_place_set', { p_lot: lot, p_code: code }),
        open: (place) => rpc('stock_count_open', { p_place: place || null }),
        enter: (line, counted, note) => rpc('stock_count_enter', { p_line: line, p_counted: counted, p_note: note || null }),
        submit: (count) => rpc('stock_count_submit', { p_count: count }),
        decide: (line, approve, reason) => rpc('stock_count_decide', { p_line: line, p_approve: approve, p_reason: reason }),
        cancel: (count, reason) => rpc('stock_count_cancel', { p_count: count, p_reason: reason }),
    };
}
