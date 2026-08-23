'use strict';

const db = require('../config/db');


exports.getUserProfile = async (userId) => {
    const result = await db.query(
        `
        SELECT 
            u.userid,
            u.username,
            u.email,
            u.role,
            p.profile_pic,
            p.country,
            p.college,
            p.work
        FROM auth.users u
        JOIN auth.user_profiles p 
        ON p.user_id = u.userid
        WHERE u.userid = $1
        `,
        [userId]
    );

    return result.rows[0];
};

exports.updateUserProfile = async (userId, data) => {
    const { profile_pic, country, college, work } = data;


    const fields = [];
    const values = [];
    let index = 2;

    const allowedFields = ['profile_pic', 'country', 'college', 'work']

    for (const key in data) {
        if (allowedFields.includes(key)){
            fields.push(`${key} = $${index}`);
            values.push(data[key]);
            index++;
        }
    }

    console.log(fields);

    const query = `
        UPDATE auth.user_profiles
        SET ${fields.join(", ")}
        WHERE user_id = $1
        RETURNING *;
    `;

    // If no fields → return current profile
    if (fields.length === 0) {
        return await exports.getUserProfile(userId);
    }

    const result = await db.query(query, [userId, ...values]);

    return result.rows[0];
};

