'use strict';

const db = require("../config/db");

exports.isUserEnrolled = async (userId, courseId) => {
    const result = await db.query(
        `
        SELECT * FROM lms.enrollments
        WHERE user_id = $1 AND course_id = $2
        `,
        [userId,courseId]
    );

    return result.rows[0];
}

exports.getUserEnrolledCourses = async (userId) => {
    try{
        const result = await db.query(
            `
            SELECT
                c.id,
                c.title,
                c.description,
                e.enrolled_at,

                COALESCE(t.total_lessons, 0) AS total_lessons,
                COALESCE(p.completed_lessons, 0) AS completed_lessons

            FROM lms.enrollments e

            JOIN lms.courses c ON c.id = e.course_id

            -- total lessons per course
            LEFT JOIN (
                SELECT m.course_id, COUNT(l.id) AS total_lessons
                FROM lms.modules m
                JOIN lms.lessons l ON l.module_id = m.id
                GROUP BY m.course_id
            ) t ON t.course_id = c.id

            -- completed lessons per user
            LEFT JOIN (
                SELECT 
                    m.course_id,
                    lp.user_id,
                    COUNT(lp.id) AS completed_lessons
                FROM lms.lesson_progress lp
                JOIN lms.lessons l ON l.id = lp.lesson_id
                JOIN lms.modules m ON m.id = l.module_id
                WHERE lp.is_completed = TRUE AND lp.user_id = $1
                GROUP BY m.course_id, lp.user_id
            ) p 
            ON p.course_id = c.id AND p.user_id = $1

            WHERE e.user_id = $1

            ORDER BY e.enrolled_at DESC;
            `,
            [userId]
        );


        return result.rows.map(course => {
            const total = Number(course.total_lessons);
            const completed = Number(course.completed_lessons);

            const progress = 
                total === 0 ? 0 : Math.round((completed / total) * 100);

            return {
                ...course,
                progress
            };
        });
        

    } catch(err){
        console.error("Error fetching enrolled courses:", err);
        throw err; // VERY IMPORTANT
    }
};