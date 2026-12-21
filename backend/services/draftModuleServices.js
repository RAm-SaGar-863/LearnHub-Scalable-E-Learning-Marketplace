'use strict';

const crypto = require("crypto");
const db = require("../config/db");

const draftLessonServices = require("../services/draftLessonServices");



exports.insertDraftModule = async ({draftCourseId, oldModuleId, title, position},client = db) => {
    const result = await client.query(
        `
        INSERT INTO lms.module_drafts (course_draft_id, existing_module_id, title, position)
        VALUES ($1, $2, $3, $4)
        RETURNING *
        `,
        [draftCourseId, oldModuleId ?? null, title, position]
    );

    return result.rows[0];
}


exports.createDraftModulesLessons = async (draftCourseId, oldCourseId,client = db) => {

    const modules = await moduleServices.getModuleByCourse(oldCourseId);
            
    // console.log("inside full corse api:",modules);
    await Promise.all(
        modules.map(async (module) => {
            const draftModule = await exports.insertDraftModule(client, draftCourseId, module.id, module.title ,module.order_index);
            const lessons = await lessonServices.getLessonByModuleId(module.id);
            await Promise.all(
                lessons.map(async (lesson) => {
                await draftLessonServices.insertDraftLesson(client, draftModule.id, lesson.id, lesson.title, lesson.order_index, lesson.content_url);

                })
            );

        })
    );    


};


exports.getDraftModulesCountByCourse = async (draftCourseId,client = db) => {

    const result = await client.query(
        `
        SELECT COUNT(*) as total
        FROM lms.module_drafts
        WHERE course_draft_id = $1
        `,
        [draftCourseId]
    );
    
    return Number(result.rows[0].total);
}

exports.getDraftModuleByCourse = async (courseId, client = db) => {
    const result = await client.query(
        `
        SELECT * FROM lms.module_drafts
        WHERE course_draft_id = $1
        ORDER BY position
        `,
        [courseId]
    );



    // console.log("priniting module: ", result);
    return result.rows
};


exports.updateDraftModule = async (client = db, draftCourseId, draftModuleId, title) => {
    const result = await client.query(
        `
        UPDATE lms.module_drafts
        SET title = $1
        WHERE id = $2 AND draft_course_id = $3
        RETURNING*
        `,
        [title, draftModuleId, draftCourseId]
    );

    return result.rows[0];
}



exports.getDraftModulesByCourse = async (client, draftCourseId) => {
    try{
        const modules = await client.query(
            `
            SELECT *
            FROM lms.module_drafts
            WHERE course_draft_id = $1
            `
            [draftCourseId]
        );

        return modules.rows

    } catch (err) {
        console.error("getDraftModulesByCourse", err);
    }
}


exports.getDraftModuleById = async (draftmoduleId, client = db) => {
    try{
        const module = await client.query(
            `
            SELECT *
            FROM lms.module_drafts
            WHERE id = $1
            `,
            [draftmoduleId]
        );

        return module.rows[0]

    } catch (err) {
        console.error("getDraftModulesByCourse", err);
    }
}


exports.reorderModules = async (courseId, reorderList) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        if (!Array.isArray(reorderList)){
            throw new Error("reorder data is required");
        }

        const ids = reorderList.map(item => item.id);
        const uniqueIds = new Set(ids);

        if (uniqueIds.size !== ids.length) {
            throw new Error("Duplicate module IDs not allowed");
        }


        // 2. Validate all IDs belong to module
        const result = await client.query(
            `
            SELECT id FROM lms.module_drafts
            WHERE course_draft_id = $1
            `,
            [courseId]
        );

        const dbIds = result.rows.map(row => row.id);
        // 6. Validate exact IDs
        const dbIdSet = new Set(dbIds);

        if (dbIdSet.size !== reorderList.length) {
            throw new Error("Complete module reorder list is required");
        }


        for (const id of ids) {
            if (!dbIdSet.has(id)) {
                throw new Error("Invalid module ID");
            }
        }

        // 3. Validate order_index range & uniqueness
        const orderIndexes = reorderList.map(i => i.position);

        const uniqueIndexes = new Set(orderIndexes);

        if (uniqueIndexes.size !== orderIndexes.length) {
            throw new Error("Duplicate order_index not allowed");
        }

        const totalModules = orderIndexes.length;

        for (const idx of orderIndexes) {
            if (idx < 0 || idx >= totalModules) {
                throw new Error("Invalid order_index range");
            }
        }

        // 4. SHIFT (avoid unique constraint conflict)
        await client.query(
            `
            UPDATE lms.module_drafts
            SET position = position + 1000
            WHERE course_draft_id = $1
            `,
            [courseId]
        );

        // 5. Apply frontend order
        for (const item of reorderList) {
            await client.query(
                `
                UPDATE lms.module_drafts
                SET position = $1
                WHERE id = $2 AND course_draft_id = $3
                `,
                [item.position, item.id, courseId]
            );
        }

        await client.query("COMMIT");

        return { message: "Reordered successful" };

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Reorder error:", err);
        throw err;
    } finally {
        client.release();
    }
};

exports.updateDraftModule = async (draftModuleId, title, client = db) => {
    const result = await client.query(
        `
        UPDATE lms.module_drafts
        SET title = $2
        WHERE id = $1
        RETURNING * 
        `,
        [draftModuleId, title]
    );
    return result.rows[0];
};


exports.deleteDraftModule = async (draftCourseId, draftModuleId, userId) => {
    const client = await pool.connect();
    const error = {};
    const baseDir = path.resolve(__dirname, "../../private_storage");
    const draftModuleDir = path.join(
        baseDir,
        "courses",
        "drafts",
        `course_${draftCourseId}`,
        `module_${draftModuleId}`
    );

    const quarntineDir = path.join(
        baseDir,
        "courses",
        "quarantine",
        `course_${draftCourseId}`,
        `module_${draftModuleId}`
    );

    let moduleQurantined = false;
    let transactionCommitted = false;

    try{

        await client.query("BEGIN");
        //1. Get Lesson
        const draftModule = await exports.getDraftModuleById(client, draftModuleId);
        if(!draftModule){
            error.message = "module not found";
            error.statusCode = 404;
            throw error;
        }

        //2. Get Course
        const draftCourse = await courseDraftServices.getDraftCourse(client, draftModule.course_draft_id);
        if(!draftCourse){
            error.message = "course not found";
            error.statusCode = 404;
            throw error;
        }

        // if ("admin" !== String(userRole)){
        //     error.message = "Not Allowed";
        //     error.statusCode = 403;
        //     throw error;            
        // }

        if (draftCourse.instructor_id !== userId){
            error.message = "Not Allowed";
            error.statusCode = 403;
            throw error;            
        }

        const oldIndex = draftModule.position;
        const courseId = draftModule.course_draft_id;

        //3. Move entire course directory to quarantine
        moduleQurantined = await fileServices.moveToQuarantine(baseDir, draftModuleDir, quarntineDir);
        
        //4. Delete module (lessons auto delete)
        await client.query(
            `DELETE FROM lms.module_drafts WHERE id = $1`,
            [draftModuleId]
        );


        // 5. Shift remaining modules
        await client.query(
            `
            UPDATE lms.module_drafts
            SET position = position - 1
            WHERE course_draft_id = $1 AND position > $2
            `,
            [courseId, oldIndex]
        );

        await client.query("COMMIT");
        transactionCommitted = true;



    }catch (err){
        await client.query("ROLLBACK");

        if(moduleQurantined){
            await fs.promises.rename(quarntineDir, draftModuleDir);
        }

        throw err;
    } finally{
        client.release();
        //Permanently delete quarantin, ONLY after successful COMMIT
        await fileServices.delFromQuarntine(transactionCommitted, moduleQurantined, quarntineDir); 


    }
};

