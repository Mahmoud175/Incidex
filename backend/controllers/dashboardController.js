const incidents = require("../../db/incidents");

async function getStats(req, res, next) {
    try {
        const reportedBy =
            req.user.role === "reporter"
                ? req.user.id
                : null;

        const stats = await incidents.getDashboardStats(
            reportedBy
        );

        return res.status(200).json(stats);

    } catch (err) {
        next(err);
    }
}

module.exports = {
    getStats
};
