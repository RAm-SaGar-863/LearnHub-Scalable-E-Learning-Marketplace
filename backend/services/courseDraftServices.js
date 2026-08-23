'use strict';

const db = require("../config/db");

exports.getDraftCourse = async (client, draftCourseId) => {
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
