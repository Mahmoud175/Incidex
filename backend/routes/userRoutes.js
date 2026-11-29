const express = require("express");

const {
    listAnalysts
} = require("../controllers/userController");

const {
    requireAuth,
    requireRole
} = require("../middleware/authMiddleware");

const router = express.Router();

router.get(
    "/analysts",
    requireAuth,
    requireRole("admin", "analyst"),
    listAnalysts
);

module.exports = router;
