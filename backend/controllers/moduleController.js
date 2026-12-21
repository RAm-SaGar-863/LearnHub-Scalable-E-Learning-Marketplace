'use strict';

const moduleServices = require("../services/moduleServices");
const courseServices = require("../services/courseServices");
const db = require("../config/db");

exports.moduleCreation = async (req, res) => {
    try{
        const {courseId, title} = req.body;
        const course = await courseServices.getCourseById(courseId);

        if (!course){
            return res.status(404).json({message: "Course Not Found"});
        }

        if (course.instructor_id !== req.user.id){
            return res.status(403).json({message: "Not Allowed"});
        }

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        const moduleCount = await moduleServices.getModulesCountByCourse(courseId);
        console.log(moduleCount);

        const module = await moduleServices.createModule({
            course_id: courseId,
            title,
            order_index: moduleCount
        });


        res.status(200).json(module);
    }catch (err){
        console.error("createModule Error: ", err);
        return res.status(500).json({message: "Error creating module"});
    }
}


exports.fetchModules = async (req, res) => {
    try{
        const {courseId} = req.params;
        console.log("courseId: ", courseId);
        const modules = await moduleServices.getModuleByCourse(courseId);

        if(!modules){
            return res.status(404).json({message: "modules not found"});
        }

        return res.status(200).json(modules);
    } catch(err){
        console.log("getmoduleByCourse Error: ", err);
        return res.status(500).json({message: "Error fetching modules"});
    }
};


exports.updateModule = async (req, res) => {

    const error = {};

    try{
        const moduleId = req.params.id;
        const {title} = req.body;

        if (req.body.order_index !== undefined) {
            error.message = "order_index is undefined";
            error.statusCode = 403;
            throw error;
        }

        const module = await moduleServices.getModuleById(moduleId);
        if (!module){
            error.message = "module not found";
            error.statusCode = 404
            throw error
        }
        console.log("courseId: ", module.course_id);
        const course = await courseServices.getCourseById(module.course_id);
        if (!course){
            error.message = "course not found";
            error.statusCode = 404;
            throw error;
        }

        // Authorization
        if ("admin" !== req.user.role){
            error.message = "Not Allowed";
            error.statusCode = 403
            throw error;
        }

        const updateModule = await moduleServices.updateModule(moduleId, title); 

        return res.status(200).json({message: "module updated", data: updateModule});

    } catch(err){
        return res.status(err.statusCode || 500).json({message: err.message});
    } 
};



exports.reOrderModule = async (req, res) => {
    const client = await db.connect();

    try {
        const moduleId = req.params.moduleId;
        const { order_index } = req.body;
        

        const module = await moduleServices.getModuleById(moduleId);
        if (!module){
            return res.status(404).json({success: false, message: "module not found"});
        }

        if (order_index === undefined || isNaN(order_index)) {
            return res.status(400).json({ message: "Invalid order_index" });
        }

        const newIndex = order_index;

        await client.query("BEGIN");

        const reOrdredModules = await moduleServices.reorderEntity({
            client,
            table: "lms.modules",
            scopeColumn: "course_id",
            scopeId: module.course_id,
            entityId: moduleId,
            newIndex
        });
       
        await client.query("COMMIT");

        return res.json({ success: true, message: "Reordered successfully" , data: reOrdredModules});

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Reorder error:", err);
        return res.status(500).json({ message: "Internal Server Error" });
    } finally {
        client.release();
    }
};


exports.bulkReorderModules = async (req, res) => {
    try {
        const { courseId, reorderList } = req.body;

        if (!courseId || !Array.isArray(reorderList)) {
            return res.status(400).json({ message: "Invalid input" });
        }

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        await lessonServices.bulkReorderLessons(courseId, reorderList);

        return res.status(200).json({
            message: "Modules reordered successfully"
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            message: err.message || "Internal Server Error"
        });
    }
};


exports.deleteModuleController = async (req, res) => {
    try {
        const moduleId = req.params.id;

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        await moduleServices.deleteModule(moduleId, req.user.role);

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