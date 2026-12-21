import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import DocumentUploadPanel from "@/components/documents/DocumentUploadPanel";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  AddressItem,
  ApiError,
  AuthUser,
  BankDetailsData,
  DocumentTypeOption,
  MyKycData,
  UploadedDocument,
  createAddress,
  deleteAddress,
  fetchDocumentTypes,
  getCurrentUser,
  getMyAddresses,
  getMyBankDetails,
  getMyKyc,
  logoutUser,
  resubmitMyKyc,
  submitMyKyc,
  updateAddress,
  updateMyBankDetails,
} from "@/api";

type AccountTab = "kyc" | "addresses" | "bank";

const INPUT_CLASS =
  "w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15 disabled:cursor-not-allowed disabled:bg-[var(--color-surface-muted)] disabled:text-[var(--color-text-secondary)]";

function parseTab(raw: string | null): AccountTab {
  if (raw === "addresses") return "addresses";
  if (raw === "bank") return "bank";
  return "kyc";
}

export default function KycPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  const activeTab = parseTab(searchParams.get("tab"));

  const [user, setUser] = useState<AuthUser | null>(null);
  const [kycData, setKycData] = useState<MyKycData | null>(null);
  const [requiredDocTypes, setRequiredDocTypes] = useState<DocumentTypeOption[]>([]);
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [accountHolderName, setAccountHolderName] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Addresses state
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [savingAddress, setSavingAddress] = useState(false);
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [country, setCountry] = useState("India");
  const [pincode, setPincode] = useState("");

  // Standalone Bank Details state
  const [bankData, setBankData] = useState<BankDetailsData | null>(null);
  const [bankHolderName, setBankHolderName] = useState("");
  const [bankIfscCode, setBankIfscCode] = useState("");
  const [savingBank, setSavingBank] = useState(false);

  function setTab(next: AccountTab) {
    if (next === "kyc") {
      setSearchParams({});
    } else {
      setSearchParams({ tab: next });
    }
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getCurrentUser(),
      getMyKyc(),
      fetchDocumentTypes("KYC"),
      getMyAddresses(),
      getMyBankDetails().catch(() => null),
    ])
      .then(([meRes, kycRes, docTypes, addrRes, bankRes]) => {
        if (cancelled) return;
        if (meRes.data) setUser(meRes.data);
        setRequiredDocTypes(docTypes);
        if (kycRes.data) {
          setKycData(kycRes.data);
          setUploadedDocs(kycRes.data.documents || []);
          if (kycRes.data.kyc) {
            setAccountHolderName(kycRes.data.kyc.account_holder_name || "");
            setIfscCode(kycRes.data.kyc.ifsc_code || "");
          }
        }
        setAddresses(addrRes.data || []);
        if (bankRes?.data) {
          setBankData(bankRes.data);
          if (bankRes.data.account_holder_name) {
            setBankHolderName(bankRes.data.account_holder_name);
          }
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          navigate("/auth?mode=login", { replace: true });
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load account verification details."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  async function handleLogout() {
    await logoutUser();
    navigate("/auth?mode=login");
  }

  const ensureDraftKycId = useCallback(async () => {
    if (kycData?.kyc?.kyc_id) {
      return kycData.kyc.kyc_id;
    }

    const trimmedHolder = accountHolderName.trim();
    const cleanIfsc = ifscCode.trim().toUpperCase();
    if (trimmedHolder.length < 2) {
      throw new Error("Enter Account Holder Name before uploading documents.");
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      throw new Error(
        "Enter a valid IFSC Code (e.g. HDFC0001234) before uploading documents."
      );
    }

    const bankRes = await updateMyBankDetails({
      account_holder_name: trimmedHolder,
      ifsc_code: cleanIfsc,
    });
    if (bankRes.data) {
      setBankData(bankRes.data);
      if (bankRes.data.account_holder_name) {
        setBankHolderName(bankRes.data.account_holder_name);
      }
    }
    const refreshed = await getMyKyc();
    if (refreshed.data) {
      setKycData(refreshed.data);
    }
    const createdId = refreshed.data?.kyc?.kyc_id || bankRes.data?.kyc_id;
    if (!createdId) {
      throw new Error("Unable to initialize KYC draft.");
    }
    return createdId;
  }, [kycData, accountHolderName, ifscCode]);

  const handleDocumentsChange = useCallback((docs: UploadedDocument[]) => {
    setUploadedDocs(docs);
  }, []);

  const status = kycData?.kyc_status || "NOT_SUBMITTED";
  const kycId = kycData?.kyc?.kyc_id || null;

  const isNotSubmitted = status === "NOT_SUBMITTED";
  const isRejected = status === "REJECTED";
  const isSubmittedLocked = status === "PENDING" || status === "APPROVED";
  const canEdit = isNotSubmitted || isRejected;

  const uploadedTypeSet = useMemo(
    () => new Set(uploadedDocs.map((d) => d.document_type)),
    [uploadedDocs]
  );

  const allRequiredDocsUploaded =
    requiredDocTypes.length > 0 &&
    requiredDocTypes.every((t) => uploadedTypeSet.has(t.value));

  const missingDocLabels = useMemo(
    () =>
      requiredDocTypes
        .filter((t) => !uploadedTypeSet.has(t.value))
        .map((t) => t.label),
    [requiredDocTypes, uploadedTypeSet]
  );

  async function handleSubmitKyc(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (isRejected && kycId) {
        await resubmitMyKyc(kycId, {
          account_holder_name: accountHolderName.trim(),
          ifsc_code: ifscCode.trim().toUpperCase(),
        });
        toast({
          title: "KYC resubmitted",
          description: "Your updated KYC is now pending admin review.",
          variant: "success",
        });
      } else {
        await submitMyKyc({
          account_holder_name: accountHolderName.trim(),
          ifsc_code: ifscCode.trim().toUpperCase(),
        });
        toast({
          title: "KYC submitted",
          description: "Your KYC request is now pending verification.",
          variant: "success",
        });
      }

      const [meRes, refreshed, bankRes] = await Promise.all([
        getCurrentUser(),
        getMyKyc(),
        getMyBankDetails().catch(() => null),
      ]);
      if (meRes.data) setUser(meRes.data);
      if (refreshed.data) {
        setKycData(refreshed.data);
        setUploadedDocs(refreshed.data.documents || []);
      }
      if (bankRes?.data) {
        setBankData(bankRes.data);
        if (bankRes.data.account_holder_name) {
          setBankHolderName(bankRes.data.account_holder_name);
        }
      }
    } catch (err) {
      const msg =
        err instanceof ApiError && err.errors.length > 0
          ? err.errors[0].message || err.message
          : err instanceof Error
            ? err.message
            : "KYC submission failed.";
      setError(msg);
      toast({ title: "KYC error", description: msg, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  function resetAddressForm() {
    setEditingId(null);
    setAddressLine("");
    setCity("");
    setStateName("");
    setCountry("India");
    setPincode("");
  }

  function startEditAddress(addr: AddressItem) {
    setEditingId(addr.address_id);
    setAddressLine(addr.address_line);
    setCity(addr.city);
    setStateName(addr.state);
    setCountry(addr.country);
    setPincode(addr.pincode);
  }

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    setSavingAddress(true);
    try {
      if (editingId !== null) {
        const res = await updateAddress(editingId, {
          address_line: addressLine.trim(),
          city: city.trim(),
          state: stateName.trim(),
          country: country.trim() || "India",
          pincode: pincode.trim(),
        });
        if (res.data) {
          setAddresses((prev) =>
            prev.map((a) =>
              String(a.address_id) === String(editingId) ? res.data! : a
            )
          );
        }
        toast({ title: "Address updated", variant: "success" });
      } else {
        const res = await createAddress({
          address_line: addressLine.trim(),
          city: city.trim(),
          state: stateName.trim(),
          country: country.trim() || "India",
          pincode: pincode.trim(),
        });
        if (res.data) {
          setAddresses((prev) => [res.data!, ...prev]);
        }
        toast({ title: "Address added", variant: "success" });
      }
      resetAddressForm();
    } catch (err) {
      const msg =
        err instanceof ApiError && err.errors.length > 0
          ? err.errors[0].message || err.message
          : err instanceof Error
            ? err.message
            : "Failed to save address.";
      toast({ title: "Save failed", description: msg, variant: "error" });
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleDeleteAddress(addressId: string | number) {
    try {
      await deleteAddress(addressId);
      setAddresses((prev) =>
        prev.filter((a) => String(a.address_id) !== String(addressId))
      );
      if (String(editingId) === String(addressId)) {
        resetAddressForm();
      }
      toast({ title: "Address deleted", variant: "success" });
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  }

  async function handleSaveBank(e: React.FormEvent) {
    e.preventDefault();
    if (!bankHolderName.trim() || !bankIfscCode.trim()) {
      toast({
        title: "Required fields missing",
        description: "Account holder name and valid 11-character IFSC code are required.",
        variant: "warning",
      });
      return;
    }
    setSavingBank(true);
    try {
      const res = await updateMyBankDetails({
        account_holder_name: bankHolderName.trim(),
        ifsc_code: bankIfscCode.trim().toUpperCase(),
      });
      if (res.data) {
        setBankData(res.data);
        setAccountHolderName(bankHolderName.trim());
        setIfscCode(bankIfscCode.trim().toUpperCase());
      }
      const refreshed = await getMyKyc();
      if (refreshed.data) {
        setKycData(refreshed.data);
      }
      setBankIfscCode("");
      toast({
        title: "Bank settlement details saved",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Failed to update bank details",
        description:
          err instanceof ApiError
            ? err.message
            : "Submit KYC first or check IFSC format (e.g. HDFC0001234).",
        variant: "error",
      });
    } finally {
      setSavingBank(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="KYC, Address & Bank"
      pageSubtitle="Manage identity verification, saved shipping addresses, and payout bank coordinates."
      onLogout={handleLogout}
    >
      {loading ? (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <Skeleton className="h-6 w-52" />
            <Skeleton className="h-4 w-80" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] pb-3">
            <Button
              variant={activeTab === "kyc" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("kyc")}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              KYC Verification
            </Button>
            <Button
              variant={activeTab === "addresses" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("addresses")}
            >
              <MapPin className="h-3.5 w-3.5" />
              Saved Addresses ({addresses.length})
            </Button>
            <Button
              variant={activeTab === "bank" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("bank")}
            >
              <Building2 className="h-3.5 w-3.5" />
              Bank Details
            </Button>
          </div>

          {activeTab === "kyc" && (
            <div className="space-y-6">
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[var(--color-primary)]">
                      {isSubmittedLocked
                        ? "KYC Submission Status"
                        : "KYC Verification Details"}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                      {status === "PENDING"
                        ? "Your KYC details and documents have been submitted and are awaiting admin review."
                        : status === "APPROVED"
                          ? "Your identity and bank verification are approved."
                          : isRejected
                            ? "Corrections or document updates were requested. You can update your details or replace any document below."
                            : "Enter your bank details, upload all required KYC documents, and submit your request."}
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>

                {status === "PENDING" && (
                  <div className="mt-4 flex items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning)]">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>
                      KYC request submitted. Editing is locked while under review.
                    </span>
                  </div>
                )}

                {status === "APPROVED" && (
                  <div className="mt-4 flex items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] px-4 py-3 text-sm text-[var(--color-success)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      KYC approved. You are verified to bid and consign on Voltage
                      Bids.
                    </span>
                  </div>
                )}

                {kycData?.kyc?.admin_remarks && (
                  <div className="mt-4 rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning)]">
                    <strong>Admin Remarks:</strong> {kycData.kyc.admin_remarks}
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-4 py-3 text-sm text-[var(--color-error)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form
                  id="kyc-submit-form"
                  onSubmit={handleSubmitKyc}
                  className="mt-6 grid gap-4 sm:grid-cols-2"
                >
                  <div>
                    <label
                      htmlFor="kyc-holder"
                      className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                    >
                      Account Holder Name *
                    </label>
                    <input
                      id="kyc-holder"
                      type="text"
                      value={accountHolderName}
                      disabled={!canEdit}
                      onChange={(e) => setAccountHolderName(e.target.value)}
                      placeholder="Bhargav Patel"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="kyc-ifsc"
                      className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                    >
                      IFSC Code *
                    </label>
                    <input
                      id="kyc-ifsc"
                      type="text"
                      value={ifscCode}
                      disabled={!canEdit}
                      onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                      placeholder="HDFC0001234"
                      className={`${INPUT_CLASS} uppercase`}
                    />
                  </div>
                </form>
              </Card>

              <DocumentUploadPanel
                category="KYC"
                entityName="KYC"
                entityId={kycId}
                ensureEntityId={isNotSubmitted ? ensureDraftKycId : undefined}
                includeCommon
                uniqueByType={isNotSubmitted}
                readOnly={!canEdit}
                onDocumentsChange={handleDocumentsChange}
                title="KYC Verification Documents"
              />

              {canEdit && (
                <Card className="p-6">
                  <div className="mb-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[var(--color-text)]">
                        Required Documents Checklist
                      </h3>
                      <span className="tabular-nums text-xs font-medium text-[var(--color-text-secondary)]">
                        {requiredDocTypes.length - missingDocLabels.length} /{" "}
                        {requiredDocTypes.length} uploaded
                      </span>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {requiredDocTypes.map((docType) => {
                        const done = uploadedTypeSet.has(docType.value);
                        return (
                          <div
                            key={docType.value}
                            className={`flex items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-xs font-medium ${
                              done
                                ? "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success)]"
                                : "border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)]"
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>{docType.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {!allRequiredDocsUploaded ? (
                    <p className="text-sm text-[var(--color-text-secondary)]">
                      Upload all required KYC documents above to enable{" "}
                      <strong>{isRejected ? "Resubmit KYC" : "Submit KYC"}</strong>.
                      Missing:{" "}
                      <span className="font-medium text-[var(--color-text)]">
                        {missingDocLabels.join(", ")}
                      </span>
                    </p>
                  ) : (
                    <Button
                      type="submit"
                      form="kyc-submit-form"
                      loading={submitting}
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {isRejected ? "Resubmit KYC" : "Submit KYC"}
                    </Button>
                  )}
                </Card>
              )}
            </div>
          )}

          {activeTab === "addresses" && (
            <div className="space-y-6">
              <Card className="p-6">
                <h2 className="font-serif text-xl font-semibold text-[var(--color-primary)]">
                  {editingId !== null ? "Update Address" : "Add New Address"}
                </h2>
                <form
                  onSubmit={handleSaveAddress}
                  className="mt-5 grid gap-4 sm:grid-cols-2"
                >
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="addr-line"
                      className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                    >
                      Street Address *
                    </label>
                    <input
                      id="addr-line"
                      type="text"
                      required
                      value={addressLine}
                      onChange={(e) => setAddressLine(e.target.value)}
                      placeholder="101 Heritage Avenue, Navrangpura"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="addr-city"
                      className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                    >
                      City *
                    </label>
                    <input
                      id="addr-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Ahmedabad"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="addr-state"
                      className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                    >
                      State *
                    </label>
                    <input
                      id="addr-state"
                      type="text"
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="Gujarat"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="addr-country"
                      className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                    >
                      Country *
                    </label>
                    <input
                      id="addr-country"
                      type="text"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="India"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="addr-pincode"
                      className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
                    >
                      Postal Code *
                    </label>
                    <input
                      id="addr-pincode"
                      type="text"
                      required
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      placeholder="380009"
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                    <Button type="submit" loading={savingAddress}>
                      <Plus className="h-4 w-4" />
                      {editingId !== null ? "Save Changes" : "Add Address"}
                    </Button>
                    {editingId !== null && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={resetAddressForm}
                      >
                        Cancel Edit
                      </Button>
                    )}
                  </div>
                </form>
              </Card>

              <Card className="overflow-hidden">
                <div className="border-b border-[var(--color-border)] px-5 py-4">
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Address Book ({addresses.length})
                  </h3>
                </div>

                {addresses.length === 0 ? (
                  <div className="p-6 text-sm text-[var(--color-text-secondary)]">
                    No saved addresses yet. Add your first delivery address above.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                          <th className="px-5 py-3">Address</th>
                          <th className="px-5 py-3">City / State</th>
                          <th className="px-5 py-3">Postal Code</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {addresses.map((addr) => (
                          <tr key={addr.address_id}>
                            <td className="px-5 py-3.5 font-medium text-[var(--color-text)]">
                              <span className="inline-flex items-center gap-2">
                                <MapPin className="h-4 w-4 shrink-0 text-[var(--color-accent)]" />
                                {addr.address_line}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-[var(--color-text-secondary)]">
                              {addr.city}, {addr.state}, {addr.country}
                            </td>
                            <td className="tabular-nums px-5 py-3.5 text-[var(--color-text)]">
                              {addr.pincode}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-2">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => startEditAddress(addr)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Edit
                                </Button>
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  onClick={() => handleDeleteAddress(addr.address_id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Delete
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}

          {activeTab === "bank" && (
            <Card className="max-w-2xl p-6">
              <div className="mb-5 flex items-center justify-between border-b border-[var(--color-border)] pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)] text-[var(--color-primary)]">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[var(--color-text)]">
                      Payout Bank Details
                    </h2>
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      Used for seller auction settlements
                    </p>
                  </div>
                </div>
                <StatusBadge status={status} />
              </div>

              <div className="space-y-4">
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs">
                  {bankData?.has_bank_details ? (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1.5 font-semibold text-[var(--color-success)]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Bank coordinates on file
                      </p>
                      <p className="text-[var(--color-text)]">
                        Holder: <strong>{bankData.account_holder_name}</strong>
                      </p>
                      <p className="text-[var(--color-text-secondary)]">
                        IFSC:{" "}
                        <span className="font-mono">{bankData.masked_ifsc}</span>
                      </p>
                    </div>
                  ) : (
                    <p className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      No bank details linked yet. Enter your account holder name and
                      IFSC code below.
                    </p>
                  )}
                </div>

                <form onSubmit={handleSaveBank} className="space-y-4">
                  <div>
                    <label
                      htmlFor="bank-holder"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]"
                    >
                      Account Holder Name
                    </label>
                    <input
                      id="bank-holder"
                      type="text"
                      required
                      value={bankHolderName}
                      onChange={(e) => setBankHolderName(e.target.value)}
                      placeholder="Full legal name matching bank passbook"
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="bank-ifsc"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]"
                    >
                      IFSC Code
                    </label>
                    <input
                      id="bank-ifsc"
                      type="text"
                      required
                      maxLength={11}
                      value={bankIfscCode}
                      onChange={(e) =>
                        setBankIfscCode(e.target.value.toUpperCase())
                      }
                      placeholder="e.g. HDFC0001234"
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-sm uppercase text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                    />
                  </div>

                  <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
                    <Button type="submit" variant="secondary" loading={savingBank}>
                      <Save className="h-4 w-4" />
                      Update Bank Details
                    </Button>
                  </div>
                </form>
              </div>
            </Card>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
