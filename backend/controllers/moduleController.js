'use strict';

const moduleServices = require("../services/moduleServices");
const courseServices = require("../services/courseServices");
const db = require("../config/db");

exports.moduleCreation = async (req, res) => {
    try{
        const {course_id, title, order_index} = req.body;

        const course = await courseServices.getCourseById(course_id);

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

        const module = await moduleServices.createModule({
            course_id,
            title,
            order_index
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
    try{
        const moduleId = req.params.id;
        const {title} = req.body;

        if (req.body.order_index !== undefined) {
            return res.status(400).json({
                message: "Use reorder API to change order_index"
            });
        }

        const module = await moduleServices.getModuleById(moduleId);
        if (!module){
            return res.status(404).json({message: "module not found"});
        }
        console.log("courseId: ", module.course_id);
        const course = await courseServices.getCourseById(module.course_id);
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

        const updateModule = await moduleServices.updateModule(moduleId, title); 

        return res.status(200).json({message: "module updated", data: updateModule});

    } catch(err){
        console.log("Update Module error: ", err);
        return res.status(500).json({message: "Internal Server Error"});
    }
};


// exports.reOrderModule = async (req, res) => {
//     try{
//         const moduleId = req.params.moduleId;
//         const {order_index} = req.body;

//         console.log("moduleId: ", moduleId);
//         if (order_index === undefined || isNaN(order_index)) {
//             return res.status(400).json({ message: "Invalid order_index" });
//         }

//         const module = await moduleServices.getModuleById(moduleId);
//         if (!module){
//             return res.status(404).json({message: "module not found"});
//         }

//         const course = await courseServices.getCourseById(module.course_id);
//         if (!course){
//             return res.status(404).json({message: "course not found"});
//         }

//         // Check Instructor OwnerShip
//         if (course.instructor_id !== req.user.id){
//             return res.status(403).json({message: "Not Allowed"});
//         }

//         // Authorization
//         if (!["admin", "instructor"].includes(req.user.role)) {
//             return res.status(403).json({ message: "Unauthorized" });
//         }

//         const client = await db.connect();

//         try{
//             await client.query("BEGIN");
            
//             // Efficient count
//             const countResult = await client.query(
//                 `SELECT COUNT(*) FROM lms.modules WHERE course_id = $1`,
//                 [module.course_id]
//             );

//             const totalModules = parseInt(countResult.rows[0].count);
//             const maxIndex = totalModules - 1;
    
//             let newIndex = parseInt(order_index);
//             const oldIndex = module.order_index;
                
//             // Normalize (0-based)
//             if (newIndex < 0){
//                 newIndex = 0;
//             }else if (newIndex > maxIndex){
//                 newIndex = maxIndex;
//             }
            
//             if (newIndex === oldIndex){
//                 await client.query("ROLLBACK");

//                 return res.status(200).json({message: "No change needed"});
//             }

//             await client.query(
//                 `UPDATE lms.modules
//                 SET order_index = -1
//                 WHERE id = $1`,
//                 [moduleId]
//             );

//             // Shift logic
//             if (newIndex < oldIndex){
//                 await moduleServices.movingUp(client, module.course_id, newIndex, oldIndex);
//             } else{
//                 await moduleServices.movingDown(client, module.course_id, newIndex, oldIndex);
//             }

//             // Update target
//             await moduleServices.changeOrder(client, module.course_id, moduleId, newIndex);
            
//             await client.query("COMMIT");

//             return res.status(200).json({message: "Reordered Successfully"});

//         }catch (err){
//             await client.query("ROLLBACK");
//             console.error("Reorder error: ", err);
//             throw err;
//         } finally {
//             client.release();
//         }


//     } catch(err){
//         console.log("Update Module error: ", err);
//         return res.status(500).json({message: "Internal Server Error"});
//     }
// };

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
        if (req.user.role !== "admin") {
            return res.status(403).json({ message: "Unauthorized" });
        }

        await moduleServices.deleteModule(moduleId, req.user.id);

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