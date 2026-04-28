

CREATE SCHEMA auth;

CREATE TABLE auth.users (
    id SERIAL PRIMARY KEY,
    userId UUID UNIQUE NOT NULL UNIQUE,
    username VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'student',
    is_verified BOOLEAN DEFAULT FALSE,   -- for auth
	is_blocked BOOLEAN DEFAULT FALSE,    -- for admin control
    created_at TIMESTAMP DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE auth.user_login (
    id SERIAL PRIMARY KEY,
    userId UUID REFERENCES auth.users(userid),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    family_id UUID NOT NULL,
    revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP NOT NULL
);

CREATE TABLE auth.password_resets (
    id SERIAL PRIMARY KEY,
    userId UUID REFERENCES auth.users(userid),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL
);


CREATE TABLE auth.email_verifications (
    id SERIAL PRIMARY KEY,
    userId UUID REFERENCES auth.users(userid),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL
);

CREATE TABLE auth.rate_limits (
    id SERIAL PRIMARY KEY,
    key VARCHAR(255) NOT NULL UNIQUE, -- IP or userid
    count INT DEFAULT 1,
    window_start TIMESTAMP DEFAULT NOW()
);

CREATE TABLE auth.user_profiles (
    id SERIAL PRIMARY KEY,

    user_id UUID NOT NULL UNIQUE,

    profile_pic TEXT,
    country VARCHAR(100),
    college VARCHAR(150),
    work VARCHAR(150),

    updated_at TIMESTAMP DEFAULT NOW() NOT NULL,

    CONSTRAINT fk_user_profiles_user
        FOREIGN KEY (user_id)
        REFERENCES auth.users(userid)
        ON DELETE CASCADE
);


CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
	NEW.updated_at = NOW();
	RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at
BEFORE UPDATE ON auth.users
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();


CREATE TRIGGER update_user_profile_updated_at
BEFORE UPDATE ON auth.user_profiles
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();