'use strict';

const searchServices = require("../services/SearchServices");

exports.search = async (req, res) => {
    try {
        let { 
            q = "", 
            page = 1, 
            limit = 10,
            minPrice = null,
            maxPrice = null,
            categoryId = null,
            rating = null,
            sort = null
         } = req.query;

        // sanitize
        const stopWords = ["with", "for", "the", "a", "an", "of", "to"];

        const keywords = q
            .trim()
            .toLowerCase()
            .split(/\s+/)
            .filter(word => word && !stopWords.includes(word));

        // q = q.trim();

        page = Number(page);
        limit = Number(limit);

        if (page < 1) page = 1;
        if (limit < 1 || limit > 20) limit = 10;

        const filters = {
            minPrice: minPrice ? Number(minPrice) : null,
            maxPrice: maxPrice ? Number(maxPrice) : null,
            categoryId: categoryId ? Number(categoryId) : null,
            rating: rating ? Number(rating) : null
        }

        const data = await searchServices.searchAll({keywords, page, limit, filters, sort});

        return res.status(200).json({
            success: true,
            message: "Search results fetched",
            ...data
        });

    } catch (err) {
        console.error("Search error:", err);
        return res.status(500).json({success: false, message: "Server error" });
    }
};