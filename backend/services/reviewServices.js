'use strict';

const db = require("../config/db");

exports.createUpdateReview = async (userId, courseId, rating, review) => {
    try{
        if (!userId || !courseId || !rating || !review){
            throw new Error("Missing required fields");
        }

        if (rating < 1 || rating > 5){
            throw new Error("Rating must be between 1 and 5");
        }

        const result = await db.query(
            `
            INSERT INTO lms.reviews (user_id, course_id, rating, review)
            VALUES
            ($1, $2, $3, $4)
            ON CONFLICT (user_id, course_id)
            DO UPDATE SET
                rating = EXCLUDED.rating,
                review = EXCLUDED.review
            RETURNING *;
            `,
            [userId, courseId, rating, review]

        );

        return result.rows[0];
    } catch (err){
        console.error("review creation error: ", err);
        throw err;
    }
};


exports.displayReview = async (userId, courseId) => {
    try{
        if (!userId || !courseId ){
            throw new Error("Missing required fields");
        }

        const result = await db.query(
            `
            SELECT rating, review, updated_at
            FROM lms.reviews
            WHERE user_id = $1 AND course_id = $2;
            `,
            [userId, courseId]
        );

        return result.rows[0] || null;

    }catch(err){
        console.error("review display error: ", err);
        throw err;
    }
};

exports.deleteReview = async (userId, courseId) => {
    try{
        if (!userId || !courseId){
            throw new Error("Missing required fields");
        }

        const result = await db.query(
            `
            DELETE FROM lms.reviews
            WHERE user_id = $1 AND course_id = $2
            RETURNING *
            `,
            [userId, courseId]
        );

        if (result.rowCount === 0){
            throw new Error("Review not found");
        }

        return result.rows[0];

    } catch (err){
        console.error("review deletion error: ", err);
        throw err;
    }
};


exports.getCourseReviews = async (courseId, userId, limit = 10, offset = 0) => {
    try {
        const result = await db.query(
            `
            SELECT 
                r.user_id,
                r.rating,
                r.review,
                r.updated_at
            FROM lms.reviews r
            WHERE r.course_id = $1
            ORDER BY 
                CASE WHEN r.user_id = $2 THEN 0 ELSE 1 END,
                r.updated_at DESC
            LIMIT $3 OFFSET $4
            `,
            [courseId, userId, limit, offset]
        );

        return result.rows;

    } catch (err){
        console.error("Get course reviews error:", err);
        throw err;
    }
};


exports.getAverageRating = async (courseId) => {
    try {
        const result = await db.query(
            `
            SELECT 
                COUNT(*) AS total_reviews,
                ROUND(AVG(rating), 1) AS avg_rating
            FROM lms.reviews
            WHERE course_id = $1
            `,
            [courseId]
        );

        return result.rows[0];

    } catch (err){
        console.error("Average rating error:", err);
        throw err;
    }
};