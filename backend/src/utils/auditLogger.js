const MAX_AUDIT_ENTRIES = 1000;
const auditTrail = [];

export function recordAudit({
    actorId = null,
    actorName = "System",
    actorRole = "SYSTEM",
    action,
    entityType,
    entityId = null,
    details = null,
}) {
    const entry = {
        log_id: auditTrail.length + 1,
        actor_id: actorId,
        actor: actorName,
        actor_role: actorRole,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details,
        at: new Date().toISOString(),
    };
    auditTrail.unshift(entry);
    if (auditTrail.length > MAX_AUDIT_ENTRIES) {
        auditTrail.pop();
    }
    return entry;
}

export function getRecordedAuditLogs({ action, entity_type, search } = {}) {
    return auditTrail.filter((item) => {
        if (action && item.action !== action) return false;
        if (entity_type && item.entity_type !== entity_type) return false;
        if (search) {
            const q = search.toLowerCase();
            const hay = `${item.actor} ${item.action} ${item.entity_type} ${item.entity_id ?? ""} ${JSON.stringify(item.details || "")}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });
}
