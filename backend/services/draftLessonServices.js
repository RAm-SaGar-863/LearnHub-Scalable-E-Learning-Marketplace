'use strict';

const crypto = require("crypto");
const db = require("../config/db");



exports.insertDraftLesson = async ({draftModuleId, oldLessonId, title, position, fileId},client = db) => {
    const result = await client.query(
        `
        INSERT INTO lms.lesson_drafts (module_draft_id, existing_lesson_id, title, position, file_id)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
        `,
        [draftModuleId, oldLessonId ?? null, title, position, fileId]
    );

    return result.rows[0];
}


exports.getDraftLessonsCountByModule = async (client = db, draftModuleId) => {
    const result = client.query(
        `
        SELECT COUNT(*) as total
        FROM lms.lesson_drafts
        WHERE draft_module_id = $1
        `,
        [draftModuleId]
    );

    return result.rows[0].total;
}

exports.getDraftLessonByModuleId = async (id, client = db) => {
    const lessons = await client.query(
        `
        SELECT * FROM lms.lesson_drafts
        WHERE module_draft_id = $1
        ORDER BY position
        `,
        [id]
    );

    return lessons.rows;
};

exports.updateDraftLesson = async (client = db, moduleId,lessonId, title) => {
    const result = await client.query(
        `
        UPDATE lms.lesson_drafts
        SET title = $1
        WHERE id = $2 AND draft_module_id = $3
        RETURNING*
        `,
        [title, lessonId, moduleId]
    );

    return result.rows[0];

}



exports.updateDraftLessonFile = async ({
    lessonDraftId,
    courseDraftId,
    moduleDraftId,
    fileData
}) => {
    const client = await db.connect();
    const baseDir = path.join(__dirname, "../../private_storage");
    let lessonFilePath;
    let qurantineFilePath;

    let transactionCommited = false;
    let movedToQuarntine = false;

    try{
        await client.query("BEGIN");
        //get current draft lesson

        const result = await client.query(
            `SELECT
                id,
                file_path,
                file_changed
            FROM lms.lesson_drafts
            WHERE id = $1
            `,
            [lessonDraftId]
        );
    
        if (result.rowCount === 0){
            throw new Error("Draft lesson not found");
        }
    
        const draftLesson = result.rows[0];
    
        const oldFilePath = draftLesson.file_changed ? draftLesson.file_path : null;


        if (oldFilePath){
            lessonFilePath = path.join(baseDir, oldFilePath);

            const filename = path.basename(oldFilePath);
            const uniqueName = `${Date.now()}-${filename}`;

            qurantineFilePath = path.join(
                    baseDir,
                    "courses",
                    "quarantine",
                    `course_${courseDraftId}`,
                    `module_${moduleDraftId}`,
                    uniqueName
                );


            await fileServices.moveToQuarantine(baseDir, lessonFilePath, qurantineFilePath);
            movedToQuarntine = true;

        }
    
    
        // store new file
        const fileResult = await exports.storeDraftFile({
            fileData,
            courseDraftId,
            moduleDraftId
        });
    
        //update draft lesson
        const updated = await client.query(
            `
            UPDATE lms.lesson_drafts
            SET
                file_path = $1,
                file_changed = TRUE
            WHERE id = $2
            RETURNING*
            `,
            [fileResult.content_url, lessonDraftId]
        );

        await client.query("COMMIT");
        transactionCommited = true;

        return updated.rows[0]

    } catch (err) {

        await client.query("ROLLBACK");
        if (movedToQuarntine){
            await fs.promises.rename(qurantineFilePath, lessonFilePath);
        }

        throw err;

    } finally {
        client.release();

        await fileServices.delFromQuarntine(transactionCommited, movedToQuarntine, qurantineFilePath);
    }

}


exports.getDraftLessonsByModule = async (client, draftModuleId) => {
    try{

        const lessons = await client.query(
            `
            SELECT *
            FROM lms.lesson_drafts
            WHERE module_draft_id = $1
            `,
            [draftModuleId]
        );

        return lessons.rows

    } catch (err){
        console.error("getDraftLessonsByModule Error: ", err);
    }
}


exports.getDraftLessonById = async (client = db, lessonId) => {
    try{
        const result = await client.query(
            `
            SELECT * FROM 
            lms.lesson_drafts
            WHERE id = $1
            `,
            [lessonId]
        );

        return result.rows[0];

    } catch (err){
        throw err;
    }
}



exports.reorderLessons = async (moduleId, reorderList) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        if (!Array.isArray(reorderList)){
            throw new Error("Reorder data is required");
        }

        for (const item of reorderList) {
            if (
                !item ||
                item.id == null ||
                !Number.isInteger(item.position)
            ) {
                throw new Error("Invalid reorder data");
            }
        }

        // 1. Extract IDs
        const ids = reorderList.map(item => item.id);

        const uniqueIds = new Set(ids);

        if (uniqueIds.size !== ids.length){
            throw new Error("Dublicate lessons are not allowed");
        }

        // 2. Validate all IDs belong to module
        const result = await client.query(
            `
            SELECT id FROM lms.lesson_drafts
            WHERE module_draft_id = $1
            `,
            [moduleId]
        );

        const dbIds = result.rows.map(lesson => lesson.id);
        const dbIdSet = new Set(dbIds);

        if (dbIds.length !== reorderList.length) {
            throw new Error("Complete lesson reorder list is required");
        }

        for (const id of ids){
            if (!dbIdSet.has(id)){
                throw new Error("invalid lesson ID");
            }
        }

        // 3. Validate order_index range & uniqueness
        const orderIndexes = reorderList.map(i => i.position);

        const uniqueIndexes = new Set(orderIndexes);

        if (uniqueIndexes.size !== orderIndexes.length) {
            throw new Error("Duplicate order_index not allowed");
        }

        const totalLessons = orderIndexes.length;

        for (const idx of orderIndexes) {
            if (idx < 0 || idx >= totalLessons) {
                throw new Error("Invalid order_index range");
            }
        }

        // 4. SHIFT (avoid unique constraint conflict)
        await client.query(
            `
            UPDATE lms.lesson_drafts
            SET position = position + 1000
            WHERE module_draft_id = $1
            `,
            [moduleId]
        );

        // 5. Apply frontend order
        for (const item of reorderList) {
            await client.query(
                `
                UPDATE lms.lesson_drafts
                SET position = $1,
                    updated_at = NOW()
                WHERE id = $2 AND module_draft_id = $3
                `,
                [item.position, item.id, moduleId]
            );
        }

        await client.query("COMMIT");

        return { message: "Reorder successful" };

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Reorder error:", err);
        throw err;
    } finally {
        client.release();
    }
};




exports.deleteDraftLesson = async (draftLessonId, userId) => {
    const client = await pool.connect();
    const error = {};
    const baseDir = path.resolve(__dirname, "../../private_storage");
    let lessonPath;
    let quarntinePath;
    let lessonMoveToQuarntine = false;
    let transactionCommited = false


    try{

        await client.query("BEGIN");

        //1. Get Lesson
        const draftLesson = await exports.getDraftLessonById(client, draftLessonId);
        if(!draftLesson){
            error.message = "lesson not found";
            error.statusCode = 404;
            throw error;
        }

        //2. Get Course
        const draftCourse = await courseDraftServices.getDraftCourseByModuleId(client, draftLesson.module_draft_id);
        if(!draftCourse){
            error.message = "course not found";
            error.statusCode = 404;
            throw error;
        }

        // if ("admin" !== String(userRole)){
        //     error.message = "Not Allowed";
        //     error.status = 403;
        //     throw error;
        // }

        if (Number(draftCourse.instructor_id) !== Number(userId)){
            error.message = "Not Allowed";
            error.status = 403;
            throw error;
        }

        const oldIndex = draftLesson.position;
        const moduleId = draftLesson.module_draft_id;

        
        
        
        lessonPath = path.join(
            baseDir, 
            draftLesson.file_path
        );
        
        const lessonFileName = path.basename(draftLesson.file_path);
        const uniqueName = `${Date.now()}-${lessonFileName}`
        
        quarntinePath = path.join(
            baseDir,
            "courses",
            "quarantine",
            `course_${draftCourse.id}`,
            `module_${draftLesson.module_draft_id}`,
            uniqueName
        );

        lessonMoveToQuarntine = await fileServices.moveToQuarantine(baseDir, lessonPath, quarntinePath);

        


        //3. Delete lesson
        await client.query(
            `
            DELETE FROM lms.lesson_drafts
            where id = $1
            `,
            [draftLessonId]
        );

        //4. renumber lessons
        await client.query(
            `
            UPDATE lms.lesson_drafts
            SET position = position - 1
            WHERE module_draft_id = $1 AND position > $2
            `,
            [moduleId, oldIndex]
        );

        await client.query("COMMIT");
        transactionCommited = true;
        

        //5. Delete file
        // await fileServices.deleteFile(lesson_content_url);
        
    }catch (err){
        await client.query("ROLLBACK");

        if (lessonMoveToQuarntine){
            await fs.promises.rename(quarntinePath, lessonPath);
        }

        throw err;
    } finally {
        client.release();

        await fileServices.delFromQuarntine(transactionCommited, lessonMoveToQuarntine, quarntinePath);
    }
};


