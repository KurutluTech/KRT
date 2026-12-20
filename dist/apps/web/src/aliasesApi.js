export function createAliasesApi(client, session) {
    return {
        center: (kind) => client.rpc('entity_alias_center', { p_kind: kind }, session),
        add: (kind, alias, entityId) => client.rpc('entity_alias_add', { p_kind: kind, p_alias: alias, p_entity: entityId, p_reason: null }, session),
        decide: (id, action, entityId, reason) => client.rpc('entity_alias_decide', { p_id: id, p_action: action, p_entity: entityId, p_reason: reason }, session),
    };
}
