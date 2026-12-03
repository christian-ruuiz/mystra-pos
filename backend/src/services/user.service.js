const { getMySqlPromiseConnection } = require("../config/mysql.db")

exports.getUserDB = async (username, tenantId) => {
    const conn = await getMySqlPromiseConnection();
    try {

        const sql = `
           SELECT 
            u.username,
            u.role,
            u.scope,
            CASE
                WHEN t.subscription_mode = 'manual' THEN
                    CASE
                        WHEN t.is_active = 1
                             AND t.subscription_end IS NOT NULL
                             AND t.subscription_end > NOW()
                        THEN JSON_ARRAY(
                            'DASHBOARD',
                            'POS',
                            'ORDERS',
                            'KITCHEN',
                            'RESERVATIONS',
                            'CUSTOMERS',
                            'INVOICES',
                            'MEMBERSHIP',
                            'INVENTORY',
                            'SETTINGS',
                            'REPORTS',
                            'FEEDBACK',
                            'USER',
                            'QRMENU'
                        )
                        ELSE JSON_ARRAY()
                    END
                ELSE p.features
            END AS plan_features,
            t.is_active,
            t.name
        FROM users u
        LEFT JOIN tenants t 
            ON u.tenant_id = t.id
        LEFT JOIN plans p
            ON t.payment_gateway_product_id = p.payment_gateway_product_id
        WHERE 
            u.username = ?
            AND u.tenant_id = ?
        LIMIT 1;
        `;

        const [result] = await conn.query(sql, [username, tenantId]);
        const user = result[0];

        if (user && typeof user.plan_features === "string") {
            try {
                user.plan_features = JSON.parse(user.plan_features);
            } catch {
                user.plan_features = [];
            }
        }

        if (user && !Array.isArray(user.plan_features)) {
            user.plan_features = [];
        }

        return user;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.getAllUsersDB = async (tenantId) => {
    const conn = await getMySqlPromiseConnection();
    try {

        const sql = `
        SELECT username, name, role, photo, designation, phone, email, scope FROM users
        WHERE tenant_id = ?
        ORDER BY role, name;
        `;

        const [result] = await conn.query(sql, [tenantId]);
        return result;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.doUserExistDB = async (username) => {
    const conn = await getMySqlPromiseConnection();
    try {

        const sql = `
        SELECT username FROM users
        WHERE username = ?
        LIMIT 1;
        `;

        const [result] = await conn.query(sql, [username]);
        return result.length == 1;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.addUserDB = async (tenantId, username, encryptedPassword, name, role, photo, designation, phone, email, scope) => {
    const conn = await getMySqlPromiseConnection();
    try {

        const sql = `
        INSERT INTO users
        (username, password, name, role, photo, designation, phone, email, scope, tenant_id)
        VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        await conn.query(sql, [username, encryptedPassword, name, role, photo, designation, phone, email, scope, tenantId]);
        return;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.deleteUserDB = async (username, tenantId) => {
    const conn = await getMySqlPromiseConnection();
    try {

        const sql = `
        DELETE FROM refresh_tokens WHERE username = ? AND tenant_id = ?;
        DELETE FROM users WHERE username = ? AND tenant_id = ?;
        `;

        await conn.query(sql, [username, tenantId, username, tenantId]);
        return;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.deleteUserRefreshTokensDB = async (username, tenantId) => {
    const conn = await getMySqlPromiseConnection();
    try {

        const sql = `
        DELETE FROM refresh_tokens WHERE username = ? AND tenant_id = ?;
        `;

        await conn.query(sql, [username, tenantId]);
        return;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.updateUserDB = async (username, name, photo, designation, phone, email, scope, tenantId) => {
    const conn = await getMySqlPromiseConnection();
    try {

        const sql = `
        UPDATE users
        SET
        name = ?, photo = ?, designation = ?, phone = ?, email = ?, scope = ?
        WHERE username = ? AND tenant_id = ?;
        `;

        await conn.query(sql, [name, photo, designation, phone, email, scope, username, tenantId]);
        return;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.updateUserPasswordDB = async (username, password, tenantId) => {
    const conn = await getMySqlPromiseConnection();
    try {

        const sql = `
        UPDATE users
        SET
        password = ?
        WHERE username = ? AND tenant_id = ?;
        `;

        await conn.query(sql, [password, username, tenantId]);
        return;
    } catch (error) {
        console.error(error);
        throw error;
    } finally {
        conn.release();
    }
};