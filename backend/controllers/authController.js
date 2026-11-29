const users = require("../../db/users");

// Register a new user
async function register(req, res, next) {
    try {
        const { name, email, password } = req.body || {};

        // Validate required fields
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Name, email, and password are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Validate email
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(normalizedEmail)) {
            return res.status(400).json({
                message: "Invalid email address"
            });
        }

        // Validate password
        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Password must be at least 8 characters and at most 72 bytes"
            });
        }

        // Check whether the email is already registered
        const existingUser = await users.getUserByEmail(
            normalizedEmail
        );

        if (existingUser) {
            return res.status(409).json({
                message: "Email is already registered"
            });
        }

        // Public registration always creates a reporter
        const user = await users.createUser({
            name: name.trim(),
            email: normalizedEmail,
            password,
            role: "reporter"
        });

        return res.status(201).json({
            message: "Registration successful",
            user
        });

    } catch (err) {
        // PostgreSQL unique constraint violation
        if (err.code === "23505") {
            return res.status(409).json({
                message: "Email is already registered"
            });
        }

        next(err);
    }
}

// Log in an existing user
async function login(req, res, next) {
    try {
        const { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const user = await users.verifyLogin(
            email.trim().toLowerCase(),
            password
        );

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Regenerate the session to prevent session fixation
        req.session.regenerate((err) => {
            if (err) {
                return next(err);
            }

            req.session.userId = user.id;

            req.session.save((err) => {
                if (err) {
                    return next(err);
                }

                return res.status(200).json({
                    message: "Login successful",
                    user
                });
            });
        });

    } catch (err) {
        next(err);
    }
}

// Log out the current user
function logout(req, res, next) {
    req.session.destroy((err) => {
        if (err) {
            return next(err);
        }

        res.clearCookie("incidex.sid", {
            path: "/",
            httpOnly: true,
            sameSite: "lax",
            secure: false
        });

        return res.status(200).json({
            message: "Logout successful"
        });
    });
}

// Retrieve the currently authenticated user
function getCurrentUser(req, res) {
    return res.status(200).json({
        user: req.user
    });
}

module.exports = {
    register,
    login,
    logout,
    getCurrentUser
};
