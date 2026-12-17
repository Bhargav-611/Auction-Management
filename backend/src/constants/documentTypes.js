export const DOCUMENT_CATEGORIES = Object.freeze([
    "KYC",
    "PRODUCT",
    "ORDER",
    "DISPUTE",
    "FINANCIAL",
    "COMMON",
]);

export const DOCUMENT_TYPES_BY_CATEGORY = Object.freeze({
    KYC: Object.freeze([
        Object.freeze({ value: "AADHAAR_CARD", label: "Aadhaar Card", description: "Identity and address proof" }),
        Object.freeze({ value: "PAN_CARD", label: "PAN Card", description: "Tax identification" }),
        Object.freeze({ value: "DRIVING_LICENSE", label: "Driving License", description: "Identity proof" }),
        Object.freeze({ value: "PROFILE_PHOTO", label: "Profile Photo", description: "User photograph" }),
        Object.freeze({ value: "BANK_PASSBOOK", label: "Bank Passbook", description: "Bank statement or cancelled cheque" }),
    ]),
    PRODUCT: Object.freeze([
        Object.freeze({ value: "PRODUCT_IMAGE", label: "Product Image", description: "Product photographs" }),
        Object.freeze({ value: "PRODUCT_VIDEO", label: "Product Video", description: "Product videos" }),
        Object.freeze({ value: "PURCHASE_INVOICE", label: "Purchase Invoice", description: "Original purchase invoice" }),
        Object.freeze({ value: "OWNERSHIP_PROOF", label: "Ownership Proof", description: "Proof of ownership" }),
        Object.freeze({ value: "AUTHENTICITY_CERTIFICATE", label: "Authenticity Certificate", description: "Product authenticity certificate" }),
        Object.freeze({ value: "CONDITION_REPORT", label: "Condition Report", description: "Product condition details" }),
        Object.freeze({ value: "VALUATION_REPORT", label: "Valuation Report", description: "Estimated product value" }),
        Object.freeze({ value: "EXPERT_VERIFICATION_REPORT", label: "Expert Verification Report", description: "Third-party verification report" }),
    ]),
    ORDER: Object.freeze([
        Object.freeze({ value: "SHIPPING_RECEIPT", label: "Shipping Receipt", description: "Courier shipment proof" }),
        Object.freeze({ value: "DELIVERY_PROOF", label: "Delivery Proof", description: "Successful delivery proof" }),
        Object.freeze({ value: "RETURN_RECEIPT", label: "Return Receipt", description: "Product return proof" }),
        Object.freeze({ value: "PACKAGING_IMAGE", label: "Packaging Image", description: "Product packaging proof" }),
        Object.freeze({ value: "UNBOXING_VIDEO", label: "Unboxing Video", description: "Product opening video" }),
    ]),
    DISPUTE: Object.freeze([
        Object.freeze({ value: "EVIDENCE", label: "Evidence", description: "Evidence submitted by dispute raiser" }),
        Object.freeze({ value: "COUNTER_EVIDENCE", label: "Counter Evidence", description: "Evidence submitted by respondent" }),
        Object.freeze({ value: "DAMAGE_PROOF", label: "Damage Proof", description: "Damaged product proof" }),
        Object.freeze({ value: "INSPECTION_REPORT", label: "Inspection Report", description: "Independent inspection report" }),
    ]),
    FINANCIAL: Object.freeze([
        Object.freeze({ value: "PAYMENT_RECEIPT", label: "Payment Receipt", description: "Successful payment receipt" }),
        Object.freeze({ value: "REFUND_RECEIPT", label: "Refund Receipt", description: "Refund confirmation" }),
        Object.freeze({ value: "SETTLEMENT_RECEIPT", label: "Settlement Receipt", description: "Seller payout confirmation" }),
        Object.freeze({ value: "COMMISSION_RECEIPT", label: "Commission Receipt", description: "Platform commission receipt" }),
    ]),
    COMMON: Object.freeze([
        Object.freeze({ value: "OTHER", label: "Other", description: "Any additional supporting document" }),
    ]),
});

export const ENTITY_TO_DOCUMENT_CATEGORIES = Object.freeze({
    USER: Object.freeze(["KYC", "COMMON"]),
    KYC: Object.freeze(["KYC", "COMMON"]),
    PRODUCT: Object.freeze(["PRODUCT", "COMMON"]),
    PRODUCT_REQUEST: Object.freeze(["PRODUCT", "COMMON"]),
    ORDER: Object.freeze(["ORDER", "COMMON"]),
    TRANSACTION: Object.freeze(["FINANCIAL", "COMMON"]),
    INVOICE: Object.freeze(["FINANCIAL", "COMMON"]),
    DISPUTE: Object.freeze(["DISPUTE", "COMMON"]),
});

export const ALL_DOCUMENT_TYPES = Object.freeze(
    Object.values(DOCUMENT_TYPES_BY_CATEGORY).flat().map((item) => item.value)
);

export const DOCUMENT_TYPE_MAP = Object.freeze(
    Object.entries(DOCUMENT_TYPES_BY_CATEGORY).reduce((acc, [category, items]) => {
        for (const item of items) {
            acc[item.value] = Object.freeze({ ...item, category });
        }
        return acc;
    }, {})
);

export function isValidDocumentCategory(category) {
    return typeof category === "string" && Object.prototype.hasOwnProperty.call(DOCUMENT_TYPES_BY_CATEGORY, category);
}

export function getDocumentTypesForCategory(category, { includeCommon = false } = {}) {
    if (!isValidDocumentCategory(category)) return null;
    const base = DOCUMENT_TYPES_BY_CATEGORY[category];
    if (includeCommon && category !== "COMMON") {
        return [...base, ...DOCUMENT_TYPES_BY_CATEGORY.COMMON];
    }
    return [...base];
}

export function isDocumentTypeValidForCategory(documentType, category, { allowCommon = false } = {}) {
    if (!isValidDocumentCategory(category)) return false;
    const validInCategory = DOCUMENT_TYPES_BY_CATEGORY[category].some((item) => item.value === documentType);
    if (validInCategory) return true;
    if (allowCommon) {
        return DOCUMENT_TYPES_BY_CATEGORY.COMMON.some((item) => item.value === documentType);
    }
    return false;
}

export function isDocumentTypeValidForEntity(entityName, documentType) {
    const allowedCategories = ENTITY_TO_DOCUMENT_CATEGORIES[entityName];
    if (!allowedCategories) return false;
    return allowedCategories.some((cat) => isDocumentTypeValidForCategory(documentType, cat));
}
