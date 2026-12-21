'use strict';

const draftModuleServices = require("../services/draftModuleServices");
const draftLessonServices = require("../services/draftLessonServices");
const draftCourseServices = require("../services/draftCourseServices");

const db = require("../config/db");



exports.draftLessonCreation = async (req, res) => {
    try {
        const { moduleId, title, is_preview } = req.body;

        if (!moduleId || !title?.trim()) {
            return res.status(400).json({
                success: false,
                message: "moduleId and title are required"
            });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "PDF file is required"
            });
        }

        const draftModule =
            await draftModuleServices.getDraftModuleById(moduleId);

        if (!draftModule) {
            return res.status(404).json({
                success: false,
                message: "Draft module not found"
            });
        }

        const draftCourse =
            await draftCourseServices.getDraftCourse(
                draftModule.course_draft_id
            );

        if (!draftCourse) {
            return res.status(404).json({
                success: false,
                message: "Draft course not found"
            });
        }

        if (req.user.role !== "instructor") {
            return res.status(403).json({
                success: false,
                message: "Unauthorized"
            });
        }

        if (String(draftCourse.instructor_id) !== String(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "Not allowed"
            });
        }

        const lessonCount =
            await draftLessonServices.getDraftLessonsCountByModule(moduleId);

        const fileData = {
            tempPath: req.file.path,
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimetype: req.file.mimetype,
            size: req.file.size
        };

        const newDraftLesson =
            await fileServices.createDraftLessonWithFile({
                draftModuleId: moduleId,
                oldLessonId: null,
                title: title.trim(),
                position: lessonCount,
                isPreview: is_preview === true || is_preview === "true",
                fileData
            });

        return res.status(201).json({
            success: true,
            message: "New draft lesson created",
            data: newDraftLesson
        });

    } catch (err) {
        console.error("Draft lesson creation error:", err);

        return res.status(500).json({
            success: false,
            message: "Error in creating draft lesson."
        });
    }
};




exports.OrderLessons = async (req, res) => {
    try{
        const draftModuleId = req.params.id;
        const {reorderedLessonList} = req.body;

        if (!reorderedLessonList){
            return res.status(400).json({success: false, message: "reorder data is required"});
        }

        await draftLessonServices.reorderLessons(draftModuleId, reorderedLessonList);

        return res.status(200).json({success: true, message: "reOrdered draft Lessons successfully"});

    } catch(err){
        console.error("Draft Lesson Reorder Error: ", err);
        return res.status(500).json({success: false, message: "failed to reorder draft lessons"});
    }
}




exports.editDraftLesson = async (req, res) => {
    try{

        const draftLessonId = req.params.id;
        const {title} = req.body;

        const draftLesson = draftLessonServices.getDraftLessonById(draftLessonId);
        if (!draftLesson){
            return res.status(404).json({message: "draft Lesson not found"});
        }

        const draftModule = await draftModuleServices.getDraftModuleById(draftLesson.draft_module_id);
        const draftCourse = await draftCourseServices.getDraftCourse(draftModule.draft_course_id);
        if (!draftCourse){
            return res.status(404).json({success: false, message:"Draft Course Not Found"});
        }        

        if (draftCourse.instructor_id !== req.user.id){
            return res.status(403).json({success: false, message: "Not allowed"});
        }

        const updatedLesson = await draftLessonServices.updateDraftLesson(draftLesson.draft_module_id, draftLessonId, title);

        return res.status(200).json({success: true, data: updatedLesson});


    } catch (err){
        console.error("updateDraftLesson Error:", err);
        return res.status(500).json({
            message: err.message || "Internal Server Error"
        });
    }
}


exports.modifyDraftLessonFile = async (req, res) => {
    try{
        const draftLessonId = req.params.id;

        const draftLesson = await draftLessonServices.getDraftLessonById(draftLessonId);
        if (!draftLesson){
            return res.status(404).json({success: false, message: "draft lesson not found"});
        }

        const draftModule = await draftModuleServices.getDraftModuleById(draftLesson.draft_module_id);
        if (!draftModule){
            return res.status(404).json({success: false, message: "draft module not found"});
        }

        const draftCourse = await draftCourseServices.getDraftCourse(draftModule.draft_course_id);
        if (!draftCourse){
            return res.status(404).json({success: false, message: "draft course not found"});
        }

        if (draftCourse.instructor_id !== req.user.id){
            return req.status(403).jason({success: false, message: "Not allowed"});
        }

        await draftLessonServices.updateDraftLessonFile(draftLessonId, draftCourse.id, draftModule.id, {...req.file, tempPath: req.file.path} );

        return res.status(200).json({success: true, message: "successfully modified the draft lesson file"});

    } catch (err){
        console.error("updateDraftLesson Error:", err);
        return res.status(500).json({
            message: err.message || "Internal Server Error"
        });
    }
}



exports.removeDraftLesson = async (req, res) => {
    try{
        const lessonId = req.params.id;

        if (!lessonId){
            return res.status(400).json({success: false, message: "lesson id not prestent"});
        }

        await draftLessonServices.deleteDraftLesson(lessonId, req.user.id);

        return res.status(200).json({success: true, message: "Successfully deleted the draft lesson"})


    } catch (err){
        console.error("Draft Lesson deletion error: ", err);
        
        return res.status(500).json({success: false, message: "failed to delete draft file"});
    }
}

