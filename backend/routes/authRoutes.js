const express = require("express");

const {
    register,
    login,
    logout,
    getCurrentUser
} = require("../controllers/authController");

const {
    requireAuth
} = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.post("/register", register);
router.post("/login", login);

// Protected routes
router.post("/logout", requireAuth, logout);
router.get("/me", requireAuth, getCurrentUser);

module.exports = router;
