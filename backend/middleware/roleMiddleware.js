'use strict';

const db = require("../config/db");

// middleware/allowRoles.js

exports.allowRoles = (...allowedRoles) => {
    return (req, res, next) => {

        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied. Insufficient permissions."
            });
        }
        next();
    };
};


// middleware/isCourseOwner.js


exports.isCourseOwner = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const courseId = req.params.id;

        const result = await db.query(
            `SELECT instructor_id FROM lms.courses WHERE id = $1`,
            [courseId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Course not found" });
        }

        const course = result.rows[0];

        if (
            req.user.role !== "admin" &&
            course.instructor_id !== req.user.id
        ) {
            return res.status(403).json({
                message: "Not allowed to modify this course"
            });
        }

        next();

    } catch (err) {
        console.error("Ownership check error:", err);
        return res.status(500).json({ message: "Internal server error" });
    }
};