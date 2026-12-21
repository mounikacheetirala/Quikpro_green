import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { serviceRequest, type ServiceCategory, type ServiceMedia } from "../../../services/serviceMarketplaceApi";
import { adminServiceApi, feeToRupees, loadAdminServiceCatalog, serviceMoney, uploadAdminServiceMedia } from "../../../services/adminServiceCatalogApi";
import "../../../styles/core-admin.css";
import "../../../styles/service-admin-theme.css";
import "../../../styles/service-media.css";

type PriceMode = "fixed" | "visit" | "consultation";
type ItemForm = { name: string; description: string; pricing_mode: PriceMode; pricing_note: string; price_rupees: string; image_url: string; duration_minutes: string; sort_order: string; is_active: boolean; };
const initial: ItemForm = { name: "", description: "", pricing_mode: "fixed", pricing_note: "", price_rupees: "", image_url: "", duration_minutes: "60", sort_order: "0", is_active: true };

export function AdminServiceItemFormPage() {
  const { categoryId = "", itemId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [category, setCategory] = useState<ServiceCategory | null>(null);
  const [form, setForm] = useState<ItemForm>(initial);
  const [media, setMedia] = useState<ServiceMedia[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState("");
  const [csrf, setCsrf] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void loadAdminServiceCatalog().then(result => {
      if (cancelled) return;
      setCsrf(result.csrf_token);
      const group = result.categories.find(c => c.id === categoryId);
      if (!group) throw new Error("Category does not exist or has been deleted.");
      setCategory(group);
      if (itemId) {
        const item = group.items.find(s => s.id === itemId);
        if (!item) throw new Error("Service item does not exist or has been deleted.");
        setForm({ name: item.name, description: item.description || "", pricing_mode: item.pricing_mode || "fixed",
          pricing_note: item.pricing_note || "", price_rupees: feeToRupees(item.override_price_paise),
          image_url: item.image_url || "", duration_minutes: String(item.duration_minutes || 60),
          sort_order: String(item.sort_order || 0), is_active: item.is_active });
        setMedia(Array.isArray(item.media) ? item.media : []);
      }
    }).catch(err => {
      const message = err instanceof Error ? err.message : "Unable to load service.";
      if (/sign in|access denied/i.test(message)) navigate(`/react/login?next=${encodeURIComponent(location.pathname)}`, { replace: true });
      else if (!cancelled) setError(message);
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [categoryId, itemId, location.pathname, navigate]);

  useEffect(() => {
    const urls = pendingFiles.map(file => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [pendingFiles]);

  function chooseFiles(files: FileList | null) {
    if (!files) return;
    const proposed = [...pendingFiles, ...Array.from(files)];
    const existingImages = media.filter(entry => entry.kind === "image").length;
    const existingVideos = media.filter(entry => entry.kind === "video").length;
    const imageCount = proposed.filter(file => file.type.startsWith("image/")).length;
    const videoCount = proposed.filter(file => file.type.startsWith("video/")).length;
    if (existingImages + imageCount > 12 || existingVideos + videoCount > 4) {
      setError("Maximum 12 images and 4 videos per service item.");
      return;
    }
    const allowed = ["image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm", "video/quicktime"];
    if (proposed.some(file => !allowed.includes(file.type) || !file.size || file.size > (file.type.startsWith("image/") ? 10 : 50) * 1024 * 1024)) {
      setError("Choose PNG/JPG/WEBP images up to 10 MB and MP4/WEBM/MOV videos up to 50 MB.");
      return;
    }
    setError("");
    setPendingFiles(proposed);
  }

  function removeMedia(entry: ServiceMedia) {
    setMedia(current => current.filter(value => value.id !== entry.id));
    if (form.image_url === entry.url) setForm(current => ({...current, image_url: ""}));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!csrf || !category || !form.name.trim()) return;
    setSaving(true); setError("");
    try {
      const newMedia: ServiceMedia[] = [];
      for (let index = 0; index < pendingFiles.length; index++) {
        setUploadProgress(`Uploading ${index + 1}/${pendingFiles.length} to OneDrive: ${pendingFiles[index].name}`);
        newMedia.push(await uploadAdminServiceMedia(pendingFiles[index], csrf, "service"));
      }
      const finalMedia = [...media, ...newMedia];
      const chosenCover = finalMedia.some(entry => entry.kind === "image" && entry.url === form.image_url)
        ? form.image_url : (newMedia.find(entry => entry.kind === "image")?.url || form.image_url);
      const image_url = chosenCover || finalMedia.find(entry => entry.kind === "image")?.url || "";
      setUploadProgress("Saving service catalogue…");
      await serviceRequest(`${adminServiceApi}/items`, csrf, {
        id: itemId, category_id: categoryId, name: form.name.trim(), description: form.description.trim(),
        pricing_mode: form.pricing_mode, pricing_note: form.pricing_note.trim(), price_rupees: form.price_rupees.trim(),
        image_url, media_ids: finalMedia.map(entry => entry.id), duration_minutes: Number(form.duration_minutes || 60), sort_order: Number(form.sort_order || 0),
        is_active: form.is_active,
      });
      window.dispatchEvent(new Event("admin-dashboard-updated"));
      navigate("/admin/services", { state: { message: itemId ? "Service updated." : "Service added." } });
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save service."); }
    finally { setSaving(false); setUploadProgress(""); }
  }

  return <main className="ca-page ca-page-container sa-admin-page">
    <section className="ca-form-shell"><form className="ca-form-card" onSubmit={event => void submit(event)}>
      <div className="ca-section-heading"><div><span className="ca-eyebrow">{category?.name || "Service catalogue"}</span>
        <h1>{itemId ? "Edit Service Item" : "Add Service Item"}</h1><p>Create an individual service under the selected category. Configure exactly what the customer must pay online.</p>
      </div><Link className="ca-button secondary small" to="/admin/services">Cancel</Link></div>
      {loading && <div className="ca-loading compact">Loading service form…</div>}
      {error && <div className="ca-alert danger" role="alert">{error}</div>}
      {category && <div className="ca-meta-row"><span>Category: {category.name}</span>{category.consultation_fee_paise != null && <span>Category consultation fee: {serviceMoney(category.consultation_fee_paise)}</span>}</div>}
      <label>Service / item name<input required maxLength={120} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ceiling fan installation / Civil site consultation" /></label>
      <label>Description<textarea rows={4} maxLength={1000} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="What is included in this service?" /></label>
      <div className="ca-image-editor">
        <h2>Service gallery — multiple images &amp; videos</h2>
        <p>Choose up to 12 photos (PNG/JPG/WEBP, 10 MB each) and 4 videos (MP4/WEBM/MOV, 50 MB each). New uploads are saved to your configured QuikPro media storage.</p>
        <div className="ca-image-inputs">
          <label>Add images and videos
            <input type="file" multiple accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime" onChange={e => { chooseFiles(e.target.files); e.target.value = ""; }} />
          </label>
          <small>{media.length} saved in OneDrive/gallery · {pendingFiles.length} pending uploads</small>
        </div>
        <div className="sa-media-grid">
          {media.map(entry => <div className="sa-media-card" key={entry.id}>
            {entry.kind === "image" ? <img src={entry.url} alt={entry.name} loading="lazy"/> : <video src={entry.url} controls preload="metadata" />}
            <small title={entry.name}>{entry.name}</small>
            <div className="ca-actions">
              {entry.kind === "image" && <button type="button" className="ca-button secondary small" onClick={() => setForm(f => ({ ...f, image_url: entry.url }))}>{form.image_url === entry.url ? "Cover ✓" : "Use as cover"}</button>}
              <button type="button" className="ca-button danger small" onClick={() => removeMedia(entry)}>Remove</button>
            </div>
          </div>)}
          {pendingFiles.map((file, index) => <div className="sa-media-card" key={`${file.name}-${index}`}>
            {file.type.startsWith("image/") ? <img src={previews[index]} alt={file.name}/> : <video src={previews[index]} controls preload="metadata"/>}
            <small>{file.name} — pending upload</small>
            <button type="button" className="ca-button danger small" onClick={() => setPendingFiles(current => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
          </div>)}
        </div>
        {form.image_url && !media.some(entry => entry.url === form.image_url) && <p>Current cover: <img style={{width:80, height:65, objectFit:"cover"}} src={form.image_url} alt="Current cover"/> <button type="button" className="ca-button danger small" onClick={() => setForm(f => ({...f, image_url: ""}))}>Remove cover</button></p>}
        {uploadProgress && <div className="ca-alert info" role="status">{uploadProgress}</div>}
      </div>
      <div className="ca-two-column">
        <label>Pricing type<select value={form.pricing_mode} onChange={e => setForm(f => ({ ...f, pricing_mode: e.target.value as PriceMode }))}>
          <option value="fixed">Fixed service price (full amount)</option>
          <option value="visit">Visit / inspection fee only</option>
          <option value="consultation">Civil works consultation fee only</option>
        </select></label>
        <label>{form.pricing_mode === "consultation" ? "Item consultation fee override (₹)" : form.pricing_mode === "visit" ? "Visit fee (₹)" : "Full service amount (₹)"}
          <input type="number" min="1" max="1000000" step="0.01" value={form.price_rupees}
            onChange={e => setForm(f => ({ ...f, price_rupees: e.target.value }))}
            placeholder={form.pricing_mode === "consultation" ? "Leave blank to inherit category consultation fee" : "Price charged at checkout"} />
          <small>{form.pricing_mode === "consultation" ? "Leave blank to use the category consultation fee. If neither price is set, checkout is unavailable." : "Leave blank to hide this item from paid checkout until priced."}</small>
        </label>
      </div>
      <div className="ca-alert info">{form.pricing_mode === "consultation" ? "Customers pay ONLY the consultation charge. Construction work, materials and the project estimate are quoted separately." : form.pricing_mode === "visit" ? "Customers pay ONLY the visit/inspection fee. Repair work or materials require a separate quote." : "Customers pay the full listed service amount at checkout."}</div>
      <label>Pricing terms / additional note<textarea maxLength={500} value={form.pricing_note} onChange={e => setForm(f => ({ ...f, pricing_note: e.target.value }))} placeholder="Explain any exclusions, included work or future quotation." /></label>
      <div className="ca-three-column sa-editor-fields">
        <label>Estimated duration (minutes)<input type="number" min="15" max="1440" required value={form.duration_minutes} onChange={e => setForm(f => ({ ...f, duration_minutes: e.target.value }))} /></label>
        <label>Sort order<input type="number" required value={form.sort_order} onChange={e => setForm(f => ({ ...f, sort_order: e.target.value }))} /><small>Lower numbers appear first.</small></label>
        <label className="ca-checkbox-card"><input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} /><span><strong>Active service</strong><small>Only active services in active categories appear publicly.</small></span></label>
      </div>
      <div className="ca-actions end"><Link className="ca-button secondary" to="/admin/services">Cancel</Link><button className="ca-button primary" type="submit" disabled={loading || saving || !csrf || !category || !form.name.trim()}>{saving ? "Saving…" : itemId ? "Save Changes" : "Add Service"}</button></div>
    </form></section>
  </main>;
}
