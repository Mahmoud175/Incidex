const users = require("../../db/users");

async function listAnalysts(req, res, next) {
    try {
        const analysts = await users.listUsers("analyst");

        const admins = await users.listUsers("admin");

        const assignableUsers = [...analysts, ...admins]
            .map(user => ({
                id: user.id,
                name: user.name,
                role: user.role
            }))
            .sort((a, b) => a.name.localeCompare(b.name));

        return res.status(200).json({
            users: assignableUsers
        });

    } catch (err) {
        next(err);
    }
}

module.exports = {
    listAnalysts
};
