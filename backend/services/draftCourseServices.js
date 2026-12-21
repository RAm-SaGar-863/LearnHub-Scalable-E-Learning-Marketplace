'use strict';

const db = require("../config/db");


exports.createDraftCourse = async (data) => {
    const result = await db.query(
        `
        INSERT INTO lms.course_drafts (existing_course_id, title, description, price, category_id,instructor_id, status)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
        `,
        [data.existing_course_id ?? null, data.title, data.description, data.price, data.category_id, data.instructor_id, data.status]

    );

    return result.rows[0];
};

exports.getDraftCourse = async (draftCourseId, client = db) => {
    try {
        const result = await client.query(
            `
            SELECT * 
            FROM lms.course_drafts
            WHERE id = $1
            `,
            [draftCourseId]
        ); 

        return result.rows[0]

    } catch (err) {
        console.error("getDraftCourse error: ", err);
    }
}



exports.getInstructorCourses = async (userId, page, limit) => {
    // const offset = (page - 1) * limit;

    const result = await db.query(
        `SELECT * FROM lms.course_drafts
         WHERE instructor_id = $1
         ORDER BY created_at DESC
        `,
        [userId]
    );
    
    return result.rows;
};

exports.updateDraftCourse = async (courseId, updateData) => {
    const fields = [];
    const values = [];
    let index = 1;

    const allowedFields = ["title", "price", "description", "category_id"];

    for (const [key, value] of Object.entries(updateData)){
        if(allowedFields.includes(key)){
            fields.push(`${key} = $${index}`);
            values.push(value);
            index++;
        }
    }

    const query = `
        UPDATE lms.course_drafts
        SET ${fields.join(", ")}
        WHERE id = $${index}
        RETURNING *
    `;

    values.push(courseId);

    const result = await db.query(query, values);
    return result.rows[0];
};


exports.submitForApproval = async (courseId, userId) => {
    const result = await db.query(
        `
        UPDATE lms.course_drafts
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

exports.getDraftCourseByModuleId = async (client = db, draftModuleId) => {
    const error = {};
    try {
        const draftModule = await client.query(
            `
            SELECT * 
            FROM lms.module_drafts
            WHERE id = $1
            `,
            [draftModuleId]
        ); 

        if (!draftModule){
            error.message = "module not found";
            error.statusCode = 404;
            throw error
        }

        const draftCourse = await client.query(
            `
            SELECT *
            FROM lms.course_drafts
            WHERE id = $1
            `,
            [draftModule.course_draft_id]
        );

        return draftCourse.row[0];

    } catch (err) {
        console.error("getDraftCourse error: ", err);
    }
}


exports.deleteDraftCourse = async (draftCourseId, userRole) => {
    const client = await db.connect();
    const error = {};
    const baseDir = path.resolve(__dirname, "../../private_storage");
    const courseDir = path.join(
        baseDir, 
        "courses", 
        "draft",
        `course_${draftCourseId}`
    );
    const quarantineDir = path.join(
        baseDir, 
        "courses", 
        "quarantine",
        `course_${draftCourseId}`
    );

    let courseMovedToQuarantine = false;
    let transactionCommited = false;

    try{
        await client.query("BEGIN");

        const draftCourse = await getCourseById(draftCourseId);
        if(!draftCourse){
            error.message = "course not found"
            error.statusCode = 404
            throw error;
        }

        if(String(draftCourse.role) !== String(userRole)){
            error.message = "not allowed";
            error.statusCOde = 403
            throw error;
        }

        // Move entire course directory to quarantine
        courseMovedToQuarantine = await fileServices.moveToQuarantine(baseDir, courseDir, quarantineDir);

        // Delete course (cascade handles modules + lessons)
        await client.query(
            `
            DELETE FROM lms.course_drafts
            WHERE id = $1
            `,
            [draftCourseId]
        );

        await client.query("COMMIT");
        transactionCommited = true


    } catch(err){
        await client.query("ROLLBACK");

        if (courseMovedToQuarantine){

            await fs.promises.rename(quarantineDir, courseDir);
        }
        throw err;
    } finally {
        client.release();

        await fileServices.delFromQuarntine(transactionCommited, courseMovedToQuarantine, quarantineDir);
    }
};
