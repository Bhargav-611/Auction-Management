import pool from "../config/db.js";

export const getMaxKycResubmissions = async (client = pool) => {
    const res = await client.query(
        "SELECT max_kyc_resubmissions FROM platform_settings WHERE id = 1 LIMIT 1"
    );
    return res.rows[0]?.max_kyc_resubmissions ?? 3;
};

export const findLatestByUserId = async (userId, client = pool) => {
    const query = `
        SELECT
            k.kyc_id,
            k.user_id,
            k.account_holder_name,
            k.ifsc_code,
            k.remaining_resubmissions,
            k.admin_remarks,
            k.created_at,
            k.updated_at,
            u.kyc_status
        FROM kycs k
        JOIN users u ON u.user_id = k.user_id
        WHERE k.user_id = $1 AND k.deleted_at IS NULL AND u.deleted_at IS NULL
        ORDER BY k.kyc_id DESC
        LIMIT 1
    `;
    const res = await client.query(query, [userId]);
    return res.rows[0] || null;
};

export const findById = async (kycId, client = pool) => {
    const query = `
        SELECT
            k.kyc_id,
            k.user_id,
            k.account_holder_name,
            k.ifsc_code,
            k.remaining_resubmissions,
            k.admin_remarks,
            k.created_at,
            k.updated_at,
            u.username,
            u.legal_first_name,
            u.legal_last_name,
            u.email,
            u.mobile_no,
            u.status AS user_status,
            u.kyc_status
        FROM kycs k
        JOIN users u ON u.user_id = k.user_id
        WHERE k.kyc_id = $1 AND k.deleted_at IS NULL AND u.deleted_at IS NULL
        LIMIT 1
    `;
    const res = await client.query(query, [kycId]);
    return res.rows[0] || null;
};

export const findDocumentsByKycId = async (kycId, client = pool) => {
    const query = `
        SELECT document_id, document_type, document_link, created_at, updated_at
        FROM documents
        WHERE entity_name = 'KYC' AND entity_id = $1 AND deleted_at IS NULL
        ORDER BY document_id ASC
    `;
    const res = await client.query(query, [kycId]);
    return res.rows;
};

export const submitKycTx = async (userId, { account_holder_name, ifsc_code, documents = [] }) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const maxResubmissions = await getMaxKycResubmissions(client);
        const existing = await findLatestByUserId(userId, client);

        let kycRow;
        if (existing) {
            const updateRes = await client.query(
                `
                UPDATE kycs
                SET account_holder_name = $1,
                    ifsc_code = $2,
                    remaining_resubmissions = $3,
                    admin_remarks = NULL,
                    updated_at = NOW()
                WHERE kyc_id = $4 AND deleted_at IS NULL
                RETURNING kyc_id, user_id, account_holder_name, ifsc_code, remaining_resubmissions, admin_remarks, created_at, updated_at
                `,
                [account_holder_name, ifsc_code, maxResubmissions, existing.kyc_id]
            );
            kycRow = updateRes.rows[0];
        } else {
            const insertRes = await client.query(
                `
                INSERT INTO kycs (user_id, account_holder_name, ifsc_code, remaining_resubmissions)
                VALUES ($1, $2, $3, $4)
                RETURNING kyc_id, user_id, account_holder_name, ifsc_code, remaining_resubmissions, admin_remarks, created_at, updated_at
                `,
                [userId, account_holder_name, ifsc_code, maxResubmissions]
            );
            kycRow = insertRes.rows[0];
        }

        if (documents.length > 0) {
            await client.query(
                `UPDATE documents SET deleted_at = NOW(), updated_at = NOW()
                 WHERE entity_name = 'KYC' AND entity_id = $1 AND deleted_at IS NULL`,
                [kycRow.kyc_id]
            );
            for (const doc of documents) {
                await client.query(
                    `
                    INSERT INTO documents (user_id, entity_id, entity_name, document_type, document_link)
                    VALUES ($1, $2, 'KYC', $3, $4)
                    `,
                    [userId, kycRow.kyc_id, doc.document_type, doc.document_link]
                );
            }
        }

        await client.query(
            "UPDATE users SET kyc_status = 'PENDING', updated_at = NOW() WHERE user_id = $1",
            [userId]
        );

        const savedDocs = await findDocumentsByKycId(kycRow.kyc_id, client);
        await client.query("COMMIT");

        return { ...kycRow, kyc_status: "PENDING", documents: savedDocs };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const resubmitKycTx = async (kycId, userId, updates) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const setClauses = [
            "remaining_resubmissions = remaining_resubmissions - 1",
            "admin_remarks = NULL",
            "updated_at = NOW()",
        ];
        const values = [];

        if (updates.account_holder_name !== undefined) {
            values.push(updates.account_holder_name);
            setClauses.push(`account_holder_name = $${values.length}`);
        }
        if (updates.ifsc_code !== undefined) {
            values.push(updates.ifsc_code);
            setClauses.push(`ifsc_code = $${values.length}`);
        }

        values.push(kycId);
        const updateRes = await client.query(
            `
            UPDATE kycs
            SET ${setClauses.join(", ")}
            WHERE kyc_id = $${values.length} AND deleted_at IS NULL
            RETURNING kyc_id, user_id, account_holder_name, ifsc_code, remaining_resubmissions, admin_remarks, created_at, updated_at
            `,
            values
        );
        const kycRow = updateRes.rows[0];

        if (updates.documents && updates.documents.length > 0) {
            await client.query(
                `UPDATE documents SET deleted_at = NOW(), updated_at = NOW()
                 WHERE entity_name = 'KYC' AND entity_id = $1 AND deleted_at IS NULL`,
                [kycId]
            );
            for (const doc of updates.documents) {
                await client.query(
                    `
                    INSERT INTO documents (user_id, entity_id, entity_name, document_type, document_link)
                    VALUES ($1, $2, 'KYC', $3, $4)
                    `,
                    [userId, kycId, doc.document_type, doc.document_link]
                );
            }
        }

        await client.query(
            "UPDATE users SET kyc_status = 'PENDING', updated_at = NOW() WHERE user_id = $1",
            [userId]
        );

        const savedDocs = await findDocumentsByKycId(kycId, client);
        await client.query("COMMIT");

        return { ...kycRow, kyc_status: "PENDING", documents: savedDocs };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const findAllAdmin = async ({ status, search, page = 1, limit = 20 }) => {
    const conditions = ["k.deleted_at IS NULL", "u.deleted_at IS NULL"];
    const values = [];

    if (status) {
        values.push(status);
        conditions.push(`u.kyc_status = $${values.length}`);
    }

    if (search) {
        values.push(`%${search}%`);
        const idx = values.length;
        conditions.push(
            `(u.username ILIKE $${idx} OR u.email ILIKE $${idx} OR u.legal_first_name ILIKE $${idx} OR COALESCE(u.legal_last_name, '') ILIKE $${idx} OR k.account_holder_name ILIKE $${idx})`
        );
    }

    const whereSql = `WHERE ${conditions.join(" AND ")}`;

    const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM kycs k JOIN users u ON u.user_id = k.user_id ${whereSql}`,
        values
    );
    const total = countRes.rows[0].total;

    const offset = (page - 1) * limit;
    values.push(limit, offset);

    const listQuery = `
        SELECT
            k.kyc_id,
            k.user_id,
            k.account_holder_name,
            k.ifsc_code,
            k.remaining_resubmissions,
            k.admin_remarks,
            k.created_at,
            k.updated_at,
            u.username,
            u.legal_first_name,
            u.legal_last_name,
            u.email,
            u.mobile_no,
            u.status AS user_status,
            u.kyc_status
        FROM kycs k
        JOIN users u ON u.user_id = k.user_id
        ${whereSql}
        ORDER BY k.updated_at DESC, k.kyc_id DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
    `;
    const rowsRes = await pool.query(listQuery, values);

    return { items: rowsRes.rows, total, page, limit };
};

export const reviewKycTx = async (kycId, userId, { status, admin_remarks }) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const updateKycRes = await client.query(
            `
            UPDATE kycs
            SET admin_remarks = $1,
                updated_at = NOW()
            WHERE kyc_id = $2 AND deleted_at IS NULL
            RETURNING kyc_id, user_id, account_holder_name, ifsc_code, remaining_resubmissions, admin_remarks, created_at, updated_at
            `,
            [admin_remarks ?? null, kycId]
        );
        const kycRow = updateKycRes.rows[0];

        await client.query(
            "UPDATE users SET kyc_status = $1, updated_at = NOW() WHERE user_id = $2",
            [status, userId]
        );

        const notifTitle =
            status === "APPROVED"
                ? "KYC Verification Approved"
                : "KYC Verification Rejected";
        const notifMessage =
            status === "APPROVED"
                ? "Your KYC verification has been approved. You can now join auctions and list products."
                : `Your KYC verification was rejected${admin_remarks ? `: ${admin_remarks}` : "."}`;

        await client.query(
            "INSERT INTO notifications (user_id, title, message) VALUES ($1, $2, $3)",
            [userId, notifTitle, notifMessage]
        );

        await client.query("COMMIT");
        return { ...kycRow, kyc_status: status };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};
