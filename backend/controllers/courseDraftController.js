'use strict';

const courseDraftServices = require("../services/courseDraftServices");
const courseServices = require("../services/courseServices");
const courseController = require("./courseController");
const courseDraftServices = require("../services/courseDraftServices");


exports.draftCourseCreation = async (req, res) => {
    try{
        const {oldCourseId = null ,title, description, category_id, price} = req.body;

        const instructor_id = req.user.id;

        if (req.user.role !== "instructor") {
            return res.status(403).json({
                success: false,
                message: "Not allowed"
            });
        }

        let course;

        // If this draft is based on an existing live course,
        // verify ownership.
        if (oldCourseId) {

            const oldCourse =
                await courseServices.getCourseById(oldCourseId);
            
            if (!oldCourse) {
                return res.status(404).json({
                    success: false,
                    message: "Course not found"
                });
            }
    
            if (oldCourse.instructor_id !== instructor_id) {
                return res.status(403).json({
                    success: false,
                    message: "Not allowed"
                });
            }



            course = await courseDraftServices.createDraftCourse({
                existing_course_id: oldCourseId,
                title: oldCourse.title,
                description: oldCourse.description,
                price: oldCourse.price,
                category_id: oldCourse.category_id,
                instructor_id: oldCourse.instructor_id,
                created_at: oldCourse.created_at,
                updated_at: oldCourse.updated_at,
                status: "draft"
            });

            const modules = await moduleServices.getModuleByCourse(oldCourseId);
            
            // console.log("inside full corse api:",modules);
            const moduleWithLessons = await Promise.all(
                modules.map(async (module) => {
                    const lessons = await lessonServices.getLessonByModuleId(module.id);
                        return {
                            ...module,
                            lessons
                        }
                    })
            );

            

        } else{
            const createdAt = new Date();
    
            course = await courseDraftServices.createDraftCourse({
                existing_course_id: oldCourseId,
                title,
                description,
                price,
                category_id,
                instructor_id,
                created_at: createdAt,
                updated_at: createdAt,
                status: "draft"
            });
        }

        res.status(200).json(course);
    } catch(err){
        console.error("createCourse Error: ", err);
        res.status(500).json({message: "Error creating course"});
    }
};





exports.updateCourseDraft = async (req, res) => {
    try{
        const draftCourseId = req.params.id;
        const {title, price, description, category_i} = req.body;

        const course = await courseDraftServices.getCourseById(draftCourseId);
        if (!course){
            return res.status(404).json({message: "Course Not Found"});
        }

        //Check instructor ownership (Instructor should ONLY upload to THEIR course)
        if (course.instructor_id !== req.user.id){
            return res.status(403).json({message: "Not Allowed"});
        }

        // Authorization
        if (req.user.role !== "instructor") {
            return res.status(403).json({ message: "Unauthorized" });
        }
        
        const updateData = {};

        if (title !== undefined) updateData.title = title;
        if (price !== undefined) updateData.price = price;
        if (description !== undefined) updateData.description = description;
        if (category_id !== undefined) updateData.category_id = category_id;

        if (category_id){
            const category = await courseServices.getCourseCategory(category_id);
            
            if (category.rowCount === 0){
                throw new Error("Invalid category");
            }
        }


        if (Object.keys(updateData).length === 0){
            return res.status(400).json({message: "No fields to update"});
        }

        if (price !== undefined && price < 0) {
            return res.status(400).json({ message: "Invalid price" });
        }

        const updateCourse = await courseDraftServices.updateDraftCourse(draftCourseId, updateData);

        return res.status(200).json({message: "Course Updated Successfully", data: updateCourse});

    } catch (err){
        console.error("Update course error: ", err);
        return res.status(500).json({
            message: "Internal Server Error"
        });
    }
}

exports.deleteCourseController = async (req, res) => {
    try {
        const draftCourseId = req.params.id;

        if (req.user.role !== "admin"){
            return res.status(401).json({success: false, message: "not allowed"});
        }

        await courseDraftServices.deleteDraftCourse(draftCourseId, req.user.role);

        return res.status(200).json({
            message: "Course deleted successfully"
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            message: err.message || "Internal Server Error"
        });
    }
};