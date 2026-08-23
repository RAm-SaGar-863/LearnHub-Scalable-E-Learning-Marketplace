'use strict';

const db = require("../config/db");
const client = require("../config/redis");

const fileServices = require("./fileServices");
const lessonServices = require("./lessonServices");
const courseServices = require("./courseServices");

exports.createModule = async ({course_id, title, order_index}) => {
    const result = await db.query(
        `
        INSERT INTO lms.modules (course_id, title, order_index)
        VALUES ($1, $2, $3)
        RETURNING *
        `,
        [course_id, title, order_index]
    );

    return result.rows[0];
};

exports.getModuleByCourse = async (client = db, courseId) => {
    // console.log("i am courseId inside getModuleByCourse: ",courseId);
    const result = await client.query(
        `
        SELECT * FROM lms.modules
        WHERE course_id = $1
        ORDER BY order_index
        `,
        [courseId]
    );



    // console.log("priniting module: ", result);
    return result.rows
};

exports.getModuleById = async (client = db,module_id) => {
    const result = await client.query(
        `
        SELECT * FROM lms.modules
        WHERE id = $1
        `,
        [module_id]
    );

    return result.rows[0];
};

exports.getModulesCountByCourse = async (courseId, client = db) => {
    const query = `
        SELECT COUNT(*) AS total
        FROM lms.modules
        WHERE course_id = $1
    `;

    const result = await client.query(query, [courseId])

    return Number(result.rows[0].total);
}

exports.updateModule = async (client, moduleId, title) => {
    const result = await db.query(
        `
        UPDATE lms.modules
        SET title = $2
        WHERE id = $1
        RETURNING * 
        `,
        [moduleId, title]
    );
    return result.rows[0];
};

exports.movingUp = async (client, courseId, newIndex, oldIndex) => {
    const result = await client.query(
                `
                UPDATE lms.modules
                SET order_index = order_index + 1001
                WHERE course_id = $1
                AND order_index >= $2
                AND order_index < $3
                `,
                [courseId, newIndex, oldIndex]
            );

    return result
};


exports.movingDown = async (client, courseId, newIndex, oldIndex) => {
    const result = await client.query(
                `
                UPDATE lms.modules
                SET order_index = order_index + 999
                WHERE course_id = $1
                AND order_index > $2
                AND order_index <= $3
                `,
                [courseId, oldIndex, newIndex]
            );

    return result
};

// exports.changeOrder = async (client, courseId, moduleId, newIndex) => {
//     const result = await client.query(
//         `
//         UPDATE lms.modules
//         SET order_index = $3
//         WHERE course_id = $1 AND id = $2
//         `,
//         [courseId, moduleId, newIndex]
//     );

//     return result;
// };

exports.moveTargetModule = async (client, newIndex, moduleId) => {
    const result = await client.query(
            `UPDATE lms.modules 
             SET order_index = $1 
             WHERE id = $2`,
            [1000 + newIndex, moduleId]
        );

    return result;
};


exports.normalizeModuleIndex = async (client, courseId) => {
    const result = await client.query(
            `
            WITH ordered AS (
                SELECT id,
                       ROW_NUMBER() OVER (ORDER BY order_index) - 1 AS new_index
                FROM lms.modules
                WHERE course_id = $1
            )
            UPDATE lms.modules m
            SET order_index = o.new_index
            FROM ordered o
            WHERE m.id = o.id
            `,
            [courseId]
        );

    return result;
};


exports.reorderEntity = async ({
    client,
    table,
    scopeColumn,
    scopeId,
    entityId,
    newIndex
}) => {

    // 🔒 1. Lock target row (prevents race conditions)
    const res = await client.query(
        `
        SELECT order_index 
        FROM ${table}
        WHERE id = $1 AND ${scopeColumn} = $2
        FOR UPDATE
        `,
        [entityId, scopeId]
    );

    if (!res.rows.length) {
        throw new Error("Entity not found");
    }

    const oldIndex = res.rows[0].order_index;

    // 🔢 2. Get total count (for bounds)
    const countRes = await client.query(
        `SELECT COUNT(*) FROM ${table} WHERE ${scopeColumn} = $1`,
        [scopeId]
    );

    const total = parseInt(countRes.rows[0].count);
    const maxIndex = total - 1;

    // 🧱 3. Normalize newIndex bounds
    let targetIndex = parseInt(newIndex);

    if (isNaN(targetIndex)) {
        throw new Error("Invalid order_index");
    }

    if (targetIndex < 0) targetIndex = 0;
    if (targetIndex > maxIndex) targetIndex = maxIndex;

    if (targetIndex === oldIndex) {
            if (targetIndex === oldIndex) {
                // 👉 still return full list (important for frontend consistency)
                const modules = await client.query(
                    `SELECT * FROM ${table}
                    WHERE ${scopeColumn} = $1
                    ORDER BY order_index`,
                    [scopeId]
                );

                return modules.rows;
            }
    }

    // ⚡ 4. Differential reorder (single atomic update)
    await client.query(
        `
        UPDATE ${table}
        SET order_index = CASE
            -- 🎯 Move target
            WHEN id = $1 THEN $3

            -- 🔽 Moving DOWN
            WHEN order_index > $2 AND order_index <= $3 THEN order_index - 1

            -- 🔼 Moving UP
            WHEN order_index >= $3 AND order_index < $2 THEN order_index + 1

            --  Others unchanged
            ELSE order_index
        END
        WHERE ${scopeColumn} = $4
        `,
        [entityId, oldIndex, targetIndex, scopeId]
    );

    const modules = await client.query(
        `
        SELECT *
        FROM ${table}
        WHERE ${scopeColumn} = $1
        ORDER BY order_index
        `,
        [scopeId]
    );

    return modules.rows;
};

exports.bulkReorderModules = async (courseId, reorderList) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        // 1. Extract IDs
        const ids = reorderList.map(item => item.id);

        // 2. Validate all IDs belong to module
        const result = await client.query(
            `
            SELECT id FROM lms.modules
            WHERE module_id = $1 AND id = ANY($2)
            `,
            [courseId, ids]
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
            UPDATE lms.modules
            SET order_index = order_index + 1000
            WHERE course_id = $1
            `,
            [courseId]
        );

        // 5. Apply frontend order
        for (const item of reorderList) {
            await client.query(
                `
                UPDATE lms.modules
                SET order_index = $1,
                WHERE id = $2 AND course_id = $3
                `,
                [item.order_index, item.id, courseId]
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


exports.deleteModule = async (client, moduleId, userRole) => {
    const error = {};
    try{
        //1. Get Lesson
        const module = await exports.getModuleById(client, moduleId);
        if(!module){
            error.message = "module not found";
            error.statusCode = 404;
            throw error;
        }

        //2. Get Course
        const course = await courseServices.getCourseById(client, module.course_id);
        if(!course){
            error.message = "course not found";
            error.statusCode = 404;
            throw error;
        }

        if ("admin" !== String(userRole)){
            error.message = "Not Allowed";
            error.statusCode = 403;
            throw error;            
        }

        const oldIndex = module.order_index;
        const courseId = module.course_id;

        //3. Fetech lessons 
        const moduleLessons = await client.query(
            `
            SELECT content_url FROM lms.lessons
            WHERE module_id = $1
            `,
            [moduleId]
        );

        //4. Delete module (lessons auto delete)
        await client.query(
            `DELETE FROM lms.modules WHERE id = $1`,
            [moduleId]
        );

        // 5. Shift remaining modules
        await client.query(
            `
            UPDATE lms.modules
            SET order_index = order_index - 1
            WHERE course_id = $1 AND order_index > $2
            `,
            [courseId, oldIndex]
        );


        // //6. Deleteing all lessons of module
        // for (const lesson of moduleLessons.rows) {
        //     await fileServices.deleteFile(lesson.content_url);
        // }

    }catch (err){
        throw err;
    } 
};
