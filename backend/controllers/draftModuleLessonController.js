'use strict';

const draftModuleLessonServices = require("../services/draftModuleLessonServices");

exports.editDraftModule = async (req, res) => {
    try{
        const moduleId = req.params.id;
        const {title} = req.body;

        if (req.body.order_index !== undefined) {
            return res.status(400).json({
                message: "Use reorder API to change order_index"
            });
        }

        const draftModule = await draftModuleLessonServices.getDraftModuleById(moduleId);
        if (!draftModule){
            return res.status(404).json({message: "module not found"});
        }
        console.log("courseId: ", draftModule.draft_course_id);
        const draftCourse = await draftModuleLessonServices.getCourseById(draftModule.draft_course_id)
        if (!draftCourse){
            return res.status(404).json({message: "course not found"});
        }

        // Check Instructor OwnerShip
        if (draftCourse.instructor_id !== req.user.id){
            return res.status(403).json({message: "Not Allowed"});
        }

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        const updateModule = await draftModuleLessonServices.updateModule(moduleId, title); 

        return res.status(200).json({message: "module updated", data: updateModule});

    } catch(err){
        console.log("Update Module error: ", err);
        return res.status(500).json({message: "Internal Server Error"});
    }
};

exports.deleteModuleController = async (req, res) => {
    try {
        const draftModuleId = req.params.id;

        const draftModule = draftModuleLessonServices.getDraftModuleById(draftModuleId);

        // Authorization
        if ("admin" !== req.user.role) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        await draftModuleLessonServices.deleteDraftModule(draftModule.draft_course_id, draftModuleId, req.user.role);



        return res.status(200).json({
            message: "Module deleted successfully"
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            message: err.message || "Internal Server Error"
        });
    }
};

exports.editDraftLesson = async (req, res) => {
    try{

        const draftLessonId = req.params.id;
        const {title} = req.body;

        const draftLesson = draftModuleLessonServices.getDraftLessonById(draftLessonId);
        if (!draftLesson){
            return res.status(404).json({message: "draft Lesson not found"});
        }

        const updatedLesson = await draftModuleLessonServices.updateDraftLesson(draftLesson.draft_module_id, draftLessonId, title);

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

        const draftLesson = await draftModuleLessonServices.getDraftLessonById(draftLessonId);
        if (!draftLesson){
            return res.status(404).json({success: false, message: "draft lesson not found"});
        }

        const draftModule = await draftModuleLessonServices.getDraftModuleById(draftLesson.draft_module_id);
        if (!draftModule){
            return res.status(404).json({success: false, message: "draft module not found"});
        }

        const draftCourse = await draftModuleLessonServices.getCourseById(draftModule.draft_course_id);
        if (!draftCourse){
            return res.status(404).json({success: false, message: "draft course not found"});
        }

        if (draftCourse.instructor_id !== req.user.id){
            return req.status(403).jason({success: false, message: "Not allowed"});
        }

        await draftModuleLessonServices.updateDraftLessonFile(draftLessonId, draftCourse.id, draftModule.id, {...req.file, tempPath: req.file.path} );





    } catch (err){
        console.error("updateDraftLesson Error:", err);
        return res.status(500).json({
            message: err.message || "Internal Server Error"
        });
    }
}
