const express = require("express");

const controller = require(
    "../controllers/incidentController"
);

const {
    requireAuth
} = require("../middleware/authMiddleware");

const {
    requireIncidentAccess,
    requireDeletePermission
} = require("../middleware/incidentMiddleware");

const router = express.Router();

// All incident endpoints require authentication
router.use(requireAuth);

// List and create incidents
router.get("/", controller.listIncidents);
router.post("/", controller.createIncident);

// Retrieve a specific incident
router.get(
    "/:id",
    requireIncidentAccess,
    controller.getIncident
);

// Update an incident
router.patch(
    "/:id",
    requireIncidentAccess,
    controller.updateIncident
);

router.put(
    "/:id",
    requireIncidentAccess,
    controller.updateIncident
);

// Delete an incident
router.delete(
    "/:id",
    requireIncidentAccess,
    requireDeletePermission,
    controller.deleteIncident
);

// Incident comments
router.get(
    "/:id/comments",
    requireIncidentAccess,
    controller.getComments
);

router.post(
    "/:id/comments",
    requireIncidentAccess,
    controller.addComment
);

// Incident history
router.get(
    "/:id/history",
    requireIncidentAccess,
    controller.getHistory
);

module.exports = router;
