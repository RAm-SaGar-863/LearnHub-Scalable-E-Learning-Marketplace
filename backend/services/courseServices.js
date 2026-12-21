'use strict';

const db = require("../config/db");

exports.createCourse = async ({title, description, price, category_id,instructor_id, created_at, updated_at}) => {
    const result = await db.query(
        `
        INSERT INTO lms.courses (title, description, price, category_id,instructor_id, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
        `,
        [title, description, price, category_id, instructor_id, created_at, updated_at]

    );

    return result.rows[0];
};

exports.getAllCourses = async (page, limit) => {
    const offset = (page - 1) * limit;

    const result = await db.query(
        `SELECT * FROM lms.courses
         ORDER BY created_at DESC
         LIMIT $1 OFFSET $2
        `,
        [limit, offset]
    );
    
    return result.rows;
};

exports.getInstructorCourses = async (userId, page, limit) => {
    // const offset = (page - 1) * limit;

    const result = await db.query(
        `SELECT * FROM lms.courses
         WHERE instructor_id = $1
         ORDER BY created_at DESC
        `,
        [userId]
    );
    
    return result.rows;
};

exports.getCourseById = async (courseId, client = db) => {
    const result = await client.query(
        `
        SELECT * FROM lms.courses
        WHERE id = $1
        `,
        [courseId]
    );

    return result.rows[0];
}

exports.updateCourse = async (courseId, updateData) => {
    const fields = [];
    const values = [];
    let index = 1;

    const allowedFields = ["title", "price", "description", "category_id","is_published"];

    for (const [key, value] of Object.entries(updateData)){
        if(allowedFields.includes(key)){
            fields.push(`${key} = $${index}`);
            values.push(value);
            index++;
        }
    }

    const query = `
        UPDATE lms.courses
        SET ${fields.join(", ")}
        WHERE id = $${index}
        RETURNING *
    `;

    values.push(courseId);

    const result = await db.query(query, values);
    return result.rows[0];
};

exports.getCourseCategory = async (categoryId) => {
    const category = await db.query(
        `SELECT id FROM lms.categories 
         WHERE id = $1`,
        [categoryId]
    );

    return category;
}

exports.submitForApproval = async (courseId, userId) => {
    const result = await db.query(
        `
        UPDATE lms.courses
        SET status = $3
        WHERE id = $1
        instructor_id = $2 
        AND status = 'draft'
        RETURNING *
        `,
        [courseId,userId, "pending_approval"]
    
    );

    return result.rows[0];
}

exports.getCategories = async () => {
    const result = await db.query(
        `
        SELECT id, name
        FROM lms.categories
        ORDER BY id
        `
    );

    return result.rows;
}

exports.deleteCourse = async (courseId, userId) => {
    const client = await db.connect();

    try{
        await client.query("BEGIN");

        const course = await getCourseById(courseId);
        if(!course){
            return res.status(404).json({message: "course not found"});
        }

        if(String(course.instructor_id) !== String(userId)){
            return res.status(403).json({message: "not allowed"});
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


