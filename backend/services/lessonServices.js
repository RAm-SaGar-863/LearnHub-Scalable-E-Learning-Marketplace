'use strict';

const db = require("../config/db");
const courseServices = require("./courseServices");
const fileServices = require("./fileServices");


exports.createLesson = async ({module_id, title,order_index, is_preview, content_url}) => {
    const result = await db.query(
        `
        INSERT INTO lms.lessons (module_id, title, order_index, is_preview, content_url)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
        `,
        [module_id, title,order_index, is_preview, content_url]
    );

    return result.rows[0];
}; 

exports.getLessonByModuleId = async (id, client = db) => {
    const lessons = await client.query(
        `
        SELECT * FROM lms.lessons
        WHERE module_id = $1
        ORDER BY order_index
        `,
        [id]
    );

    return lessons.rows;
};

exports.getCourseByModuleId = async (module_id, client = db) => {
    const module = await client.query(
        `
        SELECT * FROM lms.modules
        WHERE id = $1
        `,
        [module_id]
    );

    if (module.rowCount === 0) {
        throw new Error("Module not found");
    };

    const moduleData = module.rows[0];

    const result = await courseServices.getCourseById(moduleData.course_id);
    return result
}

exports.getLessonById = async (client = db, id) => {
    const lesson = await client.query(
        `
        SELECT * FROM lms.lessons
        WHERE id = $1
        `,
        [id]
    );

    return lesson.rows[0];
}

exports.getLessonCountByModule = async (moduleId, client = db) => {
    const query = `
        SELECT COUNT(*) AS total
        FROM lms.lessons
        WHERE module_id = $1
    `;

    const result = await client.query(query, [moduleId])

    return Number(result.rows[0].total);
}

exports.updateLesson = async (client, moduleId,lessonId, updateData) => {
    const result = await client.query(
        `
        UPDATE lms.lessons
        SET title = $1, is_preview = $2
        WHERE module_id = $3 AND id = $4
        RETURNING *
        `,
        [updateData.title, updateData.is_preview, moduleId, lessonId]
    );

    if (result.rows.length === 0) {
        throw new Error("Lesson not found or not updated");
    }

    return result.rows[0]
};

exports.updateLessonFile = async (client, moduleId,lessonId, content_url) => {
    const result = await client.query(
        `
        UPDATE lms.lessons
        SET content_url = $1
        WHERE module_id = $2 AND id = $3
        RETURNING *
        `,
        [content_url, moduleId, lessonId]
    );

    if (result.rows.length === 0) {
        throw new Error("Lesson not found or not updated");
    }

    return result.rows[0]
};


exports.movingUp = async (client, moduleId, newIndex, oldIndex) => {
    const result = await client.query(
        `
        UPDATE lms.lessons
        SET order_index = order_index + 1
        WHERE module_id = $1
        AND order_index >= $2
        AND order_index < $3
        `
        [moduleId, newIndex, oldIndex]
    );

    return result
};


exports.movingDown = async (client, moduleId, newIndex, oldIndex) => {
    const result = await client.query(
        `
        UPDATE lms.lessons
        SET order_index = order_index - 1
        WHERE module_id = $1
        AND order_index > $2
        AND order_index <= $3
        `
        [moduleId, newIndex, oldIndex]
    );

    return result
};

exports.changeOrder = async (client, moduleId, lessonId, newIndex) => {
    const result = await client.query(
        `
        UPDATE lms.lessons
        SET order_index = $3
        WHERE module_id = $1 AND id = $2
        `,
        [moduleId, lessonId, newIndex]
    );

    return result;
};



exports.bulkReorderLessons = async (moduleId, reorderList) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        // 1. Extract IDs
        const ids = reorderList.map(item => item.id);

        // 2. Validate all IDs belong to module
        const result = await client.query(
            `
            SELECT id FROM lms.lessons
            WHERE module_id = $1 AND id = ANY($2)
            `,
            [moduleId, ids]
        );

        if (result.rows.length !== ids.length) {
            throw new Error("Invalid lesson IDs");
        }

        // 3. Validate order_index range & uniqueness
        const orderIndexes = reorderList.map(i => i.order_index);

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
            UPDATE lms.lessons
            SET order_index = order_index + 1000
            WHERE module_id = $1
            `,
            [moduleId]
        );

        // 5. Apply frontend order
        for (const item of reorderList) {
            await client.query(
                `
                UPDATE lms.lessons
                SET order_index = $1,
                    updated_at = NOW()
                WHERE id = $2 AND module_id = $3
                `,
                [item.order_index, item.id, moduleId]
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


exports.deleteLesson = async (client, lessonId, userRole) => {
    try{
        //1. Get Lesson
        const lesson = await exports.getLessonById(lessonId, client);
        if(!lesson){
            throw new Error("lesson not found");
        }

        //2. Get Course
        const course = await exports.getCourseByModuleId(lesson.module_id, client);
        if(!course){
            throw new Error("course not found");
        }

        if ("admin" !== userRole){
            throw new Error("Not allowed");
        }

        const oldIndex = lesson.order_index;
        const moduleId = lesson.module_id;

        
        const lesson_content_url = lesson.content_url;
        

        //3. Delete lesson
        await client.query(
            `
            DELETE FROM lms.lessons
            where id = $1
            `,
            [lessonId]
        );

        //4. renumber lessons
        await client.query(
            `
            UPDATE lms.lessons
            SET order_index = order_index - 1
            WHERE module_id = $1 AND order_index > $2
            `,
            [moduleId, oldIndex]
        );
        

        // //5. Delete file
        // await fileServices.deleteFile(lesson_content_url);
        
    }catch (err){
        throw err;
    } 
};


exports.markComplete = async (userId, lessonId) => {
    await db.query(
        `
        INSERT INTO lms.lesson_progress (user_id, lesson_id, is_completed, completed_at)
        VALUES ($1, $2, TRUE, NOW())
        ON CONFLICT (user_id, lesson_id)
        DO UPDATE SET 
            is_completed = TRUE,
            completed_at = NOW(),
            updated_at = NOW();
        `,
        [userId, lessonId]
    );
};