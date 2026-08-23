'use strict';

const path = require("path");
const fs = require("fs");

const lessonServices = require("../services/lessonServices");
const fileServices = require("../services/fileServices");
const moduleServices = require("../services/moduleServices");

exports.lessonCreation = async (req, res) => {
    try {

        let metadata;

        // console.log("metadata 1:", req.body.metadata);

        try {
            metadata = JSON.parse(req.body.metadata);
        } catch (err) {
            return res.status(400).json({ error: "Invalid metadata JSON" });
        }

        // console.log("metadata: ", metadata);
        const {module_id, title, is_preview} = metadata;

        if (!module_id || !title){
            console.log('module id', module_id);
            console.log('title', title);

            return res.status(400).json({ message: "Missing required fields" });
        }

        // Check instructor ownership
        const course = await lessonServices.getCourseByModuleId(module_id);
        if (!course){
            return res.status(404).json({message: "Course Not Found"});
        }

        if (String(course.instructor_id) !== String(req.user.id)){
            return res.status(403).json({message: "Not allowed"});
        }

        if (!req.file){
            return res.status(400).json({message: "File is required"});
        }

        if (req.user.role !== "instructor"){
            return res.status(401).json({success: false, message: "not allowed"});
        }

        const lessonCount = await lessonServices.getLessonCountByModule(module_id);

        // file path
                // 🔥 Extract data here
        const fileData = {
            tempPath: req.file.path,
            filename: req.file.filename,
            courseId: course.id,
            moduleId: module_id
        };

        // 🔥 Call service
        const lesson = await fileServices.createLessonWithFile({
            title,
            module_id,
            order_index: lessonCount,
            is_preview: is_preview ?? false,
            fileData
        });

        console.log("lesson creation:", lesson);
        res.status(200).json(lesson);

    }catch (err){
        console.error("createLesson Error: ", err);
        return res.status(500).json("Error Creating Lesson");
    }
}


exports.fetchLesson = async (req, res) => {

    try {
        
        console.log(req.params.id);
        console.log(req.params);
        const lesson =
            await lessonServices
                .getLessonById(
                    req.params.lessonId
                );

        if (!lesson) {

            return res.status(404).json({
                message:
                    "Lesson not found"
            });
        }

        res.json(lesson);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            message:
                "Internal Server Error"
        });
    }
};


exports.fetchLessons =  async (req, res) => {
    try{
        const {moduleId} = req.params;
        const lessons = await lessonServices.getLessonByModuleId(moduleId);

        // if(!lessons || lessons.length === 0){
        //     return res.status(404).json({message: "Lesson not found"});
        // }

        res.status(200).json(lessons || []);
    } catch (err){
        console.error("fetchLessons Error: ", err);
        return res.status(500).json({message: "error fetching lessons"});
    }
}




exports.updateFile = async (req, res) => {
    let newPath;

    try{
        const lessonId = req.params.lessonId;
        console.log("lesson ID: ", lessonId);

        const lesson = await lessonServices.getLessonById(lessonId);
        if (!lesson){
            return res.status(404).json({message: "Lesson not found"});
        }

        console.log("module ID: ", lesson.module_id);

        const course = await lessonServices.getCourseByModuleId(lesson.module_id);
        if (!course){
            return res.status(404).json({message: "Course not found"});
        }

        // Check instructor ownership (Instructor should ONLY upload to THEIR course)
        if (course.instructor_id !== req.user.id){
            return res.status(403).json({message: "Not Allowed"});
        }

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        let updatedPath = lesson.content_url;

        // If new file uploaded → replace old file
        if (req.file){
            newPath = await fileServices.processingAndStoreingFile(
                {
                    tempPath: req.file.path,
                    filename: req.file.filename
                },
                lesson.module_id

            );

            updatedPath = newPath.normalizedPath;
            
            await lessonServices.updateLessonFile(lesson.module_id, lessonId, updatedPath);

            if (req.file){
                const baseDir = path.resolve(__dirname, "../../private_storage");
                const oldPath = path.resolve(baseDir, lesson.content_url);
    
                if (oldPath.startsWith(baseDir) && fs.existsSync(oldPath)) {
                    fs.unlinkSync(oldPath);
                }
            }
            
        }

        res.status(200).json({message: "Lesson updated successfully"});


    } catch (err){
        // Rollback new file if DB Fails
        if (newPath?.absolutePath){
            try{
                await fs.promises.unlink(newPath.absolutePath);
            } catch {}
        }
        console.error("Update error: ", err);

        return res.status(500).json({
            message: "Internal Server Error"
        });
    }
};


exports.updateLessonMataData = async (req, res) => {
    try{
        const lessonId = req.params.lessonId;

        const {title, is_preview} = req.body;
        console.log(req.body);
    

        if (req.body.order_index !== undefined) {
            return res.status(400).json({
                message: "Use reorder API to change order_index"
            });
        }

        const lesson = await lessonServices.getLessonById(lessonId);
        if (!lesson){
            return res.status(404).json({message: "module not found"});
        }

        const course = await lessonServices.getCourseByModuleId(lesson.module_id);
        if (!course){
            return res.status(404).json({message: "course not found"});
        }

        // Check Instructor OwnerShip
        if (course.instructor_id !== req.user.id){
            return res.status(403).json({message: "Not Allowed"});
        }

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        let updateData = {};

        if (title !== undefined) updateData.title = title;
        if (is_preview !== undefined) {
            updateData.is_preview = is_preview;
        }else{
            updateData.is_preview = lesson.is_preview;
        }


        const updateLesson = await lessonServices.updateLesson(lesson.module_id,lessonId, updateData); 

        return res.status(200).json({message: "lesson updated", data: updateLesson});

    } catch(err){
        console.log("Update Module error: ", err);
        return res.status(500).json({message: "Internal Server Error"});
    }
};


exports.reOrderLesson = async (req, res) => {
    try{
        const lessonId = req.params.id;
        const {order_index} = req.body;

        if (order_index === undefined || isNaN(order_index)) {
            return res.status(400).json({ message: "Invalid order_index" });
        }

        const lesson = await lessonServices.getLessonById(lessonId);
        if (!lesson){
            return res.status(404).json({message: "module not found"});
        }

        const course = await lessonServices.getCourseByModuleId(lesson.module_id);
        if (!course){
            return res.status(404).json({message: "course not found"});
        }

        // Check Instructor OwnerShip
        if (course.instructor_id !== req.user.id){
            return res.status(403).json({message: "Not Allowed"});
        }

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        const client = await db.connect();
        const newIndex = order_index;

        try{
            await client.query("BEGIN");

            const reOrdredLessons = await moduleServices.reorderEntity({
                client,
                table: "lms.lessons",
                scopeColumn: "module_id",
                scopeId: lesson.module_id,
                entityId: lessonId,
                newIndex
            });
            
            // // Efficient count
            // const countResult = await client.query(
            //     `SELECT COUNT(*) FROM lms.lessons WHERE module_id = $1`,
            //     [lesson.module_id]
            // );

            // const totalModules = parseInt(countResult.rows[0].count);
            // const maxIndex = totalModules - 1;
    
            // let newIndex = parseInt(order_index);
            // const oldIndex = lesson.order_index;
                
            // // Normalize (0-based)
            // if (newIndex < 0){
            //     newIndex = 0;
            // }else if (newIndex > maxIndex){
            //     newIndex = maxIndex;
            // }
            
            // if (newIndex === oldIndex){
            //     await client.query("ROLLBACK");

            //     return res.status(200).json({message: "No change needed"});
            // }

            // // Shift logic
            // if (newIndex < oldIndex){
            //     await lessonServices.movingUp(client, lesson.module_id, newIndex, oldIndex);
            // } else{
            //     await lessonServices.movingDown(client, lesson.module_id, newIndex, oldIndex);
            // }

            // // Update target
            // await lessonServices.changeOrder(client, lesson.module_id, lessonId, newIndex);
            
            await client.query("COMMIT");

            return res.status(200).json({success: true, message: "Reordered Successfully", data: reOrdredLessons});

        }catch (err){
            await client.query("ROLLBACK");
            console.error("Reorder error: ", err);
            throw err;
        } finally {
            client.release();
        }


    } catch(err){
        console.log("Update Module error: ", err);
        return res.status(500).json({message: "Internal Server Error"});
    }
};


exports.bulkReorderLessons = async (req, res) => {
    try {
        const { moduleId, reorderList } = req.body;

        if (!moduleId || !Array.isArray(reorderList)) {
            return res.status(400).json({ message: "Invalid input" });
        }

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        await lessonServices.bulkReorderLessons(moduleId, reorderList);

        return res.status(200).json({
            message: "Lessons reordered successfully"
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            message: err.message || "Internal Server Error"
        });
    }
};


exports.deleteLessonController = async (req, res) => {
    try {
        const lessonId = req.params.id;

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        await lessonServices.deleteLesson(lessonId, req.user.id);

        return res.status(200).json({
            message: "Lesson deleted successfully"
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            message: err.message || "Internal Server Error"
        });
    }
};

exports.markLessonComplete = async (req, res) => {
    const lessonId = req.params.id;
    const userId = req.user.id;

    await progressServices.markComplete(userId, lessonId);

    res.json({ message: "Lesson marked as complete" });
};