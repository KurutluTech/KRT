// KMI r72 · Müşteri sevkiyat ve etiket bilgileri, sevkiyatın sevk adresi (m_r72_01).
export function createCustomerLogisticsApi(client, session) {
    const rpc = (f, a) => client.rpc(f, a, session);
    return {
        get: (customer) => rpc('customer_logistics_get', { p_customer: customer }),
        save: (customer, d, expected) => rpc('customer_logistics_set', { p_customer: customer, p_expected: expected ?? null, p_data: { country_code: d.countryCode || null, our_supplier_no: d.ourSupplierNo || null, label_language: d.labelLanguage, label_required: d.labelRequired, note: d.note || null } }),
        saveAddress: (customer, id, d, expected) => rpc('customer_address_save', { p_customer: customer, p_id: id ?? null, p_expected: expected ?? null, p_data: { title: d.title, recipient: d.recipient, line1: d.line1, line2: d.line2, postal_code: d.postalCode, city: d.city, country_code: d.countryCode, unloading_point: d.unloadingPoint, is_default: d.isDefault, note: d.note } }),
        setAddressActive: (id, active, reason) => rpc('customer_address_active', { p_id: id, p_active: active, p_reason: reason }),
        shipTo: (ship) => rpc('shipment_ship_to', { p_ship: ship }),
        setShipTo: (ship, address, reason) => rpc('shipment_ship_to_set', { p_ship: ship, p_address: address ?? null, p_reason: reason ?? null }),
    };
}
