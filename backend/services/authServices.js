'use strict';

const db = require("../config/db");
const bcrypt = require("bcrypt");
const client = require("../config/redis");
const defaultProfilePic = "/images/profile_pic.png";

const { v4: uuidv4 } = require("uuid");


// ------------------------- USER MANAGEMENT -------------------------

exports.createUser = async (username, email ,password) => {
    const userid = uuidv4();
    const role = "student";

    if (!username || !userid || !email || !password) {
         throw new Error("All fields are required");
    };

    // Basic input validation
    if (username.length > 50 || userid.length > 50) {
        throw new Error("Invalid input length");
    }

    const hashed = await bcrypt.hash(password, 10);

    await db.query('BEGIN');

    try{
        const result = await db.query(
            `INSERT INTO auth.users (userid, username, email, password, role) 
             VALUES ($1,$2,$3, $4, $5)
             RETURNING userid, username, email;
            `,
            [userid, username, email, hashed, role]
        );

        await db.query(
            `
            INSERT INTO auth.user_profiles (user_id, profile_pic)
            VALUES ($1, $2)
            `, 
            [userid, defaultProfilePic]

        );
        
        await db.query('COMMIT');

        console.log("Inserted user:", result.rows[0]);
        return result.rows[0];
    }catch(err){
        await db.query('ROLLBACK');
        console.error("DB ERROR:", err);

        if (err.code === "23505"){
            throw new Error("User already exists");
        }
        throw err;
    }

};

exports.findUserByMail = async (userMail) => {
    if (!userMail) return null;

    const result = await db.query(
        `SELECT userId, username, email ,password, role
         FROM auth.users 
         WHERE email = $1`,
        [userMail]
    );
    return result.rows[0] || null;
};


exports.findUserById = async (userId) => {
    if (!userId) return null;

    const result = await db.query(
        `SELECT *
         FROM auth.users 
         WHERE userid = $1`,
        [userId]
    );
    return result.rows[0] || null;
};

// ------------------------- REFRESH TOKEN MANAGEMENT -------------------------

// Find refresh token by hash with optional row lock (FOR UPDATE)
exports.findTokenWithLock = async (client, refreshHash) => {
    const result = await client.query(
        `SELECT * FROM auth.user_login 
         WHERE token_hash = $1 AND expires_at > NOW() 
         FOR UPDATE`,
        [refreshHash]
    );

    return result.rows[0] || null;
};

// Store refresh token (with family id, revoked flag, expiry)
exports.storeRefreshToken = async ({
    client,
    userId,
    token_hash,
    family_id,
    created_at,
    expires_at
}) => {
    const result = await client.query(
        `INSERT INTO auth.user_login 
        (userid, token_hash, family_id, revoked, created_at, expires_at)
        VALUES ($1, $2, $3, false, $4, $5)`,
        [userId, token_hash, family_id, created_at, expires_at]
    );

    console.log("userId received:", userId);

    return result.rowCount;
};

exports.revokeAllUserTokens = async (client, userId) => {
    const query = `
        UPDATE auth.user_login
        SET revoked = true
        WHERE userid = $1 AND revoked = false
    `;

    await client.query(query, [userId]);
};

// Revoke a single token by hash
exports.revokeToken = async (client, refreshHash) => {
    const result = await client.query(
        `UPDATE auth.user_login 
         SET revoked=true 
         WHERE token_hash=$1`,
        [refreshHash]
    );

    return result.rowCount;
};

// Revoke all tokens in a family
exports.revokeFamily = async (client, familyId) => {
    const result = await client.query(
        `UPDATE auth.user_login 
         SET revoked=true 
         WHERE family_id = $1`,
        [familyId]
    );

    return result.rowCount;
};

// // Delete a token (logout)
// exports.deleteRefreshToken = async (token_hash) => {
//     if (!token_hash) return 0;

//     const result = await db.query(
//         `DELETE FROM user_login 
//          WHERE token_hash = $1`,
//         [token_hash]
//     );
//     return result.rowCount;
// };

// Auto-remove expired refresh tokens (to be run via cron or scheduler)
exports.deleteExpiredTokens = async () => {
    const result = await db.query(
        `DELETE FROM auth.user_login 
        WHERE expires_at < NOW()`
    );
    return result.rowCount;
};



// ------------------------- RESET PASSWORD TOKEN MANAGEMENT -------------------------

exports.storePasswordReset = async ({ userid, token_hash, used ,created_at, expires_at }) => {
    await db.query(
        `INSERT INTO auth.password_resets (userid, token_hash, used,created_at, expires_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [userid, token_hash, used, created_at, expires_at]
    );
};


exports.findValidResetToken = async (client, tokenHash) => {
    const result = await client.query(
        `SELECT *
         FROM auth.password_resets
         WHERE token_hash = $1
         AND used = false
         AND expires_at > NOW()
         FOR UPDATE`,
        [tokenHash]
    );

    return result.rows[0];
};


exports.markResetTokenUsed = async (client, tokenHash) => {
    await client.query(
        `UPDATE auth.password_resets
         SET used = true
         WHERE token_hash = $1`,
        [tokenHash]
    );
};


exports.updatePassword = async (client, userid, newPassword) => {
    const existing = await client.query(
        `SELECT password FROM auth.users
         WHERE userid = $1
        `,
        [userid]
    );

    if (existing.rowCount === 0) {
        throw new Error("User not found");
    }

    const isSame = await bcrypt.compare(newPassword, existing.rows[0].password);

    if (isSame){
        throw new Error("New Password must be diffrent");
    }

    const result = await client.query(
        `UPDATE auth.users
         SET password = $2,
             updated_at = NOW()
         WHERE userid = $1
        `,
        [userid, newPassword]

    );

    if (result.rowCount === 0) {
        throw new Error("Password update failed");
    }
}


// ------------------------- ROLE BASED ACCESS MANAGEMENT -------------------------

exports.updateUserRole = async (userid, role) => {
    return await db.query(
        `
        UPDATE auth.users
        SET role = $1
        WHERE userid = $2
        `,
        [role, userid]
    );
}



// Auto-remove expired password reset tokens (to be run via cron or scheduler)
exports.delRestPasswordTokens = async () => {
    const result = await db.query(
        `DELETE FROM auth.password_resets
         WHERE expires_at < NOW()`
    );
    return result.rowCount;
};