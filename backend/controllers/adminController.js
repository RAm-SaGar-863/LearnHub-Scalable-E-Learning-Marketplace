'use strict';

const adminServices = require("../services/adminServices");
const authServices = require("../services/authServices");
const courseServices = require("../services/courseServices");


/// user 

exports.fetchUsers = async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;

        const usersList = await adminServices.getAllUsers(page, limit);

        return res.status(200).json({
            success: true,
            data: usersList
        });

    } catch (err) {
        console.error("Fetch users Error:", err);
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

exports.restrictUser = async (req, res) => {
    try {
        const { userId, is_blocked } = req.body;

        if (typeof is_blocked !== "boolean") {
            return res.status(400).json({ message: "is_blocked must be boolean" });
        }

        if (req.user.user_id === userId) {
            return res.status(400).json({ message: "You cannot block yourself" });
        }

        const user = await authServices.findUserById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const blockedUser = await adminServices.blockUser(userId, is_blocked);

        return res.status(200).json({
            success: true,
            message: "User status updated",
            data: blockedUser
        });

    } catch (err) {
        console.error("Block user Error:", err);
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

exports.changeUserPrivilage = async (req, res) => {
    try {
        const { userId, role } = req.body;

        if (!["student", "instructor", "admin"].includes(role)) {
            return res.status(400).json({ message: "Invalid role" });
        }

        if (req.user.user_id === userId) {
            return res.status(400).json({ message: "You cannot change your own role" });
        }

        const user = await authServices.findUserById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        if (user.role === "admin") {
            return res.status(400).json({ message: "Cannot modify admin role" });
        }

        if (user.role === role) {
            return res.status(400).json({ message: "Role is already the same" });
        }

        const updatedUser = await adminServices.changeUserRole(userId, role);

        return res.status(200).json({
            success: true,
            message: "Role updated successfully",
            data: updatedUser
        });

    } catch (err) {
        console.error("Change role Error:", err);
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};


/// course 

exports.fetchCourses = async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;

        const courseList = await adminServices.getAllCourses(page, limit);

        return res.status(200).json({
            success: true,
            data: courseList
        });

    } catch (err) {
        console.error("Fetch users Error:", err);
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};


exports.controlCoursePublish = async (req, res) => {
    try {
        const courseId = req.params.id;
        let isPublished = '';

        const course = await courseServices.getCourseById(courseId);
        if (!course){
            return res.status(404).json({success: false, message: "course not found"});
        }

        if (course.is_published === false){
            isPublished = true; 
        }else{
            isPublished = false
        }

        const modifiedCoursePublish = await adminServices.tooglePublishCourse(courseId, isPublished);

        return res.status(200).json({
            success: true,
            data: modifiedCoursePublish
        });

    } catch (err) {
        console.error("course publish Error:", err);
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

exports.removeCourse = async (req, res) => {
    try {
        const courseId = req.params.id;

        await courseServices.deleteCourse(courseId);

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



/// reviews

exports.fetchReviews = async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;

        const reviewsList = await adminServices.getAllReviews(page, limit);

        return res.status(200).json({
            success: true,
            data: reviewsList
        });

    } catch (err) {
        console.error("Fetch reviews Error:", err);
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};


exports.removeReview = async (req, res) => {
    try {
        const reviewId = req.params.id;

        await adminServices.deleteReview(reviewId);

        return res.status(200).json({
            message: "review deleted successfully"
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            message: err.message || "Internal Server Error"
        });
    }
};

