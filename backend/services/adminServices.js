'use strict';

const path = require("path");
const fs = require("fs");
const courseServices = require("./courseServices");


const db = require("../config/db");

exports.getAllUsers = async (page, limit) => {
    const offset = (page - 1) * limit;

    const result = await db.query(
        `
        SELECT * FROM lms.users
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2
        `,
        [limit, offset]

    );

    return result.rows;
}

exports.blockUser = async (userId, is_blocked) => {

    const result = await db.query(
        `
        UPDATE lms.users
        SET is_blocked = $1
        WHERE userid = $2
        RETURNING userid, is_blocked
        `,
        [is_blocked, userId]
    );

    return result.rows[0];
}

exports.changeUserRole = async (userId, role) => {
    const result = await db.query(
        `
        UPDATE lms.users
        SET role = $1
        WHERE userid = $2
        RETURNING userid, role
        `,
        [role, userId]
    );

    return result.rows[0];
}


// courses

exports.getAllCourses = async (page, limit) => {
    const offset = (page - 1) * limit;

    const result = await db.query(
        `
        SELECT * FROM lms.courses
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2 
        `,
        [limit, offset]
    );

    return result.rows;
};

exports.tooglePublishCourse = async (courseId, is_published) => {
    const result = await db.query(
        `
        UPDATE lms.courses
        SET is_published = $1
        WHERE id = $2
        RETURNING id, is_published
        `,
        [is_published, courseId]
    );

    return result.rows[0];
};



exports.deleteCourse = async (courseId) => {
    const client = await db.connect();

    try{
        await client.query("BEGIN");

        const course = await courseServices.getCourseById(courseId);
        if (!course) {
            throw new Error("Course not found");
        }

        // Delete Entire course folder 
        const baseDir = path.resolve(__dirname, "../../private_storage");
        const courseDir = path.join(baseDir, "courses", `course_${courseId}`);

        if (courseDir.startsWith(baseDir) && fs.existsSync(courseDir)){
            await fs.promises.rm(courseDir, {recursive: true, force: true});
        }

        // Delete course (cascade handles modules + lessons)
        await client.query(
            `
            DELETE FROM lms.courses
            WHERE id = $1
            `,
            [courseId]
        );

        await client.query("COMMIT");

    } catch(err){
        await client.query("ROLLBACK");
        throw err;
    } finally {
        client.release();
    }
};



exports.getAllReviews = async (page, limit) => {
    const offset = (page - 1) * limit;

    const result = await db.query(
        `
        SELECT * FROM lms.reviews
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2 
        `,
        [limit, offset]
    );

    return result.rows;
};


exports.deleteReview = async (reviewId) => {
    try{
        if (!reviewId){
            throw new Error("Missing required field");
        }

        const result = await db.query(
            `
            DELETE FROM lms.reviews
            WHERE id = $1
            RETURNING *
            `,
            [reviewId]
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








