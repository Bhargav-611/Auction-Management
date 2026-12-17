import nodemailer from "nodemailer";
import AppError from "./AppError.js";

const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_BASE_DELAY_MS = 500;

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

export function getSmtpConfig() {
    const host = (process.env.SMTP_HOST || "").trim();
    const port = Number.parseInt(process.env.SMTP_PORT || "587", 10);
    const secure =
        String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
    const user = (process.env.SMTP_USER || "").trim();
    const pass = process.env.SMTP_PASS || "";
    const from = (process.env.SMTP_FROM || user).trim();

    return { host, port, secure, user, pass, from };
}

export function ensureSmtpConfigured() {
    const config = getSmtpConfig();
    if (!config.host || !config.user || !config.pass || !Number.isFinite(config.port)) {
        throw new AppError(
            "SMTP email service is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS.",
            500
        );
    }
    return config;
}

function createTransporter(config) {
    return nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: {
            user: config.user,
            pass: config.pass,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
    });
}

/**
 * Send an email via Nodemailer using SMTP credentials from environment variables,
 * retrying transient delivery failures with exponential backoff.
 */
export async function sendEmail({
    to,
    subject,
    text,
    html,
    maxRetries = Number.parseInt(process.env.SMTP_MAX_RETRIES || "", 10) || DEFAULT_MAX_RETRIES,
    baseDelayMs = Number.parseInt(process.env.SMTP_RETRY_DELAY_MS || "", 10) || DEFAULT_BASE_DELAY_MS,
}) {
    if (!to || !subject) {
        throw new AppError("Recipient email and subject are required", 400);
    }

    const config = ensureSmtpConfigured();
    const attempts = Math.max(1, Number(maxRetries) || DEFAULT_MAX_RETRIES);
    const delayBase = Math.max(0, Number(baseDelayMs) ?? DEFAULT_BASE_DELAY_MS);

    let lastError = null;

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
        const transporter = createTransporter(config);
        try {
            const info = await transporter.sendMail({
                from: config.from,
                to,
                subject,
                text,
                html,
            });
            return { info, attempts: attempt };
        } catch (error) {
            lastError = error;
            console.error(
                `[Mailer] Attempt ${attempt}/${attempts} failed sending to ${to}:`,
                error?.message || error
            );
            if (attempt < attempts && delayBase > 0) {
                await sleep(delayBase * 2 ** (attempt - 1));
            }
        } finally {
            transporter.close();
        }
    }

    throw new AppError(
        `Failed to send email after ${attempts} attempts: ${lastError?.message || "Unknown SMTP error"}`,
        502
    );
}

export function buildExpertVerificationLink(verificationToken) {
    const rawFrontend =
        (process.env.FRONTEND_URL || "").trim() ||
        (process.env.CLIENT_URL || "")
            .split(",")
            .map((entry) => entry.trim())
            .find(Boolean) ||
        "http://localhost:3000";

    const baseUrl = rawFrontend.replace(/\/+$/, "");
    return `${baseUrl}/expert/verify?token=${encodeURIComponent(verificationToken)}`;
}

/**
 * Dispatch a 72-hour expert verification link email.
 */
export async function sendExpertVerificationEmail({
    expertName,
    expertEmail,
    productTitle,
    verificationToken,
    expiresAt,
}) {
    const verificationLink = buildExpertVerificationLink(verificationToken);
    const expiryDisplay = new Date(expiresAt).toUTCString();
    const safeName = escapeHtml(expertName || "Expert");
    const safeTitle = escapeHtml(productTitle || "Auction Lot");
    const safeLink = escapeHtml(verificationLink);

    const subject = `Product Verification Request: ${productTitle}`;
    const text = [
        `Hello ${expertName || "Expert"},`,
        "",
        `You have been requested to verify the following product for auction: "${productTitle}".`,
        "",
        `Please open the secure verification link below to inspect the lot details and submit your valuation and decision:`,
        verificationLink,
        "",
        `This verification link is valid for 72 hours (expires on ${expiryDisplay}) and can be used once.`,
        "",
        `Regards,`,
        `Auction House Verification Team`,
    ].join("\n");

    const html = `
        <div style="font-family: Arial, sans-serif; color: #111827; max-width: 600px; margin: 0 auto; line-height: 1.6;">
            <h2 style="color: #14213D; margin-bottom: 12px;">Product Verification Request</h2>
            <p>Hello ${safeName},</p>
            <p>You have been assigned to verify the following product for auction: <strong>${safeTitle}</strong>.</p>
            <p>Use the secure link below to review the lot details, inspect uploaded documents, and submit your verification report:</p>
            <p style="margin: 24px 0;">
                <a href="${safeLink}" style="background-color: #14213D; color: #FFFFFF; padding: 12px 20px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: 600;">
                    Open Verification Portal
                </a>
            </p>
            <p style="font-size: 13px; color: #64748B;">
                If the button does not work, copy and paste this link into your browser:<br />
                <a href="${safeLink}" style="color: #14213D; word-break: break-all;">${safeLink}</a>
            </p>
            <p style="font-size: 13px; color: #64748B;">
                This link is valid for <strong>72 hours</strong> (expires on ${escapeHtml(expiryDisplay)}) and is strictly single-use.
            </p>
        </div>
    `;

    return sendEmail({
        to: expertEmail,
        subject,
        text,
        html,
    });
}
