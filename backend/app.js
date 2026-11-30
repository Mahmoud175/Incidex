require("dotenv").config();

const path = require("path");
const express = require("express");
const session = require("express-session");

const authRoutes = require("./routes/authRoutes");
const incidentRoutes = require("./routes/incidentRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const userRoutes = require("./routes/userRoutes");

const app = express();

// Disable unnecessary server information
app.disable("x-powered-by");

// Request parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Validate environment variables
if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET is missing from .env");
}

// Session configuration
app.use(session({
    name: "incidex.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "success",
        message: "Incidex API is running"
    });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/incidents", incidentRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/users", userRoutes);

// Frontend: serve the pages, styles, and scripts from /frontend,
// so the whole app runs on one origin at http://localhost:PORT
const FRONTEND_DIR = path.join(__dirname, "..", "frontend");

app.use((req, res, next) => {
    // The dev server script is a development tool, not part of the site
    if (req.path === "/dev-server.js") {
        return res.status(404).json({ message: "Endpoint not found" });
    }
    next();
});

app.use(express.static(FRONTEND_DIR));

// Handle unknown endpoints
app.use((req, res) => {
    res.status(404).json({
        message: "Endpoint not found"
    });
});

// Global error handler
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    console.error(err.message);

    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            message: "Invalid JSON request"
        });
    }

    if (err.type === "entity.too.large") {
        return res.status(413).json({
            message: "Request body is too large"
        });
    }

    // PostgreSQL validation errors
    const validationErrors = [
        "23502",
        "23503",
        "23514",
        "22001",
        "22007",
        "22008",
        "22P02",
        "22003"
    ];

    if (validationErrors.includes(err.code)) {
        return res.status(400).json({
            message: "Invalid data provided"
        });
    }

    if (err.code === "23505") {
        return res.status(409).json({
            message: "Record already exists"
        });
    }

    return res.status(500).json({
        message: "Internal server error"
    });
});

module.exports = app;
