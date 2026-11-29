const users = require("../../db/users");

// Require an authenticated user
async function requireAuth(req, res, next) {
    try {
        if (!req.session || !req.session.userId) {
            return res.status(401).json({
                message: "Authentication required"
            });
        }

        const user = await users.getUserById(
            req.session.userId
        );

        if (!user) {
            return res.status(401).json({
                message: "Invalid session"
            });
        }

        req.user = user;

        next();

    } catch (err) {
        next(err);
    }
}

// Require specific user roles
function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                message: "Authentication required"
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Insufficient permissions"
            });
        }

        next();
    };
}

module.exports = {
    requireAuth,
    requireRole
};
