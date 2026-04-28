'use strict';

const reviewServices = require("../services/reviewServices");


exports.createOrUpdateReview = async (req, res) => {
    try{
        const userId = req.user.id;
        const {courseId, rating, review} = req.body;

        if (!courseId || !rating || !review){
            throw new Error("Missing required Fields");
        }

        const result = await reviewServices.createUpdateReview(userId, courseId, rating, review);

        return res.status(200).json({success: true, message: "review saved successfully", data: result});

    } catch(err){
        console.error("review creation/updation error: ", err);
        return res.status(500).json({success: false, message: err.message || "Internal server error"});
    }
}

exports.getMyReview = async (req, res) => {
    try{
        const userId = req.user.id;
        const {courseId} = req.body;
        
        if (!courseId){
            throw new Error("missing required fields");
        }

        const review = await reviewServices.displayReview(userId, courseId);

        return res.status(200).json({success: true, message: "Review fetched", data: review});

    } catch (err){
        console.error("review fetch error: ", err);
        return res.status(500).json({success: false, message: err.message || "Internal server error"});
    }
};

exports.removeReview = async (req, res) => {
    try{
        const userId = req.user.id;
        const {courseId} = req.body;
        
        if (!courseId){
            throw new Error("missing required fields");
        }

        // Authorization
        if (req.user.role !== "admin") {
            return res.status(403).json({ message: "Unauthorized" });
        }

        const review = await reviewServices.deleteReview(userId, courseId);

        return res.status(200).json({success: true, message: "Review Deleted successfully", data: review});

    } catch (err){
        console.error("delete review error: ", err);
        return res.status(500).json({success: false, message: err.message || "Internal server error"});
    }
};

exports.getCourseReviews = async (req, res) => {
    try{
        const userId = req.user?.id || null;
        const {courseId} = req.params.courseId;

        const limit = parseInt(req.query.limit) || 10;
        const offSet = parseInt(req.query.limit) || 0;

        const reviews = await reviewServices.getCourseReviews(courseId, userId, limit, offSet);
        const stats = await reviewServices.getAverageRating(courseId);

        return res.status(200).json({success: true, message: "Fetched course reviews", data: {
            reviews, 
            total_reviews: Number(stats.total_reviews),
            avg_rating: Number(stats.avg_rating)
        }})

    } catch (err){
        console.error("Get course reviews controller error: ", err);
        return res.status(500).json({success: false, message: err.message || "Internal Server Error"});
    }
};