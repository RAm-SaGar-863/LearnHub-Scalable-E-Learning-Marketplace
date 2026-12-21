'use strict';

const courseServices = require("../services/courseServices");
const moduleServices = require("../services/moduleServices");
const lessonServices = require("../services/lessonServices");

exports.courseCreation = async (req, res) => {
    try{
        const {title, description, category_id, price} = req.body;

        const instructor_id = req.user.id;

        if (req.user.role !== "instructor"){
            return res.status(401).json({success: false, message: "not allowed"});
        }

        const createdAt = new Date();
        const course = await courseServices.createCourse({
            title,
            description,
            price,
            category_id,
            instructor_id,
            is_published: "false",
            created_at: createdAt,
            updated_at: createdAt,
            status: "draft"
        });

        res.status(200).json(course);
    } catch(err){
        console.error("createCourse Error: ", err);
        res.status(500).json({message: "Error creating course"});
    }
};

exports.fetchAllCourses = async (req, res) => {
    try{
        const { page = 1, limit = 10 } = req.query;

        const courses = await courseServices.getAllCourses(page, limit);
        res.json({success: true, data: courses});
    }catch (err){
        console.error("getAllCourses Error: ", err);
        res.status(500).json({message: "Error fetching courses"});
    }
};

exports.fetchCategories = async (req, res) => {
    try{
        const courseCategories = await courseServices.getCategories();
        res.json({success: true, data: courseCategories})
    } catch (err){
        console.error("categories error: ", err);
        res.status(500).json({message: "Error in fetching categories"});
    }
}

exports.fetchAllInstructorCourses = async (req, res) => {
    try{
        // const { page = 1, limit = 10 } = req.query;
        const userId = req.user.id;
        console.log(req.user);

        const courses = await courseServices.getInstructorCourses(userId);
        res.json({success: true, data: courses});
    }catch (err){
        console.error("getAllCourses Error: ", err);
        res.status(500).json({message: "Error fetching courses"});
    }
};

exports.fetchCourse = async (req, res) => {
    try{
        const {id} = req.params;
        const course = await courseServices.getCourseById(id);

        if(!course){
            return res.status(404).json({message: "Course not found"});
        }
        
        res.json(course);
    } catch(err){
        console.error("Fetch Course", err);
        res.status(500).json({message: `Error fetching course ${err}`});
    }
}

exports.getFullCourse = async (req, res) => {

    try{
        const courseId = req.params.id;
        const course = await courseServices.getCourseById(courseId);
    
        if (!course){
            return res.status(404).json({success: false, message: "course not found"});
        }
    
        const modules = await moduleServices.getModuleByCourse(courseId);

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

        const courseData = {...course, modules: moduleWithLessons};
        res.status(200).json({success: true, data: courseData});

    } catch (err){
        console.error("getFullCourse Error: ", err);
        res.status(500).json({success: false, message: "error in fetching course"});
    } 

}

// exports.getCategories = async (req, res) => {
//     return await courseServices.getCategories();
// }

exports.fetchCategories = async (req, res) => {

    try {

        const categories =
            await courseServices.getCategories();

        res.json({
            success: true,
            data: categories
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            success: false,
            message: "Unable to fetch categories"
        });

    }

};

exports.updateCourse = async (req, res) => {
    try{
        const courseId = req.params.id;
        const {title, price, description, category_id,is_published} = req.body;

        const course = await courseServices.getCourseById(courseId);
        if (!course){
            return res.status(404).json({message: "Course Not Found"});
        }

        //Check instructor ownership (Instructor should ONLY upload to THEIR course)
        if (course.instructor_id !== req.user.id){
            return res.status(403).json({message: "Not Allowed"});
        }

        // Authorization
        if (!["admin", "instructor"].includes(req.user.role)) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        
        const updateData = {};

        if (title !== undefined) updateData.title = title;
        if (price !== undefined) updateData.price = price;
        if (description !== undefined) updateData.description = description;
        if (category_id !== undefined) updateData.category_id = category_id;
        if (is_published !== undefined) updateData.is_published = is_published;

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

        const updateCourse = await courseServices.updateCourse(courseId, updateData);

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
        const courseId = req.params.id;

        if (req.user.role !== "admin"){
            return res.status(401).json({success: false, message: "not allowed"});
        }

        await courseServices.deleteCourse(courseId, req.user.id);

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


exports.courseSubmit = async (req, res) => {
    try{


    } catch (err){

    }
}

