'use strict';

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const db = require("../config/db");

const BASE_DIR = path.resolve(__dirname, "../../private_storage");

// PDF Validation

exports.validatePDF = async (filePath) => {
    let fd;

    try{
        fd = await fs.promises.open(filePath, "r");
        const buffer = Buffer.alloc(4);
        await fd.read(buffer, 0, 4, 0);

        const header = buffer.toString("utf8");

        if(!header.startsWith("%PDF")){
            throw new Error("Invalid PDF file");
        }
    }finally{
        if (fd){
            await fd.close();
        }
    }
}


//>>>>>> Delete File Safely

// exports.deleteFile = async (contentUrl) => {
//     if (!contentUrl){
//         return;
//     }

//     const filePath = path.resolve(BASE_DIR, contentUrl);

//     const relativePath = path.relative(BASE_DIR, filePath);

//     // prevent path traversal
//     if (relativePath.startsWith("..") || path.isAbsolute(relativePath)){
//         throw new Error("Invalid file Path");
//     }

//     try{
//         await fs.promises.unlink(filePath);
//     } catch (err) {
//         // file doesn't exist - nothing to delete
//         if(err.code !== "ENOENT"){
//             throw err;
//         }
//     }
// }

//>>>>>> Store File IN Draft storage

exports.storeDraftFile = async ({fileData, courseDraftId, moduleDraftId}) =>{
    let finalPath;

    try{
        //check temporary file
        try{
            await fs.promises.access(fileData.tempPath);
        } catch{
            throw new Error("Temporary file missing");
        }

        //validate pdf
        await exports.validatePDF(fileData.tempPath);

        // validate size
        const stats = await fs.promises.stat(fileData.tempPath);
        if (stats.size > 10 * 1024 * 1024){
            throw new Error("File too large (max 10MB)");
        }

        //generate unique filename
        const safeFilename = path.basename(fileData.filename);
        const uniqueName = `${Date.now()}-${crypto.randomBytes(16).toString("hex")}-${safeFilename}`;

        //Draft directory
        const draftDirectory = path.join(
            BASE_DIR,
            "courses",
            "drafts",
            `course_draft_${courseDraftId}`,
            `module_draft_${moduleDraftId}`
        );

        await fs.promises.mkdir(draftDirectory, {recursive: true});

        // Relative path
        const relativePath = path.join(
            "courses",
            "drafts",
            `course_draft_${courseDraftId}`,
            `module_draft_${moduleDraftId}`,
            uniqueName
        );

        finalPath = path.join(BASE_DIR, relativePath);

        // move temp file to draft storage
        await fs.promises.rename(
            fileData.tempPath,
            finalPath
        );

        return {
            content_url: relativePath.split(path.sep).join("/"),
            absolutePath: finalPath
        }

    } catch (err){
        // cleanup temporary file
        try{
            await fs.promises.unlink(fileData.tempPath);
        } catch {}

        // cleanup partially stored file
        if(finalPath){
            try{
                await fs.promises.unlink(finalPath);

            } catch {}
        }

        throw err;
    }
}

//>>>>>> Move Draft File to Live Storage

exports.moveDraftFileToLive = async ({
    draftContentUrl,
    liveCourseId,
    liveModuleId
}) => {
    
    const filename = path.basename(draftContentUrl);
    const draftAbsolutePath = path.resolve(BASE_DIR, draftContentUrl);

    const liveRelativePath = path.join(
        "courses",
        `course_${liveCourseId}`,
        `module_${liveModuleId}`,
        filename
    );

    const liveAbsolutePath = path.join(BASE_DIR, liveRelativePath);

    //security check
    const relativeDraftPath = path.relative(BASE_DIR, draftAbsolutePath);
    if(relativeDraftPath.startsWith("..") || path.isAbsolute(relativeDraftPath)){
        throw new Error("Invalid draft file path");
    }

    // ensure live module directory exists
    await fs.promises.mkdir(path.dirname(liveAbsolutePath), {recursive: true});


    // move draft -> live

    await fs.promises.rename(draftAbsolutePath, liveAbsolutePath);

    return {
        content_url: liveRelativePath.split(path.sep).join("/"),
        absolutePath: liveAbsolutePath
    }
}



exports.draftModuleLessons = async (client, draftCourseId, oldCourseId) => {

    const modules = await moduleServices.getModuleByCourse(oldCourseId);
            
    // console.log("inside full corse api:",modules);
    await Promise.all(
        modules.map(async (module) => {
            const draftModule = await exports.draftModule(client, draftCourseId, module.id, module.title ,module.order_index);
            const lessons = await lessonServices.getLessonByModuleId(module.id);
            await Promise.all(
                lessons.map(async (lesson) => {
                await exports.draftLesson(client, draftModule.id, lesson.id, lesson.title, lesson.order_index, lesson.content_url);

                })
            );

        })
    );    


};


exports.draftModule = async (client, draftCourseId, oldModuleId, title, position) => {
    const result = await client.query(
        `
        INSERT INTO lms.module_drafts (course_draft_id, existing_module_id, title, position)
        VALUES ($1, $2, $3, $4)
        RETURNING *
        `,
        [draftCourseId, oldModuleId, title, position]
    );

    return result.rows[0];
}

exports.draftLesson = async (client, draftModuleId, oldLessonId, title, position, filePath) => {
    const result = await client.query(
        `
        INSERT INTO lms.lesson_drafts (module_draft_id, existing_lesson_id, title, position, file_path)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
        `,
        [draftModuleId, oldLessonId, title, position, filePath]
    );

    return result.rows[0];
}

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


exports.getDraftModuleById = async (client, draftmoduleId) => {
    try{
        const module = await client.query(
            `
            SELECT *
            FROM lms.module_drafts
            WHERE id = $1
            `
            [draftmoduleId]
        );

        return module.rows[0]

    } catch (err) {
        console.error("getDraftModulesByCourse", err);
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
            WHERE draft_course_id = $1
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
            WHERE draft_course_id = $1
            `,
            [courseId]
        );

        // 5. Apply frontend order
        for (const item of reorderList) {
            await client.query(
                `
                UPDATE lms.module_drafts
                SET position = $1
                WHERE id = $2 AND draft_course_id = $3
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
            WHERE draft_module_id = $1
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
            WHERE draft_module_id = $1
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
                WHERE id = $2 AND draft_module_id = $3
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
