'use strict';

const draftModuleLessonServices = require("../services/draftModuleLessonServices");

exports.editDraftModule = async (req, res) => {
    try{
        const moduleId = req.params.id;
        const {title} = req.body;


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

exports.OrderModules = async (req, res) => {
    try{
        const draftCourseId = req.params.id;
        const {reorderedModuleList} = req.body;

        if (!reorderedModuleList){
            return res.status(400).json({success: false, message: "reorder data is required"});
        }

        await draftModuleLessonServices.reorderModules(draftCourseId, reorderedModuleList);

        return res.status(200).json({success: true, message: "reOrdered draft Modules successfully"});

    } catch(err){
        console.error("Draft Module Reorder Error: ", err);
        return res.status(500).json({success: false, message: "failed to reorder draft modules"});
    }
}

exports.OrderLessons = async (req, res) => {
    try{
        const draftModuleId = req.params.id;
        const {reorderedLessonList} = req.body;

        if (!reorderedLessonList){
            return res.status(400).json({success: false, message: "reorder data is required"});
        }

        await draftModuleLessonServices.reorderLessons(draftModuleId, reorderedLessonList);

        return res.status(200).json({success: true, message: "reOrdered draft Lessons successfully"});

    } catch(err){
        console.error("Draft Lesson Reorder Error: ", err);
        return res.status(500).json({success: false, message: "failed to reorder draft lessons"});
    }
}

exports.deleteModuleController = async (req, res) => {
    try {
        const draftModuleId = req.params.id;

        const draftModule = draftModuleLessonServices.getDraftModuleById(draftModuleId);

        // Authorization
        // if ("admin" !== req.user.role) {
        //     return res.status(403).json({ message: "Unauthorized" });
        // }


        await draftModuleLessonServices.deleteDraftModule(draftModule.draft_course_id, draftModuleId, req.user.id);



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

        const draftModule = await draftModuleLessonServices.getDraftModuleById(draftLesson.draft_module_id);
        const draftCourse = await draftModuleLessonServices.getCourseById(draftModule.draft_course_id);
        if (!draftCourse){
            return res.status(404).json({success: false, message:"Draft Course Not Found"});
        }        

        if (draftCourse.instructor_id !== req.user.id){
            return res.status(403).json({success: false, message: "Not allowed"});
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

        await draftModuleLessonServices.deleteDraftLesson(lessonId, req.user.id);

        return res.status(200).json({success: true, message: "Successfully deleted the draft lesson"})


    } catch (err){
        console.error("Draft Lesson deletion error: ", err);
        
        return res.status(500).json({success: false, message: "failed to delete draft file"});
    }
}
