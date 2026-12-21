import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { serviceRequest } from "../../../services/serviceMarketplaceApi";
import { adminServiceApi, feeToRupees, loadAdminServiceCatalog, uploadAdminServiceMedia } from "../../../services/adminServiceCatalogApi";
import "../../../styles/core-admin.css";
import "../../../styles/service-admin-theme.css";

type FormState = {
  name: string; description: string; consultation_fee_rupees: string;
  image_url: string; sort_order: string; is_active: boolean;
};
const emptyForm: FormState = { name: "", description: "", consultation_fee_rupees: "", image_url: "", sort_order: "0", is_active: true };

export function AdminServiceCategoryFormPage() {
  const { categoryId } = useParams();
  const isEdit = Boolean(categoryId);
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [csrf, setCsrf] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void loadAdminServiceCatalog().then(response => {
      if (cancelled) return;
      setCsrf(response.csrf_token);
      if (categoryId) {
        const row = response.categories.find(c => c.id === categoryId);
        if (!row) throw new Error("Service category not found.");
        setForm({
          name: row.name, description: row.description || "",
          consultation_fee_rupees: feeToRupees(row.consultation_fee_paise),
          image_url: row.image_url || "", sort_order: String(row.sort_order || 0),
          is_active: row.is_active,
        });
      }
    }).catch(err => {
      const message = err instanceof Error ? err.message : "Unable to load category.";
      if (/sign in|access denied/i.test(message)) navigate(`/react/login?next=${encodeURIComponent(location.pathname)}`, { replace: true });
      else if (!cancelled) setError(message);
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [categoryId, location.pathname, navigate]);

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!csrf || !form.name.trim()) return;
    setError(""); setSubmitting(true);
    try {
      const image_url = file ? (await uploadAdminServiceMedia(file, csrf, "category")).url : form.image_url;
      await serviceRequest(`${adminServiceApi}/categories`, csrf, {
        id: categoryId, name: form.name.trim(), description: form.description.trim(),
        consultation_fee_rupees: form.consultation_fee_rupees.trim(), image_url,
        sort_order: Number(form.sort_order || 0), is_active: form.is_active,
      });
      window.dispatchEvent(new Event("admin-dashboard-updated"));
      navigate("/admin/services", { state: { message: isEdit ? "Category updated." : "Category created." } });
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save category."); }
    finally { setSubmitting(false); }
  }

  return <main className="ca-page ca-page-container sa-admin-page">
    <section className="ca-form-shell"><form className="ca-form-card" onSubmit={event => void submit(event)}>
      <div className="ca-section-heading"><div>
        <span className="ca-eyebrow">Home-services catalogue</span>
        <h1>{isEdit ? "Edit Service Category" : "Create Service Category"}</h1>
        <p>Group related services so customers can browse them as cards. Set an optional default consultation charge for civil work.</p>
      </div><Link className="ca-button secondary small" to="/admin/services">Cancel</Link></div>
      {loading && <div className="ca-loading compact">Loading category…</div>}
      {error && <div className="ca-alert danger" role="alert">{error}</div>}
      <div className="ca-two-column">
        <label>Category name<input maxLength={120} required placeholder="Construction & Civil Works" value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></label>
        <label>Display order<input type="number" step={1} value={form.sort_order} onChange={e => setForm(f => ({ ...f, sort_order: e.target.value }))} /><small>Lower numbers appear first.</small></label>
      </div>
      <label>Description<textarea maxLength={1000} rows={4} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Describe the category of home services…" /></label>
      <div className="ca-image-editor"><h2>Category cover image</h2><p>Used on public homepage and category cards.</p>
        <div className="ca-image-grid"><div className="ca-image-preview">
          {preview || form.image_url ? <img src={preview || form.image_url} alt="Category image preview"/> : <div>Image preview</div>}
        </div><div className="ca-image-inputs"><label>Upload image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setFile(e.target.files?.[0] || null)} /><small>PNG, JPG or WEBP, up to 10 MB. Saved in the configured QuikPro category-image storage.</small></label>
          {(file || form.image_url) && <button className="ca-button secondary" type="button" onClick={() => { setFile(null); setForm(f => ({ ...f, image_url: "" })); }}>Remove image</button>}
        </div></div>
      </div>
      <div className="ca-two-column sa-middle-align">
        <label>Default civil consultation fee (₹, optional)
          <input type="number" min="1" max="1000000" step="0.01" value={form.consultation_fee_rupees}
            onChange={e => setForm(f => ({ ...f, consultation_fee_rupees: e.target.value }))} placeholder="For example 499" />
          <small>Consultation-type sub-services can inherit this amount. Actual civil work and materials are quoted separately.</small>
        </label>
        <label className="ca-checkbox-card"><input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}/><span><strong>Active category</strong><small>Inactive categories are hidden from public pages.</small></span></label>
      </div>
      <div className="ca-actions end"><Link className="ca-button secondary" to="/admin/services">Cancel</Link><button type="submit" className="ca-button primary" disabled={submitting || loading || !csrf || !form.name.trim()}>{submitting ? "Saving…" : isEdit ? "Save Changes" : "Create Category"}</button></div>
    </form></section>
  </main>;
}
