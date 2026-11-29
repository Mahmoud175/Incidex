const incidents = require("../../db/incidents");
const users = require("../../db/users");

const {
    isValidId
} = require("../middleware/incidentMiddleware");

const EDITABLE_FIELDS = [
    "title",
    "description",
    "category",
    "severity",
    "status",
    "affected_asset",
    "assigned_to"
];

const REQUIRED_FIELDS = [
    "title",
    "description",
    "category",
    "severity"
];

const SORT_OPTIONS = [
    "newest",
    "oldest",
    "severity",
    "updated"
];

// Validate incident input
function validateIncident(data, partial = false) {
    if (!data || typeof data !== "object" ||
        Array.isArray(data)) {
        return "Invalid request body";
    }

    if (!partial) {
        for (const field of REQUIRED_FIELDS) {
            if (!Object.hasOwn(data, field)) {
                return `${field} is required`;
            }
        }
    }

    if (Object.hasOwn(data, "title")) {
        if (
            typeof data.title !== "string" ||
            !data.title.trim() ||
            data.title.trim().length > 150
        ) {
            return "Title must contain 1-150 characters";
        }
    }

    if (Object.hasOwn(data, "description")) {
        if (
            typeof data.description !== "string" ||
            !data.description.trim() ||
            data.description.length > 10000
        ) {
            return "Description must contain 1-10000 characters";
        }
    }

    if (
        Object.hasOwn(data, "category") &&
        !incidents.CATEGORIES.includes(data.category)
    ) {
        return "Invalid incident category";
    }

    if (
        Object.hasOwn(data, "severity") &&
        !incidents.SEVERITIES.includes(data.severity)
    ) {
        return "Invalid incident severity";
    }

    if (
        Object.hasOwn(data, "status") &&
        !incidents.STATUSES.includes(data.status)
    ) {
        return "Invalid incident status";
    }

    if (
        Object.hasOwn(data, "affected_asset") &&
        data.affected_asset !== null &&
        (
            typeof data.affected_asset !== "string" ||
            data.affected_asset.length > 150
        )
    ) {
        return "Affected asset must not exceed 150 characters";
    }

    if (
        Object.hasOwn(data, "assigned_to") &&
        data.assigned_to !== null &&
        !isValidId(data.assigned_to)
    ) {
        return "Invalid assigned user ID";
    }

    return null;
}

// Extract only permitted fields
function sanitizeIncident(data) {
    const result = {};

    for (const field of EDITABLE_FIELDS) {
        if (Object.hasOwn(data, field)) {
            result[field] = data[field];
        }
    }

    for (const field of [
        "title",
        "description",
        "affected_asset"
    ]) {
        if (typeof result[field] === "string") {
            result[field] = result[field].trim();
        }
    }

    if (result.affected_asset === "") {
        result.affected_asset = null;
    }

    if (
        result.assigned_to !== undefined &&
        result.assigned_to !== null
    ) {
        result.assigned_to = Number(result.assigned_to);
    }

    return result;
}

// Validate that an assigned user is an analyst or admin
async function validateAssignee(id) {
    if (id === null || id === undefined) {
        return true;
    }

    const user = await users.getUserById(id);

    return Boolean(
        user &&
        ["analyst", "admin"].includes(user.role)
    );
}

// GET /api/incidents
async function listIncidents(req, res, next) {
    try {
        const filters = {};

        const allowedFilters = [
            "status",
            "severity",
            "category",
            "search",
            "sort",
            "limit",
            "offset",
            "assignedTo",
            "reportedBy",
            "from",
            "to"
        ];

        for (const key of allowedFilters) {
            if (req.query[key] !== undefined) {
                if (typeof req.query[key] !== "string") {
                    return res.status(400).json({
                        message: `Invalid ${key} filter`
                    });
                }

                filters[key] = req.query[key];
            }
        }

        if (
            filters.status !== undefined &&
            !incidents.STATUSES.includes(filters.status)
        ) {
            return res.status(400).json({
                message: "Invalid status filter"
            });
        }

        if (
            filters.severity !== undefined &&
            !incidents.SEVERITIES.includes(filters.severity)
        ) {
            return res.status(400).json({
                message: "Invalid severity filter"
            });
        }

        if (
            filters.category !== undefined &&
            !incidents.CATEGORIES.includes(filters.category)
        ) {
            return res.status(400).json({
                message: "Invalid category filter"
            });
        }

        if (
            filters.sort !== undefined &&
            !SORT_OPTIONS.includes(filters.sort)
        ) {
            return res.status(400).json({
                message: "Invalid sort option"
            });
        }

        for (const key of ["assignedTo", "reportedBy"]) {
            if (
                filters[key] !== undefined &&
                !isValidId(filters[key])
            ) {
                return res.status(400).json({
                    message: `Invalid ${key} filter`
                });
            }
        }

        for (const key of ["limit", "offset"]) {
            if (filters[key] !== undefined) {
                const value = Number(filters[key]);

                if (
                    !/^\d+$/.test(filters[key]) ||
                    !Number.isSafeInteger(value) ||
                    value > 2147483647 ||
                    (key === "limit" &&
                        (value < 1 || value > 100))
                ) {
                    return res.status(400).json({
                        message: `Invalid ${key}`
                    });
                }
            }
        }

        for (const key of ["from", "to"]) {
            if (
                filters[key] !== undefined &&
                !Number.isFinite(Date.parse(filters[key]))
            ) {
                return res.status(400).json({
                    message: `Invalid ${key} date`
                });
            }
        }

        if (
            filters.search !== undefined &&
            filters.search.length > 200
        ) {
            return res.status(400).json({
                message: "Search must not exceed 200 characters"
            });
        }

        // Reporters can only retrieve their own incidents
        if (req.user.role === "reporter") {
            filters.reportedBy = req.user.id;
        }

        const result = await incidents.getIncidents(filters);

        return res.status(200).json(result);

    } catch (err) {
        next(err);
    }
}

// GET /api/incidents/:id
function getIncident(req, res) {
    return res.status(200).json({
        incident: req.incident
    });
}

// POST /api/incidents
async function createIncident(req, res, next) {
    try {
        const error = validateIncident(req.body);

        if (error) {
            return res.status(400).json({
                message: error
            });
        }

        const data = sanitizeIncident(req.body);

        // All newly created incidents start as open
        delete data.status;

        // Reporters cannot assign incidents
        if (
            req.user.role === "reporter" &&
            data.assigned_to !== undefined &&
            data.assigned_to !== null
        ) {
            return res.status(403).json({
                message: "Reporters cannot assign incidents"
            });
        }

        if (!(await validateAssignee(data.assigned_to))) {
            return res.status(400).json({
                message: "Assigned user must be an analyst or admin"
            });
        }

        const incident = await incidents.createIncident(
            data,
            req.user.id
        );

        return res.status(201).json({
            message: "Incident created successfully",
            incident
        });

    } catch (err) {
        next(err);
    }
}

// PATCH or PUT /api/incidents/:id
async function updateIncident(req, res, next) {
    try {
        const error = validateIncident(req.body, true);

        if (error) {
            return res.status(400).json({
                message: error
            });
        }

        const changes = sanitizeIncident(req.body);

        if (Object.keys(changes).length === 0) {
            return res.status(400).json({
                message: "No valid fields provided"
            });
        }

        if (
            req.user.role === "reporter" &&
            Object.hasOwn(changes, "assigned_to")
        ) {
            return res.status(403).json({
                message: "Reporters cannot assign incidents"
            });
        }

        if (!(await validateAssignee(changes.assigned_to))) {
            return res.status(400).json({
                message: "Assigned user must be an analyst or admin"
            });
        }

        const incident = await incidents.updateIncident(
            req.incident.id,
            changes,
            req.user.id
        );

        if (!incident) {
            return res.status(404).json({
                message: "Incident not found"
            });
        }

        return res.status(200).json({
            message: "Incident updated successfully",
            incident
        });

    } catch (err) {
        next(err);
    }
}

// DELETE /api/incidents/:id
async function deleteIncident(req, res, next) {
    try {
        const deleted = await incidents.deleteIncident(
            req.incident.id
        );

        if (!deleted) {
            return res.status(404).json({
                message: "Incident not found"
            });
        }

        return res.status(200).json({
            message: "Incident deleted successfully"
        });

    } catch (err) {
        next(err);
    }
}

// GET /api/incidents/:id/comments
async function getComments(req, res, next) {
    try {
        const comments = await incidents.getComments(
            req.incident.id
        );

        return res.status(200).json({ comments });

    } catch (err) {
        next(err);
    }
}

// POST /api/incidents/:id/comments
async function addComment(req, res, next) {
    try {
        const { comment } = req.body || {};

        if (
            typeof comment !== "string" ||
            !comment.trim() ||
            comment.length > 5000
        ) {
            return res.status(400).json({
                message: "Comment must contain 1-5000 characters"
            });
        }

        const createdComment = await incidents.addComment(
            req.incident.id,
            req.user.id,
            comment.trim()
        );

        return res.status(201).json({
            message: "Comment added successfully",
            comment: createdComment
        });

    } catch (err) {
        next(err);
    }
}

// GET /api/incidents/:id/history
async function getHistory(req, res, next) {
    try {
        const history = await incidents.getHistory(
            req.incident.id
        );

        return res.status(200).json({ history });

    } catch (err) {
        next(err);
    }
}

module.exports = {
    listIncidents,
    getIncident,
    createIncident,
    updateIncident,
    deleteIncident,
    getComments,
    addComment,
    getHistory
};
