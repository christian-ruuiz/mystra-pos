const { getMySqlPromiseConnection } = require("../config/mysql.db");

exports.addReservationDB = async (
    customerId,
    date,
    tableId,
    status,
    notes,
    peopleCount,
    uniqueCode,
    tenantId,
    customerName
) => {
    const conn = await getMySqlPromiseConnection();

    try {
        conn.config.dateStrings = true;

        const parsedDate = new Date(date);
        if (Number.isNaN(parsedDate.getTime())) {
            throw new Error("Invalid reservation date");
        }

        const utcDateTime = parsedDate.toISOString().slice(0, 19).replace("T", " ");

        const sql = `
            INSERT INTO reservations
            (customer_id, customer_name, date, table_id, status, notes,
             people_count, unique_code, tenant_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const [result] = await conn.query(sql, [
            customerId || null,
            customerName || null,
            utcDateTime,
            tableId || null,
            status || "booked",
            notes || null,
            peopleCount,
            uniqueCode,
            tenantId
        ]);

        return result.insertId;
    } catch (error) {
        console.error("addReservationDB:", error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.updateReservationDB = async (
    reservationId, date, tableId, status, notes, peopleCount, tenantId
) => {
    const conn = await getMySqlPromiseConnection();

    try {
        conn.config.dateStrings = true;

        const utcDateTime = new Date(date).toISOString().slice(0, 19).replace("T", " ");

        await conn.query(`
            UPDATE reservations
            SET date = ?, table_id = ?, status = ?, notes = ?,
                people_count = ?, updated_at = NOW()
            WHERE id = ? AND tenant_id = ?
        `, [
            utcDateTime, tableId || null, status, notes || null,
            peopleCount, reservationId, tenantId
        ]);
    } catch (error) {
        console.error("updateReservationDB:", error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.cancelReservationDB = async (reservationId, status, tenantId) => {
    const conn = await getMySqlPromiseConnection();

    try {
        await conn.query(`
            UPDATE reservations
            SET status = ?
            WHERE id = ? AND tenant_id = ?
        `, [status, reservationId, tenantId]);
    } catch (error) {
        console.error("cancelReservationDB:", error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.deleteReservationDB = async (reservationId, tenantId) => {
    const conn = await getMySqlPromiseConnection();

    try {
        await conn.query(`
            DELETE FROM reservations
            WHERE id = ? AND tenant_id = ?
        `, [reservationId, tenantId]);
    } catch (error) {
        console.error("deleteReservationDB:", error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.searchReservationsDB = async (search, tenantId) => {
    const conn = await getMySqlPromiseConnection();

    try {
        conn.config.dateStrings = true;

        const value = String(search);

        const [results] = await conn.query(`
            SELECT
                r.id,
                r.customer_id,
                COALESCE(NULLIF(r.customer_name, ''), c.name) AS customer_name,
                r.date,
                r.table_id,
                st.table_title,
                r.status,
                r.notes,
                r.people_count,
                r.unique_code,
                r.created_at,
                r.updated_at
            FROM reservations r
            LEFT JOIN customers c
                ON r.customer_id = c.phone
                AND r.tenant_id = c.tenant_id
            LEFT JOIN store_tables st ON r.table_id = st.id
            WHERE r.tenant_id = ?
              AND (
                r.id = ? OR
                r.customer_id = ? OR
                r.customer_name LIKE ? OR
                r.unique_code = ?
              )
            ORDER BY r.created_at DESC
            LIMIT 20
        `, [tenantId, value, value, `%${value}%`, value]);

        return results;
    } catch (error) {
        console.error("searchReservationsDB:", error);
        throw error;
    } finally {
        conn.release();
    }
};

exports.getReservationsDB = async (type, from, to, tenantId) => {
    const conn = await getMySqlPromiseConnection();

    try {
        conn.config.dateStrings = true;

        const { filter, params } = getFilterConditionForReservationSearch(
            type, from, to, tenantId
        );

        const [results] = await conn.query(`
            SELECT
                r.id,
                r.customer_id,
                COALESCE(NULLIF(r.customer_name, ''), c.name) AS customer_name,
                r.date,
                r.table_id,
                st.table_title,
                r.status,
                r.notes,
                r.people_count,
                r.unique_code,
                r.created_at,
                r.updated_at
            FROM reservations r
            LEFT JOIN customers c
                ON r.customer_id = c.phone
                AND r.tenant_id = c.tenant_id
            LEFT JOIN store_tables st ON r.table_id = st.id
            WHERE ${filter}
            ORDER BY r.date ASC
        `, params);

        return results;
    } catch (error) {
        console.error("getReservationsDB:", error);
        throw error;
    } finally {
        conn.release();
    }
};

const getFilterConditionForReservationSearch = (type, from, to, tenantId) => {
    switch (type) {
        case "custom":
            return {
                filter: "DATE(r.date) >= ? AND DATE(r.date) <= ? AND r.tenant_id = ?",
                params: [from, to, tenantId]
            };

        case "today":
            return {
                filter: "DATE(r.date) = CURDATE() AND r.tenant_id = ?",
                params: [tenantId]
            };

        case "this_month":
            return {
                filter: "YEAR(r.date) = YEAR(NOW()) AND MONTH(r.date) = MONTH(NOW()) AND r.tenant_id = ?",
                params: [tenantId]
            };

        case "last_month":
            return {
                filter: "DATE(r.date) >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH) AND DATE(r.date) <= CURDATE() AND r.tenant_id = ?",
                params: [tenantId]
            };

        case "last_7days":
            return {
                filter: "DATE(r.date) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) AND DATE(r.date) <= CURDATE() AND r.tenant_id = ?",
                params: [tenantId]
            };

        case "yesterday":
            return {
                filter: "DATE(r.date) = DATE_SUB(CURDATE(), INTERVAL 1 DAY) AND r.tenant_id = ?",
                params: [tenantId]
            };

        case "tomorrow":
            return {
                filter: "DATE(r.date) = DATE_ADD(CURDATE(), INTERVAL 1 DAY) AND r.tenant_id = ?",
                params: [tenantId]
            };

        default:
            return {
                filter: "r.tenant_id = ?",
                params: [tenantId]
            };
    }
};
