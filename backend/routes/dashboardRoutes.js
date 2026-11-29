const express = require("express");

const {
    getStats
} = require("../controllers/dashboardController");

const {
    requireAuth
} = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/stats", requireAuth, getStats);

module.exports = router;
