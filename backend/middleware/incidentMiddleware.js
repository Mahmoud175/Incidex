const incidents = require("../../db/incidents");

// Validate PostgreSQL integer IDs
function isValidId(value) {
    return /^\d+$/.test(String(value)) &&
        Number.isSafeInteger(Number(value)) &&
        Number(value) > 0 &&
        Number(value) <= 2147483647;
}

// Retrieve an incident and check access permissions
async function requireIncidentAccess(req, res, next) {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid incident ID"
            });
        }

        const incident = await incidents.getIncidentById(
            Number(id)
        );

        if (!incident) {
            return res.status(404).json({
                message: "Incident not found"
            });
        }

        const isOwner =
            incident.reported_by === req.user.id;

        const hasFullAccess =
            ["admin", "analyst"].includes(req.user.role);

        if (!isOwner && !hasFullAccess) {
            return res.status(404).json({
                message: "Incident not found"
            });
        }

        req.incident = incident;

        next();

    } catch (err) {
        next(err);
    }
}

// Restrict incident deletion
function requireDeletePermission(req, res, next) {
    const isAdmin = req.user.role === "admin";

    const isReporterOwner =
        req.user.role === "reporter" &&
        req.incident.reported_by === req.user.id;

    if (!isAdmin && !isReporterOwner) {
        return res.status(403).json({
            message: "You do not have permission to delete this incident"
        });
    }

    next();
}

module.exports = {
    isValidId,
    requireIncidentAccess,
    requireDeletePermission
};
