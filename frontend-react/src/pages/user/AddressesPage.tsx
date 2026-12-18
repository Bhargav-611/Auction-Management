import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/ToastProvider";
import {
  AddressItem,
  ApiError,
  AuthUser,
  createAddress,
  deleteAddress,
  getCurrentUser,
  getMyAddresses,
  logoutUser,
  updateAddress,
} from "@/api";

const INPUT_CLASS =
  "w-full min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15";

export default function AddressesPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [country, setCountry] = useState("India");
  const [pincode, setPincode] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([getCurrentUser(), getMyAddresses()])
      .then(([meRes, addrRes]) => {
        if (cancelled) return;
        if (meRes.data) setUser(meRes.data);
        setAddresses(addrRes.data || []);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          navigate("/auth?mode=login", { replace: true });
          return;
        }
        toast({
          title: "Error loading addresses",
          description: err instanceof Error ? err.message : undefined,
          variant: "error",
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [navigate, toast]);

  function resetForm() {
    setEditingId(null);
    setAddressLine("");
    setCity("");
    setStateName("");
    setCountry("India");
    setPincode("");
  }

  function startEdit(addr: AddressItem) {
    setEditingId(addr.address_id);
    setAddressLine(addr.address_line);
    setCity(addr.city);
    setStateName(addr.state);
    setCountry(addr.country);
    setPincode(addr.pincode);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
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
      resetForm();
    } catch (err) {
      const msg =
        err instanceof ApiError && err.errors.length > 0
          ? err.errors[0].message || err.message
          : err instanceof Error
            ? err.message
            : "Failed to save address.";
      toast({ title: "Save failed", description: msg, variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(addressId: string | number) {
    try {
      await deleteAddress(addressId);
      setAddresses((prev) =>
        prev.filter((a) => String(a.address_id) !== String(addressId))
      );
      if (String(editingId) === String(addressId)) {
        resetForm();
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

  async function handleLogout() {
    await logoutUser();
    navigate("/auth?mode=login");
  }

  return (
    <DashboardShell
      user={user}
      pageTitle="Saved Addresses"
      pageSubtitle="Manage shipping and pickup addresses for auction orders."
      onLogout={handleLogout}
    >
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="font-serif text-xl font-semibold text-[var(--color-primary)]">
              {editingId !== null ? "Update Address" : "Add New Address"}
            </h2>
            <form onSubmit={handleSave} className="mt-5 grid gap-4 sm:grid-cols-2">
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
                <Button type="submit" loading={saving}>
                  <Plus className="h-4 w-4" />
                  {editingId !== null ? "Save Changes" : "Add Address"}
                </Button>
                {editingId !== null && (
                  <Button type="button" variant="secondary" onClick={resetForm}>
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
                              onClick={() => startEdit(addr)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => handleDelete(addr.address_id)}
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
    </DashboardShell>
  );
}
