'use strict';

const draftModuleServices = require("../services/draftModuleServices");
const draftCourseServices = require("../services/draftCourseServices");

const db = require("../config/db");


exports.draftModuleCreation = async (req, res) => {
    try{
        const {courseId, title} = req.body;
        const draftCourseId = courseId;

        if (!draftCourseId || !title?.trim()){
            return res.status(400).json({success: false, message: "draftCourseId and title are required"})
        }

        const draftCourse = await draftCourseServices.getDraftCourse(draftCourseId);

        if (!draftCourse){
            return res.status(404).json({success: false, message: "Course Not Found"});
        }
        // Authorization
        if ("instructor" !== req.user.role) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        
        if (draftCourse.instructor_id !== req.user.id){
            return res.status(403).json({success: false, message: "Not Allowed"});
        }

        const draftModuleCount = await draftModuleServices.getDraftModulesCountByCourse(draftCourseId) || 0;
        console.log(draftModuleCount);

        const draftModule = await draftModuleServices.insertDraftModule({
            draftCourseId,
            oldModuleId: null,
            title,
            position: draftModuleCount
        });




        res.status(201).json({success: true, message: "draft module created", data: draftModule});
    }catch (err){
        console.error("createModule Error: ", err);
        return res.status(500).json({message: "Error creating module"});
    }
}


exports.editDraftModule = async (req, res) => {
    try{
        const moduleId = req.params.id;
        const {title} = req.body;


        const draftModule = await draftModuleServices.getDraftModuleById(moduleId);
        if (!draftModule){
            return res.status(404).json({message: "module not found"});
        }
        console.log("courseId: ", draftModule.course_draft_id);
        const draftCourse = await draftCourseServices.getDraftCourse(draftModule.course_draft_id)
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

        const updateModule = await draftModuleServices.updateDraftModule(moduleId, title); 

        res.status(200).json({message: "module updated", data: updateModule});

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

        await draftModuleServices.reorderModules(draftCourseId, reorderedModuleList);

        res.status(200).json({success: true, message: "reOrdered draft Modules successfully"});

    } catch(err){
        console.error("Draft Module Reorder Error: ", err);
        return res.status(500).json({success: false, message: "failed to reorder draft modules"});
    }
}


exports.deleteModuleController = async (req, res) => {
    try {
        const draftModuleId = req.params.id;

        const draftModule = draftModuleServices.getDraftModuleById(draftModuleId);

        // Authorization
        // if ("admin" !== req.user.role) {
        //     return res.status(403).json({ message: "Unauthorized" });
        // }


        await draftModuleServices.deleteDraftModule(draftModule.draft_course_id, draftModuleId, req.user.id);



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
