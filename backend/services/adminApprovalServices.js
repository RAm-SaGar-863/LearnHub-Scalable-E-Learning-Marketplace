'use strict';

const pool = require("../config/db");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const draftModuleLessonServices = require("./draftModuleServices");
const courseServices = require("./courseServices");
const moduleServices = require("./moduleServices");
const lessonServices = require("./lessonServices");
const courseDraftServices = require("./draftCourseServices");
const draftModuleLessonServices = require("./draftModuleServices");

const BASE_DIR = path.resolve(__dirname, "../../private_storage");


// Helper 

const normalizePagination = (page, limit) => {
    page = Number(page);
    limit = Number(limit);

    if(!Number.isInteger(page) || page < 1){
        page = 1;
    }

    if (!Number.isInteger(limit) || limit < 1){
        limit = 10;
    }

    if (limit > 100){
        limit = 100;
    }

    return {
        page,
        limit,
        offset: (page - 1) * limit
    };
};

// Get Approval Request Queue

exports.getApprovalRequests = async ({
    page = 1,
    limit = 10,
}) => {
    const pagination = normalizePagination(page, limit);

    const countResult = await pool.query(
        `
        SELECT COUNT(*) AS total
        FROM admin.approval_requests ar
        INNER JOIN lms.course_drafts cd
        ON cd.id = ar.course_draft_id
        
        `
    );

    const result = await pool.query(
        `
        SELECT
            ar.id,
            ar.course_draft_id,
            ar.submitted_at,

            cd.existing_course_id,
            cd.title AS course_title,

            ar.submitted_by
        
        FROM admin.approval_requests as ar

        INNER JOIN lms.course_drafts cd
        ON cd.id = ar.course_draft_id

        WHERE cd.status = 'pending'
        ORDER BY ar.submitted_at ASC
        LIMIT $1
        OFFSET $2
        `,
        [pagination.limit, pagination.offset]
    );

    const total = Number(countResult.rows[0].total);

    return {
        request: result.rows,
        pagination: {
            page: pagination.page,
            limit: pagination.limit,
            total,
            totalPages: Math.ceil(total/pagination.limit)
        }
    };
};

// get approval request details

exports.getApprovalRequestDetails = async (approvalRequestId) => {
    // 1. aproval request

    const requestResult = await pool.query(
        `
        SELECT 
            ar.id
            ar.course_draft_id,
            ar.submitted_at,

            cd.existing_course_id,
            cd.title AS dract_course_title

            ar.submitted_by
        
        FROM admin.approval_requests ar

        INNER JOIN lms.course_drafts cd
        ON cd.id = ar.course_draft_id
        WHERE ar.id = $1
        `,
        [approvalRequestId]
    );

    if (requestResult.rowCount === 0){
        return null;
    }

    const request = requestResult.rows[0];

    // 2. Get draft course
    const courseDraftResult = await pool.query(
        `
        SELECT *
        FROM lms.course_drafts
        WHERE id = $1
        `,
        [request.course_draft_id]
    );

    const courseDraft = courseDraftResult.rows[0];

    // 3. get draft modules
    const moduleDraftResult = await pool.query(
        `
        SELECT *
        FROM lms.module_drafts
        WHERE course_draft_id = $1
        ORDER BY position ASC
        `
        [request.course_draft_id]
    );

    const moduleDrafts = moduleDraftResult.rows;

    //4. Get draft lessons
    const moduleDraftIds = moduleDrafts.map(
        module => module.id
    );

    let lessonDrafts = [];

    if (moduleDraftIds.length > 0){
        const lessonDraftResult = await pool.query(
            `
            SELECT *
            FROM lms.lesson_drafts
            WHERE module_draft_id = ANY($1::bigint[])
            ORDER BY position ASC
            `
            [moduleDraftIds]
        );

        lessonDrafts = lessonDraftResult.rows;
    }

    // 5. New Course

    if (!courseDraft.existing_course_id) {
        
        return {
            request: {
                id: request.id,
                status: request.status,
                submitted_by: request.submitted_by,
                submitted_at: request.submitted_at,
                reviewed_by: request.reviewed_by,
                reviewed_at: request.reviewed_at,
                rejection_reason: request.rejection_reason
            },

            type: "new_course",
            
            course: {
                change_type: "added",
                draft: courseDraft
            },

            modules: {
                added: moduleDrafts,
                modified: [],
                deleted: [],
                unchanged: []
            },
            
            lessons: {
                added: lessonDrafts,
                modified: [],
                deleted: [],
                unchanged: []
            }
        };

    }

    //6. Existing live course
    const liveCourseResult = await pool.query(
        `
        SELECT *
        FROM lms.courses
        WHERE id = $1
        `,
        [courseDraft.existing_course_id]
    );

    if (liveCourseResult.rowCount === 0){
        throw new Error("Live course associated with draft was not found");
    }

    const liveCourse = liveCourseResult.rows[0];

    //7. Live modules
    const liveModuleResult = await pool.query(
        `
        SELECT *
        FROM lms.modules
        WHERE course_id = $1
        ORDER BY order_index ASC
        `,
        [liveCourse.id]
    );

    const liveModules = liveModuleResult.rows;

    //8. live lessons
    const liveModuleIds = liveModules.map(
        module => module.id
    );

    let liveLessons = [];

    if (liveModuleIds.length > 0){
        const liveLessonResult = await pool.query(
            `
            SELECT *
            FROM lms.lessons
            WHERE module_id = ANY($1::bigint[])
            ORDER BY order_index ASC
            `
            [liveModuleIds]
        );

        liveLessons = liveLessonResult.rows;
    }

    //9. Build course diff
    const courseDiff = buildCourseDiff(liveCourse, courseDraft);
    //10. Build module diff
    const moduleDiff = buildModuleDiff(liveModules, moduleDrafts);
    //11. Build lesson diff
    const lessonDiff = buildLessonDiff(liveLessons, lessonDrafts);

    return {
        request: {
            id: request.id,
            status: request.status,
            submitted_by: request.submitted_by,
            submitted_at: request.submitted_at,
            reviewed_by: request.reviewed_by,
            reviewed_at: request.reviewed_at,
            rejection_reason: request.rejection_reason
        },
        type: "course_update",
        course: courseDiff,
        modules: moduleDiff,
        lessons: lessonDiff
    }

}


// Course Diff

function buildCourseDiff(liveCourse, draftCourse){
    
    const changes = {};

    const fieldToCompare = ["title", "description", "price"]

    for (const field of fieldToCompare){
        if (liveCourse[field] !== draftCourse[field]){
            changes[field] = {
                old: liveCourse[field],
                new: draftCourse[field]
            }
        }
    }

    return {
        change_type: Object.keys(changes).length > 0 ? "modified" : "unchanged",
        changes,
        live: {
            title: liveCourse.title,
            description: liveCourse.description,
            price: liveCourse.price
        },

        draft: {
            title: draftCourse.title,
            description: draftCourse.description,
            price: draftCourse.price
        }
    };


}

function buildModuleDiff(liveModules, draftModules) {
    const added = [];
    const modified = [];
    const deleted = [];
    const unchanged = [];

    // map live modules by ID
    const liveMap = new Map();

    for (const module of liveModules){
        liveMap.set(String(module.id),module);
    }

    // Track existing live modules found in draft

    const foundLiveModuleIds = new Set();

    //process draft modules

    for (const draft of draftModules){
        //New module
        if (!draft.existing_module_id){
            added.push({draft});

            continue;
        }

        const live = liveMap.get(String(draft.existing_module_id));

        foundLiveModuleIds.add(String(draft.existing_module_id));

        const changes = {};

        if (live.title !== draft.title){
            changes.title = {
                old: live.title,
                new: draft.title
            };
        }

        if (live.order_index !== draft.position){
            changes.position = {
                old: live.order_index,
                new: draft.position
            };
        }

        if (Object.keys(changes).length > 0){
            modified.push({
                live: live, 
                draft: draft,
                changes: changes
            });
        } else {
            unchanged.push({
                live: live, 
                draft: draft
            });
        }

        
        
        
    }

    // find deleted modules

    for (const live of liveModules){
        if (!foundLiveModuleIds.has(String(live.id))){
            deleted.push({
                live
            });
        }
    }

    return {
        added,
        modified,
        deleted,
        unchanged,

        summary:{
            added: added.length,
            modified: modified.length,
            deleted: deleted.length,
            unchanged: unchanged.length
        }
    };

}

// LESSON DIFF

function buildLessonDiff(
    liveLessons,
    draftLessons
) {

    const added = [];
    const modified = [];
    const deleted = [];
    const unchanged = [];


    const liveMap = new Map();

    for (const lesson of liveLessons) {

        liveMap.set(
            String(lesson.id),
            lesson
        );
    }


    const foundLiveLessonIds = new Set();


    for (const draft of draftLessons) {

        // New lesson

        if (!draft.existing_lesson_id) {

            added.push({
                draft,
                file_changed: Boolean(
                    draft.file_changed
                )
            });

            continue;
        }


        const live = liveMap.get(
            String(draft.existing_lesson_id)
        );


        foundLiveLessonIds.add(
            String(draft.existing_lesson_id)
        );


        const changes = {};


        if (live.title !== draft.title) {

            changes.title = {
                old: live.title,
                new: draft.title
            };
        }


        if (live.order_index !== draft.position) {

            changes.position = {
                old: live.order_index,
                new: draft.position
            };
        }


        if (draft.file_changed === true) {

            changes.file = {
                changed: true,

                old: live.content_url,

                new: draft.file_path
            };
        }


        if (Object.keys(changes).length > 0) {

            modified.push({
                live: live,
                draft: draft,
                changes: changes
            });

        } else {

            unchanged.push({
                live: live,
                draft: draft
            });
        }
    }


    // Deleted lessons

    for (const live of liveLessons) {

        if (
            !foundLiveLessonIds.has(
                String(live.id)
            )
        ) {

            deleted.push({
                live
            });
        }
    }


    return {
        added,
        modified,
        deleted,
        unchanged,

        summary: {
            added: added.length,
            modified: modified.length,
            deleted: deleted.length,
            unchanged: unchanged.length
        }
    };
}

// REJECT COURSE DRAFT


exports.rejectCourseDraft = async ({
    approvalRequestId,
    adminId,
    reason
}) => {

    const client = await pool.connect();

    try {

        await client.query("BEGIN");

        // Get Approval request
        const approvalRequestResult = await client.query(
            `
            SELECT
                id,
                course_draft_id,
                submitted_by,
                submitted_at 
            FROM admin.approval_requests
            WHERE id = $1
            FOR UPDATE
            `,
            [approvalRequestId]
        );

        if (approvalRequestResult.rowCount === 0) {
            throw new Error("Approval request not found");
        }

        const approvalRequest = approvalRequestResult.rows[0];

        // 2. Verify draft is still pending
        const draftResult = await client.query(
            `
            SELECT id, status
            FROM lms.course_drafts
            WHERE id = $1
            FOR UPDATE
            `,
            [approvalRequest.course_draft_id]
        );

        if (draftResult.rowCount === 0){
            throw new Error("Course draft not found");
        }

        const draft = draftResult.rows[0];

        if (draft.status !== "pending"){
            throw new Error("Course draft is not pending approval");
        }

        // 3. Reject Draft
        await client.query(
            `
            UPDATE lms.course_drafts
            SET 
                status = 'rejected',
                reason = $1,
                rejected_by = $2,
                rejected_at = NOW()
            WHERE id = $3
            `,
            [reason, adminId, approvalRequest.course_draft_id]
        );

        // 4. Remove approval request
        await client.query(
            `
            DELETE FROM admin.approval_requests
            WHERE id = $1
            `,
            [approvalRequestId]
        );



        await client.query("COMMIT");


        return {
            course_draft_id: approvalRequest.course_draft_id,
            status: "rejected",
            rejection_reason: reason
        };

    } catch (err) {

        await client.query("ROLLBACK");

        throw err;

    } finally {

        client.release();
    }
};


exports.approveCourseDraft = async (draftCourse, user) => {
    const error = {};

    try{

        // snapShot of live & draft course
        const draftFullCourseSnap = await getFullDraftCourse(draftCourse.id);
        const liveFullCourseSnap = await getFullLiveCourse(draftCourse.existing_course_id) || null;

        // merging draft -> live
        const mergedCourseId = await mergeDraftWithLive(draftCourse.id, user.role);

        if (!mergedCourseId){
            error.message = "error in merging draft course into live course";
            error.statusCode = 409;
        }

        //storing draft data
        const result = await pool.query(
            `
            SELECT COALESCE(MAX(version), -1) + 1 AS next_version
            FROM lms.course_merge_history
            WHERE live_course_id = $1
            `,
            [mergedCourseId]
            
        );
        const version = result.rows[0].next_version;
        const mergeHistory =  await pool.query(
            `
            INSERT INTO lms.course_merge_history (
                live_course_id,
                version,
                draft_course_id,
                instructor_id,
                reviewed_by,
                live_snapshot_before,
                draft_snapshot,
                merged_at
                
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
            RETURNING *
            `,
            [
                mergedCourseId,
                version,
                draftFullCourseSnap.id,
                draftFullCourseSnap.instructor_id,
                user.id,
                liveFullCourseSnap,
                draftFullCourseSnap
            ]

        );

        if (!mergeHistory){
            error.message = "error in storing the course merge history";
            error.statusCode = 422;

        }
        

        // draft data deletion

        await courseDraftServices.deleteDraftCourse(draftFullCourseSnap.id, user.role);


    } catch (err){
        
        throw err;
        
    }
}


async function getFullLiveCourse(courseId, client = pool){
    try{
        const course = await courseServices.getCourseById(client, courseId);
        const modules = await moduleServices.getModuleByCourse(client, courseId);
        const moduleWithLessons = await Promise.all(modules.map(async (module) => {
            const lessons = await lessonServices.getLessonByModuleId(client, module.id);
            return {
                ...module,
                lessons: lessons
            }

        }));

        return {...course, modules: moduleWithLessons}



    } catch (err){
        console.error("getFullLiveCourse Error: ",err);
    }
}


async function getFullDraftCourse(draftCourseId, client = pool){
    try{
        const courseDraft = await courseDraftServices.getDraftCourse(client, draftCourseId);
        const modulesDraft = await draftModuleLessonServices.getDraftModulesByCourse(client, draftCourseId);
        const moduleWithLessons = await Promise.all(modulesDraft.map(async (moduleDraft) => {
            const lessonsDraft = await draftModuleLessonServices.getDraftLessonsByModule(client, moduleDraft.id);
            return {
                ...moduleDraft,
                lessons: lessonsDraft
            }
        }));

        return {...courseDraft, modules: moduleWithLessons}
    } catch (err){
        throw new Error(err);
    }

}

async function mergeDraftWithLive(draftCourseId, userRole) {
    
    const client = await pool.connect();
    let committed = false;
    const quarantinedLessonFIles = [];
    
    try{
        await client.query("BEGIN");
        let liveCourse;
        
        const draftCourse = await courseDraftServices.getFullDraftCourse(client, draftCourseId);
        if (draftCourse.existing_course_id !== null){
            liveCourse = await getFullLiveCourse(client, draftCourse.existing_course_id);
            await client.query(
                `
                UPDATE lms.courses
                SET
                    title = $1,
                    description = $2,
                    price = $3
                WHERE id = $4 
                `, 
                [draftCourse.title, draftCourse.description, draftCourse.price, draftCourse.existing_course_id]
            ); 
        } else{
            const newLiveCourse = await courseServices.createCourse(
                client, 
                draftCourse.title, 
                draftCourse.description, 
                draftCourse.price, 
                draftCourse.instructor_id, 
                draftCourse.created_at, 
                draftCourse.updated_at
            );

            liveCourse = newLiveCourse;
        }



        const draftModuleWithLessons = draftCourse.modules;
        const liveModuleWithLessons = liveCourse.modules ?? [];
        
        const draftModuleIds = [];

        const liveModuleIds = liveModuleWithLessons.map(lmodule => lmodule.id);
        const liveLessons = liveModuleWithLessons.flatMap((module) => module.lessons);

        



        const draftLessonIds = [];

        const movedFiles = [];

        const moduleReorderList = [];

        let modulePosition = liveModuleWithLessons.length || 0;

        for (const module of draftModuleWithLessons){

            // new Module
            let moduleResult;
            if(module.existing_module_id === null){
                
                // const liveModules = await moduleServices.getModuleByCourse(client, liveCourse.id);
                moduleResult = await moduleServices.createModule(client, liveCourse.id, module.title, modulePosition);
                
                modulePosition++;

            } else{

                draftModuleIds.push(module.existing_module_id);
    
    
                moduleResult = await moduleServices.updateModule(client, module.existing_module_id, module.title);
            }


            const liveModuleId = moduleResult.id;

            moduleReorderList.push({
                id: liveModuleId,
                position: module.position
            })

            let lessonPosition;

            

            if (module.existing_module_id !== null) {
                const liveLessons = await lessonServices.getLessonByModuleId(
                    client,
                    module.existing_module_id
                );

                lessonPosition = liveLessons.length;
            } else {
                lessonPosition = 0;
            }

            const lessonReorderList = [];

            for (const draftLesson of module.lessons){


                let liveLesson;

                
                // move file
                let result;

                if (draftLesson.file_changed){
                    result = await draftModuleLessonServices.moveDraftFileToLive({
                        draftContentUrl: draftLesson.file_path,
                        liveCourseId: liveCourse.id,
                        liveModuleId: moduleResult.id
                    });
                }
                
                let oldLiveLesson;
                let livePath;

                
                
                if (draftLesson.existing_lesson_id === null){
                    liveLesson = await lessonServices.createLesson(client, moduleResult.id, draftLesson.title, lessonPosition, false, result.content_url);
                    livePath = null;

                    lessonPosition++;
                } else{

                    
                    draftLessonIds.push(draftLesson.existing_lesson_id)

                    oldLiveLesson = await lessonServices.getLessonById(client, draftLesson.existing_lesson_id);
                    livePath = oldLiveLesson.content_url;
                    liveLesson = await lessonServices.updateLesson(module.existing_module_id, draftLesson.existing_lesson_id, {title: draftLesson.title, is_preview: false});
                    if (draftLesson.file_changed){
                        await lessonServices.updateLessonFile(module.existing_module_id, draftLesson.existing_lesson_id, result.content_url);
                    }
                    
                }
                
                if (draftLesson.file_changed){
                    movedFiles.push({
                        id: liveLesson.id, 
                        draftPath: draftLesson.file_path, 
                        oldLivePath: livePath,
                        newLivePath: result.content_url
                    });
                }

                const liveLessonId = liveLesson.id;
                lessonReorderList.push({
                    id: liveLessonId,
                    position: draftLesson.position
                });
                
                
                

            }

            const currentModuleIdx = moduleReorderList.length - 1;
            const currentModule = moduleReorderList[currentModuleIdx];

            moduleReorderList[currentModuleIdx] = { ...currentModule, lessons: lessonReorderList};

            
        }

        const deletedModules = [];
        const deletedLessons = [];


        // delete modules
        for (const lModuleId of liveModuleIds){
            if (!draftModuleIds.includes(lModuleId)){
                const Modulelessons = await lessonServices.getLessonByModuleId(client, lModuleId);
                Modulelessons.map(lesson => deletedLessons.push(lesson));
                deletedModules.push(lModuleId);
                await moduleServices.deleteModule(client,lModuleId,userRole);
            }
        }

        if (liveLessons){
            // delete lessons
            for (const lLesson of liveLessons){
                if(!deletedModules.includes(lLesson.module_id) && !draftLessonIds.includes(lLesson.id)){   
                    deletedLessons.push(lLesson);       
                    await lessonServices.deleteLesson(client, lLesson.id,userRole);
                }
            }
        }

        // reordering Live modules and lessons
        await reorderOperation(client, moduleReorderList);


        // Delete files belonging to removed lessons/modules
        for (const lesson of deletedLessons) {
            try{
                // quarantine files
                const oldLessonFile = getSafeAbsolutePath(lesson.content_url);

                const safeFileName = path.basename(lesson.content_url);
                const uniqueName = `${Date.now()}-${crypto.randomBytes(16).toString("hex")}-${safeFileName}`


                //build paths
                const oldLessonFilePath = path.join(
                    BASE_DIR,
                    "courses",
                    "quarantine",
                    `course_${liveCourse.id}`,
                    `module_${lesson.module_id}`

                );

                await fs.promises.mkdir(oldLessonFilePath, {recursive: true});

                const relativePath = path.join(
                    "courses",
                    "quarantine",
                    `course_${liveCourse.id}`,
                    `module_${lesson.module_id}`,
                    uniqueName
                );

                const finalPath = path.join(BASE_DIR, relativePath);

                await fs.promises.rename(oldLessonFile,finalPath);


                quarantinedLessonFIles.push({
                    id: lesson.id,
                    qPath: relativePath,
                    lPath: lesson.content_url
                });

            } catch (cleanupError){
                console.error("Failed to delete removed lesson file: ", lesson.content_url, cleanupError);
                throw cleanupError;
            }
        }     
        await client.query("COMMIT");

        
        committed = true;

        // Delete old files replaced by new files
        for (const file of movedFiles) {

            if (file.oldLivePath) {
                try{
                    await fileServices.deleteFile(file.oldLivePath);

                } catch (cleanupError){
                    console.error("Failed to delete old live file: ", file.oldLivePath, cleanupError);
                }
            }
        }

        for (const file of quarantinedLessonFIles){
            try{
                await fileServices.deleteFile(file.qPath);
            } catch(err){
                console.error("Quarantine file deletion error: ", err);
            }
        }


        return liveCourse.id


    } catch (err){

        // ROLLBACK ONLY IF COMMIT DID NOT HAPPEN

        if (!committed){
            try{
                await client.query("ROLLBACK");
            } catch (rollbackError){
                console.error("Database rollback failed:", rollbackError);
            }

            // ROLLBACK FILE MOVEMENTS


            for (const file of movedFiles){
                // move path in live table back to draft. and add old livetable path to it again 
                try{
                    const draftAbsolutePath =  getSafeAbsolutePath(file.draftPath); //path.resolve(BASE_DIR, file.draftPath);
                    const newLiveAbsolutePath = getSafeAbsolutePath(file.newLivePath); //path.resolve(BASE_DIR, file.newLivePath);
    
                    // 1. New live file → draft
                    if (fs.existsSync(newLiveAbsolutePath)){
                        await fs.promises.mkdir(path.dirname(draftAbsolutePath), {recursive:true});
    
                        await fs.promises.rename(newLiveAbsolutePath, draftAbsolutePath);
                    }
    
    
                }catch (fileError){
                    console.error("Failed to rollback file movement:", file, fileError);
                }
            }

            for (const file of quarantinedLessonFIles){
                try{
                    const qAbsolutePath = getSafeAbsolutePath(file.qPath);
                    const lAbsolutePath = getSafeAbsolutePath(file.lPath);
    
                    if (fs.existsSync(qAbsolutePath)){
                        await fs.promises.mkdir(path.dirname(lAbsolutePath), {recursive: true});
    
                        await fs.promises.rename(qAbsolutePath, lAbsolutePath);

                       
                    }

                } catch (fileError){
                    console.error("Failed to rollback file movement:", file, fileError);
                }

            }

        }
        throw err;
    } finally{
        client.release();
    }
}

function getSafeAbsolutePath(relativePath) {
    const absolutePath = path.resolve(BASE_DIR, relativePath);

    const relative = path.relative(BASE_DIR, absolutePath);

    if (
        relative.startsWith("..") ||
        path.isAbsolute(relative)
    ) {
        throw new Error("Invalid storage path");
    }

    return absolutePath;
}

async function reorderOperation(client, reOrderList) {
    if (!Array.isArray(reOrderList)) {
        throw new Error("reorderList is required");
    }
    
    // 1. Temporarily shift ALL modules
    for (const module of reOrderList) {
        await client.query(
            `
            UPDATE lms.modules
            SET position = 1000 + position
            WHERE id = $1
            `,
            [module.id]
        );

        // 2. Temporarily shift lessons
        await client.query(
            `
            UPDATE lms.lessons
            SET position = 1000 + position
            WHERE module_id = $1
            `,
            [module.id]
        );

        // reorder lessons
        for (const lesson of module.lessons){

            await client.query(
                `
                UPDATE lms.lessons
                SET position = $1
                WHERE module_id = $2 AND id = $3
                RETURNING*
                `,
                [lesson.position, module.id, lesson.id]
            );
        }


    }

    // reorder modules
    for (const module of reOrderList){
        
        await client.query(
            `
            UPDATE lms.modules
            SET position = $1
            WHERE id = $2
            `,
            [module.position, module.id]
        );
    }
    
}