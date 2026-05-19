'use strict';

const courseServices = require("../services/courseServices");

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
            created_at: createdAt,
            updated_at: createdAt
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

exports.fetchCourse = async (req, res) => {
    try{
        const {id} = req.params;
        const course = await courseServices.getCourseById(id);

        if(!course){
            return res.status(404).json({message: "Course not found"});
        }

        res.json(course);
    } catch(err){
        res.status(500).json({message: "Error fetching course"});
    }
}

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

        if (price < 0) {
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


